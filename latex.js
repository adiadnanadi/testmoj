/* ==========================================================================
   latex.js — pomoćne funkcije za tekst, Unicode → LaTeX i izgradnju .tex dokumenta
   ========================================================================== */

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function getSchoolYear() {
  const d = new Date();
  const y = d.getFullYear();
  return d.getMonth() >= 8 ? y + '/' + (y + 1) : (y - 1) + '/' + y;
}

function casLabel(n) {
  if (n === 1) return '1 čas';
  if (n >= 2 && n <= 4) return n + ' časa';
  return n + ' časova';
}

function pointsWord(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'bod';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'boda';
  return 'bodova';
}

function makeFilename(predmet, tema) {
  const raw = 'test_' + String(predmet || '') + '_' + String(tema || '');
  const clean = raw
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
    .slice(0, 80)
    .replace(/_+$/g, '');
  return clean || 'test';
}

/* ==========================================================================
   Inline formule ($...$): normalizacija, sigurni LaTeX i prikaz u pregledu
   ========================================================================== */

function normalizeMathDelimiters(input) {
  let s = String(input == null ? '' : input);
  if (s.indexOf('\\') === -1 && s.indexOf('$$') === -1) return s;
  s = s.replace(/(?<!\\)\\\[([\s\S]*?)(?<!\\)\\\]/g, function (_, m) {
    const t = m.replace(/\s+/g, ' ').trim();
    return t ? '$' + t + '$' : '';
  });
  s = s.replace(/(?<!\\)\\\(([\s\S]*?)(?<!\\)\\\)/g, function (_, m) {
    const t = m.replace(/\s+/g, ' ').trim();
    return t ? '$' + t + '$' : '';
  });
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, function (_, m) {
    const t = m.replace(/\s+/g, ' ').trim();
    return t ? '$' + t + '$' : '';
  });
  return s;
}

function splitInlineMath(input) {
  const s = normalizeMathDelimiters(input);
  const parts = [];
  let buf = '';
  const pushText = function () {
    if (buf) { parts.push({ type: 'text', value: buf }); buf = ''; }
  };
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '$') { buf += '$'; i += 2; continue; }
    if (ch === '$') {
      let j = i + 1;
      while (j < s.length) {
        if (s[j] === '\\' && s[j + 1] === '$') { j += 2; continue; }
        if (s[j] === '$') break;
        j++;
      }
      if (j < s.length && j > i + 1) {
        const expr = s.slice(i + 1, j).replace(/\s+/g, ' ').trim();
        if (expr) {
          pushText();
          parts.push({ type: 'math', value: expr });
          i = j + 1;
          continue;
        }
      }
    }
    buf += ch;
    i++;
  }
  pushText();
  return parts;
}

/* Van formule: očisti reasoning, markdown i eventualne zalutale LaTeX fragmente. */
function cleanTextOutsideMath(input) {
  let s = String(input == null ? '' : input);
  s = s.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, ' ');
  s = s.replace(/^\s*```[a-zA-Z]*\s*/, '').replace(/\s*```\s*$/, ' ');
  s = s.replace(/\\(?:text|textbf|textit|textrm|mathrm|mathbf|textsc|textsuperscript|textsubscript)\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)');
  s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
  s = s
    .replace(/\\times\b/g, '×')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\div\b/g, '÷')
    .replace(/\\rightarrow\b|\\to\b/g, '→')
    .replace(/\\leftarrow\b/g, '←')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\leq?\b/g, '≤')
    .replace(/\\geq?\b/g, '≥')
    .replace(/\\neq?\b/g, '≠')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\delta\b/g, 'δ')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\mu\b/g, 'μ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\rho\b/g, 'ρ')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\omega\b/g, 'ω')
    .replace(/\\Omega\b/g, 'Ω')
    .replace(/\\Delta\b/g, 'Δ');
  s = s.replace(/\\\(|\\\)|\\\[|\\\]/g, '');
  s = s.replace(/\*\*([^*]+)\*\*/g, '$1');
  s = s.replace(/__([^_]+)__/g, '$1');
  s = s.replace(/`([^`]+)`/g, '$1');
  s = s.replace(/^\s*#{1,6}\s+/gm, '');
  s = s.replace(/[ \t]+/g, ' ');
  s = s.replace(/[ \t]*\n[ \t]*/g, ' ');
  s = s.replace(/^\s*[-*•·]\s+/, '');
  return s;
}

function cleanInlineText(input) {
  const s = normalizeMathDelimiters(input);
  const parts = splitInlineMath(s);
  if (!parts.length) return '';
  let out = '';
  for (const p of parts) {
    if (p.type === 'math') out += '$' + p.value + '$';
    else out += cleanTextOutsideMath(p.value);
  }
  return out.replace(/\s+/g, ' ').trim();
}

/* Unicode simboli koje pdfLaTeX ne može direktno prikazati → LaTeX komande. */
const TEX_UNICODE = {
  '→': '$\\rightarrow$', '←': '$\\leftarrow$', '↔': '$\\leftrightarrow$',
  '⇒': '$\\Rightarrow$', '⇐': '$\\Leftarrow$', '⇔': '$\\Leftrightarrow$',
  '↑': '$\\uparrow$', '↓': '$\\downarrow$',
  '≈': '$\\approx$', '≠': '$\\neq$', '≤': '$\\leq$', '≥': '$\\geq$',
  '≪': '$\\ll$', '≫': '$\\gg$', '≡': '$\\equiv$', '∝': '$\\propto$',
  '∞': '$\\infty$', '∑': '$\\sum$', '∏': '$\\prod$', '∫': '$\\int$',
  '∂': '$\\partial$', '∆': '$\\Delta$', 'Δ': '$\\Delta$', '∇': '$\\nabla$', '√': '$\\surd$',
  '±': '$\\pm$', '∓': '$\\mp$', '×': '$\\times$', '÷': '$\\div$',
  '·': '$\\cdot$', '∙': '$\\cdot$', 'µ': '$\\mu$', '−': '$-$',
  '–': '--', '—': '---', '‐': '-', '‑': '-', '…': '\\ldots{}', '•': '\\textbullet{}', '‰': '\\textperthousand{}',
  '„': ',,', '“': "''", '”': "''", '‘': '`', '’': "'", '‚': ',',
  '°': '$^\\circ$',
  '²': '\\textsuperscript{2}', '³': '\\textsuperscript{3}', '¹': '\\textsuperscript{1}',
  '⁰': '\\textsuperscript{0}', '⁴': '\\textsuperscript{4}', '⁵': '\\textsuperscript{5}',
  '⁶': '\\textsuperscript{6}', '⁷': '\\textsuperscript{7}', '⁸': '\\textsuperscript{8}',
  '⁹': '\\textsuperscript{9}',
  '₀': '\\textsubscript{0}', '₁': '\\textsubscript{1}', '₂': '\\textsubscript{2}',
  '₃': '\\textsubscript{3}', '₄': '\\textsubscript{4}', '₅': '\\textsubscript{5}',
  '₆': '\\textsubscript{6}', '₇': '\\textsubscript{7}', '₈': '\\textsubscript{8}',
  '₉': '\\textsubscript{9}',
  'α': '$\\alpha$', 'β': '$\\beta$', 'γ': '$\\gamma$', 'δ': '$\\delta$',
  'ε': '$\\varepsilon$', 'ζ': '$\\zeta$', 'η': '$\\eta$', 'θ': '$\\theta$',
  'ι': '$\\iota$', 'κ': '$\\kappa$', 'λ': '$\\lambda$', 'μ': '$\\mu$',
  'ν': '$\\nu$', 'ξ': '$\\xi$', 'π': '$\\pi$', 'ρ': '$\\rho$',
  'σ': '$\\sigma$', 'ς': '$\\varsigma$', 'τ': '$\\tau$', 'υ': '$\\upsilon$',
  'φ': '$\\varphi$', 'χ': '$\\chi$', 'ψ': '$\\psi$', 'ω': '$\\omega$',
  'Γ': '$\\Gamma$', 'Θ': '$\\Theta$', 'Λ': '$\\Lambda$', 'Ξ': '$\\Xi$',
  'Π': '$\\Pi$', 'Σ': '$\\Sigma$', 'Υ': '$\\Upsilon$', 'Φ': '$\\Phi$',
  'Ψ': '$\\Psi$', 'Ω': '$\\Omega$',
  '✓': '$\\checkmark$', '✔': '$\\checkmark$', '✗': '$\\times$', '✘': '$\\times$',
  '★': '$\\star$', '☆': '$\\star$',
  '∈': '$\\in$', '∉': '$\\notin$', '⊂': '$\\subset$', '⊆': '$\\subseteq$',
  '∪': '$\\cup$', '∩': '$\\cap$', '∅': '$\\emptyset$', '∀': '$\\forall$',
  '∃': '$\\exists$', '∠': '$\\angle$', '⊥': '$\\perp$', '∥': '$\\parallel$',
  '∼': '$\\sim$', '≅': '$\\cong$', '≃': '$\\simeq$',
  'ℝ': '$\\mathbb{R}$', 'ℕ': '$\\mathbb{N}$', 'ℤ': '$\\mathbb{Z}$',
  '⟨': '$\\langle$', '⟩': '$\\rangle$', '℃': '$^\\circ$C', '℉': '$^\\circ$F',
  '№': 'No.', '™': 'TM', '©': '\\copyright{}', '®': '\\textregistered{}'
};

