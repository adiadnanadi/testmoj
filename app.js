'use strict';

/* ==========================================================================
   Konfiguracija provajdera (besplatni nivoi / besplatni modeli)
   ========================================================================== */

const PROVIDERS = {
  gemini: {
    name: 'Google Gemini',
    tag: 'Besplatno',
    env: 'GEMINI_API_KEY',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'Zalijepi Gemini API ključ (AIza...)',
    keyNote: 'Besplatan ključ: aistudio.google.com',
    models: ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'],
    modelNote: 'Preporuka: gemini-4-hydrogen (besplatan na Free tieru).'
  },
  groq: {
    name: 'Groq',
    tag: 'Besplatno',
    env: 'GROQ_API_KEY',
    keyUrl: 'https://console.groq.com/keys',
    keyPlaceholder: 'Zalijepi Groq API ključ (gsk_...)',
    keyNote: 'Besplatan ključ: console.groq.com',
    models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'allam-2-7b'],
    modelNote: 'Preporuka: openai/gpt-oss-120b (besplatan na Groq Cloud).'
  },
  openrouter: {
    name: 'OpenRouter',
    tag: 'Free modeli',
    env: 'OPENROUTER_API_KEY',
    keyUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'Zalijepi OpenRouter ključ (sk-or-v1-...)',
    keyNote: 'Besplatni su modeli sa sufiksom „:free“',
    models: [
      'google/gemma-4-31b-it:free',
      'google/gemma-4-26b-a4b-it:free',
      'z-ai/glm-5.3:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'liquid/lfm-3-1.7b:free'
    ],
    modelNote: 'Koristi modele sa sufiksom „:free“ (besplatni).'
  },
  mistral: {
    name: 'Mistral',
    tag: 'Besplatan nivo',
    env: 'MISTRAL_API_KEY',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keyPlaceholder: 'Zalijepi Mistral API ključ',
    keyNote: 'Besplatan ključ: console.mistral.ai',
    models: ['mistral-medium-latest', 'mistral-small-latest', 'mistral-large-latest', 'ministral-8b-latest'],
    modelNote: 'Preporuka: mistral-medium-latest.'
  },
  cerebras: {
    name: 'Cerebras',
    tag: 'Besplatno',
    env: 'CEREBRAS_API_KEY',
    keyUrl: 'https://cloud.cerebras.ai',
    keyPlaceholder: 'Zalijepi Cerebras API ključ (csk-...)',
    keyNote: 'Besplatan ključ: cloud.cerebras.ai → API Keys',
    models: ['gpt-oss-120b', 'qwen-3.8-27b', 'inkling-2-small'],
    modelNote: 'Preporuka: gpt-oss-120b (besplatan na Cerebras Cloud).'
  }
};

const PROVIDER_ORDER = ['gemini', 'groq', 'openrouter', 'mistral', 'cerebras'];
const DEFAULT_PROVIDER = 'gemini';
const KEY_PREFIX = 'testmoj_key_';
const MODEL_PREFIX = 'testmoj_model_';
const LS_PROVIDER = 'testmoj_provider';
const LS_REMEMBER = 'testmoj_remember';

const SOURCE_LIMIT = 20000;
const MAX_TOTAL_QUESTIONS = 30;

/* ==========================================================================
   Stanje
   ========================================================================== */

let currentProvider = DEFAULT_PROVIDER;
let serverConfigured = {};
let availableModels = [];
let modelActiveIdx = -1;
let generatedLatex = '';
let generatedMeta = { filename: 'test', predmet: '', razred: '', tema: '' };
let generatedTest = null;
let generatedForm = null;
let texObjectUrl = null;
let pdfObjectUrl = null;
let factTimer = null;
let factIdx = 0;

