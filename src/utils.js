import fs from "fs";
import path from "path";

export function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function sanitizeLatex(text = "") {
  return text
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/{/g, "\\{")
    .replace(/}/g, "\\}")
    .replace(/\^/g, "\\^{}")
    .replace(/~/g, "\\~{}");
}

export function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    return val
      .split(/\n|,/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

export function scrubLatexMath(latex = "") {
  // Remove accidental math mode tokens that can break \item rendering.
  let out = latex.replace(/\$\$/g, " ").replace(/\$/g, " ");
  // Strip common markdown fences if they sneak past earlier handling.
  out = out.replace(/```(?:latex)?/gi, "");
  return out;
}