function texEscapeChar(ch) {
  switch (ch) {
    case '\\': return '\\textbackslash{}';
    case '{': return '\\{';
    case '}': return '\\}';
    case '&': case '%': case '$': case '#': case '_': return '\\' + ch;
    case '~': return '\\textasciitilde{}';
    case '^': return '\\textasciicircum{}';
    case '<': return '\\textless{}';
    case '>': return '\\textgreater{}';
    case '|': return '\\textbar{}';
    case '"': return '\\textquotedbl{}';
    case '`': return '\\textasciigrave{}';
    default: return ch;
  }
}

/* Siguran običan tekst za LaTeX (čuva hrvatske/bosanske znakove, mapira simbole). */
function texPlainText(input) {
  const s = String(input == null ? '' : input);
  let out = '';
  for (const ch of s) {
    if (Object.prototype.hasOwnProperty.call(TEX_UNICODE, ch)) {
      const mapped = TEX_UNICODE[ch];
      if (out.endsWith('$') && mapped.startsWith('$')) out += '{}';
      out += mapped;
      continue;
    }
    const cp = ch.codePointAt(0);
    if (cp === 0x00a0) { out += ' '; continue; }
    if (cp > 0x7f) {
      if ('čćžšđČĆŽŠĐ'.indexOf(ch) !== -1) { out += ch; continue; }
      if (cp >= 0xa1 && cp <= 0xff && cp !== 0xad) { out += ch; continue; }
      continue;
    }
    out += texEscapeChar(ch);
  }
  return out;
}

/* ===== Zajednički rečnik za inline matematiku ($...$) ===== */
const MATH_SYMBOLS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', varkappa: 'ϰ', lambda: 'λ', mu: 'μ', nu: 'ν',
  xi: 'ξ', omicron: 'ο', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς',
  tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ',
  Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥',
  ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝', ll: '≪', gg: '≫',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐',
  Leftrightarrow: '⇔', longrightarrow: '⟶', longleftarrow: '⟵', implies: '⟹', iff: '⟺', mapsto: '↦',
  uparrow: '↑', downarrow: '↓', in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃',
  supseteq: '⊇', cup: '∪', cap: '∩', setminus: '∖', emptyset: '∅', varnothing: '∅', infty: '∞',
  partial: '∂', nabla: '∇', forall: '∀', exists: '∃', nexists: '∄', neg: '¬', land: '∧', lor: '∨',
  wedge: '∧', vee: '∨', oplus: '⊕', otimes: '⊗', angle: '∠', perp: '⊥', parallel: '∥', triangle: '△',
  measuredangle: '∡', circ: '∘', degree: '°', prime: '′', ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮',
  ddots: '⋱', therefore: '∴', because: '∵', ell: 'ℓ', hbar: 'ℏ', Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ',
  checkmark: '✓', star: '⋆', bullet: '•', lvert: '|', rvert: '|', vert: '|', Vert: '‖', mid: '|', nmid: '∤'
};
const MATH_BIG_OPS = { sum: '∑', prod: '∏', int: '∫', iint: '∬', iiint: '∭', oint: '∮' };
const MATH_FUNCTIONS = [
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh',
  'coth', 'log', 'ln', 'lg', 'lim', 'max', 'min', 'det', 'dim', 'ker', 'deg', 'gcd', 'exp', 'sup', 'inf',
  'bmod', 'pmod', 'mod'
];
const MATH_FUNCTION_SET = new Set(MATH_FUNCTIONS);
const MATH_TEXT_COMMANDS = ['text', 'textbf', 'textit', 'textrm', 'textsf', 'texttt', 'textnormal'];
const MATH_TEXT_SET = new Set(MATH_TEXT_COMMANDS);
const MATH_TEXT_CLASSES = {
  text: 'math-text', textbf: 'math-text math-bf', textit: 'math-text math-it', textrm: 'math-text',
  textsf: 'math-text', texttt: 'math-text math-mono', textnormal: 'math-text'
};
const MATH_STYLE_CLASSES = {
  mathrm: 'math-rm', mathbf: 'math-bf', mathit: 'math-it', mathbb: 'math-bb', mathcal: 'math-cal',
  mathsf: 'math-rm', mathtt: 'math-mono', boldsymbol: 'math-bf', operatorname: 'math-fn'
};
const MATH_ACCENT_CLASSES = {
  overline: 'math-overline', bar: 'math-overline', underline: 'math-underline', vec: 'math-vec',
  hat: 'math-hat', widehat: 'math-hat', tilde: 'math-tilde', widetilde: 'math-tilde', dot: 'math-dot', ddot: 'math-ddot'
};
const MATH_UNICODE_TO_TEX = {
  'α': '\\alpha ', 'β': '\\beta ', 'γ': '\\gamma ', 'δ': '\\delta ', 'ε': '\\varepsilon ', 'ζ': '\\zeta ',
  'η': '\\eta ', 'θ': '\\theta ', 'ι': '\\iota ', 'κ': '\\kappa ', 'λ': '\\lambda ', 'μ': '\\mu ', 'µ': '\\mu ',
  'ν': '\\nu ', 'ξ': '\\xi ', 'π': '\\pi ', 'ρ': '\\rho ', 'σ': '\\sigma ', 'ς': '\\varsigma ', 'τ': '\\tau ',
  'υ': '\\upsilon ', 'φ': '\\varphi ', 'χ': '\\chi ', 'ψ': '\\psi ', 'ω': '\\omega ', 'Γ': '\\Gamma ',
  'Δ': '\\Delta ', '∆': '\\Delta ', 'Θ': '\\Theta ', 'Λ': '\\Lambda ', 'Ξ': '\\Xi ', 'Π': '\\Pi ', 'Σ': '\\Sigma ',
  'Υ': '\\Upsilon ', 'Φ': '\\Phi ', 'Ψ': '\\Psi ', 'Ω': '\\Omega ',
  '·': '\\cdot ', '∙': '\\cdot ', '×': '\\times ', '÷': '\\div ', '±': '\\pm ', '∓': '\\mp ', '−': '-', '–': '-',
  '→': '\\rightarrow ', '←': '\\leftarrow ', '↔': '\\leftrightarrow ', '⇒': '\\Rightarrow ', '⇐': '\\Leftarrow ',
  '⇔': '\\Leftrightarrow ', '↑': '\\uparrow ', '↓': '\\downarrow ',
  '≤': '\\leq ', '≥': '\\geq ', '≠': '\\neq ', '≈': '\\approx ', '≡': '\\equiv ', '∼': '\\sim ', '≃': '\\simeq ',
  '≅': '\\cong ', '∝': '\\propto ', '≪': '\\ll ', '≫': '\\gg ',
  '∞': '\\infty ', '∂': '\\partial ', '∇': '\\nabla ', '∑': '\\sum ', '∏': '\\prod ', '∫': '\\int ', '∮': '\\oint ',
  '√': '\\surd ', '∈': '\\in ', '∉': '\\notin ', '⊂': '\\subset ', '⊆': '\\subseteq ', '∪': '\\cup ', '∩': '\\cap ',
  '∅': '\\emptyset ', '∠': '\\angle ', '⊥': '\\perp ', '∥': '\\parallel ', '△': '\\triangle ', '∀': '\\forall ',
  '∃': '\\exists ', '∴': '\\therefore ', '∵': '\\because ', '°': '^\\circ ', '…': '\\ldots ', '⋯': '\\cdots ',
  '′': "'", '✓': '\\checkmark ', '★': '\\star ',
  '⁰': '^0 ', '¹': '^1 ', '²': '^2 ', '³': '^3 ', '⁴': '^4 ', '⁵': '^5 ', '⁶': '^6 ', '⁷': '^7 ', '⁸': '^8 ', '⁹': '^9 ',
  '₀': '_0 ', '₁': '_1 ', '₂': '_2 ', '₃': '_3 ', '₄': '_4 ', '₅': '_5 ', '₆': '_6 ', '₇': '_7 ', '₈': '_8 ', '₉': '_9 '
};

