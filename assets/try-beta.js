(() => {
  const uploadForm = document.getElementById("upload-form");
  const structuredForm = document.getElementById("structured-form");
  const resultsSection = document.getElementById("results-section");
  const resultStatus = document.getElementById("result-status");
  const resultActions = document.getElementById("result-actions");
  const downloadPdfBtn = document.getElementById("download-pdf");
  const downloadTexBtn = document.getElementById("download-tex");
  const previewFrame = document.getElementById("result-iframe");
  const previewContainer = document.getElementById("result-preview");
  const diagnosticsBanner = document.getElementById("diagnostics-banner");
  const diagnosticsMessages = document.getElementById("diagnostics-messages");
  const compileBanner = document.getElementById("compile-banner");
  const scoreCard = document.getElementById("score-card");
  const scoreValue = document.getElementById("score-value");
  const scoreBadge = document.getElementById("score-badge");
  const scoreSummary = document.getElementById("score-summary");
  const scoreBreakdown = document.getElementById("score-breakdown");

  const setStatus = (text, isError = false) => {
    if (!resultStatus) return;
    resultStatus.textContent = text;
    resultStatus.style.color = isError ? "#b91c1c" : "var(--muted)";
  };

  const showResults = (data) => {
    hideLoading();
    resultsSection.style.display = "block";
    resultsSection.classList.add("fade-in");
    resultActions.style.display = "flex";
    previewContainer.style.display = data.pdfUrl ? "block" : "none";

    if (data.pdfUrl) {
      downloadPdfBtn.href = data.pdfUrl;
      previewFrame.src = data.pdfUrl;
    }
    if (data.latexSource) {
      downloadTexBtn.onclick = () => downloadLatex(data.latexSource, data.title || "techfolio");
    }

    if (data.diagnostics) {
      if (data.diagnostics.isSufficient === false) {
        diagnosticsBanner.style.display = "block";
        diagnosticsMessages.innerHTML = renderFeedback(data.diagnostics);
      } else if (diagnosticsBanner) {
        diagnosticsBanner.style.display = "none";
      }
    }

    if (data.compiled === false && compileBanner) {
      compileBanner.style.display = "block";
    } else if (compileBanner) {
      compileBanner.style.display = "none";
    }

    if (data.score && scoreCard) {
      scoreCard.style.display = "block";
      scoreValue.textContent = `${data.score.overall ?? "--"}/100`;
      const band = data.score.band || "";
      scoreBadge.textContent =
        band === "STRONG"
          ? "Strong"
          : band === "DECENT"
          ? "Decent but improvable"
          : "Not recommended";
      scoreBadge.className = `badge ${band === "STRONG" ? "strong" : band === "DECENT" ? "decent" : "weak"}`;
      scoreSummary.textContent =
        band === "STRONG"
          ? "This CV looks strong for your target role."
          : band === "DECENT"
          ? "Decent but could be improved. Address the feedback before sending to top roles."
          : "We do not recommend using this version yet. Fix the gaps below, then regenerate.";
      scoreBreakdown.innerHTML = formatBreakdown(data.score.components || {});
    } else if (scoreCard) {
      scoreCard.style.display = "none";
    }

    setStatus("Success! Here’s your generated CV.");
  };

  const downloadLatex = (content, title) => {
    const blob = new Blob([content], { type: "application/x-tex" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/\s+/g, "-") || "techfolio"}.tex`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleError = (message) => {
    resultsSection.style.display = "block";
    resultActions.style.display = "none";
    previewContainer.style.display = "none";
    setStatus(message, true);
  };

  if (uploadForm) {
    uploadForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fileInput = document.getElementById("upload-file");
      if (!fileInput.files.length) {
        handleError("Please select a PDF or DOCX file.");
        return;
      }
      const formData = new FormData(uploadForm);
      await submitRequest("/api/cv/upload", formData, true);
    });
  }

  if (structuredForm) {
    structuredForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        name: getVal("structured-name"),
        email: getVal("structured-email"),
        website: getVal("structured-website"),
        linkedin: getVal("structured-linkedin"),
        targetRole: getVal("structured-role"),
        headline: getVal("structured-headline"),
        educationInstitution: getVal("education-institution"),
        educationDegree: getVal("education-degree"),
        educationLocation: getVal("education-location"),
        educationDates: getVal("education-dates"),
        educationCourses: getVal("education-courses"),
        educationAwards: getVal("education-awards"),
        educationTaships: getVal("education-taships"),
        experienceText: getVal("structured-experience"),
        projectsText: getVal("structured-projects"),
        languages: getVal("skills-languages"),
        tools: getVal("skills-tools"),
        otherSkills: getVal("skills-other"),
        extraText: getVal("structured-extra"),
      };
      await submitRequest("/api/cv/structured", JSON.stringify(payload), false);
    });
  }

  function getVal(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  async function submitRequest(url, body, isFormData = false) {
    try {
      showLoading();
      setStatus("Generating your LaTeX CV…");
      resultsSection.style.display = "block";
      resultActions.style.display = "none";
      previewContainer.style.display = "none";
      if (diagnosticsBanner) diagnosticsBanner.style.display = "none";
      if (compileBanner) compileBanner.style.display = "none";
      if (scoreCard) scoreCard.style.display = "none";

      const res = await fetch(API_BASE + url, {
        method: "POST",
        body,
        headers: isFormData ? {} : { "Content-Type": "application/json" },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Something went wrong, please try again.");
      }
      showResults(data);
    } catch (err) {
      console.error(err);
      handleError(err.message || "Failed to generate CV. Please retry.");
      hideLoading();
    }
  }

  function formatBreakdown(components) {
    const map = {
      completeness: "Content completeness",
      roleRelevance: "Role relevance",
      impact: "Impact & quantification",
      technical: "Technical skills",
      structure: "Structure & clarity",
    };
    const tooltips = {
      completeness: "Measures presence of core sections (experience/projects, education, skills).",
      roleRelevance: "How aligned bullets are to your target role.",
      impact: "Checks for metrics, numbers, and outcomes.",
      technical: "Strength of skills aligned to the role.",
      structure: "Clarity and brevity of bullets/sections.",
    };
    return Object.entries(map)
      .filter(([key]) => components[key] != null)
      .map(
        ([key, label]) => `
        <div class="score-row">
          <span title="${tooltips[key] || ""}">${label}</span>
          <div class="score-bar">
            <div class="score-bar-fill" style="width:${Math.min(components[key], 100)}%;"></div>
          </div>
          <span class="mini-subtle">${components[key]}/100</span>
        </div>`
      )
      .join("");
  }

  function renderFeedback(diagnostics) {
    const parts = [];
    if (diagnostics.globalMessages?.length) {
      parts.push(`<div class="mini-subtle">${diagnostics.globalMessages.map((m) => `• ${m}`).join("<br>")}</div>`);
    }
    (diagnostics.sections || []).forEach((s) => {
      if (!s.humanMessages || !s.humanMessages.length) return;
      parts.push(`
        <details class="feedback-section">
          <summary>${sectionLabel(s.section)}</summary>
          <div class="mini-subtle">${s.humanMessages.map((m) => `• ${m}`).join("<br>")}</div>
        </details>
      `);
    });
    return parts.join("");
  }

  function sectionLabel(key) {
    const map = {
      EXPERIENCE: "Experience",
      PROJECTS: "Projects",
      EDUCATION: "Education",
      SKILLS: "Skills",
      EXTRA: "Extra",
      IMPACT: "Impact & Quantification",
      RELEVANCE: "Role Relevance",
    };
    return map[key] || key;
  }

  function showLoading() {
    const overlay = document.getElementById("loading-overlay");
    if (overlay) overlay.style.display = "flex";
    if (uploadForm) disableForm(uploadForm, true);
    if (structuredForm) disableForm(structuredForm, true);
  }

  function hideLoading() {
    const overlay = document.getElementById("loading-overlay");
    if (overlay) overlay.style.display = "none";
    if (uploadForm) disableForm(uploadForm, false);
    if (structuredForm) disableForm(structuredForm, false);
  }

  function disableForm(form, disabled) {
    form.querySelectorAll("button, input, textarea").forEach((el) => (el.disabled = disabled));
  }
})();
  const API_BASE = window.location.origin;
