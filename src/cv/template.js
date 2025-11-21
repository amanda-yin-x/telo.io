export function renderLatex(cv) {
  const contact = cv.contact || {};
  const edu = cv.education || [];
  const skills = cv.skills || { languages: [], tools: [], other: [] };
  const internships = cv.internships || [];
  const projects = cv.projects || [];

  const name = cv.name || "Candidate Name";
  const website = contact.website || "website.com";
  const linkedin = contact.linkedin || "linkedin.com/in/handle";
  const email = contact.email || "email@example.com";

  const eduBlock = (edu || [])
    .filter((e) => e.school || e.degree)
    .map((e) => {
      const courses = (e.courses || []).join(", ");
      const awards = (e.awards || []).join(", ");
      const tas = (e.taships || []).join(", ");
      const dateString = e.dateRange || (e.start || e.end ? `${e.start || ""}${e.start && e.end ? " – " : ""}${e.end || ""}` : "");
      const date = dateString ? tex(dateString) : "";
      const loc = e.location ? tex(e.location) : "";
      return `
\\resumeSubheading
{${tex(e.institution || e.school || "")}}{${date}}
{${tex(e.degree)}}{${loc}}
\\vspace{-4pt}
\\begin{itemize}[leftmargin=0.15in, label={}]
  \\small{\\item{
   ${courses ? `\\textbf{Courses:} ${tex(courses)} \\\\` : ""}%
   ${awards ? `\\textbf{Awards:} ${tex(awards)} \\\\` : ""}%
   ${tas ? `\\textbf{TAships (Teaching Assistant):} ${tex(tas)} \\\\` : ""}%
  }}
\\end{itemize}
`;
    })
    .join("\\vspace{-10pt}");

  const skillsBlock =
    (skills.languages?.length || skills.tools?.length || skills.other?.length) &&
    `
\\section{Skills}
\\begin{itemize}[leftmargin=0.15in, label={}]
  \\small{\\item{
    \\textbf{Languages}: ${tex((skills.languages || []).join(", "))} \\\\
    \\textbf{Tools/Frameworks}: ${tex((skills.tools || []).join(", "))} \\\\
    \\textbf{Skills}: ${tex((skills.other || []).join(", "))} \\\\
  }}
\\end{itemize}
`;

  const internshipBlock = (internships || [])
    .filter((r) => (r.bullets || []).length)
    .map((r) => {
      const heading = `${tex(r.role)} $|$ \\footnotesize\\emph{${tex(
        [r.teamOrGroup, r.company].filter(Boolean).join(", ")
      )}${r.location ? ", " + tex(r.location) : ""}}`;
      const dateString = r.dateRange || (r.start || r.end ? `${r.start || ""}${r.start && r.end ? " – " : ""}${r.end || ""}` : "");
      const date = dateString ? tex(dateString) : "";
      const bulletItems = (r.bullets || []).map((b) => `\\resumeItem{${tex(b.rawText || b)}}`).join("\n");
      if (!bulletItems) return "";
      return `
\\resumeProjectHeading
  {${heading}}{${date}}
\\resumeItemListStart
${bulletItems}
\\resumeItemListEnd
`;
    })
    .join("\\vspace{-6pt}");

  const projectsBlock = (projects || [])
    .filter((p) => (p.bullets || []).length)
    .map((p) => {
      const heading = `${tex(p.name)} $|$ \\footnotesize\\emph{${tex((p.tech || []).join(", "))}}`;
      const dateString = p.end || p.start ? `${p.start || ""}${p.start && p.end ? " – " : ""}${p.end || ""}` : "";
      const date = dateString ? tex(dateString) : "";
      const bulletItems = (p.bullets || []).map((b) => `\\resumeItem{${tex(b.rawText || b)}}`).join("\n");
      if (!bulletItems) return "";
      return `
\\resumeProjectHeading
  {${heading}}{${date}}
\\resumeItemListStart
${bulletItems}
\\resumeItemListEnd
`;
    })
    .join("\\vspace{-6pt}");

  return `\\documentclass[letterpaper,11pt]{article}
\\usepackage{latexsym}
\\usepackage{amssymb}
\\usepackage[empty]{fullpage}
\\usepackage{titlesec}
\\usepackage{marvosym}
\\usepackage[usenames,dvipsnames]{color}
\\usepackage{verbatim}
\\usepackage{enumitem}
\\usepackage{hyperref}
\\usepackage{fancyhdr}
\\usepackage[english]{babel}

\\pagestyle{fancy}
\\fancyhf{}
\\raggedbottom
\\raggedright
\\setlength{\\tabcolsep}{0in}

\\addtolength{\\oddsidemargin}{-.5in}
\\addtolength{\\evensidemargin}{-.5in}
\\addtolength{\\textwidth}{1in}
\\addtolength{\\topmargin}{-.5in}
\\addtolength{\\textheight}{1.0in}

\\urlstyle{same}
\\hypersetup{hidelinks}
\\titleformat{\\section}{\\vspace{-2pt}\\scshape\\raggedright\\large}{}{0em}{}[\\color{black}\\titlerule \\vspace{-6pt}]

\\newcommand{\\resumeItem}[1]{\\item\\small{#1 \\vspace{-2pt}}}
\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-2pt}\\item
    \\begin{tabular*}{1\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & #2 \\\\
      \\textit{\\small#3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-7pt}
}
\\newcommand{\\resumeProjectHeading}[2]{
    \\item
    \\begin{tabular*}{1.001\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\small#1 & \\textit{\\small #2}\\\\
    \\end{tabular*}\\vspace{-7pt}
}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}[leftmargin=0.15in, label={}]}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-6pt}}

\\begin{document}

\\begin{center}
    \\textbf{\\Huge \\scshape ${tex(name)}} \\\\
    \\small ${tex(website)} $|$ ${tex(linkedin)} $|$ ${tex(email)}
\\end{center}

\\section{Education}
\\begin{itemize}[leftmargin=0.15in, label={}]
${eduBlock || "\\textit{Add education}"} 
\\end{itemize}

${skillsBlock}

\\section{Internships}
\\begin{itemize}[leftmargin=0.15in, label={}]
${internshipBlock || "\\item \\textit{Add internships}"} 
\\end{itemize}

\\section{Projects and Research}
\\begin{itemize}[leftmargin=0.15in, label={}]
${projectsBlock || "\\item \\textit{Add projects/research}"} 
\\end{itemize}

\\end{document}
`;
}

function tex(val) {
  return (val || "")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/{/g, "\\{")
    .replace(/}/g, "\\}")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
}