function $(id) { return document.getElementById(id); }
function val(id) { const el = $(id); return el ? String(el.value || '').trim() : ''; }
function safeGet(k) { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
function safeRemove(k) { try { localStorage.removeItem(k); } catch (_) {} }

const FACTS = [
  '📝 Test sa rješenjima štedi nastavniku vrijeme i za pripremu i za ispravljanje.',
  '⏱️ Za test od 45 minuta dobro je predvidjeti oko 10–12 pitanja različitih tipova.',
  '🎯 Pitanja „Zaokruži“ odlična su za brzu provjeru osnovnih pojmova.',
  '🧩 Povezivanje pojmova provjerava razumijevanje odnosa, a ne samo pamćenje.',
  '✏️ Računski zadaci sa postupkom pokazuju gdje je učenik zapravo zapeo.',
  '✅ Tvrdnje „Tačno / Netočno“ su najbrže za ispravljanje i učenici ih vole.',
  '📄 Uz rješenja na kraju, test se lako koristi i za samoprovjeru učenika.',
  '💡 PDF se čita lokalno u tvom pregledniku — ništa se ne šalje na server.'
];

/* ==========================================================================
   Čestice, loading, status
   ========================================================================== */

function initParticles() {
  const container = $('particles');
  if (!container) return;
  const colors = ['rgba(200,146,26,.4)', 'rgba(0,87,168,.3)', 'rgba(241,196,78,.3)', 'rgba(245,240,232,.15)'];
  for (let i = 0; i < 25; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 6 + 3;
    p.style.width = size + 'px';
    p.style.height = size + 'px';
    p.style.left = Math.random() * 100 + '%';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.animationDuration = (Math.random() * 15 + 8) + 's';
    p.style.animationDelay = (Math.random() * 10) + 's';
    container.appendChild(p);
  }
}

function rotateFact() {
  const el = $('factCard');
  if (!el) return;
  el.style.opacity = '0';
  setTimeout(() => {
    factIdx = (factIdx + 1) % FACTS.length;
    el.textContent = FACTS[factIdx];
    el.style.opacity = '1';
  }, 350);
}

function showLoading() {
  $('loadingOverlay').classList.add('active');
  $('loadingBar').style.width = '5%';
  $('loadingStep').textContent = 'Priprema podataka...';
  factIdx = 0;
  const fact = $('factCard');
  fact.textContent = FACTS[0];
  fact.style.opacity = '1';
  if (factTimer) clearInterval(factTimer);
  factTimer = setInterval(rotateFact, 4000);
}

function hideLoading() {
  if (factTimer) { clearInterval(factTimer); factTimer = null; }
  $('loadingBar').style.width = '100%';
  $('loadingStep').textContent = 'Gotovo!';
  setTimeout(() => $('loadingOverlay').classList.remove('active'), 500);
}

function setLoadingPct(pct, msg) {
  $('loadingBar').style.width = Math.max(0, Math.min(100, pct)) + '%';
  if (msg) $('loadingStep').textContent = msg;
}

function setLoading(on) {
  const btn = $('generateBtn');
  btn.disabled = on;
  $('btnSpinner').style.display = on ? 'block' : 'none';
  $('btnText').textContent = on ? 'Generisanje...' : '✦ Generiši i Kompajliraj Test';
}

function showStatus(type, msg) {
  const bar = $('statusBar');
  bar.className = 'status-bar ' + type;
  $('statusText').textContent = msg;
}

/* ==========================================================================
   Provajderi, ključevi, modeli
   ========================================================================== */

function renderProviderButtons() {
  const grid = $('providerGrid');
  grid.innerHTML = '';
  PROVIDER_ORDER.forEach((id) => {
    const p = PROVIDERS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'provider-btn';
    btn.dataset.provider = id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');
    btn.innerHTML = escapeHtml(p.name) + '<small>' + escapeHtml(p.tag) + '</small>';
    btn.addEventListener('click', () => selectProvider(id, true));
    grid.appendChild(btn);
  });
}

function getRemember() {
  const cb = $('rememberKey');
  return !cb || cb.checked;
}

function selectProvider(id, persist) {
  if (!PROVIDERS[id]) id = DEFAULT_PROVIDER;
  currentProvider = id;
  if (persist) safeSet(LS_PROVIDER, id);

  document.querySelectorAll('.provider-btn').forEach((b) => {
    const active = b.dataset.provider === id;
    b.classList.toggle('active', active);
    b.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  const p = PROVIDERS[id];
  const link = $('keyLink');
  link.href = p.keyUrl;
  link.textContent = 'Nabavi besplatan ključ ↗';
  $('keyNote').textContent = p.keyNote;

  const keyInput = $('apiKey');
  keyInput.placeholder = p.keyPlaceholder;
  keyInput.type = 'password';
  $('keyToggle').textContent = 'Prikaži';
  keyInput.value = getRemember() ? safeGet(KEY_PREFIX + id) : '';

  renderModelOptions(id, p.models);
  $('model').value = safeGet(MODEL_PREFIX + id) || p.models[0];

  $('testKeyBtn').disabled = false;
  setRefreshBusy(false);
  setTestResult('', '');
  updateKeyState();
}

function renderModelOptions(providerId, models) {
  availableModels = models.slice();
  modelActiveIdx = -1;
  closeModelList();
  const preferred = models[0] || (PROVIDERS[providerId] ? PROVIDERS[providerId].models[0] : '');
  $('modelHint').textContent = models.length
    ? 'Preporuka: ' + preferred + ' · ' + models.length + ' ' + (models.length === 1 ? 'model' : 'modela') + ' u listi (klikni na polje za sve).'
    : PROVIDERS[providerId].modelNote;
}

function modelOptionNodes() {
  return Array.from($('modelList').querySelectorAll('.model-option'));
}

function buildModelList(filter) {
  const list = $('modelList');
  const q = String(filter || '').trim().toLowerCase();
  const items = q ? availableModels.filter((m) => m.toLowerCase().includes(q)) : availableModels;
  const current = val('model');
  modelActiveIdx = -1;
  $('model').removeAttribute('aria-activedescendant');
  if (!items.length) {
    list.innerHTML = '<div class="model-empty">Nema modela koji odgovara upitu. Možeš upisati naziv ručno ili osvježiti listu.</div>';
    return;
  }
  list.innerHTML = items.map((m, i) => {
    const selected = m === current;
    const badge = availableModels[0] === m ? '<span class="model-opt-badge">preporuka</span>' : '';
    return '<div class="model-option' + (selected ? ' selected' : '') + '" role="option" id="model-opt-' + i +
      '" data-value="' + escapeHtml(m) + '" aria-selected="' + (selected ? 'true' : 'false') + '">' +
      '<span class="model-opt-name">' + escapeHtml(m) + '</span>' + badge +
      '<span class="model-opt-check" aria-hidden="true">✓</span></div>';
  }).join('');
}

function openModelList(showAll) {
  const list = $('modelList');
  const input = $('model');
  buildModelList(showAll ? '' : input.value);
  list.hidden = false;
  list.scrollTop = 0;
  $('modelCombo').classList.add('open');
  input.setAttribute('aria-expanded', 'true');
  const opts = modelOptionNodes();
  if (!opts.length) return;
  const idx = opts.findIndex((o) => o.dataset.value === val('model'));
  if (idx >= 0) setModelActive(idx);
}

function closeModelList() {
  const list = $('modelList');
  if (!list) return;
  list.hidden = true;
  $('modelCombo').classList.remove('open');
  $('model').setAttribute('aria-expanded', 'false');
  $('model').removeAttribute('aria-activedescendant');
  const active = list.querySelector('.model-option.active');
  if (active) active.classList.remove('active');
  modelActiveIdx = -1;
}

function setModelActive(idx) {
  const opts = modelOptionNodes();
  if (!opts.length) return;
  const n = opts.length;
  const next = idx < 0 ? n - 1 : idx >= n ? 0 : idx;
  opts.forEach((o, i) => o.classList.toggle('active', i === next));
  modelActiveIdx = next;
  const input = $('model');
  input.setAttribute('aria-activedescendant', opts[next].id);
  const list = $('modelList');
  const opt = opts[next];
  if (opt.offsetTop < list.scrollTop) list.scrollTop = opt.offsetTop;
  else if (opt.offsetTop + opt.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = opt.offsetTop + opt.offsetHeight - list.clientHeight;
  }
}

function chooseModel(value) {
  const input = $('model');
  input.value = value;
  if (value) safeSet(MODEL_PREFIX + currentProvider, value);
  else safeRemove(MODEL_PREFIX + currentProvider);
  setTestResult('', '');
  closeModelList();
  try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
}

function setRefreshBusy(busy) {
  const btn = $('refreshModelsBtn');
  if (!btn) return;
  btn.disabled = busy;
  btn.textContent = busy ? 'Učitavam…' : '↻ Osvježi listu';
}

function updateKeyState() {
  const el = $('keyState');
  const p = PROVIDERS[currentProvider];
  const hasKey = !!val('apiKey');
  const hasServer = !!serverConfigured[currentProvider];
  let cls = 'warn';
  let html = '';

  if (hasServer) {
    cls = 'ok';
    html = hasKey
      ? '✓ Server ima ugrađen ključ za ' + escapeHtml(p.name) + ', ali koristi se tvoj ključ jer si ga unio. Ključ se ne čuva na serveru.'
      : '✓ Server ima ugrađen ključ za ' + escapeHtml(p.name) + '. Možeš generisati odmah, bez svog ključa. Ako želiš koristiti svoj, samo ga zalijepi iznad.';
  } else if (hasKey) {
    cls = 'info';
    html = '🔒 Ključ ostaje u tvom pregledniku i šalje se samo preko ovog sajta provajderu ' + escapeHtml(p.name) + '. Ne čuvamo ga na serveru.';
  } else {
    cls = 'warn';
    html = '⚠ Nema ključa. Zalijepi besplatan ' + escapeHtml(p.name) + ' API ključ iznad ili ga nabavi na ' +
      '<a href="' + escapeHtml(p.keyUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(p.keyUrl.replace(/^https?:\/\//, '')) + '</a>.';
  }

  el.className = 'key-state ' + cls;
  el.innerHTML = html;
}

function setTestResult(msg, cls) {
  const el = $('testKeyResult');
  el.textContent = msg || '';
  el.className = 'test-result' + (cls ? ' ' + cls : '');
}

async function loadServerStatus() {
  try {
    const r = await fetch('/api/generate', { method: 'GET', headers: { Accept: 'application/json' } });
    if (!r.ok) return;
    const d = await r.json();
    if (d && d.configured && typeof d.configured === 'object') {
      serverConfigured = d.configured;
      updateKeyState();
      if (serverConfigured[currentProvider]) refreshModels(currentProvider, val('apiKey'), true);
    }
  } catch (_) {
    /* npr. lokalni statički server bez API rute */
  }
}

async function callAI(payload) {
  let res;
  try {
    res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (_) {
    throw new Error('Ne mogu da se povežem sa serverom. Provjeri internet konekciju i pokušaj ponovo.');
  }

  let data = null;
  try { data = await res.json(); } catch (_) { data = null; }

  if (!res.ok) {
    if (data && data.error) throw new Error(data.error);
    if (res.status === 404) {
      throw new Error('API ruta nije pronađena. Ako testiraš lokalno, pokreni „vercel dev“ umjesto običnog statičkog servera.');
    }
    throw new Error('Greška servera (' + res.status + '). Pokušaj ponovo.');
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Server je vratio neočekivan odgovor.');
  }
  return data;
}

async function testKey() {
  const providerId = currentProvider;
  const p = PROVIDERS[providerId];
  const key = val('apiKey');
  const model = val('model') || p.models[0];

  if (!key && !serverConfigured[providerId]) {
    setTestResult('Prvo unesi API ključ.', 'err');
    $('apiKey').focus();
    return;
  }

  const btn = $('testKeyBtn');
  btn.disabled = true;
  setTestResult('Provjeravam ključ i model...', 'wait');

  try {
    const data = await callAI({
      provider: providerId,
      apiKey: key || undefined,
      model,
      system: 'Kratko odgovori, bez objašnjenja.',
      prompt: 'Odgovori sa OK.',
      maxTokens: 512,
      temperature: 0,
      json: false
    });
    if (typeof data.content !== 'string' || !data.content.trim()) {
      throw new Error('Model nije vratio nikakav odgovor. Provjeri naziv modela.');
    }
    if (currentProvider === providerId) {
      setTestResult('✓ Radi! Model „' + model + '“ je odgovorio.', 'ok');
      refreshModels(providerId, key, true);
    }
  } catch (err) {
    if (currentProvider === providerId) {
      setTestResult('✗ ' + (err && err.message ? err.message : String(err)), 'err');
    }
  } finally {
    btn.disabled = false;
  }
}

async function refreshModels(providerId = currentProvider, key = val('apiKey'), silent = false) {
  const p = PROVIDERS[providerId];
  if (!p) return null;

  if (!key && !serverConfigured[providerId] && providerId !== 'openrouter') {
    if (!silent) setTestResult('Prvo unesi API ključ za ' + p.name + ' (ili ga nabavi preko linka iznad).', 'err');
    return null;
  }

  if (!silent) {
    setRefreshBusy(true);
    setTestResult('Učitavam dostupne modele od provajdera...', 'wait');
  }

  try {
    const data = await callAI({ action: 'listModels', provider: providerId, apiKey: key || undefined });
    const models = Array.isArray(data.models)
      ? data.models.filter((m) => typeof m === 'string' && m.trim())
      : [];
    if (!models.length) throw new Error('Provajder trenutno nije vratio nijedan model.');
    if (currentProvider !== providerId) return models;

    renderModelOptions(providerId, models);
    let current = val('model');
    if (!current || (!silent && !models.includes(current))) {
      current = models[0];
      $('model').value = current;
      safeSet(MODEL_PREFIX + providerId, current);
    }
    if (!silent) {
      setTestResult(
        '✓ Lista osvježena (' + models.length + ' ' + (models.length === 1 ? 'model' : 'modela') + '). Izabran model: ' + current,
        'ok'
      );
    }
    return models;
  } catch (err) {
    if (!silent && currentProvider === providerId) {
      setTestResult('✗ ' + (err && err.message ? err.message : String(err)), 'err');
    }
    return null;
  } finally {
    if (!silent) setRefreshBusy(false);
  }
}

/* ==========================================================================
   Forma: tipovi pitanja, izvor (PDF/tekst), sažetak
   ========================================================================== */

let pdfLoaded = null;

function renderTypeRows() {
  const box = $('tipoviList');
  if (!box) return;
  box.innerHTML = '';
  TIP_ORDER.forEach((tip) => {
    const def = TIPOVI[tip];
    const checked = def.defaultCount > 0;
    const row = document.createElement('div');
    row.className = 'type-row';
    row.dataset.tip = tip;
    row.innerHTML =
      '<label class="type-check">' +
        '<input type="checkbox" class="tip-check" id="tip_' + tip + '"' + (checked ? ' checked' : '') + '>' +
      '</label>' +
      '<div class="type-info">' +
        '<label class="type-name" for="tip_' + tip + '">' + escapeHtml(def.naziv) + '</label>' +
        '<div class="type-desc">' + escapeHtml(def.opis) + '</div>' +
      '</div>' +
      '<div class="type-nums">' +
        '<div class="num-field"><label for="count_' + tip + '">Broj pitanja</label>' +
        '<input type="number" id="count_' + tip + '" class="num-input tip-count" min="0" max="20" inputmode="numeric" value="' + def.defaultCount + '"' + (checked ? '' : ' disabled') + '></div>' +
        '<div class="num-field"><label for="points_' + tip + '">Bodova / pitanje</label>' +
        '<input type="number" id="points_' + tip + '" class="num-input tip-points" min="1" max="20" inputmode="numeric" value="' + def.defaultPoints + '"' + (checked ? '' : ' disabled') + '></div>' +
      '</div>';
    box.appendChild(row);
    syncTypeRow(tip);
  });
}

function syncTypeRow(tip) {
  const row = document.querySelector('.type-row[data-tip="' + tip + '"]');
  const check = $('tip_' + tip);
  if (!row || !check) return;
  const on = check.checked;
  row.classList.toggle('off', !on);
  const countInput = $('count_' + tip);
  const pointsInput = $('points_' + tip);
  if (countInput) countInput.disabled = !on;
  if (pointsInput) pointsInput.disabled = !on;
}

function clampInt(v, min, max, fallback) {
  const n = parseInt(String(v == null ? '' : v).trim(), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function readForm() {
  const counts = {};
  const points = {};
  TIP_ORDER.forEach((tip) => {
    const on = $('tip_' + tip) ? $('tip_' + tip).checked : false;
    const c = clampInt(val('count_' + tip), 0, 20, 0);
    counts[tip] = on ? c : 0;
    points[tip] = clampInt(val('points_' + tip), 1, 20, 1);
  });
  const pageEl = document.querySelector('input[name="pageMode"]:checked');
  return {
    skola: val('skola'),
    nastavnik: val('nastavnik'),
    predmet: val('predmet'),
    razred: val('razred'),
    tema: val('tema'),
    vrijeme: clampInt(val('vrijeme'), 10, 180, 45),
    napomene: val('napomene'),
    counts,
    points,
    pageMode: pageEl && pageEl.value === '2' ? 2 : 1,
    includeSolutions: !!$('includeSolutions').checked
  };
}

function totalQuestionCount(counts) {
  return TIP_ORDER.reduce((s, tip) => s + (counts[tip] || 0), 0);
}

function totalPoints(form) {
  return TIP_ORDER.reduce((s, tip) => s + (form.counts[tip] || 0) * (form.points[tip] || 0), 0);
}

function updateSummary() {
  const box = $('totalSummary');
  if (!box) return;
  const form = readForm();
  const totalQ = totalQuestionCount(form.counts);
  const totalP = totalPoints(form);

  if (totalQ === 0) {
    box.className = 'summary-box warn';
    box.innerHTML = '<strong>Nijedan tip pitanja nije izabran.</strong> Označi najmanje jedan tip i upiši broj pitanja veći od 0.';
    return;
  }

  const pageLabel = form.pageMode === 2 ? '2 strane (prednja i zadnja)' : '1 strana (samo prednja)';
  const active = [];
  TIP_ORDER.forEach((tip) => {
    const c = form.counts[tip];
    if (c > 0) active.push(TIPOVI[tip].kratko + ' ' + c);
  });

  const zeroChecked = [];
  TIP_ORDER.forEach((tip) => {
    if ($('tip_' + tip) && $('tip_' + tip).checked && form.counts[tip] === 0) zeroChecked.push(TIPOVI[tip].kratko);
  });

  let cls = 'summary-box';
  let html = '<div class="summary-main"><strong>Ukupno: ' + totalQ + ' ' + pitanjaWord(totalQ) + ' · ' + totalP + ' ' + pointsWord(totalP) + '</strong></div>';
  html += '<div class="summary-sub">Raspored: ' + pageLabel + ' · rješenja ' + (form.includeSolutions ? 'uključena' : 'isključena') + '</div>';
  html += '<div class="summary-chips">' + active.map((t) => '<span>' + escapeHtml(t) + '</span>').join('') + '</div>';
  if (zeroChecked.length) {
    html += '<div class="summary-hint">Označeni tipovi sa 0 pitanja se ne uključuju u test: ' + escapeHtml(zeroChecked.join(', ')) + '.</div>';
  }
  if (totalQ > MAX_TOTAL_QUESTIONS) {
    cls += ' warn';
    html += '<div class="summary-warn">Najviše ' + MAX_TOTAL_QUESTIONS + ' pitanja po testu — smanji ukupan broj.</div>';
  } else {
    if (form.pageMode === 1 && totalQ > 16) {
      html += '<div class="summary-hint">Za jednostrani test preporučuje se do 16 pitanja; raspored se automatski zbija da stane na jednu stranu.</div>';
    } else if (form.pageMode === 2 && totalQ > 28) {
      html += '<div class="summary-hint">Za dvostrani test preporučuje se do 28 pitanja.</div>';
    }
    if (totalP > 100) {
      html += '<div class="summary-hint">Ukupno je više od 100 bodova — provjeri bodovanje po pitanju.</div>';
    }
  }
  box.className = cls;
  box.innerHTML = html;
}

function updatePageCards() {
  const checked = document.querySelector('input[name="pageMode"]:checked');
  document.querySelectorAll('#pageOpts .opt-card').forEach((card) => {
    card.classList.toggle('active', !!checked && card.querySelector('input') === checked);
  });
}

function updateSourceMeta(extra) {
  const meta = $('izvorMeta');
  if (!meta) return;
  const chars = ($('izvorText').value || '').trim().length;
  let msg = chars.toLocaleString('bs-BA') + ' ' + (chars === 1 ? 'znak' : 'znakova');
  if (chars > SOURCE_LIMIT) msg += ' · AI dobija prvih ' + SOURCE_LIMIT.toLocaleString('bs-BA') + ' znakova';
  else msg += ' · za AI se koristi do ' + SOURCE_LIMIT.toLocaleString('bs-BA') + ' znakova';
  if (pdfLoaded) {
    msg = '✓ ' + pdfLoaded.name + ' (' + pdfLoaded.pages + ' ' + stranaWord(pdfLoaded.pages) + ') · ' + msg;
  }
  if (extra) msg += ' · ' + extra;
  meta.textContent = msg;
  meta.className = 'source-meta' + (chars > SOURCE_LIMIT ? ' warn' : '');
}

function setSourceMsg(msg, cls) {
  const meta = $('izvorMeta');
  if (!meta) return;
  meta.textContent = msg;
  meta.className = 'source-meta' + (cls ? ' ' + cls : '');
}

async function loadPdfFile(file) {
  if (!file) return;
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (!isPdf) {
    setSourceMsg('Izaberi PDF fajl (.pdf). Ako imaš običan tekst, zalijepi ga u polje ispod.', 'err');
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    setSourceMsg('PDF je prevelik (najviše 25 MB). Probaj manji fajl ili zalijepi tekst.', 'err');
    return;
  }
  setSourceMsg('Učitavam PDF „' + (file.name || 'dokument') + '“...', 'wait');
  try {
    if (typeof pdfjsLib === 'undefined') throw new Error('pdf.js nije učitan.');
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    const pageCount = pdf.numPages;
    const parts = [];
    for (let i = 1; i <= pageCount; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      const txt = (tc.items || []).map((it) => (it && it.str) || '').join(' ');
      if (txt.trim()) parts.push(txt.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim());
      if (i % 10 === 0) setSourceMsg('Učitavam PDF „' + file.name + '“... strana ' + i + '/' + pageCount, 'wait');
    }
    try { await pdf.destroy(); } catch (_) {}
    const full = parts.join('\n\n').trim();
    if (!full) {
      setSourceMsg('PDF nema tekstualni sloj (vjerojatno je skeniran). Zalijepi tekst ručno u polje ispod.', 'err');
      return;
    }
    $('izvorText').value = full;
    pdfLoaded = { name: file.name || 'dokument.pdf', pages: pageCount };
    $('pdfChosen').style.display = 'flex';
    $('pdfChosenName').textContent = '✓ ' + pdfLoaded.name + ' · ' + pageCount + ' ' + stranaWord(pageCount) + ' · ' + full.length.toLocaleString('bs-BA') + ' znakova';
    updateSourceMeta();
  } catch (err) {
    console.error(err);
    setSourceMsg('Greška pri čitanju PDF-a: ' + (err && err.message ? err.message : String(err)) + '. Možeš zalijepiti tekst ručno.', 'err');
  }
}

function clearPdf() {
  if ($('pdfInput')) $('pdfInput').value = '';
  pdfLoaded = null;
  $('pdfChosen').style.display = 'none';
  $('pdfChosenName').textContent = '';
  $('izvorText').value = '';
  updateSourceMeta();
  $('izvorText').focus();
}

function bindSourceEvents() {
  const input = $('pdfInput');
  const drop = $('pdfDrop');
  if (input) {
    input.addEventListener('change', () => {
      const f = input.files && input.files[0];
      if (f) loadPdfFile(f);
    });
  }
  if (drop) {
    ['dragenter', 'dragover'].forEach((ev) => {
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        e.stopPropagation();
        drop.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (ev === 'dragleave' && e.relatedTarget && drop.contains(e.relatedTarget)) return;
        drop.classList.remove('drag-over');
      });
    });
    drop.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) loadPdfFile(files[0]);
    });
  }
  if ($('pdfClear')) $('pdfClear').addEventListener('click', clearPdf);
  if ($('izvorText')) $('izvorText').addEventListener('input', () => updateSourceMeta());
  /* Spriječi da preglednik otvori PDF kada se fajl ispusti van zone. */
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1) e.preventDefault();
  });
  window.addEventListener('drop', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1) e.preventDefault();
  });
}

