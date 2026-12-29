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
   Sheme / crteži: strukturirani JSON → geometrija, SVG (pregled) i TikZ (PDF)
   ========================================================================== */

const SHEMA_LINE_H = 0.32;
const SHEMA_FONT_UNITS = 0.34;

function shemaNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function shemaCompGeom(el) {
  let x1, y1, x2, y2;
  if (Array.isArray(el.od) && Array.isArray(el.do)) {
    x1 = shemaNum(el.od[0]); y1 = shemaNum(el.od[1]);
    x2 = shemaNum(el.do[0]); y2 = shemaNum(el.do[1]);
  } else {
    x1 = shemaNum(el.x1); y1 = shemaNum(el.y1);
    x2 = shemaNum(el.x2); y2 = shemaNum(el.y2);
  }
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 0.001;
  return {
    x1: x1, y1: y1, x2: x2, y2: y2, dx: dx, dy: dy, len: len,
    ux: dx / len, uy: dy / len,
    mx: (x1 + x2) / 2, my: (y1 + y2) / 2,
    horizontal: Math.abs(dx) >= Math.abs(dy)
  };
}

function shemaCrossHalf(el) {
  switch (el.tip) {
    case 'C': return 0.30;
    case 'V': case 'I': return 0.34;
    case 'D': return 0.26;
    case 'S': return 0.26;
    default: return 0.20;
  }
}

function shemaLabelLines(el) {
  return [el.oznaka, el.vrijednost].filter(Boolean);
}

function shemaLabelWidth(text) {
  return Math.max(0.30, String(text || '').length * 0.17 + 0.12);
}

function shemaLabelLayout(el) {
  const lines = shemaLabelLines(el);
  if (!lines.length) return null;
  const g = shemaCompGeom(el);
  const cross = shemaCrossHalf(el);
  if (g.horizontal) {
    const baseY = g.my + cross + 0.16;
    const items = lines.map((text, i) => ({
      text: text,
      x: g.mx,
      y: baseY + (lines.length - 1 - i) * SHEMA_LINE_H,
      anchor: 'middle'
    }));
    return { mode: 'above', items: items };
  }
  const x = g.mx + cross + 0.14;
  const items = lines.map((text, i) => ({
    text: text,
    x: x,
    y: g.my + ((lines.length - 1) / 2 - i) * SHEMA_LINE_H - 0.10,
    anchor: 'start'
  }));
  return { mode: 'right', items: items };
}

function shemaBBox(shema) {
  if (!shema || !Array.isArray(shema.elementi) || !shema.elementi.length) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const add = (x, y, pad) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const p = pad || 0;
    if (x - p < minX) minX = x - p;
    if (x + p > maxX) maxX = x + p;
    if (y - p < minY) minY = y - p;
    if (y + p > maxY) maxY = y + p;
  };
  (shema.zice || []).forEach((pts) => (pts || []).forEach((p) => add(p[0], p[1], 0.04)));
  (shema.tacke || []).forEach((p) => add(p[0], p[1], 0.12));
  (shema.tekst || []).forEach((t) => {
    const w = shemaLabelWidth(t.t);
    const a = t.anchor || 'c';
    if (a === 'w') { add(t.x, t.y, 0.28); add(t.x + w, t.y, 0.28); }
    else if (a === 'e') { add(t.x, t.y, 0.28); add(t.x - w, t.y, 0.28); }
    else { add(t.x - w / 2, t.y, 0.28); add(t.x + w / 2, t.y, 0.28); }
  });
  (shema.elementi || []).forEach((el) => {
    if (!el) return;
    if (el.tip === 'opamp') {
      add(el.x, el.y - 1, 0.04);
      add(el.x, el.y + 1, 0.04);
      add(el.x + 3, el.y, 0.04);
      return;
    }
    if (el.tip === 'ground') {
      add(el.x - 0.52, el.y - 0.90, 0.04);
      add(el.x + 0.52, el.y, 0.04);
      return;
    }
    if (el.tip === 'terminal') {
      add(el.x, el.y, 0.14);
      if (el.oznaka) {
        const w = shemaLabelWidth(el.oznaka);
        add(el.x - w / 2, el.y + 0.16, 0);
        add(el.x + w / 2, el.y + 0.52, 0);
      }
      return;
    }
    if (el.tip === 'dot') { add(el.x, el.y, 0.12); return; }
    const g = shemaCompGeom(el);
    const cross = shemaCrossHalf(el);
    add(g.x1, g.y1, 0.05);
    add(g.x2, g.y2, 0.05);
    add(g.mx - cross, g.my - cross, 0);
    add(g.mx + cross, g.my + cross, 0);
    const ll = shemaLabelLayout(el);
    if (ll) {
      ll.items.forEach((it) => {
        const w = shemaLabelWidth(it.text);
        if (it.anchor === 'start') {
          add(it.x, it.y - 0.10, 0);
          add(it.x + w, it.y + 0.34, 0);
        } else {
          add(it.x - w / 2, it.y - 0.10, 0);
          add(it.x + w / 2, it.y + 0.34, 0);
        }
      });
    }
  });
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  const pad = 0.28;
  minX -= pad; minY -= pad; maxX += pad; maxY += pad;
  return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, w: maxX - minX, h: maxY - minY };
}

