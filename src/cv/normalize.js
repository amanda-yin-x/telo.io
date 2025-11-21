import { TARGET_ROLE, mapRole } from "./roles.js";
import { toArray } from "../utils.js";
import { v4 as uuid } from "uuid";

export function normalizeFromStructured(body = {}) {
  const targetRole = mapRole(body.targetRole);
  return {
    targetRole,
    headline: body.headline || body.summary || "",
    education: normalizeLines(body.education || body.educationText, "EDUCATION"),
    experiences: normalizeEntries(body.experience || body.experienceText, "EXPERIENCE"),
    projects: normalizeEntries(body.projects || body.projectsText, "PROJECTS"),
    skills: toArray(body.skills || body.skillsText),
    extraBullets: normalizeLines(body.extra || body.extraText, "EXTRA"),
  };
}

export function normalizeFromRawText(rawText = "", targetRoleInput = "") {
  const targetRole = mapRole(targetRoleInput);
  const sections = roughSplitSections(rawText);
  return {
    targetRole,
    headline: sections.headline,
    education: normalizeLines(sections.education, "EDUCATION"),
    experiences: normalizeEntries(sections.experience, "EXPERIENCE"),
    projects: normalizeEntries(sections.projects, "PROJECTS"),
    skills: toArray(sections.skills),
    extraBullets: normalizeLines(sections.extra, "EXTRA"),
  };
}

function normalizeLines(data, section) {
  const arr = toArray(data);
  return arr.map((text) => ({
    id: uuid(),
    section,
    text,
  }));
}

function normalizeEntries(data, section) {
  const lines = toArray(data);
  if (!lines.length && typeof data === "string") {
    return [];
  }
  return lines.map((text) => ({
    id: uuid(),
    title: guessTitle(text),
    company: "",
    bullets: toBullets(text, section),
  }));
}

function toBullets(text = "", section) {
  const split = text
    .split(/\n|•|-/)
    .map((t) => t.trim())
    .filter(Boolean);
  return split.map((b) => ({
    id: uuid(),
    text: b,
    section,
  }));
}

function guessTitle(text = "") {
  const parts = text.split(/,|-/);
  return parts[0]?.trim() || "Experience";
}

function roughSplitSections(text = "") {
  const lines = text.split(/\n+/);
  const buckets = { headline: "", education: [], experience: [], projects: [], skills: [], extra: [] };
  let current = "extra";
  lines.forEach((line) => {
    const l = line.trim();
    if (!l) return;
    const lower = l.toLowerCase();
    if (lower.startsWith("education")) return (current = "education");
    if (lower.includes("experience") || lower.includes("employment") || lower.includes("internship")) return (current = "experience");
    if (lower.includes("project")) return (current = "projects");
    if (lower.includes("skill")) return (current = "skills");
    if (!buckets.headline && current === "extra") buckets.headline = l;
    buckets[current].push(l);
  });
  return buckets;
}