function bindTypeEvents() {
  const box = $('tipoviList');
  if (!box) return;
  box.addEventListener('change', (e) => {
    const check = e.target.closest('.tip-check');
    if (check) {
      const tip = check.dataset.tip || check.id.replace(/^tip_/, '');
      if (check.checked) {
        const c = $('count_' + tip);
        const v = parseInt(c && c.value, 10);
        if (!Number.isFinite(v) || v <= 0) {
          const def = TIPOVI[tip].defaultCount > 0 ? TIPOVI[tip].defaultCount : 1;
          if (c) c.value = def;
        }
      }
      syncTypeRow(tip);
      updateSummary();
      return;
    }
    const countInput = e.target.closest('.tip-count');
    if (countInput) {
      const tip = countInput.id.replace(/^count_/, '');
      countInput.value = clampInt(countInput.value, 0, 20, 0);
      if ($('tip_' + tip) && $('tip_' + tip).checked && parseInt(countInput.value, 10) === 0) {
        /* 0 je dozvoljeno privremeno dok korisnik kuca; ostavi unos. */
      }
      updateSummary();
      return;
    }
    const pointsInput = e.target.closest('.tip-points');
    if (pointsInput) {
      pointsInput.value = clampInt(pointsInput.value, 1, 20, 1);
      updateSummary();
    }
  });
  box.addEventListener('input', (e) => {
    if (e.target.closest('.tip-count') || e.target.closest('.tip-points')) updateSummary();
  });
}

/* ==========================================================================
   Priprema izvora i upiti za AI
   ========================================================================== */

function prepareSource(raw) {
  const full = String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const cut = full.length > SOURCE_LIMIT;
  const text = cut ? full.slice(0, SOURCE_LIMIT) : full;
  const info = 'tekst (' + full.length.toLocaleString('bs-BA') + ' znakova' + (cut ? ', korišteno prvih ' + SOURCE_LIMIT.toLocaleString('bs-BA') : '') + ')';
  return { text, info, cut, chars: full.length };
}

function buildSystemPrompt() {
  return `Ti si iskusan nastavnik i stručnjak za didaktiku. Na osnovu priloženog izvornog gradiva (PDF ili tekst) sastavljaš školski test za provjeru znanja, u JSON formatu, na bosanskom jeziku (ijekavica).

VAŽNO: Vrati ISKLJUČIVO jedan validan JSON objekat — bez markdowna, bez markdown ograda, bez teksta prije ili poslije JSON-a. Sav tekst piši na bosanskom jeziku (ijekavica), latiničnim pismom. Koristi običan tekst i Unicode simbole za sve osim formula.

FORMULE (obavezno): Matematičke, fizičke, hemijske i logičke formule piši inline LaTeX notacijom između znakova $...$ — npr. "$R = \\\\frac{U}{I}$", "$E = h \\\\cdot f$". Dozvoljene su samo osnovne komande: \\frac, \\sqrt, ^, _, \\times, \\cdot, \\div, \\pm, \\le, \\ge, \\neq, \\approx, \\equiv, \\propto, \\rightarrow, \\leftarrow, \\leftrightarrow, \\Rightarrow, \\xrightarrow{}, \\sum, \\prod, \\int, \\partial, \\Delta, grčka slova (\\alpha ... \\omega), \\sin, \\cos, \\tan, \\log, \\ln, \\lim, \\overline{}, \\vec{}, \\text{}, \\mathrm{}, \\mathbf{}, \\left( \\right). NE koristi \\begin, \\end, \\ce, \\usepackage, \\newcommand, \\label, \\ref, \\color, \\input niti druge komande. Ne stavljaj formule u zasebne kod blokove niti koristi $$...$$; formule su uvijek ugrađene u rečenice i stavke. U JSON stringu backslash u LaTeX komandama mora biti dvostruko zapisan (npr. "$R = \\\\frac{U}{I}$").

JSON mora imati TAČNO ovu strukturu (ključevi istim imenom):
{
  "naslov": "naslov testa (kratko i jasno, npr. 'Test iz elektronike — Poluvodičke diode')",
  "upute": "kratka uputa učeniku (1–2 rečenice)",
  "pitanja": [ ... ]
}

Svako pitanje ima polje "tip" i polja zavisno od tipa:
1. "zaokruzi" — pitanje sa 4 ponuđene opcije, tačno jedna je tačna:
   { "tip": "zaokruzi", "tekst": "...", "opcije": ["...", "...", "...", "..."], "tacan": 1, "objasnjenje": "..." }
   "tacan" je indeks tačne opcije (0 = prva, 1 = druga, 2 = treća, 3 = četvrta). "opcije" uvijek ima TAČNO 4 stavke, bez oznaka a), b), c), d) — aplikacija ih sama dodaje. Distraktori moraju biti uvjerljivi, a tačan odgovor nedvosmislen i jedinstven.
2. "dopuni" — rečenica sa prazninama: svaka praznina u "tekst" piše se kao niz od najmanje tri donje crte (___). Broj praznina mora odgovarati broju odgovora:
   { "tip": "dopuni", "tekst": "Jedinica za napon je ___, a njena oznaka je ___ .", "odgovori": ["volt (V)", "U"], "objasnjenje": "..." }
3. "puni" — otvoreno pitanje na koje se odgovara kratkim tekstom ili punom rečenicom:
   { "tip": "puni", "tekst": "...", "odgovor": "...", "objasnjenje": "..." }
4. "spoj" — povezivanje pojmova: lijeva kolona (3–6 pojmova) i desna kolona (isto toliko ponuđenih opisa, izmiješanih redoslijedom), "rjesenje" je niz indeksa desne kolone (0 = prva) za svaku stavku lijeve kolone po redu:
   { "tip": "spoj", "tekst": "Poveži pojmove s odgovarajućim opisima.", "lijevo": ["..."], "desno": ["..."], "rjesenje": [2, 0, 1], "objasnjenje": "..." }
   "lijevo" i "desno" imaju isti broj stavki, a "rjesenje" je permutacija brojeva 0..n-1 (svaki indeks desne kolone tačno jednom). "tekst" može biti kratka uputa.
5. "tacno" — tvrdnja koju učenik ocjenjuje kao tačnu ili netačnu:
   { "tip": "tacno", "tekst": "...", "tacan": true, "objasnjenje": "..." }
   "tacan" je logička vrijednost true ili false.
6. "racunski" — računski zadatak sa postupkom i konačnim odgovorom:
   { "tip": "racunski", "tekst": "...", "odgovor": "...", "postupak": "kratak postupak sa formulama", "objasnjenje": "..." }

PRAVILA (SVA MORAJU BITI ISPUNJENA):
1. Broj pitanja svakog tipa MORA biti TAČNO onakav kakav je zadat u upitu (npr. 4 pitanja tipa "zaokruzi", 3 tipa "dopuni"...). Ako je za neki tip traženo 0 pitanja, taj tip NE uključuj u "pitanja".
2. Sva pitanja temelji ISKLJUČIVO na priloženom izvornom gradivu. Pokrij što više ključnih pojmova iz gradiva; pitanja neka budu raznovrsna, jasna i nedvosmislena, prilagođena razredu i predmetu. Ne izmišljaj činjenice kojih nema u gradivu (osim općepoznatih provjera razumijevanja neposredno vezanih za gradivo).
3. "objasnjenje" (1 rečenica) i "postupak" moraju biti stručno tačni i pomoći nastavniku pri bodovanju. Kod tipova "puni" i "racunski" odgovor mora biti potpun i jasan.
4. Grupiši pitanja po tipovima u redoslijedu: zaokruzi, dopuni, tacno, spoj, puni, racunski.
5. Koristi najmanje 2 pitanja sa formulom ili računom u $...$ gdje to gradivo dopušta.
6. Ne otkrivaj tačan odgovor u tekstu pitanja ni u ponuđenim opcijama (učenik ne smije vidjeti rješenje).`;
}