function mathSkipWs(s, i) {
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
}

function mathReadGroup(s, pos) {
  let i = mathSkipWs(s, pos);
  if (s[i] !== '{') return null;
  let depth = 1;
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === '\\') { j++; continue; }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return { content: s.slice(i + 1, j), next: j + 1 };
    }
  }
  return { content: s.slice(i + 1), next: s.length };
}

function mathReadBracket(s, pos) {
  let i = mathSkipWs(s, pos);
  if (s[i] !== '[') return null;
  let braceDepth = 0;
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === '\\') { j++; continue; }
    if (c === '{') braceDepth++;
    else if (c === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (c === ']' && braceDepth === 0) return { content: s.slice(i + 1, j), next: j + 1 };
  }
  return { content: s.slice(i + 1), next: s.length };
}

function mathUnicodeToLatex(ch) {
  if (Object.prototype.hasOwnProperty.call(MATH_UNICODE_TO_TEX, ch)) return MATH_UNICODE_TO_TEX[ch];
  const plain = texPlainText(ch);
  return plain ? '\\text{' + plain + '} ' : '';
}

/* Propušta samo bezopasne, podržane LaTeX matematičke konstrukcije. */
function sanitizeMathForLatex(input, depth) {
  if (depth == null) depth = 0;
  if (depth > 14) return '';
  const s = String(input == null ? '' : input).trim();
  if (!s) return '';
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') {
      if (i + 1 >= s.length) { i++; continue; }
      const nx = s[i + 1];
      if (!/[A-Za-z]/.test(nx)) {
        if (nx === '\\') { out += ' '; i += 2; continue; }
        if (nx === ',' || nx === ';' || nx === ':' || nx === '!' || nx === ' ') { out += '\\' + nx; i += 2; continue; }
        if ('{}%_&#$|'.indexOf(nx) !== -1) { out += '\\' + nx; i += 2; continue; }
        i += 2;
        continue;
      }
      let j = i + 1;
      while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
      const cmd = s.slice(i + 1, j);
      if (cmd === 'left' || cmd === 'right') {
        let k = mathSkipWs(s, j);
        if (s[k] === '.') k++;
        i = k;
        continue;
      }
      if (cmd === 'displaystyle' || cmd === 'textstyle' || cmd === 'scriptstyle' || cmd === 'scriptscriptstyle' ||
          cmd === 'limits' || cmd === 'nolimits' || cmd === 'notag' || cmd === 'nonumber') {
        i = j;
        continue;
      }
      if (cmd === 'not') {
        let k = mathSkipWs(s, j);
        if (s[k] === '=') { out += '\\neq '; i = k + 1; continue; }
        if (s[k] === '\\') {
          let m = k + 1;
          while (m < s.length && /[A-Za-z]/.test(s[m])) m++;
          const nxt = s.slice(k + 1, m);
          if (nxt === 'in') { out += '\\notin '; i = m; continue; }
          if (nxt === '=') { out += '\\neq '; i = m; continue; }
        }
        out += '\\not ';
        i = j;
        continue;
      }
      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'binom') {
        const a = mathReadGroup(s, j);
        if (!a) { i = j; continue; }
        const b = mathReadGroup(s, a.next);
        if (!b) {
          const only = sanitizeMathForLatex(a.content, depth + 1);
          if (only) out += '\\' + cmd + '{' + only + '} ';
          i = a.next;
          continue;
        }
        const na = sanitizeMathForLatex(a.content, depth + 1);
        const nb = sanitizeMathForLatex(b.content, depth + 1);
        out += '\\' + cmd + '{' + na + '}{' + nb + '} ';
        i = b.next;
        continue;
      }
      if (cmd === 'sqrt') {
        let k = mathSkipWs(s, j);
        let idx = '';
        if (s[k] === '[') {
          const br = mathReadBracket(s, k);
          if (br) { idx = sanitizeMathForLatex(br.content, depth + 1); k = br.next; }
        }
        const g = mathReadGroup(s, k);
        if (!g) { i = j; continue; }
        const inner = sanitizeMathForLatex(g.content, depth + 1);
        out += '\\sqrt' + (idx ? '[' + idx + ']' : '') + '{' + inner + '} ';
        i = g.next;
        continue;
      }
      if (cmd === 'xrightarrow' || cmd === 'xleftarrow') {
        let k = mathSkipWs(s, j);
        let below = '';
        if (s[k] === '[') {
          const br = mathReadBracket(s, k);
          if (br) { below = sanitizeMathForLatex(br.content, depth + 1); k = br.next; }
        }
        const g = mathReadGroup(s, k);
        if (!g) { i = j; continue; }
        const above = sanitizeMathForLatex(g.content, depth + 1);
        out += '\\' + cmd + (below ? '[' + below + ']' : '') + '{' + above + '} ';
        i = g.next;
        continue;
      }
      if (MATH_TEXT_SET.has(cmd)) {
        const g = mathReadGroup(s, j);
        if (!g) { i = j; continue; }
        const plain = texPlainText(cleanTextOutsideMath(g.content).replace(/\s+/g, ' ').trim());
        out += '\\' + cmd + '{' + plain + '} ';
        i = g.next;
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(MATH_STYLE_CLASSES, cmd)) {
        const g = mathReadGroup(s, j);
        if (!g) { i = j; continue; }
        const inner = sanitizeMathForLatex(g.content, depth + 1);
        if (inner) out += '\\' + cmd + '{' + inner + '} ';
        i = g.next;
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(MATH_ACCENT_CLASSES, cmd)) {
        const g = mathReadGroup(s, j);
        if (!g) { i = j; continue; }
        const inner = sanitizeMathForLatex(g.content, depth + 1);
        if (inner) out += '\\' + cmd + '{' + inner + '} ';
        i = g.next;
        continue;
      }
      if (cmd === 'mod' || cmd === 'bmod' || cmd === 'pmod') {
        out += '\\bmod ';
        i = j;
        continue;
      }
      if (cmd === 'quad' || cmd === 'qquad' || cmd === 'enspace') { out += '\\' + cmd + ' '; i = j; continue; }
      if (cmd === 'thinspace') { out += '\\, '; i = j; continue; }
      if (cmd === 'degree') { out += '^\\circ '; i = j; continue; }
      if (MATH_FUNCTION_SET.has(cmd) || Object.prototype.hasOwnProperty.call(MATH_SYMBOLS, cmd) ||
          Object.prototype.hasOwnProperty.call(MATH_BIG_OPS, cmd)) {
        out += '\\' + cmd + ' ';
        i = j;
        continue;
      }
      if (cmd === 'begin' || cmd === 'end') {
        const g = mathReadGroup(s, j);
        i = g ? g.next : j;
        continue;
      }
      /* Nepodržana komanda: preskoči je (i njen argument ako ga ima). */
      const arg = mathReadGroup(s, j);
      i = arg ? arg.next : j;
      continue;
    }
    if (ch === '{') {
      const g = mathReadGroup(s, i);
      if (g) {
        out += '{' + sanitizeMathForLatex(g.content, depth + 1) + '}';
        i = g.next;
      } else i++;
      continue;
    }
    if (ch === '}') { i++; continue; }
    if (ch === '$') { i++; continue; }
    if (ch === '&') { out += '\\& '; i++; continue; }
    if (ch === '%' || ch === '#') { out += '\\' + ch; i++; continue; }
    if (ch === '~') { out += '\\;'; i++; continue; }
    if (/\s/.test(ch)) { out += ' '; i++; continue; }
    if (ch === '^' || ch === '_') {
      let k = i + 1;
      while (k < s.length && /\s/.test(s[k])) k++;
      if (k < s.length) out += ch;
      i++;
      continue;
    }
    const cp = ch.codePointAt(0);
    if (cp > 0x7f) {
      out += mathUnicodeToLatex(ch);
      i++;
      continue;
    }
    if (/[A-Za-z0-9+\-=<>()[\]|/.,:;!?'*@]/.test(ch)) { out += ch; i++; continue; }
    if (ch === '"') { out += "''"; i++; continue; }
    i++;
  }
  let res = out.replace(/\s+/g, ' ').trim();
  res = res.replace(/[_^]\s*\{\s*\}/g, '');
  res = res.replace(/\\frac\s*\{\s*\}\s*\{\s*\}/g, '');
  res = res.replace(/[_^]\s*$/g, '');
  return res.trim();
}

