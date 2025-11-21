import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import { PrismaClient } from "@prisma/client";
import { v4 as uuid } from "uuid";
import mime from "mime-types";
import { fileURLToPath } from "url";
import { ensureDir, scrubLatexMath } from "./utils.js";
import PDFDocument from "pdfkit";
import { normalizeStructuredToCV, normalizeRawTextToCV, generateLatex } from "./cv/pipeline.js";
import { analyzeCV, scoreCV } from "./cv/intelligence.js";
import { compileLatex, getLatexEngine } from "./latex.js";
import { handleSubscribe } from "./subscribe.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const prisma = new PrismaClient();

const uploadsDir = path.join(__dirname, "../uploads");
const generatedDir = path.join(__dirname, "../generated");
ensureDir(uploadsDir);
ensureDir(generatedDir);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "..")));
app.use("/generated", express.static(generatedDir));

// Auth helpers
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const COOKIE_NAME = "telo_token";
const LATEX_ENGINE = getLatexEngine();
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/subscribe", handleSubscribe);

app.post("/api/auth/signup", async (req, res) => {
  try {
    const { email, password, name } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "Email and password are required." });
    if (!validateEmail(email)) return res.status(400).json({ error: "Invalid email." });
    if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters." });

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) return res.status(409).json({ error: "Email already in use." });

    const passwordHash = await bcrypt.hash(password, 11);
    const user = await prisma.user.create({
      data: { email: normalizedEmail, passwordHash, name: name?.trim() || null },
      select: { id: true, email: true, name: true, isMentor: true, isAdmin: true },
    });
    setAuthCookie(res, user.id);
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Signup failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "Email and password are required." });
    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) return res.status(401).json({ error: "Invalid email or password." });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid email or password." });
    setAuthCookie(res, user.id);
    res.json({ id: user.id, email: user.email, name: user.name, isMentor: user.isMentor, isAdmin: user.isAdmin });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie(COOKIE_NAME, { ...COOKIE_OPTIONS, maxAge: 0 });
  res.json({ ok: true });
});