const SHEMA_SUB_MAP = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  'a': 'ₐ', 'e': 'ₑ', 'h': 'ₕ', 'i': 'ᵢ', 'j': 'ⱼ', 'k': 'ₖ', 'l': 'ₗ', 'm': 'ₘ', 'n': 'ₙ',
  'o': 'ₒ', 'p': 'ₚ', 'r': 'ᵣ', 's': 'ₛ', 't': 'ₜ', 'u': 'ᵤ', 'v': 'ᵥ', 'x': 'ₓ'
};

const SHEMA_SUP_MAP = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ'
};

function shemaSubSupPlain(s) {
  const mapRun = (a, b, map, mark) => {
    const t = a || b;
    let out = '';
    for (const c of t) {
      if (!Object.prototype.hasOwnProperty.call(map, c)) return mark + '(' + t + ')';
      out += map[c];
    }
    return out;
  };
  return String(s || '')
    .replace(/_\{([^{}]+)\}|_([0-9A-Za-z+\-=()])/g, (m, a, b) => mapRun(a, b, SHEMA_SUB_MAP, '_'))
    .replace(/\^\{([^{}]+)\}|\^([0-9A-Za-z+\-=()])/g, (m, a, b) => mapRun(a, b, SHEMA_SUP_MAP, '^'));
}

function shemaMathToPlain(expr) {
  let s = String(expr || '');
  s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)');
  s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
  s = s.replace(/\\(?:text|textrm|mathrm|mathbf|mathit|textbf|textit|operatorname)\s*\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\([A-Za-z]+)/g, (m, cmd) => (Object.prototype.hasOwnProperty.call(MATH_SYMBOLS, cmd) ? MATH_SYMBOLS[cmd] : ''));
  s = s.replace(/\\([{}%, ])/g, '$1');
  return shemaSubSupPlain(s);
}

function shemaPlainText(input) {
  const s = normalizeMathDelimiters(String(input == null ? '' : input));
  const parts = splitInlineMath(s);
  let out = '';
  parts.forEach((p) => {
    if (p.type === 'math') out += shemaMathToPlain(p.value);
    else out += cleanTextOutsideMath(p.value);
  });
  return shemaSubSupPlain(out).replace(/\s+/g, ' ').trim();
}