/* Siguran tekst za LaTeX: običan tekst + bezbjedne inline formule $...$. */
function texText(input) {
  const s = cleanInlineText(input);
  if (!s) return '';
  const parts = splitInlineMath(s);
  let out = '';
  for (const p of parts) {
    if (p.type === 'math') {
      const safe = sanitizeMathForLatex(p.value);
      if (safe) out += '$' + safe + '$';
    } else {
      out += texPlainText(p.value);
    }
  }
  return out;
}

/* ===== HTML prikaz inline formula u pregledu testa (bez vanjskih biblioteka) ===== */
function renderMathHtml(input) {
  const raw = String(input == null ? '' : input).trim().replace(/^\$+|\$+$/g, '').trim();
  if (!raw) return '';
  const esc = escapeHtml;

  function symbolHtml(cmd) {
    if (Object.prototype.hasOwnProperty.call(MATH_BIG_OPS, cmd)) {
      return '<span class="math-bigop">' + esc(MATH_BIG_OPS[cmd]) + '</span>';
    }
    if (Object.prototype.hasOwnProperty.call(MATH_SYMBOLS, cmd)) {
      const sym = MATH_SYMBOLS[cmd];
      if (/[A-Za-z]/.test(sym) || /[\u0370-\u03ff]/.test(sym)) {
        return '<span class="math-var">' + esc(sym) + '</span>';
      }
      if ('+-=<>≤≥≠≈≡∼≃≅∝→←↔⇒⇐⇔±∓×÷·∈∉⊂⊆∪∩'.indexOf(sym) !== -1) {
        return '<span class="math-op">' + esc(sym) + '</span>';
      }
      return '<span class="math-symbol">' + esc(sym) + '</span>';
    }
    return '';
  }

  function chHtml(ch) {
    if (ch === '-') return '<span class="math-op">−</span>';
    if ('+=<>≤≥≠≈≡∼≃≅∝→←↔⇒⇐⇔±∓×÷·∈∉⊂⊆∪∩'.indexOf(ch) !== -1) {
      return '<span class="math-op">' + esc(ch) + '</span>';
    }
    if (ch === '*') return '<span class="math-op">·</span>';
    if (/[A-Za-z]/.test(ch) || /[\u0370-\u03ff]/.test(ch)) {
      return '<span class="math-var">' + esc(ch) + '</span>';
    }
    if (ch === '~') return '<span class="math-space"></span>';
    return esc(ch);
  }

  function seq(str, depth) {
    if (depth > 14) return esc(str.replace(/\\[A-Za-z]+/g, ''));
    let html = '';
    let i = 0;
    while (i < str.length) {
      const ch = str[i];
      if (ch === '\\') {
        const r = cmdAt(str, i, depth);
        html += r.html;
        i = r.next > i ? r.next : i + 1;
        continue;
      }
      if (ch === '^' || ch === '_') {
        const r = scriptAt(str, i, depth);
        html += r.html;
        i = r.next > i ? r.next : i + 1;
        continue;
      }
      if (ch === '{') {
        const g = mathReadGroup(str, i);
        if (g) { html += seq(g.content, depth + 1); i = g.next; continue; }
        i++;
        continue;
      }
      if (ch === '}') { i++; continue; }
      if (/\s/.test(ch)) { html += ' '; i++; continue; }
      if (ch === '&') { html += '<span class="math-space"></span>'; i++; continue; }
      if (ch === "'") { html += '<span class="math-prime">′</span>'; i++; continue; }
      const cp = String.fromCodePoint(str.codePointAt(i));
      html += chHtml(cp);
      i += cp.length;
    }
    return html;
  }

  function cmdAt(str, i, depth) {
    if (i + 1 >= str.length) return { html: '', next: str.length };
    const nx = str[i + 1];
    if (!/[A-Za-z]/.test(nx)) {
      if (nx === '\\') return { html: ' ', next: i + 2 };
      if (nx === ',' || nx === ':' || nx === ';' || nx === ' ') return { html: '<span class="math-space"></span>', next: i + 2 };
      if (nx === '!') return { html: '', next: i + 2 };
      if ('{}%_&#$'.indexOf(nx) !== -1) return { html: esc(nx), next: i + 2 };
      if (nx === '|') return { html: '‖', next: i + 2 };
      return { html: esc(nx), next: i + 2 };
    }
    let j = i + 1;
    while (j < str.length && /[A-Za-z]/.test(str[j])) j++;
    const cmd = str.slice(i + 1, j);
    if (cmd === 'left' || cmd === 'right' || cmd === 'big' || cmd === 'Big' || cmd === 'bigl' || cmd === 'bigr' ||
        cmd === 'Bigl' || cmd === 'Bigr' || cmd === 'bigg' || cmd === 'Bigg') {
      let k = mathSkipWs(str, j);
      if (str[k] === '.') k++;
      return { html: '', next: k };
    }
    if (cmd === 'displaystyle' || cmd === 'textstyle' || cmd === 'scriptstyle' || cmd === 'scriptscriptstyle' ||
        cmd === 'limits' || cmd === 'nolimits' || cmd === 'notag' || cmd === 'nonumber') {
      return { html: '', next: j };
    }
    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'binom') {
      const a = mathReadGroup(str, j);
      if (!a) return { html: '', next: j };
      const b = mathReadGroup(str, a.next);
      if (!b) return { html: seq(a.content, depth + 1), next: a.next };
      const num = seq(a.content, depth + 1);
      const den = seq(b.content, depth + 1);
      if (cmd === 'binom') {
        return {
          html: '<span class="math-binom-wrap">(<span class="math-frac math-binom"><span class="math-num">' +
            num + '</span><span class="math-den">' + den + '</span></span>)</span>',
          next: b.next
        };
      }
      return {
        html: '<span class="math-frac"><span class="math-num">' + num + '</span><span class="math-den">' + den + '</span></span>',
        next: b.next
      };
    }
    if (cmd === 'sqrt') {
      let k = mathSkipWs(str, j);
      let idx = '';
      if (str[k] === '[') {
        const br = mathReadBracket(str, k);
        if (br) { idx = seq(br.content, depth + 1); k = br.next; }
      }
      const g = mathReadGroup(str, k);
      if (!g) return { html: '', next: j };
      const inner = seq(g.content, depth + 1);
      return {
        html: '<span class="math-sqrt">' + (idx ? '<sup class="math-rad-index">' + idx + '</sup>' : '') +
          '<span class="math-rad">√</span><span class="math-rad-body">' + inner + '</span></span>',
        next: g.next
      };
    }
    if (cmd === 'xrightarrow' || cmd === 'xleftarrow') {
      let k = mathSkipWs(str, j);
      let below = '';
      if (str[k] === '[') {
        const br = mathReadBracket(str, k);
        if (br) { below = seq(br.content, depth + 1); k = br.next; }
      }
      const g = mathReadGroup(str, k);
      if (!g) return { html: '', next: j };
      const arrow = cmd === 'xrightarrow' ? '→' : '←';
      return {
        html: '<span class="math-xarrow"><span class="math-xarrow-label">' + seq(g.content, depth + 1) +
          '</span><span class="math-xarrow-op">' + arrow + (below ? '<sup>' + below + '</sup>' : '') + '</span></span>',
        next: g.next
      };
    }
    if (MATH_TEXT_SET.has(cmd)) {
      const g = mathReadGroup(str, j);
      if (!g) return { html: '', next: j };
      return { html: '<span class="' + (MATH_TEXT_CLASSES[cmd] || 'math-text') + '">' + esc(g.content) + '</span>', next: g.next };
    }
    if (cmd === 'mathbb') {
      const g = mathReadGroup(str, j);
      if (!g) return { html: '', next: j };
      const content = g.content.trim();
      if (/^[A-Za-z]+$/.test(content)) {
        const bb = { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' };
        const mapped = Array.from(content).map((c) => bb[c] || c).join('');
        return { html: '<span class="math-bb">' + esc(mapped) + '</span>', next: g.next };
      }
      return { html: '<span class="math-bb">' + seq(g.content, depth + 1) + '</span>', next: g.next };
    }
    if (Object.prototype.hasOwnProperty.call(MATH_STYLE_CLASSES, cmd)) {
      const g = mathReadGroup(str, j);
      if (!g) return { html: '', next: j };
      return { html: '<span class="' + MATH_STYLE_CLASSES[cmd] + '">' + seq(g.content, depth + 1) + '</span>', next: g.next };
    }
    if (Object.prototype.hasOwnProperty.call(MATH_ACCENT_CLASSES, cmd)) {
      const g = mathReadGroup(str, j);
      if (!g) return { html: '', next: j };
      return { html: '<span class="' + MATH_ACCENT_CLASSES[cmd] + '">' + seq(g.content, depth + 1) + '</span>', next: g.next };
    }
    if (MATH_FUNCTION_SET.has(cmd)) {
      const label = cmd === 'pmod' || cmd === 'bmod' ? 'mod' : cmd;
      return { html: '<span class="math-fn">' + esc(label) + '</span>', next: j };
    }
    if (Object.prototype.hasOwnProperty.call(MATH_BIG_OPS, cmd) || Object.prototype.hasOwnProperty.call(MATH_SYMBOLS, cmd)) {
      return { html: symbolHtml(cmd), next: j };
    }
    if (cmd === 'quad' || cmd === 'qquad' || cmd === 'enspace' || cmd === 'thinspace') {
      return { html: '<span class="math-space math-space-wide"></span>', next: j };
    }
    if (cmd === 'not') {
      let k = mathSkipWs(str, j);
      if (str[k] === '=') return { html: '<span class="math-op">≠</span>', next: k + 1 };
      if (str[k] === '\\') {
        let m = k + 1;
        while (m < str.length && /[A-Za-z]/.test(str[m])) m++;
        const nxt = str.slice(k + 1, m);
        if (nxt === 'in') return { html: '<span class="math-op">∉</span>', next: m };
        if (nxt === '=') return { html: '<span class="math-op">≠</span>', next: m };
      }
      return { html: '', next: j };
    }
    if (cmd === 'begin' || cmd === 'end') {
      const g = mathReadGroup(str, j);
      return { html: '', next: g ? g.next : j };
    }
    return { html: '', next: j };
  }

  function scriptAt(str, i, depth) {
    const kind = str[i];
    let j = i + 1;
    while (j < str.length && /\s/.test(str[j])) j++;
    let inner = '';
    let next = j;
    if (j < str.length) {
      if (str[j] === '{') {
        const g = mathReadGroup(str, j);
        if (g) { inner = seq(g.content, depth + 1); next = g.next; }
      } else if (str[j] === '\\') {
        const r = cmdAt(str, j, depth + 1);
        inner = r.html;
        next = r.next;
      } else {
        const cp = String.fromCodePoint(str.codePointAt(j));
        inner = chHtml(cp);
        next = j + cp.length;
      }
    }
    if (!inner) return { html: '', next: next };
    const tag = kind === '^' ? 'sup' : 'sub';
    return { html: '<' + tag + '>' + inner + '</' + tag + '>', next: next };
  }

  return '<span class="prep-math">' + seq(raw, 0) + '</span>';
}