app.get("/api/users/me", requireAuthOptional, (req, res) => {
  if (!req.user) return res.status(401).json({ user: null });
  res.json({ id: req.user.id, email: req.user.email, name: req.user.name, isMentor: req.user.isMentor, isAdmin: req.user.isAdmin });
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || "";
    cb(null, `${Date.now()}-${uuid()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const mimeType = file.mimetype;
    if (
      mimeType === "application/pdf" ||
      mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Please upload PDF or DOCX."));
    }
  },
});

app.post("/api/cv/upload", requireAuth, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "File is required" });
    }
    const targetRole = req.body.targetRole || "Software Engineering intern";
    const notes = req.body.notes || "";

    const rawText = await extractTextFromFile(req.file.path, req.file.mimetype);
    const cv = normalizeRawTextToCV(rawText, targetRole);
    const latex = await generateLatex(cv);
    const diagnostics = analyzeCV(cv);
    const score = scoreCV(cv, diagnostics);
    const record = await saveCvAndPdf({
      latex,
      userId: req.user.id,
      targetRole,
      sourceType: "upload",
      title: `${targetRole} — from upload`,
      diagnostics,
      score,
    });

    res.json(record);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate CV" });
  }
});

app.post("/api/cv/structured", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.targetRole) {
      return res.status(400).json({ error: "targetRole is required" });
    }

    const cv = normalizeStructuredToCV(body);
    const latex = await generateLatex(cv);
    const diagnostics = analyzeCV(cv);
    const score = scoreCV(cv, diagnostics);

    const record = await saveCvAndPdf({
      latex,
      userId: req.user.id,
      targetRole: body.targetRole,
      sourceType: "structured",
      title: `${body.targetRole} — structured`,
      diagnostics,
      score,
    });

    res.json(record);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate CV" });
  }
});

app.get("/api/cv", requireAuth, async (req, res) => {
  const list = await prisma.generatedCV.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, createdAt: true, targetRole: true, pdfPath: true },
  });
  const result = list.map((item) => ({
    ...item,
    pdfUrl: `/generated/${path.basename(item.pdfPath)}`,
  }));
  res.json(result);
});

async function extractTextFromFile(filePath, mimeType) {
  if (mimeType === "application/pdf") {
    const dataBuffer = fs.readFileSync(filePath);
    const parsed = await pdfParse(dataBuffer);
    return parsed.text || "";
  }
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const { value } = await mammoth.extractRawText({ path: filePath });
    return value || "";
  }
  throw new Error("Unsupported file type");
}

function buildStructuredFromText(rawText = "", notes = "") {
  const sections = splitSections(rawText);
  return {
    headline: sections.headline || "",
    education: sections.education,
    experience: sections.experience,
    projects: sections.projects,
    skills: sections.skills,
    extra: sections.extra,
    notes,
    rawText,
  };
}

function splitSections(text = "") {
  const chunks = text.split(/\n(?=[A-Z][A-Za-z ]{2,}:)/g);
  const result = {
    headline: "",
    education: [],
    experience: [],
    projects: [],
    skills: [],
    extra: [],
  };

  chunks.forEach((chunk) => {
    const lower = chunk.toLowerCase();
    if (lower.includes("education")) result.education.push(chunk.trim());
    else if (lower.includes("experience") || lower.includes("employment") || lower.includes("internship"))
      result.experience.push(chunk.trim());
    else if (lower.includes("project")) result.projects.push(chunk.trim());
    else if (lower.includes("skill")) result.skills.push(chunk.trim());
    else result.extra.push(chunk.trim());
  });

  return result;
}

async function saveCvAndPdf({ latex, userId, targetRole, sourceType, title, diagnostics, score }) {
  const id = uuid();
  const pdfFile = `${id}.pdf`;
  const pdfPath = path.join(generatedDir, pdfFile);
  let compiled = true;
  const safeLatex = scrubLatexMath(latex);
  try {
    const pdfBuffer = await compileLatex(safeLatex);
    fs.writeFileSync(pdfPath, pdfBuffer);
  } catch (e) {
    compiled = false;
    const msg =
      e.code === "NO_LATEX_ENGINE"
        ? "No LaTeX engine found; using preview."
        : `LaTeX compile failed: ${e.message}`;
    console.warn(msg);
    fs.writeFileSync(pdfPath, buildPreviewPdf(safeLatex));
  }

  const saved = await prisma.generatedCV.create({
    data: {
      userId,
      targetRole,
      sourceType,
      title,
      latexSource: safeLatex,
      pdfPath,
    },
  });

  return {
    id: saved.id,
    title: saved.title,
    targetRole: saved.targetRole,
    latexSource: saved.latexSource,
    pdfUrl: `/generated/${pdfFile}`,
    compiled,
    diagnostics,
    score,
  };
}

function truncateStructured(body = {}) {
  const limit = (val, max = 4000) => {
    if (!val) return "";
    if (typeof val === "string") return val.slice(0, max);
    return val;
  };
  return {
    targetRole: limit(body.targetRole, 200),
    headline: limit(body.headline, 400),
    education: body.education,
    experience: body.experience,
    projects: body.projects,
    skills: body.skills,
    extra: body.extra,
    educationText: limit(body.educationText, 4000),
    experienceText: limit(body.experienceText, 4000),
    projectsText: limit(body.projectsText, 3000),
    skillsText: limit(body.skillsText, 1000),
    extraText: limit(body.extraText, 2000),
  };
}

// Basic error formatter
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err.message?.includes("Unsupported file type")) {
    return res.status(400).json({ error: err.message });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Unexpected error" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Telo.io server running on http://localhost:${PORT}`);
  console.log(`LaTeX engine detected: ${LATEX_ENGINE}`);
});

function buildPreviewPdf(latexSource) {
  const doc = new PDFDocument({ margin: 60 });
  const chunks = [];
  doc.on("data", (c) => chunks.push(c));
  doc.fontSize(18).text("Telo.io CV Preview", { underline: true });
  doc.moveDown();
  doc.fontSize(11).text("LaTeX source (preview):");
  doc.moveDown();
  doc.fontSize(9).text(latexSource.slice(0, 4000));
  doc.addPage().fontSize(9).text(latexSource.slice(4000));
  doc.end();
  return Buffer.concat(chunks);
}

function setAuthCookie(res, userId) {
  const token = jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "7d" });
  res.cookie(COOKIE_NAME, token, COOKIE_OPTIONS);
}

async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Unauthorized" });
  }
}

async function requireAuthOptional(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    req.user = user || null;
  } catch (e) {
    req.user = null;
  }
  next();
}

function validateEmail(email = "") {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}
