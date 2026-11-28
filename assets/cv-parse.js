/* ═══════════════════════════════════════════════════════
   CV PARSER — reads the CV's LaTeX files (cv-data/*.tex and
   cv-data/ref.bib) into text and HTML.

   One copy, used twice:
     - by the website (index.html), to show the CV's sections;
     - by the check that runs before the CV is published
       (scripts/check-cv-data.js), so an edit in Overleaf that
       the website cannot read is caught before it goes live.

   Plain, older JavaScript on purpose (no arrow functions, no
   look-behind regexes): older iPhones must be able to run it.
═══════════════════════════════════════════════════════ */
(function (root) {
'use strict';

/* The files the website reads, by role. The publishing workflow in the CV
   repository copies exactly these into cv-data/, and nothing else. */
var FILES = {
  interest:     'interest.tex',
  education:    'education.tex',
  research:     'exp_research.tex',
  professional: 'exp_professional.tex',
  other:        'exp_other.tex',
  awards:       'awards.tex',
  service:      'service.tex',
  bib:          'ref.bib',
  projects:     'projects.tex'
};

/* Drop TeX comments: everything from an unescaped % to the end of the line.
   Written as a loop, not as a look-behind regex — older iPhones cannot parse
   one, and a single unparseable regex stops the whole script. */
function stripComments(text) {
  return text.split('\n').map(function (l) {
    for (var i = 0; i < l.length; i++) {
      if (l.charAt(i) === '%' && (i === 0 || l.charAt(i - 1) !== '\\')) return l.slice(0, i);
    }
    return l;
  }).join('\n');
}

function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function cleanTex(s) {
  if (!s) return '';
  // Links first, with the URL set aside so the typography below cannot touch
  // it. \href{url} {text} may break across a line in the source.
  var urls = [];
  s = s.replace(/\\href\{([^}]+)\}\s*\{([^}]*)\}/g, function (_, url, text) {
    urls.push(url.replace(/\\([&%#_])/g, '$1'));
    return '\u0001' + (urls.length - 1) + '\u0002' + text + '\u0003';
  });
  // bold / italic
  s = s.replace(/\\textbf\{([^}]*)\}/g, '<strong>$1</strong>');
  s = s.replace(/\\textit\{([^}]*)\}/g, '<em>$1</em>');
  s = s.replace(/\\emph\{([^}]*)\}/g,   '<em>$1</em>');
  // footnote marks and superscripts
  s = s.replace(/\\footnotemark(\[[^\]]*\])?/g, '*');
  s = s.replace(/\$\^\{?\\dagger\}?\$/g, '†');
  s = s.replace(/\$\^\{?\*\}?\$/g, '*');
  s = s.replace(/\$\^\{([^}]*)\}\$/g, '<sup>$1</sup>');
  // special chars
  s = s.replace(/\\&/g, '&amp;').replace(/\\%/g, '%').replace(/~/g, ' ');
  s = s.replace(/---/g, '—').replace(/--/g, '–').replace(/ - /g, ' – ');
  // strip remaining latex commands
  s = s.replace(/\\[a-zA-Z]+\*?\{([^}]*)\}/g, '$1');
  s = s.replace(/\\[a-zA-Z]+\*?/g, '');
  s = s.replace(/[{}]/g, '');
  s = s.replace(/\u0001(\d+)\u0002([^\u0003]*)\u0003/g, function (_, i, text) {
    return '<a href="' + escAttr(urls[+i]) + '" target="_blank" rel="noopener">' + text + '</a>';
  });
  return s.replace(/\s+/g, ' ').trim();
}

/* "2023-27" → "2023–27", "2024-" → "2024–"; a trailing * is the "expected" mark. */
function yearHtml(y) {
  return y.replace(/(\d)-(?=\d|\s*\*|\s*$)/g, '$1–').replace(/\*/g, '<sup>*</sup>');
}

/* Parse longtable rows → [{year, content}] */
function parseLongtable(text) {
  text = stripComments(text);
  var m = text.match(/\\begin\{longtable\}[\s\S]*?\n([\s\S]*?)\\end\{longtable\}/);
  if (!m) return [];
  var rows = m[1].split(/\\\\/);
  var result = [];
  rows.forEach(function (row) {
    var r = row.trim();
    if (!r) return;
    var parts = r.split('&');
    if (parts.length >= 2) {
      var year    = cleanTex(parts[0].trim());
      var content = cleanTex(parts.slice(1).join('&').trim());
      if (content) result.push({ year: year, content: content });
    } else {
      var only = cleanTex(parts[0].trim());
      if (only) result.push({ year: '', content: only });
    }
  });
  return result;
}

/* Group consecutive rows into entries (new entry = non-empty year) */
function groupRows(rows) {
  var entries = [], cur = null;
  rows.forEach(function (r) {
    if (r.year) {
      if (cur) entries.push(cur);
      cur = { year: r.year, lines: [r.content] };
    } else if (cur) {
      cur.lines.push(r.content);
    }
  });
  if (cur) entries.push(cur);
  return entries;
}

/* A source line ends in a comma because the CV sets the entry as one running
   sentence. Here each line stands alone, so the comma goes. */
function trimLine(s) { return s.replace(/[,\s]+$/, ''); }

/* The role is the bold part of an entry's first line. Where the source marks
   none, it is whatever comes before the first comma. */
