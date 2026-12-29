'use strict';

/**
 * Vercel rezervna ruta za kompajliranje LaTeX-a u PDF.
 *
 * POST /api/compile
 *   { latex: "..." }  →  application/pdf  ili  { errors: [...] }
 *
 * Koristi se samo kada direktno kompajliranje iz preglednika preko
 * latex.ytotech.com ne uspije (npr. istekla kvota ili mrežna greška).
 * Pokušava latex.ytotech.com (pdflatex, xelatex, lualatex), pa texlive.net —
 * sa servera, pa nema CORS ograničenja niti prepreke kod redirecta texlive.net.
 * Ne zahtijeva API ključ i ne čuva poslani sadržaj.
 */

const MAX_LATEX_CHARS = 300000;
const YTOTECH_TIMEOUT_MS = 20000;
const TEXLIVE_TIMEOUT_MS = 45000;

function extractCompileError(text) {
  try {
    const data = JSON.parse(text);
    const detail = data.error || data.message || data.logs || data.description || text;
    return String(typeof detail === 'object' ? JSON.stringify(detail) : detail).slice(0, 500);
  } catch (_) {
    return String(text || '').replace(/\s+/g, ' ').slice(0, 500) || 'kompajler nije vratio detalje';
  }
}

function timeoutSignal(ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, clear: () => clearTimeout(timer) };
}

function isPdf(buf) {
  return !!buf && buf.length > 5 && buf.slice(0, 5).toString('latin1') === '%PDF-';
}

async function tryYtotech(latex, compiler) {
  const t = timeoutSignal(YTOTECH_TIMEOUT_MS);
  try {
    const resp = await fetch('https://latex.ytotech.com/builds/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ compiler, resources: [{ main: true, content: latex }] }),
      signal: t.signal,
    });
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await resp.arrayBuffer());
    if (resp.ok && ct.includes('pdf') && isPdf(buf)) return buf;
    const detail = buf.length ? extractCompileError(buf.toString('utf8')) : 'HTTP ' + resp.status;
    throw new Error(compiler + ': ' + detail);
  } catch (err) {
    if (err && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
      throw new Error(compiler + ': isteklo vrijeme kompajliranja');
    }
    throw err;
  } finally {
    t.clear();
  }
}

async function tryTexlive(latex) {
  const t = timeoutSignal(TEXLIVE_TIMEOUT_MS);
  try {
    const fd = new FormData();
    fd.append('filecontents[]', latex);
    fd.append('filename[]', 'document.tex');
    fd.append('engine', 'pdflatex');
    fd.append('return', 'pdf');
    const resp = await fetch('https://texlive.net/cgi-bin/latexcgi', {
      method: 'POST',
      body: fd,
      signal: t.signal,
    });
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await resp.arrayBuffer());
    if (resp.ok && ct.includes('pdf') && isPdf(buf)) return buf;
    const detail = buf.length ? extractCompileError(buf.toString('utf8')) : 'HTTP ' + resp.status;
    throw new Error('TeXLive: ' + detail);
  } catch (err) {
    if (err && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
      throw new Error('TeXLive: isteklo vrijeme kompajliranja');
    }
    throw err;
  } finally {
    t.clear();
  }
}

function sendPdf(res, buf) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Length', String(buf.length));
  res.setHeader('Cache-Control', 'no-store');
  res.end(buf);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ errors: ['Koristi POST zahtjev.'] });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (_) { body = {}; }
  } else if (Buffer.isBuffer(body)) {
    try { body = JSON.parse(body.toString('utf8')); } catch (_) { body = {}; }
  }
  const latex = body && typeof body.latex === 'string' ? body.latex : '';
  if (!latex.trim()) {
    res.status(400).json({ errors: ['Nedostaje LaTeX sadržaj.'] });
    return;
  }
  if (latex.length > MAX_LATEX_CHARS) {
    res.status(413).json({ errors: ['LaTeX dokument je prevelik za kompajliranje.'] });
    return;
  }

  const errors = [];
  for (const compiler of ['pdflatex', 'xelatex', 'lualatex']) {
    try {
      const pdf = await tryYtotech(latex, compiler);
      sendPdf(res, pdf);
      return;
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      errors.push(msg);
      /* Kvota je ista za sve kompajlere — odmah probaj texlive.net. */
      if (/QUOTA_EXCEEDED|HTTP 429\b/.test(msg)) break;
    }
  }

  try {
    const pdf = await tryTexlive(latex);
    sendPdf(res, pdf);
    return;
  } catch (err) {
    errors.push(err && err.message ? err.message : String(err));
  }

  res.status(422).json({ errors: errors.slice(0, 6) });
};