/* ==========================================================================
   Testmoj — tipovi pitanja, raspored, izgradnja .tex dokumenta i pregled
   ========================================================================== */

const TIP_ORDER = ['zaokruzi', 'dopuni', 'tacno', 'spoj', 'puni', 'racunski'];

const TIPOVI = {
  zaokruzi: {
    naziv: 'Zaokruži tačan odgovor',
    kratko: 'Zaokruži',
    opis: 'Jedno pitanje sa četiri ponuđene opcije (a–d).',
    uputa: 'Zaokruži slovo ispred tačnog odgovora.',
    defaultCount: 4,
    defaultPoints: 1
  },
  dopuni: {
    naziv: 'Dopuni rečenice',
    kratko: 'Dopuni',
    opis: 'Rečenica sa prazninama koje učenik popunjava.',
    uputa: 'Dopiši riječi ili izraze na prazne linije.',
    defaultCount: 3,
    defaultPoints: 2
  },
  tacno: {
    naziv: 'Tačno ili netočno',
    kratko: 'Tačno/Netočno',
    opis: 'Tvrdnja koju učenik ocjenjuje kao tačnu ili netačnu.',
    uputa: 'Zaokruži Tačno ili Netočno.',
    defaultCount: 0,
    defaultPoints: 1
  },
  spoj: {
    naziv: 'Poveži pojmove',
    kratko: 'Poveži',
    opis: 'Povezivanje pojmova iz lijeve i desne kolone.',
    uputa: 'Poveži stavke iz lijeve kolone s odgovarajućim stavkama iz desne kolone i upiši slovo.',
    defaultCount: 1,
    defaultPoints: 4
  },
  puni: {
    naziv: 'Odgovori na pitanja',
    kratko: 'Puni odgovor',
    opis: 'Otvoreno pitanje na koje se odgovara punom rečenicom.',
    uputa: 'Odgovori kratko i jasno, punim rečenicama.',
    defaultCount: 2,
    defaultPoints: 4
  },
  racunski: {
    naziv: 'Računski zadaci',
    kratko: 'Računski',
    opis: 'Zadatak sa postupkom i konačnim odgovorom.',
    uputa: 'Prikaži postupak i napiši konačan odgovor.',
    defaultCount: 0,
    defaultPoints: 5
  }
};

function rimski(n) {
  const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  let x = Math.max(1, Math.round(Number(n) || 1));
  for (const pair of map) {
    while (x >= pair[0]) { out += pair[1]; x -= pair[0]; }
  }
  return out;
}

function stranaWord(n) {
  const x = Math.abs(Number(n) || 0);
  const m10 = x % 10;
  const m100 = x % 100;
  if (m10 === 1 && m100 !== 11) return 'strana';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'strane';
  return 'strana';
}

function pitanjaWord(n) {
  return Number(n) === 1 ? 'pitanje' : 'pitanja';
}

function makeTestFilename(predmet, razred) {
  const raw = 'test_' + String(predmet || '') + (razred ? '_' + String(razred) : '');
  const clean = raw
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
    .slice(0, 80)
    .replace(/_+$/g, '');
  return clean || 'test';
}

function makePripremaFilename(predmet, razred) {
  const base = makeTestFilename(predmet, razred);
  return base === 'test' ? 'priprema' : base.replace(/^test_/, 'priprema_');
}

/* Nivoi zbijenosti rasporeda: koriste se za automatsko uklapanje testa u
   zadati broj strana (1 = samo prednja, 2 = prednja i zadnja). */
