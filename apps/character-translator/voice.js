// Deterministic character-voice engine. Works in Node and the browser.
// Input: standard Japanese text + a kuromoji tokenizer. Output: segments
// [{ t: text, o?: original text, n?: English note }] so that every change can be explained.
(function (root) {
  'use strict';

  // ---------- conjugation ----------
  const ROWS = { 'カ': 'かきくけこ', 'ガ': 'がぎぐげご', 'サ': 'さしすせそ', 'タ': 'たちつてと', 'ナ': 'なにぬねの',
    'バ': 'ばびぶべぼ', 'マ': 'まみむめも', 'ラ': 'らりるれろ', 'ワ': 'わいうえお' };
  function conj(base, type, form) {
    if (/^サ変/.test(type)) {
      const st = base.endsWith('する') ? base.slice(0, -2) : base.slice(0, -2);
      return st + { base: 'する', mizen: 'し', nu: 'せ', renyo: 'し', ta: 'した', u: 'しよう' }[form];
    }
    if (/^カ変/.test(type)) {
      const k = base.startsWith('来') || base.endsWith('来る');
      const st = base.slice(0, -2);
      return st + (k ? { base: '来る', mizen: '来', nu: '来', renyo: '来', ta: '来た', u: '来よう' }
                     : { base: 'くる', mizen: 'こ', nu: 'こ', renyo: 'き', ta: 'きた', u: 'こよう' })[form];
    }
    if (type === '存ずる') return { base: '存ずる', mizen: '存じ', nu: '存ぜ', renyo: '存じ', ta: '存じた', u: '存じよう' }[form];
    if (/^一段/.test(type)) {
      const st = base.slice(0, -1);
      return { base, mizen: st, nu: st, renyo: st, ta: st + 'た', u: st + 'よう' }[form];
    }
    const m = type.match(/^五段・(.)行/);
    if (!m || !ROWS[m[1]]) return null;
    const st = base.slice(0, -1), r = ROWS[m[1]];
    if (form === 'base') return base;
    if (form === 'mizen' || form === 'nu') return base === 'ある' ? null : st + r[0];
    if (form === 'renyo') return /ラ行特殊/.test(type) ? st + 'い' : st + r[1];
    if (form === 'u') return st + r[4] + 'う';
    if (form === 'ta') {
      if (base === '行く' || base === 'いく' || /促音便/.test(type)) return st + 'った';
      return st + { 'カ': 'いた', 'ガ': 'いだ', 'サ': 'した', 'タ': 'った', 'ナ': 'んだ', 'バ': 'んだ', 'マ': 'んだ', 'ラ': 'った', 'ワ': 'った' }[m[1]];
    }
    return null;
  }

  function te(base, type) { const t = conj(base, type, 'ta'); return t && t.slice(0, -1) + (t.endsWith('だ') ? 'で' : 'て'); }
  // “Let's / shall I” said humbly: 行く・来る → 参りましょう, する → いたしましょう (K02 / K24, 2026-12-03). Other verbs: null.
  function humbleVolit(base, type) {
    if (/^(行く|いく|来る|くる)$/.test(base)) return '参りましょう';
    if (/^サ変/.test(type) && base === 'する') return 'いたしましょう';
    return null;
  }
  function honImper(base, type) { // 走られよ
    if (/^サ変/.test(type)) return base.slice(0, -2) + 'されよ';
    if (/^カ変/.test(type)) return (base.startsWith('来') ? '来' : 'こ') + 'られよ';
    const m = conj(base, type, 'mizen'); return m && m + (/^一段/.test(type) ? 'られよ' : 'れよ');
  }

  // ---------- clause analysis ----------
  // Result: { head:[tokens kept as is], kind, pol, past, mood, base, type, ... } or null when unsure.
  const S = ts => ts.map(t => t.surface_form).join('');
  // いら / いり / いっ can only be 五段 いる (要る / 入る), never the existential 一段 いる.
  const b5 = t => t.basic_form === 'いる' && /^い[らりっ]/.test(t.surface_form);
  const NEG_V = { 'ない': [0, 0], 'ないです': [0, 1], 'なかった': [1, 0], 'なかったです': [1, 1], 'ません': [0, 1], 'ませんでした': [1, 1] };

  function analyze(tokens, q) {
    // Returns the last predicate. Everything before it is left alone.
    let ts = tokens.slice();
    if (!ts.length) return null;
    const str = S(ts);
    // maybe
    let m = str.match(/(かもしれ(?:ない|ません)(?:です)?)$/);
    if (m) {
      const inner = cutChars(ts, m[1].length);
      return inner ? { kind: 'maybe', inner, orig: m[1] } : null;
    }
    // requests
    m = str.match(/(ないで(?:ください(?:ませ)?|下さい))$/);
    if (m) { const inner = cutChars(ts, m[1].length); if (inner) return { kind: 'reqneg', inner, orig: m[1] }; }
    m = str.match(/([てで])((?:ください|下さい)(?:ませ)?)$/);
    if (m && ts.length > 1) { const inner = cutChars(ts, m[2].length); if (inner) return { kind: 'req', inner, orig: m[2] }; }
    m = str.match(/(を|、)((?:ください|下さい)(?:ませ)?)$/);
    if (m) { const inner = cutChars(ts, m[2].length); if (inner) return { kind: 'give', inner, orig: m[2] }; }
    m = str.match(/[おご][^おご、]{1,6}((?:ください|下さい)(?:ませ)?)$/);
    if (m) { const inner = cutChars(ts, m[1].length); if (inner) return { kind: 'req', hon: true, inner, orig: m[1] }; }
    m = str.match(/(なきゃ|なくちゃ)$/);
    if (m) { const inner = cutChars(ts, m[1].length); if (inner && inner.length) return { kind: 'must', inner, orig: m[1] }; }
    m = str.match(/(なさい)$/);
    if (m) { const inner = cutChars(ts, 3), l = inner && inner[inner.length - 1];
      if (l && l.pos === '動詞' && /^連用/.test(l.conjugated_form)) return { kind: 'imper', inner: inner.slice(0, -1), base: l.basic_form, type: l.conjugated_type, orig: l.surface_form + 'なさい' }; }
    m = str.match(/([てで])((?:くれ|もらえ|いただけ|くださ[いり])(?:ます|ません|る|ない))$/);
    // 寒い夜にマグカップが私を温めてくれます。 (AY18, 2026-12-06): with no question this is a statement (it warms me), not
    // “would you…?”. Only a question (q, from ？ or か) is a request; q is undefined for the inner parts, as before.
    if (m && q !== false) { const inner = cutChars(ts, m[2].length); if (inner) return { kind: 'ask', inner, orig: m[2] }; }
    m = str.match(/ないで$/);
    if (m) { const inner = cutChars(ts, 3); const l = inner && inner[inner.length - 1];
      if (l && l.pos === '動詞') return { kind: 'teneg', inner: inner.slice(0, -1), base: l.basic_form, type: l.conjugated_type, mz: l.surface_form, orig: l.surface_form + 'ないで' }; }
    // パスタにかけて (AM03, 2026-12-06): kuromoji reads にかけて at the end as one particle (“over a period”). It is に + かける.
    if (ts.length > 1 && ts[ts.length - 1].surface_form === 'にかけて' && ts[ts.length - 1].pos === '助詞') {
      const ni = { surface_form: 'に', pos: '助詞', pos_detail_1: '格助詞', basic_form: 'に', conjugated_form: '*', conjugated_type: '*' };
      return { kind: 'te', inner: ts.slice(0, -1).concat([ni]), base: 'かける', type: '一段', orig: 'かけて' };
    }
    if (ts.length > 1 && /^[てで]$/.test(ts[ts.length - 1].surface_form) && ts[ts.length - 2].pos === '動詞') {
      const l = ts[ts.length - 2]; return { kind: 'te', inner: ts.slice(0, -2), base: l.basic_form, type: l.conjugated_type, orig: l.surface_form + ts[ts.length - 1].surface_form }; }
    { const l = ts[ts.length - 1]; if (l.pos === '動詞' && /^命令/.test(l.conjugated_form) && !/ください|なさい/.test(l.surface_form))
      return { kind: 'imper', inner: ts.slice(0, -1), base: l.basic_form, type: l.conjugated_type, orig: l.surface_form }; }
    m = str.match(/(だろう|でしょう)$/);
    if (m) { const inner = cutChars(ts, m[1].length); if (inner) return { kind: 'guess', inner, orig: m[1] }; }

    // locate head
    let i = ts.length - 1;
    while (i >= 0 && ts[i].pos === '助動詞' && !/タイ$/.test(ts[i].conjugated_type) && !/^(らしい|べし)$/.test(ts[i].basic_form)) i--;
    if (i < 0) return null;
    // "では ない / では ありません" style nominal negation, "く ない"
    const NEGN = /(では|じゃ)(ありませんでした|なかったです|なかった|ありません|ないです|ない)$/;
    const NEGA = /(く)(ありませんでした|なかったです|なかった|ありません|ないです|ない)$/;
    m = str.match(NEGN);
    if (m) {
      const inner = cutChars(ts, m[0].length);
      if (inner) return { kind: 'noun', pol: -1, past: /なかった|でした/.test(m[2]), inner, orig: m[0] };
    }
    m = str.match(NEGA);
    if (m) {
      const inner = cutChars(ts, m[2].length);
      const last = inner && inner[inner.length - 1];
      if (last && (last.pos === '形容詞' || /タイ$/.test(last.conjugated_type))) {
        const kind = /タイ$/.test(last.conjugated_type) ? 'tai' : 'adj';
        return { kind, pol: -1, past: /なかった|でした/.test(m[2]), inner: inner.slice(0, -1), stem: last.surface_form.slice(0, -1), base: last.basic_form, orig: last.surface_form + m[2] };
      }
    }
    const h = ts[i], tail = S(ts.slice(i + 1)); let before = ts.slice(0, i);
    if (h.pos === '動詞') {
      // IPADIC sometimes reads the existential "いる" as 五段 (要る/入る); kana いる is treated as 一段.
      // But いら / いり / いっ are 五段 only (心配いりません = 要る, BC20 2026-12-07): keep 五段 and do not turn it into おる.
      let yo = b5(h), b = h.basic_form, ty = b === 'いる' && !yo ? '一段' : h.conjugated_type, o = h.surface_form + tail;
      // IPADIC misreadings (CV11・CV38, 2026-12-08): 予熱します splits as 予 + 熱す (classical 五段・サ行) and the plain form became 予熱す;
      // 割る is read as 一段 and its polite form became 割ます. A one-kanji 五段 す after a one-kanji noun is the サ変 compound (予熱する);
      // a one-kanji + る marked 一段 is 五段 unless it is one of the real one-kanji 一段 verbs.
      const pv = before[before.length - 1];
      if (/^[一-龯]す$/.test(b) && /^五段・サ行/.test(ty) && pv && pv.pos === '名詞' && /^[一-龯]$/.test(pv.surface_form)) {
        b = pv.surface_form + b.slice(0, 1) + 'する'; ty = 'サ変・−スル'; o = pv.surface_form + o; before = before.slice(0, -1);
      }
      if (/^[一-龯]る$/.test(b) && /^一段/.test(ty) && !/^(見|着|煮|似|居|射|寝|得|経|出|干|鋳|診|視)る$/.test(b)) ty = '五段・ラ行';
      // なさい
      if (b === 'なさる' && /なさい/.test(h.surface_form)) return null;
      if (b === 'てる' || b === 'でる' && h.pos_detail_1 === '非自立') {
        const past = /^(た|ました)$/.test(tail), neg = /^(ない|ません|なかった|ませんでした)$/.test(tail);
        if (tail === '' || tail === 'ます' || past || neg) return { kind: 'verb', pol: neg ? -1 : 1, past: past || /た$/.test(tail), base: 'いる', type: '一段', teru: b[0] === 'で' ? 'で' : 'て', inner: before, orig: o };
      }
      const mk = (pol, past) => ({ kind: 'verb', pol, past, base: b, type: ty, yo, inner: before, orig: o });
      if (tail === '' && h.conjugated_form === '基本形') return mk(1, false);
      if (tail === 'ます') return mk(1, false);
      if (tail === 'ました' || ((tail === 'た' || tail === 'だ') && /連用/.test(h.conjugated_form))) return mk(1, true);
      if (tail in NEG_V) return mk(-1, !!NEG_V[tail][0]);
      if (tail === 'ましょう' || tail === 'う' || tail === 'よう') return { kind: 'volit', base: b, type: ty, inner: before, orig: o };
      return null;
    }
    if (h.pos === '形容詞' || h.basic_form === 'らしい' || /タイ$/.test(h.conjugated_type || '')) {
      const kind = /タイ$/.test(h.conjugated_type || '') ? 'tai' : 'adj';
      const stem = h.basic_form.slice(0, -1);
      if ((tail === '' && /^基本形/.test(h.conjugated_form)) || tail === 'です') return { kind, pol: 1, past: false, stem, base: h.basic_form, inner: before, orig: h.surface_form + tail };
      if (tail === 'た' || tail === 'たです') return { kind, pol: 1, past: true, stem, base: h.basic_form, inner: before, orig: h.surface_form + tail };
      return null;
    }
    // た / ない attached through 助動詞 only, handled above. Nominal predicates:
    const N = { '': [0], 'だ': [0], 'です': [0], 'だった': [1], 'でした': [1] };
    if (tail in N && (h.pos === '名詞' || h.basic_form === 'べし' || h.pos === '副詞' || h.pos === '助詞' || h.pos === '接頭詞' || h.pos === '感動詞' || h.pos === '記号')) {
      if (h.pos === '助詞' && tail === '') return null;
      if (h.pos === '記号') return null;
      const r = { kind: 'noun', pol: 1, past: !!N[tail][0], inner: ts.slice(0, i + 1), orig: tail, bare: tail === '' };
      if (h.pos === '名詞' && h.pos_detail_1 === '非自立' && (h.surface_form === 'ん' || h.surface_form === 'の')) { r.nda = true; r.inner = before; r.orig = h.surface_form + tail; }
      return r;
    }
    return null;
  }
  function cutChars(ts, n) {
    const out = ts.slice();
    while (n > 0 && out.length) { const t = out.pop(); n -= t.surface_form.length; }
    return n === 0 ? out : null;
  }

  // Plain form of an inner clause (used under "maybe", "guess", "の").
  function plain(p, V) {
    if (p.kind === 'verb') {
      if (p.base === 'ある' && p.pol < 0) return p.past ? 'なかった' : 'ない';
      const iru = V.oru && (p.base === 'いる') && !p.yo;
      const base = iru ? 'おる' : p.base, type = iru ? '五段・ラ行' : p.type;
      // Strong samurai: old past forms (習った → 習うた, 来なかった → 来なんだ).
      if (V.neg === 'ぬ' && OPT.strong && p.past && /^五段・ワ行/.test(type)) { if (p.pol > 0) return base === 'しまう' ? 'しもうた' : base.slice(0, -1) + 'うた'; }
      if (p.pol > 0) return p.past ? conj(base, type, 'ta') : base;
      if (V.neg === 'ぬ' && OPT.strong && p.past) { const mz = conj(base, type, 'nu'); if (mz) return mz + 'なんだ'; }
      if (V.neg === 'ぬ' && !p.past) return (base === 'ある') ? 'ない' : conj(base, type, 'nu') + 'ぬ';
      if (V.neg === 'ん' && !p.past) return (base === 'ある') ? 'ない' : conj(base, type, 'nu') + 'ん';
      const mz = conj(base, type, 'mizen');
      return mz === null ? null : mz + (p.past ? 'なかった' : 'ない');
    }
    if (p.kind === 'adj' || p.kind === 'tai') {
      const ii = p.base === 'いい' ? 'よ' : p.stem;
      if (p.pol > 0) return p.past ? ii + 'かった' : p.base;
      const ku = p.kind === 'tai' && V.tou ? p.stem.replace(/た$/, 'と') + 'う' : ii + 'く';
      return ku + (p.past ? 'なかった' : 'ない');
    }
    if (p.kind === 'noun') {
      if (p.pol > 0) return p.past ? (V.datta || 'だった') : '';
      return V.dewanai ? V.dewanai(p.past) : 'では' + (p.past ? 'なかった' : 'ない');
    }
    return null;
  }
  function polite(p) {
    if (p.kind === 'verb') {
      const r = conj(p.base, p.type, 'renyo');
      return r === null ? null : r + (p.pol > 0 ? (p.past ? 'ました' : 'ます') : (p.past ? 'ませんでした' : 'ません'));
    }
    if (p.kind === 'adj' || p.kind === 'tai') {
      const ii = p.base === 'いい' ? 'よ' : p.stem;
      if (p.pol > 0) return (p.past ? ii + 'かった' : p.base) + 'です';
      return ii + 'く' + (p.past ? 'ありませんでした' : 'ありません');
    }
    if (p.kind === 'noun') return p.pol > 0 ? (p.past ? 'でした' : 'です') : (p.past ? 'ではありませんでした' : 'ではありません');
    return null;
  }

  // ---------- voices ----------
  const NOTE = {
    gozaru: '“de gozaru”: the classic fictional-samurai sentence ending',
    nu: '“-nu”: an old-fashioned “not”',
    oru: '“oru”: an old-fashioned “to be (somewhere)”',
    sReq: '“kudasare”: a formal, old-style “please”',
    maybeS: '“yamo shirenu”: an old-fashioned “might”',
    wa: '“-wa” on a polite verb: the refined-lady ending',
    no: '“-no?”: a soft, ladylike question',
    masi: '“kudasaimashi”: an extra-elegant “please”',
    ja: '“ja”: how old men say “is” in fiction',
    wai: '“wai”: a gruff old man’s sentence ending',
    n: '“-n”: a short, gruff “not”',
    okure: '“-te okure”: an old-timer’s “please”',
    nya: '“nya”: meow! The catgirl ending',
  };

  const VOICES = {
    // 2026-12-03 (Sho): the manga / anime / game samurai. Every statement ends in でござる (no 〜まする / 〜ぬ / 〜なんだ),
    // and only a few set words (拙者 / 我ら / そなた) are swapped. Spoken to an equal only.
    samurai: {
      V: { datta: 'でござった', dewanai: past => past ? 'ではなかった' : 'ではござらぬ' },
      end(p, ctx) {
        const V = this.V;
        if (p.kind === 'verb') {
          if (p.base === 'ある' && p.pol > 0) return [p.past ? 'ござった' : 'ござる', '“gozaru”: the samurai word for “there is”'];
          if (p.base === 'ある' && p.pol < 0) return [p.past ? 'なかったでござる' : 'ござらぬ', '“gozaranu”: samurai for “there is not”'];
          const pl = plain(p, V); if (pl === null) return null;
          if (ctx.mid) return [pl];
          // 行きませんか (an invitation) → 行かぬか, not 行かないでござるか (“aren't you going?”).
          // 参加しません → 参加せぬ, not 参加しぬ (O42, 2026-12-04): the する verbs take せ before ぬ.
          if (ctx.q && p.pol < 0 && !p.past && /ない$/.test(pl)) return [pl.replace(/(し)?ない$/, (m, s) => s && p.base && /する$/.test(p.base) ? 'せぬ' : (s || '') + 'ぬ'), '“-nu ka?”: a samurai’s “won’t you…?”'];
          return [pl + 'でござる', NOTE.gozaru];
        }
        if (p.kind === 'adj' || p.kind === 'tai') {
          if (p.base === 'ない' && p.pol > 0) return [p.past ? 'なかったでござる' : 'ござらぬ', '“gozaranu”: samurai for “there is not”'];
          const pl = plain(p, V); if (ctx.mid) return [pl];
          return pl && [pl + 'でござる', NOTE.gozaru];
        }
        if (p.kind === 'noun') {
          if (p.nda) return ['のでござる', NOTE.gozaru];
          if (p.pol < 0) return [p.past ? 'ではなかったでござる' : 'ではござらぬ', '“de wa gozaranu”: samurai for “is not”'];
          return [p.past ? 'でござった' : 'でござる', NOTE.gozaru];
        }
        if (p.kind === 'maybe') return ['かもしれぬでござる', NOTE.gozaru];
        if (p.kind === 'must') return ['ねばならぬでござる', NOTE.gozaru];
        if (p.kind === 'guess') return ['でござろう', '“de gozarō”: a samurai’s “probably”'];
        if (p.kind === 'req' || p.kind === 'give') return ['くだされ', NOTE.sReq];
        if (p.kind === 'reqneg') return ['ないでくだされ', NOTE.sReq];
        // Restrained: 〜てくだされ. Strong: the dignified 〜されよ, except やる (やられよ also reads “be beaten”).
        if (p.kind === 'te' || p.kind === 'imper') {
          if (!OPT.strong || p.base === 'やる') { const t = te(p.base, p.type); return t && [t + 'くだされ', NOTE.sReq]; }
          const x = honImper(p.base, p.type); return x && [x, '“-reyo”: a dignified command']; }
        if (p.kind === 'teneg') { const b = conj(p.base, p.type, 'base'); return b && [b + 'でない', '“de nai”: a stern “do not”']; }
        if (p.kind === 'ask') return ['くださらぬか', '“kudasaranu ka”: a courtly “would you…?”'];
        // Shall we …? → 〜しようではござらぬか / shall I …? → 〜申そうか (AQ27 / AR26 / AS28 / AT27 had a bare 〜しようか, 2026-12-06).
        if (p.kind === 'volit') {
          const u = conj(p.base, p.type, 'u'); if (!u) return null;
          if (!ctx.q) return [u + 'ぞ', '“zo”: a resolute push'];
          if (OPT.offer) { const r = /^サ変/.test(p.type) ? (p.base === 'する' ? 'いた' : p.base.slice(0, -2) + 'いた') : conj(p.base, p.type, 'renyo') + '申'; return r ? [r + 'そう', '“-mōsō ka?”: a samurai’s “shall I…?”'] : [u]; }
          return [u + 'ではござらぬ', '“-ō de wa gozaranu ka?”: a samurai’s “shall we…?”'];
        }
        return null;
      },
      q: 'か', fp: { 'ね': 'な', 'よ': 'よ', 'な': 'な', 'よね': 'な' }, noq: 'のでござるか',
      words: { '私': '拙者', '僕': '拙者', '俺': '拙者', 'わたし': '拙者', '私たち': '我ら', '私達': '我ら', '僕たち': '我ら', '我々': '我ら', 'あなた': 'そなた', '君': 'そなた', 'きみ': 'そなた' },
      wn: { '拙者': '“sessha”: the humble samurai “I”', 'そなた': '“sonata”: a samurai’s “you”', '我ら': '“warera”: a warrior’s “we”' },
    },
    // 2026-12-03 (Sho): plain translations with no character, for when the listener matters. 敬体 = です・ます, 常体 = だ・である.
    keitai: {
      V: {}, polite: true,
      end(p, ctx) {
        if (p.kind === 'maybe') return ['かもしれません', null];
        if (p.kind === 'must') return ['なければなりません', null];
        if (p.kind === 'guess') return [ctx.q ? 'でしょうか' : 'でしょう', null];
        if (p.kind === 'req' || p.kind === 'give') return ['ください', null];
        if (p.kind === 'reqneg') return ['ないでください', null];
        if (p.kind === 'te' || p.kind === 'imper') { const x = te(p.base, p.type); return x && [x + 'ください', null]; }
        if (p.kind === 'teneg') return [p.mz + 'ないでください', null];
        if (p.kind === 'ask') return ['くださいません', null];
        if (p.kind === 'volit') { const r = conj(p.base, p.type, 'renyo'); return r && [r + 'ましょう', null]; }
        if (p.nda) return ['のです', null];
        // ありがとう / おめでとう at the end: the polite form is 〜ございます, not 〜です.
        if (p.kind === 'noun' && p.pol > 0 && !p.past && p.inner && p.inner.length && /^(ありがとう|おめでとう)$/.test(p.inner[p.inner.length - 1].surface_form)) return ['ございます', null];
        if (p.base === 'ない' && p.kind === 'adj' && p.pol > 0) return [p.past ? 'ありませんでした' : 'ありません', null];
        // 遅れるの？ (a question with の) → 遅れるのですか.
        if (ctx.no && ctx.q && (p.kind === 'verb' || p.kind === 'adj') && p.pol > 0) { const pl = plain(p, this.V); return pl && [pl + 'のです', null]; }
        const po = polite(p); return po === null ? null : [po, null];
      },
      q: 'か', fp: { 'ね': 'ね', 'よ': 'よ', 'な': 'ね', 'よね': 'よね' }, noq: null,
      words: {}, wn: {},
    },
    joutai: {
      V: {},
      end(p, ctx) {
        const q = ctx.q;
        if (p.kind === 'maybe') return ['かもしれない', null];
        if (p.kind === 'must') return ['なければならない', null];
        if (p.kind === 'guess') return [q ? 'だろう' : 'だろう', null];
        // Requests, softened (Sho, 2026-12-03): 〜て / 〜ないで / 〜てもらえる？ / (物を) ちょうだい.
        if (p.kind === 'give') return ['ちょうだい', null];
        // お待ちください in plain speech is 待って, not お待ち (AJ25, 2026-12-05).
        if (p.kind === 'req' && p.hon && p.inner && p.inner.length > 1) {
          const v = p.inner[p.inner.length - 1], o = p.inner[p.inner.length - 2];
          if (v.pos === '動詞' && /^連用/.test(v.conjugated_form) && o.surface_form === 'お') {
            const x = { 越す: '来て', 召し上がる: '食べて', 見える: '来て' }[v.basic_form] || te(v.basic_form, v.conjugated_type);
            if (x) { p.orig = 'お' + v.surface_form + p.orig; p.inner = p.inner.slice(0, -2); return [x, null]; }
          }
        }
        // kuromoji reads お待ち as one noun: make the て-form from the stem's last kana (godan unless an ichidan stem).
        if (p.kind === 'req' && p.hon && p.inner && p.inner.length) {
          const v = p.inner[p.inner.length - 1], m = v.pos === '名詞' && v.surface_form.match(/^お(.*[一-龠々])([ちいりみびにきぎしけげせぜてでねべめれえ])$/);
          if (m) {
            const ichi = /[けげせぜてでねべめれえ]$/.test(m[2]) || /^(?:借|降|下|起|浴|過|生)$/.test(m[1].slice(-1));
            const G5 = { ち: 'って', い: 'って', り: 'って', み: 'んで', び: 'んで', に: 'んで', き: 'いて', ぎ: 'いで', し: 'して' };
            const HON = { 越し: '来て', 召し上がり: '食べて', 見え: '来て' }; // honorific verbs have a plain verb of their own
            const x = HON[m[1] + m[2]] || m[1] + (ichi ? m[2] + 'て' : G5[m[2]]);
            if (x && !x.includes('undefined')) { p.orig = v.surface_form + p.orig; p.inner = p.inner.slice(0, -1); return [x, null]; }
          }
        }
        // ご利用ください in plain speech is 使って, not ご利用 (AK25, 2026-12-06): ご/お + サ変 noun → noun + して; ご覧 → 見て.
        if (p.kind === 'req' && p.hon && p.inner && p.inner.length) {
          const v = p.inner[p.inner.length - 1], o = p.inner[p.inner.length - 2];
          if (v.surface_form === 'ご覧') { p.orig = 'ご覧' + p.orig; p.inner = p.inner.slice(0, -1); return ['見て', null]; }
          if (o && /^[おご]$/.test(o.surface_form) && v.pos === '名詞' && v.pos_detail_1 === 'サ変接続') {
            const x = { 利用: '使って', 使用: '使って', 遠慮: '控えて' }[v.surface_form] || v.surface_form + 'して';
            p.orig = o.surface_form + v.surface_form + p.orig; p.inner = p.inner.slice(0, -2); return [x, null];
          }
        }
        if (p.kind === 'req') return ['', null];
        if (p.kind === 'reqneg') return ['ないで', null];
        if (p.kind === 'te' || p.kind === 'imper') { const x = te(p.base, p.type); return x && [x, null]; }
        if (p.kind === 'teneg') return [p.mz + 'ないで', null];
        if (p.kind === 'ask') return ['もらえる', null];
        if (p.kind === 'volit') { const u = conj(p.base, p.type, 'u'); return u && [u, null]; }
        if (p.kind === 'noun') {
          if (p.pol > 0 && !p.past && p.inner && p.inner.length && /^(ありがとう|おめでとう)$/.test(p.inner[p.inner.length - 1].surface_form)) return ['', null];
          // 止まったのです → 止まったんだ, not the written のだ (AO22, 2026-12-06 Sho).
          if (p.nda) return [q ? 'の' : 'んだ', null];
          // An offer: いかがですか → いかがか (である調), not いかがなのか, which reads as an interrogation (Z29 / N50, 2026-12-04).
          if (q && !p.past && p.pol >= 0 && p.inner && p.inner.length && p.inner[p.inner.length - 1].surface_form === 'いかが') return ['', null];
          if (p.pol < 0) return [p.past ? 'ではなかった' : 'ではない', null];
          if (ctx.mid) return [p.past ? 'だった' : ''];
          return [q ? (p.past ? 'だったの' : 'なの') : (p.past ? 'だった' : 'だ'), null];
        }
        const pl = plain(p, this.V); if (pl === null) return null;
        if (ctx.mid) return [pl];
        // 行きませんか (an invitation) → 行かないか, not 行かないのか (“aren't you going?”).
        return [q && !(p.pol < 0 && !p.past) ? pl + 'の' : pl, null];
      },
      q: 'か', fp: { 'ね': 'ね', 'よ': 'よ', 'な': 'な', 'よね': 'よね' }, noq: null,
      words: {}, wn: {},
    },
    ojou: {
      V: {}, polite: true,
      end(p, ctx) {
        if (p.kind === 'maybe') return ['かもしれませんわ', NOTE.wa];
        if (p.kind === 'must') return ['なければなりませんわ', NOTE.wa];
        if (p.kind === 'guess') return [ctx.q ? 'でしょうか' : 'でしょう', null];
        if (p.kind === 'req' || p.kind === 'give') return ['くださいまし', NOTE.masi];
        if (p.kind === 'reqneg') return ['ないでくださいまし', NOTE.masi];
        if (p.kind === 'te' || p.kind === 'imper') { const x = te(p.base, p.type); return x && [x + 'くださいまし', NOTE.masi]; }
        if (p.kind === 'teneg') return [p.mz + 'ないでくださいまし', NOTE.masi];
        if (p.kind === 'ask') return ['くださいません', '“kudasaimasen?”: a very polite “would you…?”'];
        if (p.kind === 'volit') {
          const r = conj(p.base, p.type, 'renyo'), h = OPT.strong && humbleVolit(p.base, p.type);
          // Strong only (2026-12-06, AR26 / AS28 / AT29 had a bare 〜ましょう): shall we …? → 〜ませんこと? / shall I …? → お〜いたしましょうか /
          // let's … → 〜ことにいたしましょう.
          if (OPT.strong && ctx.q && !OPT.offer) { const m = h ? h.replace(/ましょう$/, '') : r; return m && [m + 'ません', '“-masen koto?”: a lady’s “shall we…?”']; }
          // お〜いたしましょうか read stiff with some verbs (ラジオをお切りいたしましょうか, AU09 2026-12-06): 〜ましょうかしら fits every verb.
          if (OPT.strong && ctx.q && OPT.offer && !h && r) return [r + 'ましょうかしら', '“-mashō kashira?”: a lady’s “shall I…?”'];
          if (h) return [h, '“mairimashō / itashimashō”: a lady’s humble “let us / shall I”'];
          if (OPT.strong && OPT.lets && !ctx.q && !ctx.mid) return [p.base + 'ことにいたしましょう', '“koto ni itashimashō”: a lady’s “let us…”'];
          return r && [r + 'ましょう', null];
        }
        if (p.nda) return [ctx.q ? 'んです' : 'のです' + (ctx.mid ? '' : 'わ'), NOTE.wa];
        if (p.base === 'ない' && p.kind === 'adj' && p.pol > 0) return [(p.past ? 'ありませんでした' : 'ありません') + (ctx.mid || ctx.q ? '' : 'わ'), NOTE.wa];
        const po = polite(p); if (po === null) return null;
        if (ctx.mid) return [po];
        return ctx.q ? [po, p.honor || null] : [po + 'わ', p.humble || NOTE.wa];
      },
      humble: { '行く': ['参る', '五段・ラ行', '“mairimasu”: a humble “go”'], '言う': ['申す', '五段・サ行', '“mōshimasu”: a humble “say”'], 'する': ['いたす', '五段・サ行', '“itashimasu”: a humble “do”'], '食べる': ['いただく', '五段・カ行イ音便', '“itadakimasu”: a humble “eat”'] },
      q: 'の', fp: { 'ね': 'ね', 'よ': '', 'な': 'ね', 'よね': 'ね' }, noq: null,
      words: { '私': 'わたくし', '僕': 'わたくし', '俺': 'わたくし', 'わたし': 'わたくし', '私たち': 'わたくしたち', '私達': 'わたくしたち', '僕たち': 'わたくしたち', '君': 'あなた', 'すごく': 'とても', 'ちょっと': '少々', '少し': '少々', 'お母さん': 'お母様', 'お父さん': 'お父様', '友達': 'お友達', 'トイレ': 'お手洗い' },
      wn: { 'わたくし': '“watakushi”: a refined, formal “I”', 'わたくしたち': '“watakushi-tachi”: a refined “we”', '少々': 'formal “a little”', 'お母様': 'a very polite “mother”', 'お父様': 'a very polite “father”', 'お友達': 'elegant “friend”', 'お手洗い': 'a genteel “restroom”', 'とても': 'a composed “very”' },
    },
    professor: {
      V: { neg: 'ん', oru: true, tou: true, datta: 'じゃった', dewanai: past => 'では' + (past ? 'なかった' : 'ない') },
      end(p, ctx) {
        const V = this.V;
        if (p.kind === 'maybe') return ['かもしれん', NOTE.n];
        if (p.kind === 'must') return ['なければならん', NOTE.n];
        if (p.kind === 'guess') return [ctx.q ? 'かの' : 'じゃろう', '“jarō”: an old man’s “probably”'];
        if (p.kind === 'give') return ['おくれ', '“okure”: an old-timer’s “give me”'];
        if (p.kind === 'req') return p.hon ? ['くだされ', '“kudasare”: an old-style “please”'] : ['おくれ', NOTE.okure];
        if (p.kind === 'reqneg') return ['ないでおくれ', NOTE.okure];
        if (p.kind === 'te') { const x = te(p.base, p.type); return x && [x + 'おくれ', NOTE.okure]; }
        if (p.kind === 'imper') return [p.base + 'んじゃ', NOTE.ja];
        if (p.kind === 'teneg') return [p.base + 'でないぞ', '“de nai zo”: an old man’s “don’t you dare”'];
        if (p.kind === 'ask') return ['くれんか', '“kuren ka”: a gruff “would you…?”'];
        if (p.kind === 'volit') return [conj(p.base, p.type, 'u') + (ctx.q ? 'かの' : 'かのう'), '“ka nō”: an old man thinking aloud'];
        if (p.kind === 'noun') {
          if (p.nda) return [ctx.q && !ctx.wh ? 'の' : 'のじゃ', NOTE.ja];
          if (ctx.q && !ctx.wh && p.pol > 0) return [p.past ? 'じゃった' : '', null];
          if (p.pol < 0) return [(p.past ? 'ではなかった' : 'ではない') + (ctx.q || ctx.mid ? '' : 'わい'), NOTE.wai];
          return [p.past ? 'じゃった' : 'じゃ', NOTE.ja];
        }
        const pl = plain(p, V); if (pl === null) return null;
        if (ctx.mid || ctx.q) return [pl, p.pol < 0 && !p.past ? NOTE.n : (p.base === 'いる' && !p.yo ? NOTE.oru : null)];
        return [pl + 'わい', NOTE.wai];
      },
      q: 'かの', fp: { 'ね': 'のう', 'よ': 'ぞ', 'な': 'のう', 'よね': 'のう' }, noq: 'のかの',
      words: { '私': 'わし', '僕': 'わし', '俺': 'わし', 'わたし': 'わし', '私たち': 'わしら', '私達': 'わしら', '僕たち': 'わしら', 'あなた': 'おぬし', '君': 'おぬし', 'とても': 'えらく', 'すごく': 'えらく' },
      wn: { 'わし': '“washi”: the old-man “I”', 'わしら': '“washira”: the old-man “we”', 'おぬし': '“onushi”: an old-timer’s “you”', 'えらく': 'an old-fashioned “awfully”' },
    },
    cat: {
      V: {},
      end(p, ctx) {
        if (p.kind === 'maybe') return ['かもしれないにゃ', NOTE.nya];
        if (p.kind === 'must') return ['なきゃにゃ', NOTE.nya];
        if (p.kind === 'guess') return [ctx.q ? 'かにゃ' : 'だろうにゃ', NOTE.nya];
        if (p.kind === 'give') return ['ちょうだいにゃ', NOTE.nya];
        if (p.kind === 'req') return [p.hon ? 'くださいにゃ' : 'ほしいにゃ', NOTE.nya];
        if (p.kind === 'reqneg') return ['ないでほしいにゃ', NOTE.nya];
        if (p.kind === 'te') { const x = te(p.base, p.type); return x && [x + 'にゃ', NOTE.nya]; }
        if (p.kind === 'imper') { const x = te(p.base, p.type); return x && [x + 'にゃ', NOTE.nya]; }
        if (p.kind === 'teneg') return [p.mz + 'ないでにゃ', NOTE.nya];
        if (p.kind === 'ask') return ['くれるかにゃ', NOTE.nya];
        if (p.kind === 'volit') return [conj(p.base, p.type, 'u') + (ctx.q ? 'かにゃ' : 'にゃ'), NOTE.nya];
        if (p.kind === 'noun') {
          if (p.nda) return [ctx.q ? 'のにゃ' : 'んだにゃ', NOTE.nya];
          if (p.pol < 0) return ['じゃ' + (p.past ? 'なかった' : 'ない') + (ctx.mid ? '' : 'にゃ'), NOTE.nya];
          if (ctx.mid) return [p.past ? 'だった' : 'だ'];
          return [(p.past ? 'だった' : ctx.q ? '' : 'だ') + 'にゃ', NOTE.nya];
        }
        const pl = plain(p, this.V); if (pl === null) return null;
        return ctx.mid ? [pl] : [pl + 'にゃ', NOTE.nya];
      },
      q: '', fp: { 'ね': '', 'よ': '', 'な': '', 'よね': '' }, noq: 'のにゃ',
      words: { '私': 'あたし', '僕': 'あたし', '俺': 'あたし', 'わたし': 'あたし', '私たち': 'あたしたち', '私達': 'あたしたち', 'あなた': 'キミ', '君': 'キミ', '何': 'にゃに', 'なに': 'にゃに', 'みんな': 'みんにゃ', 'なぜ': 'にゃんで', 'なんで': 'にゃんで', 'どうして': 'にゃんで', 'とても': 'すっごく', 'すごく': 'すっごく' },
      wn: { 'あたし': '“atashi”: a casual, girlish “I”', 'キミ': '“kimi”: a friendly “you”', 'にゃに': '“nani” (what) with a meow in it', 'みんにゃ': '“minna” (everyone) with a meow in it', 'にゃんで': '“nande” (why) with a meow in it', 'すっごく': 'a bubbly “very”' },
    },
  };

  // ---------- persona: honorific verbs for what the listener does ----------
  const HON_O = {
    '言う': ['おっしゃる', '五段・ラ行特殊', '“ossharu”: an honorific “say”'], '来る': ['いらっしゃる', '五段・ラ行特殊', '“irassharu”: an honorific “come”'],
    'くる': ['いらっしゃる', '五段・ラ行特殊', '“irassharu”: an honorific “come”'], '行く': ['いらっしゃる', '五段・ラ行特殊', '“irassharu”: an honorific “go”'],
    'いく': ['いらっしゃる', '五段・ラ行特殊', '“irassharu”: an honorific “go”'], 'いる': ['いらっしゃる', '五段・ラ行特殊', '“irassharu”: an honorific “be”'],
    '食べる': ['召し上がる', '五段・ラ行', '“meshiagaru”: an honorific “eat”'], '飲む': ['召し上がる', '五段・ラ行', '“meshiagaru”: an honorific “drink”'],
    '見る': ['ご覧になる', '五段・ラ行', '“goran ni naru”: an honorific “see”'], 'する': ['なさる', '五段・ラ行特殊', '“nasaru”: an honorific “do”'],
    'くれる': ['くださる', '五段・ラ行特殊', '“kudasaru”: an honorific “give me”'], '寝る': ['お休みになる', '五段・ラ行', '“oyasumi ni naru”: an honorific “sleep”'],
  };
  const HON_S = {
    '言う': ['仰せられる', '一段', '“ōserareru”: a lord’s “say”'], '来る': ['参られる', '一段', '“mairareru”: an honorific “come”'], 'くる': ['参られる', '一段', '“mairareru”: an honorific “come”'],
    '行く': ['参られる', '一段', '“mairareru”: an honorific “go”'], 'いく': ['参られる', '一段', '“mairareru”: an honorific “go”'], 'いる': ['おられる', '一段', '“orareru”: an honorific “be”'],
    '食べる': ['召し上がる', '五段・ラ行', '“meshiagaru”: an honorific “eat”'], '見る': ['ご覧になる', '五段・ラ行', '“goran ni naru”: an honorific “see”'],
    'する': ['なさる', '五段・ラ行特殊', '“nasaru”: an honorific “do”'], 'くれる': ['くださる', '五段・ラ行特殊', '“kudasaru”: an honorific “give me”'],
  };
  const honorFor = voice => !OPT.gloss ? null : voice.id === 'ojou' && OPT.addr !== 'down' ? HON_O : voice.id === 'samurai' && OPT.addr === 'up' ? HON_S : null;

  // ---------- persona: who is being spoken to ----------
  // up = a lord / superior, down = a servant / junior / child. Peer = the default voice above.
  let OPT = {}, START = false;
  // “your X” to someone above: drop “your” and use the polite prefix where Japanese has one.
  // Fixed phrases: noun + を/が/に + verb. The noun is not replaced by the glossary inside them.
  const IDIOM = { '腹': /^(立てる|立つ|くくる|割る|決める|探る)$/, '手': /^(貸す|焼く|出す|打つ|抜く|入れる|回す|借りる)$/, '顔': /^(立てる|出す|潰す|合わせる)$/,
    '気': /^(付ける|つける|する|使う|配る|遣う|入る|済む)$/, '口': /^(出す|挟む|滑らす|利く|きく)$/, '頭': /^(下げる|冷やす|抱える)$/, '目': /^(通す|離す|つぶる|覚ます)$/ };
  const HONN = { '決断': { all: 'ご決断' }, '親切': { all: 'ご親切' }, '意見': { all: 'ご意見' }, '命令': { all: 'ご命令' }, '家族': { all: 'ご家族' },
    '名前': { all: 'お名前' }, '体': { all: 'お体' }, '考え': { all: 'お考え' }, '言葉': { all: 'お言葉' }, '話': { all: 'お話' }, '手紙': { all: 'お手紙' },
    '馬': { ojou: 'お馬' }, '部屋': { all: 'お部屋' }, '家': { all: 'お屋敷' } };
  const YOU =/^(あなた|君|きみ|お前|おまえ|あんた)$/;
  function imperative(base, type) {
    if (/^サ変/.test(type)) return base.slice(0, -2) + 'せよ';
    if (/^カ変/.test(type)) return (base.startsWith('来') ? '来' : 'こ') + 'い';
    if (/^一段/.test(type)) return base.slice(0, -1) + 'よ';
    const m = type.match(/^五段・(.)行/); if (!m || !ROWS[m[1]] || /特殊/.test(type)) return null;
    return base.slice(0, -1) + ROWS[m[1]][3];
  }
  const UP_S = '“-masuru”: a samurai speaking up to a lord', DOWN_S = 'a samurai talking down to a junior';
  VOICES.samurai.you = { up: ['殿', '“tono”: “my lord”'], down: ['お主', '“onushi”: “you” to a junior'] };
  VOICES.samurai.addr = {
    up(p, ctx) {
      if (p.kind === 'verb') {
        if (p.base === 'ある') return p.pol > 0 ? [p.past ? 'ござりました' : 'ござりまする', UP_S] : [p.past ? 'ござりませなんだ' : 'ござりませぬ', UP_S];
        const iru = p.base === 'いる' && !p.yo, r = iru ? 'おり' : conj(p.base, p.type, 'renyo'); if (r === null) return null;
        // Past to a lord: 〜ましてござる (plain 〜ました had no samurai mark at all).
        // Not in questions: a past question to a lord is mostly about the lord (朝餉はもう食べましたか), where ござる would sound like a report.
        if (p.pol > 0 && p.past && !ctx.q && !p.honor && !/^(なさる|いらっしゃる|おっしゃる|くださる|召し上がる)$/.test(p.base)) return [r + 'ましてござる', p.humble || '“-mashite gozaru”: a samurai reporting to a lord'];
        return [r + (p.pol > 0 ? (p.past ? 'ました' : 'まする') : (p.past ? 'ませなんだ' : 'ませぬ')), p.humble || UP_S];
      }
      if (p.kind === 'adj' || p.kind === 'tai') { if (ctx.mid) return null; if (p.base === 'ない' && p.pol > 0) return [p.past ? 'ござりませなんだ' : 'ござりませぬ', UP_S]; const pl = plain(p, VOICES.samurai.V); return pl && [pl + 'でござりまする', UP_S]; }
      if (p.kind === 'noun') {
        if (p.nda) return ['のでござりまする', UP_S];
        if (p.pol < 0) return [p.past ? 'ではござりませなんだ' : 'ではござりませぬ', UP_S];
        return [p.past ? 'でござりました' : 'でござりまする', UP_S];
      }
      if (p.kind === 'maybe') return ['やもしれませぬ', UP_S];
      if (p.kind === 'must') return ['なければなりませぬ', UP_S];
      if (p.kind === 'guess') return ['でござりましょう', UP_S];
      if (p.kind === 'req' || p.kind === 'give') return ['くださりませ', '“kudasarimase”: a respectful “please”'];
      if (p.kind === 'reqneg') return ['ないでくださりませ', '“kudasarimase”: a respectful “please”'];
      if (p.kind === 'te' || p.kind === 'imper') { const x = te(p.base, p.type); return x && [x + 'くださりませ', '“kudasarimase”: a respectful “please”']; }
      if (p.kind === 'teneg') return [p.mz + 'ないでくださりませ', '“kudasarimase”: a respectful “please”'];
      if (p.kind === 'ask') return ['くださりませぬか', '“kudasarimasenu ka”: a humble “would you…?”'];
      if (p.kind === 'volit') { const h = humbleVolit(p.base, p.type); if (h) return [h, '“mairimashō / itashimashō”: a humble “shall I” to a lord']; const r = conj(p.base, p.type, 'renyo'); return r && [r + 'ましょう', UP_S]; }
      return null;
    },
    // 2026-12-03 (Sho): the voice is the manga / anime / game samurai, so statements end in “de gozaru” to everyone
    // (the base end()), and requests use the same くだされ / 〜されよ as to an equal. Down keeps “must”, and in strong
    // mode the bare command (起こせ / 触れるな).
    down(p, ctx) {
      if (p.kind === 'must') return ['ねばならぬ', DOWN_S];
      if (!OPT.strong) return null;
      if (p.kind === 'te' || p.kind === 'imper') { const x = imperative(p.base, p.type); return x && [x, '“-e!”: a plain command']; }
      if (p.kind === 'teneg') { const b = conj(p.base, p.type, 'base'); return b && [b + 'な', '“-na”: a plain “don’t”']; }
      return null;
    },
    // Peer: the base end() (“de gozaru”). The plain peer speech of 2026-11-26 was replaced on 2026-12-03 (Sho).
  };
  const UP_O = '“-gozaimasu”: the most formal “is”, for someone above her', DOWN_O = '“-wa yo”: a lady setting someone straight';
  VOICES.ojou.you = { up: ['あなた様', '“anata-sama”: a very respectful “you”'] };
  VOICES.ojou.addr = {
    up(p, ctx, voice) {
      // To someone above her she speaks plain keigo; the “-wa” comes back only in the character-heavy style.
      const wa = ctx.q || ctx.mid || !OPT.strong ? '' : 'わ';
      if ((p.kind === 'verb' && p.base !== 'ある') || ((p.kind === 'adj' || p.kind === 'tai') && !(p.base === 'ない' && p.pol > 0))) {
        if (ctx.mid || ctx.q) return null; const po = polite(p); return po && [po + wa, p.humble || (wa ? NOTE.wa : 'polite keigo, no “-wa”, to someone above her')]; }
      if (p.kind === 'noun') {
        if (p.nda) return ['のでございます' + wa, UP_O];
        if (p.pol < 0) return [(p.past ? 'ではございませんでした' : 'ではございません') + wa, UP_O];
        return [(p.past ? 'でございました' : 'でございます') + wa, UP_O];
      }
      if (p.kind === 'verb' && p.base === 'ある') return [(p.pol > 0 ? (p.past ? 'ございました' : 'ございます') : (p.past ? 'ございませんでした' : 'ございません')) + wa, UP_O];
      if (p.kind === 'adj' && p.base === 'ない' && p.pol > 0) return [(p.past ? 'ございませんでした' : 'ございません') + wa, UP_O];
      if (p.kind === 'req' || p.kind === 'give') return ['くださいませ', '“kudasaimase”: a very respectful “please”'];
      if (p.kind === 'reqneg') return ['ないでくださいませ', '“kudasaimase”: a very respectful “please”'];
      if (p.kind === 'te' || p.kind === 'imper') { const x = te(p.base, p.type); return x && [x + 'くださいませ', '“kudasaimase”: a very respectful “please”']; }
      if (p.kind === 'teneg') return [p.mz + 'ないでくださいませ', '“kudasaimase”: a very respectful “please”'];
      if (p.kind === 'ask') return ['いただけませんでしょうか', '“itadakemasen deshō ka”: the most polite “could you…?”'];
      return null;
    },
    down(p, ctx, voice) {
      if (p.kind === 'te' || p.kind === 'imper') {
        const x = te(p.base, p.type); if (!x) return null;
        return OPT.strong ? [x + 'くださいまし', NOTE.masi] : [x + 'ちょうだい', '“chōdai”: a lady’s “do it”']; }
      if (p.kind === 'req' || p.kind === 'give') return ['ちょうだい', '“chōdai”: a lady’s “give me / do it”'];
      if (p.kind === 'reqneg' || p.kind === 'teneg') return [(p.kind === 'teneg' ? p.mz : '') + 'ないでちょうだい', '“chōdai”: a lady’s “give me / do it”'];
      const e = voice.end(p, ctx);
      return e && OPT.excl && !ctx.q && !ctx.mid && /わ$/.test(e[0]) ? [e[0] + 'よ', DOWN_O] : null;
    },
  };

  // ---------- set phrases ----------
  // [regex on the whole sentence without final punctuation, per-voice replacement of the match]
  const PH = [
    { re: /(?:どうも)?(?:本当に)?ありがとう(?:ございま(?:す|した))?(?:ね|よ)?$/, v: { samurai: ['かたじけない', '“katajikenai”: a humble, old-fashioned “thank you”'], ojou: ['感謝いたしますわ', 'a formal, graceful “I thank you”'], professor: ['礼を言うぞ', '“rei o iu zo”: a gruff “you have my thanks”'], cat: ['ありがとにゃ', NOTE.nya] }, comma: true },
    { re: /(?:(?:本当に|大変)?申し訳(?:ありません|ございません|ない)(?:でした)?(?:です)?)$/, v: { keitai: s => s.replace(/申し訳ない$/, '申し訳ありません'), joutai: ['申し訳ない', 'plain apology'], samurai: ['申し訳ござらぬ', '“gozaranu”: a samurai’s formal apology'], ojou: ['申し訳ございませんわ', 'a very formal apology with a ladylike ending'], professor: ['すまんのう', '“suman nō”: an old man’s “sorry”'], cat: ['ごめんにゃ', NOTE.nya] }, comma: true },
    // 遅れてすみません in the polite voice became すみませんです (X27, 2026-12-04): keep the polite apology, make a plain one polite.
    { re: /(?:ごめん(?:なさい|ね)?|すみません(?:でした)?|すまない)$/, v: { keitai: s => /^(ごめん|ごめんね|すまない)$/.test(s) ? 'すみません' : s, joutai: ['ごめん', 'plain apology'], get samurai() { return OPT.strong ? ['申し訳ござらぬ', '“gozaranu”: a samurai’s “sorry” (strong, AU26 2026-12-06)'] : ['申し訳ない', '“mōshiwake nai”: a samurai’s “sorry” (Sho, 2026-12-03)']; }, ojou: ['ごめんあそばせ', '“gomen asobase”: an aristocratic “pardon me”'], professor: ['すまんのう', '“suman nō”: an old man’s “sorry”'], cat: ['ごめんにゃ', NOTE.nya] }, comma: true, pre: true },
    { re: /^(?:理解した|理解しました|分かった|わかった|分かりました|わかりました|了解(?:です|した|しました)?|承知(?:しました|いたしました|した)|かしこまりました)$/, v: { samurai: ['承知いたした', '“shōchi itashita”: a dutiful “understood”'], ojou: ['承知いたしましたわ', 'a gracious “understood”'], professor: ['承知したぞ', 'a firm old man’s “understood”'], cat: ['了解にゃ', NOTE.nya] } },
    { re: /^(?:本当(?:に|ですか|なの|か)?|マジ(?:で)?)$/, q: true, v: { samurai: ['まことか', '“makoto ka”: an old-fashioned “really?”'], ojou: ['本当ですの', '“desu no?”: a ladylike question'], professor: ['本当かの', '“ka no”: an old man’s question'], cat: ['ほんとにゃ', NOTE.nya] } },
    // 新居おめでとうございます in the plain voice stayed polite (O15, 2026-12-04).
    // 明けましておめでとう is one set phrase: 明けまして、まことにめでたい split it (AA15, 2026-12-05).
    { re: /明けましておめでとう(?:ございます)?$/, v: { keitai: () => '明けましておめでとうございます', joutai: ['明けましておめでとう', 'plain New Year greeting'], samurai: ['明けましておめでとうござる', '“gozaru”: a samurai’s New Year greeting'], ojou: ['明けましておめでとうございますわ', NOTE.wa], professor: ['明けましておめでとうじゃ', NOTE.ja], cat: ['あけおめにゃ', NOTE.nya] } },
    // A katakana greeting is not a noun sentence: メリークリスマスです / だ / でござる (AB15, 2026-12-05).
    { re: /(?:メリークリスマス|ハッピーニューイヤー|ハッピーバースデー|ハッピーバースデイ|ハッピーハロウィン)$/, v: { keitai: s => s, joutai: s => s, samurai: s => s + '、めでたき日でござるな', ojou: s => s + '、素敵な日をお過ごしくださいまし', professor: s => s + '、めでたいのう', cat: s => s + 'にゃ' } },
    { re: /おめでとう(?:ございます)?$/, v: { joutai: ['おめでとう', 'plain congratulations'], samurai: ['、まことにめでたい', '“makoto ni medetai”: a samurai’s hearty congratulations'], ojou: ['おめでとうございますわ', NOTE.wa], professor: ['、めでたいのう', '“medetai nō”: an old man’s congratulations'], cat: ['おめでとにゃ', NOTE.nya] } },
    { re: /いいのに(?:な|なあ)?$/, v: { samurai: ['よいものを', '“yoi mono o”: an old-style “if only”'], ojou: ['よろしいのに', 'an elegant “if only”'], professor: ['いいのにのう', '“nō”: an old man’s drawn-out ending'], cat: ['いいのににゃ', NOTE.nya] } },
    { re: /^はじめまして$/, v: { samurai: ['お初にお目にかかる', '“ohatsu ni ome ni kakaru”: a courtly “pleased to meet you”'], ojou: ['お初にお目にかかりますわ', 'a courtly “pleased to meet you” with a ladylike ending'], professor: ['はじめましてじゃな', NOTE.ja], cat: ['はじめましてにゃ', NOTE.nya] } },
    { re: /^またね$/, v: { keitai: ['ではまた', 'a polite “see you”'], samurai: ['いずれまた', '“izure mata”: a formal “until we meet again”'], ojou: ['またお会いしましょうね', 'an elegant “let us meet again”'], professor: ['またのう', '“nō”: an old man’s drawn-out ending'], cat: ['またにゃ', NOTE.nya] } },
    { re: /^こんにちは$/, v: { samurai: ['ご機嫌いかがでござるか', 'a courteous samurai greeting'], ojou: ['ごきげんよう', '“gokigen’yō”: a high-society hello'], professor: ['やあ、こんにちは', 'a genial hello'], cat: ['こんにちはにゃ', NOTE.nya] } },
    // こんばんは、おじいちゃん got です / でござる: the greeting was not in this list (AJ15, 2026-12-05).
    { re: /^こんばんは$/, v: { samurai: ['良き宵でござるな', '“yoki yoi”: a samurai’s “good evening”'], ojou: ['ごきげんよう', '“gokigen’yō”: a high-society “good evening”'], professor: ['やあ、こんばんは', 'a genial “good evening”'], cat: ['こんばんはにゃ', NOTE.nya] } },
    // 敬体 おはよう stayed plain, and the lady had no mark of her own (AI15, 2026-12-05).
    { re: /^おはよう(?:ございます)?$/, v: { keitai: () => 'おはようございます', joutai: ['おはよう', 'plain “good morning”'], samurai: ['おはようでござる', NOTE.gozaru], ojou: ['ごきげんよう', '“gokigen’yō”: a high-society “good morning”'], professor: ['おはようさん', 'a genial “morning”'], cat: ['おはようにゃ', NOTE.nya] } },
    { re: /^おやすみ(?:なさい)?$/, v: { keitai: () => 'おやすみなさい', joutai: ['おやすみ', 'plain “good night”'], samurai: ['ゆるりと休まれよ', 'a warrior’s “rest well”'], ojou: ['おやすみなさいませ', 'an elegant “good night”'], professor: ['ゆっくりお休み', 'a kindly “good night”'], cat: ['おやすみにゃ', NOTE.nya] } },
    // お帰りなさい is a greeting, not an order (お帰ってください, AI46 2026-12-05).
    { re: /^(?:お帰り|おかえり)(?:なさい)?$/, v: { keitai: () => 'お帰りなさい', joutai: ['お帰り', 'plain “welcome home”'], samurai: ['よくぞ戻られた', '“yokuzo modorareta”: a warrior’s “welcome back”'], ojou: ['お帰りなさいませ', 'an elegant “welcome home”'], professor: ['おお、お帰り', 'a kindly “welcome home”'], cat: ['おかえりにゃ', NOTE.nya] } },
    { re: /^(?:さようなら|さよなら|バイバイ)$/, v: { samurai: ['さらばでござる', '“saraba”: a warrior’s farewell'], ojou: ['ごきげんよう', '“gokigen’yō”: a high-society goodbye'], professor: ['さらばじゃ', '“saraba ja”: an old man’s farewell'], cat: ['バイバイにゃ', NOTE.nya] } },
    { re: /^(?:心配しないで(?:ください)?|ご心配なく)$/, v: { samurai: ['案ずるな', '“anzuru na”: an old-style “fear not”'], ojou: ['ご心配なさらないで', 'a gracious “please don’t worry”'], professor: ['心配いらんわい', '“-n wai”: a gruff “no need to worry”'], cat: ['心配しないでにゃ', NOTE.nya] } },
    { re: /^(?:(?:ちょっと|少し)?待って(?:ください)?)$/, v: { samurai: ['しばし待たれよ', '“shibashi matareyo”: a commanding “hold a moment”'], ojou: ['少々お待ちになって', 'an elegant “one moment, please”'], professor: ['ちょいと待っておくれ', 'a folksy “hang on a bit”'], cat: ['ちょっと待ってにゃ', NOTE.nya] } },
    { re: /^はい$/, v: { samurai: ['うむ', '“umu”: a weighty “yes”'], ojou: ['ええ', '“ee”: a soft “yes”'], professor: ['うむ', '“umu”: a weighty “yes”'], cat: ['はいにゃ', NOTE.nya] } },
    { re: /^(?:いいえ|いや)$/, v: { samurai: ['いな', '“ina”: an archaic “no”'], ojou: ['いいえ', null], professor: ['いんや', '“in’ya”: a rustic “nope”'], cat: ['ううんにゃ', NOTE.nya] } },
    { re: /^(?:すごい|素晴らしい|すばらしい|お見事|よくやった|よくできました|お疲れ様)(?:です(?:ね)?|ね)?$/, v: { samurai: ['あっぱれ', '“appare”: a warrior’s “bravo”'], ojou: ['素晴らしいですわ', NOTE.wa], professor: ['見事じゃ', NOTE.ja], cat: ['すごいにゃ', NOTE.nya] } },
  ];
  // Attributive/adjective synonyms that keep the meaning.
  const ADJ = { samurai_old: { '素晴らしい': ['見事な', '“migoto na”: a formal “splendid”'], '美味しい': ['美味なる', '“bimi naru”: literary “delicious”'], 'おいしい': ['美味なる', '“bimi naru”: literary “delicious”'] } };

  // ---------- engine ----------
  const PUNCT = /[。．.！!？?…〜～、」』"”\s]+$/;
  function splitSentences(text) {
    const t = text.replace(/\s+/g, ' ').replace(/([ぁ-んァ-ヶー一-龠々]) (?=[0-9])/g, '$1').replace(/([0-9]) (?=[ぁ-んァ-ヶ一-龠])/g, '$1')
      // 金魚に 毎日 2 回 (AG44, 2026-12-05): a space after a particle is not the end of a sentence.
      .replace(/([をにがはでとものへや]) (?=[ぁ-んァ-ヶ一-龠])/g, '$1').replace(/([ぁ-ん]) (?=[ぁ-んァ-ヶ一-龠])/g, '$1。').replace(/([^\x00-\x7F])\?/g, '$1？').replace(/([^\x00-\x7F])!/g, '$1！').replace(/([。？！])\s+/g, '$1').trim();
    return t.match(/[^。？！]+[。？！]*/g) || [t];
  }
  const OKPART = new Set(['か', 'ね', 'よ', 'な', 'の', 'わ', 'ぞ', 'さ', 'かな']);

  function words(tokens, voice, segs) {
    const W = voice.words, A = ADJ[voice.id] || {};
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i], s = t.surface_form, nx = tokens[i + 1];
      if (nx && W[s + nx.surface_form]) { const r = W[s + nx.surface_form]; segs.push({ t: r, o: s + nx.surface_form, n: voice.wn[r] }); i++; continue; }
      if (A[t.basic_form] && t.pos === '形容詞' && t.conjugated_form === '基本形' && nx && nx.pos === '名詞') { segs.push({ t: A[t.basic_form][0], o: s, n: A[t.basic_form][1], k: OPT.gloss ? 'word' : undefined }); continue; }
      // Strong mode, samurai: the classical attributive -ki before a noun (小さい町 → 小さき町).
      if (OPT.gloss && OPT.strong && voice.id === 'samurai_old' && t.pos === '形容詞' && t.pos_detail_1 === '自立' && t.conjugated_form === '基本形' && /い$/.test(s) && nx && nx.pos === '名詞' && nx.pos_detail_1 !== '非自立') {
        segs.push({ t: s === 'いい' ? 'よき' : s.slice(0, -1) + 'き', o: s, n: '“-ki”: the classical form of an adjective before a noun', k: 'word' }); continue; }
      // Persona layer: who is being spoken to, and the approved glossary (only when the caller asks for it).
      const atStart = START; START = false;
      if (OPT.gloss && nx && nx.surface_form === 'は' && nx.pos === '助詞') {
        // Japanese leaves out “I” as the topic at the start of a line, and “you” when speaking up.
        if (atStart && /^(私|僕|俺|わたし)$/.test(s)) { segs.push({ t: '', o: s + 'は', n: 'left out: Japanese rarely says “I” as the topic', k: 'drop' }); i++; continue; }
        if (OPT.addr === 'up' && YOU.test(s)) { segs.push({ t: '', o: s + 'は', n: 'left out: “you” is not said to someone above you', k: 'you' }); i++; continue; }
      }
      if (OPT.gloss && OPT.addr === 'up' && YOU.test(s) && nx && nx.surface_form === 'の' && tokens[i + 2] && tokens[i + 2].pos === '名詞' && tokens[i + 2].pos_detail_1 !== '非自立') {
        const n2 = tokens[i + 2].surface_form, hp = HONN[n2] && (HONN[n2][voice.id] || HONN[n2].all);
        segs.push({ t: hp || '', o: s + 'の' + (hp ? n2 : ''), n: hp ? '“o- / go-”: “your …” said politely, without “you”' : 'left out: “your” is not said to someone above you', k: 'you' }); i += hp ? 2 : 1; continue;
      }
      if (OPT.gloss && voice.id === 'samurai_old' && s === 'よく' && !(nx && /^(な[いくかけ]|あり)/.test(nx.surface_form))) { segs.push({ t: 'よう', o: s, n: '“yō”: the old spoken form of “yoku” (well)', k: 'word' }); continue; }
      if (OPT.addr && voice.you && voice.you[OPT.addr] && YOU.test(s) && t.pos === '名詞' && !(s === '君' && t.pos_detail_1 === '接尾')) {
        const y = voice.you[OPT.addr]; segs.push({ t: y[0], o: s, n: y[1], k: 'you' }); continue; }
      const g2 = OPT.gloss && nx && OPT.gloss[s + nx.surface_form];
      const g2t = g2 && (Array.isArray(g2.t) ? g2.t[OPT.strong ? 1 : 0] : g2.t); // two-token entries (なん+で) may be strong-only too
      if (g2t) { segs.push({ t: g2t, o: s + nx.surface_form, n: g2.n, k: 'gloss' }); i++; continue; }
      // A noun inside a fixed phrase keeps its plain form (腹を立てる → not お腹を立てる, which reads as “stomach”).
      const idiom = t.idiom; // marked on the whole sentence by markIdioms (the verb may sit outside this slice)
      // 嬢 小さなおお店 (BX19, 2026-12-07): the tokenizer read 小さなお店 as 小さ / なお / 店, so the お was not a token of its own.
      // Look at the end of the token before, not the whole token.
      const gl = OPT.gloss && !idiom && OPT.gloss[s], pv = tokens[i - 1];
      const gt = gl && (Array.isArray(gl.t) ? gl.t[OPT.strong ? 1 : 0] : gl.t);
      if (gt && !(gl.family && OPT.addr === 'up') && gl.pos.test(t.pos + ',' + t.pos_detail_1) && !(gl.notBefore && nx && gl.notBefore.test(nx.surface_form)) && !(pv && (pv.pos === '名詞' || (/^[おご御]$/.test(pv.surface_form) || (/^[おご]/.test(gt) && /お$/.test(pv.surface_form))))) && !(nx && nx.pos === '名詞' && t.pos === '名詞') && !(nx && nx.basic_form === 'する')) {
        segs.push({ t: nx && nx.surface_form === 'に' && /に$/.test(gt) ? gt.slice(0, -1) : gt, o: s, n: gl.n, k: 'gloss' }); continue; }
      const ok = Object.prototype.hasOwnProperty.call(W, s) && (t.pos === '名詞' || t.pos === '副詞' || t.pos === '感動詞') && !(s === '君' && t.pos_detail_1 === '接尾');
      if (ok) { segs.push({ t: W[s], o: s, n: voice.wn[W[s]] }); continue; }
      segs.push({ t: s });
    }
  }
  function body(tokens, voice, segs) {
    // te-kureta style kindness for ojou
    const ts = tokens;
    const hon = honorFor(voice);
    for (let i = 0; i < ts.length; i++) {
      // あなたの言ったこと → あなたのおっしゃったこと
      if (hon && i >= 2 && ts[i].pos === '動詞' && hon[ts[i].basic_form] && YOU.test(ts[i - 2].surface_form) && /^(の|が)$/.test(ts[i - 1].surface_form)) {
        const h = hon[ts[i].basic_form], f = ts[i].conjugated_form, ta = conj(h[0], h[1], 'ta');
        // あなたがくれた地図 → くださいた (AV06, 2026-12-06): an 一段 verb is 連用形 before た / て too, so look at the next token.
        const beforeTa = /^連用形/.test(f) && ts[i + 1] && /^(た|て|たり|ちゃ)$/.test(ts[i + 1].surface_form);
        const nf = f === '基本形' ? h[0] : (/^連用タ接続/.test(f) || beforeTa) && ta ? ta.slice(0, -1) : /^連用形/.test(f) ? conj(h[0], h[1], 'renyo') : null;
        if (nf && OPT.addr === 'up') { words(ts.slice(0, i - 2), voice, segs); segs.push({ t: '', o: ts[i - 2].surface_form + ts[i - 1].surface_form, n: 'left out: the honorific verb already shows who did it', k: 'you' }); }
        else if (nf) words(ts.slice(0, i), voice, segs);
        if (nf) { segs.push({ t: nf, o: ts[i].surface_form, n: h[2], k: 'honor' }); body(ts.slice(i + 1), voice, segs); return; }
      }
      if (voice.id === 'ojou' && ts[i].basic_form === 'くれる' && ts[i + 1] && ts[i + 1].surface_form === 'て') {
        words(ts.slice(0, i), voice, segs); segs.push({ t: 'くださって', o: 'くれて', n: 'honorific “for (doing) …”' }); body(ts.slice(i + 2), voice, segs); return;
      }
      if (voice.V.oru && ts[i].basic_form === 'いる' && ts[i].pos_detail_1 === '非自立' && ts[i].surface_form === 'い' && ts[i + 1] && /^(た|て)$/.test(ts[i + 1].surface_form)) {
        words(ts.slice(0, i), voice, segs); segs.push({ t: 'おっ', o: 'い', n: NOTE.oru }); body(ts.slice(i + 1), voice, segs); return;
      }
      if (voice.V.neg && ts[i].surface_form === 'ない' && ts[i].pos === '助動詞' && ts[i + 1] && ts[i + 1].pos === '名詞' && ts[i - 1] && ts[i - 1].pos === '動詞') {
        const v = ts[i - 1], nb = v.basic_form === 'いる' && !b5(v) ? 'おら' : conj(v.basic_form, v.conjugated_type, 'nu');
        if (nb) { words(ts.slice(0, i - 1), voice, segs); segs.push({ t: nb + voice.V.neg, o: v.surface_form + 'ない', n: voice.V.neg === 'ぬ' ? NOTE.nu : NOTE.n }); body(ts.slice(i + 1), voice, segs); return; }
      }
      if (voice.V.oru && ts[i].basic_form === 'いる' && ts[i].pos_detail_1 === '非自立' && ts[i + 1] && ts[i].conjugated_form === '基本形') {
        words(ts.slice(0, i), voice, segs); segs.push({ t: 'おる', o: ts[i].surface_form, n: NOTE.oru }); body(ts.slice(i + 1), voice, segs); return;
      }
    }
    words(ts, voice, segs);
  }
  const CONJP = new Set(['が', 'けど', 'けれど', 'けれども', 'ので', 'から', 'し']);

  function clause(tokens, voice, ctx, segs) {
    // Split at conjunctive particles; transform earlier clauses in "mid" mode.
    for (let i = tokens.length - 2; i > 0; i--) {
      const t = tokens[i];
      // 乗り遅れたからです (AQ04, 2026-12-06): から + a bare copula ends the sentence as a reason. It is a noun predicate
      // (乗り遅れたから | です), not a clause + です, which made 乗り遅れましたからです and left です in every voice.
      const rest = tokens.slice(i + 1);
      if (t.surface_form === 'から' && rest.length === 1 && /^(です|だ|でした|だった)$/.test(rest[0].surface_form)) continue;
      if (t.pos === '助詞' && t.pos_detail_1 === '接続助詞' && CONJP.has(t.surface_form)) {
        clause(tokens.slice(0, i), voice, { mid: true }, segs);
        if (voice.because && t.surface_form === 'ので') segs.push({ t: voice.because, o: 'ので', n: '“yue”: an old-style “because”' });
        else segs.push({ t: t.surface_form });
        return clause(tokens.slice(i + 1), voice, ctx, segs);
      }
    }
    for (let i = tokens.length - 2; i > 0; i--) {
      if (tokens[i].surface_form === '、' && tokens[i - 1].pos === '助動詞' && /^(ます|です|ん|た)$/.test(tokens[i - 1].surface_form) && /(ます|です|ません|ました|でした)$/.test(S(tokens.slice(0, i)))) {
        clause(tokens.slice(0, i), voice, { mid: true, comma: true }, segs); segs.push({ t: '、' });
        return clause(tokens.slice(i + 1), voice, ctx, segs);
      }
    }
    // 今夜忘れないといいのですが。 (LH35-3, 2026-12-27): a line left hanging on のですが. The clauses before it were split off above.
    // 常体 and 猫 keep the draft's own の or ん: この赤いのですが (the red one) must not become 赤いんだけど.
    if (ctx.hang) {
      const n = tokens.length, no = tokens[n - 3].surface_form;
      body([...tokens.slice(0, n - 3), { ...tokens[n - 3], surface_form: 'の', basic_form: 'の' }], voice, segs); const l = segs[segs.length - 1];
      if (l.t === 'の') segs.pop(); else l.t = l.t.replace(/の$/, '');
      segs.push({ t: HANG[voice.id][0].replace(/^ん/, no), o: no + 'ですが', n: HANG[voice.id][1] }); return true;
    }
    const p = analyze(tokens, !!ctx.q);
    if (!p) { body(tokens, voice, segs); return false; }
    if (ctx.mid && !['verb', 'adj', 'tai', 'noun'].includes(p.kind)) { body(tokens, voice, segs); return false; }
    if (ctx.mid && p.bare) { body(tokens, voice, segs); return false; }
    const FIRST = /^(私|僕|俺|わたし)$/;
    const hasI = tokens.some((t, i) => FIRST.test(t.surface_form) && tokens[i + 1] && /^(は|も|が)$/.test(tokens[i + 1].surface_form)) &&
      tokens.filter((t, i) => t.pos === '助詞' && t.surface_form === 'が' && t.pos_detail_1 === '格助詞').length === 0;
    // Strong mode: when the listener is the subject, the verb becomes honorific (ojou always, samurai only to a superior).
    const hasYou = tokens.some((t, i) => YOU.test(t.surface_form) && tokens[i + 1] && tokens[i + 1].surface_form === 'は'); // が is often inside a relative clause
    const hon = honorFor(voice);
    if (hon && hasYou && !hasI && p.kind === 'verb' && hon[p.base]) { const h = hon[p.base]; p.was = p.base; p.base = h[0]; p.type = h[1]; p.humble = p.honor = h[2]; }
    // Strong mode: the English says “I / We …” and the Japanese left the subject out (no が, no あなたは) → the speaker is the subject.
    // Not when someone else is the topic (彼は行くと言いました reads as “he said”); time words (今日は) are fine.
    const otherTopic = tokens.some((t, i) => t.pos === '名詞' && t.pos_detail_1 !== '副詞可能' && !FIRST.test(t.surface_form) && tokens[i + 1] && tokens[i + 1].surface_form === 'は');
    const selfSubj = OPT.strong && OPT.self && !hasYou && !otherTopic && tokens.filter(t => t.pos === '助詞' && t.surface_form === 'が' && t.pos_detail_1 === '格助詞').length === 0;
    if (voice.humble && !ctx.q && ctx.addr !== 'down' && !p.honor && p.kind === 'verb' && (hasI || selfSubj || p.base === '思う') && voice.humble[p.base]) {
      const hb = voice.humble[p.base]; p.was = p.base; p.base = hb[0]; p.type = hb[1]; p.humble = hb[2];
    }
    let e = null;
    if (ctx.addr && !ctx.mid && voice.addr && voice.addr[ctx.addr]) { e = voice.addr[ctx.addr](p, ctx, voice); if (e) e[2] = 'addr'; }
    if (!e) e = voice.end(p, ctx);
    if (e && p.teru) e[0] = p.teru + e[0];
    if (!e) { body(tokens, voice, segs); return false; }
    if (p.kind === 'maybe' || p.kind === 'guess') {
      const ip = analyze(p.inner);
      if (ip && ip.kind !== 'noun' || (ip && ip.kind === 'noun' && (ip.past || ip.pol < 0))) {
        body(ip.inner, voice, segs);
        let t = plain(ip, voice.V);
        if (t === null) t = ip.orig;
        const dea = voice.id === 'samurai' && p.kind === 'guess' && ip.kind === 'verb' && ctx.addr !== 'up';
        if (dea) segs.push(seg(t + 'で', ip.orig)); else segs.push(seg(t, ip.orig));
        const out = dea ? 'ござろう' : e[0];
        segs.push({ t: out, o: p.orig, n: e[1], k: e[2] });
      } else { body(p.inner, voice, segs); segs.push({ t: e[0], o: p.orig, n: e[1], k: e[2] }); }
      return true;
    }
    if (p.kind === 'noun' && p.nda && voice.id === 'ojou') {
      body(p.inner, voice, segs); segs.push({ t: e[0], o: p.orig, n: e[1], k: e[2] }); return true;
    }
    if (p.kind === 'noun' && p.nda) {
      const ip = analyze(p.inner);
      if (ip && ip.kind !== 'noun') { body(ip.inner, voice, segs); segs.push(seg(plain(ip, voice.V) || ip.orig, ip.orig)); }
      else body(p.inner, voice, segs);
      segs.push({ t: e[0], o: p.orig, n: e[1], k: e[2] }); return true;
    }
    body(p.inner, voice, segs);
    segs.push(seg(e[0], p.orig, e[1], e[2]));
    return true;
  }
  function seg(t, o, n, k) { return t === o ? { t } : { t, o: o || '', n: n || undefined, k: k || undefined }; }

  // The explaining の / ん follows a plain verb or adjective (見つからないんです, 病気なのです). びんです, 田中さんです and 私のです are nouns, and the
  // ん of 行けんです / 知らんのです is the negative.
  const EXPLAIN = (t, k) => k > 0 && /^[のん]$/.test(t[k].surface_form) && t[k].pos !== '助動詞' && /^(動詞|形容詞|助動詞)$/.test(t[k - 1].pos) && /^(基本形|体言接続)$/.test(t[k - 1].conjugated_form) && !/ん$/.test(t[k - 1].surface_form);
  // 明日は行けんです、ありがとう: のじゃ / んだにゃ here would drop the negative. ごちそうさまでした and すみません are set phrases. They stay as drafted.
  const KEEP = (pre, t) => /(?:(?:さま|様)(?:です|でした)|(?:すみません|すいません|申し訳(?:ありません|ございません))(?:でした)?)$/.test(pre) || /(?<!ませ)ん(?:です|でした)$/.test(pre) && !EXPLAIN(t, t.length - (/でした$/.test(pre) ? 3 : 2)) && /^(動詞|形容詞|助動詞)$/.test((t[t.length - (/でした$/.test(pre) ? 4 : 3)] || {}).pos);
  const HANG = { samurai: ['のでござるが', NOTE.gozaru], joutai: ['んだけど', 'plain “-n da kedo”'], professor: ['のじゃが', NOTE.ja], cat: ['んだけどにゃ', NOTE.nya] };
  // The name may come with です: the polite step before this one adds it to names it does not know (鈴木先生です, ユキとベンです).
  const NAME = '(?:[ァ-ヶー・]{2,12}(?:と[ァ-ヶー・]{2,12})?|[^、。！!？?ぁ-ん]{1,8}(?:さん|くん|君|ちゃん|様|先生|博士)|[ァ-ヶー・]{2,12}(?:さん|くん|君|ちゃん|様|先生|博士|おじさん|おばさん)|相棒|友よ|(?:子供|子ども|お前)たち|みんな|みなさん|皆さん|皆|お?[^、。！!？?]{1,4}(?:さん|ちゃん))';
  const PARTING = new RegExp('^((?:.*[^お])?)(?<!出|立ち|巡り|めぐり)(?:お会いし|会い)ましょう、(' + NAME + '(?:、' + NAME + ')*)(?:です)?(?:、([^、。！!？?][^。！!？?]*))?([。！!]?)$');
  function transform(text, voiceId, tokenizer, opts) {
    const voice = VOICES[voiceId]; voice.id = voiceId; OPT = opts || {};
    const out = [];
    const info = [];
    // A request followed by a comma (窓を閉めてください、寒いです) is voiced as its own clause (K44, 2026-12-03).
    const pieces = [];
    // 起きなさい、そうでないと… (AF36, 2026-12-05) too; ごめんなさい / おやすみなさい are greetings, not orders.
    for (const r0 of splitSentences(text)) { const m = r0.match(/^(.+?[てで](?:ください|下さい)|[^、]*?(?<!ごめん|おやすみ|お帰り|おかえり)なさい)、(.+)$/); if (m) { pieces.push([m[1], true], [m[2], false]); continue; }
      // 聞こえない、音楽がうるさすぎる: in the polite voice a whole plain sentence before the comma is voiced as its own clause (X45, 2026-12-04).
      const c = r0.indexOf('、');
      if (voiceId === 'keitai' && c > 0) {
        const ht = tokenizer.tokenize(r0.slice(0, c)), l = ht[ht.length - 1];
        if (l && /^(動詞|形容詞|助動詞)$/.test(l.pos) && l.conjugated_form === '基本形' && !(l.pos === '助動詞' && /^(です|ます|ん)$/.test(l.surface_form))) { pieces.push([r0.slice(0, c), true], [r0.slice(c + 1), false]); continue; }
      }
      pieces.push([r0, false]); }
    // 老博士・猫: 月曜日に会いましょう、エバンスさんじゃ (EN50) / お会いしましょう、ビアンキさん、そして… (FC50), 2026-12-27: the parting line
    // kept its polite ending and the name took the voice's. Say the parting as its own clause and leave the name bare.
    // OPT.voc = the English calls someone by name (pipeline.js), so 会いましょう、日曜日。 is not read as a name.
    if (OPT.voc && (voiceId === 'professor' || voiceId === 'cat')) for (let i = 0; i < pieces.length; i++) {
      const m = pieces[i][0].match(PARTING); if (!m) continue;
      pieces.splice(i, 1, [m[1] + '会いましょう', true], [m[2] + (m[3] ? '' : m[4]), m[3] ? true : pieces[i][1], true], ...(m[3] ? [[m[3] + m[4], pieces[i][1]]] : [])); break;
    }
    for (const [raw, commaAfter, name] of pieces) {
      const pm = raw.match(PUNCT); let punct = pm ? pm[0].trim() : '。';
      let core = pm ? raw.slice(0, raw.length - pm[0].length) : raw;
      let q = /[？?]/.test(punct);
      const segs = []; START = true;
      let done = false;
      if (name) { body(tokenizer.tokenize(core), voice, segs); segs.push({ t: commaAfter ? '、' : punct.replace(/!/g, '！') }); out.push(...segs); info.push({ core, q, done: true }); continue; }
      for (const ph of PH) { // greeting followed by a comma: さようなら、友よ
        const c = core.indexOf('、'); if (c < 1) break;
        // Also a whole phrase before the comma (すみません、お店は… K15, 2026-12-03).
        const g = core.slice(0, c), m0 = !ph.q && g.match(ph.re);
        // 遅れてすみません、… (AO22, 2026-12-06): an apology after a て-clause is still the phrase. 常体 says 遅れてごめん (Sho).
        const tp = ph.pre && m0 && m0.index > 0 && m0.index + m0[0].length === g.length && /[てで]$/.test(g.slice(0, m0.index)) ? g.slice(0, m0.index) : '';
        const m = m0 && (ph.re.source[0] === '^' || (m0.index === 0 && m0[0] === g) || !!tp), rf = m && ph.v[voiceId];
        const rr = typeof rf === 'function' ? [rf(g), null] : rf && tp ? [tp + rf[0], rf[1]] : rf;
        if (m) {
          // ハッピーハロウィン、子供たち！: the noun after the comma is the person spoken to, not a predicate
          // (子供たちです / 子供たちだ, AC15 2026-12-05). Keep it bare and put the voice's added words at the end.
          const rest = core.slice(c + 1), rt = rest && tokenizer.tokenize(rest);
          // おばあちゃん is お (接頭詞・名詞接続) + ばあちゃん, so a noun prefix counts too (AE15, 2026-12-05).
          // Two people joined by と (ママとパパ, AF46 2026-12-05): a parallel と between nouns counts too.
          // おじいさん、おばあさん (AG46, 2026-12-05): two people separated by a comma count as well.
          const and = (t, i) => (t.surface_form === 'と' && t.pos_detail_1 === '並立助詞' || t.surface_form === '、') && i > 0 && i < rt.length - 1 && rt[i - 1].pos === '名詞';
          if (rt && rt.length && rt.every((t, i) => t.pos === '名詞' || (t.pos === '接頭詞' && t.pos_detail_1 === '名詞接続') || and(t, i)) && rt[rt.length - 1].pos === '名詞') {
            // Only a tail that is its own phrase (、めでたき日でござるな) moves to the end. A voice that changes the greeting itself
            // (ゆるりと休まれよ / 明けましておめでとうござる / おやすみなさいませ) says it in place, and a voice with no
            // version keeps the greeting as it is (おやすみ、ママ、パパ！ AH15, AH46 2026-12-05).
            const tail = rr && rr[0].startsWith(g + '、') ? rr[0].slice(g.length) : '';
            // The people spoken to go through the voice's own words (お父さん → 父上 / お父様), with no ending (2026-12-05).
            const who = []; body(rt, voice, who);
            segs.push(!rr || tail || rr[0] === g ? { t: g } : seg(rr[0], g, rr[1]), { t: '、' }, ...(who.length ? who : [{ t: rest }])); if (tail) segs.push(seg(tail, '', rr[1]));
            core = ''; done = true; break;
          }
        }
        if (rr) {
          // ハッピーバースデー、素晴らしい一日を…: the sentence after the comma carries the voice, so the greeting stays bare
          // (not ハッピーバースデー、めでたき日でござるな、素晴らしい一日を…).
          const bare = rr[0].startsWith(g + '、');
          segs.push(bare ? { t: g } : seg(rr[0], g, rr[1]), { t: '、' }); core = core.slice(c + 1); break;
        }
      }
      for (const ph of done ? [] : PH) {
        const m = core.match(ph.re);
        if (!m || (ph.q && !q)) continue;
        const rf = ph.v[voiceId], r = typeof rf === 'function' ? [rf(m[0]), null] : rf;
        if (!r) continue;
        if (m.index > 0) {
          let pre = core.slice(0, m.index).replace(/、$/, '');
          const wo = ph.comma && /を$/.test(pre) && /ありがとう/.test(m[0]);
          if (wo && voiceId !== 'cat') pre = pre.replace(/を$/, voiceId === 'samurai' ? '' : 'に');
          const toks = tokenizer.tokenize(pre), last = toks[toks.length - 1];
          const s1 = [];
          // Read it the way a line of its own is read below (雨が降りました is 降る, not 降りる; a word unknown without its 。).
          const whole = x => { let a = tokenizer.tokenize(x); if (a.some(t => t.word_type === 'UNKNOWN')) { const b = tokenizer.tokenize(x + '。'); if (b.length > 1 && b[b.length - 1].surface_form === '。' && !b.some(t => t.word_type === 'UNKNOWN')) a = b.slice(0, -1); } return markIdioms(fixNegStem(fixReading(a))); };
          // 老博士・猫: お腹いっぱいです、礼を言うぞ (ET42) / 袋は要りません、… (FF08), 2026-12-27: a whole polite sentence before the
          // thanks is voiced as its own clause. The other voices have their own rules for this in persona.js.
          // 猫: それは私のです、ありがとう (mine): her ending for のです is んだにゃ, which loses the の of “mine / the one”. Keep it: あたしのだにゃ.
          const own = voiceId === 'cat' && /ありがとう/.test(m[0]) && core[m.index - 1] === '、' && pre.match(/^(.*の)(です|でした)$/);
          if (own) { body(toks.slice(0, own[2] === 'です' ? -1 : -2), voice, s1); s1.push({ t: own[2] === 'です' ? 'だにゃ' : 'だったにゃ', o: own[2], n: NOTE.nya }); }
          else if (KEEP(pre, toks) || !((voiceId === 'professor' || voiceId === 'cat') && /ありがとう/.test(m[0]) && core[m.index - 1] === '、' && /(?:です|ます|ません|ました|でした)$/.test(pre) && clause(whole(pre), voice, {}, s1))) { s1.length = 0; body(toks, voice, s1); }
          // The polite voice keeps the draft's own apology, so it keeps the draft's comma too (お待たせして申し訳ありません, Q27).
          segs.push(...s1, { t: typeof rf === 'function' ? (core[m.index - 1] === '、' ? '、' : '') : wo && voiceId === 'samurai' ? '、' : ph.comma && last && /[てでり]$/.test(last.surface_form) ? '、' : core[m.index - 1] === '、' ? '、' : '' });
        }
        // 新生活、おめでとう → 新生活、まことにめでたい, not 新生活、、まことにめでたい (R15).
        const prevComma = segs.length && segs[segs.length - 1].t === '、';
        segs.push(seg(m.index > 0 && !prevComma ? r[0] : r[0].replace(/^、/, ''), m[0], r[1])); done = true; break;
      }
      // 今夜忘れないといいのですが。 (LH35-3, 2026-12-27): a line left hanging on のですが had no ending any voice could reach.
      // 敬体 and the lady keep it. A のですが、 in the middle of a line is not touched.
      if (!done && !q && HANG[voiceId] && /[のん]ですが$/.test(core)) {
        const ts = markIdioms(fixNegStem(fixReading(tokenizer.tokenize(core)))), n = ts.length;
        if (n > 3 && EXPLAIN(ts, n - 3)) { clause(ts, voice, { hang: true }, segs); done = true; }
      }
      if (!done) {
        // 熱すぎるかもしれません without its 。 is read as 熱す + ぎるかもしれません (an unknown word, W13).
        // When the bare clause has an unknown word and the clause with 。 has none, use the second reading.
        let raw = tokenizer.tokenize(core);
        if (raw.some(t => t.word_type === 'UNKNOWN')) {
          const t2 = tokenizer.tokenize(core + '。');
          if (t2.length > 1 && t2[t2.length - 1].surface_form === '。' && !t2.slice(0, -1).some(t => t.word_type === 'UNKNOWN')) raw = t2.slice(0, -1);
        }
        let toks = markIdioms(fixNegStem(fixReading(raw)));
        // final particles
        let part = '';
        while (toks.length > 1) {
          const l = toks[toks.length - 1];
          if (l.pos === '助詞' && /終助詞/.test(l.pos_detail_1) && OKPART.has(l.surface_form)) { part = l.surface_form + part; toks = toks.slice(0, -1); }
          else if (q && l.surface_form === 'の' && (l.pos === '名詞' || l.pos === '助詞') && toks.length > 1 && part === '') { part = 'の'; toks = toks.slice(0, -1); }
          else break;
        }
        // Prohibition: 恐れるな is “don't be afraid”, not a final particle. Rewrite as 恐れないで and analyze that.
        if (part === 'な' && !q && toks[toks.length - 1].pos === '動詞' && toks[toks.length - 1].conjugated_form === '基本形') {
          const l = toks[toks.length - 1], mz = conj(l.basic_form, l.basic_form === 'いる' ? '一段' : l.conjugated_type, 'mizen');
          if (mz) { toks = tokenizer.tokenize(S(toks.slice(0, -1)) + mz + 'ないで'); part = ''; }
        }
        if (part.endsWith('か') || part === 'かな') q = true;
        // 寒いですよね？ (CI02, 2026-12-07): a tag question (“isn't it?”) is not a question. With the question ending the voices
        // gave 寒いですか？ and lost the よね. Keep it a statement with its final particle; the ？ stays.
        if (q && /^よ?ね$/.test(part)) q = false;
        // polite request phrased as a question: 〜てくださいね？ stays a request
        const s1 = [];
        const isReq = /(ください|下さい)$/.test(S(toks));
        const no = part === 'の';
        // copula left before の: なの
        if (no && toks.length > 1 && toks[toks.length - 1].surface_form === 'な' && toks[toks.length - 1].pos === '助動詞') toks = toks.slice(0, -1);
        const whCore = core.replace(/^.*(?:何|誰|だれ|どこ|いつ|なぜ|どう|どれ|どの|どんな).*?か(?=知|わか|分か|教え|覚え)/, '');
        const wh = /(何|なに|誰|だれ|どこ|いつ|なぜ|どう|どれ|どの|どんな|いくら|いくつ|どちら|どっち|なんで)/.test(whCore);
        // vocative: 友よ
        const voc = part === 'よ' && toks[toks.length - 1].pos === '名詞';
        const ok = voc ? (body(toks, voice, s1), false) : clause(toks, voice, { q: q && !isReq, no, part, wh, addr: OPT.addr }, s1);
        segs.push(...s1);
        if (!ok) { if (part) segs.push({ t: part }); }
        else if (isReq) { if (part && q) punct = '。'; }
        else if (q) {
          let add = voice.q;
          const lastSeg = segs[segs.length - 1];
          if (voiceId === 'samurai' && no && !/でござる$/.test(lastSeg.t)) add = 'のでござるか';
          if (voiceId === 'samurai' && no && /でござる$/.test(lastSeg.t) && /た/.test(lastSeg.o || '')) add = 'か';
          if (voiceId === 'professor' && /じゃ$/.test(lastSeg.t)) add = '';
          if (voiceId === 'professor' && /じゃった$/.test(lastSeg.t)) add = 'かの';
          if (voiceId === 'professor' && /か$/.test(lastSeg.t)) add = '';
          if (/(かにゃ|かの|ぬか|でしょうか|くださいません)$/.test(lastSeg.t)) add = '';
          if (voiceId === 'keitai' && /くださいません$/.test(lastSeg.t)) add = 'か';
          if (voiceId === 'joutai' && /もらえる$/.test(lastSeg.t)) add = ''; // 貸してもらえる？
          // Plain questions end in の？, not のか？ (終わったの？ / 誰なの？ Sho, 2026-12-04). 行かないか (an invitation) keeps か.
          if (voiceId === 'joutai' && add === 'か' && /の$/.test(lastSeg.t)) add = '';
          // Asking leave or a favor takes no の: 使ってもいい？ / 牛乳をもらえる？ (A42, A06, 2026-12-04). いいの？ reads “is it really OK?”,
          // もらえるの？ “are you able to?”.
          if (voiceId === 'joutai' && !wh && /の$/.test(lastSeg.t) && /([てで]も(いい|よい|よろしい|大丈夫)|もらえる|もらえない|くれる|くれない|できる|できない)の$/.test(segs.slice(-4).map(s => s.t).join(''))) lastSeg.t = lastSeg.t.replace(/の$/, '');
          // 借りてもよろしいですか in plain speech is 借りてもいい？ (AH42, 2026-12-05).
          if (voiceId === 'joutai' && /[てで]もよろしい$/.test(segs.slice(-4).map(s => s.t).join(''))) { const y = [...segs].reverse().find(s => /よろしい$/.test(s.t)); if (y) { if (y.o === undefined) y.o = y.t; y.t = y.t.replace(/よろしい$/, 'いい'); } }
          // A request asked as “can you …?” (半分は持ち運べるの？ AH45, 2026-12-05) takes no の: 持ち運べる？
          if (voiceId === 'joutai' && OPT.req && !wh) { if (add === 'の') add = ''; else if (/の$/.test(lastSeg.t)) lastSeg.t = lastSeg.t.replace(/の$/, ''); }
          // An offer in plain speech: いかがですか → どう？ (紅茶はどう？ Sho, 2026-12-04)
          if (voiceId === 'joutai') { const ik = [...segs].reverse().find(s => s.t); if (ik && /いかが$/.test(ik.t)) { if (ik.o === undefined) ik.o = ik.t; ik.t = ik.t.replace(/いかが$/, 'どう'); add = ''; } }
          // どうですか in plain speech is どう？, not どうなの？ (カレーはどうなの AJ29, 2026-12-05).
          if (voiceId === 'joutai') { const nz = segs.filter(s => s.t), dk = nz[nz.length - 1], dp = nz[nz.length - 2];
            if (dk && /どう(?:なの|な)?$/.test(dk.t)) { dk.t = dk.t.replace(/どう(?:なの|な)?$/, 'どう'); add = ''; }
            else if (dk && dp && /^(?:なの|な)$/.test(dk.t) && /どう$/.test(dp.t)) { if (dk.o === undefined) dk.o = dk.t; dk.t = ''; add = ''; } }
          if (voiceId === 'samurai' && OPT.addr === 'up' && /(まする|ませぬ|ました|ませなんだ|ましょう|ござる)$/.test(lastSeg.t)) add = 'か';
          // “May I / is it all right?” (いいですか): samurai to a lord よろしゅうござりまするか, a lady (strong) よろしくて？ (K11, 2026-12-03)
          if (voiceId === 'samurai' && OPT.addr === 'up' && /(いい|よい|よろしい)でござりまする$/.test(lastSeg.t)) { lastSeg.t = lastSeg.t.replace(/(いい|よい|よろしい)でござりまする$/, 'よろしゅうござりまする'); lastSeg.n = '“yoroshū gozarimasuru”: a samurai asking a lord’s leave'; add = 'か'; }
          if (voiceId === 'ojou' && OPT.strong && /^(いい|よい|よろしい)(です|でございます)?$/.test(lastSeg.t) && /^(いい|よい|よろしい)/.test(lastSeg.o || lastSeg.t)) { if (lastSeg.o === undefined) lastSeg.o = lastSeg.t; lastSeg.t = 'よろしくて'; lastSeg.n = '“yoroshikute?”: a lady’s “may I?”'; lastSeg.k = lastSeg.k || 'vary'; add = ''; }
          if (voiceId === 'samurai' && OPT.addr === 'down' && no && !/でござる$/.test(lastSeg.t)) add = 'のか';
          if (voiceId === 'samurai' && OPT.addr === 'down' && /じゃ$/.test(lastSeg.t) && !(wh && /のじゃ$/.test(lastSeg.t))) { lastSeg.t = lastSeg.t.replace(/じゃ$/, ''); add = 'か'; }
          if (voiceId === 'samurai' && OPT.addr === 'down' && wh && /のじゃ$/.test(lastSeg.t)) add = ''; // なにゆえ…おるのじゃ？
          if (voiceId === 'ojou' && OPT.addr === 'up' && /ございます$/.test(lastSeg.t)) add = 'か';
          if (voiceId === 'ojou' && /でしょう$/.test(lastSeg.t)) add = '';
          if (voiceId === 'ojou' && /ましょう$/.test(lastSeg.t)) add = 'か';
          if (voiceId === 'ojou' && /ましょうかしら$/.test(lastSeg.t)) add = '';
          if (voiceId === 'ojou' && /ません$/.test(lastSeg.t) && !no && !wh) add = 'こと';
          if (voiceId === 'samurai' && OPT.addr === 'peer' && /の(だ|じゃ)$/.test(lastSeg.t)) add = '';
          if (voiceId === 'ojou' && OPT.addr === 'up' && add === 'の') add = 'か';
          if (voiceId === 'ojou' && OPT.strong && OPT.addr !== 'down' && add !== '' && /ました$/.test(lastSeg.t)) { if (lastSeg.o === undefined) { lastSeg.o = lastSeg.t; lastSeg.k = 'vary'; } lastSeg.t =lastSeg.t.replace(/ました$/, 'まして'); lastSeg.n = '“-mashite?”: a lady’s elegant question'; add = ''; }
          if (voiceId === 'professor' && wh && !/じゃ$/.test(lastSeg.t)) add = /じゃった$/.test(lastSeg.t) ? 'かの' : 'のじゃ';
          if (add) segs.push({ t: add, o: part, n: voiceId === 'ojou' ? (add === 'こと' ? '“-masen koto?”: a high-society question' : add === 'か' ? undefined : NOTE.no) : voiceId === 'professor' ? '“ka no”: an old man’s question' : undefined });
          punct = punct.includes('？') || punct.includes('?') ? punct : '？';
        } else if (part) {
          const lastSeg = segs[segs.length - 1];
          let f = voice.fp[part] !== undefined ? voice.fp[part] : '';
          if (voiceId === 'ojou' && f && /わ$/.test(lastSeg.t)) f = f === 'ね' || f === 'よね' ? 'ね' : ''; // ですわよね → ですわね (CI02)
          if (voiceId === 'professor' && f) { if (/わい$/.test(lastSeg.t)) { lastSeg.t = lastSeg.t.replace(/わい$/, ''); } }
          if (/でないぞ?$/.test(lastSeg.t)) f = '';
          if (f && lastSeg.t.endsWith(f)) f = ''; // 冷たいな + ね→な would give 冷たいなな
          if (f) segs.push({ t: f, o: part });
        }
      }
      if (!pm && voiceId) punct = '。';
      if (commaAfter) punct = '、';
      segs.push({ t: punct.replace(/\?/g, '？').replace(/!/g, '！') });
      out.push(...segs);
      info.push({ core, q, done });
    }
    return merge(out);
  }
  // 雪が降ります: the tokenizer reads 降り as 降りる (get off). With weather as the subject it is 降る (fall). (F34, 2026-12-03)
  const WEATHER = /^(雨|雪|雹|霰|みぞれ|霜|灰|大雨|大雪|小雨)$/;
  function markIdioms(ts) {
    for (let i = 0; i + 2 < ts.length; i++) { const r = IDIOM[ts[i].surface_form]; if (r && /^[をがに]$/.test(ts[i + 1].surface_form) && r.test(ts[i + 2].basic_form)) ts[i].idiom = true; }
    return ts;
  }
  function fixNegStem(ts) {
    for (let i = 0; i + 1 < ts.length; i++) { const t = ts[i], n = ts[i + 1];
      if (t.pos === '動詞' && t.conjugated_type === '五段・ラ行' && t.conjugated_form === '体言接続特殊２' && n.basic_form === 'ない' && n.pos === '助動詞') {
        ts[i] = { ...t, surface_form: t.surface_form + 'ら', conjugated_form: '未然形', fixed: t.surface_form }; } }
    return ts;
  }
  // 失くしました: the tokenizer reads 失 + くし (adjective). Join them back into the verb 失くす (K18, 2026-12-03).
  const NAKUSU = { 'し': '連用形', 'す': '基本形', 'さ': '未然形', 'せ': '仮定形' };
  function fixNakusu(ts) {
    const r = [];
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i], n = ts[i + 1], f = n && /^く[しすさせ]$/.test(n.surface_form) && NAKUSU[n.surface_form[1]];
      if (t.surface_form === '失' && f) { r.push({ ...n, surface_form: '失く' + n.surface_form[1], pos: '動詞', pos_detail_1: '自立', basic_form: '失くす', conjugated_type: '五段・サ行', conjugated_form: f }); i++; }
      else r.push(t);
    }
    return r;
  }
  function fixReading(ts) {
    // 芝生がびしょぬれになります: kuromoji reads the whole kana run as one unknown noun, so each voice put a copula
    // after なります (なりますです / なりますだ, BG20, 2026-12-07). Split off に/と + なり/し + ます/ました/ません.
    ts = ts.flatMap(t => {
      const m = t.word_type === 'UNKNOWN' && t.pos === '名詞' && t.surface_form.match(/^(.+?)(?:([にと])(なり)|(し))(ます|ました|ません)$/);
      if (!m) return [t];
      const tok = (s, pos, d1, ct, cf, b) => ({ ...t, word_type: 'KNOWN', surface_form: s, pos, pos_detail_1: d1, pos_detail_2: '*', pos_detail_3: '*', conjugated_type: ct, conjugated_form: cf, basic_form: b, reading: '*', pronunciation: '*' });
      const r = [tok(m[1], '名詞', m[4] ? 'サ変接続' : '一般', '*', '*', m[1])];
      if (m[2]) r.push(tok(m[2], '助詞', '格助詞', '*', '*', m[2]));
      r.push(m[3] ? tok('なり', '動詞', '自立', '五段・ラ行', '連用形', 'なる') : tok('し', '動詞', '自立', 'サ変・スル', '連用形', 'する'));
      if (m[5] === 'ます') r.push(tok('ます', '助動詞', '*', '特殊・マス', '基本形', 'ます'));
      else if (m[5] === 'ました') r.push(tok('まし', '助動詞', '*', '特殊・マス', '連用形', 'ます'), tok('た', '助動詞', '*', '特殊・タ', '基本形', 'た'));
      else r.push(tok('ませ', '助動詞', '*', '特殊・マス', '未然形', 'ます'), tok('ん', '助動詞', '*', '不変化型', '基本形', 'ん'));
      return r;
    });
    ts = fixNakusu(ts);
    // 引っ越したのはいつですか: kuromoji reads いつです as い (居る) + つ + です, so the question word was lost
    // and no voice touched the line (AC49, 2026-12-05). Rejoin い + つ before a copula into the pronoun いつ.
    ts = ts.reduce((a, t, i) => {
      const n = ts[i + 1], nn = ts[i + 2];
      // Also at the end of the clause: 姉の結婚式はいつ？ (AG49, 2026-12-05) — then each voice adds its question ending, as for どこ？.
      if (t.surface_form === 'い' && t.pos === '動詞' && n && n.surface_form === 'つ' && (!nn || /^(です|だ|でしょ|だろ|でし|だっ)$/.test(nn.surface_form))
        && (i === 0 || /^(は|も|が|、)$/.test(ts[i - 1].surface_form))) {
        a.push({ ...t, surface_form: 'いつ', basic_form: 'いつ', reading: 'イツ', pronunciation: 'イツ', pos: '名詞', pos_detail_1: '代名詞', pos_detail_2: '一般', pos_detail_3: '*', conjugated_type: '*', conjugated_form: '*' });
        a.skip = i + 1; return a;
      }
      if (a.skip === i) return a;
      a.push(t); return a;
    }, []);
    // 試験はもう終わりです: kuromoji reads 終わり as the verb 終わる (連用形) + です, and no voice knew the ending
    // (AH31, 2026-12-05). A verb stem straight before a copula is the noun (終わり / 休み / 始まり).
    ts = ts.map((t, i) => t.pos === '動詞' && t.conjugated_form === '連用形' && ts[i + 1] && ts[i + 1].pos === '助動詞' && /^(です|でし|だ|だっ|でしょ|だろ)$/.test(ts[i + 1].surface_form)
      ? { ...t, basic_form: t.surface_form, pos: '名詞', pos_detail_1: '一般', pos_detail_2: '*', pos_detail_3: '*', conjugated_type: '*', conjugated_form: '*' } : t);
    return ts.map((t, i) => t.basic_form === '降りる' && i >= 2 && /^(が|は|も)$/.test(ts[i - 1].surface_form) && WEATHER.test(ts[i - 2].surface_form)
      ? { ...t, basic_form: '降る', conjugated_type: '五段・ラ行' } : t);
  }
  function merge(segs) {
    const r = [];
    for (const s of segs) {
      if (!s.t && s.o === undefined) continue; // a dropped word (t = '') keeps its note
      const l = r[r.length - 1];
      if (s.o === undefined && l && l.o === undefined) l.t += s.t; else r.push({ ...s });
    }
    return r;
  }
  const textOf = segs => segs.map(s => s.t).join('');

  const api = { transform, textOf, VOICES, analyze, splitSentences, conj, te, fixReading };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Voice = api;
})(typeof self !== 'undefined' ? self : this);
