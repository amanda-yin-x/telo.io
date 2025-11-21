# Telo.io

AI + mentor CV generator with structured/upload flows and LaTeX output.

## Tech stack
- Node.js + Express + Prisma (SQLite for development)
- OpenAI (bullet rewriting optional)
- Tectonic for LaTeX → PDF

## Setup
1) Install dependencies  
   `npm install`

2) Environment  
   Create `.env` with:  
   `JWT_SECRET=your-secret`  
   `OPENAI_API_KEY=your-openai-key`

3) Database  
   `npx prisma generate`  
   `npx prisma migrate dev --name init`

4) Run  
   `npm run dev`  
   App runs at `http://localhost:3000` (or set `PORT=3001 npm run dev` if 3000 is busy).

## Auth
- Email/password auth (JWT in HttpOnly cookie). Use `auth.html` to sign up/login.

## Try Beta
- Structured flow: `try-beta-structured.html`
- Upload flow: `try-beta-upload.html`

## LaTeX
- Install tectonic for real PDFs: `brew install tectonic`

## Git workflow (with GitHub repo amanda-yin-x/telo.io)
```
git init
git add .
git commit -m "v1"
git remote add origin https://github.com/amanda-yin-x/telo.io.git
git branch -M main
git push -u origin main
```
`.env` is ignored by `.gitignore`; do not commit secrets.
