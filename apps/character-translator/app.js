// Character Translator, public page (2026-12-15). Made from the prototype index.html:
// no Mozilla fallback (44 MB model, too large to host; 12-14% major errors), no Gemini Nano rewrite, no test switches.
// Drafts: the browser's own translator (Chrome / Edge on a computer), or the user's AI key (any browser).
const $ = id => document.getElementById(id);
const NAMES = { keitai: ['Polite', 'Plain translation, です・ます'], joutai: ['Plain', 'Plain translation, だ・である'], samurai: ['Samurai', 'Formal and resolute'], ojou: ['Ojou-sama', 'A refined young lady'], professor: ['Old Professor', 'Gruff, wise old man'], cat: ['Catgirl', 'Playful, with meows'] };
const EX = ["I don't want to go to work today.", 'Who ate my pizza?', 'You are stronger than me.', 'I will protect you, no matter what.', "I'm hungry."];
let voice = 'samurai', tk, lines = [], job = 0; const t0 = performance.now();
const OPT = { sourceLanguage: 'en', targetLanguage: 'ja' };

// The built-in translator (Translator API): Chrome 138+ and Edge 148+ on a computer.
let engine = '', native = null;
// Some Chromium-based apps have the API but never answer (Claude desktop's browser, 2026-12-15): no answer in 5 s = not available.
const mtReady = ('Translator' in self ? Promise.race([Translator.availability(OPT).then(x => x !== 'unavailable', () => false), new Promise(ok => setTimeout(ok, 5000, false))]) : Promise.resolve(false))
  .then(y => { engine = y ? 'built-in translator' : ''; });
async function mt(texts) {
  native ||= await Translator.create({ ...OPT, monitor(m) { m.addEventListener('downloadprogress', e => $('st').textContent = 'Downloading the language pack… ' + Math.round(e.loaded * 100) + '%'); } });
  const r = []; for (const t of texts) r.push(await native.translate(t)); return r;
}
const tkReady = new Promise((ok, ng) => kuromoji.builder({ dicPath: 'dict/' }).build((e, t) => e ? ng(e) : ok(tk = t)));

for (const [k, [n, d]] of Object.entries(NAMES)) { const b = document.createElement('button'); b.dataset.v = k; b.innerHTML = '<b></b><small></small>'; b.firstChild.textContent = n; b.lastChild.textContent = d; b.onclick = () => { voice = k; show(); }; $('vs').append(b); }
for (const x of EX) { const b = document.createElement('button'); b.textContent = x; b.onclick = () => { $('in').value = x; run(); }; $('ex').append(b); }

// One key per provider. The chosen provider is the one used. Keys are kept only if the user ticks "Remember".
const P = AiDraft.PROVIDERS, saved = id => localStorage.getItem('ct.key.' + id) || '';
const keys = {}; for (const id in P) keys[id] = saved(id);
let prov = localStorage.getItem('ct.prov') || Object.keys(P).find(id => keys[id]) || 'anthropic';
for (const id in P) { const o = document.createElement('option'); o.value = id; o.textContent = P[id].label + ' (' + P[id].company + ')'; $('prov').append(o); }
let apiKey = keys[prov];
$('prov').onchange = () => { prov = $('prov').value; apiKey = keys[prov]; localStorage.setItem('ct.prov', prov); keyState(); };
const using = () => [engine, apiKey ? P[prov].label + ' (your key)' : ''].filter(Boolean).join(' + ') || 'no translator';
let ready = false;
function keyState() {
  $('prov').value = prov; $('key').placeholder = P[prov].hint; $('keep').checked = !!saved(prov);
  $('keyst').textContent = apiKey ? 'Using your ' + P[prov].label + ' key (ends ' + apiKey.slice(-4) + ', model ' + P[prov].model + ').' + (saved(prov) ? ' Saved on this device.' : ' Kept until you close the page.') : 'No ' + P[prov].label + ' key' + (engine ? ': using the built-in translator.' : '.');
  if (apiKey && prov === 'google') $('keyst').textContent += ' On Google’s free tier, Google may use what you send to improve its products.';
  $('privacy').textContent = apiKey ? 'With your key, your English is sent to ' + P[prov].company + ' to translate it.' : 'Your text stays in this browser.';
  $('nomt').hidden = !ready || !!engine || !!apiKey;
  if (ready) { $('go').disabled = !engine && !apiKey; $('st').textContent = engine || apiKey ? 'Ready (' + using() + ')' : 'Add an AI API key to translate.'; }
}
const unsave = id => localStorage.removeItem('ct.key.' + id);
$('keyuse').onclick = () => {
  const k = $('key').value.trim(); if (!k) return; const g = AiDraft.guess(k);
  if (g && g !== prov) { prov = g; localStorage.setItem('ct.prov', prov); } // a key that clearly belongs to another company goes there
  keys[prov] = apiKey = k; $('key').value = ''; if ($('keep').checked) localStorage.setItem('ct.key.' + prov, k); else unsave(prov); keyState();
};
$('keyforget').onclick = () => { keys[prov] = apiKey = ''; unsave(prov); $('key').value = ''; keyState(); };
keyState();
Promise.all([mtReady, tkReady]).then(() => {
  ready = true; keyState();
  if (!engine && !apiKey) $('aibox').open = true;
  else $('st').textContent = 'Ready (' + ((performance.now() - t0) / 1000).toFixed(1) + ' s, ' + using() + ')';
}, e => $('st').textContent = 'Could not load: ' + e);