const TEST_LEVELS = [
  { size: '11pt', margin: '1.5cm', itemsep: '5pt', topsep: '3pt', optStretch: '2pt', ans: 2.0, ansR: 2.9, headGap: '8pt', secGap: '8pt', rowGap: '5pt' },
  { size: '10pt', margin: '1.25cm', itemsep: '3.5pt', topsep: '2pt', optStretch: '1.5pt', ans: 1.6, ansR: 2.3, headGap: '6pt', secGap: '6pt', rowGap: '4pt' },
  { size: '10pt', margin: '1.0cm', itemsep: '2pt', topsep: '1pt', optStretch: '0.5pt', ans: 1.25, ansR: 1.8, headGap: '4pt', secGap: '4pt', rowGap: '3pt' },
  { size: '9pt', margin: '0.8cm', itemsep: '1pt', topsep: '1pt', optStretch: '0pt', ans: 0.95, ansR: 1.35, headGap: '3pt', secGap: '3pt', rowGap: '2pt' }
];

/* Grupiše pitanja po tipovima u kanonskom redoslijedu i dodjeljuje im
   jedinstvene redne brojeve (1..N) kroz cijeli test. */
function groupTestBlocks(test) {
  const pitanja = Array.isArray(test && test.pitanja) ? test.pitanja : [];
  const blocks = [];
  let no = 0;
  TIP_ORDER.forEach((tip) => {
    const list = pitanja.filter((q) => q && q.tip === tip);
    if (!list.length) return;
    const items = list.map((q) => {
      no += 1;
      return Object.assign({}, q, { broj: no });
    });
    blocks.push({
      tip,
      def: TIPOVI[tip],
      items,
      pointsTotal: items.reduce((s, q) => s + (Number(q.bodovi) || 0), 0)
    });
  });
  return blocks;
}

/* ===== Procjena visine i podjela na dvije strane ===== */

const TEST_HEADER_WEIGHT = 4.6;
const TEST_SECTION_WEIGHT = 1.5;

function testItemWeight(q) {
  switch (q.tip) {
    case 'zaokruzi':
      return 0.45 + 0.55 * Math.max(1, Math.ceil((q.opcije ? q.opcije.length : 4) / 2));
    case 'dopuni':
      return 0.6;
    case 'tacno':
      return 0.6;
    case 'spoj':
      return 0.45 + 0.5 * Math.max((q.lijevo || []).length, (q.desno || []).length, 1);
    case 'puni':
      return 3.0;
    case 'racunski':
      return 4.2;
    default:
      return 0.8;
  }
}

/* Vraća broj pitanja koji ide na prvu stranu (2 = dvostrani test).
   Dijeli niz pitanja na pola po procijenjenoj visini, uvijek na granici
   između dva pitanja. Vraća null ako nema dovoljno pitanja za dvije strane. */
function computeTestSplit(blocks) {
  const flat = [];
  blocks.forEach((b) => {
    flat.push({ type: 'sec', w: TEST_SECTION_WEIGHT });
    b.items.forEach((q) => flat.push({ type: 'item', w: testItemWeight(q) }));
  });
  const totalItems = flat.filter((e) => e.type === 'item').length;
  if (totalItems < 2) return null;

  const total = TEST_HEADER_WEIGHT + flat.reduce((s, e) => s + e.w, 0);
  const target = total / 2;
  let cum = TEST_HEADER_WEIGHT;
  let seen = 0;
  let best = null;
  let bestDiff = Infinity;

  for (let k = 0; k < flat.length; k++) {
    cum += flat[k].w;
    if (flat[k].type !== 'item') continue;
    seen += 1;
    if (seen >= totalItems) break;
    const diff = Math.abs(cum - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = seen;
    }
  }
  return best;
}

/* ===== LaTeX dijelovi ===== */

function texWithBlanks(text) {
  const parts = String(text == null ? '' : text).split(/_{2,}/g);
  if (parts.length === 1) return texText(text);
  let out = '';
  parts.forEach((p, i) => {
    const core = texText(p);
    if (i > 0 && core && !/^[,.;:!?)\]]/.test(core)) out += '\\ ';
    out += core;
    if (i < parts.length - 1) {
      if (out) out += '\\ ';
      out += '\\underline{\\hspace{2.1cm}}';
    }
  });
  return out;
}

function texItemZaokruzi(q, L) {
  const opts = Array.isArray(q.opcije) ? q.opcije : [];
  const rows = [];
  for (let i = 0; i < opts.length; i += 2) {
    const a = String.raw`\textbf{${String.fromCharCode(97 + i)})} ${texText(opts[i])}`;
    const b = i + 1 < opts.length
      ? String.raw`\textbf{${String.fromCharCode(97 + i + 1)})} ${texText(opts[i + 1])}`
      : '';
    rows.push(a + ' & ' + b);
  }
  return [
    String.raw`\item ${texText(q.tekst)}`,
    String.raw`\vspace{1pt}\par\noindent{\small\begin{tabularx}{\linewidth}{@{}X X@{}}`,
    rows.join(' \\\\[' + L.optStretch + ']\n'),
    String.raw`\end{tabularx}}`
  ].join('\n');
}

function texItemDopuni(q) {
  return String.raw`\item ${texWithBlanks(q.tekst)}`;
}

function texItemTacno(q) {
  return String.raw`\item ${texText(q.tekst)} \hspace{0.3em}\mbox{\textbf{Tačno}~$\square$}\qquad\mbox{\textbf{Netočno}~$\square$}`;
}

function texItemSpoji(q, L) {
  const lijevo = Array.isArray(q.lijevo) ? q.lijevo : [];
  const desno = Array.isArray(q.desno) ? q.desno : [];
  const n = Math.max(lijevo.length, desno.length);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const left = i < lijevo.length
      ? String.raw`\textbf{${i + 1}.}\;\underline{\hspace{0.8cm}}\;${texText(lijevo[i])}`
      : '';
    const right = i < desno.length
      ? String.raw`\textbf{${String.fromCharCode(97 + i)})}\;${texText(desno[i])}`
      : '';
    rows.push(left + ' & ' + right);
  }
  if (q.tekst) {
    return [
      String.raw`\item ${texText(q.tekst)}`,
      String.raw`\vspace{1pt}\par\noindent{\small\begin{tabularx}{\linewidth}{@{}X X@{}}`,
      rows.join(' \\\\[' + L.optStretch + ']\n'),
      String.raw`\end{tabularx}}`
    ].join('\n');
  }
  return [
    String.raw`\item {\small\begin{tabularx}{\linewidth}[t]{@{}X X@{}}`,
    rows.join(' \\\\[' + L.optStretch + ']\n'),
    String.raw`\end{tabularx}}`
  ].join('\n');
}

function texItemPuni(q, L) {
  return String.raw`\item ${texText(q.tekst)}` + '\n' + String.raw`\par\vspace{${L.ans}cm}`;
}

function texItemRacunski(q, L) {
  return String.raw`\item ${texText(q.tekst)}` + '\n'
    + String.raw`\par\vspace{${L.ansR}cm}` + '\n'
    + String.raw`\noindent\hfill\textbf{Odgovor:}\ \underline{\hspace{4cm}}`;
}

function texItem(q, L) {
  switch (q.tip) {
    case 'zaokruzi': return texItemZaokruzi(q, L);
    case 'dopuni': return texItemDopuni(q, L);
    case 'tacno': return texItemTacno(q, L);
    case 'spoj': return texItemSpoji(q, L);
    case 'puni': return texItemPuni(q, L);
    case 'racunski': return texItemRacunski(q, L);
    default: return String.raw`\item ${texText(q.tekst || '')}`;
  }
}