function titleHtml(head) {
  if (head.indexOf('<strong>') > -1) return head;
  var depth = 0;
  for (var i = 0; i < head.length; i++) {
    var c = head.charAt(i);
    if (c === '<') depth++;
    else if (c === '>') depth--;
    else if (c === ',' && depth === 0) return '<strong>' + head.slice(0, i) + '</strong>' + head.slice(i);
  }
  return '<strong>' + head + '</strong>';
}

/* ═══════════════════════════════════════════════════════
   BIB PARSER
═══════════════════════════════════════════════════════ */
function parseBib(raw) {
  raw = stripComments(raw);
  var entries = [];
  var i = 0;
  while (i < raw.length) {
    while (i < raw.length && raw[i] !== '@') i++;
    if (i >= raw.length) break;
    i++;
    var type = '';
    while (i < raw.length && /\w/.test(raw[i])) type += raw[i++];
    type = type.toLowerCase();
    while (i < raw.length && raw[i] !== '{') i++;
    if (i >= raw.length) break;
    i++;
    var key = '';
    while (i < raw.length && raw[i] !== ',' && raw[i] !== '}') key += raw[i++];
    key = key.trim();
    if (i < raw.length && raw[i] === ',') i++;
    var entry = { type: type, key: key };
    while (i < raw.length) {
      while (i < raw.length && /\s/.test(raw[i])) i++;
      if (i >= raw.length || raw[i] === '}') { i++; break; }
      var fname = '';
      while (i < raw.length && raw[i] !== '=' && raw[i] !== '}' && raw[i] !== ',') fname += raw[i++];
      fname = fname.trim().toLowerCase();
      if (!fname || i >= raw.length || raw[i] !== '=') { if (raw[i] === ',' || raw[i] === '}') i++; continue; }
      i++;
      while (i < raw.length && /\s/.test(raw[i])) i++;
      var value = '';
      if (i < raw.length && raw[i] === '{') {
        var d = 1; i++;
        while (i < raw.length && d > 0) {
          if (raw[i] === '{') d++;
          else if (raw[i] === '}') { d--; if (d === 0) { i++; break; } }
          if (d > 0) value += raw[i];
          i++;
        }
      } else if (i < raw.length && raw[i] === '"') {
        i++;
        while (i < raw.length && raw[i] !== '"') value += raw[i++];
        if (i < raw.length) i++;
      } else {
        while (i < raw.length && raw[i] !== ',' && raw[i] !== '}' && raw[i] !== '\n') value += raw[i++];
        value = value.trim();
      }
      if (fname) entry[fname] = value;
      while (i < raw.length && /\s/.test(raw[i])) i++;
      if (i < raw.length && raw[i] === ',') i++;
    }
    entries.push(entry);
  }
  return entries;
}

/* Authors, set the way the CV sets them: "Nguyen, P., Jackson, I. & Ivanov, D."
   The source mixes "Last, First" with "First Last" and joins names with the
   BibTeX keyword "and"; neither belongs on the page. \textbf{…} marks me. */
function formatAuthors(raw) {
  if (!raw) return '';
  var names = raw.replace(/\s+/g, ' ').split(/ and /i).map(function (n) {
    n = n.replace(/\$\^\{?\\dagger\}?\$/g, '†');
    var self = /\\textbf\{/.test(n);
    var literal = /^\s*\{[^{}]*\}\s*$/.test(n);            // {An Organisation} is kept whole
    n = n.replace(/\\textbf\{([^}]*)\}/g, '$1').replace(/\\&/g, '&amp;').replace(/~/g, ' ');
    n = n.replace(/\\[a-zA-Z]+\*?/g, '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
    var out = n;
    if (!literal && n) {
      var last, given, comma = n.indexOf(',');
      if (comma > -1) {
        last = n.slice(0, comma).trim();
        given = n.slice(comma + 1).trim();
      } else {
        var w = n.split(' ');
        var k = w.length - 1;
        while (k > 1 && /^[a-z]/.test(w[k - 1])) k--;       // "van", "de", "von" travel with the surname
        last = w.slice(k).join(' ');
        given = w.slice(0, k).join(' ');
      }
      var initials = given.split(' ').filter(Boolean).map(function (part) {
        return part.split('-').filter(Boolean).map(function (p) { return p.charAt(0).toUpperCase() + '.'; }).join('-');
      }).join(' ');
      out = initials ? last + ', ' + initials : last;
    }
    return self ? '<span class="self">' + out + '</span>' : out;
  }).filter(Boolean);
  if (names.length < 2) return names.join('');
  return names.slice(0, -1).join(', ') + ' &amp; ' + names[names.length - 1];
}

function ordinal(n) {
  var s = String(n).trim();
  if (!/^\d+$/.test(s)) return s;
  var v = parseInt(s, 10), t = v % 100;
  if (t >= 11 && t <= 13) return v + 'th';
  return v + (['th', 'st', 'nd', 'rd'][v % 10] || 'th');
}

var api = {
  FILES: FILES,
  stripComments: stripComments, escAttr: escAttr, cleanTex: cleanTex, yearHtml: yearHtml,
  parseLongtable: parseLongtable, groupRows: groupRows, trimLine: trimLine, titleHtml: titleHtml,
  parseBib: parseBib, formatAuthors: formatAuthors, ordinal: ordinal
};
if (typeof module === 'object' && module.exports) module.exports = api;   // Node: the publishing check
else root.CVParse = api;                                                  // the browser: index.html
})(this);