function shemaSvgHtml(shema) {
  const bb = shemaBBox(shema);
  if (!bb) return '';
  const fmt = (n) => {
    const v = Math.round(n * 1000) / 1000;
    if (!Number.isFinite(v) || v === 0) return '0';
    return String(v);
  };
  const X = (x) => x - bb.minX;
  const Y = (y) => bb.maxY - y;
  const xy = (x, y) => fmt(X(x)) + ',' + fmt(Y(y));
  const pstr = (p) => fmt(X(p[0])) + ' ' + fmt(Y(p[1]));
  const line = (x1, y1, x2, y2, extra) => '<line x1="' + fmt(X(x1)) + '" y1="' + fmt(Y(y1)) + '" x2="' + fmt(X(x2)) + '" y2="' + fmt(Y(y2)) + '"' + (extra || '') + '/>';
  const polyline = (pts, extra) => '<polyline points="' + pts.map((p) => xy(p[0], p[1])).join(' ') + '"' + (extra || '') + '/>';
  const polygon = (pts, extra) => '<polygon points="' + pts.map((p) => xy(p[0], p[1])).join(' ') + '"' + (extra || '') + '/>';
  const circle = (cx, cy, r, extra) => '<circle cx="' + fmt(X(cx)) + '" cy="' + fmt(Y(cy)) + '" r="' + fmt(r) + '"' + (extra || '') + '/>';

  const scalePx = Math.min(440 / bb.w, 220 / bb.h);
  const wpx = Math.max(120, Math.round(bb.w * scalePx));
  const hpx = Math.max(60, Math.round(bb.h * scalePx));
  const strokeW = Math.max(0.045, Math.min(0.11, bb.w * 0.0038));

  const shapes = [];
  const texts = [];
  const textNode = (text, x, y, anchor) => {
    const a = anchor === 'start' ? 'start' : (anchor === 'end' ? 'end' : 'middle');
    texts.push('<text x="' + fmt(X(x)) + '" y="' + fmt(Y(y)) + '" text-anchor="' + a + '">' + escapeHtml(shemaPlainText(text)) + '</text>');
  };

  (shema.zice || []).forEach((pts) => {
    if (!pts || pts.length < 2) return;
    shapes.push(polyline(pts));
  });

  (shema.elementi || []).forEach((el) => {
    if (!el) return;
    if (el.tip === 'opamp') {
      const x = el.x, y = el.y;
      shapes.push(polygon([[x, y + 1], [x, y - 1], [x + 3, y]], ' fill="#fff"'));
      shapes.push(line(x + 0.38, y + 0.6, x + 0.60, y + 0.6));
      shapes.push(line(x + 0.38, y - 0.6, x + 0.60, y - 0.6));
      shapes.push(line(x + 0.49, y - 0.48, x + 0.49, y - 0.72));
      if (el.oznaka) textNode(el.oznaka, x + 1.12, y - 0.11, 'middle');
      return;
    }
    if (el.tip === 'ground') {
      const x = el.x, y = el.y;
      shapes.push(line(x, y, x, y - 0.42));
      shapes.push(line(x - 0.50, y - 0.42, x + 0.50, y - 0.42));
      shapes.push(line(x - 0.32, y - 0.60, x + 0.32, y - 0.60));
      shapes.push(line(x - 0.15, y - 0.78, x + 0.15, y - 0.78));
      return;
    }
    if (el.tip === 'terminal') {
      shapes.push(circle(el.x, el.y, 0.10, ' fill="#fff"'));
      if (el.oznaka) textNode(el.oznaka, el.x, el.y + 0.16, 'middle');
      return;
    }
    if (el.tip === 'dot') {
      shapes.push(circle(el.x, el.y, 0.065, ' fill="#1e2a36" stroke="none"'));
      return;
    }

    const g = shemaCompGeom(el);
    const uvp = (u, v) => [g.x1 + u * g.ux - v * g.uy, g.y1 + u * g.uy + v * g.ux];
    const luv = (u1, v1, u2, v2, extra) => {
      const a = uvp(u1, v1), b = uvp(u2, v2);
      shapes.push(line(a[0], a[1], b[0], b[1], extra));
    };
    const circUV = (u, v, r, extra) => {
      const p = uvp(u, v);
      shapes.push(circle(p[0], p[1], r, extra));
    };

    if (el.tip === 'R' || el.tip === 'L') {
      const bl = Math.min(1.25, g.len * 0.68);
      const lead = Math.max(0, (g.len - bl) / 2);
      luv(0, 0, lead, 0);
      luv(lead + bl, 0, g.len, 0);
      if (el.tip === 'R') {
        shapes.push(polygon([uvp(lead, -0.16), uvp(lead + bl, -0.16), uvp(lead + bl, 0.16), uvp(lead, 0.16)], ' fill="#fff"'));
      } else {
        const loops = 4;
        const w = bl / loops;
        let d = 'M ' + pstr(uvp(lead, 0));
        for (let i = 0; i < loops; i++) {
          const x0 = lead + i * w;
          const x1 = x0 + w;
          const c1 = uvp(x0 + w * 0.05, 0.40);
          const c2 = uvp(x1 - w * 0.05, 0.40);
          const e = uvp(x1, 0);
          d += ' C ' + pstr(c1) + ' ' + pstr(c2) + ' ' + pstr(e);
        }
        shapes.push('<path d="' + d + '"/>');
      }
    } else if (el.tip === 'C') {
      const c = g.len / 2;
      const gap = 0.08;
      const ph = 0.27;
      luv(0, 0, c - gap, 0);
      luv(c + gap, 0, g.len, 0);
      luv(c - gap, -ph, c - gap, ph);
      luv(c + gap, -ph, c + gap, ph);
    } else if (el.tip === 'V' || el.tip === 'I') {
      const c = g.len / 2;
      const r = Math.min(0.30, g.len * 0.33);
      const k = r / 0.30;
      luv(0, 0, c - r, 0);
      luv(c + r, 0, g.len, 0);
      circUV(c, 0, r, ' fill="#fff"');
      if (el.tip === 'V') {
        const plusU = c - 0.12 * k;
        luv(plusU - 0.07 * k, 0, plusU + 0.07 * k, 0);
        luv(plusU, -0.07 * k, plusU, 0.07 * k);
        const minusU = c + 0.12 * k;
        luv(minusU - 0.07 * k, 0, minusU + 0.07 * k, 0);
      } else {
        luv(c - 0.14 * k, 0, c + 0.10 * k, 0);
        shapes.push(polygon([uvp(c + 0.15 * k, 0), uvp(c + 0.03 * k, 0.09 * k), uvp(c + 0.03 * k, -0.09 * k)], ' fill="#1e2a36" stroke="none"'));
      }
    } else if (el.tip === 'D') {
      const c = g.len / 2;
      const hw = 0.23, hh = 0.22;
      luv(0, 0, c - hw, 0);
      luv(c + hw, 0, g.len, 0);
      shapes.push(polygon([uvp(c - hw, -hh), uvp(c - hw, hh), uvp(c + hw, 0)], ' fill="#fff"'));
      luv(c + hw, -hh, c + hw, hh);
    } else if (el.tip === 'S') {
      const c = g.len / 2;
      const hw = 0.25;
      luv(0, 0, c - hw, 0);
      luv(c + hw, 0, g.len, 0);
      luv(c - hw, 0, c + 0.16, 0.28);
      circUV(c + hw, 0, 0.035, ' fill="#fff"');
    }

    const ll = shemaLabelLayout(el);
    if (ll) ll.items.forEach((it) => textNode(it.text, it.x, it.y, it.anchor));
  });

  (shema.tacke || []).forEach((p) => {
    shapes.push(circle(p[0], p[1], 0.065, ' fill="#1e2a36" stroke="none"'));
  });

  (shema.tekst || []).forEach((t) => {
    const a = t.anchor || 'c';
    let by = t.y - 0.11;
    if (a === 'n') by = t.y - 0.28;
    else if (a === 's') by = t.y + 0.02;
    const ha = a === 'w' ? 'start' : (a === 'e' ? 'end' : 'middle');
    textNode(t.t, t.x, by, ha);
  });

  const svg = '<svg class="tp-shema-svg" xmlns="http://www.w3.org/2000/svg" width="' + wpx + '" height="' + hpx +
    '" viewBox="0 0 ' + fmt(bb.w) + ' ' + fmt(bb.h) + '" role="img" aria-label="' + escapeHtml(shemaPlainText(shema.opis || 'Shema')) + '">' +
    '<g fill="none" stroke="#1e2a36" stroke-width="' + fmt(strokeW) + '" stroke-linecap="round" stroke-linejoin="round">' +
    shapes.join('') + '</g>' +
    '<g fill="#1e2a36" stroke="none" font-family="Lora, Georgia, \'Times New Roman\', serif" font-size="' + SHEMA_FONT_UNITS + '">' +
    texts.join('') + '</g></svg>';
  const cap = shema.opis ? '<figcaption>' + (typeof previewRichHtml === 'function' ? previewRichHtml(shema.opis) : escapeHtml(shema.opis)) + '</figcaption>' : '';
  return '<figure class="tp-shema">' + svg + cap + '</figure>';
}

