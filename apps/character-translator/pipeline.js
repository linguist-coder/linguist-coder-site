// The whole flow of the demo page, the same as in the blind rounds (2026-12-10):
// one English sentence → phrasebook or machine translation → Gemini Nano rewrite → NanoGate → Persona.
// The rules were tuned on single sentences, so longer input is cut into sentences first. Works in Node and the browser.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Phrasebook = node ? require('./phrasebook.js') : root.Phrasebook, NanoGate = node ? require('./nanogate.js') : root.NanoGate;
  const Persona = node ? require('./persona.js') : root.Persona, Voice = node ? require('./voice.js') : root.Voice;
  // Prompt of the blind rounds. Changing it makes the measured numbers void.
  const SYS = `You fix machine translations from English into Japanese. You get the English line and a draft Japanese translation.
Write one natural spoken Japanese sentence (or two if the English has two) with exactly the same meaning as the English.
Rules:
- Use polite です/ます style. A command or request becomes 〜てください. A "don't" becomes 〜ないでください.
- Keep questions as questions, negatives as negatives, and keep every fact. Add nothing.
- Leave out あなた and 私 when Japanese would not say them. "your X" can become ご〜/お〜 or just X.
- Use the everyday Japanese word, not a katakana loanword, when one exists (window → 窓, gate → 門).
- Fix the draft if it mistranslates the English.
- Output only the Japanese sentence. No quotes, no notes.`;
  const SHOTS = [
    ['Your bag is heavy.', 'あなたのバッグは重いです。', 'かばんが重いですね。'],
    ['Close the gate.', 'ゲートを閉じます。', '門を閉めてください。'],
    ['I don\'t want to eat fish today.', '私は今日は魚を食べたくない。', '今日は魚を食べたくありません。'],
    ['Did you call the carpenter?', 'あなたは大工に電話しましたか？', '大工さんに電話しましたか？'],
  ];
  const ask = (en, ja) => 'English: ' + en + '\nDraft: ' + ja;
  const sessionOptions = () => ({
    initialPrompts: [{ role: 'system', content: SYS }, ...SHOTS.flatMap(([en, ja, out]) => [{ role: 'user', content: ask(en, ja) }, { role: 'assistant', content: out }])],
    expectedInputs: [{ type: 'text', languages: ['en', 'ja'] }], expectedOutputs: [{ type: 'text', languages: ['ja'] }], temperature: 0.2, topK: 3,
  });
  // “Mr. Tanaka”, “J. Smith” and “7 a.m. tomorrow” are not sentence ends.
  function sentences(text) {
    const out = [];
    for (const line of text.split(/\n+/)) {
      let open = false;
      for (const s of line.trim() ? Phrasebook.split(line) : []) {
        if (open && (open === 'name' || /^[a-z]/.test(s))) out[out.length - 1] += ' ' + s; else out.push(s);
        open = /(?:^|\s)(?:Mr|Mrs|Ms|Dr|St|Prof|[A-Z])\.$/.test(s) ? 'name' : /\.$/.test(s) ? 'lower' : false;
      }
    }
    return out;
  }
  const tidy = s => s.replace(/\?/g, '？').replace(/!/g, '！').replace(/([。？！])\s+/g, '$1').trim();
  // rewrite: async (en, draft) => { ja, back0, back }, or null when the on-device model is not there.
  async function improve(line, rewrite) {
    if (!rewrite || line.from === 'phrasebook') return line;
    const n = await rewrite(line.en, line.draft), d = NanoGate.decide({ en: line.en, ja0: line.draft, ja: n.ja, back0: n.back0, back: n.back });
    return { ...line, nano: n.ja, used: d.use, why: d.why, ja: d.use ? n.ja : line.draft };
  }
  // The English calls someone: “See you on Monday, Mr Evans.” / “…, Mina, take care.” A day or a month after a comma is not a call (2026-12-27).
  const CALL = /(?:^|,\s*)(?:(?:Mr|Mrs|Ms|Miss|Dr|Professor|Uncle|Aunt|Auntie|Grandma|Grandpa)\.?\s+[A-Z][\w'’-]+|(?!(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|January|February|March|July|September|October|November|December|I|But|And|Then|So)\b)[A-Z][a-zé'’-]+(?:\s+and\s+[A-Z][a-zé'’-]+)?|you\s+(?:two|three|all)|(?:my\s+)?(?:darling|sweetheart|honey|dear|love|mate|buddy|pal|kids|children|everyone|everybody|guys|folks|friends?|mum|mom|dad|gran|granny|nan|grandma|grandpa|grandad))\s*(?:[,.!]|$)/;
  // All sentences in one voice. An interjection (ああ、) is said once, not before every sentence.
  function speak(lines, voiceId, tk, opts) {
    const said = new Set(), parts = [], segs = []; let prevEn = '', prevEnd = '', ctxEn = '';
    for (const l of lines) {
      const own = voiceId in Persona.GLOSS || voiceId === 'keitai' || voiceId === 'joutai';
      const x = Persona.run(l.en, tidy(l.ja), own ? voiceId : 'keitai', tk, { ...opts, prevEn, prevEnd, ctxEn });
      // The professor and the cat have no persona rules yet: their endings go on the corrected polite line.
      let g = own ? x.segs : Voice.transform(x.segs.map(s => s.t).join(''), voiceId, tk, { voc: CALL.test(l.en) });
      if (g[0] && g[0].k === 'add' && g[1] && g[1].t === '、') { if (said.has(g[0].t)) g = g.slice(2); else said.add(g[0].t); }
      const text = g.map(s => s.t).join(''); parts.push({ line: l, x, text }); segs.push(...g); prevEn = l.en; ctxEn += (ctxEn && ' ') + l.en; prevEnd = text.replace(/[。！？]+$/, '');
    }
    return { segs, parts, text: segs.map(s => s.t).join('') };
  }
  const api = { sessionOptions, ask, sentences, improve, speak, tidy };
  if (node) module.exports = api; else root.Pipeline = api;
})(typeof self !== 'undefined' ? self : this);
