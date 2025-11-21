export const TARGET_ROLE = {
  SWE: "SWE",
  DATA_SCIENCE: "DATA_SCIENCE",
  QUANT: "QUANT",
  GENERIC_TECH: "GENERIC_TECH",
};

export function mapRole(targetRole = "") {
  const r = (targetRole || "").toLowerCase();
  if (r.includes("quant")) return TARGET_ROLE.QUANT;
  if (r.includes("data")) return TARGET_ROLE.DATA_SCIENCE;
  if (r.includes("ml") || r.includes("ai")) return TARGET_ROLE.DATA_SCIENCE;
  if (r.includes("swe") || r.includes("software") || r.includes("engineer")) return TARGET_ROLE.SWE;
  return TARGET_ROLE.GENERIC_TECH;
}
