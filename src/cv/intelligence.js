import { TARGET_ROLE } from "./roles.js";

const ROLE_KEYWORDS = {
  [TARGET_ROLE.SWE]: ["rust", "c++", "go", "java", "typescript", "api", "latency", "throughput", "scalability"],
  [TARGET_ROLE.DATA_SCIENCE]: ["python", "pandas", "sklearn", "regression", "classification", "xgboost", "model", "dataset"],
  [TARGET_ROLE.QUANT]: ["alpha", "signal", "backtest", "p&l", "risk", "volatility", "time series"],
  [TARGET_ROLE.GENERIC_TECH]: ["python", "java", "c++", "sql", "cloud"],
};

export function analyzeCV(input) {
  const sections = buildSectionQualities(input);
  const globalIssues = [];
  const hasIntern = sections.find((s) => s.section === "EXPERIENCE")?.present;
  const hasProjects = sections.find((s) => s.section === "PROJECTS")?.present;
  const totalBullets = sections.reduce((sum, s) => sum + s.bulletCount, 0);
  const skillsSection = sections.find((s) => s.section === "SKILLS");

  if (!hasIntern && !hasProjects) globalIssues.push("NO_EXPERIENCE_OR_PROJECTS");
  if (totalBullets < 4) globalIssues.push("LOW_BULLET_COUNT");
  if (!skillsSection?.present) globalIssues.push("NO_SKILLS");

  const globalMessages = [];
  if (globalIssues.includes("NO_EXPERIENCE_OR_PROJECTS"))
    globalMessages.push("We didn’t find internships or projects. Add at least one with 3–4 bullets.");
  if (globalIssues.includes("LOW_BULLET_COUNT"))
    globalMessages.push("Bullets are sparse. Add detail on what you built, how, and the impact.");
  if (globalIssues.includes("NO_SKILLS"))
    globalMessages.push("No Skills section detected. Add languages/tools (e.g., Python, C++, SQL, PyTorch).");

  return { isSufficient: !globalIssues.length, globalIssues, globalMessages, sections };
}

export function scoreCV(input, diagnostics) {
  const sections = diagnostics.sections || [];
  const hasSection = (name) => sections.find((s) => s.section === name)?.present;

  const completeness =
    hasSection("EXPERIENCE") && hasSection("EDUCATION") && hasSection("SKILLS") ? 100 : hasSection("EXPERIENCE") ? 70 : 50;

  const roleRelevance =
    average(sections.filter((s) => s.section === "EXPERIENCE" || s.section === "PROJECTS").map((s) => s.roleRelevanceScore * 100)) || 30;

  const impact =
    average(sections.filter((s) => s.section === "EXPERIENCE" || s.section === "PROJECTS").map((s) => s.quantifiableBulletRatio * 100)) || 30;

  const skillCount =
    (input.skills?.languages?.length || 0) +
    (input.skills?.tools?.length || 0) +
    (input.skills?.other?.length || 0);
  const technical = hasSection("SKILLS")
    ? Math.min(100, skillCount * 4 + roleRelevance * 0.3)
    : 30;

  const structure =
    100 -
    (diagnostics.globalIssues.includes("LOW_BULLET_COUNT") ? 20 : 0);

  const overall = Math.round(
    0.25 * completeness + 0.25 * roleRelevance + 0.2 * impact + 0.2 * technical + 0.1 * structure
  );

  const band = overall >= 80 ? "STRONG" : overall >= 60 ? "DECENT" : "WEAK";

  return {
    overall,
    band,
    components: {
      completeness: Math.round(completeness),
      roleRelevance: Math.round(roleRelevance),
      impact: Math.round(impact),
      technical: Math.round(technical),
      structure: Math.max(0, Math.round(structure)),
    },
  };
}

function buildSectionQualities(input) {
  const sections = ["EDUCATION", "EXPERIENCE", "PROJECTS", "SKILLS"];
  return sections.map((section) => {
    const bullets = gatherBullets(input, section);
    const present = section === "SKILLS" ? hasSkills(input.skills) : bullets.length > 0;
    const quantifiableCount = bullets.filter((b) => /\d|%|\$|users|requests|latency|throughput|gb|tb|ms/.test((bulletText(b) || "").toLowerCase())).length;
    const keywords = ROLE_KEYWORDS[input.meta?.targetRole] || [];
    const roleMatch = bullets.reduce((acc, b) => {
      const lower = (bulletText(b) || "").toLowerCase();
      const hits = keywords.filter((k) => lower.includes(k)).length;
      return acc + hits;
    }, 0);
    return {
      section,
      present,
      bulletCount: bullets.length,
      quantifiableBulletRatio: bullets.length ? quantifiableCount / bullets.length : 0,
      roleRelevanceScore: bullets.length ? Math.min(1, roleMatch / Math.max(5, bullets.length)) : 0,
      issues: [],
      humanMessages: [],
    };
  });
}

function gatherBullets(input, section) {
  if (section === "EXPERIENCE") return (input.internships || []).flatMap((e) => e.bullets || []);
  if (section === "PROJECTS") return (input.projects || []).flatMap((p) => p.bullets || []);
  if (section === "EDUCATION") return input.education || [];
  return [];
}

function bulletText(b) {
  if (typeof b === "string") return b;
  if (!b) return "";
  if (Array.isArray(b)) return b.join(" ");
  return b.rawText || b.text || b.toString?.() || "";
}

function hasSkills(skills) {
  return !!(
    skills &&
    ((skills.languages && skills.languages.length) ||
      (skills.tools && skills.tools.length) ||
      (skills.other && skills.other.length))
  );
}

function average(nums = []) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}
