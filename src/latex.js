import { exec, execSync } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { ensureDir } from "./utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let detectedEngine = null;

export function getLatexEngine() {
  if (detectedEngine) return detectedEngine;
  return (detectedEngine = detectEngine());
}

function detectEngine() {
  const hasTectonic = commandExists("tectonic");
  if (hasTectonic) return "tectonic";
  const hasPdfLatex = commandExists("pdflatex");
  if (hasPdfLatex) return "pdflatex";
  return "none";
}

function commandExists(cmd) {
  try {
    execSync(`command -v ${cmd}`, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export async function compileLatex(source) {
  const engine = getLatexEngine();
  if (engine === "none") {
    const err = new Error("No LaTeX engine found (install tectonic or pdflatex)");
    err.code = "NO_LATEX_ENGINE";
    throw err;
  }

  const tmpDir = path.join(__dirname, `../.latex-tmp-${Date.now()}`);
  ensureDir(tmpDir);
  const texPath = path.join(tmpDir, "cv.tex");
  fs.writeFileSync(texPath, source, "utf8");

  const cmd =
    engine === "tectonic"
      ? `tectonic -o ${tmpDir} ${texPath}`
      : `pdflatex -interaction=batchmode -halt-on-error -output-directory ${tmpDir} ${texPath}`;

  await runCommand(cmd);

  const pdfPath = path.join(tmpDir, "cv.pdf");
  if (!fs.existsSync(pdfPath)) {
    throw new Error("LaTeX engine did not produce a PDF");
  }
  const buffer = fs.readFileSync(pdfPath);
  cleanup(tmpDir);
  return buffer;
}

function runCommand(command) {
  return new Promise((resolve, reject) => {
    exec(command, { timeout: 25000 }, (error, stdout, stderr) => {
      if (error) {
        return reject(new Error(stderr || stdout || error.message));
      }
      resolve();
    });
  });
}

function cleanup(tmpDir) {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
}