function buildUserPrompt(form, source, attempt, lastError) {
  const lines = [];
  lines.push('Sastavi test za provjeru znanja iz priloženog izvornog gradiva.');
  lines.push('');
  lines.push('Podaci o testu:');
  lines.push('- Predmet: ' + form.predmet);
  lines.push('- Razred: ' + (form.razred || '(nije navedeno)'));
  if (form.tema) lines.push('- Nastavna tema / jedinica: ' + form.tema);
  lines.push('- Vrijeme rada: ' + form.vrijeme + ' minuta');
  lines.push('- Škola: ' + (form.skola || '(nije navedeno)'));
  lines.push('- Nastavnik: ' + (form.nastavnik || '(nije navedeno)'));
  if (form.napomene) lines.push('- Napomene za izradu testa: ' + form.napomene);
  lines.push('');
  lines.push('Obavezni broj pitanja po tipovima (TAČNO ovoliko pitanja svakog tipa):');
  TIP_ORDER.forEach((tip) => {
    const n = form.counts[tip] || 0;
    if (n > 0) {
      lines.push('- "' + tip + '" (' + TIPOVI[tip].naziv + '): ' + n + ' ' + pitanjaWord(n) + ' — svako pitanje nosi ' + form.points[tip] + ' ' + pointsWord(form.points[tip]) + '.');
    }
  });
  lines.push('');
  lines.push('Naslov testa predloži kratko i jasno (može sadržati predmet i temu), a "upute" neka budu 1–2 rečenice upute učeniku.');
  lines.push('Sva pitanja (ukupno ' + totalQuestionCount(form.counts) + ') moraju biti u nizu "pitanja".');
  lines.push('');
  if (source && source.info) lines.push('Izvor: ' + source.info + '.');
  lines.push('IZVORNO GRADIVO (na osnovu njega sastavi pitanja):');
  lines.push('"""');
  lines.push(source && source.text ? source.text : '');
  lines.push('"""');
  lines.push('');
  lines.push('Vrati isključivo validan JSON objekat po zadatoj strukturi, bez teksta prije ili poslije JSON-a.');
  if (attempt > 1) {
    lines.push('');
    lines.push('VAŽNO: Prethodni odgovor nije bio prihvaćen (' + (lastError || 'neispravan JSON') + '). Sada vrati ISKLJUČIVO kompletan validan JSON objekat sa TAČNO traženim brojem pitanja svakog tipa, bez ikakvog teksta prije ili poslije.');
  }
  return lines.join('\n');
}

/* ==========================================================================
   Parsiranje i normalizacija AI odgovora
   ========================================================================== */

function stripReasoning(text) {
  return String(text || '')
    .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, ' ')
    .trim();
}

function extractBalancedObject(s, start) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

/* AI modeli u JSON stringovima često napišu \frac, \neq, \text... sa jednim
   backslashom; JSON bi \f, \n, \t, \r, \b protumačio kao kontrolne znakove.
   Popravljamo samo poznate LaTeX komande (i nevalidne escape sekvence), dok
   prave JSON escape sekvence (\n za novi red, \uXXXX, \\, \") ostaju netaknute. */
const LATEX_JSON_CMDS = new Set((
  'frac dfrac tfrac binom sqrt overline underline vec hat widehat bar tilde widetilde dot ddot ' +
  'text textbf textit textrm textsf texttt textnormal mathrm mathbf mathit mathbb mathcal mathsf mathtt boldsymbol operatorname ' +
  'left right big Big bigl bigr Bigl Bigr bigg Bigg begin end color input include require usepackage newcommand renewcommand label ref eqref ' +
  'times cdot div pm mp le leq ge geq ne neq approx equiv sim simeq cong propto ll gg ' +
  'to rightarrow leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow longrightarrow longleftarrow implies iff mapsto xrightarrow xleftarrow uparrow downarrow ' +
  'infty partial nabla sum prod int iint iiint oint lim sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg max min det dim ker deg gcd exp sup inf bmod pmod mod ' +
  'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa varkappa lambda mu nu xi omicron pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega ' +
  'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
  'in notin ni subset subseteq supset supseteq cup cap setminus emptyset varnothing forall exists nexists neg land lor wedge vee oplus otimes ' +
  'angle perp parallel triangle measuredangle circ degree prime ldots dots cdots vdots ddots therefore because ell hbar checkmark star bullet ' +
  'lvert rvert vert Vert mid nmid quad qquad enspace thinspace displaystyle textstyle scriptstyle scriptscriptstyle limits nolimits not ' +
  'textsuperscript textsubscript textsc notag nonumber '
).split(/\s+/).filter(Boolean));

function repairJsonLatexEscapes(raw) {
  const s = String(raw == null ? '' : raw);
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch !== '\\') { out += ch; i++; continue; }
    if (i + 1 >= s.length) { out += ch; i++; continue; }
    const nx = s[i + 1];
    if (nx === '\\' || nx === '"' || nx === '/') { out += ch + nx; i += 2; continue; }
    if (/[A-Za-z]/.test(nx)) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
      const word = s.slice(i + 1, j);
      if (nx === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) {
        out += s.slice(i, i + 6);
        i += 6;
        continue;
      }
      if (LATEX_JSON_CMDS.has(word)) {
        out += '\\\\' + word;
        i = j;
        continue;
      }
      if ('bfnrt'.indexOf(nx) !== -1) {
        /* Prava JSON escape sekvenca (npr. \n za novi red); ostatak riječi
           ostaje običan tekst i obradiće se u sljedećim iteracijama. */
        out += ch + nx;
        i += 2;
        continue;
      }
      /* Nevalidan JSON escape (najčešće nepoznata LaTeX komanda): sačuvaj je
         kao literalni backslash + riječ da JSON.parse ne pukne. */
      out += '\\\\' + word;
      i = j;
      continue;
    }
    out += '\\\\' + nx;
    i += 2;
  }
  return out;
}

function escapeLiteralJsonControlChars(raw) {
  const s = String(raw == null ? '' : raw);
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!inStr) {
      if (ch === '"') inStr = true;
      out += ch;
      continue;
    }
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') { out += ch; esc = true; continue; }
    if (ch === '"') { out += ch; inStr = false; continue; }
    if (ch === '\n') { out += '\\n'; continue; }
    if (ch === '\r') { out += '\\r'; continue; }
    if (ch === '\t') { out += '\\t'; continue; }
    if (ch < ' ') { out += ' '; continue; }
    out += ch;
  }
  return out;
}

function tryParseJson(candidate) {
  const repaired = escapeLiteralJsonControlChars(repairJsonLatexEscapes(candidate));
  try { return JSON.parse(repaired); } catch (_) {}
  try { return JSON.parse(repaired.replace(/,\s*([}\]])/g, '$1')); } catch (_) {}
  return null;
}

function extractJson(text) {
  let s = stripReasoning(text).trim();
  s = s.replace(/^```(?:json|JSON)?\s*/, '').replace(/\s*```$/, '').trim();
  const start = s.indexOf('{');
  if (start === -1) throw new Error('AI odgovor ne sadrži JSON.');

  const candidates = [];
  const balanced = extractBalancedObject(s, start);
  if (balanced) candidates.push(balanced);
  const end = s.lastIndexOf('}');
  if (end > start) candidates.push(s.slice(start, end + 1));

  for (const c of candidates) {
    const parsed = tryParseJson(c);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  }
  throw new Error('AI je vratio nevalidan JSON.');
}

function asString(v) {
  const s = typeof v === 'string' ? v.trim() : (v == null ? '' : String(v).trim());
  if (!s) return '';
  return (typeof normalizeMathDelimiters === 'function' ? normalizeMathDelimiters(s) : s).trim();
}

function asStringArray(v) {
  if (Array.isArray(v)) return v.map(asString).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return [v.trim()];
  return [];
}

function asInt(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v);
  const m = String(v == null ? '' : v).replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  return m ? Math.round(parseFloat(m[0])) : 0;
}

/* ===== Normalizacija testa ===== */