function texShema(shema, L) {
  const bb = shemaBBox(shema);
  if (!bb) return '';
  L = L || TEST_LEVELS[0];
  const marginCm = parseFloat(L.margin) || 1.5;
  const maxW = Math.max(8, 21 - 2 * marginCm - 0.3);
  const maxH = Number(L.diagMaxH) || 4.8;
  const unit = Math.min(0.8, maxW / bb.w, maxH / bb.h);
  const fmtN = (n, digits) => {
    const p = Math.pow(10, digits == null ? 2 : digits);
    const v = Math.round(n * p) / p;
    return String(Object.is(v, -0) ? 0 : v);
  };
  const tx = (x) => x - bb.minX;
  const ty = (y) => y - bb.minY;
  const P = (x, y) => '(' + fmtN(tx(x), 2) + ',' + fmtN(ty(y), 2) + ')';
  const out = [];
  out.push(String.raw`\par\vspace{2pt}\noindent\begin{minipage}{\linewidth}\centering`);
  out.push('\\begin{tikzpicture}[x=' + fmtN(unit, 3) + 'cm,y=' + fmtN(unit, 3) + 'cm,line width=0.55pt,line cap=round,line join=round]');

  (shema.zice || []).forEach((pts) => {
    if (!pts || pts.length < 2) return;
    out.push('\\draw ' + pts.map((p) => P(p[0], p[1])).join(' -- ') + ';');
  });

  (shema.elementi || []).forEach((el) => {
    if (!el) return;
    if (el.tip === 'opamp') {
      const x = el.x, y = el.y;
      out.push('\\draw[fill=white] ' + P(x, y + 1) + ' -- ' + P(x, y - 1) + ' -- ' + P(x + 3, y) + ' -- cycle;');
      out.push('\\draw ' + P(x + 0.38, y + 0.6) + ' -- ' + P(x + 0.60, y + 0.6) + ';');
      out.push('\\draw ' + P(x + 0.38, y - 0.6) + ' -- ' + P(x + 0.60, y - 0.6) + ';');
      out.push('\\draw ' + P(x + 0.49, y - 0.48) + ' -- ' + P(x + 0.49, y - 0.72) + ';');
      if (el.oznaka) {
        out.push('\\node[font=\\scriptsize\\bfseries,inner sep=0pt] at ' + P(x + 1.12, y) + ' {' + texText(el.oznaka) + '};');
      }
      return;
    }
    if (el.tip === 'ground') {
      const x = el.x, y = el.y;
      out.push('\\draw ' + P(x, y) + ' -- ' + P(x, y - 0.42) + ';');
      out.push('\\draw ' + P(x - 0.50, y - 0.42) + ' -- ' + P(x + 0.50, y - 0.42) + ';');
      out.push('\\draw ' + P(x - 0.32, y - 0.60) + ' -- ' + P(x + 0.32, y - 0.60) + ';');
      out.push('\\draw ' + P(x - 0.15, y - 0.78) + ' -- ' + P(x + 0.15, y - 0.78) + ';');
      return;
    }
    if (el.tip === 'terminal') {
      const r = fmtN(0.10 * unit, 3);
      out.push('\\draw[fill=white] ' + P(el.x, el.y) + ' circle (' + r + 'cm);');
      if (el.oznaka) {
        out.push('\\node[anchor=south,align=center,font=\\scriptsize,inner sep=0pt] at ' + P(el.x, el.y + 0.12) + ' {' + texText(el.oznaka) + '};');
      }
      return;
    }
    if (el.tip === 'dot') {
      const r = fmtN(0.065 * unit, 3);
      out.push('\\fill ' + P(el.x, el.y) + ' circle (' + r + 'cm);');
      return;
    }

    const g = shemaCompGeom(el);
    const ang = Math.atan2(g.dy, g.dx) * 180 / Math.PI;
    const n = (v) => fmtN(v, 2);
    const lp = (u, v) => '(' + n(u) + ',' + n(v) + ')';
    out.push('\\begin{scope}[shift={' + P(g.x1, g.y1) + '},rotate=' + fmtN(ang, 1) + ']');

    if (el.tip === 'R' || el.tip === 'L') {
      const bl = Math.min(1.25, g.len * 0.68);
      const lead = Math.max(0, (g.len - bl) / 2);
      out.push('\\draw (0,0) -- ' + lp(lead, 0) + ';');
      if (el.tip === 'R') {
        out.push('\\draw[fill=white] ' + lp(lead, -0.16) + ' rectangle ' + lp(lead + bl, 0.16) + ';');
      } else {
        const loops = 4, w = bl / loops;
        let d = lp(lead, 0);
        for (let i = 0; i < loops; i++) {
          const x0 = lead + i * w;
          const x1 = x0 + w;
          d += ' .. controls ' + lp(x0 + w * 0.05, 0.40) + ' and ' + lp(x1 - w * 0.05, 0.40) + ' .. ' + lp(x1, 0);
        }
        out.push('\\draw ' + d + ';');
      }
      out.push('\\draw ' + lp(lead + bl, 0) + ' -- ' + lp(g.len, 0) + ';');
    } else if (el.tip === 'C') {
      const c = g.len / 2;
      const gap = 0.08;
      const ph = 0.27;
      out.push('\\draw (0,0) -- ' + lp(c - gap, 0) + ';');
      out.push('\\draw ' + lp(c + gap, 0) + ' -- ' + lp(g.len, 0) + ';');
      out.push('\\draw ' + lp(c - gap, -ph) + ' -- ' + lp(c - gap, ph) + ';');
      out.push('\\draw ' + lp(c + gap, -ph) + ' -- ' + lp(c + gap, ph) + ';');
    } else if (el.tip === 'V' || el.tip === 'I') {
      const c = g.len / 2;
      const r = Math.min(0.30, g.len * 0.33);
      const k = r / 0.30;
      out.push('\\draw (0,0) -- ' + lp(c - r, 0) + ';');
      out.push('\\draw ' + lp(c + r, 0) + ' -- ' + lp(g.len, 0) + ';');
      out.push('\\draw[fill=white] ' + lp(c, 0) + ' circle (' + fmtN(r * unit, 3) + 'cm);');
      if (el.tip === 'V') {
        const plusU = c - 0.12 * k;
        out.push('\\draw ' + lp(plusU - 0.07 * k, 0) + ' -- ' + lp(plusU + 0.07 * k, 0) + ';');
        out.push('\\draw ' + lp(plusU, -0.07 * k) + ' -- ' + lp(plusU, 0.07 * k) + ';');
        const minusU = c + 0.12 * k;
        out.push('\\draw ' + lp(minusU - 0.07 * k, 0) + ' -- ' + lp(minusU + 0.07 * k, 0) + ';');
      } else {
        out.push('\\draw ' + lp(c - 0.14 * k, 0) + ' -- ' + lp(c + 0.10 * k, 0) + ';');
        out.push('\\fill ' + lp(c + 0.15 * k, 0) + ' -- ' + lp(c + 0.03 * k, 0.09 * k) + ' -- ' + lp(c + 0.03 * k, -0.09 * k) + ' -- cycle;');
      }
    } else if (el.tip === 'D') {
      const c = g.len / 2;
      const hw = 0.23, hh = 0.22;
      out.push('\\draw (0,0) -- ' + lp(c - hw, 0) + ';');
      out.push('\\draw ' + lp(c + hw, 0) + ' -- ' + lp(g.len, 0) + ';');
      out.push('\\draw[fill=white] ' + lp(c - hw, -hh) + ' -- ' + lp(c - hw, hh) + ' -- ' + lp(c + hw, 0) + ' -- cycle;');
      out.push('\\draw ' + lp(c + hw, -hh) + ' -- ' + lp(c + hw, hh) + ';');
    } else if (el.tip === 'S') {
      const c = g.len / 2;
      const hw = 0.25;
      out.push('\\draw (0,0) -- ' + lp(c - hw, 0) + ';');
      out.push('\\draw ' + lp(c + hw, 0) + ' -- ' + lp(g.len, 0) + ';');
      out.push('\\draw ' + lp(c - hw, 0) + ' -- ' + lp(c + 0.16, 0.28) + ';');
      out.push('\\draw[fill=white] ' + lp(c + hw, 0) + ' circle (' + fmtN(0.035 * unit, 3) + 'cm);');
    }
    out.push('\\end{scope}');

    const ll = shemaLabelLayout(el);
    if (ll) {
      const txt = ll.items.map((it) => texText(it.text)).join('\\\\');
      if (ll.mode === 'above') {
        out.push('\\node[anchor=south,align=center,font=\\scriptsize,inner sep=0pt] at ' + P(g.mx, g.my + shemaCrossHalf(el) + 0.06) + ' {' + txt + '};');
      } else {
        out.push('\\node[anchor=west,align=left,font=\\scriptsize,inner sep=0pt] at ' + P(g.mx + shemaCrossHalf(el) + 0.12, g.my) + ' {' + txt + '};');
      }
    }
  });

  (shema.tacke || []).forEach((p) => {
    const r = fmtN(0.065 * unit, 3);
    out.push('\\fill ' + P(p[0], p[1]) + ' circle (' + r + 'cm);');
  });

  const anchorMap = { c: 'center', w: 'west', e: 'east', n: 'north', s: 'south' };
  (shema.tekst || []).forEach((t) => {
    out.push('\\node[anchor=' + (anchorMap[t.anchor] || 'center') + ',align=center,font=\\scriptsize,inner sep=0pt] at ' + P(t.x, t.y) + ' {' + texText(t.t) + '};');
  });

  out.push('\\end{tikzpicture}');
  if (shema.opis) out.push('\\par\\vspace{1pt}{\\scriptsize\\itshape ' + texText(shema.opis) + '}');
  out.push('\\par\\end{minipage}\\par\\vspace{2pt}');
  return out.join('\n');
}


