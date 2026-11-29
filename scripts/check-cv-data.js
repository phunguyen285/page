#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════
   CHECK THE CV BEFORE IT IS PUBLISHED

   The CV repository's "Publish CV to website" workflow runs
   this on the files it is about to publish. It reads them
   with the website's own parser (assets/cv-parse.js), so if
   it passes, the website can show them.

     node scripts/check-cv-data.js <folder>   check the files in <folder>
     node scripts/check-cv-data.js --list     print the names of the files the website reads

   Fails (exit code 1) when a section would come out empty or a
   file is missing; that stops the publish, and the website keeps
   showing the previous version. Warns, without failing, about
   LaTeX the website shows only as plain text.
═══════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs');
const path = require('path');
const CV = require('../assets/cv-parse.js');

const args = process.argv.slice(2);
if (args[0] === '--list') {
  console.log(Object.keys(CV.FILES).map((k) => CV.FILES[k]).join('\n'));
  process.exit(0);
}
if (!args[0]) {
  console.error('Usage: node scripts/check-cv-data.js <folder>   |   --list');
  process.exit(2);
}
const dir = args[0];

const errors = [];
const warnings = [];
const summary = [];

// LaTeX commands the website turns into formatting. Anything else is shown as its plain text.
const SUPPORTED = new Set(['textbf', 'textit', 'emph', 'href', 'footnotemark', 'dagger']);
// Structure around the table, which the website skips.
const STRUCTURE = new Set(['begin', 'end', 'renewcommand', 'setcounter', 'thefootnote', 'fnsymbol',
  'arabic', 'footnotetext', 'subsection', 'textwidth']);

function read(role) {
  const name = CV.FILES[role];
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) { errors.push(`${name}: the file is missing.`); return null; }
  const text = fs.readFileSync(file, 'utf8');
  if (!text.trim()) { errors.push(`${name}: the file is empty.`); return null; }
  return text;
}

/* LaTeX inside a table that the website will only show as plain text */
function lintTable(name, text) {
  const body = CV.stripComments(text);
  const m = body.match(/\\begin\{longtable\}[\s\S]*?\n([\s\S]*?)\\end\{longtable\}/);
  if (!m) return;
  const seen = new Set();
  (m[1].match(/\\([a-zA-Z]+)/g) || []).forEach((c) => {
    const cmd = c.slice(1);
    if (!SUPPORTED.has(cmd) && !STRUCTURE.has(cmd) && !seen.has(cmd)) {
      seen.add(cmd);
      warnings.push(`${name}: \\${cmd} has no effect on the website (its text is shown plainly).`);
    }
  });
  if (/\\href\{[^}]*\}\s*\{[^}]*\\/.test(m[1])) {
    warnings.push(`${name}: a link's text contains a command, e.g. \\href{url}{\\textbf{Name}}; ` +
      'the website cannot show that. Write \\textbf{\\href{url}{Name}} instead.');
  }
}

/* A table of rows: "date & text \\" */
function checkTable(role, label) {
  const text = read(role);
  if (text === null) return;
  const rows = CV.parseLongtable(text);
  if (!rows.length) errors.push(`${CV.FILES[role]}: no rows found — ${label} would be empty on the website.`);
  lintTable(CV.FILES[role], text);
  summary.push([label, rows.length]);
}

/* Entries of a date line plus detail lines */
function checkTimeline(role, label) {
  const text = read(role);
  if (text === null) return;
  const entries = CV.groupRows(CV.parseLongtable(text));
  if (!entries.length) errors.push(`${CV.FILES[role]}: no entries found — ${label} would be empty on the website.`);
  lintTable(CV.FILES[role], text);
  summary.push([label, entries.length]);
}

checkTable('interest', 'Interests');
checkTimeline('education', 'Education');
checkTimeline('research', 'Research experience');
checkTimeline('professional', 'Professional experience');
checkTimeline('other', 'Other experience');
checkTable('awards', 'Awards & grants');
checkTable('service', 'Academic service');

// Projects: each needs its name in bold on the first line
(function () {
  const text = read('projects');
  if (text === null) return;
  const entries = CV.groupRows(CV.parseLongtable(text));
  if (!entries.length) errors.push('projects.tex: no projects found — the Projects page would be empty.');
  entries.forEach((e) => {
    if ((e.lines[0] || '').indexOf('<strong>') < 0) {
      warnings.push(`projects.tex: the project dated ${e.year} has no bold name; write its first line as \\textbf{\\href{url}{Name}} --- Funder.`);
    }
  });
  lintTable('projects.tex', text);
  summary.push(['Projects', entries.length]);
})();

// Publications: the sections the website shows
(function () {
  const text = read('bib');
  if (text === null) return;
  const entries = CV.parseBib(text);
  if (!entries.length) { errors.push('ref.bib: no entries found — the Publications page would be empty.'); return; }
  const SHOWN = { J: 'Journal articles', R: 'Working papers', C: 'Conference proceedings', T: 'Presentations', B: 'Books & chapters' };
  const count = {};
  entries.forEach((e) => {
    const kw = (e.keywords || '').trim();
    if (!e.title) errors.push(`ref.bib: the entry ${e.key} has no title.`);
    if (!kw) warnings.push(`ref.bib: the entry ${e.key} has no keywords={…}, so it appears in no section.`);
    else if (!SHOWN[kw]) warnings.push(`ref.bib: the entry ${e.key} has keywords={${kw}}, which the website does not show.`);
    count[kw] = (count[kw] || 0) + 1;
  });
  Object.keys(SHOWN).forEach((k) => summary.push([SHOWN[k], count[k] || 0]));
})();

// ── Report ──
console.log('What the website will show:');
summary.forEach(([label, n]) => console.log(`  ${String(n).padStart(3)}  ${label}`));
warnings.forEach((w) => console.log(`::warning::${w}`));
if (errors.length) {
  errors.forEach((e) => console.log(`::error::${e}`));
  console.log(`\nNot published: ${errors.length} problem(s) above. The website keeps showing the previous version.`);
  process.exit(1);
}
console.log('\nAll sections can be read.');