function normKey(v) {
  return String(v == null ? '' : v)
    .toLowerCase()
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

const TIP_ALIASES = {
  zaokruzi: ['zaokruzi', 'zaokruzivanje', 'zaokruzitacanodgovor', 'zaokruzi_tacan_odgovor', 'izbor', 'multiplechoice', 'mcq', 'choice', 'abcd', 'odaberi'],
  dopuni: ['dopuni', 'dopunirecenice', 'dopuna', 'dopunjavanje', 'nadopuni', 'fill', 'fillintheblank', 'fillintheblanks', 'blanks', 'praznine', 'ulijevanje'],
  tacno: ['tacno', 'tacnonetacno', 'tacnonetocno', 'netacno', 'truefalse', 'tf', 'tocnonetocno', 'istinito', 'istinitonetocno'],
  spoj: ['spoj', 'spajanje', 'povezi', 'povezivanje', 'povezipojmove', 'matching', 'match', 'pairing', 'parovi'],
  puni: ['puni', 'puniodgovor', 'otvoreno', 'otvorenopitanje', 'kratki', 'kratkiodgovor', 'esej', 'open', 'shortanswer', 'pitanje', 'tekstualni'],
  racunski: ['racunski', 'racunskizadatak', 'racunskizadaci', 'racun', 'racunanje', 'calculation', 'numeric', 'zadatak', 'matematicki', 'problem']
};

function normalizeTip(v) {
  const k = normKey(v);
  if (!k) return '';
  for (const tip of TIP_ORDER) {
    if (k === tip || TIP_ALIASES[tip].indexOf(k) !== -1) return tip;
  }
  if (k.indexOf('zaokruzi') !== -1 || k.indexOf('choice') !== -1 || k.indexOf('mcq') !== -1) return 'zaokruzi';
  if (k.indexOf('dopun') !== -1 || k.indexOf('blank') !== -1 || k.indexOf('fill') !== -1) return 'dopuni';
  if (k.indexOf('tacno') !== -1 || k.indexOf('truefalse') !== -1 || k.indexOf('netocno') !== -1 || k.indexOf('istini') !== -1) return 'tacno';
  if (k.indexOf('spoj') !== -1 || k.indexOf('povezi') !== -1 || k.indexOf('povez') !== -1 || k.indexOf('match') !== -1) return 'spoj';
  if (k.indexOf('racun') !== -1 || k.indexOf('zadatak') !== -1 || k.indexOf('calc') !== -1) return 'racunski';
  if (k.indexOf('puni') !== -1 || k.indexOf('odgovor') !== -1 || k.indexOf('esej') !== -1 || k.indexOf('open') !== -1) return 'puni';
  return '';
}

function parseBoolValue(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const k = normKey(v);
  if (!k) return null;
  if (['tacno', 'tocno', 'true', 't', 'da', 'yes', '1', 'correct', 'istinito', 'netacno'].indexOf(k) !== -1) {
    return k === 'netacno' ? false : true;
  }
  if (['netocno', 'netacno', 'false', 'f', 'ne', 'no', '0', 'incorrect', 'nije'].indexOf(k) !== -1) return false;
  if (k.indexOf('netac') !== -1 || k.indexOf('netoc') !== -1 || k.indexOf('false') !== -1) return false;
  if (k.indexOf('tac') !== -1 || k.indexOf('toc') !== -1 || k.indexOf('true') !== -1) return true;
  return null;
}

function parseChoiceIndex(v, length, options) {
  if (!length) return -1;
  if (typeof v === 'number' && Number.isFinite(v)) {
    const n = Math.round(v);
    if (n >= 0 && n < length) return n;
    if (n >= 1 && n <= length) return n - 1;
    return -1;
  }
  const s = asString(v);
  if (!s) return -1;
  const k = normKey(s);
  if (k.length === 1 && k >= 'a' && k <= 'f') {
    const idx = k.charCodeAt(0) - 97;
    return idx < length ? idx : -1;
  }
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    if (n >= 0 && n < length) return n;
    if (n >= 1 && n <= length) return n - 1;
    return -1;
  }
  const m = k.match(/^([a-f])\)?/);
  if (m && k.length <= 2) {
    const idx = m[1].charCodeAt(0) - 97;
    if (idx < length) return idx;
  }
  if (typeof v === 'string' && Array.isArray(options)) {
    const idx = options.findIndex((o) => o === s || normKey(o) === k);
    if (idx >= 0) return idx;
  }
  return -1;
}

function normOptionList(v) {
  let arr = [];
  if (Array.isArray(v)) arr = v;
  else if (v && typeof v === 'object') arr = Object.keys(v).sort().map((k) => v[k]);
  else if (typeof v === 'string') arr = [v];
  return arr.map(asString).filter(Boolean);
}

function extractTacanIndex(q, options) {
  const raw = q.tacan !== undefined ? q.tacan
    : (q.tacno !== undefined ? q.tacno
      : (q.tocan !== undefined ? q.tocan
        : (q.tacanIndex !== undefined ? q.tacanIndex
          : (q.correct !== undefined ? q.correct
            : (q.answer !== undefined ? q.answer
              : (q.index !== undefined ? q.index : q.tacanOdgovor))))));
  let idx = parseChoiceIndex(raw, options.length, options);
  if (idx < 0 && typeof raw === 'string') {
    const k = normKey(raw);
    idx = options.findIndex((o) => normKey(o) === k);
  }
  return idx >= 0 ? idx : 0;
}

function extractText(q) {
  return asString(q.tekst !== undefined ? q.tekst
    : (q.pitanje !== undefined ? q.pitanje
      : (q.question !== undefined ? q.question
        : (q.text !== undefined ? q.text
          : (q.tekstPitanja !== undefined ? q.tekstPitanja : q.content)))));
}

function extractExplanation(q) {
  return asString(q.objasnjenje !== undefined ? q.objasnjenje
    : (q.obrazlozenje !== undefined ? q.obrazlozenje
      : (q.explanation !== undefined ? q.explanation : q.tumacenje)));
}

function normalizeTest(raw, form) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('AI nije vratio ispravan JSON objekat.');
  }
  const srcList = Array.isArray(raw.pitanja) ? raw.pitanja
    : (Array.isArray(raw.questions) ? raw.questions
      : (Array.isArray(raw.zadaci) ? raw.zadaci : []));
  if (!srcList.length) throw new Error('AI nije vratio nijedno pitanje.');

  const pitanja = [];
  srcList.forEach((q) => {
    if (!q || typeof q !== 'object') return;
    const tip = normalizeTip(q.tip !== undefined ? q.tip : (q.type !== undefined ? q.type : q.vrsta));
    if (!tip) return;
    let tekst = extractText(q);
    const objasnjenje = extractExplanation(q);
    const bodovi = Math.max(1, Math.round(Number(form.points[tip]) || TIPOVI[tip].defaultPoints));
    let item = null;

    if (tip === 'zaokruzi') {
      let opcije = normOptionList(q.opcije !== undefined ? q.opcije : (q.options !== undefined ? q.options : (q.ponudjeni !== undefined ? q.ponudjeni : q.odgovori)));
      opcije = opcije.map((o) => o.replace(/^\s*[a-dA-D][\)\.\:]\s+/, ''));
      if (opcije.length > 4) opcije = opcije.slice(0, 4);
      if (!tekst || opcije.length < 2) return;
      const tacan = extractTacanIndex(q, opcije);
      item = { tip: 'zaokruzi', tekst, opcije, tacan, objasnjenje, bodovi };
    } else if (tip === 'dopuni') {
      let odgovori = asStringArray(q.odgovori !== undefined ? q.odgovori : (q.odgovor !== undefined ? q.odgovor : (q.answers !== undefined ? q.answers : q.answer)));
      if (!tekst) return;
      const blanks = (tekst.match(/_{2,}/g) || []).length;
      if (blanks > 1 && odgovori.length === 1 && /[;,]/.test(odgovori[0])) {
        odgovori = odgovori[0].split(/[;,]\s*/).map((s) => s.trim()).filter(Boolean);
      }
      if (!odgovori.length && blanks) {
        /* Praznine bez odgovora — pokušaj izvući ih iz q.rjesenje. */
        const alt = asStringArray(q.rjesenje !== undefined ? q.rjesenje : q.tacanOdgovor);
        odgovori = alt;
      }
      if (blanks === 0 && odgovori.length) {
        tekst = tekst.replace(/\s*$/, '') + ' ' + odgovori.map(() => '______').join(' ');
      }
      if (!odgovori.length) odgovori = ['—'];
      item = { tip: 'dopuni', tekst, odgovori, objasnjenje, bodovi };
    } else if (tip === 'tacno') {
      if (!tekst) return;
      const rawBool = q.tacan !== undefined ? q.tacan
        : (q.tacno !== undefined ? q.tacno
          : (q.tocno !== undefined ? q.tocno
            : (q.correct !== undefined ? q.correct
              : (q.odgovor !== undefined ? q.odgovor : q.answer))));
      const b = parseBoolValue(rawBool);
      item = { tip: 'tacno', tekst, tacan: b === null ? true : b, objasnjenje, bodovi };
    } else if (tip === 'puni') {
      if (!tekst) return;
      const odgovor = asString(q.odgovor !== undefined ? q.odgovor : (q.answer !== undefined ? q.answer : (q.rjesenje !== undefined ? q.rjesenje : q.tacanOdgovor)));
      if (!odgovor) return;
      item = { tip: 'puni', tekst, odgovor, objasnjenje, bodovi };
    } else if (tip === 'racunski') {
      if (!tekst) return;
      const odgovor = asString(q.odgovor !== undefined ? q.odgovor : (q.answer !== undefined ? q.answer : (q.rjesenje !== undefined ? q.rjesenje : q.tacanOdgovor)));
      const postupak = asString(q.postupak !== undefined ? q.postupak : (q.postupakRjesenja !== undefined ? q.postupakRjesenja : (q.steps !== undefined ? q.steps : q.rad)));
      if (!odgovor && !postupak) return;
      item = { tip: 'racunski', tekst, odgovor: odgovor || '—', postupak, objasnjenje, bodovi };
    } else if (tip === 'spoj') {
      const lijevo = asStringArray(q.lijevo !== undefined ? q.lijevo : (q.left !== undefined ? q.left : (q.levo !== undefined ? q.levo : q.pojmovi)));
      const desno = asStringArray(q.desno !== undefined ? q.desno : (q.right !== undefined ? q.right : (q.opisi !== undefined ? q.opisi : q.odgovori)));
      const n = Math.min(lijevo.length, desno.length);
      if (n < 2) return;
      const l = lijevo.slice(0, n);
      const r = desno.slice(0, n);
      const rawSol = Array.isArray(q.rjesenje) ? q.rjesenje : (Array.isArray(q.resenje) ? q.resenje : (Array.isArray(q.solution) ? q.solution : (Array.isArray(q.solutions) ? q.solutions : [])));
      const rjesenje = [];
      const used = new Set();
      for (let i = 0; i < n; i++) {
        let idx = parseChoiceIndex(rawSol[i], n, r);
        if (idx >= 0 && used.has(idx)) idx = -1;
        if (idx < 0) {
          idx = i;
          let guard = 0;
          while (used.has(idx) && guard < n) { idx = (idx + 1) % n; guard++; }
        }
        used.add(idx);
        rjesenje.push(idx);
      }
      item = { tip: 'spoj', tekst: tekst || 'Poveži pojmove s odgovarajućim opisima.', lijevo: l, desno: r, rjesenje, objasnjenje, bodovi };
    }

    if (item) pitanja.push(item);
  });

  if (!pitanja.length) throw new Error('AI nije vratio nijedno ispravno pitanje.');

  const naslov = asString(raw.naslov !== undefined ? raw.naslov : (raw.title !== undefined ? raw.title : raw.naziv)) ||
    ('Test iz predmeta ' + (form.predmet || '') + (form.tema ? ' — ' + form.tema : '')) || 'Test';
  const upute = asString(raw.upute !== undefined ? raw.upute : (raw.uputstvo !== undefined ? raw.uputstvo : (raw.instructions !== undefined ? raw.instructions : raw.uputa))) ||
    'Pažljivo pročitaj svako pitanje i odgovori prema uputstvu. Piši čitko.';

  const totalBodovi = pitanja.reduce((s, q) => s + (Number(q.bodovi) || 0), 0);
  return { naslov, upute, pitanja, totalBodovi };
}