/* ==========================================================================
   Testmoj — tipovi pitanja, raspored, izgradnja .tex dokumenta i pregled
   ========================================================================== */

const TIP_ORDER = ['zaokruzi', 'dopuni', 'tacno', 'spoj', 'puni', 'racunski', 'shema'];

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
  },
  shema: {
    naziv: 'Zadatak sa shemom',
    kratko: 'Shema',
    opis: 'Zadatak uz električnu shemu ili crtež (npr. operaciono pojačalo).',
    uputa: 'Pažljivo pogledaj shemu, prikaži postupak i napiši konačan odgovor.',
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
  { size: '11pt', margin: '1.5cm', itemsep: '5pt', topsep: '3pt', optStretch: '2pt', ans: 2.0, ansR: 2.9, headGap: '8pt', secGap: '8pt', rowGap: '5pt', diagMaxH: 5.8 },
  { size: '10pt', margin: '1.25cm', itemsep: '3.5pt', topsep: '2pt', optStretch: '1.5pt', ans: 1.6, ansR: 2.3, headGap: '6pt', secGap: '6pt', rowGap: '4pt', diagMaxH: 5.2 },
  { size: '10pt', margin: '1.0cm', itemsep: '2pt', topsep: '1pt', optStretch: '0.5pt', ans: 1.25, ansR: 1.8, headGap: '4pt', secGap: '4pt', rowGap: '3pt', diagMaxH: 4.6 },
  { size: '9pt', margin: '0.8cm', itemsep: '1pt', topsep: '1pt', optStretch: '0pt', ans: 0.95, ansR: 1.35, headGap: '3pt', secGap: '3pt', rowGap: '2pt', diagMaxH: 4.0 }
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

function shemaWeight(shema) {
  const bb = shemaBBox(shema);
  if (!bb) return 0;
  const h = Math.min(5.5, bb.h * 0.8);
  return Math.max(1.6, h * 0.9 + 0.5 + (shema.opis ? 0.25 : 0));
}

function testItemWeight(q) {
  let w;
  switch (q.tip) {
    case 'zaokruzi':
      w = 0.45 + 0.55 * Math.max(1, Math.ceil((q.opcije ? q.opcije.length : 4) / 2));
      break;
    case 'dopuni':
      w = 0.6;
      break;
    case 'tacno':
      w = 0.6;
      break;
    case 'spoj':
      w = 0.45 + 0.5 * Math.max((q.lijevo || []).length, (q.desno || []).length, 1);
      break;
    case 'puni':
      w = 3.0;
      break;
    case 'racunski':
    case 'shema':
      w = 4.2;
      break;
    default:
      w = 0.8;
  }
  if (q && q.shema) w += shemaWeight(q.shema);
  return w;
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

function texShemaBlock(q, L) {
  return q && q.shema ? texShema(q.shema, L) : '';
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
    texShemaBlock(q, L),
    String.raw`\vspace{1pt}\par\noindent{\small\begin{tabularx}{\linewidth}{@{}X X@{}}`,
    rows.join(' \\\\[' + L.optStretch + ']\n'),
    String.raw`\end{tabularx}}`
  ].filter(Boolean).join('\n');
}

function texItemDopuni(q, L) {
  return [String.raw`\item ${texWithBlanks(q.tekst)}`, texShemaBlock(q, L)].filter(Boolean).join('\n');
}

function texItemTacno(q, L) {
  return [
    String.raw`\item ${texText(q.tekst)} \hspace{0.3em}\mbox{\textbf{Tačno}~$\square$}\qquad\mbox{\textbf{Netočno}~$\square$}`,
    texShemaBlock(q, L)
  ].filter(Boolean).join('\n');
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
      texShemaBlock(q, L),
      String.raw`\vspace{1pt}\par\noindent{\small\begin{tabularx}{\linewidth}{@{}X X@{}}`,
      rows.join(' \\\\[' + L.optStretch + ']\n'),
      String.raw`\end{tabularx}}`
    ].filter(Boolean).join('\n');
  }
  return [
    String.raw`\item {\small\begin{tabularx}{\linewidth}[t]{@{}X X@{}}`,
    rows.join(' \\\\[' + L.optStretch + ']\n'),
    String.raw`\end{tabularx}}`,
    texShemaBlock(q, L)
  ].filter(Boolean).join('\n');
}

