// Whole-sentence English idioms that machine translation handles badly. English -> standard Japanese.
(function (root) {
  'use strict';
  const P = {
    'hi': 'こんにちは。', 'hello': 'こんにちは。', 'good morning': 'おはようございます。', 'good night': 'おやすみなさい。', 'goodnight': 'おやすみなさい。',
    'goodbye': 'さようなら。', 'bye': 'さようなら。', 'see you': 'またね。', 'see you later': 'またね。', 'see you tomorrow': 'また明日会いましょう。',
    'nice to meet you': 'はじめまして。', 'thank you': 'ありがとうございます。', 'thanks': 'ありがとうございます。', 'thank you so much': '本当にありがとうございます。',
    "i'm sorry": 'ごめんなさい。', 'sorry': 'ごめんなさい。', 'yes': 'はい。', 'no': 'いいえ。', 'understood': '承知しました。', 'got it': '承知しました。', 'sure': '承知しました。',
    'really': '本当ですか？', 'shut up': '黙って。', 'be quiet': '静かにして。', 'wait': '待ってください。', 'wait a moment': 'ちょっと待ってください。', "don't worry": '心配しないでください。',
    'never mind': '気にしないでください。', 'no way': 'そんなはずはない。', 'well done': 'よくやった。', 'great job': 'よくやった。', 'good job': 'よくやった。', 'congratulations': 'おめでとうございます。',
    'happy birthday': '誕生日おめでとうございます。', "let's go": '行きましょう。', 'help me': '助けてください。', 'are you kidding me': '冗談ですか？', 'are you kidding': '冗談ですか？',
    'is this seat taken': 'この席は空いていますか？', 'how are you': 'お元気ですか？', "i'm fine": '私は元気です。', "what's up": '元気ですか？', 'i love you': '私はあなたを愛しています。',
    "i'm hungry": '私はお腹が空きました。', 'come here': 'ここに来てください。', 'go away': 'あっちへ行ってください。', 'of course': 'もちろんです。', 'oh my god': 'なんということだ。',
  };
  const key = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?…\s]+$/g, '').trim();
  function lookup(en) {
    const k = key(en), ja = Object.prototype.hasOwnProperty.call(P, k) ? P[k] : null;
    if (!ja) return null;
    if (/!\s*$/.test(en)) return ja.replace(/。$/, '！');
    if (/\?\s*$/.test(en)) return ja.replace(/。$/, '？');
    return ja;
  }
  const split = t => (t.replace(/[’‘]/g, "'").match(/(?:[^.!?]|\.(?=\S))+[.!?]*\s*/g) || [t]).map(s => s.trim()).filter(Boolean);
  // "Could you wait?" is a request; the model reads it as asking permission. Perception verbs keep the past-ability reading.
  const polite = s => { const m = s.match(/^could you (?:please )?(?!see|hear|tell that|believe|imagine|feel|smell|not\b)(.+)\?$/i); return m ? 'Please ' + m[1] + '.' : s; };
  // Phrasebook first, sentence by sentence; machine translation otherwise.
  function translate(text, mt, keepRequests) {
    const ss = keepRequests ? split(text) : split(text).map(polite);
    text = ss.join(' ');
    if (!ss.some(lookup)) return mt(text);
    return ss.map(s => lookup(s) || mt(s)).join('');
  }
  const api = { lookup, split, translate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Phrasebook = api;
})(typeof self !== 'undefined' ? self : this);
