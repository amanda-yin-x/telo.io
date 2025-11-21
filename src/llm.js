import OpenAI from "openai";
import { sanitizeLatex } from "./utils.js";

const systemPrompt = `
You are an expert CV writer and LaTeX template generator for STEM students applying to software engineering, data science, and quant roles.
You receive a structured JSON object describing a CV that has already been filtered to the most important content.
Your tasks:
- Use ONLY the information provided (do not hallucinate new internships or degrees).
- Rewrite bullets to be concise, impact-focused, and quantified where possible.
- Use strong action verbs.
- Keep the CV to ONE page.
- Output valid LaTeX for a modern, minimal Telo.io CV template.
- Do not include explanations or markdown, only LaTeX code.
`;

let openaiClient = null;
function getClient() {
  if (process.env.OPENAI_API_KEY && !openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

export async function generateLatexFromContent(selectedCV, targetRole) {
  const client = getClient();
  if (!client) {
    return buildFallbackLatex(selectedCV, targetRole);
  }

  const userPrompt = `
Here is a candidate’s selected CV content and target role. Use ONLY the provided data to create a one-page LaTeX CV.
Target role: ${targetRole}
SelectedCV JSON:
${JSON.stringify(selectedCV, null, 2)}
`;

  const chat = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.4,
  });

  const latex = (chat.choices[0]?.message?.content || "").trim();
  return stripCodeFences(latex);
}

function stripCodeFences(str) {
  return str.replace(/^\s*```(?:latex)?/i, "").replace(/```\s*$/i, "").trim();
}

function buildFallbackLatex(selectedCV = {}, targetRole = "") {
  const headline = selectedCV.headline || targetRole;
  const edu = findSection(selectedCV, "EDUCATION");
  const exp = findSection(selectedCV, "EXPERIENCE");
  const proj = findSection(selectedCV, "PROJECTS");
  const skills = findSection(selectedCV, "SKILLS");
  const extra = findSection(selectedCV, "EXTRA");

  return `
\\documentclass[11pt]{article}
\\usepackage[margin=0.7in]{geometry}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{hyperref}
\\setlist[itemize]{leftmargin=*, itemsep=2pt, topsep=2pt}
\\pagenumbering{gobble}
\\titleformat{\\section}{\\bfseries\\large}{}{0pt}{}[\\titlerule]
\\begin{document}
{\\Large Telo.io Candidate}\\\\
${sanitizeLatex(headline || targetRole || "")}\\\\[4pt]
Target role: ${sanitizeLatex(targetRole)}

\\vspace{6pt}
\\section*{Education}
${renderItems(edu)}

\\section*{Experience}
${renderGrouped(exp)}

\\section*{Projects}
${renderGrouped(proj)}

\\section*{Skills}
${skills.length ? skills.flat().join(", ") : "See projects/experience"}

${extra.length ? `\\section*{Extra}\n${renderBullets(extra.flat())}` : ""}
\\end{document}
`;
}

function findSection(selectedCV, type) {
  const match = (selectedCV.sections || []).find((s) => s.type === type);
  return match ? match.items || [] : [];
}

function renderGrouped(items = []) {
  if (!items.length) return "\\textit{Not provided}";
  return items
    .map((item) => {
      const header = [item.title, item.company].filter(Boolean).join(" — ");
      const bullets = renderBullets(item.bullets || []);
      return `{\\bf ${sanitizeLatex(header || "Role")}}\\\\${bullets}`;
    })
    .join("\\\\[6pt]\n");
}

function renderItems(arr = []) {
  if (!arr.length) return "\\textit{Not provided}";
  return arr.map((v) => sanitizeLatex(v.text || v.toString())).join("\\\\[4pt]\n");
}

function renderBullets(arr = []) {
  if (!arr.length) return "\\textit{Not provided}";
  const items = arr.map((b) => `\\item ${sanitizeLatex(b.text || b)}`).join("\n");
  return `\\begin{itemize}\n${items}\n\\end{itemize}`;
}