function texItemPuni(q, L) {
  return [
    String.raw`\item ${texText(q.tekst)}`,
    texShemaBlock(q, L),
    String.raw`\par\vspace{${L.ans}cm}`
  ].filter(Boolean).join('\n');
}

function texItemRacunski(q, L) {
  return [
    String.raw`\item ${texText(q.tekst)}`,
    texShemaBlock(q, L),
    String.raw`\par\vspace{${L.ansR}cm}`
  ].filter(Boolean).join('\n');
}

function texItemShema(q, L) {
  return [
    String.raw`\item ${texText(q.tekst)}`,
    texShemaBlock(q, L),
    String.raw`\par\vspace{${L.ansR}cm}`
  ].filter(Boolean).join('\n');
}

function texItem(q, L) {
  switch (q.tip) {
    case 'zaokruzi': return texItemZaokruzi(q, L);
    case 'dopuni': return texItemDopuni(q, L);
    case 'tacno': return texItemTacno(q, L);
    case 'spoj': return texItemSpoji(q, L);
    case 'puni': return texItemPuni(q, L);
    case 'racunski': return texItemRacunski(q, L);
    case 'shema': return texItemShema(q, L);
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

function testsHaveShema(tests) {
  const list = Array.isArray(tests) ? tests : [tests];
  return list.some((t) => t && Array.isArray(t.pitanja) && t.pitanja.some((q) => q && q.shema && typeof q.shema === 'object'));
}

function testPreamble(L, form, opts) {
  const headL = texText(form.skola || '');
  const headR = [form.predmet, form.razred].filter(Boolean).map(texText).join(' -- ');
  const tikzLine = opts && opts.tikz ? '\n\\usepackage{tikz}' : '';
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
\usepackage{fancyhdr}${tikzLine}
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
    case 'racunski':
    case 'shema': {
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
  chunks.push(testPreamble(L, form, { tikz: testsHaveShema(tests) }));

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
  chunks.push(testPreamble(L, form, { tikz: testsHaveShema(test) }));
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
