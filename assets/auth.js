(() => {
  const signupForm = document.getElementById("signup-form");
  const loginForm = document.getElementById("login-form");
  const errorBox = document.getElementById("auth-error");
  const tabs = document.querySelectorAll("[data-auth-tab]");
  const card = document.querySelector(".auth-card");

  const redirect = new URLSearchParams(window.location.search).get("redirect") || "try-beta.html";

  tabs.forEach((tab) => {
    tab.addEventListener("click", (e) => {
      e.preventDefault();
      const target = tab.getAttribute("data-auth-tab");
      switchTab(target);
    });
  });

  function switchTab(target) {
    document.querySelectorAll(".auth-panel").forEach((p) => (p.style.display = "none"));
    document.getElementById(`${target}-panel`).style.display = "block";
    tabs.forEach((t) => t.classList.toggle("active", t.getAttribute("data-auth-tab") === target));
    clearError();
  }

  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      disableCard(true);
      clearError();
      const body = {
        name: getVal("signup-name"),
        email: getVal("signup-email"),
        password: getVal("signup-password"),
      };
      await submit("/api/auth/signup", body);
    });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      disableCard(true);
      clearError();
      const body = {
        email: getVal("login-email"),
        password: getVal("login-password"),
      };
      await submit("/api/auth/login", body);
    });
  }

  function getVal(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  const API_BASE = window.location.origin;

  async function submit(url, body) {
    try {
      const res = await fetch(API_BASE + url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      window.location.href = redirect;
    } catch (err) {
      showError(err.message);
      disableCard(false);
    }
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.style.display = "block";
  }

  function clearError() {
    if (!errorBox) return;
    errorBox.textContent = "";
    errorBox.style.display = "none";
  }

  function disableCard(disabled) {
    if (!card) return;
    card.querySelectorAll("button, input").forEach((el) => (el.disabled = disabled));
  }

  // default to signup view
  switchTab("signup");
})();