/* ==========================================================================
   Provjera broja pitanja po tipovima i ponovni pokušaj
   ========================================================================== */

function countByType(test, tip) {
  return (test && Array.isArray(test.pitanja) ? test.pitanja : []).filter((q) => q && q.tip === tip).length;
}

function testCountIssues(test, wanted) {
  const issues = [];
  TIP_ORDER.forEach((tip) => {
    const want = wanted[tip] || 0;
    const got = countByType(test, tip);
    if (want > got) {
      const diff = want - got;
      issues.push('tip "' + tip + '": potrebno ' + want + ', dobijeno ' + got + ' (nedostaje ' + diff + ')');
    }
  });
  return issues;
}

function testMatchScore(test, wanted) {
  let matched = 0;
  let deficit = 0;
  TIP_ORDER.forEach((tip) => {
    const want = wanted[tip] || 0;
    const got = countByType(test, tip);
    matched += Math.min(want, got);
    deficit += Math.max(0, want - got);
  });
  return matched - deficit * 0.25;
}

/* Zadržava tačno traženi broj pitanja svakog tipa (višak odbacuje, tipove
   koji nisu traženi izostavlja) i slaže ih u kanonski redoslijed. */
function fitTestToCounts(test, wanted) {
  const pitanja = [];
  TIP_ORDER.forEach((tip) => {
    const want = wanted[tip] || 0;
    if (want <= 0) return;
    const list = (test.pitanja || []).filter((q) => q.tip === tip).slice(0, want);
    list.forEach((q) => pitanja.push(q));
  });
  const totalBodovi = pitanja.reduce((s, q) => s + (Number(q.bodovi) || 0), 0);
  return Object.assign({}, test, { pitanja, totalBodovi });
}

function finalizeBestTest(best, wanted) {
  const fitted = fitTestToCounts(best.test, wanted);
  const missing = [];
  TIP_ORDER.forEach((tip) => {
    const want = wanted[tip] || 0;
    const got = countByType(fitted, tip);
    if (want > got) missing.push((want - got) + ' × ' + TIPOVI[tip].kratko);
  });
  const warning = missing.length
    ? 'AI nije vratio sva tražena pitanja (nedostaje: ' + missing.join(', ') + '). Test sadrži ' + fitted.pitanja.length + ' ' + pitanjaWord(fitted.pitanja.length) + ' umjesto ' + TIP_ORDER.reduce((s, t) => s + (wanted[t] || 0), 0) + '.'
    : '';
  return { test: fitted, warning };
}

function maxTokensForModel(providerId, model) {
  /* Ograničenja izlaznih tokena za pojedine besplatne modele. */
  const m = String(model || '').toLowerCase();
  if (m === 'allam-2-7b') return 4096;
  if (m === 'liquid/lfm-3-1.7b:free') return 8000;
  if (m === 'ministral-8b-latest') return 8000;
  return 16000;
}

async function requestTest(form, source, providerId, key, model) {
  const wanted = form.counts;
  const maxTokens = maxTokensForModel(providerId, model);
  let lastErr = null;
  let best = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1) setLoadingPct(42, 'Odgovor nije bio potpun — ponavljam upit...');
    else setLoadingPct(18, 'Šaljem upit modelu ' + model + '...');

    const slowHint = setTimeout(() => {
      try {
        if ($('loadingOverlay').classList.contains('active')) {
          setLoadingPct(35, 'Model još generiše test... besplatni modeli mogu potrajati do 2–3 minute.');
        }
      } catch (_) {}
    }, 25000);
    const verySlowHint = setTimeout(() => {
      try {
        if ($('loadingOverlay').classList.contains('active')) {
          setLoadingPct(40, 'Još čekamo odgovor modela... Ako ne odgovori na vrijeme, javit ćemo grešku pa možeš probati drugi model ili smanjiti broj pitanja.');
        }
      } catch (_) {}
    }, 75000);

    let data;
    try {
      data = await callAI({
        provider: providerId,
        apiKey: key || undefined,
        model,
        system: buildSystemPrompt(),
        prompt: buildUserPrompt(form, source, attempt, lastErr ? lastErr.message : ''),
        maxTokens,
        temperature: 0.35,
        json: true
      });
    } catch (err) {
      if (best) return finalizeBestTest(best, wanted);
      throw err;
    } finally {
      clearTimeout(slowHint);
      clearTimeout(verySlowHint);
    }

    try {
      if (typeof data.content !== 'string' || !data.content.trim()) {
        throw new Error('AI nije vratio tekstualni odgovor.');
      }
      const raw = extractJson(data.content);
      const test = normalizeTest(raw, form);
      const issues = testCountIssues(test, wanted);
      const candidate = { test, issues, score: testMatchScore(test, wanted) };
      if (!best || candidate.score > best.score) best = candidate;
      if (!issues.length) {
        const fin = finalizeBestTest(best, wanted);
        return fin;
      }
      if (data.finishReason === 'length') {
        throw new Error('AI je skratio odgovor zbog ograničenja dužine. Pokušaj ponovo ili izaberi drugi model (npr. gemini-4-hydrogen).');
      }
      if (maxTokens <= 8000) return finalizeBestTest(best, wanted);
      if (attempt >= 2) return finalizeBestTest(best, wanted);
      throw new Error('Nisu ispunjeni svi zahtjevi: ' + issues.join('; '));
    } catch (err) {
      lastErr = err;
      if (attempt >= 2) {
        if (best) return finalizeBestTest(best, wanted);
        if (data && data.finishReason === 'length') {
          throw new Error('AI je skratio odgovor zbog ograničenja dužine. Pokušaj ponovo ili izaberi drugi model (npr. gemini-4-hydrogen).');
        }
        throw err;
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  if (best) return finalizeBestTest(best, wanted);
  throw lastErr || new Error('Generisanje testa nije uspjelo.');
}

/* ==========================================================================
   HTML pregled testa i rješenja
   ========================================================================== */

function previewItemHtml(q) {
  switch (q.tip) {
    case 'zaokruzi': {
      let s = '<div class="tp-qtext">' + previewRichHtml(q.tekst) + '</div><div class="tp-opts">';
      (q.opcije || []).forEach((o, i) => {
        s += '<div class="tp-opt"><b>' + String.fromCharCode(97 + i) + ')</b> <span>' + previewRichHtml(o) + '</span></div>';
      });
      return s + '</div>';
    }
    case 'dopuni':
      return '<div class="tp-qtext">' + previewWithBlanksHtml(q.tekst) + '</div>';
    case 'tacno':
      return '<div class="tp-qtext">' + previewRichHtml(q.tekst) + '</div>' +
        '<div class="tp-tf"><span>Tačno ☐</span><span>Netočno ☐</span></div>';
    case 'spoj': {
      let s = q.tekst ? '<div class="tp-qtext">' + previewRichHtml(q.tekst) + '</div>' : '';
      s += '<div class="tp-match">';
      (q.lijevo || []).forEach((l, i) => {
        s += '<div class="tp-match-left"><b>' + (i + 1) + '.</b><span class="tp-line-short"></span><span>' + previewRichHtml(l) + '</span></div>';
      });
      (q.desno || []).forEach((d, i) => {
        s += '<div class="tp-match-right"><b>' + String.fromCharCode(97 + i) + ')</b><span>' + previewRichHtml(d) + '</span></div>';
      });
      return s + '</div>';
    }
    case 'puni':
      return '<div class="tp-qtext">' + previewRichHtml(q.tekst) + '</div><div class="tp-lines"><span></span><span></span></div>';
    case 'racunski':
      return '<div class="tp-qtext">' + previewRichHtml(q.tekst) + '</div>' +
        '<div class="tp-lines"><span></span><span></span><span></span></div>' +
        '<div class="tp-answerline"><b>Odgovor:</b> <span class="tp-ans-blank"></span></div>';
    default:
      return '<div class="tp-qtext">' + previewRichHtml(q.tekst || '') + '</div>';
  }
}

function previewSolutionItem(q) {
  const e = escapeHtml;
  const pts = '<span class="tp-pts">(' + e(String(q.bodovi)) + ' ' + pointsWord(q.bodovi) + ')</span>';
  let core = '';
  let extra = '';
  switch (q.tip) {
    case 'zaokruzi': {
      const opt = q.opcije && q.opcije[q.tacan] != null ? q.opcije[q.tacan] : '';
      core = '<b>' + String.fromCharCode(97 + q.tacan) + ') ' + previewRichHtml(opt) + '</b>';
      break;
    }
    case 'dopuni':
      core = '<b>' + (q.odgovori || []).map((a) => previewRichHtml(a)).join('; ') + '</b>';
      break;
    case 'tacno':
      core = '<b>' + (q.tacan ? 'Tačno' : 'Netočno') + '</b>';
      break;
    case 'spoj':
      core = '<b>' + (q.lijevo || []).map((_, i) => (i + 1) + ' – ' + String.fromCharCode(97 + (q.rjesenje && q.rjesenje[i] != null ? Number(q.rjesenje[i]) : 0))).join(', ') + '</b>';
      break;
    case 'puni':
      core = '<b>Odgovor:</b> ' + previewRichHtml(q.odgovor || '');
      break;
    case 'racunski':
      core = '<b>Odgovor:</b> ' + previewRichHtml(q.odgovor || '');
      if (q.postupak) extra += '<div class="tp-sol-extra"><b>Postupak:</b> ' + previewRichHtml(q.postupak) + '</div>';
      break;
    default:
      core = previewRichHtml(q.odgovor || '');
  }
  if (q.objasnjenje) extra += '<div class="tp-sol-extra">' + previewRichHtml(q.objasnjenje) + '</div>';
  return '<li class="tp-sol-item"><div class="tp-sol-main">' + core + pts + '</div>' + extra + '</li>';
}

function previewPointsTableHtml(blocks, test) {
  const e = escapeHtml;
  let rows = '';
  blocks.forEach((b) => {
    const per = new Set(b.items.map((q) => Number(q.bodovi) || 0));
    const perText = per.size === 1 ? String(b.items[0].bodovi) : 'različito';
    rows += '<tr><td>' + e(b.def.naziv) + '</td><td>' + b.items.length + '</td><td>' + perText + '</td><td>' + b.pointsTotal + '</td></tr>';
  });
  return '<table class="tp-points-table"><thead><tr><th>Zadatak</th><th>Broj pitanja</th><th>Bodova po pitanju</th><th>Ukupno</th></tr></thead>' +
    '<tbody>' + rows + '</tbody><tfoot><tr><td><b>UKUPNO</b></td><td>' + (test.pitanja || []).length + '</td><td></td><td><b>' + test.totalBodovi + '</b></td></tr></tfoot></table>';
}

function renderPreview(test, form) {
  const e = escapeHtml;
  const blocks = groupTestBlocks(test);
  let html = '';

  html += '<div class="tp-head">';
  if (form.skola) html += '<div class="tp-school">' + e(form.skola) + '</div>';
  html += '<h2 class="tp-title">' + previewRichHtml(test.naslov || '') + '</h2>';
  const meta = [];
  if (form.predmet) meta.push(e(form.predmet));
  if (form.razred) meta.push('Razred: ' + e(form.razred));
  meta.push('Vrijeme rada: ' + e(String(form.vrijeme)) + ' min');
  meta.push('Ukupno bodova: ' + test.totalBodovi);
  html += '<div class="tp-meta">' + meta.join('<span class="tp-dot">•</span>') + '</div>';
  html += '<div class="tp-info">' +
    '<span><b>Ime i prezime:</b><i></i></span>' +
    '<span><b>Razred:</b><i></i></span>' +
    '<span><b>Datum:</b><i></i></span>' +
    '<span><b>Bodovi:</b><i></i> / ' + test.totalBodovi + '</span>' +
    '</div>';
  const upute = [test.upute, form.napomene].filter(Boolean).join(' ');
  if (upute) html += '<div class="tp-uputa"><b>Uputa:</b> ' + previewRichHtml(upute) + '</div>';
  html += '</div>';

  blocks.forEach((b, bi) => {
    html += '<div class="tp-section">';
    html += '<div class="tp-section-head">' +
      '<span class="tp-section-title">' + rimski(bi + 1) + '. ' + e(b.def.naziv) + '</span>' +
      '<span class="tp-section-pts">(' + b.pointsTotal + ' ' + pointsWord(b.pointsTotal) + ')</span>' +
      '</div>';
    html += '<div class="tp-section-instr">' + e(b.def.uputa) + '</div>';
    html += '<ol class="tp-items" start="' + b.items[0].broj + '">';
    b.items.forEach((q) => {
      html += '<li class="tp-item">' + previewItemHtml(q) + '</li>';
    });
    html += '</ol></div>';
  });

  if (form.includeSolutions) {
    html += '<div class="tp-solutions">';
    html += '<h3 class="tp-sol-heading">Rješenja i bodovanje</h3>';
    html += '<div class="tp-sol-sub">' + previewRichHtml(test.naslov || '') + '</div>';
    html += '<ol class="tp-sol-items">';
    blocks.forEach((b) => {
      b.items.forEach((q) => { html += previewSolutionItem(q); });
    });
    html += '</ol>';
    html += '<h4 class="tp-sol-subheading">Bodovanje</h4>';
    html += previewPointsTableHtml(blocks, test);
    html += '</div>';
  }

  html += '<div class="prep-foot"><span>Generisano pomoću testmoj-app.vercel.app</span><span>' + e(generatedMeta.filename || 'test') + '</span></div>';
  $('testPreview').innerHTML = html;
}

/* ==========================================================================
   PDF kompajliranje (ytotech + TeXLive fallback) i analiza strana
   ========================================================================== */

function timeoutSignal(ms) {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

async function isPDF(blob) {
  if (!blob || blob.size < 5) return false;
  const signature = await blob.slice(0, 5).text();
  return signature === '%PDF-';
}

function extractCompileError(text) {
  try {
    const data = JSON.parse(text);
    const detail = data.error || data.message || data.logs || data.description || text;
    return String(typeof detail === 'object' ? JSON.stringify(detail) : detail).slice(0, 700);
  } catch (_) {
    return String(text || '').replace(/\s+/g, ' ').slice(0, 700) || 'kompajler nije vratio detalje';
  }
}

async function tryYtotech(latex, compiler) {
  const resp = await fetch('https://latex.ytotech.com/builds/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      compiler,
      resources: [{ main: true, content: latex }]
    }),
    signal: timeoutSignal(90000)
  });
  const contentType = resp.headers.get('content-type') || '';
  const blob = await resp.blob();
  if (resp.ok && contentType.toLowerCase().includes('pdf') && await isPDF(blob)) return blob;
  const text = await blob.text();
  throw new Error(compiler + ': ' + (text ? extractCompileError(text) : 'HTTP ' + resp.status));
}

