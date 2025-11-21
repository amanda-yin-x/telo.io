import { mapRole } from "./roles.js";
import { renderLatex } from "./template.js";
import { scrubLatexMath, toArray } from "../utils.js";

export function normalizeStructuredToCV(body = {}) {
  const targetRole = mapRole(body.targetRole);

  const education = [
    {
      school: (body.educationInstitution || "").trim(),
      degree: (body.educationDegree || "").trim(),
      location: (body.educationLocation || "").trim(),
      start: "",
      end: (body.educationDates || "").trim(),
      details: {
        awards: toArray(body.educationAwards),
        courses: toArray(body.educationCourses),
        ta: toArray(body.educationTaships),
      },
    },
  ].filter((e) => e.school || e.degree);

  return {
    name: body.name || "Candidate Name",
    contact: {
      email: body.email || "email@example.com",
      linkedin: body.linkedin || "",
      website: body.website || "",
    },
    education,
    skills: {
      languages: toArray(body.languages),
      tools: toArray(body.tools),
      other: toArray(body.otherSkills || body.skills),
    },
    internships: parseEntries(body.experienceText || body.experience || "", "Internship"),
    projects: parseEntries(body.projectsText || body.projects || "", "Project"),
    meta: { targetRole },
  };
}

export function normalizeRawTextToCV(text = "", targetRoleInput = "") {
  const targetRole = mapRole(targetRoleInput);
  const lines = text
    .replace(/([A-Za-z\)])(20\d\d|19\d\d)/g, "$1 $2")
    .replace(/[•●◦–—→]+/g, "- ")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const sections = { education: [], skills: [], experience: [], projects: [] };
  let current = "experience";
  lines.forEach((line) => {
    const lower = line.toLowerCase();
    if (/(education|university|bachelor|gpa|coursework)/.test(lower)) return (current = "education");
    if (/(skill|language|framework|tool)/.test(lower)) return (current = "skills");
    if (/(project|research|hackathon|capstone)/.test(lower)) return (current = "projects");
    if (/(intern|experience|engineer|developer|company)/.test(lower)) current = "experience";
    sections[current].push(line);
  });

  const education = sections.education.length
    ? [
        {
          school: sections.education[0] || "",
          degree: sections.education[1] || "",
          location: "",
          start: "",
          end: "",
          details: { awards: [], courses: [], ta: [] },
        },
      ]
    : [];

  return {
    name: "Candidate Name",
    contact: { email: "", linkedin: "", website: "" },
    education,
    skills: { languages: sections.skills, tools: [], other: [] },
    internships: parseLines(sections.experience),
    projects: parseLines(sections.projects),
    meta: { targetRole },
  };
}

export function generateLatex(cv) {
  const latex = renderLatex(cv);
  return scrubLatexMath(latex);
}

function parseEntries(text, fallback) {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  return blocks.map((block) => {
    const lines = block.split(/\n/).map((l) => l.trim()).filter(Boolean);
    const heading = lines.shift() || fallback;
    const bullets = lines
      .flatMap((l) => l.split(/[-*]/))
      .map((b) => b.trim())
      .filter(Boolean)
      .map((rawText) => ({ rawText }))
      .filter((b) => b.rawText);
    return { company: heading, role: heading, location: "", start: "", end: "", bullets };
  });
}

function parseLines(lines) {
  const entries = [];
  let current = null;
  lines.forEach((l) => {
    if (/^[-*]/.test(l)) {
      if (!current) current = { company: "Experience", role: "", location: "", start: "", end: "", bullets: [] };
      current.bullets.push({ rawText: l.replace(/^[-*]\s*/, "") });
    } else if (looksHeading(l)) {
      if (current) entries.push(current);
      current = { company: l, role: l, location: "", start: "", end: "", bullets: [] };
    } else if (current && current.bullets.length) {
      current.bullets[current.bullets.length - 1].rawText += " " + l;
    }
  });
  if (current) entries.push(current);
  return entries;
}

function looksHeading(line) {
  return /Intern|Engineer|Developer|Project|Research|Company/i.test(line);
}
