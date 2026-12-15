// Optional draft by an AI model with the user's own API key (README 2026-12-13: Claude Haiku on LH50, major errors 11.3% -> 1.3%).
// The key goes from this browser straight to the provider's API; nothing passes through our server.
// Providers (2026-12-15): Anthropic Claude Haiku 5.5 / OpenAI gpt-6-luna / Google gemini-3.5-flash-lite. Each uses its own default thinking level.
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.AiDraft = factory(); })(this, function () {
  // Same instructions for every provider (the measured Haiku version).
  const SYSTEM = `You translate short English texts into natural Japanese for a character-voice app. Later rules turn your Japanese into other speaking styles, so:
- Translate each numbered sentence separately and return exactly one Japanese sentence per English sentence, in the same order.
- Use the other sentences as context (who "she", "they", "it" refer to; idioms; what a short fragment means), but keep each sentence's content in its own translation.
- Write plain polite Japanese (です・ます). No extra honorifics, no added words, no explanations.
- Translate idioms by meaning, not word for word.
- Leave out 私 / あなた / 彼 / 彼女 when a Japanese speaker would.`;
  // Sentence count is checked after the reply (Anthropic accepts minItems only as 0 or 1).
  const SCHEMA = { type: 'object', properties: { ja: { type: 'array', items: { type: 'string' } } }, required: ['ja'], additionalProperties: false };
  const userText = en => en.map((s, i) => `${i + 1}. ${s}`).join('\n');
  const err = (data, res) => {
    const e = data && (Array.isArray(data) ? data[0] : data).error;
    return new Error((e && (e.message || e.status)) || 'HTTP ' + res.status);
  };

  const PROVIDERS = {
    anthropic: {
      label: 'Claude', model: 'claude-haiku-5-5', name: 'Claude Haiku', company: 'Anthropic', hint: 'sk-ant-...', price: { in: 0.10, out: 0.50 },
      request: (en, key) => ['https://api.anthropic.com/v1/messages', {
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: { model: 'claude-haiku-5-5', max_tokens: 16000, output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } }, system: SYSTEM, messages: [{ role: 'user', content: userText(en) }] },
      }],
      read: data => {
        if (data.stop_reason !== 'end_turn') throw new Error('stopped: ' + data.stop_reason);
        return { text: data.content.filter(b => b.type === 'text').map(b => b.text).join(''), tin: data.usage.input_tokens, tout: data.usage.output_tokens };
      },
    },
    openai: {
      label: 'GPT', model: 'gpt-6-luna', name: 'GPT-6 Luna', company: 'OpenAI', hint: 'sk-...', price: { in: 0.10, out: 0.50 },
      request: (en, key) => ['https://api.openai.com/v1/responses', {
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: { model: 'gpt-6-luna', instructions: SYSTEM, input: userText(en), max_output_tokens: 16000, store: false, text: { format: { type: 'json_schema', name: 'translation', schema: SCHEMA, strict: true } } },
      }],
      read: data => {
        if (data.status !== 'completed') throw new Error('stopped: ' + (data.incomplete_details && data.incomplete_details.reason || data.status));
        const parts = (data.output || []).filter(o => o.type === 'message').flatMap(o => o.content || []);
        const refusal = parts.find(p => p.type === 'refusal'); if (refusal) throw new Error('refused: ' + refusal.refusal);
        return { text: parts.filter(p => p.type === 'output_text').map(p => p.text).join(''), tin: data.usage.input_tokens, tout: data.usage.output_tokens };
      },
    },
    google: {
      label: 'Gemini', model: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', company: 'Google', hint: 'AIza...', price: { in: 0.30, out: 2.50 },
      request: (en, key) => ['https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: { systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: userText(en) }] }], generationConfig: { maxOutputTokens: 16000, responseMimeType: 'application/json', responseJsonSchema: SCHEMA } },
      }],
      read: data => {
        const c = data.candidates && data.candidates[0];
        if (!c) throw new Error('no answer' + (data.promptFeedback && data.promptFeedback.blockReason ? ': ' + data.promptFeedback.blockReason : ''));
        if (c.finishReason !== 'STOP') throw new Error('stopped: ' + c.finishReason);
        const u = data.usageMetadata || {};
        return { text: (c.content.parts || []).filter(p => !p.thought && p.text).map(p => p.text).join(''), tin: u.promptTokenCount || 0, tout: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0) };
      },
    },
  };

  // また パスワードを 忘れて (LH23): a space between Japanese words later became 。.
  const clean = ja => String(ja).replace(/([^\x00-\x7f])[ 　]+(?=[^\x00-\x7f])/g, '$1').trim();
  // 1時間後にhere来ます / 明日also (LH17, LH44): an English word left in the Japanese. Such a sentence keeps the built-in draft.
  const usable = ja => !!ja && !/(?:^|[^A-Za-z])[a-z]{2,}/.test(ja);

  // Returns { ja: [...cleaned], tin, tout }.
  async function call(provider, en, key, fetchFn) {
    const p = PROVIDERS[provider]; if (!p) throw new Error('unknown provider ' + provider);
    const [url, o] = p.request(en, key);
    const res = await (fetchFn || fetch)(url, { method: 'POST', headers: o.headers, body: JSON.stringify(o.body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw err(data, res);
    const r = p.read(data);
    let ja; try { ja = JSON.parse(r.text).ja; } catch (e) { throw new Error('reply was not the expected JSON'); }
    if (!Array.isArray(ja) || ja.length !== en.length) throw new Error('got ' + (ja && ja.length) + ' sentences for ' + en.length);
    return { ja: ja.map(clean), tin: r.tin, tout: r.tout };
  }
  const translate = async (provider, en, key, fetchFn) => (await call(provider, en, key, fetchFn)).ja;
  // Guess the provider from the key's shape (the user can still choose).
  const guess = key => /^sk-ant-/.test(key) ? 'anthropic' : /^AIza/.test(key) ? 'google' : /^sk-/.test(key) ? 'openai' : '';
  return { SYSTEM, SCHEMA, PROVIDERS, clean, usable, call, translate, guess };
});