async function tryTexlive(latex) {
  const fd = new FormData();
  fd.append('filecontents[]', latex);
  fd.append('filename[]', 'document.tex');
  fd.append('engine', 'pdflatex');
  fd.append('return', 'pdf');
  const resp = await fetch('https://texlive.net/cgi-bin/latexcgi', {
    method: 'POST',
    body: fd,
    signal: timeoutSignal(90000)
  });
  const blob = await resp.blob();
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  if (resp.ok && ct.includes('pdf') && await isPDF(blob)) return blob;
  const text = await blob.text();
  throw new Error('TeXLive: ' + (text ? extractCompileError(text) : 'HTTP ' + resp.status));
}

async function compileLatex(latex) {
  const errors = [];

  for (const compiler of ['pdflatex', 'xelatex', 'lualatex']) {
    const attempts = compiler === 'pdflatex' ? 2 : 1;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await tryYtotech(latex, compiler);
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        errors.push(msg);
        if (attempt < attempts && !/HTTP (400|422)/.test(msg)) {
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
        break;
      }
    }
  }

  try {
    return await tryTexlive(latex);
  } catch (err) {
    errors.push(err && err.message ? err.message : String(err));
  }

  const e = new Error(errors.join(' | ').slice(0, 1500) || 'Kompajliranje nije uspjelo.');
  e.compileErrors = errors;
  throw e;
}