function texSection(block, roman, L, items, continuation, opts) {
  const showPoints = !opts || opts.showPoints !== false;
  const first = items[0].broj;
  const title = continuation ? block.def.naziv + ' (nastavak)' : block.def.naziv;
  const ptsLabel = (continuation || !showPoints)
    ? ''
    : String.raw`\hfill{\small\color{testblue} (${block.pointsTotal} ${pointsWord(block.pointsTotal)})}`;
  const instr = continuation
    ? ''
    : String.raw`\par\vspace{1pt}{\footnotesize\itshape ${texText(block.def.uputa)}}`;
  const itemsLatex = items.map((q) => texItem(q, L)).join('\n');
  return [
    String.raw`\vspace{${L.secGap}}`,
    String.raw`\noindent{\normalsize\bfseries\color{testblue} ${roman}. ${texText(title)}}${ptsLabel}\par`,
    instr,
    String.raw`\vspace{1pt}\noindent{\color{testblue!45}\rule{\linewidth}{0.6pt}}\par`,
    String.raw`\begin{enumerate}[label=\textbf{\arabic*.}, leftmargin=2.2em, labelwidth=1.9em, labelsep=0.3em, align=left, start=${first}, itemsep=${L.itemsep}, topsep=${L.topsep}, parsep=0pt, partopsep=0pt]`,
    itemsLatex,
    String.raw`\end{enumerate}`
  ].filter(Boolean).join('\n');
}

function testPreamble(L, form) {
  const headL = texText(form.skola || '');
  const headR = [form.predmet, form.razred].filter(Boolean).map(texText).join(' -- ');
  return String.raw`\documentclass[a4paper,${L.size}]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[croatian]{babel}
\usepackage[a4paper,margin=${L.margin}]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{enumitem}
\usepackage{tabularx}
\usepackage{array}
\usepackage[table]{xcolor}
\usepackage{fancyhdr}
\usepackage[hidelinks]{hyperref}
\definecolor{testblue}{RGB}{0,51,102}
\definecolor{testgray}{RGB}{85,85,85}
\setlength{\parindent}{0pt}
\setlength{\parskip}{0pt}
\setlength{\headheight}{14pt}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{\footnotesize ${headL}}
\fancyhead[R]{\footnotesize ${headR}}
\newcommand{\testgroup}{}
\fancyfoot[C]{\footnotesize Strana \thepage}
\fancyfoot[R]{\footnotesize\testgroup}
\renewcommand{\headrulewidth}{0.4pt}
\renewcommand{\headrule}{\hbox to\headwidth{\color{testblue}\leaders\hrule height \headrulewidth\hfill}}
\begin{document}`;
}

function testHeaderLatex(test, form, L, opts) {
  opts = opts || {};
  const title = texText(test.naslov || ('Test iz predmeta ' + form.predmet));
  const meta = [];
  if (form.predmet) meta.push(texText(form.predmet));
  if (form.razred) meta.push('Razred: ' + texText(form.razred));
  meta.push('Vrijeme rada: ' + form.vrijeme + ' min');
  meta.push('Ukupno bodova: ' + test.totalBodovi);
  const metaLine = meta.join(' \\quad\\textbullet\\quad ');
  const upute = [test.upute, form.napomene].filter(Boolean).map(texText).filter(Boolean).join(' ');

  const parts = [];
  parts.push(String.raw`\begin{center}`);
  if (opts.groupLabel) {
    parts.push(String.raw`{\large\bfseries\color{testblue} GRUPA ${texText(opts.groupLabel)}}\\[3pt]`);
  }
  parts.push(String.raw`{\Large\bfseries\color{testblue} ${title}}\\[3pt]`);
  parts.push(String.raw`{\footnotesize ${metaLine}\\[1pt] Školska godina ${getSchoolYear()}.}`);
  parts.push(String.raw`\end{center}`);
  parts.push(String.raw`\vspace{1pt}
\noindent\begin{tabularx}{\linewidth}{@{}l@{\hspace{5pt}}X@{\hspace{18pt}}l@{\hspace{5pt}}X@{}}
\textbf{Ime i prezime:} & \hrulefill & \textbf{Razred:} & \hrulefill \\[${L.rowGap}]
\textbf{Datum:} & \hrulefill & \textbf{Bodovi:} & \hrulefill\,/\,${test.totalBodovi}
\end{tabularx}`);
  if (upute) {
    parts.push(String.raw`\vspace{${L.headGap}}
\noindent\fcolorbox{testblue!35}{testblue!4}{\parbox{\dimexpr\linewidth-2\fboxsep-2\fboxrule}{\small\textbf{\color{testblue} Uputa:} ${upute}}}\par`);
  }
  return parts.join('\n');
}

function bankaHeaderLatex(test, form, L) {
  const fallbackTitle = [form.predmet, form.tema].filter(Boolean).join(' — ') || 'Priprema za test';
  const title = texText(test.naslov || fallbackTitle);
  const meta = [];
  if (form.predmet) meta.push(texText(form.predmet));
  if (form.razred) meta.push('Razred: ' + texText(form.razred));
  meta.push('Broj pitanja: ' + ((test.pitanja || []).length));
  const metaLine = meta.join(' \\quad\\textbullet\\quad ');
  const upute = [test.upute, form.napomene].filter(Boolean).map(texText).filter(Boolean).join(' ');

  const parts = [];
  parts.push(String.raw`\begin{center}`);
  parts.push(String.raw`{\small\bfseries\color{testblue} PRIPREMA ZA TEST}\\[2pt]`);
  parts.push(String.raw`{\Large\bfseries\color{testblue} ${title}}\\[3pt]`);
  parts.push(String.raw`{\footnotesize ${metaLine}\\[1pt] Školska godina ${getSchoolYear()}.}`);
  parts.push(String.raw`\end{center}`);
  const uputeLine = upute
    ? String.raw`\small\textbf{\color{testblue} Uputa:} ${upute}\par\vspace{3pt}`
    : '';
  parts.push(String.raw`\vspace{${L.headGap}}
\noindent\fcolorbox{testblue!35}{testblue!4}{\parbox{\dimexpr\linewidth-2\fboxsep-2\fboxrule}{${uputeLine}{\footnotesize\itshape Tačni odgovori i objašnjenja nalaze se na kraju dokumenta.}\par}}`);
  return parts.join('\n');
}

function texSolutionItem(q, opts) {
  const prep = !!(opts && opts.prep);
  const pts = prep ? '' : String.raw`\hfill{\small\textit{\mbox{(${q.bodovi} ${pointsWord(q.bodovi)})}}}`;
  const expl = q.objasnjenje
    ? (prep
      ? String.raw`\\{\footnotesize\textbf{Objašnjenje:} \textit{${texText(q.objasnjenje)}}}`
      : String.raw`\\{\footnotesize\textit{${texText(q.objasnjenje)}}}`)
    : '';
  switch (q.tip) {
    case 'zaokruzi': {
      const opt = Array.isArray(q.opcije) && q.opcije[q.tacan] != null ? q.opcije[q.tacan] : '';
      return String.raw`\item \textbf{${String.fromCharCode(97 + q.tacan)})} ${texText(opt)}${pts}${expl}`;
    }
    case 'dopuni':
      return String.raw`\item \textbf{${(q.odgovori || []).map(texText).join('; ')}}${pts}${expl}`;
    case 'tacno':
      return String.raw`\item \textbf{${q.tacan ? 'Tačno' : 'Netočno'}}${pts}${expl}`;
    case 'spoj': {
      const map = (q.lijevo || [])
        .map((_, i) => (i + 1) + ' -- ' + String.fromCharCode(97 + (Number(q.rjesenje && q.rjesenje[i]) || 0)))
        .join(', ');
      return String.raw`\item \textbf{${map}}${pts}${expl}`;
    }
    case 'puni':
      return String.raw`\item \textbf{Odgovor:} ${texText(q.odgovor)}${pts}${expl}`;
    case 'racunski': {
      const postupak = q.postupak ? String.raw`\\{\footnotesize\textit{Postupak: ${texText(q.postupak)}}}` : '';
      return String.raw`\item \textbf{Odgovor:} ${texText(q.odgovor)}${pts}${expl}${postupak}`;
    }
    default:
      return String.raw`\item ${texText(q.odgovor || '')}${pts}`;
  }
}