async function run() {
  if ($('go').disabled) return;
  const text = $('in').value.trim(); if (!text) return; const t = performance.now(), me = ++job;
  const stale = () => me !== job; // a newer line was sent while this one was still working
  try {
    const ss = Pipeline.sentences(text), need = [];
    for (const s of ss) Phrasebook.translate(s, x => (need.push(x), ''), true);
    if (engine) {
      $('st').textContent = 'Translating…';
      const got = await mt(need); if (stale()) return; let i = 0;
      lines = ss.map(en => { let from = 'phrasebook'; const draft = Phrasebook.translate(en, () => (from = 'mt', got[i++]), true); return { en, draft, ja: draft, from }; });
      show();
    } else {
      // No built-in translator: the AI model writes every sentence the phrasebook does not cover.
      lines = ss.map(en => { let from = 'phrasebook'; const draft = Phrasebook.translate(en, () => (from = 'mt', ''), true); return { en, draft, ja: draft, from }; });
    }
    // With the user's key, the AI model writes the drafts (with a built-in translator, its draft stays for a sentence the AI gets wrong).
    if (apiKey && lines.some(l => l.from === 'mt')) {
      const who = prov, name = P[who].label; $('st').textContent = 'Translating with ' + name + '…';
      try {
        const ja = await AiDraft.translate(who, lines.map(l => l.en), apiKey); if (stale()) return;
        lines = lines.map((l, k) => l.from === 'mt' && (!engine || AiDraft.usable(ja[k])) ? { ...l, mt: l.draft || undefined, draft: ja[k], ja: ja[k], from: 'ai', ai: P[who].name } : l);
      } catch (e) {
        if (stale()) return;
        $('st').textContent = name + ' could not translate (' + (e && e.message || e) + ').' + (engine ? ' Showing the built-in translation.' : '');
        if (engine) show(); return;
      }
    }
    show();
    $('st').textContent = Math.round(performance.now() - t) + ' ms, ' + using();
  } catch (e) { if (!stale()) $('st').textContent = 'Could not translate: ' + (e && e.message || e); }
}
function show() {
  for (const b of $('vs').children) b.setAttribute('aria-pressed', b.dataset.v === voice);
  $('vn').textContent = NAMES[voice][0]; if (!lines.length || !tk) return;
  const persona = !!Persona.GLOSS[voice]; for (const id of ['mode', 'emo']) $(id).disabled = !persona;
  $('optnote').textContent = persona ? '' : 'Style options are only built for Samurai and Ojou-sama so far.';
  const opts = { mode: $('mode').value, emotion: $('emo').value };
  $('std').textContent = Pipeline.speak(lines, 'keitai', tk, opts).text;
  const out = Pipeline.speak(lines, voice, tk, opts), segs = out.segs; $('res').replaceChildren(); $('ch').replaceChildren(); const seen = new Set();
  const TAG = { add: 'added', gloss: 'glossary (proposed)', you: 'speaking to', addr: 'speaking to', drop: 'left out' };
  for (const g of segs) {
    if (g.o === undefined) { $('res').append(g.t); continue; }
    const m = document.createElement('mark'); m.textContent = g.t; m.title = g.n || ''; if (g.k === 'add' || g.k === 'gloss') m.className = g.k; if (g.t) $('res').append(m);
    const k = g.o + g.t; if (!g.n || seen.has(k)) continue; seen.add(k);
    const li = document.createElement('li'), p = document.createElement('span'), n = document.createElement('span');
    p.className = 'p'; p.lang = 'ja'; p.textContent = (g.o ? g.o + ' → ' : '+ ') + g.t; n.className = 'n'; n.textContent = g.n; if (TAG[g.k]) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = TAG[g.k]; n.append(t); } li.append(p, n); $('ch').append(li);
  }
  const rows = out.parts.flatMap(({ line, x, text }) => {
    const e = x.stages.english, warn = x.check.meaning;
    const r = [['English', line.en + '  (' + e.act + (e.question ? ', question' : '') + ', mood ' + e.emotionUsed + (e.cue ? ', cue “' + e.cue + '”' : '') + ')'], [line.from === 'phrasebook' ? 'Phrasebook' : line.from === 'ai' ? line.ai : 'Machine translation', line.draft, 'ja']];
    if (line.mt) r.push(['Built-in translator', line.mt, 'ja']);
    if (x.stages.repaired) r.push(['Corrected by rules', x.stages.repaired, 'ja']);
    return [...r, ['In this voice', text, 'ja'], ['Meaning check', warn.length ? warn.join('; ') : 'no warnings', warn.length ? 'warn' : '']];
  });
  $('stages').replaceChildren(...rows.flatMap(([a, b, k]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; if (k === 'ja') dd.lang = 'ja'; if (k === 'warn') dd.className = 'warn'; return [dt, dd]; }));
}
for (const id of ['mode', 'emo']) $(id).onchange = show;
$('go').onclick = run; $('in').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(); } }; show();