function normalizeForSearch(s) {
  return String(s || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

/* Broji strane testa i pronalazi početak strana sa rješenjima po naslovu
   „RJEŠENJA I BODOVANJE“ u tekstu PDF-a. */
async function inspectPdf(blob) {
  if (typeof pdfjsLib === 'undefined') return null;
  const buf = await blob.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
  try {
    const pages = pdf.numPages;
    let testPages = pages;
    let solutionsStartPage = 0;
    for (let i = 1; i <= pages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      const text = (tc.items || []).map((it) => (it && it.str) || '').join(' ');
      if (normalizeForSearch(text).includes('RJESENJA I BODOVANJE')) {
        solutionsStartPage = i;
        testPages = i - 1;
        break;
      }
    }
    return { pages, testPages, solutionsStartPage };
  } finally {
    try { await pdf.destroy(); } catch (_) {}
  }
}

/* ==========================================================================
   Prikaz rezultata i generisanje
   ========================================================================== */

function setTexDownload(latex, filename) {
  if (texObjectUrl) { URL.revokeObjectURL(texObjectUrl); texObjectUrl = null; }
  const texBlob = new Blob([latex], { type: 'text/plain;charset=utf-8' });
  texObjectUrl = URL.createObjectURL(texBlob);
  const dlTex = $('downloadTex');
  dlTex.href = texObjectUrl;
  dlTex.download = filename + '.tex';
  dlTex.style.display = 'inline-flex';
  const ov = $('overleafBtn');
  if (ov) ov.style.display = 'inline-flex';
}

function showResultNote(notes, warn) {
  const el = $('resultNote');
  if (!el) return;
  if (!notes || !notes.length) {
    el.style.display = 'none';
    el.innerHTML = '';
    return;
  }
  el.className = 'result-note ' + (warn ? 'warn' : 'info');
  el.innerHTML = notes.map((n) => '<div>' + escapeHtml(n) + '</div>').join('');
  el.style.display = 'block';
}

function buildResultSummary(test, info) {
  const parts = [];
  if (test) {
    parts.push((test.pitanja || []).length + ' ' + pitanjaWord((test.pitanja || []).length));
    parts.push(test.totalBodovi + ' ' + pointsWord(test.totalBodovi));
  }
  if (info && info.testPages) parts.push(info.testPages + ' ' + stranaWord(info.testPages) + ' testa');
  if (info && info.solutionsStartPage) {
    const solPages = Math.max(0, info.pages - info.solutionsStartPage + 1);
    parts.push(solPages + ' ' + stranaWord(solPages) + ' rješenja');
  }
  return parts.join(' · ');
}

function hideResults() {
  const sec = $('testSection');
  if (sec) sec.classList.remove('visible');
  $('fallbackBox').style.display = 'none';
  $('pdfWrap').style.display = 'none';
  $('testPreview').innerHTML = '';
  $('resultSummary').textContent = '';
  $('resultNote').style.display = 'none';
  $('resultNote').innerHTML = '';
  ['downloadPdfBtn', 'openPdfBtn', 'downloadTex', 'overleafBtn'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.style.display = 'none';
    if (el.tagName === 'A') el.href = '#';
  });
  $('pdfFrame').src = 'about:blank';
  if (pdfObjectUrl) { URL.revokeObjectURL(pdfObjectUrl); pdfObjectUrl = null; }
  if (texObjectUrl) { URL.revokeObjectURL(texObjectUrl); texObjectUrl = null; }
  generatedLatex = '';
  generatedTest = null;
  generatedForm = null;
}

function showPDF(blob, filename, form, info, notes, warn) {
  if (pdfObjectUrl) URL.revokeObjectURL(pdfObjectUrl);
  pdfObjectUrl = URL.createObjectURL(blob);

  $('pdfFrame').src = pdfObjectUrl;
  $('pdfFilename').textContent = filename + '.pdf';

  const dlPdf = $('downloadPdfBtn');
  dlPdf.href = pdfObjectUrl;
  dlPdf.download = filename + '.pdf';
  dlPdf.style.display = 'inline-flex';

  const openBtn = $('openPdfBtn');
  openBtn.href = pdfObjectUrl;
  openBtn.style.display = 'inline-flex';

  $('fallbackBox').style.display = 'none';
  $('pdfWrap').style.display = 'block';
  $('testSection').classList.add('visible');
  $('resultSummary').textContent = buildResultSummary(generatedTest, info);
  showResultNote(notes, warn);

  setLoadingPct(100, 'Gotovo!');
  setTimeout(() => {
    hideLoading();
    setLoading(false);
    let msg = '✓ Test je generisan!';
    if (generatedTest) {
      msg += ' ' + (form.predmet || '') + ' · ' + generatedTest.pitanja.length + ' ' + pitanjaWord(generatedTest.pitanja.length) + ' · ' + generatedTest.totalBodovi + ' ' + pointsWord(generatedTest.totalBodovi) + '.';
    }
    msg += ' PDF je spreman za preuzimanje.';
    if (warn) msg += ' Provjeri napomenu iznad PDF-a.';
    showStatus(warn ? 'info' : 'success', msg);
    try { $('testSection').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
  }, 500);
}

function showFallbackUI(filename, form, errors) {
  $('pdfWrap').style.display = 'none';
  $('downloadPdfBtn').style.display = 'none';
  $('openPdfBtn').style.display = 'none';
  $('compileErrorText').textContent = errors && errors.length
    ? errors.join(' | ').slice(0, 1500)
    : 'Online kompajler nije vratio PDF. Pokušaj ponovo za nekoliko trenutaka.';
  $('fallbackBox').style.display = 'block';
  $('testSection').classList.add('visible');
  $('resultSummary').textContent = buildResultSummary(generatedTest, null);
  try { $('testSection').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
}

async function generateTest() {
  if ($('generateBtn').disabled) return;

  const form = readForm();
  const providerId = currentProvider;
  const key = val('apiKey');
  const model = val('model') || PROVIDERS[providerId].models[0];

  if (!form.predmet) {
    showStatus('error', 'Unesi naziv predmeta.');
    $('predmet').focus();
    return;
  }
  const totalQ = totalQuestionCount(form.counts);
  if (totalQ === 0) {
    showStatus('error', 'Izaberi najmanje jedan tip pitanja i broj pitanja veći od 0.');
    const sec = document.querySelector('.types-section');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else $('tipoviList').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (totalQ > MAX_TOTAL_QUESTIONS) {
    showStatus('error', 'Ukupan broj pitanja može biti najviše ' + MAX_TOTAL_QUESTIONS + '. Smanji broj pitanja po tipovima.');
    const sec = document.querySelector('.types-section');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const rawSource = val('izvorText');
  if (!rawSource) {
    showStatus('error', 'Dodaj izvorno gradivo: učitaj PDF ili zalijepi tekst iz udžbenika/bilješki u polje „Izvor gradiva“.');
    const sec = document.querySelector('.source-section');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else $('izvorText').focus();
    return;
  }
  if (!key && !serverConfigured[providerId]) {
    showStatus('error', 'Nema API ključa za ' + PROVIDERS[providerId].name + '. Zalijepi besplatan ključ u sekciji „AI provajder i API ključ“ iznad.');
    $('apiKey').focus();
    const apiSec = document.querySelector('.api-section');
    if (apiSec) apiSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  setLoading(true);
  showStatus('info', 'Generisanje testa je u toku...');
  showLoading();
  hideResults();

  try {
    setLoadingPct(10, 'Priprema izvornog gradiva...');
    await new Promise((r) => setTimeout(r, 30));
    const source = prepareSource(rawSource);

    const aiResult = await requestTest(form, source, providerId, key, model);
    const test = aiResult.test;
    const notes = [];
    let warn = false;
    if (aiResult.warning) { notes.push(aiResult.warning); warn = true; }

    setLoadingPct(56, 'Sastavljam LaTeX dokument...');
    await new Promise((r) => setTimeout(r, 30));

    generatedTest = test;
    generatedForm = form;
    const filename = makeTestFilename(form.predmet, form.razred);
    generatedMeta = { filename, predmet: form.predmet, razred: form.razred, tema: form.tema };

    renderPreview(test, form);
    $('testSection').classList.add('visible');
    $('fallbackBox').style.display = 'none';
    $('pdfWrap').style.display = 'none';
    $('downloadPdfBtn').style.display = 'none';
    $('openPdfBtn').style.display = 'none';
    $('resultNote').style.display = 'none';
    $('resultNote').innerHTML = '';
    $('resultSummary').textContent = buildResultSummary(test, null);

    const blocks = groupTestBlocks(test);
    const wantedPages = form.pageMode === 2 ? 2 : 1;
    const splitAt = form.pageMode === 2 ? computeTestSplit(blocks) : null;

    let result = null;
    let bestOverflow = null;
    let lastLatex = '';
    let lastErrors = [];

    for (let level = 0; level < TEST_LEVELS.length; level++) {
      const latex = buildTestLatex(test, form, { level, splitAtItem: splitAt, includeSolutions: form.includeSolutions });
      lastLatex = latex;
      setLoadingPct(62 + level * 7, level === 0
        ? 'Kompajliranje PDF-a (nivo rasporeda 1/' + TEST_LEVELS.length + ')...'
        : 'Prilagođavam raspored da stane u ' + wantedPages + ' ' + stranaWord(wantedPages) + ' (nivo ' + (level + 1) + '/' + TEST_LEVELS.length + ')...');
      let blob;
      try {
        blob = await compileLatex(latex);
      } catch (err) {
        console.error(err);
        lastErrors = (err && err.compileErrors) ? err.compileErrors : [(err && err.message) ? err.message : String(err)];
        break;
      }
      let info = null;
      try { info = await inspectPdf(blob); } catch (err) { console.error(err); info = null; }
      const cand = { blob, info, latex, level };
      const testPages = info ? info.testPages : Infinity;
      if (testPages <= wantedPages) {
        result = cand;
        break;
      }
      if (!bestOverflow || testPages < (bestOverflow.info ? bestOverflow.info.testPages : Infinity)) bestOverflow = cand;
      if (level === TEST_LEVELS.length - 1) result = bestOverflow;
    }
    if (!result) result = bestOverflow;

    if (!result) {
      generatedLatex = lastLatex || buildTestLatex(test, form, { level: 0, splitAtItem: splitAt, includeSolutions: form.includeSolutions });
      setTexDownload(generatedLatex, filename);
      showResultNote(notes, warn);
      hideLoading();
      setLoading(false);
      showFallbackUI(filename, form, lastErrors.length ? lastErrors : ['Online kompajler nije vratio PDF.']);
      showStatus('error', 'PDF kompajliranje nije uspjelo, ali .tex, Overleaf i HTML pregled su spremni ispod.');
      return;
    }

    generatedLatex = result.latex;
    setTexDownload(result.latex, filename);

    const info = result.info;
    if (info && info.testPages > wantedPages) {
      warn = true;
      notes.push('Test zauzima ' + info.testPages + ' ' + stranaWord(info.testPages) + ' umjesto ' + wantedPages + ' (' +
        (wantedPages === 1 ? 'prednja strana' : 'prednje i zadnje strane') + '), čak i uz najveće zbijanje rasporeda. Smanji broj ili obim pitanja za savršeno uklapanje.');
    } else if (result.level > 0) {
      notes.push('Raspored je automatski prilagođen (nivo ' + (result.level + 1) + ' od ' + TEST_LEVELS.length + ') da bi test stao u ' + wantedPages + ' ' + stranaWord(wantedPages) + '.');
    }

    showPDF(result.blob, filename, form, info, notes, warn);
  } catch (err) {
    console.error(err);
    hideLoading();
    setLoading(false);
    showStatus('error', 'Greška: ' + (err && err.message ? err.message : String(err)));
    setTimeout(() => {
      try { $('statusBar').scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
    }, 50);
  }
}

function openOverleaf() {
  if (!generatedLatex) return;
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = 'https://www.overleaf.com/docs';
  form.target = '_blank';
  const snip = document.createElement('input');
  snip.type = 'hidden';
  snip.name = 'snip';
  snip.value = generatedLatex;
  form.appendChild(snip);
  const name = document.createElement('input');
  name.type = 'hidden';
  name.name = 'snip_name';
  name.value = (generatedMeta.filename || 'test') + '.tex';
  form.appendChild(name);
  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);
}

/* ==========================================================================
   Inicijalizacija
   ========================================================================== */

function bindEvents() {
  $('apiKey').addEventListener('input', () => {
    const key = val('apiKey');
    if (getRemember()) {
      if (key) safeSet(KEY_PREFIX + currentProvider, key);
      else safeRemove(KEY_PREFIX + currentProvider);
    }
    setTestResult('', '');
    updateKeyState();
  });

  $('rememberKey').addEventListener('change', () => {
    if (getRemember()) {
      safeSet(LS_REMEMBER, '1');
      const key = val('apiKey');
      if (key) safeSet(KEY_PREFIX + currentProvider, key);
    } else {
      safeSet(LS_REMEMBER, '0');
      PROVIDER_ORDER.forEach((id) => safeRemove(KEY_PREFIX + id));
    }
    updateKeyState();
  });

  $('clearKeyBtn').addEventListener('click', () => {
    safeRemove(KEY_PREFIX + currentProvider);
    $('apiKey').value = '';
    updateKeyState();
    setTestResult('Ključ je obrisan iz ovog preglednika.', 'ok');
  });

  $('keyToggle').addEventListener('click', () => {
    const input = $('apiKey');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('keyToggle').textContent = show ? 'Sakrij' : 'Prikaži';
  });

  const modelInput = $('model');
  modelInput.addEventListener('click', () => {
    const wasOpen = !$('modelList').hidden;
    openModelList(true);
    if (!wasOpen) {
      try { modelInput.select(); } catch (_) {}
    }
  });
  modelInput.addEventListener('input', () => {
    const m = val('model');
    if (m) safeSet(MODEL_PREFIX + currentProvider, m);
    else safeRemove(MODEL_PREFIX + currentProvider);
    setTestResult('', '');
    openModelList(false);
  });
  modelInput.addEventListener('keydown', (e) => {
    const isOpen = !$('modelList').hidden;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        openModelList(true);
        if (modelActiveIdx < 0) setModelActive(0);
      } else {
        setModelActive(modelActiveIdx + 1);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openModelList(true);
        if (modelActiveIdx < 0) setModelActive(modelOptionNodes().length - 1);
      } else {
        setModelActive(modelActiveIdx < 0 ? modelOptionNodes().length - 1 : modelActiveIdx - 1);
      }
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      setModelActive(0);
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      setModelActive(modelOptionNodes().length - 1);
    } else if (e.key === 'Enter' && isOpen) {
      const opts = modelOptionNodes();
      if (modelActiveIdx >= 0 && opts[modelActiveIdx]) {
        e.preventDefault();
        chooseModel(opts[modelActiveIdx].dataset.value);
      } else {
        closeModelList();
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      closeModelList();
    } else if (e.key === 'Tab') {
      closeModelList();
    }
  });
  $('modelToggle').addEventListener('click', () => {
    const isOpen = !$('modelList').hidden;
    if (isOpen) closeModelList();
    else {
      try { modelInput.focus({ preventScroll: true }); } catch (_) { modelInput.focus(); }
      openModelList(true);
    }
  });
  $('modelList').addEventListener('mousedown', (e) => {
    if (e.target.closest('.model-option')) e.preventDefault();
  });
  $('modelList').addEventListener('click', (e) => {
    const opt = e.target.closest('.model-option');
    if (opt) chooseModel(opt.dataset.value);
  });
  document.addEventListener('click', (e) => {
    const combo = $('modelCombo');
    if (combo && !combo.contains(e.target)) closeModelList();
  });

  $('testKeyBtn').addEventListener('click', testKey);
  $('refreshModelsBtn').addEventListener('click', () => refreshModels());
  $('generateBtn').addEventListener('click', generateTest);
  $('overleafBtn').addEventListener('click', openOverleaf);
  $('overleafBtnFallback').addEventListener('click', openOverleaf);

  document.querySelectorAll('input[name="pageMode"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      updatePageCards();
      updateSummary();
    });
  });
  $('includeSolutions').addEventListener('change', updateSummary);
}

function initApp() {
  initParticles();
  renderProviderButtons();
  $('rememberKey').checked = safeGet(LS_REMEMBER) !== '0';
  const savedProvider = safeGet(LS_PROVIDER);
  currentProvider = PROVIDERS[savedProvider] ? savedProvider : DEFAULT_PROVIDER;
  selectProvider(currentProvider, false);

  if (typeof pdfjsLib !== 'undefined') {
    try { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; } catch (_) {}
  }

  renderTypeRows();
  updatePageCards();
  bindEvents();
  bindTypeEvents();
  bindSourceEvents();
  updateSummary();
  updateSourceMeta();
  loadServerStatus();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