function testSolutionsLatex(test, form, blocks, L, opts) {
  opts = opts || {};
  const prep = opts.mode === 'banka';
  const groupLabel = opts.groupLabel || '';
  const fallbackTitle = prep
    ? ([form.predmet, form.tema].filter(Boolean).join(' — ') || 'Priprema za test')
    : ('Test iz predmeta ' + form.predmet);
  const title = texText(test.naslov || fallbackTitle);
  const sub = [title, form.predmet ? texText(form.predmet) : '', form.razred ? texText(form.razred) : '']
    .filter(Boolean)
    .join(' \\quad\\textbullet\\quad ');
  const all = [];
  blocks.forEach((b) => b.items.forEach((q) => all.push(q)));
  const solItems = all.map((q) => texSolutionItem(q, { prep })).join('\n');
  const heading = prep
    ? 'RJEŠENJA I OBJAŠNJENJA'
    : ('RJEŠENJA I BODOVANJE' + (groupLabel ? ' --- GRUPA ' + texText(groupLabel) : ''));

  const body = [
    String.raw`\noindent{\Large\bfseries\color{testblue} ${heading}}\par`,
    String.raw`\vspace{2pt}{\small\color{testgray} ${sub}}\par`,
    String.raw`\vspace{1pt}\noindent{\color{testblue!45}\rule{\linewidth}{0.6pt}}\par`,
    String.raw`\vspace{${L.secGap}}`,
    String.raw`\begin{enumerate}[label=\textbf{\arabic*.}, leftmargin=2.2em, labelwidth=1.9em, labelsep=0.3em, align=left, start=1, itemsep=${L.itemsep}, topsep=${L.topsep}, parsep=0pt, partopsep=0pt]`,
    solItems,
    String.raw`\end{enumerate}`
  ];

  if (!prep) {
    const rows = blocks.map((b) => {
      const per = new Set(b.items.map((q) => Number(q.bodovi) || 0));
      const perText = per.size === 1 ? String(b.items[0].bodovi) : 'različit';
      return String.raw`${texText(b.def.naziv)} & ${b.items.length} & ${perText} & ${b.pointsTotal} \\`;
    }).join('\n');
    body.push(
      String.raw`\vspace{${L.secGap}}`,
      String.raw`\noindent\begin{minipage}{\linewidth}`,
      String.raw`{\normalsize\bfseries\color{testblue} BODOVANJE}\par`,
      String.raw`\vspace{2pt}
{\small\renewcommand{\arraystretch}{1.2}
\noindent\begin{tabularx}{\linewidth}{@{}X c c c@{}}
\rowcolor{testblue!10}\textbf{Zadatak} & \textbf{Broj pitanja} & \textbf{Bodova po pitanju} & \textbf{Ukupno} \\[2pt]
${rows}
\hline
\textbf{UKUPNO} & ${all.length} & & \textbf{${test.totalBodovi}} \\
\end{tabularx}}`,
      String.raw`\end{minipage}`
    );
  }
  return body.join('\n');
}

/* Gradi kompletan .tex dokument za jedan ili više testova (grupe). */
function buildTestsLatex(tests, form, opts) {
  opts = opts || {};
  const level = Math.max(0, Math.min(TEST_LEVELS.length - 1, Number(opts.level) || 0));
  const L = TEST_LEVELS[level];
  const includeSolutions = !!opts.includeSolutions;
  const groupLabels = Array.isArray(opts.groupLabels) ? opts.groupLabels : [];
  const splitAtItems = Array.isArray(opts.splitAtItems) ? opts.splitAtItems : null;
  const singleSplitAt = Number(opts.splitAtItem) > 0 ? Number(opts.splitAtItem) : null;

  const chunks = [];
  chunks.push(testPreamble(L, form));

  tests.forEach((test, gi) => {
    const label = groupLabels[gi] || '';
    const blocks = groupTestBlocks(test);
    const splitAt = splitAtItems
      ? (Number(splitAtItems[gi]) > 0 ? Number(splitAtItems[gi]) : null)
      : singleSplitAt;
    if (gi > 0) chunks.push(String.raw`\newpage`);
    if (label) chunks.push(String.raw`\renewcommand{\testgroup}{GRUPA ${texText(label)}}`);
    chunks.push(testHeaderLatex(test, form, L, { groupLabel: label }));

    const page1 = [];
    const page2 = [];
    let seen = 0;
    blocks.forEach((b, bi) => {
      const roman = rimski(bi + 1);
      const p1items = [];
      const p2items = [];
      b.items.forEach((q) => {
        if (splitAt != null && seen >= splitAt) p2items.push(q);
        else p1items.push(q);
        seen += 1;
      });
      if (p1items.length) page1.push(texSection(b, roman, L, p1items, false, { showPoints: true }));
      if (p2items.length) page2.push(texSection(b, roman, L, p2items, p1items.length > 0, { showPoints: true }));
    });
    chunks.push(page1.join('\n'));
    if (page2.length) {
      chunks.push(String.raw`\newpage`);
      chunks.push(page2.join('\n'));
    }
  });

  if (includeSolutions) {
    tests.forEach((test, gi) => {
      const label = groupLabels[gi] || '';
      const blocks = groupTestBlocks(test);
      chunks.push(String.raw`\newpage`);
      if (label) chunks.push(String.raw`\renewcommand{\testgroup}{GRUPA ${texText(label)}}`);
      chunks.push(testSolutionsLatex(test, form, blocks, L, { mode: 'test', groupLabel: label }));
    });
  }

  chunks.push(String.raw`\end{document}`);
  return chunks.join('\n') + '\n';
}

/* Gradi kompletan .tex dokument za jedan test.
   opts = { level: 0..3, splitAtItem: broj pitanja na prvoj strani (za dvostrani test),
            includeSolutions: boolean } */
function buildTestLatex(test, form, opts) {
  return buildTestsLatex([test], form, Object.assign({}, opts || {}, { groupLabels: [] }));
}

/* Gradi kompletan .tex dokument za više grupa (A, B, C) — testovi idu jedan
   ispod drugog, a zatim rješenja i bodovanje za svaku grupu posebno.
   opts = { level, splitAtItems: [..], includeSolutions, groupLabels } */
function buildGroupsLatex(tests, form, opts) {
  const list = Array.isArray(tests) ? tests : [tests];
  const labels = list.length > 1
    ? list.map((_, i) => (opts && Array.isArray(opts.groupLabels) && opts.groupLabels[i]) ||
        (['A', 'B', 'C'][i] || String.fromCharCode(65 + i)))
    : [];
  return buildTestsLatex(list, form, Object.assign({}, opts || {}, { groupLabels: labels }));
}

/* Gradi kompletan .tex dokument za banku pitanja — pripremu za test za učenike:
   pitanja na početku, rješenja i objašnjenja na kraju, bez bodovanja. */
function buildBankaLatex(test, form, opts) {
  opts = opts || {};
  const level = Math.max(0, Math.min(TEST_LEVELS.length - 1, Number(opts.level) || 0));
  const L = TEST_LEVELS[level];
  const blocks = groupTestBlocks(test);
  const chunks = [];
  chunks.push(testPreamble(L, form));
  chunks.push(bankaHeaderLatex(test, form, L));
  blocks.forEach((b, bi) => {
    chunks.push(texSection(b, rimski(bi + 1), L, b.items, false, { showPoints: false }));
  });
  chunks.push(String.raw`\newpage`);
  chunks.push(testSolutionsLatex(test, form, blocks, L, { mode: 'banka' }));
  chunks.push(String.raw`\end{document}`);
  return chunks.join('\n') + '\n';
}

/* ===== Pomoć za HTML pregled ===== */

function previewRichHtml(input) {
  const s = normalizeMathDelimiters(input);
  const parts = splitInlineMath(s);
  let out = '';
  for (const p of parts) {
    if (p.type === 'math') {
      try { out += renderMathHtml(p.value); } catch (_) { out += escapeHtml(p.value); }
    } else {
      out += escapeHtml(cleanTextOutsideMath(p.value));
    }
  }
  return out;
}

function previewWithBlanksHtml(text) {
  return String(text == null ? '' : text)
    .split(/_{2,}/g)
    .map((p) => previewRichHtml(p))
    .join('<span class="tp-blank"></span>');
}
