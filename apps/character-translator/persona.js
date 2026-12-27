// Persona layer on top of voice.js: read the English line, apply who-is-spoken-to and an approved glossary,
// add a short interjection for the emotion, and check the result. Every stage is returned separately
// so a bad line can be traced to the stage that broke it.
(function (root) {
  'use strict';
  const Voice = root.Voice || require('./voice.js');

  // ---------- stage 1: the English line ----------
  const EMO = [
    ['angry', /\b(how dare|damn|shut up|that's enough|i hate|hate you|furious|angry|idiot|get out|leave me alone|stop it)\b/],
    ['surprised', /(\?!|!\?)|\b(wow|whoa|no way|seriously|unbelievable|can'?t believe|cannot believe|what happened)\b/],
    ['sad', /\b(miss (you|him|her|them)|sad|lonely|alone|crying|cry|lost|gone|died|dead|heartbroken|tears?)\b/],
    ['happy', /\b(yay|hooray|finally|awesome|wonderful|i love|love it|so happy|glad|excited|can'?t wait|great news)\b/],
  ];
  function readEnglish(en) {
    // “Alright, wash your hands first.” (BE02, 2026-12-07): an interjection before the comma hides the order.
    // “Okay, then grab the blankets.” / “Okay, so grab your coats.” (BX17, BW16, 2026-12-07): so / then after the interjection too.
    const s = en.trim(), low = s.toLowerCase().replace(/[’]/g, "'").replace(/^(oh|ah|well|hey|okay|ok|alright|all right)\s*,\s*((?:and|so|then)\s+)?/, '').replace(/^(everyone|everybody|kids|children|guys|folks)\s*,\s*/, '');
    const q = /\?["')\s]*$/.test(s);
    let act = 'statement';
    if (/\bthank(s| you)\b/.test(low)) act = 'thanks';
    else if (/^(sorry|i'm sorry|i am sorry|my apologies|i apologi[sz]e)\b/.test(low)) act = 'apology';
    else if (/^(please|could you|can you|would you|will you)\b/.test(low) || /\bplease[.!]*$/.test(low)) act = 'request';
    else if (q) act = 'question';
    else if (/^(don't|do not|never|stop|let's|go|come|get|give|take|look|listen|wait|run|be|keep|leave|tell|help|call)\b/.test(low)) act = 'command';
    let emotion = 'calm', cue = null;
    // A cue right after “not / don't” (I'm not angry, don't leave me alone) does not count.
    for (const [e, re] of EMO) { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(low))) if (!/(\bnot|n't)\s+(\w+\s+)?$/.test(low.slice(Math.max(0, m.index - 14), m.index))) { emotion = e; cue = m[0]; break; } if (cue) break; }
    // “After you sweep the porch, please water the flowers.” (AV45, 2026-12-06): the order comes after a time or if clause.
    const sub = low.match(/^(after|before|when|once|as soon as|if|while|until)\b[^,?]+,\s*(.+)$/);
    const imperative = !q && (IMPV.test(low) || (!!sub && IMPV.test(sub[2]))), must = !q && /^you (must|have to|need to)\b/.test(low);
    // “Stop tapping …” is an order too (A40, 2026-12-04). Only the check uses this, not the order repair.
    const stopIng = !q && /^(please\s+)?stop\s+\w+ing\b/.test(low);
    // “Hold the ladder, or it will slip” (AL36, 2026-12-06): the order is in the first clause.
    const orElse = /,\s*or( else)?\b/.test(low);
    // A name in the middle of the line: two or more capitalized words not at the start (Night Owl Express, AY05, 2026-12-06).
    const names = (s.replace(/^\W*\S+/, '').match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/g) || [])
      .filter(n => !/^(New Year|Christmas Eve|Christmas Day|Good Morning|Good Night|Good Evening)$/.test(n)); // Happy New Year (N46, AE46) is not a name
    return { text: s, names, act, question: q, exclaim: /!/.test(s), emotion, cue, you: /\byou(r|rs|rself)?\b/.test(low), imperative, must, stopIng, orElse, thenPromise: /,\s*(and\s+)?then\s+(we|i|you)('ll|\s+will|\s+can)\b/.test(low) };
  }
  // Let the cat in / Let the water drain / Let the bread cool (BJ15・BJ16・BH05・BI13, 2026-12-07): an order, not let's / let me.
  // Not added to ORDER_EN in nanogate.js: the draft's back-translation rarely keeps “let” (Put the cat in), so the order-verb check would misfire.
  const IMPV = /^(please\s+)?let\s+(the|your|my|his|her|our|their|him|them|it)\s+\w+|^(please\s+)?(open|close|sleep|rest|relax|line|shut|carry|wash|bring|take|clean|come|go|wait|listen|look|call|tell|give|sit|stand|eat|drink|put|keep|help|read|write|run|get|make|send|show|try|hold|pass|turn|follow|remember|finish|hurry|buy|find|move|check|answer|watch|leave|be|start|throw|fetch|pick|clear|fill|prepare|cook|feed|lock|unlock|sweep|wake|hide|return|count|light|wipe|fix|tie|fold|pour|dig|boil|mop|polish|stir|soak|tidy|hang|wrap|plug|unplug|rinse|peel|slice|chop|push|pull|lift|grab|vacuum|knock|squeeze|lean|touch|slam|kick|speak|scrub|rub|shake|knead|wear|stay|use|pay|trim|sprinkle|grate|sew|glue|sharpen|fasten|whisk|unwrap|untie|unzip|buckle|tap|rake|bring)\b|^(please\s+)?crack\s+(the|a|an|one|two|three|four|five|\d+|some|all|it|them|these|those|open)\b|^(please\s+)?(slow|calm)\s+down\b|^(please\s+)?cheer\s+up\b|^(please\s+)?(halve|cream|tape|measure|spray|sort|stack|label|scan|roll|flip|melt|chill|season|toss|freeze|paint|draw|water|cut|plant|dust|post|mail|sign|ask|mix|set|change|drop|print|copy|park|pack|ring|charge|heat|cover|dry|save|empty|warm|serve|iron|bake|add|switch|spread|drive|stroke|pet|brush|comb|lower|raise|dim|dice|fry|grill|roast|mash|drain|simmer|marinate|whip|beat|break|prop|grease|wash|do|sift|butter|pop|stick|bung|drizzle|preheat|scatter|zip)\s+(the|a|an|my|your|his|her|our|their|this|that|these|those|it|them|me|him|us|some|all|every|in|on|off|up)\b/; // plug … M31 2026-12-03; keep in step with ORDER_EN in nanogate.js
  // The second group are also nouns (“Water flows downhill.”), so they count as commands only with an object after them.

  // ---------- stage 2a: a request before the comma ----------
  // “Don't cry, I'll find your kite.” → 泣かないで、凧を見つけます: the plain request and the polite end are mixed
  // in the polite voices (L19, N36, O19). When the English clause before the comma is an order, make the Japanese
  // clause before the comma a request: 泣かないでください、… The plain 常体 voice keeps 泣かないで、.
  // Returns { head, rest, done } when the order ends before the comma, else null.
  // done: the Japanese clause before the comma is already a request (急いでください、…).
  function commaOrder(enText, std, tk) {
    // “Oh, never mind, I'll ask someone else.” → ああ、気にしないで、… (BC17, 2026-12-07): an interjection before the
    // first comma on both sides. Skip it on both sides and look at the next clause.
    const ie = enText.match(/^\s*(oh|ah|well|hey|okay|ok|alright|all right)\s*,\s*/i), ij = std.match(/^(ああ|あー|あぁ|あ|おお|おっと|まあ|ねえ|よし|ええと|えっと|オーケー|オッケー|OK|わかった|わかりました|分かった|分かりました)、/);
    if (ie && ij) { const c = commaOrder(enText.slice(ie[0].length), std.slice(ij[0].length), tk); return c && { ...c, head: ij[0] + c.head }; }
    const i = enText.indexOf(','); if (i < 0) return null;
    const head = enText.slice(0, i).trim().toLowerCase().replace(/[’]/g, "'");
    // “Stop shouting, the baby is asleep.” → 叫ぶのはやめて、… is an order before the comma too (AD40, 2026-12-05).
    // “Never mind, I found my keys.” → 気にしないで、鍵を見つけました (BB06, 2026-12-06): never mind is a “don't” too.
    if (!/^(please\s+)?(don't|do not)\s+\w+/.test(head) && !/^(oh,?\s+)?never mind$/.test(head) && !/^(please\s+)?stop\s+\w+ing\b/.test(head) && !/^(please\s+)?mind\s+(the|your|that|those|this|my|out)\b|^(hush|shush|sh+)$/.test(head) && !IMPV.test(head)) return null;
    const m = std.match(/^([^、。？?！!]*?)、(.+)$/);
    if (!m) return null;
    if (/(ください|下さい|なさい|ちょうだい|くれ)$/.test(m[1])) return { head: m[1], rest: m[2], done: true };
    // The translator turned the order before the comma into a condition or a plain verb (2026-12-04):
    // ファンをオンにすると、 (Y36) / 窓を開けると、 (X36) / 何かを食べる、 (Y19) / ロープを持ち、 (R31).
    // The English clause is an order, so the verb goes into the て-form: オンにして、 / 開けて、 / 食べて、 / 持って、.
    if (tk && !/(ないで|て|[んい]で)$/.test(m[1])) {
      const ts = tk.tokenize(m[1]);
      let j = ts.length - 1;
      const to = j > 0 && ts[j].surface_form === 'と' && ts[j].pos === '助詞'; if (to) j--;
      // 門を閉めれば、ヤギは逃げます (AZ31, 2026-12-06): 〜ば before the comma is the same slip as 〜と.
      const ba = !to && j > 0 && ts[j].surface_form === 'ば' && ts[j].pos === '助詞'; if (ba) j--;
      const v = ts[j];
      if (v && v.pos === '動詞' && (ba ? /^仮定/.test(v.conjugated_form) : to ? v.conjugated_form === '基本形' : /^(基本形|連用形)$/.test(v.conjugated_form))) {
        const x = Voice.te(v.basic_form, v.basic_form === 'いる' && !/^い[らりっ]/.test(v.surface_form) ? '一段' : v.conjugated_type);
        if (x) return { head: ts.slice(0, j).map(t => t.surface_form).join('') + x, rest: m[2], done: false, conv: true };
      }
    }
    // 門を閉めると、犬が尽きます (R36): the order is before the comma but not in て-form.
    // Leave the line alone: a request on the verb after the comma (犬が尽きてください) is worse than none.
    // て-form で only follows ん or い (飲んで / 泳いで). 眠っているので / 駅まで / 台所で are not orders (U36).
    if (!/(ないで|て|[んい]で)$/.test(m[1])) return { head: m[1], rest: m[2], done: true };
    return { head: m[1], rest: m[2], done: false };
  }
  function repairFirstClause(enText, std, tk) {
    const c = commaOrder(enText, std, tk);
    return c && !c.done ? c.head + 'ください、' + c.rest : null;
  }

  // ---------- stage 2b: repair a command the translator turned into a statement ----------
  // “Open the window.” → ウィンドウを開きます (“I will open it”). When the English is a command, put the last verb
  // in the -te form so the voice step can make it an order or a request for the chosen listener.
  function repairCommand(en, std, tk, addr) {
    if (!en.imperative && !(en.must && addr === 'down')) return null;
    const body = std.replace(/[。．！!]+$/, '');
    // 鍵をくれ is already an order: make it the request 鍵をください, not 鍵をくれてください (R10).
    if (!/[。！？?]/.test(body) && /[をがに]くれ$/.test(body) && en.imperative) return body.replace(/くれ$/, 'ください') + '。';
    // “Carry the plates carefully, they're heavy.” → プレートは慎重に運びます。重いです。 (BQ20, 2026-12-07): the order is the first
    // of two sentences. Repair that one and keep the reason as it is.
    const dot = body.indexOf('。');
    if (dot > 0 && en.imperative && !en.must && /,/.test(en.text) && !/[！？?]/.test(body.slice(0, dot))) {
      const h = repairCommand(en, body.slice(0, dot) + '。', tk, addr);
      return h ? h + body.slice(dot + 1) + '。' : null;
    }
    // “Keep it down, Grandad is napping.” → おじいちゃんが昼寝をしている (CP32, 2026-12-08): the draft dropped the order and kept only
    // the reason, which has its own subject. Ordering that verb orders the grandfather. Leave it; the check warns.
    // Only for an order with no object (keep it down, hurry up): with an object (Close the door, the cat …, T36) the draft's
    // one clause still holds the order.
    if (en.imperative && /^(please\s+)?(keep it down|keep your voices? down|keep the noise down|pipe down|hush|shush|quiet|hurry(?: up)?|get a move on|calm down|slow down|come on)\s*,\s*(?!you\b|and\b|then\b|please\b|or\b)[^,]*?(\b(is|are|was|were|has|have)\b|'s\b|'re\b)/i.test(String(en.text || '').trim()) && !/、/.test(body) && /[がは]/.test(body)) return null;
    if (/[。！？?]/.test(body) || /(ください|下さい|なさい|ちょうだい|くれ|[てで]|ないで)$/.test(body)) return null;
    // はしごを持っていないと滑ってしまいます: the last verb is the warning (slip), not the order. Leave it, so the check warns.
    if (en.orElse && /(ないと|なければ|なきゃ|と、)/.test(body)) return null;
    const cut = en.must ? body.replace(/なければ(なりません|ならない|ならぬ|いけません|いけない)$/, '') : body;
    if (en.must && cut === body) return null;
    const ts = tk.tokenize(cut);
    let j = ts.length - 1; while (j >= 0 && ts[j].pos === '助動詞') j--;
    const v = ts[j]; if (!v || v.pos !== '動詞' || /^命令/.test(v.conjugated_form)) return null;
    const tail = ts.slice(j + 1).map(t => t.surface_form).join('');
    if (!en.must && !/^(ます|ましょう|う|よう)?$/.test(tail)) return null;
    // “Line up by the door.” → ドアのそばに並んでいます (BL12, 2026-12-07): the order is the act, not the state. 並んでいて → 並んで.
    // Keep / stay / wait / hold … ask for the state, so 〜ていて stays.
    if (!en.must && v.basic_form === 'いる' && v.pos_detail_1 === '非自立' && j >= 1 && /^[てで]$/.test(ts[j - 1].surface_form) && !/^(please\s+)?(keep|stay|wait|hold|remain|be)\b/i.test(en.text.trim()))
      return ts.slice(0, j).map(t => t.surface_form).join('') + '。';
    const x = Voice.te(v.basic_form, v.basic_form === 'いる' && !/^い[らりっ]/.test(v.surface_form) ? '一段' : v.conjugated_type); if (!x) return null;
    return ts.slice(0, j).map(t => t.surface_form).join('') + x + '。';
  }

  // ---------- glossary (proposed: Sho approves or strikes each entry) ----------
  // pos = "品詞,品詞細分類1" of the standard-Japanese token. Single tokens only, never inside a compound noun.
  const N = /^名詞,(一般|サ変接続|副詞可能)$/;
  const GLOSS = {
    samurai: [
      // 2026-12-03 (Sho): the voice is the manga / anime / game samurai, so the old-word list was cut. Only the family words stay.
      ['父', '父上', N, 'a samurai’s respectful “father”'], ['母', '母上', N, 'a samurai’s respectful “mother”'],
      ['お父さん', '父上', N, 'a samurai’s respectful “father”'], ['お母さん', '母上', N, 'a samurai’s respectful “mother”'],
      ['兄', '兄上', N, 'a samurai’s respectful “older brother”'], ['姉', '姉上', N, 'a samurai’s respectful “older sister”'],
      // 2026-12-05 (Sho approved): the child's words for family. おばあさん / お兄さん etc. are left out (also said to strangers).
      ['ママ', '母上', N, 'a samurai’s respectful “mother”'], ['パパ', '父上', N, 'a samurai’s respectful “father”'],
      ['おばあちゃん', '祖母上', N, 'a samurai’s respectful “grandmother”'], ['祖母', '祖母上', N, 'a samurai’s respectful “grandmother”'],
      ['おじいちゃん', '祖父上', N, 'a samurai’s respectful “grandfather”'], ['祖父', '祖父上', N, 'a samurai’s respectful “grandfather”'],
      ['お兄ちゃん', '兄上', N, 'a samurai’s respectful “older brother”'], ['お姉ちゃん', '姉上', N, 'a samurai’s respectful “older sister”'],
    ],
    keitai: [],
    joutai: [],
    ojou: [
      ['茶', 'お茶', N], ['花', 'お花', N], ['料理', 'お料理', N],
      ['王', '王様', N, 'a polite “king”'], ['ゲスト', 'お客様', N, 'a very polite “guest”'], ['ゲート', '門', N, 'a plain word for “a gate”'],
      ['キッチン', '台所', N, 'a plain word for “a kitchen”'], ['米', 'お米', N], ['ランチ', 'お昼', N, '“o-hiru”: a polite “lunch”'], ['昼食', 'お昼', N, '“o-hiru”: a polite “lunch”'], ['馬', 'お馬', N], ['ウィンドウ', '窓', N, '“mado”: a window'],
      ['彼', [null, 'あの方'], /^名詞,代名詞$/, '“ano kata”: a polite “he”'], ['酒', 'お酒', N],
      ['菓子', 'お菓子', N], ['天気', 'お天気', N], ['店', 'お店', N], ['庭', 'お庭', N], ['食事', 'お食事', N], ['夕食', 'お夕食', N],
      ['手紙', 'お手紙', N], ['買い物', 'お買い物', N], ['風呂', 'お風呂', N], ['肉', 'お肉', N], ['魚', 'お魚', N], ['弁当', 'お弁当', N],
      ['散歩', 'お散歩', N], ['仕事', 'お仕事', N], ['腹', 'お腹', N], ['客', 'お客様', N, 'a very polite “guest”'], ['医者', 'お医者様', N, 'a very polite “doctor”'],
      ['父', 'お父様', N, 'a very polite “father”'], ['母', 'お母様', N, 'a very polite “mother”'], ['兄', 'お兄様', N, 'a very polite “older brother”'], ['姉', 'お姉様', N, 'a very polite “older sister”'],
      ['電話', 'お電話', N], ['写真', 'お写真', N], ['約束', 'お約束', N], ['勉強', 'お勉強', N], ['掃除', 'お掃除', N], ['席', 'お席', N], ['車', 'お車', N],
      ['返事', 'お返事', N], ['礼', 'お礼', N], ['土産', 'お土産', N], ['話', 'お話', N], ['手伝い', 'お手伝い', N], ['気持ち', 'お気持ち', N],
      ['祖母', 'お祖母様', N, 'a very polite “grandmother”'], ['祖父', 'お祖父様', N, 'a very polite “grandfather”'],
      // 2026-12-05 (Sho approved): the child's words for family.
      ['ママ', 'お母様', N, 'a very polite “mother”'], ['パパ', 'お父様', N, 'a very polite “father”'],
      ['おばあちゃん', 'おばあ様', N, 'a very polite “grandma”'], ['おじいちゃん', 'おじい様', N, 'a very polite “grandpa”'],
      ['お兄ちゃん', 'お兄様', N, 'a very polite “older brother”'], ['お姉ちゃん', 'お姉様', N, 'a very polite “older sister”'],
      ['とても', '大変', /^副詞/, '“taihen”: a refined “very”'],
      // Strong only (Sho approved all, 2026-12-03): [null, X] leaves restrained mode as it was.
      ['すごく', [null, '大変'], /^(副詞|形容詞,自立)/, '“taihen”: a refined “very”'], ['ちょっと', [null, '少々'], /^副詞/, '“shōshō”: a refined “a little”'],
      ['家', [null, 'お家'], N], ['部屋', [null, 'お部屋'], N], ['水', [null, 'お水'], N], ['皿', [null, 'お皿'], N], ['箸', [null, 'お箸'], N], ['鍋', [null, 'お鍋'], N],
      ['祭り', [null, 'お祭り'], N], ['寺', [null, 'お寺'], N], ['城', [null, 'お城'], N], ['墓', [null, 'お墓'], N], ['化粧', [null, 'お化粧'], N],
      ['友達', [null, 'お友達'], N], ['ドア', [null, '扉'], N, '“tobira”: a refined word for “a door”'],
      // Strong only, second batch (2026-12-03, to bring ojou strong toward 60%).
      ['少し', [null, '少々'], /^副詞/, '“shōshō”: a refined “a little”'], ['なんで', [null, 'どうして'], /^副詞/, '“dōshite”: a softer “why”'],
      ['一緒', [null, 'ご一緒'], N, '“go-issho”: a polite “together”'],
      ['財布', [null, 'お財布'], N], ['野菜', [null, 'お野菜'], N], ['塩', [null, 'お塩'], N], ['砂糖', [null, 'お砂糖'], N], ['湯', [null, 'お湯'], N],
      ['薬', [null, 'お薬'], N], ['寿司', [null, 'お寿司'], N], ['祝い', [null, 'お祝い'], N], ['見舞い', [null, 'お見舞い'], N], ['茶碗', [null, 'お茶碗'], N],
      ['隣', [null, 'お隣'], N], ['隣人', [null, 'お隣さん'], N, '“o-tonari-san”: a friendly-polite “neighbor”'], ['洋服', [null, 'お洋服'], N], ['着物', [null, 'お着物'], N],
      ['人形', [null, 'お人形'], N], ['願い', [null, 'お願い'], N], ['別れ', [null, 'お別れ'], N], ['休み', [null, 'お休み'], N],
      ['男', [null, '殿方'], N, '“tonogata”: a lady’s word for “a gentleman”'], ['彼女', [null, 'あの方'], /^名詞,代名詞$/, '“ano kata”: a polite “she”'],
      ['誰', [null, 'どなた'], /^名詞,代名詞$/, '“donata”: a polite “who”', /^(も|か|でも|一人)$/],
      ['みんな', [null, '皆様'], /^名詞,(一般|代名詞|副詞可能)$/, '“mina-sama”: a very polite “everyone”'], ['皆さん', [null, '皆様'], /^名詞/, '“mina-sama”: a very polite “everyone”'],
    ],
  };
  // Family words get the respectful form only when not speaking up: to a superior you call your own mother 母.
  const FAMILY = /^(父|母|兄|姉|祖父|祖母|お父さん|お母さん)$/;
  // An optional 5th item: the entry is not used before these words (誰も / 誰か stay as they are).
  const glossFor = v => Object.fromEntries((GLOSS[v] || []).map(([w, t, pos, n, notBefore]) => [w, { t, pos, notBefore, family: FAMILY.test(w), n: n || '“o-”: the polite prefix a refined lady puts on everyday things' }]));

  // ---------- emotion: one short interjection at the start ----------
  const INTERJ = {
    // Sho struck the samurai's added sigh and “ēi” (2026-12-03).
    samurai: { surprised: ['なんと', '“nanto”: a samurai’s “what!”'], happy: ['おお', '“ō”: a hearty “oh!”'] },
    keitai: {}, joutai: {},
    ojou: { surprised: ['まあ', '“mā”: a lady’s surprised “oh my”'], angry: ['まったく', '“mattaku”: a lady’s “honestly!”'], happy: ['うふふ', '“ufufu”: a lady’s pleased laugh'], sad: ['ああ', '“ā”: a heavy sigh'] },
  };

  // The translator's own “wow” (うわー) at the start becomes the character's word for it.
  const MT_WOW = /^(うわー|うわあ|うわぁ|わあ|わー|ワオ|わお)/;
  const WOW = { samurai: ['おお', '“ō”: a samurai’s “oh!”'], ojou: ['まあ', '“mā”: a lady’s “oh my”'] };
  function translatorInterjection(segs, voiceId) {
    const s = segs[0], w = WOW[voiceId], m = s && s.o === undefined && s.t.match(MT_WOW);
    if (!m || !w) return segs;
    return [{ t: w[0], o: m[0], n: w[1], k: 'add' }, { t: s.t.slice(m[0].length) }, ...segs.slice(1)];
  }

  // ---------- strong mode: vary the sentence ending ----------
  // The default voice ends almost every sentence the same way (-desu wa / de gozaru). Choose among
  // endings that mean the same thing, by what the sentence is doing: an exclamation, a mood, a remark
  // about the listener, or a second sentence in a row.
  const YOUSEG = s => s.k === 'you' || (s.o && /^(あなた|君|きみ|お前|おまえ|あんた)$/.test(s.o)) || (s.o === undefined && /(あなた|そなた|お主)は/.test(s.t));
  // before: the end of the sentence said just before this one, when the input has several.
  function varyEndings(segs, voiceId, emotion, before) {
    let prev = before || null, you = false, because = false;
    segs = segs.map(s => ({ ...s }));
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i], nx = segs[i + 1];
      // only “you” as the topic of the sentence (あなたは…), not inside an if-clause
      if (YOUSEG(s) && (s.o === undefined || (nx && /^は/.test(nx.t)))) you = true;
      // 蛇口から水が… (XB49, 2026-12-10): から after a noun is “from”, not “because”.
      if (/^(ので|ゆえ)$|ので、?$/.test(s.t) || (/から、?$/.test(s.t) && /[すただいるうくむぶつぬぐ]から、?$/.test((i ? segs[i - 1].t : '') + s.t))) because = true;
      const end = s.o !== undefined && nx && /^[。！？]/.test(nx.t);
      if (end) {
        const excl = nx.t[0] === '！', q = nx.t[0] === '？';
        let r = null;
        if (voiceId === 'ojou' && !q && /わ$/.test(s.t) && !/わよ$/.test(s.t)) {
          if (/いですわ$/.test(s.t) && !/ないですわ$/.test(s.t) && (excl || emotion === 'happy' || emotion === 'surprised')) r = [s.t.replace(/わ$/, 'こと'), '“-desu koto”: a lady’s admiring exclamation'];
          else if (emotion === 'sad') r = [s.t + 'ね', '“-wa ne”: a lady sighing in agreement'];
          // 感謝いたしますのよ！ / おめでとうございますのよ！ (2026-12-10): thanks, congratulations and “understood” are not explanations.
          else if (excl && /(?:感謝いたします|ございます|承知いたしました)わ$/.test(s.t)) r = null;
          else if (excl) r = [s.t.replace(/わ$/, 'のよ'), '“-no yo”: a lady stating it firmly'];
          else if (you) r = [s.t + 'ね', '“-wa ne”: a lady remarking to the listener'];
          else if (because) r = [s.t.replace(/わ$/, 'のよ'), '“-no yo”: a lady explaining why'];
          else if (/ませんわ$/.test(s.t)) r = [s.t.replace(/わ$/, 'の'), '“-masen no”: a soft ladylike “not”'];
          else if (prev && /わ$/.test(prev)) r = [s.t.replace(/わ$/, 'の'), '“-no”: a soft ladylike ending (so not every sentence ends in -wa)'];
        }
        if (voiceId === 'samurai' && !q && /でござる$/.test(s.t)) {
          if (excl) r = [s.t + 'ぞ', '“zo”: a samurai’s emphatic push'];
          else if (emotion === 'happy' || emotion === 'surprised' || emotion === 'sad') r = [s.t + 'な', '“na”: a samurai musing aloud'];
          else if (you) r = [s.t + 'な', '“na”: a samurai remarking to the listener'];
          // 2026-12-03 (Sho): fictional samurai keep ござる; a second ござる in a row or an explanation becomes でござるよ.
          else if (because || (prev && /でござる$/.test(prev))) r = [s.t + 'よ', '“yo”: a samurai telling the listener'];
        }
        if (r) { s.t = r[0]; s.n = r[1]; s.k = s.k || 'vary'; }
        prev = s.t; you = false; because = false;
      } else if (nx && /^[。！？]/.test(nx.t)) { prev = null; you = false; }
    }
    return segs;
  }

  // ---------- stage 4: checks, one viewpoint each ----------
  const FIRST = /^(私|僕|俺|わたし|私たち|私達|僕たち|我々)$/, YOU = /^(あなた|君|きみ|お前|おまえ|あんた)$/;
  // Negative-polite questions (won't you…?) are requests, not negations, on both sides.
  // 行くな (prohibition) counts as one “not”, also before a comma (案ずるな、 L19, 2026-12-03); でござるな does not.
  // くれませんか。 ends with 。 in a draft (AO47, 2026-12-06): a question all the same, so read か。 as か？ first.
  const negs = s => (s.replace(/か。/g, 'か？').replace(/かたじけない|すみません|すまない|すまぬ|申し訳(ない|ありません|ございません|ござらぬ)/g, '').replace(/(?<!ござ)([うくぐすつぬぶむる])な(?=[。！、]|$)/g, '$1ない').replace(/ねばなら(ぬ|ない)/g, 'M').replace(/な(きゃ|くちゃ|ければ(なら|なり|いけ)?(ない|ぬ|ません|ませぬ|ん)?)/g, 'M').replace(/なき(?=[一-龠ぁ-んァ-ヶ])/g, 'ない').replace(/(ない|ません|ませぬ|ぬ|くれる|もらえる|いただける|いただけます)(でしょう)?(か|こと)?(?=[？?])/g, '?').match(/ない|なかっ|ません|ませぬ|ませなんだ|(?<![何な])なんだ|ぬ|ず(?![っかつる])/g) || []).length;
  // An ichidan verb in the -masu form (降り) can also be a godan verb (降る). If the voice changed the form,
  // it committed to the tokenizer's reading, which may be the wrong word (F34: 雪が降ります → 降りるか).
  const IROW = { 'り': 'る', 'き': 'く', 'ぎ': 'ぐ', 'し': 'す', 'ち': 'つ', 'に': 'ぬ', 'び': 'ぶ', 'み': 'む', 'い': 'う' };
  function ambiguous(std, out, tk) {
    const ts = Voice.fixReading(tk.tokenize(std)), r = [];
    ts.forEach((t, i) => {
      const last = t.surface_form.slice(-1), nx = ts[i + 1];
      if (t.pos !== '動詞' || !/^一段/.test(t.conjugated_type) || !/^連用/.test(t.conjugated_form) || !IROW[last] || !nx) return;
      const cand = t.surface_form.slice(0, -1) + IROW[last], c = tk.tokenize(cand);
      if (c.length !== 1 || c[0].pos !== '動詞' || c[0].basic_form !== cand || c[0].word_type !== 'KNOWN' || !/^五段/.test(c[0].conjugated_type)) return;
      if (!out.includes(t.surface_form + nx.surface_form[0])) r.push(t.surface_form + ' read as ' + t.basic_form + ' (could be ' + cand + ')');
    });
    return r;
  }
  // 見えないでござる is a statement, not 〜ないで (AD19 samurai, 2026-12-05).
  const ORDER_JA = /(ください|下さい|くだされ|なさい|ちょうだい|くれ|せよ|れよ|ないで(?!ござ|す|しょ|あ)|ましょう|[てで](?=[、。！!]|$)|お[一-龠]+[ぁ-ん]?(?=[。！!]?$))/; // 注がれよ (N03) / お待ち (P04)
  const KEIGO = /(いた[しすせ]|参[りるらっ]|参られ|申[しすさせ]|いただ|存[じず]|おっしゃ|いらっしゃ|召し上が|ご覧|なさ[るっりれ]|仰せ|おられ)/g;
  function check(en, std, segs, voiceId, tk) {
    const out = Voice.textOf(segs), changed = segs.filter(s => s.o !== undefined && s.t !== s.o), W = Voice.VOICES[voiceId].words;
    const meaning = [];
    // Which gate does the Night Owl Express leave from? → 夜更かしはどの門から出る (AY05, 2026-12-06): the translator turned the name
    // into ordinary words. A kept name shows as katakana or Latin letters; with none in the line, warn (the rules cannot tell what the name was).
    if (en.names && en.names.length && !/[ァ-ヶー]{2,}|[A-Za-z]{2,}/.test(std)) meaning.push('name may have been translated as words: ' + en.names.join(', '));
    // Take your time, there's no rush → 時間をかけて、急いでください (AZ10, 2026-12-06): the draft dropped the “no” and says the opposite.
    // Over 2,500 past lines this fired on AZ10 only (禁止の「〜るな」 and まさか count as a “no”).
    // Long time no see → 久しぶり (BA23): a set phrase whose “no” is not a negative.
    if (/\b(no|not|never|nothing|nobody|none|nowhere|neither|nor|without)\b|n['’]t\b/i.test(en.text.replace(/\b(long time no see|no problem|no worries|no wonder|never mind|no kidding|not bad|not at all)\b/gi, '')) && !/(ない|なく|なかっ|ません|ませぬ|ず[、。に]|ぬ|無|不|非|いいえ|ダメ|だめ|禁止|やめ|なし|まだ|ずに|まさか|[うくぐすつぬぶむる]な(?=[、。！!]|$))/.test(std)) meaning.push('the English says no / not, the translation has no negative');
    if (en.question && !/[？?]/.test(out)) meaning.push(/[？?]/.test(std) ? 'question lost in the voice step' : 'question already lost in translation');
    if (negs(std) !== negs(out)) meaning.push('number of “not” changed: ' + negs(std) + ' → ' + negs(out));
    // An order the translation dropped (Y05 “Take a jacket, …” → 外は風が強いです) cannot be put back by rule: the verb is gone.
    // Say so instead of passing the line as fine (2026-12-04).
    // For “Stop …ing”, 〜のはやめましょう is a suggestion, not the order (A40): ましょう does not count there.
    const oj = x => ORDER_JA.test(en.stopIng ? x.replace(/ましょう/g, '') : x);
    // “Finish your homework, then we'll go to the park.” → 宿題を終えたら、公園に行きます (AR06, 2026-12-06):
    // order + then + a promise is rightly a condition (〜たら / 〜ば). No order is missing.
    const thenPromise = en.thenPromise &&/(たら|れば|えば|けば|せば|てば|めば|べば|ねば|げば)、/.test(std);
    if ((en.imperative || en.stopIng) && !thenPromise && !oj(out)) meaning.push(oj(std) ? 'order lost in the voice step' : 'order already lost in translation');
    const unexplained = changed.filter(s => !s.n && s.k).map(s => s.o + '→' + s.t);
    if (unexplained.length) meaning.push('change without a note: ' + unexplained.join(', '));
    if (tk) for (const a of ambiguous(std, out, tk)) meaning.push('ambiguous reading: ' + a);
    const kinds = changed.map(s => s.k === 'add' ? 'added' : s.k === 'gloss' ? 'glossary' : s.k === 'word' || s.k === 'honor' ? 'word' : s.k === 'you' || (s.o && YOU.test(s.o)) ? 'you' : s.o && FIRST.test(s.o) ? 'I' : s.o && W[s.o] ? 'word' : 'ending');
    // A humble or honorific verb that the standard Japanese did not have (確認します → 確認いたします, 行く → 参る) is a change of
    // the verb, not of the ending, even though it sits in the predicate. くださる is left out: it is mostly a request ending (くださいませ).
    const cnt = x => (x.match(KEIGO) || []).length;
    if (cnt(out) > cnt(std)) kinds.push('verb');
    const tone = out !== std && TONE[voiceId] ? TONE[voiceId].test(out) : false;
    return { meaning, kinds, tone, beyondEnding: kinds.some(k => k !== 'ending' && k !== 'I'), beyondPronouns: kinds.some(k => !/^(ending|I|you)$/.test(k)) };
  }
  // Tone marker (criterion from 2026-12-03, before K50): the line changed and carries at least one mark of the voice
  // (ending, first person, “you”, a set phrase). This is how the character is heard; the glossary is not needed for it.
  const TONE = {
    samurai: /(ござ|まする|ませぬ|ませなんだ|[うよ]うぞ|せよ|くだされ|くださらぬ|くださり|られよ|されよ|ねばならぬ|拙者|我ら|そなた|お主|殿|かたじけな|承知いたした|すまぬ|あっぱれ|案ずるな|いずれまた|さらば|まこと|なにゆえ|ぬ[。！？、]|ぬか|なんだ|うた[。！]|もうた|参る|参りましょう|よろしゅう|申す|いたす|いたした|うむ|いな[。！]|でない[。！])/,
    ojou: /(わ[。！？、]|わね|わよ|ですの|ますの|ませんの|でしたの|ましたの|ですこと|ませんこと|まし[。！]|ませ[。！]|まして[？]|わたくし|ごきげんよう|あそばせ|のよ[。！]|ちょうだい|うふふ|皆様|殿方|よろしくて|参りましょう|いたしましょう)/,
  };

  function slipRide(s, tk) {
    const t = tk.tokenize(s); let out = '', hit = false;
    const RIDE = { 'し': 'り', 'する': 'る', 'して': 'って', 'した': 'った', 'しよ': 'ろ', 'さ': 'ら', 'せ': 'れ' };
    for (let i = 0; i < t.length; i++) {
      const a = t[i], b = t[i + 1];
      if (a.surface_form === '乗' && a.pos === '名詞' && b && b.basic_form === 'する' && RIDE[b.surface_form]) { out += '乗' + RIDE[b.surface_form]; i++; hit = true; continue; }
      out += a.surface_form;
    }
    return hit ? out : s;
  }

  // Draft words that are wrong only in some contexts (2026-12-06, Sho approved the list = word-fix-proposal.md).
  // An entry fires only when the English has the word AND a cue word AND none of the "not" words.
  const WORD_FIX = [
    { en: /\b(fix|fixe[sd]|fixing|repair\w*)\b/i,
      cue: /\b(leak\w*|roof|radios?|cars?|heating|heater|sink|bike|bicycle|tap|faucet|pipe|doors?|locks?|windows?|fences?|clocks?|watch|chairs?|shoes?|tires?|tyres?|engine|toilet|washing machine|lamp|light|fridge|tv|television|phone|stairs?|wall)\b/i,
      not: /\b(program|code|bug|error|typo|mistake|spelling|schedule|report|document|text|settings?|file|website|script|price|date)\b/i,
      ja: [[/修正/g, '修理']] },
    { en: /\bstove\b/i,
      cue: /\b(pan|pot|kettle|boil\w*|cook\w*|oil|burner|soup|simmer|fry\w*|stir|sauce|rice|pasta|eggs?)\b/i,
      not: /\b(wood|warm|room|cold|heat the (house|room))\b/i,
      ja: [[/ストーブ/g, 'コンロ']] },
    { en: /\bdryer\b/i,
      cue: /\b(laundry|clothes|towels?|socks?|sheets?|washing|washer|wash|load|lint|shirts?|jeans)\b/i,
      not: /\b(hair|blow)\b/i,
      ja: [[/ドライヤー/g, '乾燥機']] },
    { en: /\bmail\b/i,
      // “Has the mail come yet?” (AS25, Sho 2026-12-06): mail that comes / arrives / is delivered is the post.
      cue: /\b(mailbox|letters?|postman|mail carrier|package|parcel|stamps?|post office|flyers?|envelopes?|bills?)\b|\bthe mail (has )?(come|came|arrived?|arrives|is here|was delivered|been delivered)\b|\bhas the mail (come|arrived|been)\b/i,
      not: /\b(e-?mail|inbox|send|sent|reply|online|account)\b/i,
      ja: [[/メール/g, '郵便物']] },
    { en: /\bhold\b/i, cue: /\b(baby|child|kid|toddler|infant)\b/i, not: /\bhug\b/i,
      ja: [[/抱きしめる/g, '抱っこする'], [/抱きしめ(?=[てたまな])/g, '抱っこし']] },
    { en: /\bleave\b/i, cue: /\bleave (my|your|the|this|these|our) \w+ (here|there|in|on|at|for)\b/i, not: /\b(alone|on)\b(?=[.!?]?$)/i,
      ja: [[/放置しないで/g, '置かないで'], [/放置しない/g, '置かない'], [/放置して/g, '置いて'], [/放置する/g, '置いておく'], [/放置し/g, '置い']] },
    { en: /\bopens?\b/i, cue: /\bopens? (at|on|from|until|early|late)\b/i, not: /\b(new|branch|first|opened)\b/i,
      ja: [[/開設されます/g, '開きます'], [/開設される/g, '開く'], [/開設されて/g, '開いて']] },
    { en: /\bcast\b/i, cue: /\b(doctor|arm|leg|broken|wrist|ankle|bone|foot)\b/i, not: /\b(movie|film|play|actors?|show)\b/i,
      ja: [[/キャスト/g, 'ギプス']] },
    { en: /\bpaper cranes?\b/i, cue: /./, not: /^$/, ja: [[/紙のクレーン/g, '折り鶴']] },
    // get the car: 手に入れる is “obtain”. “I'll get the car” is going to fetch it, 取ってくる (AR34, Sho 2026-12-06).
    { en: /\bget\b/i, cue: /\b(i'll|i will|let me|i'm going to|i can|go|we'll) (go )?get the (car|bike|truck|van|umbrella|keys|ladder)\b/i, not: /\b(new|another|buy|bought)\b/i,
      ja: [[/手に入れます/g, '取ってきます'], [/手に入れる/g, '取ってくる'], [/手に入れて/g, '取ってきて'], [/手に入れましょう/g, '取ってきましょう']] },
    // rice: ご飯 is cooked rice. Wash / soak / run out of rice is the grain, お米 (AQ46・AQ45, Sho 2026-12-06).
    // Not when the rice is eaten, served or cooked: ご飯を食べる / もっとご飯 (AB29・J49) / ご飯を焦がした (G06) are right.
    { en: /\brice\b/i, cue: /./, not: /\b(eat|eats|ate|eating|eaten|fried|bowl|cooked|serve|served|dinner|lunch|breakfast|curry|balls?|more|burn|burned|burnt|steam|steams|steamed|steaming)\b/i,
      ja: [[/ご飯/g, 'お米']] },
    // cocoa: カカオ is the bean (cacao). A cup of cocoa is ココア (AW06, 2026-12-06; Sho: 3つとも直す). The back-translation reads both as cocoa.
    { en: /\bcocoa\b/i, cue: /./, not: /\b(beans?|trees?|pods?|farms?|plantations?|nibs?)\b/i, ja: [[/カカオ/g, 'ココア']] },
    // 2026-12-07 Sho 承認(候補13件を全部): BC50〜BH50 で見つけた下訳の語の誤り。
    // thanks for the lift: 持ち上げ is lifting a thing. A lift is a ride, 送ってくれて (BE21).
    { en: /\blift\b/i, cue: /\b(thanks|thank you)\b[^.]*\bthe lift\b/i, not: /^$/,
      // 持ち上げてくれてありがとう (BM04, 2026-12-07): the same approved entry, drafted as a て-form.
      // 空港へのエレベーターをありがとう (BN06): the British lift (= elevator), same entry.
      // リフトをありがとう (BO05): the katakana of the word, same entry. リフトしてくれて (BV35) too.
      // Thanks for the lift home → 家に帰ってくれて (BW07, 2026-12-07): “for going home”, same entry.
      ja: [[/への持ち上げを/g, 'まで送ってくれて'], [/持ち上げを/g, '送ってくれて'], [/持ち上げてくれて/g, '送ってくれて'], [/へのエレベーターを/g, 'まで送ってくれて'], [/エレベーターを/g, '送ってくれて'], [/リフトを/g, '送ってくれて'], [/リフトしてくれて/g, '送ってくれて'], [/家に帰ってくれて/g, '家まで送ってくれて']] },
    // thanks for the ride home / back: 家に帰ってくれて is “for going home” (P14・BC06・BD05).
    { en: /\bride\b/i, cue: /\b(thanks|thank you)\b[^.]*\bthe ride (home|back)\b/i, not: /^$/,
      ja: [[/家に帰ってくれて/g, '家まで送ってくれて'], [/戻ってきてくれて/g, '車で送ってくれて']] },
    // blown over / down: 吹き飛ばされ is “blown away”. A ladder or a tree falls, 倒され (BE22・BD14).
    { en: /\b(blown|knocked) (over|down)\b/i, cue: /./, not: /^$/, ja: [[/吹き飛ばされ/g, '倒され']] },
    // feed the chickens: ニワトリを食べさせて is “let someone eat the chickens”. 餌をやって (BE33).
    { en: /\bfeed/i, cue: /\bfeed(s|ing)? the (chickens?|hens?|ducks?|cats?|dogs?|fish|birds?|pigeons?|goats?|horses?|pigs?|rabbits?|sheep|cows?|geese|goose)\b/i, not: /^$/,
      ja: [[/を食べさせて/g, 'に餌をやって']] },
    // feed the ducks bread: アヒルのパンを食べないで is “don't eat the ducks' bread” (BF47).
    { en: /\bfeed/i, cue: /\bfeed the \w+ (bread|crackers|chips|seeds|popcorn|crumbs)\b/i, not: /^$/,
      // Other shapes of the same draft: ガチョウのクラッカーに餌を与えないで (BI05) / アヒルのパンをあげないで (BF47 Nano, used since BI50's gate fix).
      ja: [[/^(.+?)の(パン|クラッカー|チップス?|種|ポップコーン|パンくず)に食べさせないで/, '$1に$2をあげないで'], [/のパンを食べないで/g, 'にパンをやらないで'], [/のパンを食べて/g, 'にパンをやって'],
           [/の([^\s、。をに]{1,8})に餌を与え/g, 'に$1を与え'], [/の([^\s、。をに]{1,8})をあげないで/g, 'に$1をあげないで']] },
    // take the long way home: 長い道のりを家に持ち帰り is “carry the long road home” (BF31).
    { en: /\blong way (home|back)\b/i, cue: /./, not: /^$/, ja: [[/長い道のりを家に持ち帰り/g, '遠回りして家に帰り']] },
    // bring in the laundry: 持ち込んで is “carry into”. Laundry is 取り込んで (BG21).
    { en: /\blaundry\b/i, cue: /\bbring (in the laundry|the laundry in)\b/i, not: /^$/, ja: [[/洗濯物を持ち込/g, '洗濯物を取り込']] },
    // give me a hand with the sofa: ソファで手を貸して is “lend a hand on the sofa” (BG14).
    // 2026-12-07 Sho 承認(glossary-candidates.md 3・9・18): the boxes (BI07 箱を持って手を貸して), the curtains (BJ11), these bags (BK12 バッグを手に取って).
    { en: /\bhand with\b/i, cue: /\bhand with (the|these|those|my|our) (sofa|couch|table|boxes|box|bed|desk|piano|fridge|wardrobe|dresser|curtains|bags?|shopping|groceries)\b/i, not: /^$/,
      ja: [[/([^\s、。]+)で手を貸して/g, '$1を運ぶのを手伝って'], [/([^\s、。]+)を持って手を貸して/g, '$1を運ぶのを手伝って'], [/([^\s、。]+)を手に取って(くれ|もらえ)/g, '$1を運ぶのを手伝って$2']] },
    // was a hit: ヒットしました reads as a sales chart or a blow. A dish that was a hit is 大好評 (BG35).
    { en: /\b(was|were) a (big |huge )?hit\b/i, cue: /./, not: /\b(song|single|movie|film|album|record|ball|car|show|game)\b/i,
      ja: [[/はヒットしました/g, 'は大好評でした'], [/はヒットした/g, 'は大好評だった']] },
    // reach the jar: たどり着く is arriving somewhere. Reaching a thing on a shelf is 手が届く (BH17).
    // 2026-12-07 Sho 承認(4・10): カップに到達できません (BI09) / ライトスイッチに到達できません (BJ13).
    { en: /\breach\b/i, cue: /\breach the (jar|box|shelf|top|cups?|bowls?|lid|bag|book|plates?|tin|can|bottle|light switch|switch|handle|button|glasses|mugs?)\b/i, not: /^$/,
      ja: [[/に到達できません/g, 'に手が届きません'], [/に到達できない/g, 'に手が届かない'], [/に到達できますか/g, 'に手が届きますか'],
[/にたどり着くことができますか/g, 'に手が届きますか'], [/にたどり着くことができる/g, 'に手が届く'],
           [/にたどり着けません/g, 'に手が届きません'], [/にたどり着けない/g, 'に手が届かない'], [/にたどり着けます/g, 'に手が届きます']] },
    // the fence was painted: 描いた is painting a picture. A fence or a wall is 塗った (BH38).
    { en: /\bpaint(ed|s|ing)?\b/i, cue: /\b(fence|wall|walls|door|house|gate|shed|bench|ceiling|deck|boat|porch)\b/i, not: /\b(picture|portrait|landscape|canvas|painting|mural)\b/i,
      // 描かれました (BQ34, 2026-12-07 Sho 承認 49): the passive.
      ja: [[/描かれました/g, '塗られました'], [/描かれた/g, '塗られた'], [/が描いたものです/g, 'が塗りました'],[/描きました/g, '塗りました'], [/描いた/g, '塗った'], [/描いて/g, '塗って']] },
    // minding the shop: お店、気をつけて is “be careful of the shop”. Minding it is 店番 (BH34).
    { en: /\bmind(ing|ed)? the (shop|store|counter|stall)\b/i, cue: /./, not: /^$/,
      ja: [[/のお店、気をつけて/g, 'に店番をして'], [/お?店(のこと)?に?を?気をつけて/g, '店番をして']] },
    // rake the path: 小道をかき集め is “gather up the path”. It is the leaves on it (BH20).
    { en: /\brake\b/i, cue: /\brake the (path|lawn|yard|garden|driveway)\b/i, not: /\brake (up )?the leaves\b/i,
      ja: [[/(小道|芝生|庭|私道)をかき集め/g, '$1の落ち葉をかき集め']] },
    // slow down on the road: ゆっくりして is “take your time / relax”. Driving or riding is スピードを落として (AX25, 2026-12-06; Sho: 3つとも直す).
    { en: /\bslow down\b/i, cue: /\b(road|street|car|drive|driving|driver|deer|curve|corner|bend|speed|school|crossing|bike|cycling|ride|riding|traffic|highway|intersection)\b/i, not: /\b(talk|talking|speak|speaking|eat|eating|breathe|breathing|read|reading)\b/i,
      ja: [[/ゆっくりして(?=ください|下さい|[。、！!]|$)/g, 'スピードを落として'], [/ゆっくりしなさい/g, 'スピードを落としなさい'], [/ゆっくりしろ/g, 'スピードを落とせ']] },
    // ★要確認(Sho 未承認・2026-12-06 AZ08): side entrance → 正面玄関 is the opposite door.
    { en: /\bside (entrance|door)\b/i, cue: /./, not: /\bfront (entrance|door)\b/i,
      ja: [[/正面玄関|正面入口|正面の入り口|正面入り口/g, '横の入り口']] },
    // ★要確認(Sho 未承認・2026-12-06 AZ50; AW50 too): hold the door is to keep it open, not to wait for it.
    { en: /\bhold\b/i, cue: /\bhold (the|that|this|a) (door|gate|ladder)\b/i, not: /^$/,
      // ドアを持って (BJ23, 2026-12-07 Sho 承認 12).
      // ドアを開けてくれませんか (DD02, 2026-12-09): hold the door for me is keeping it open, not opening it.
      ja: [[/(ドア|扉|門)を(?:握|持)ってくれませんか、/g, '$1を押さえてくれませんか？'], [/(ドア|扉|門)を(?:握|持)って/g, '$1を押さえて'], [/(ドア|扉|門)を開けて(?=くれ|もら|いただ|ください)/g, '$1を押さえて'], [/(ドア|扉|門|はしご|梯子)を待って/g, '$1を押さえて'],[/(ドア|扉|門|はしご|梯子)を待ち/g, '$1を押さえ'],
        // 保持 (BB21・BB22, 2026-12-06; Sho「3つとも直す」): a word for data or posture, not for holding a ladder.
        [/保持して/g, '押さえて'], [/保持できます/g, '押さえられます'], [/保持できる/g, '押さえられる'], [/保持する/g, '押さえる'], [/保持し(?=[、ます])/g, '押さえ']] },
    // Thanks for the ride to the station → 駅まで乗車してくれて (BB38, 2026-12-06; Sho 承認): the ride someone gave is 送ってくれて.
    { en: /\bride\b/i, cue: /\b(thanks|thank you) for the ride\b|\b(give|gave|giving) (me|us|him|her|them) a ride\b|\bthe ride (to|home|back)\b/i, not: /\b(bike|horse|roller ?coaster|train|bus)\b/i,
      ja: [[/乗車して(くれ|もらっ|いただ)/g, '送って$1'], [/乗車させて(くれ|もらっ|いただ)/g, '送って$1']] },
    // The kite was caught in the oak tree → カイトは樫の木で捕まりました (BB42, 2026-12-06; Sho 承認): caught on a branch is 引っかかる
    // (捕まる is to be arrested or grabbed); a toy kite is 凧 (カイト reads as a name).
    { en: /\b(caught|stuck)\b/i, cue: /\b(kite|balloon|frisbee|ball|hat|scarf|ribbon)s?\b[^.]*\b(caught|stuck) (in|on)\b/i, not: /^$/,
      ja: [[/([木枝線根])で捕まり/g, '$1に引っかかり'], [/([木枝線根])で捕まっ/g, '$1に引っかかっ'], [/([木枝線根])に捕まり/g, '$1に引っかかり'], [/([木枝線根])に捕まっ/g, '$1に引っかかっ']] },
    { en: /\bkites?\b/i, cue: /./, not: /\b(bird|hawk|eagle|surf\w*|board)\b/i, ja: [[/カイト/g, '凧']] },
    // hold this bag (BA21): 保持して → 持っていて (keep it in your hands for a while).
    { en: /\bhold\b/i, cue: /\bhold (the|that|this|my|your|a) (bag|box|cup|umbrella|coat|jacket|tray|basket|plate|bottle|baby|puppy|kitten|leash)\b/i, not: /^$/,
      ja: [[/保持して/g, '持っていて'], [/保持できます/g, '持っていられます'], [/保持する/g, '持っている']] },

    // ===== 2026-12-07 Sho 承認(glossary-candidates.md の94件を全部): BI50〜BX50 で見つけた下訳の語の誤り。番号 = その一覧の番号。 =====
    // grab (27・34・38・69・82・91): つかむ / 手に取る / 手に入れる is seizing or obtaining. Grabbing a thing to take along is 取って.
    { en: /\bgrab(bing)?\b/i, cue: /\bgrab(bing)? (a|an|the|some|your|my|our|these|those|that|this)\b/i, not: /\b(attention|chance|bite|seat|nap)\b/i,
      ja: [[/ジャケットをつかんで/g, '上着を持って'],                                  // BL23 Grab a jacket, it's chilly.
           [/途中で([^\s、。]+)を手に取りませんか/g, '途中で$1を買ってきてくれませんか'], // BO06 grabbing some bread on your way home
           [/をつかんで/g, 'を取って'], [/をつかみましょう/g, 'を取りましょう'],
           [/を手に入れることができますか/g, 'を取ってきてくれますか'], [/をつかむことができますか/g, 'を取ってきてくれますか']] }, // つかむことができますか (CB07, same approved entry) // BZ07 grab the mail (2026-12-07, same approved entry)
    // A grab order drafted as a statement or a let's: 毛布をつかみます (BX17) / コートを手に入れましょう (BW16).
    { en: /\bgrab\b/i, cue: /^\s*(?:(?:okay|ok|alright|right|so|then|and|now|hey|well)[,\s]+)*grab\b/i, not: /^$/,
      ja: [[/をつかみます/g, 'を取ってください'], [/を手に入れましょう/g, 'を取ってください']] },
    // sleepyhead (46・56): 寝坊して (BQ05) / 眠い頭 (BS47).
    { en: /\bsleepyhead\b/i, cue: /./, not: /^$/, ja: [[/、寝坊して、/g, '、ねぼすけさん、'], [/眠い頭/g, 'ねぼすけ']] },
    // Vocatives (36・60・62・63・64・67・79・88). 不機嫌です / 眠い read as a statement about the speaker.
    { en: /,\s*sweetie\b|\bsweetie\s*,/i, cue: /./, not: /^$/, ja: [[/、かわいい([、。！!]|$)/g, '、かわいい子$1']] },            // BN02・BS01
    { en: /\b(hi|hello|hey|morning|evening|afternoon),?\s+grumpy\b/i, cue: /./, not: /^$/, ja: [[/、不機嫌(です)?([。！!]?)$/, '、ご機嫌ななめさん$2']] }, // BT02
    { en: /,\s*sunshine\s*[,.!?]/i, cue: /./, not: /^$/, ja: [[/、(?:サンシャイン|晴れ|日差し|太陽)([、。！!])/g, '、お日さま$1']] },              // BT09 / 晴れ (CA02, same approved entry)
    { en: /,\s*sleepy\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/、眠い(です)?([。！!]?)$/, '、ねぼすけ$2']] },                // BT48
    { en: /\b(hello|hi|hey|well),?\s+stranger\b/i, cue: /./, not: /^$/, ja: [[/^(こんにちは|やあ|ねえ)、見知らぬ人、/, '久しぶり、'], [/見知らぬ人/g, '久しぶり']] }, // BU03
    { en: /\b(alright|okay|ok|right|morning|good morning|hello|hi|now),?\s+class\b/i, cue: /./, not: /^$/, ja: [[/、クラス、/g, '、みんな、']] }, // BV22
    { en: /,\s*sweetheart\b/i, cue: /./, not: /^$/, ja: [[/、恋人([、。！!]|$)/g, '、あなた$1']] },                          // BX12
    // Things are ある, not いる (6・65・68): 椅子に座っている (BI29) / ソファの上にいる (BT06) / 私道にいる (BU11).
    { en: /\b(jacket|coat|sweater|scarf|bag|shirt|towel|hat|scooter|bike|bicycle|car|umbrella|shoes|boots|book|phone|keys)s?\s+(is|are)\s+(on|in)\s+the\b/i, cue: /./, not: /^$/,
      ja: [[/(椅子|ソファ)に座って/g, '$1に掛かって'], [/(の上|の中|に)いる/g, '$1ある'], [/(の上|の中|に)います/g, '$1あります']] },
    // let the dog out (5): 出させて is causative.
    { en: /\blet the (dog|cat|dogs|cats|puppy|kitten|chickens?) (out|in)\b/i, cue: /./, not: /^$/, ja: [[/を外に出させて/g, 'を外に出して'], [/を中に入れさせて/g, 'を中に入れて']] },
    // dropped off (7): 落とした is “dropped”. Muffins someone dropped off were brought, 届けてくれた (BI36).
    { en: /\bdropped off\b/i, cue: /\b(you|she|he|they|we) dropped off\b/i, not: /^$/, ja: [[/あなたが落とした/g, '届けてくれた'], [/落とした/g, '届けてくれた']] },
    // dried up (8): 枯れる is plants. Puddles dry, 乾く (BI47).
    { en: /\bdried up\b/i, cue: /\b(puddles?|ground|paint|river|stream|pond|clothes|laundry|mud)\b/i, not: /^$/, ja: [[/枯れました/g, '乾きました'], [/枯れた/g, '乾いた'], [/枯れて/g, '乾いて']] },
    // the wasps will find it (11): ハチが見つかります is “wasps will be found” (BJ49).
    { en: /\b(wasps?|bees?|flies|ants) will find it\b/i, cue: /./, not: /^$/, ja: [[/(ハチ|蜂|ハエ|アリ)が見つかります/g, '$1が寄ってきます'], [/(ハチ|蜂|ハエ|アリ)が見つかる/g, '$1が寄ってくる']] },
    // wash up (13): 洗い流す is rinsing away. Whose turn to wash up is the dishes (BJ29). Not “wash up before dinner” (hands).
    { en: /\bwash up\b/i, cue: /\bturn to wash up\b|\bwash up (after|the dishes)\b/i, not: /\b(hands|face|before)\b/i, ja: [[/洗い流すのは誰の番/g, '皿洗いは誰の番'], [/洗い流す/g, '皿洗いをする']] },
    // feed the pony carrots (14): ポニーにんじんは暗くなってから食べさせないで (BJ05).
    { en: /\bfeed the \w+ carrots\b/i, cue: /./, not: /^$/,
      ja: [[/^(ポニー|馬|ウサギ)にんじんは(.+?)食べさせないで/, '$2$1にニンジンをあげないで'], [/(ポニー|馬|ウサギ)にんじん/g, '$1にニンジン']] },
    // step (15・21・54): ステップ / 足元 for a step of the house.
    { en: /\bmind the step\b/i, cue: /./, not: /^$/, ja: [[/出かけるステップに/g, '出るときの段差に'], [/ステップに気をつけて/g, '段差に気をつけて']] },    // BJ17
    { en: /\bon (your|the|my|our) (front )?step\b/i, cue: /\b(spilled|dropped|left)\b/i, not: /^$/, ja: [[/あなたの足元に/g, '玄関の段に'], [/お足元に/g, '玄関の段に']] }, // BK34
    { en: /\bthe step is (loose|broken|wobbly)\b/i, cue: /./, not: /^$/, ja: [[/ステップは緩いです/g, '段がぐらぐらしています'], [/ステップが緩んでいます/g, '段がぐらぐらしています']] }, // BR46
    // it's freezing out (16): それは凍っています is “it is frozen” (BK01).
    { en: /\bit's freezing (out|outside)\b/i, cue: /./, not: /^$/, ja: [[/それは凍っています/g, '外はすごく寒いです']] },
    // let your sister have (17): 持ってもらいましょう (BK03).
    { en: /\blet (your|his|her|my) (sister|brother|friend|cousin) have\b/i, cue: /./, not: /^$/, ja: [[/に([^\s、。]+)を持ってもらいましょう/g, 'に$1を譲ってあげて']] },
    // keep an eye on (19): 注目して is “pay attention to” (BK17).
    { en: /\bkeep(ing)? an eye on\b/i, cue: /./, not: /^$/, ja: [[/に注目していただけませんか/g, 'を見ていていただけませんか'], [/に注目して/g, 'を見ていて']] },
    // チップはすぐに燃えます (CY44, 2026-12-09): “Keep an eye on the X, they burn quickly” lost the keep-an-eye half. The same approved entry (19).
    { en: /^\s*keep an eye on (?:the|your|my) \w+,\s*(?:they|it)(?:'ll| will)? (?:burn|catch|boil over)/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,10}?)は(?:すぐに)?(?:燃え|焦げ)ます([。！!]?)$/, '$1を見ていてください、すぐに焦げます$2'], [/([。、])(?:火傷|やけど)します([。！!]?)$/, '$1焦げます$2'], [/([。、])(?:燃え|焼け)ます([。！!]?)$/, '$1焦げます$2'], [/([。、])燃える([。！!]?)$/, '$1焦げる$2'],
        // カスタードに注目してください。(DD44, 2026-12-09): “it'll catch” dropped; the same approved entry.
        [/^([^、。]{1,10}?)(?:に注目|を見てい|に気をつけ|から目を離さない)で?て?(?:ください)?([。！!]?)$/, '$1を見ていてください、すぐに焦げます$2'], [/([。、])(?:火傷|やけど)する([。！!]?)$/, '$1焦げる$2']] },
    // label the jars (20): ラベルにラベルを付ける (BK42).
    { en: /\blabel the (jars?|boxes|bottles|containers)\b/i, cue: /./, not: /^$/, ja: [[/^瓶を凍結する前に、ラベルにラベルを/, '凍らせる前に、瓶にラベルを'], [/ラベルにラベルを/g, '瓶にラベルを']] },
    // sings to her plants (22): 合わせて歌う is singing along (BL45).
    { en: /\bsings? to (her|his|my|the|their|your) (plants|flowers|cat|dog|baby|garden|chickens)\b/i, cue: /./, not: /^$/, ja: [[/に合わせて歌います/g, 'に歌いかけます'], [/に合わせて歌う/g, 'に歌いかける']] },
    // Did you remember to … (24・74): 覚えていますか asks about memory now. 忘れずに〜しましたか (BL49・BU47).
    { en: /\bdid you remember to\b/i, cue: /./, not: /^$/,
      ja: [[/^(.+?)(買う|やる|あげる|閉める|消す|かける|送る|持ってくる|する|払う|出す)のを覚えていますか([？?])$/,
            (m, a, v, q) => '忘れずに' + a + { 買う: '買い', やる: 'やり', あげる: 'あげ', 閉める: '閉め', 消す: '消し', かける: 'かけ', 送る: '送り', 持ってくる: '持ってき', する: 'し', 払う: '払い', 出す: '出し' }[v] + 'ましたか' + q]] },
    // the bread rose (25): 上がった (BL46).
    { en: /\b(bread|dough|cake|loaf)\b[^.]*\b(rose|risen)\b/i, cue: /./, not: /^$/, ja: [[/が上がった/g, 'が膨らんだ'], [/が上がりました/g, 'が膨らみました']] },
    // fixed by our neighbor (26): 固定された (BL37).
    { en: /\bfixed\b/i, cue: /\b(fence|roof|door|gate|tap|sink|bike|car|chair|window|lock|light|lamp|clock|step|shelf)\b/i, not: /^$/, ja: [[/固定されました/g, '直されました'], [/固定された/g, '直された']] },
    // Mind the gap (28): ギャップに注意 (BM47).
    { en: /\bmind the gap\b/i, cue: /./, not: /^$/, ja: [[/のギャップに注意して/g, 'は足元のすき間に気をつけて'], [/ギャップに注意して/g, 'すき間に気をつけて']] },
    // Have a safe trip (29): 安全な旅行をして (BM50).
    { en: /\bhave a safe (trip|journey|flight)\b/i, cue: /./, not: /^$/, ja: [[/安全な旅(行)?をして/g, '気をつけて行ってきて']] },
    // feed the dog from the table (30): テーブルから食べさせない (BM17).
    { en: /\bfeed the \w+ from the table\b/i, cue: /./, not: /^$/, ja: [[/を(テーブル|食卓)から食べさせないで/g, 'に食卓のものをあげないで']] },
    // Hang up your coat (31): コートを切って (BN09).
    { en: /\bhang up (your|the|my|this|that) (coat|jacket|towel|scarf|shirt)\b/i, cue: /./, not: /^$/, ja: [[/を切って/g, 'を掛けて']] },
    // Draw the blinds (32): ブラインドを描く (BN20).
    { en: /\bdraw the (blinds|curtains)\b/i, cue: /./, not: /^$/, ja: [[/ブラインドを描(くと|いて)/g, 'ブラインドを下ろして'], [/カーテンを描(くと|いて)/g, 'カーテンを閉めて']] },
    // hand me that towel (33): 貸して is “lend” (BN14).
    { en: /\bhand me\b/i, cue: /./, not: /^$/, ja: [[/を貸して/g, 'を取って']] },
    // the floor is uneven (35): 不均一 (BN47).
    { en: /\b(floor|ground|path|road|pavement|sidewalk|lawn) is uneven\b/i, cue: /./, not: /^$/, ja: [[/([がは])不均一です/g, '$1でこぼこです']] },
    // until I call you (37): 電話するまで, when the speaker is in the same place (BO09).
    { en: /\buntil I call you\b/i, cue: /\b(stand|wait|stay|sit)\b/i, not: /\b(phone|ring)\b/i, ja: [[/私があなたに電話するまで/g, '呼ぶまで'], [/あなたに電話するまで/g, '呼ぶまで'], [/電話するまで/g, '呼ぶまで']] },
    // trim the hedge (39): トリミング (BO28).
    { en: /\btrim the (hedge|hedges|bushes|lawn|grass)\b/i, cue: /./, not: /^$/, ja: [[/をトリミングしましょうか/g, 'を刈り込みましょうか'], [/をトリミングして/g, 'を刈り込んで'], [/をトリミングする/g, 'を刈り込む']] },
    // the plate is hot (40): プレート (BO47).
    { en: /\bthe plate is (hot|warm|full|empty|dirty)\b/i, cue: /./, not: /^$/, ja: [[/プレート/g, 'お皿']] },
    // following you (41): フォローしている (BP24).
    { en: /\b(ducks?|dogs?|cats?|geese|goose|kids?|children|puppy|chickens?)\b[^.]*\bfollowing (you|me|us)\b/i, cue: /./, not: /^$/, ja: [[/をフォローしている/g, 'についてくる']] },
    // plug in the kettle (42): 差し込んで (BP16).
    { en: /\bplug in the (kettle|heater|lamp|iron|toaster|fan)\b/i, cue: /./, not: /^$/, ja: [[/を差し込んで/g, 'の電源を入れて']] },
    // race to (43): 駆け寄ろう (BP28).
    { en: /\blet's race (to|you)\b/i, cue: /./, not: /^$/, ja: [[/に駆け寄ろう/g, 'まで競争しよう']] },
    // the beam is low (44): ビーム (BP46).
    { en: /\bbeam\b/i, cue: /\b(head|low|ceiling|roof)\b/i, not: /\b(light|laser|sun)\b/i, ja: [[/ロー\s*ビーム/g, '低い梁'], [/ビーム/g, '梁']] }, // ロー梁 (CK45, 2026-12-08)
    // it's sticky (45): 粘着性があります (BP47).
    { en: /\b(it's|it is|they're|they are) sticky\b/i, cue: /./, not: /^$/, ja: [[/粘着性があります/g, 'べたべたしています']] },
    // turn off the tap (47): タップをオフにすると (BQ16).
    { en: /\bturn off the tap\b/i, cue: /./, not: /^$/, ja: [[/タップをオフに(すると|して)/g, '蛇口を閉めて']] },
    // watering (48): 水をまかせて (BQ30).
    { en: /\bwatering\b/i, cue: /./, not: /^$/, ja: [[/水をまかせてくれて/g, '水をやってくれて']] },
    // hang the washing on the line (51): 線に掛けます (BR19).
    { en: /\bhang the (washing|laundry|clothes)\b/i, cue: /./, not: /^$/, ja: [[/を線に掛け/g, 'を物干しに干し']] },
    // タオルをラインに掛けて乾かします (DE40, 2026-12-09): the same approved entry (51), another thing on the line.
    { en: /\bhang (?:the|your|my|these|those) [a-z ]{1,20}? on the (?:washing )?line\b/i, cue: /./, not: /^$/, ja: [[/をライン(?:に|で)掛けて/g, 'を物干しに干して'], [/をライン(?:に|で)掛け/g, 'を物干しに干し']] },
    // sweep the porch (52): 一掃 (BR21).
    { en: /\bsweep the (porch|floor|path|yard|steps|kitchen|patio)\b/i, cue: /./, not: /^$/, ja: [[/を一掃します/g, 'を掃いてください'], [/を一掃して/g, 'を掃いて']] },
    // where does the ladder go (53): どこに行きますか (BR24).
    { en: /\bwhere does (the|this|that) \w+ (usually )?go\b/i, cue: /./, not: /\b(dog|cat|bus|train|road|path)\b/i, ja: [[/は(通常|いつも)?どこに行きますか/g, 'は$1どこにしまいますか']] },
    // come on in (55): 来てください (BR48).
    { en: /\bcome on in\b/i, cue: /./, not: /^$/, ja: [[/来てください/g, '入ってください']] },
    // the branch is low (57): 支店 (BS46).
    { en: /\bbranch(es)?\b/i, cue: /\b(low|tree|broken|fell|fallen|snapped)\b/i, not: /\b(bank|office|store|shop)\b/i, ja: [[/支店/g, '枝']] },
    // turn down the radio (58): ラジオを下げて (BS19). Turn the TV down (CB41, 2026-12-07): the same approved entry.
    // ラジオを少し下げて (CC41, 2026-12-07): the same approved entry, another draft shape.
    { en: /\bturn (down the (radio|music|tv|television)|the (radio|music|tv|television) down)\b/i, cue: /./, not: /^$/, ja: [[/(ラジオ|テレビ)を下げて/g, '$1の音を小さくして'], [/(ラジオ|テレビ)を少し下げて/g, '$1の音を少し小さくして'], [/(ラジオ|テレビ)の音を下げて/g, '$1の音を小さくして'], [/音楽を下げて/g, '音楽を小さくして']] },
    // you should wear a scarf (61): 着用する必要があります (BS38).
    { en: /\byou should wear a (scarf|hat|coat|jacket|sweater)\b/i, cue: /./, not: /^$/,
      ja: [[/スカーフを着用する必要があります/g, 'スカーフを巻いたほうがいいです'], [/帽子を着用する必要があります/g, '帽子をかぶったほうがいいです'], [/(コート|ジャケット|上着|セーター)を着用する必要があります/g, '$1を着たほうがいいです']] },
    // lock the back door (66): バックドアをロック (BT44).
    { en: /\bback door\b/i, cue: /./, not: /\b(car|software|code|server)\b/i, ja: [[/(バックドア|裏口)をロックする/g, '裏口に鍵をかける'], [/(バックドア|裏口)をロックして/g, '裏口に鍵をかけて'], [/(バックドア|裏口)をロックし/g, '裏口に鍵をかけ'], [/バックドア/g, '裏口']] },
    // the bucket is overflowing (70): あふれ出します (BU15).
    { en: /\bis overflowing\b/i, cue: /./, not: /^$/, ja: [[/があふれ出します/g, 'があふれています']] },
    // don't let the baby near (71): 近くに置かないで (BU22).
    { en: /\bdon't let the (baby|kids?|children|dog|cat|puppy|toddler) near\b/i, cue: /./, not: /^$/, ja: [[/の近くに置かないで/g, 'に近づけないで']] },
    // mailbox (72): メールボックス (BU27).
    { en: /\bmailbox\b/i, cue: /./, not: /\b(e-?mail|inbox|account)\b/i, ja: [[/メールボックス/g, '郵便受け']] },
    // the candles have burned down (73): 焼けました (BU45).
    { en: /\bburn(ed|t) down\b/i, cue: /\bcandles?\b/i, not: /^$/, ja: [[/が焼けました/g, 'が燃え尽きました'], [/が焼けた/g, 'が燃え尽きた']] },
    // So, and (76): それで (BV15).
    { en: /^\s*so,\s*and\b/i, cue: /./, not: /^$/, ja: [[/^それで、/, 'じゃあ、']] },
    // the cold is getting in (77): 寒さが訪れる (BV17).
    { en: /\bthe cold('s| is) getting in\b/i, cue: /./, not: /^$/, ja: [[/寒さが訪れる/g, '冷たい空気が入ってくる'], [/寒さが訪れます/g, '冷たい空気が入ってきます']] },
    // for a second (78): 一瞬 (BV21).
    { en: /\bfor a (second|sec|moment|minute)\b/i, cue: /\b(hold|watch|wait|mind|borrow|keep|look after)\b/i, not: /^$/, ja: [[/一瞬/g, 'ちょっと']] },
    // patience with me (80): 忍耐に感謝 (BV40).
    { en: /\bpatience with me\b/i, cue: /./, not: /^$/, ja: [[/忍耐に感謝します/g, '付き合ってくれて感謝しています']] },
    // too itchy (81): かゆい drops “too” (BV42).
    { en: /\btoo itchy\b/i, cue: /./, not: /^$/, ja: [[/はかゆいです/g, 'はかゆすぎます'], [/はかゆい([。]|$)/g, 'はかゆすぎる$1']] },
    // back to work (83): 仕事に戻ります for an order (BW03).
    { en: /\bback to work\b/i, cue: /^\s*(?:(?:right|okay|ok|alright|now|come on|so)[,\s]+)*(?:(?:team|everyone|everybody|guys|folks|people)[,\s]+)?back to work\b/i, not: /^$/, ja: [[/仕事に戻ります/g, '仕事に戻ってください']] },
    // before you leave (84): あなたが去る前に (BW14).
    { en: /\bbefore you leave\b/i, cue: /./, not: /^$/, ja: [[/あなたが去る前に/g, '出かける前に']] },
    // play some music (85): 演奏 is playing an instrument (BW20).
    { en: /\bplay(ed|ing)? (some|the|this|that) music\b/i, cue: /./, not: /\b(piano|guitar|violin|band|instrument|drums|flute)\b/i,
      ja: [[/音楽を演奏して/g, '音楽をかけて'], [/音楽を演奏する/g, '音楽をかける'], [/音楽を演奏します/g, '音楽をかけます']] },
    // let me fix that (86): 修正させて (BW21).
    { en: /\blet me fix (that|it|this)\b/i, cue: /./, not: /^$/, ja: [[/修正させて/g, '直させて']] },
    // we stayed with (87): 一緒にいました (BW27).
    { en: /\bstayed with (the|my|our|his|her|their)\b/i, cue: /\b(family|grandparents|aunt|uncle|friends|cousins|parents)\b/i, not: /^$/, ja: [[/と一緒にいました/g, 'のところに泊まりました']] },
    // the springs are old (89): 泉 (BX26).
    { en: /\bsprings\b/i, cue: /\b(sofa|couch|bed|mattress|chair|seat)\b/i, not: /^$/, ja: [[/泉/g, 'ばね']] },
    // the baby is napping (90): 昼寝をします (BX03).
    { en: /(?:\bis|'s|’s) napping\b/i, cue: /./, not: /^$/, ja: [[/([はが])昼寝をします/g, '$1昼寝をしています'], [/赤ちゃんの昼寝(です|だ|でござる|ですわ)?([。！!]?)$/, '赤ちゃんが昼寝しています$2']] }, // the baby's napping → 赤ちゃんの昼寝 (CK32, 2026-12-08)
    // let me show you the way (92): 道をお見せしましょう (BX21).
    { en: /\bshow you the way\b/i, cue: /./, not: /^$/, ja: [[/道をお見せしましょう/g, '案内します'], [/道を見せてあげましょう/g, '案内します']] },
    // it made me smile (93): 私を笑顔にしました (BX36).
    { en: /\b(it|that|this) made me smile\b/i, cue: /./, not: /^$/, ja: [[/それは私を笑顔にしました/g, 'うれしくなりました'], [/私を笑顔にしました/g, 'うれしくなりました']] },
    // the milk has gone bad (94): 悪くなった (BX48).
    { en: /\b(milk|meat|fish|eggs?|food|cheese|yogh?urt|chicken|soup) (has|have) gone (bad|off)\b/i, cue: /./, not: /^$/, ja: [[/が悪くなりました/g, 'が腐ってしまいました'], [/が悪くなった/g, 'が腐ってしまった']] },

    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 95〜106 を全部): BY50・BZ50 で見つけた下訳の語の誤り。 =====
    // the kettle is whistling (95) / can you get it (96): 口笛を吹いて・それを手に入れる (BY04).
    { en: /\bkettle\b/i, cue: /\bwhistl/i, not: /^$/,
      ja: [[/やかんは口笛を吹いています/g, 'やかんが鳴っています'], [/口笛を吹い/g, '鳴っ'],
           [/、?あなたはそれを手に入れることができますか/g, '、止めてくれますか'], [/それを手に入れることができますか/g, '止めてくれますか']] },
    // pick up some milk (97): 拾えますか (BY07).
    { en: /\bpick (up )?(some |the )?(milk|bread|eggs|groceries|butter|cheese|coffee|juice|apples|bananas|stamps)\b|\bpick up (some )?\w+ on your way\b/i, cue: /./, not: /^$/,
      // パンを手に取れますか (CA07, 2026-12-07): the same approved entry, another draft shape.
      ja: [[/を拾えますか/g, 'を買ってきてくれますか'], [/を手に取れますか/g, 'を買ってきてくれますか'], [/を手に取って/g, 'を買ってきて'],[/を拾ってもらえますか/g, 'を買ってきてもらえますか'], [/を拾って/g, 'を買ってきて'], [/を拾う/g, 'を買ってくる']] },
    // could use a little pepper (98): 少量のコショウを使用できます (BY11).
    { en: /\bcould use (a little|a bit of|some|more) \w+/i, cue: /\b(stew|soup|sauce|salad|curry|dish|pasta|rice|tea|coffee|cake)\b/i, not: /^$/,
      ja: [[/^(.+?)は(?:少量の|もう少し|もっと)?(.+?)を使用できます/, '$1は$2が少し足りません'], [/^(.+?)は(?:少量の|もう少し|もっと)?(.+?)を使用できる/, '$1は$2が少し足りない'],
           [/^(.+?)は(?:少量の|もう少し|もっと)?(.+?)を使うことができます/, '$1は$2が少し足りません'], [/^(.+?)は(?:少量の|もう少し|もっと)?(.+?)を使うことができる/, '$1は$2が少し足りない']] }, // 使うことができます (CG11, same approved entry)
    // bring the chairs in (99): 持参して (BY26). take the washing in (104): 洗い物をして (BZ26).
    // デッキチェアを持ち込んで (CI26, 2026-12-07): two words before in (deck chairs).
    { en: /\bbring (the (?:\w+ )?\w+ in|in the (?:\w+ )?\w+)\b/i, cue: /\b(chairs?|cushions?|washing|laundry|plants?|table|bikes?|toys|bins?|umbrella)\b/i, not: /^$/,
      // クッションを持ってきて (CA26, 2026-12-07): the same approved entry, another draft shape.
      // 洗濯物を入れて (CC26, 2026-12-07): the same approved entry, another draft shape.
      ja: [[/を持参して/g, 'を取り込んで'], [/を持参する/g, 'を取り込む'], [/を持ってきて/g, 'を取り込んで'], [/(洗濯物|クッション|椅子|植物|鉢植え|自転車)を入れて/g, '$1を取り込んで'], [/を持ち込んで/g, 'を取り込んで']] }, // 持ち込んで (CF26)
    { en: /\btake (the (washing|laundry) in|in the (washing|laundry))\b/i, cue: /./, not: /^$/,
      ja: [[/洗い物をして/g, '洗濯物を取り込んで'], [/洗い物をする/g, '洗濯物を取り込む']] },
    // it's still hot (100): a pan is 熱い, not 暑い (BY45). Only for a thing, not the weather.
    // Not “Drink more water when it's hot” (AH33): the thing has the / this / your before it.
    { en: /\b(?:the|this|that|your|my|our) (pan|pot|plate|dish|tea|soup|coffee|stove|oven|iron|kettle|bath|water|cup|mug|tray|handle)\b[^.]*\b(is|it's|it is|are|they're)( still| very| too)? hot\b/i, cue: /./, not: /\b(weather|day|today|outside|summer|room|sun)\b/i,
      ja: [[/暑い/g, '熱い'], [/暑く/g, '熱く']] },
    // walk me home (101): 家まで歩いてくれて (BY38).
    { en: /\bwalk(ing|ed)? me home\b/i, cue: /./, not: /^$/, ja: [[/家まで歩いてくれて/g, '家まで送ってくれて'], [/家に歩いてくれて/g, '家まで送ってくれて']] },
    // in ten minutes (102): 10分で for an order means “within”. The order is for later, 10分後に (BY22).
    { en: /\bin (\d+|two|three|five|ten|fifteen|twenty|thirty|forty|forty-five|sixty) minutes\b/i, cue: /^\s*(?:please\s+)?(turn|take|check|stir|call|switch|remind|wake|come|put|flip|start)\b/i, not: /^$/,
      ja: [[/(\d+)\s?分で/g, '$1分後に']] },
    // the toast is burning (103): トーストはすぐに燃えます (BZ04).
    { en: /\b(toast|bread|pan|rice|cake|pancakes?|onions?) is burning\b/i, cue: /./, not: /^$/,
      ja: [[/(トースト|パン|ご飯|ケーキ|パンケーキ|玉ねぎ)はすぐに燃えます/g, '$1が焦げています、急いで'], [/(トースト|パン|ご飯|ケーキ|パンケーキ|玉ねぎ)が燃えています/g, '$1が焦げています']] },
    // トーストに気をつけてください。すぐに燃えます (CW44, 2026-12-08): the same approved entry, “it burns quickly”.
    { en: /\b(?:toast|bread|rice|cake|pancakes?|onions?|garlic|nuts|sugar|chips|fries|sausages|bacon|biscuits|cookies)\b[^.]*\b(?:it|they) (?:burns?|catch(?:es)?|goes? black)\b/i, cue: /./, not: /^$/, ja: [[/すぐに燃えます/g, 'すぐに焦げます'], [/すぐに燃える/g, 'すぐに焦げる'], [/簡単にキャッチできます/g, 'すぐに焦げます'], [/簡単にキャッチできる/g, 'すぐに焦げる'], [/簡単に(?:捕まり|引っかかり)ます/g, 'すぐに焦げます']] },
    // sorry for the mess (105): 混乱して (BZ43).
    { en: /\bsorry (for|about) the mess\b/i, cue: /./, not: /^$/, ja: [[/の混乱で(ごめん|すみません|申し訳)/g, 'が散らかっていて$1'], [/混乱して(すみません|ごめん|申し訳)/g, '散らかっていて$1'], // キッチンの混乱で (CB43, same approved entry)
      [/混乱をおかけして/g, '散らかっていて']] },
    // make some more tea (106): お茶をしましょうか (BZ40).
    { en: /\bmake (some |a )?(more |fresh )?(tea|coffee)\b/i, cue: /./, not: /^$/, ja: [[/(お茶|コーヒー)をしましょうか/g, '$1をいれましょうか'], [/(お茶|コーヒー)をしようか/g, '$1をいれようか']] },

    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 107〜116 を全部): CA50・CB50 で見つけた下訳の語の誤り。 =====
    // turn it down, for heat (107): それを下げて (CA04). Not for the volume: needs a cooking word.
    { en: /\bturn (it|the heat|the stove|the gas) down\b|\bturn down the (heat|stove|gas)\b/i, cue: /\b(rice|pot|pan|soup|sauce|boil\w*|stove|heat|gas|milk|water|stew|pasta)\b/i, not: /\b(music|radio|tv|television|volume|sound)\b/i,
      ja: [[/それを下げて/g, '火を弱めて'], [/(火|熱)を下げて/g, '火を弱めて']] },
    // your collar (108): 首輪 (CA15). Not for a pet's collar.
    { en: /\bcollar\b/i, cue: /./, not: /\b(dog|cat|pet|puppy|kitten|flea|leash)\b/i, ja: [[/首輪/g, '襟']] },
    // Shh (109): へー (CA32).
    { en: /^\s*shh+\b/i, cue: /./, not: /^$/, ja: [[/^(?:へー|へえ|シー|しー|しーん|シーン)[、,]\s*/, 'しーっ、']] },
    // good luck with the move (110): 移動 (CA48).
    { en: /\b(luck|help|helping|helped|tired|done|finished) (with|after|from) the move\b|\bthe move (go|went|is|was)\b/i, cue: /./, not: /^$/, ja: [[/移動/g, '引っ越し']] },
    // drop by anytime (111): 立ち寄ると (CA30).
    { en: /\bdrop (by|in|round|over)\b/i, cue: /./, not: /^$/, ja: [[/立ち寄ると、/g, '立ち寄ってください。'], [/立ち寄ると。/g, '立ち寄ってください。']] },
    // sorry for the noise (112): 騒音で (CA43).
    { en: /\bsorry (for|about) (the|all the) noise\b/i, cue: /./, not: /^$/, ja: [[/の騒音で(ごめん|すみません|申し訳)/g, 'はうるさくして$1'], [/騒音で(ごめん|すみません|申し訳)/g, 'うるさくして$1'], [/騒音をおかけして/g, 'うるさくして']] },
    // reach me the flour (113): 私に連絡して (CB03).
    { en: /\breach me (the|that|those|my|your|a|some)\b/i, cue: /./, not: /^$/, ja: [[/を(?:私に)?連絡して/g, 'を取って'], [/を(?:私に)?連絡する/g, 'を取る']] },
    // behave yourselves (114): 自分の振る舞いをして (CB50).
    { en: /\bbehave (yourself|yourselves)\b/i, cue: /./, not: /^$/, ja: [[/自分の振る舞いをして/g, 'いい子にして'], [/自分の振る舞いをする/g, 'いい子にする']] },
    // boiling over (115): 沸騰しています (CB04).
    { en: /\bboil(?:ing|s|ed)? over\b/i, cue: /./, not: /^$/, ja: [[/が沸騰しようとして(い|お)/g, 'が吹きこぼれそうになって$1'], // about to boil over: 沸騰しようとして (CC04, same approved entry)
      [/が沸騰して(い|お)/g, 'が吹きこぼれて$1'], [/は沸騰して(い|お)/g, 'が吹きこぼれて$1']] },
    // Form rule (the same draft shape twice: CB07 grab / CC07 get, 2026-12-07): “can you get / pick up / buy some X while you're out”
    // drafted as 手に入れることができますか (“are you able to obtain”). It is an errand: 買ってきてくれますか.
    { en: /\b(can|could|would) you (get|pick up|buy) (some|a|an|the|me some|me a|us some)\b/i, cue: /\b(while you'?re|on your way|when you'?re|in town|at the (shop|store|market|supermarket))\b/i, not: /^$/,
      ja: [[/を手に入れることができますか/g, 'を買ってきてくれますか'], [/を手に入れることができる[？?]/g, 'を買ってきてくれる？'], [/を手に入れてもらえますか/g, 'を買ってきてもらえますか'], [/を買えますか/g, 'を買ってきてくれますか'], [/を買える[？?]/g, 'を買ってきてくれる？'], [/をもらえますか/g, 'を買ってきてくれますか'], [/をもらえる[？?]/g, 'を買ってきてくれる？']] }, // 買えますか (CD07) / もらえますか (CF07)
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 117〜122 を全部): CC50 で見つけた下訳の語の誤り。 =====
    // swing on the gate (117): ゲートでスイング (CC05).
    { en: /\bswing(ing)? on the (gate|door|fence|railing)\b/i, cue: /./, not: /^$/, ja: [[/(?:ゲート|門)でスイングし(ない|ちゃ)/g, '門にぶら下がって揺らさ$1'], [/(?:ゲート|門)でスイングする/g, '門にぶら下がって揺らす']] },
    // I'll sweep (118a): 一掃 is to wipe out (CC13).
    { en: /\bsweep\b/i, cue: /\b(i'll|i will|let me|i can|i'm going to|you|we'll)\s+sweep\b|^\s*sweep\b/i, not: /\b(sweep (away|aside|through)|clean sweep)\b/i, ja: [[/一掃します/g, '掃きます'], [/一掃する/g, '掃く'], [/一掃して/g, '掃いて']] },
    // take out the rubbish (118b): 取り出す is to pull out of something (CC13).
    { en: /\btake (out the (rubbish|trash|garbage|bins?|recycling)|the (rubbish|trash|garbage|bins?|recycling) out)\b/i, cue: /./, not: /^$/, ja: [[/ゴミを取り出します/g, 'ゴミを出してください'], [/ゴミを取り出して/g, 'ゴミを出して'], [/ゴミを取り出す/g, 'ゴミを出す']] },
    // put the bins out → ビンを出す (CM25, 2026-12-08): the same approved entry, “put … out”. ビン is bottles.
    { en: /\bput (out the bins?|the bins? out)\b/i, cue: /./, not: /^$/, ja: [[/ビンを出/g, 'ゴミを出'], [/瓶を出/g, 'ゴミを出']] },
    // knocked a vase off the shelf (119): ぶつけた (CC36).
    { en: /\bknock(?:ed|s|ing)?\b[^.]*\boff\b/i, cue: /./, not: /\b(knock it off|knock off work|knocked off early)\b/i, ja: [[/をぶつけた/g, 'を落とした'], [/をぶつけました/g, 'を落としました']] },
    // beat the eggs (120): 叩きます (CC44).
    { en: /\b(beat|whisk) (the |two |three |four |\d+ |some |a couple of )?eggs?\b/i, cue: /./, not: /^$/, ja: [[/卵を叩きます/g, '卵を溶いてください'], [/卵を叩いて/g, '卵を溶いて'], [/卵を叩く/g, '卵を溶く'], [/卵を溶かして/g, '卵を溶いて'], [/卵を溶かします/g, '卵を溶きます'], [/卵を溶かす/g, '卵を溶く']] },
    // smells a bit sour (121): 酸味があります is a taste (CC11).
    { en: /\bsmell(?:s|ed)? (a bit |a little |slightly |really |very |kind of )?sour\b/i, cue: /./, not: /^$/, ja: [[/酸味があります/g, '酸っぱいにおいがします'], [/酸味がある/g, '酸っぱいにおいがする']] },
    // mending my coat (122): 修理 is for machines (CC10).
    { en: /\bmend(?:ing|ed|s)?\b/i, cue: /\b(coat|jacket|shirt|socks?|trousers|pants|dress|sleeve|hole|bag|sweater|jumper|skirt|jeans|gloves?)\b/i, not: /^$/, ja: [[/を修理して/g, 'を繕って'], [/を修理する/g, 'を繕う'], [/を修理しました/g, 'を繕いました']] },
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 123〜126 を全部): CD50 で見つけた下訳の語の誤り。 =====
    // stamps at the post office (123): スタンプ is a rubber stamp (CD07).
    { en: /\bstamps?\b/i, cue: /\b(post office|letters?|envelopes?|postcards?|mail|post|first[- ]class|buy|book of)\b/i, not: /\b(rubber|ink|date|stamp (on|it|the)|stamped)\b/i, ja: [[/スタンプ/g, '切手']] },
    // on back to front (124): 前後です (CD15).
    { en: /\bback to front\b/i, cue: /./, not: /^$/, ja: [[/は前後です/g, 'は前後ろが逆です'], [/は前後だ/g, 'は前後ろが逆だ'], [/が前後です/g, 'が前後ろ逆です'], [/前後逆/g, '前後ろが逆']] },
    // blew the door open (125): 吹き飛ばしました (CD36).
    { en: /\bblew (the|a|my|our|\w+'s) (\w+ )?(door|window|gate|lid) open\b/i, cue: /./, not: /^$/, ja: [[/が(.{1,8}?)の(ドア|扉|窓|門|ふた|蓋)を吹き飛ばしました/g, 'で$1の$2が開いてしまいました'], [/が(.{1,8}?)の(ドア|扉|窓|門|ふた|蓋)を吹き飛ばした/g, 'で$1の$2が開いてしまった'], [/が(ドア|扉|窓|門|ふた|蓋)を吹き飛ばしました/g, 'で$1が開いてしまいました']] },
    // sorry for the wait (126): 待っててすみません (CD43).
    { en: /\bsorry (for|about) (the|keeping you) wait(ing)?\b|\bsorry to keep you waiting\b/i, cue: /./, not: /^$/, ja: [[/待っててすみません/g, 'お待たせしてすみません'], [/待っててごめん/g, 'お待たせしてごめん'], [/待ってすみません/g, 'お待たせしてすみません'], [/お待ちいただいてすみません/g, 'お待たせしてすみません']] },
    // Form rule (the same draft shape 4 times: BZ13・CB13・CD13・CE13, 2026-12-07): “I'll A, you B” drafted with the second half as
    // a statement, あなたは乾かします. The you-half is the other person's share of the job: あなたは乾かしてください.
    { en: /^\s*(?:ok(?:ay)?,?\s*)?I'?ll\s+[^,]+,\s*(?:and\s+)?you\s+[a-z]+/i, cue: /./, not: /\byou('ll| will| can| could| might| should)\b/i,
      ja: [[/([、。])(あなた|君)(は|が)([^、。]+?)([いきぎしちにびみりけめべえてせねれげで])ます([。！!]?)$/, (m, sep, p, q, body, k, end) => { // 。 too (CH13)
        const te = { い: 'って', き: 'いて', ぎ: 'いで', し: 'して', ち: 'って', に: 'んで', び: 'んで', み: 'んで', り: 'って' }[k] || k + 'て';
        return sep + p + 'は' + body + (k === 'い' && /[てで]$/.test(body) ? '' : te) + 'ください' + (end || '。'); }]] },
    // Form rule (the same draft shape 3 times: CM13・CN13・CO13, 2026-12-08): “You A, I'll B” drafted with both subjects dropped,
    // 洗って、乾かします, reads as one person doing both. Put the subjects back: あなたはAしてください、私がBします.
    { en: /^\s*you\s+[^,]+,\s*(?:and\s+)?I'?ll\s+[a-z]+/i, cue: /./, not: /\b(if|when|because|before|after)\b/i,
      ja: [[/^(?!あなた|君)([^、。]+?[てで])、(?!私)([^、。]+?)ます([。！!]?)$/, 'あなたは$1ください、私が$2ます$3'],
        // 洗い物をぶら下げて、私がフーバーをやります (DB12, 2026-12-09): the I-half kept its subject.
        [/^(?!あなた|君)([^、。]+?[てで])、私(?:が|は)([^、。]+?)ます([。！!]?)$/, 'あなたは$1ください、私が$2ます$3'],
        // あなたがテーブルを寝かせて、私が牛肉を切り分けます (DC12, 2026-12-09): both subjects kept, the you-half still not a request.
        [/^(?:あなた|君)が([^、。]+?[てで])、私(?:が|は)([^、。]+?)ます([。！!]?)$/, 'あなたは$1ください、私が$2ます$3'],
        // あなたがテーブルをセットしたら、鶏肉を彫ります (CP13, 2026-12-08): the same line drafted as “if you A, I B”.
        // あなたがお茶を作ってくれたら、テーブルをセットします (DA12, 2026-12-09): the same shape with くれたら.
        [/^(?:あなた(?:が|は))?([^、。]+?[てで])くれたら、(?!私)([^、。]+?)ます([。！!]?)$/, 'あなたは$1ください、私が$2ます$3'],
        [/^(?:あなた(?:が|は))?([^、。]+?)(し|っ|い|ん)(た|だ)ら、(?!私)([^、。]+?)ます([。！!]?)$/, (m, a, k, t, b, e) => 'あなたは' + a + k + (t === 'だ' ? 'で' : 'て') + 'ください、私が' + b + 'ます' + e],
        // あなたは階段を…て、キッチンをモップで拭きます (CT12, 2026-12-08): the you-half keeps its subject, the I-half has none.
        [/^(あなた|君)は([^、。]+?[てで])、(?!私)([^、。]+?)ます([。！!]?)$/, 'あなたは$2ください、私が$3ます$4'],
        // あなたが皿を乾かします、私はそれらを片付けます (CU12, 2026-12-08): both halves as statements.
        [/^(?:あなた|君)(?:が|は)([^、。]+?)([いきぎしちにびみりけめべえせねれげ])ます、私(?:は|が)([^、。]+?)ます([。！!]?)$/, (m, a, k, b, e) => {
          const te = { い: 'って', き: 'いて', ぎ: 'いで', し: 'して', ち: 'って', に: 'んで', び: 'んで', み: 'んで', り: 'って' }[k] || k + 'て';
          return 'あなたは' + a + (k === 'い' && /[てで]$/.test(a) ? '' : te) + 'ください、私が' + b + 'ます' + e; }],
        // あなたが犬を散歩させます。私が洗濯物を整理します。 (CZ12, 2026-12-09): both subjects kept, split by 。.
        [/^(?:あなた|君)(?:が|は)([^、。]+?)([いきぎしちにびみりけめべえせねれげ])ます。私(?:は|が)([^、。]+?)ます([。！!]?)$/, (m, a, k, b, e) => {
          const te = { い: 'って', き: 'いて', ぎ: 'いで', し: 'して', ち: 'って', に: 'んで', び: 'んで', み: 'んで', り: 'って' }[k] || k + 'て';
          return 'あなたは' + a + (k === 'い' && /[てで]$/.test(a) ? '' : te) + 'ください、私が' + b + 'ます' + (e || '。'); }],
        // フライパンを洗います。ワークトップを拭きます。 (CY12, 2026-12-09): both halves as subjectless statements, split by 。.
        [/^(?!あなた|君)([^、。]+?)([いきぎしちにびみりけめべえせねれげ])ます。(?!私)([^、。]+?)ます([。！!]?)$/, (m, a, k, b, e) => {
          const te = { い: 'って', き: 'いて', ぎ: 'いで', し: 'して', ち: 'って', に: 'んで', び: 'んで', み: 'んで', り: 'って' }[k] || k + 'て';
          return 'あなたは' + a + (k === 'い' && /[てで]$/.test(a) ? '' : te) + 'ください、私が' + b + 'ます' + (e || '。'); }],
        // あなたがトマトに水をやるなら、私は…します (CV12, 2026-12-08): drafted as “if you A”.
        [/^(?:あなた|君)(?:が|は)([^、。]+?)([るうくぐすつぬぶむ])なら、私(?:は|が)([^、。]+?)ます([。！!]?)$/, (m, a, k, b, e) => {
          let te;
          if (k === 'る') te = /(?:す|く)$/.test(a) ? null : (/[いきぎしじちにひびみりえけげせぜてでねへべめれ]$/.test(a) && !/(?:入|走|帰|切|知|要|減|滑|喋|蹴|握|参)$/.test(a) ? 'て' : 'って');
          else te = { う: 'って', く: 'いて', ぐ: 'いで', す: 'して', つ: 'って', ぬ: 'んで', ぶ: 'んで', む: 'んで' }[k];
          if (a.endsWith('す') && k === 'る') { a = a.slice(0, -1); te = 'して'; }
          if (!te) return m;
          return 'あなたは' + a + te + 'ください、私が' + b + 'ます' + e; }]] },
    // Form rule (sweet dreams drafted as いい夢。/ いい夢だ、 many times: CG・CT49 and earlier, 2026-12-08): it is a wish, いい夢を.
    { en: /\bsweet dreams\b/i, cue: /./, not: /^$/, ja: [[/(?:いい|甘い|素敵な)夢だ、/g, 'いい夢を、'], [/(?:いい|甘い|素敵な)夢([。！!]?)$/, 'いい夢を$1'], [/^(?:いい|甘い|素敵な)夢、/, 'いい夢を、']] },
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 127〜129 を全部): CE50 で見つけた下訳の語の誤り。 =====
    // it's already eight (127): もう8です has no 時 (CE30).
    { en: /\bit'?s (already |nearly |almost |just )?(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})( o'?clock)?\s*[.!]?\s*$/i, cue: /./, not: /\b(years?|old|minutes?|percent|degrees?|pages?)\b/i,
      ja: [[/(もう|ほぼ|ちょうど)?(\d{1,2}|[一二三四五六七八九十]+)(です|だ)([。！!]?)$/, (m, a, n, c, e) => (a || '') + n + '時' + c + e]] },
    // make some toast (128): 乾杯 is a toast to someone (CE40).
    { en: /\b(make|making|made|want|eat|eating|have|burn\w*|butter|some|more|piece of|slice of) (some |more )?toast\b|\btoast (and|with) (jam|butter|eggs)\b|\b(?:eye on|watch|check|mind) the toast\b/i, cue: /./, not: /\b(raise|propose|a toast to|toast to)\b/i,
      ja: [[/乾杯しましょうか/g, 'トーストを焼きましょうか'], [/乾杯しようか/g, 'トーストを焼こうか'], [/乾杯/g, 'トースト']] },
    // fetch my glasses from the bedroom (129): 取り出して is taking out of something (CE03).
    { en: /\bfetch\b/i, cue: /\bfetch (me |us )?(my|your|the|his|her|our|some|a)\b/i, not: /^$/, ja: [[/から取り出して/g, 'から取ってきて'], [/を取り出して/g, 'を取ってきて'], [/から取り出す/g, 'から取ってくる']] },
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 130〜133 を全部): CF50 で見つけた下訳の語の誤り。 =====
    // hair sticking up (130): くっついています (CF15).
    { en: /\bhair\b[^.]*\bsticking (up|out)\b/i, cue: /./, not: /^$/, ja: [[/くっついています/g, 'はねています'], [/くっついている/g, 'はねている'], [/突き出ています/g, 'はねています']] },
    // washing-up liquid (131): 洗い流した液体 (CF21).
    { en: /\bwashing[- ]up liquid\b|\bdish (soap|detergent|liquid)\b/i, cue: /./, not: /^$/, ja: [[/洗い流した液体/g, '食器用洗剤'], [/洗い流す液体/g, '食器用洗剤'], [/洗い物の液体/g, '食器用洗剤'], [/皿石鹸/g, '食器用洗剤']] },
    // turn the rice off (132): 米を消して (CF22).
    { en: /\bturn (the rice|the pot|the pasta|the soup|the stew) off\b|\bturn off the (rice|pot|pasta|soup|stew)\b/i, cue: /./, not: /^$/, ja: [[/(?:お)?米を消して/g, 'ご飯の火を止めて'], [/(?:お)?米を消す/g, 'ご飯の火を止める'], [/(?:お)?米を消します/g, 'ご飯の火を止めます'], [/(パスタ|スープ|シチュー|鍋)を消して/g, '$1の火を止めて']] },
    // post the birthday card (133): 投稿 is posting online (CF25).
    { en: /\bpost (the|a|this|that|my|your|these|those) (\w+ )?(card|letter|parcel|package|cheque|check|form|postcard)s?\b/i, cue: /./, not: /^$/, ja: [[/を投稿する/g, 'を出す'], [/を投稿して/g, 'を出して'], [/を投稿します/g, 'を出します'], [/バースデー カード/g, 'バースデーカード'],
      // 投稿できますか (CJ07, 2026-12-07): the same approved entry, another draft shape (“can you post …?” is a request).
      [/を投稿できますか/g, 'をポストに出してくれますか'], [/を投稿できる/g, 'をポストに出せる']] },
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 134): CG50 で見つけた下訳の語の誤り。 =====
    // the gate sticks (134): くっつきます (CG17).
    { en: /\b(gate|door|drawer|window|lid|lock|key|zip|zipper)s? (sticks?|is sticking|keeps sticking)\b/i, cue: /./, not: /\bstick(s|ing)? (to|together|out|up|with)\b/i, ja: [[/(ゲート|門|ドア|扉|引き出し|窓|ふた|蓋|鍵|ファスナー|ジッパー)が(少し|ちょっと)?くっつきます/g, (m, n, a) => (n === 'ゲート' ? '門' : n) + 'が' + (a || '') + '引っかかります'], [/(ゲート|門|ドア|扉|引き出し|窓|ふた|蓋|鍵|ファスナー|ジッパー)が(少し|ちょっと)?くっつく/g, (m, n, a) => (n === 'ゲート' ? '門' : n) + 'が' + (a || '') + '引っかかる']] },
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 135〜140 を全部): CH50 で見つけた下訳の語の誤り。 =====
    // the pot is boiling dry (135): 沸騰しています (CH04).
    { en: /\bboil(?:ing|ed|s)? dry\b/i, cue: /./, not: /^$/, ja: [[/(鍋|やかん|ポット)(は|が)沸騰しています/g, '$1が空焚きになっています'], [/(鍋|やかん|ポット)(は|が)沸騰している/g, '$1が空焚きになっている']] },
    // lean on (136): 頼る is to rely on (CH05). Only for a thing you could lean against.
    { en: /\blean(?:ing)? (on|against)\b/i, cue: /\b(paint|wall|fence|door|railing|table|car|shelf|bookcase|window|gate|counter|chair)\b/i, not: /^$/, ja: [[/に頼らないで/g, 'に寄りかからないで'], [/に頼って/g, 'に寄りかかって'], [/に頼る/g, 'に寄りかかる']] },
    // fresh paint (137): 新鮮な塗料 (CH05).
    { en: /\b(fresh|wet) paint\b/i, cue: /./, not: /^$/, ja: [[/新鮮な塗料/g, '塗りたてのペンキ'], [/新鮮なペンキ/g, '塗りたてのペンキ'], [/濡れた塗料/g, '塗りたてのペンキ']] },
    // left the milk out (138): 捨てた (CH08).
    { en: /\bleft (the|my|your|our) (milk|butter|cheese|meat|food|cream|juice|yogh?urt|fish|chicken) out\b/i, cue: /./, not: /^$/, ja: [[/を捨てた/g, 'を出しっぱなしにした'], [/を捨てました/g, 'を出しっぱなしにしました']] },
    // sleepyhead as a vocative (139): 寝てるよ (CH23).
    { en: /(?:^|,\s*)sleepyhead\s*[,.!?]/i, cue: /./, not: /^$/, ja: [[/、寝てるよ、/g, '、お寝坊さん、'], [/、眠い頭、/g, '、お寝坊さん、'],
        // 夜の夜、眠そうな、いい夢 (CZ49, 2026-12-09): the same approved entry, another draft shape.
        [/、眠そうな(?:人)?([、。！!])/g, '、お寝坊さん$1'], [/、眠そうな(?:人)?$/g, '、お寝坊さん']] },
    // be good for Grandma (140): 優しくして is “be kind to” (CH50).
    { en: /\bbe good for (grandma|grandpa|granny|nana|your (gran|grandma|grandpa|aunt|uncle|mum|mom|dad|teacher|sitter|babysitter)|the (babysitter|sitter|teacher)|\w+)\b/i, cue: /./, not: /\bbe good for (you|your health|business)\b/i, ja: [[/に優しくしてください/g, 'の言うことをよく聞いてください'], [/に優しくして/g, 'の言うことをよく聞いて']] },
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 141〜146。144 は条件を Sho と詰めた・145 は梅の文脈を除く): CI50 で見つけた下訳の語の誤り。 =====
    // 今週急いで足を踏み外してしまいました (DD42, 2026-12-09): “rushed off my feet”, the approved entry (428), another draft shape.
    { en: /\brushed off (?:my|our|his|her|their) feet\b/i, cue: /./, not: /^$/, ja: [[/(?:ずっと)?急いで立ち去りました/g, 'ずっと目が回るほど忙しかったです'], [/(?:ずっと)?急いで立ち去った/g, 'ずっと目が回るほど忙しかった'], [/急いで足を(?:踏み外|離)してしまいました/g, '目が回るほど忙しいです'], [/急いで足を(?:踏み外|離)してしまった/g, '目が回るほど忙しい'], [/急いで足を(?:踏み外|離)しました/g, '目が回るほど忙しいです']] },
    // ナンキンムシに噛まれてはいけません (DD49, 2026-12-09): “don't let the bedbugs bite” is the same good-night tag as sleep tight;
    // after a vocative it is dropped (CG01).
    { en: /\bdon'?t let the bed ?bugs bite\b/i, cue: /./, not: /^$/, ja: [[/、(?:ナンキンムシ|南京虫|トコジラミ|ベッドバグ)(?:に|が)[^、。]*?(?:噛まれ|かまれ|噛ま|かま)[^、。]*/g, '']] },
    // Sleep tight (141): ぐっすり眠れ (CI01). Only the bare line: with a vocative or a parting phrase the voices need the clause.
    { en: /^\s*sleep tight\s*[.!]*\s*$/i, cue: /./, not: /^$/, ja: [[/^ぐっすり(?:眠|寝)(?:って(?:ね|ください)?|れ|なさい)[。！!]?$/, 'おやすみなさい。'], [/^ぐっすりお休みください[。！!]?$/, 'おやすみなさい。']] },
    // weak coffee (142): 弱い (CI11).
    { en: /\bweak\b/i, cue: /\b(coffee|tea|drink|squash)\b/i, not: /^$/, ja: [[/(コーヒー|紅茶|お茶|飲み物|スカッシュ)(は|が)(少し|ちょっと|かなり)?弱/g, '$1$2$3薄']] },
    // fold the towels (143): 折って (CI13). Cloth only; paper is 折る.
    { en: /\bfold(s|ed|ing)?\b/i, cue: /\b(towels?|clothes|shirts?|laundry|sheets?|washing|jumpers?|sweaters?|trousers|socks|napkins?|blankets?)\b/i, not: /\b(paper|card|letter|origami|map)\b/i,
      ja: [[/を折って/g, 'をたたんで'], [/を折ります/g, 'をたたみます'], [/を折る/g, 'をたたむ'], [/を折り、/g, 'をたたみ、']] },
    // jumper (144): ジャンパー is a jacket in Japanese (CI15). UK jumper = sweater, US jumper = pinafore dress. Sweater when the line
    // says so (knitted / wool / sweater), is in UK spelling, or the wearer is male; otherwise ジャンパースカート (Sho, 2026-12-07).
    { en: /\bjumpers?\b/i, cue: /\b(knit|knitted|wool|woolly|woollen|sweater|colour\w*|favourite|grey|mum|neighbour\w*|he|his|him|dad|daddy|grandpa|granddad|grandad|boy|boys|son|uncle|brother|husband|man|cold|chilly|nippy|freezing|warm)\b/i, not: /\bjumper (cables?|leads?)\b|\b(high|long|ski|show|base|bungee|puddle)[- ]jumpers?\b/i, ja: [[/ジャンパー(?!スカート)/g, 'セーター']] },
    { en: /\bjumpers?\b/i, cue: /./, not: /\bjumper (cables?|leads?)\b|\b(high|long|ski|show|base|bungee|puddle)[- ]jumpers?\b|\b(knit|knitted|wool|woolly|woollen|sweater|colour\w*|favourite|grey|mum|neighbour\w*|he|his|him|dad|daddy|grandpa|granddad|grandad|boy|boys|son|uncle|brother|husband|man|cold|chilly|nippy|freezing|warm)\b/i, ja: [[/ジャンパー(?!スカート)/g, 'ジャンパースカート']] }, // 285: cold words (2026-12-08)
    // plums (145): 梅 is ume (CI49). Keep 梅 when the line is about ume (blossom, pickled, plum wine, Japanese).
    { en: /\bplums?\b/i, cue: /./, not: /\b(blossoms?|pickled|wine|umeboshi|ume|japanese)\b/i, ja: [[/梅(?![雨干酒])/g, 'プラム']] },
    // heard an owl (146): フクロウが聞こえました (CI42). Hearing an animal is hearing its call.
    { en: /\b(hear|heard|hearing|hears)\b/i, cue: /\b(owls?|birds?|cuckoos?|woodpeckers?|frogs?|crickets?|cicadas?|wolf|wolves|crows?|seagulls?|gulls?|ducks?|geese|cows?|sheep|roosters?|cockerels?|hens?)\b/i, not: /^$/,
      ja: [[/(フクロウ|鳥|小鳥|カッコウ|キツツキ|カエル|コオロギ|セミ|オオカミ|カラス|カモメ|アヒル|カモ|ガチョウ|牛|羊|雄鶏|ニワトリ|鶏)が聞こえ/g, '$1の鳴き声が聞こえ']] },
    // ===== 2026-12-07 Sho 承認(glossary-candidates.md 147〜152 を全部): CJ50 で見つけた下訳の語の誤り。 =====
    // chemist as a shop (147): 化学者 (CJ14).
    { en: /\bchemist'?s?\b/i, cue: /\b(open|opens|shop|closed|close|pick up|prescription|go to|near|corner|pop|nearest)\b/i, not: /^$/, ja: [[/化学者/g, '薬局']] },
    // shake the rain off (148): 傘から雨を降らせて (CJ12).
    { en: /\bshake\b[^.]*\boff\b/i, cue: /\b(rain|water|snow)\b/i, not: /^$/, ja: [[/外の(傘|コート|上着)から雨を降らせて/g, '外で$1の雨を払って'], [/(傘|コート|上着)から雨を降らせて/g, '$1の雨を払って'], [/(傘|コート|上着)から雨を振り落として/g, '$1の雨を払って']] },
    // call everyone for dinner (149): 電話して (CJ13).
    { en: /\bcall (everyone|everybody|the kids|the children|them|him|her|\w+) (in )?for (dinner|lunch|tea|breakfast|supper)\b/i, cue: /./, not: /^$/,
      ja: [[/(みんな|皆|全員|子供たち|子どもたち|彼ら|彼|彼女)に(夕食|昼食|お昼|朝食|夕飯|ご飯|お茶)に電話して/g, '$1を$2に呼んで'], [/(みんな|皆|全員|子供たち|子どもたち|彼ら|彼|彼女)に(夕食|昼食|お昼|朝食|夕飯|ご飯|お茶)に電話する/g, '$1を$2に呼ぶ']] },
    // knocked out the power (150): 力を打ち砕いた (CJ36).
    { en: /\bknock(?:ed|s)? out the (power|electricity|lights)\b/i, cue: /./, not: /^$/,
      ja: [[/(?:は|が)(?:力|電力|電源|電気)を打ち砕いた/g, 'で停電した'], [/(?:は|が)(?:力|電力|電源|電気)を打ち砕きました/g, 'で停電しました'], [/(?:は|が)(?:力|電力|電源|電気)をノックアウトしました/g, 'で停電しました'], [/(?:は|が)(?:力|電力|電源|電気)をノックアウトした/g, 'で停電した']] },
    // 2026-12-09 Sho 承認(546・DI50): the power went off / went out / is off, the same 停電 as 150, kept with it.
    { en: /\b(?:the )?(?:power|electricity)\s+(?:went|has gone|'s gone|goes|keeps going)\s+(?:off|out)\b|\b(?:there was|we had|there's been) a power cut\b/i, cue: /./, not: /^$/,
      ja: [[/(?:電源|電力|電気|力)が(.{0,8}?)切れました/g, '$1停電しました'], [/(?:電源|電力|電気|力)が(.{0,8}?)切れた/g, '$1停電した'], [/(?:電源|電力|電気)が(.{0,8}?)(?:消えました|落ちました)/g, '$1停電しました'], [/(?:電源|電力|電気)が(.{0,8}?)(?:消えた|落ちた)/g, '$1停電した']] },
    // it's freezing (151): 凍っています (CJ41).
    { en: /\bit'?s (absolutely |so |really )?freezing\b/i, cue: /./, not: /\b(freezer|frozen)\b/i, ja: [[/凍っています/g, 'すごく寒いです'], [/凍っている/g, 'すごく寒い'], [/凍えています/g, 'すごく寒いです'], [/凍りつきます/g, 'すごく寒いです'], [/凍りつく([。！!]|$)/g, 'すごく寒い$1']] },
    // the café does great pancakes (152): パンケーキにぴったり (CJ39).
    // 角にあるパブでは、素敵なサンデー ローストを楽しめます (DE38, 2026-12-09): the same approved entry (152), another draft shape.
    { en: /\b(does|do) (?:a |an |some )?(lovely|great|good|nice|brilliant|cracking|smashing|gorgeous|decent) \w+/i, cue: /\b(caf[eé]|bakery|restaurant|pub|diner|chippy)(?![a-z])/i, not: /^$/, ja: [[/では、?(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|見事な)(.{1,14}?)(?:を|が)楽しめます/g, 'は$1がおいしいです'], [/では、?(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|見事な)(.{1,14}?)(?:を|が)楽しめる/g, 'は$1がおいしい'],
        // 角のフィッシュアンドチップスの店は素敵なフィッシュ アンド チップスを作ります (DG38, 2026-12-09): a dish name longer than 10.
        [/は、?(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|見事な)(.{11,18}?)を(?:作ります|作っています)/g, 'は$1がおいしいです'], [/は、?(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|見事な)(.{11,18}?)を(?:作る|作っている)/g, 'は$1がおいしい'], [/では、?(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|見事な)(.{1,12}?)を楽しめる/g, 'は$1がおいしい']] },
    { en: /\b(does|do|makes|make) (?:a |an |some )?(great|good|amazing|the best|lovely|nice|brilliant|decent|cracking|smashing|fab|fantastic|top|proper|gorgeous|delicious|wonderful|gorgeous) \w+/i, cue: /\b(caf[eé]|bakery|restaurant|shop|place|pub|diner|bar|stall|kitchen|chippy|chip shop)(?![a-z])/i, not: /^$/,
      ja: [[/は(.{1,12}?)にぴったりです/g, 'は$1がおいしいです'], [/は(.{1,12}?)にぴったりだ/g, 'は$1がおいしい'],
        // 橋のそばのパブは素晴らしいパイを作ります (CK39, 2026-12-08): the same approved entry, another draft shape.
        [/は、?(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|ゴージャスな|見事な)(.{1,10}?)を(?:作(?:ります|っています)|します|しています|提供します|提供しています)/g, 'は$1がおいしいです'], [/は、?(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|ゴージャスな|見事な)(.{1,10}?)を(?:作(?:る|っている)|する|している)/g, 'は$1がおいしい'],
        // 角のチッピーは素敵な魚を食べます (CY38, 2026-12-09): does lovely X read as “eats”.
        [/は(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|見事な)(.{1,10}?)を食べます/g, 'は$1がおいしいです'], [/は(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな|豪華な|見事な)(.{1,10}?)を食べる/g, 'は$1がおいしい'],
        // 角を曲がったチッピーは、タラを割る (CV38, 2026-12-08): does a cracking X read as “cracks the X”.
        [/は、?(.{1,10}?)を割ります/g, 'は$1がおいしいです'], [/は、?(.{1,10}?)を割る/g, 'は$1がおいしい'],
        // 角にあるカフェは素敵なスコーンです (CN39, 2026-12-08): the draft can drop the verb too.
        [/は(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな)([^、。！!？?]{1,10}?)です([。！!]?)$/, 'は$1がおいしいです$2'], [/は(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな)([^、。！!？?]{1,10}?)だ([。！!]?)$/, 'は$1がおいしい$2'],
        // サンデー ローストがひび割れしています (CO39, 2026-12-08): cracking = very good, read as cracked.
        [/([^、。]{1,12}?)がひび割れしています([。！!]?)$/, '$1がおいしいです$2'], [/([^、。]{1,12}?)がひび割れしている([。！!]?)$/, '$1がおいしい$2'],
        // 適切なフィッシュ アンド チップスを提供します (CQ39, 2026-12-08): proper = the real thing, read as appropriate.
        [/は、?(?:適切な|適当な|本物の|本格的な|素晴らしい|すばらしい)(.{1,16}?)を提供(?:します|しています)/g, 'は$1がおいしいです'], [/は、?(?:適切な|適当な|本物の|本格的な|素晴らしい|すばらしい)(.{1,16}?)を提供(?:する|している)/g, 'は$1がおいしい'],
        // フライアップをスマッシュ アップします (CP39, 2026-12-08): smashing = very good, read as smash up.
        [/([^、。]{1,12}?)をスマッシュ ?アップします([。！!]?)$/, '$1がおいしいです$2'], [/([^、。]{1,12}?)をスマッシュ ?アップする([。！!]?)$/, '$1がおいしい$2'],
        // 角にあるパブでは、スマッシング サンデー ローストを行います (CW38, 2026-12-08): the adjective left in katakana and does read as 行う.
        [/(?:では|は)、?(?:スマッシング|クラッキング|ラブリー|ブリリアント|グレート|ファブ) ?(.{1,16}?)を行(?:います|っています)/g, 'は$1がおいしいです'], [/(?:では|は)、?(?:スマッシング|クラッキング|ラブリー|ブリリアント|グレート|ファブ) ?(.{1,16}?)を行(?:う|っている)/g, 'は$1がおいしい']] }, // 作っています (CL39, 2026-12-08)
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 153〜285 を全部): まとめ洗い出し(sweep XA〜XF)で見つけた下訳の語の誤り。 =====
    // 句動詞 (153〜168)
    { en: /\bput (me|us|him|her|them) up\b/i, cue: /\b(night|weekend|stay)\b/i, not: /^$/, ja: [[/寝かせてもらえ/g, '泊めてもらえ'], [/寝かせて/g, '泊めて']] },
    { en: /\b(has |have |had |is |'s )?gone off\b/i, cue: /\b(milk|cream|meat|fish|chicken|cheese|yogh?urt|food|butter|juice|soup)\b/i, not: /\b(alarm|bomb|light|lights|fire|gun)\b/i, ja: [[/が切れました/g, 'が傷んでいます'], [/が切れた/g, 'が傷んでいる'], [/は切れました/g, 'は傷んでいます'], [/は切れた/g, 'は傷んでいる'], [/がなくなりました/g, 'が傷んでいます'], [/がなくなってしまった(?:よ)?/g, 'が傷んでいる'], [/がなくなってしまいました/g, 'が傷んでいます']] },
    { en: /\blook after\b/i, cue: /./, not: /^$/, ja: [[/^(.+?)の世話を(\d+時間|少し|しばらく)?もらえますか/, (m, x, t) => (t || '') + x + 'を見ていてもらえますか']] },
    { en: /\btakes? after\b/i, cue: /./, not: /^$/, ja: [[/(?:は|が)([^はが]{1,8}?)の後をとります/g, 'は$1似です'], [/(?:は|が)([^はが]{1,8}?)の後をとる/g, 'は$1似だ']] },
    { en: /\bI'?m coming\b/i, cue: /./, not: /\bI'?m coming (to|with|back|home|over|round)\b/i, ja: [[/来る(?:よ)?([。！!])$/, '今行きます$1'], [/来ます(?:よ)?([。！!])$/, '今行きます$1']] },
    { en: /\bfill up the kettle\b|\bfill the kettle( up)?\b/i, cue: /./, not: /^$/, ja: [[/やかんを埋めて/g, 'やかんに水を入れて'], [/やかんをいっぱいにして/g, 'やかんに水を入れて']] },
    { en: /\bget a move on\b/i, cue: /./, not: /^$/, ja: [[/先に進みましょう/g, '急ぎましょう'], [/動きましょう/g, '急ぎましょう']] },
    { en: /\bcut it out\b/i, cue: /./, not: /^$/, ja: [[/それを切り取って/g, 'やめて'], [/切り取って/g, 'やめて']] },
    { en: /\bwrap up warm(ly)?\b/i, cue: /./, not: /^$/, ja: [[/暖かく包み、/g, '暖かくして、'], [/暖かく包んで/g, '暖かくして']] },
    { en: /\bsleep on it\b/i, cue: /./, not: /^$/, ja: [[/その上で寝させて/g, '一晩考えさせて'], [/その上で寝かせて/g, '一晩考えさせて']] },
    { en: /\bbump(ed|s)? into (?!the|a|an|my|your|his|her|our|their|that|this|it|something)\w+/i, cue: /./, not: /^$/, ja: [[/にぶつかりました/g, 'にばったり会いました'], [/にぶつかった/g, 'にばったり会った']] },
    { en: /\bwork out how (much|many)\b/i, cue: /./, not: /^$/, ja: [[/^(.+?)かわかりますか/, '$1か計算してくれますか']] },
    { en: /\b(packed|pack|packs) (up|in)\b/i, cue: /\b(machine|washer|dryer|car|fridge|freezer|boiler|printer|computer|laptop|phone|kettle|oven|heater|tv|telly|engine)\b/i, not: /^$/, ja: [[/が詰まっています/g, 'が壊れました'], [/が詰まった/g, 'が壊れた']] },
    { en: /\bplaying up\b/i, cue: /./, not: /^$/, ja: [[/また遊んでいます/g, 'また言うことを聞きません'], [/遊んでいます/g, '言うことを聞きません']] },
    { en: /^\s*tuck in\b/i, cue: /./, not: /^$/, ja: [[/入ってください/g, 'さあ、召し上がれ'], [/入って/g, 'さあ、召し上がれ']] },
    { en: /\bcall it a day\b/i, cue: /./, not: /^$/, ja: [[/1日としましょう/g, '今日はここまでにしましょう'], [/一日としましょう/g, '今日はここまでにしましょう']] },
    // 慣用句 (169〜194)
    { en: /\bunder the weather\b/i, cue: /./, not: /^$/, ja: [[/気分が悪くなりました/g, '体調が悪いです'], [/気分が悪い/g, '体調が悪い'], [/天気が悪い/g, '体調がよくない']] },
    { en: /\braining cats and dogs\b/i, cue: /./, not: /^$/, ja: [[/猫と犬の雨が降っています/g, '土砂降りです'], [/猫と犬が降っています/g, '土砂降りです']] },
    { en: /\bbreak a leg\b/i, cue: /./, not: /^$/, ja: [[/足を骨折(?:です|してください|して)?/g, '頑張って']] },
    { en: /\bcosts? an arm and a leg\b/i, cue: /./, not: /^$/, ja: [[/^(?:それ|あれ|これ)には腕と脚の費用がかかります/, 'それはすごく高いです'], [/腕と脚の費用がかかります/g, 'すごく高いです']] },
    { en: /\ball ears\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?すべて耳です/g, 'ちゃんと聞いています']] },
    { en: /\bkeep your chin up\b/i, cue: /./, not: /^$/, ja: [[/あごを上げたままにして/g, '元気を出して'], [/あごを上げて/g, '元気を出して']] },
    { en: /\bbob'?s your uncle\b/i, cue: /./, not: /^$/, ja: [[/ボブはあなたの叔父です/g, 'はい、出来上がり']] },
    { en: /\bfair enough\b/i, cue: /./, not: /^$/, ja: [[/十分に公平です/g, 'それもそうですね'], [/十分公平です/g, 'それもそうですね']] },
    { en: /\bsnowed under\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?仕事で雪が降っています/g, '仕事に追われています'], [/([^、。]{1,10}?)(?:に|で)雪が降っています/g, '$1に追われています'], [/雪が降っています/g, '仕事に追われています']] },
    { en: /\bin two minds\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?(.*?)について\s?(?:2|二)\s?つの考えを持っています/g, '$1について迷っています']] },
    { en: /\bcould murder a\b/i, cue: /\b(tea|coffee|drink|beer|cuppa)\b/i, not: /^$/, ja: [[/(?:私は)?(.+?)を殺すことができました/g, '$1が飲みたくてたまりません'], [/(?:私は)?(.+?)を殺すことができる/g, '$1が飲みたくてたまらない']] },
    { en: /\bcould eat a horse\b/i, cue: /./, not: /^$/, ja: [[/馬が食べられました/g, 'お腹がぺこぺこです'], [/馬を食べることができ(?:ます|ました)/g, 'お腹がぺこぺこです']] },
    { en: /\ball fingers and thumbs\b/i, cue: /./, not: /^$/, ja: [[/すべて指と親指です/g, '手元がおぼつかないです']] },
    { en: /\bover the moon\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?月を越えています/g, '大喜びです']] },
    { en: /\bchuffed\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?少しうんざりしています/g, 'すごくうれしいです'], [/うんざりしています/g, 'すごくうれしいです']] },
    { en: /\bgutted\b/i, cue: /./, not: /^$/, ja: [[/腹が立った/g, 'がっかりした'], [/腹が立ちました/g, 'がっかりしました']] },
    { en: /\bnot fussed\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?大騒ぎしていません/g, 'どちらでもいいです']] },
    { en: /\bnot my cup of tea\b/i, cue: /./, not: /^$/, ja: [[/(?:それは)?私のお茶ではありません/g, '好みではありません']] },
    { en: /\bslipped my mind\b/i, cue: /./, not: /^$/, ja: [[/(?:それは)?私の心を滑らせました/g, 'うっかり忘れていました'], [/心を滑らせた/g, 'うっかり忘れていた']] },
    { en: /\btip of my tongue\b/i, cue: /./, not: /^$/, ja: [[/(?:それは)?私の舌の先にあります/g, '喉まで出かかっています'], [/舌の先にあります/g, '喉まで出かかっています']] },
    { en: /\bit'?s been ages\b/i, cue: /./, not: /^$/, ja: [[/何年も経ちました/g, '久しぶりです'], [/長い年月が経ちました/g, '久しぶりです']] },
    { en: /\bbutterflies in my stomach\b/i, cue: /./, not: /^$/, ja: [[/胃の中に蝶がいます/g, '緊張しています']] },
    { en: /\bfrog in my throat\b/i, cue: /./, not: /^$/, ja: [[/喉にカエルがいます/g, '喉がいがらっぽいです']] },
    { en: /\bgone walkabout\b/i, cue: /./, not: /^$/, ja: [[/ウォークアバウトがなくなりました/g, 'どこかへ行ってしまいました'], [/ウォークアバウトに行きました/g, 'どこかへ行ってしまいました']] },
    { en: /\bon the blink\b/i, cue: /./, not: /^$/, ja: [[/(?:は|が)まばたきにあります/g, 'の調子が悪いです'], [/(?:は|が)まばたきしています/g, 'の調子が悪いです']] },
    { en: /\bmy shout\b/i, cue: /./, not: /^$/, ja: [[/私の叫びです/g, '私のおごりです']] },
    // イギリス英語の語 (195〜214)
    { en: /\b(the|my|your|our|their|his|her|a|new|this) flat\b/i, cue: /./, not: /\b(tyres?|tires?|battery|batteries|flat (white|cap|shoes|tyre|tire|screen))\b/i, ja: [[/フラット/g, 'アパート']] },
    { en: /\brubber\b/i, cue: /\b(pencil|mistake|rub out|drawing|writing|pen)\b/i, not: /^$/, ja: [[/(?<!消し)ゴム/g, '消しゴム']] },
    { en: /\btrainers\b/i, cue: /./, not: /\b(personal|dog|fitness) trainers?\b/i, ja: [[/トレーナー/g, 'スニーカー']] },
    { en: /\bbin (men|man|lorry)\b/i, cue: /./, not: /^$/, ja: [[/ビンの男性/g, 'ごみ収集の人'], [/ビンの男/g, 'ごみ収集の人']] },
    { en: /\btorch\b/i, cue: /./, not: /\bolympic\b/i, ja: [[/トーチ/g, '懐中電灯']] },
    { en: /\bthe bill\b/i, cue: /\b(please|can I have|could we have|could I have|may I have|ask for|get the bill)\b/i, not: /^$/, ja: [[/請求書/g, 'お会計']] },
    { en: /\bhalf[- ]term\b/i, cue: /./, not: /^$/, ja: [[/半学期/g, '学期の中休み']] },
    { en: /\bskint\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?(.+?)まで痩せています/g, '$1までお金がありません'], [/(?:私は)?痩せています/g, 'お金がありません']] },
    { en: /^\s*ta\b(?!-)/i, cue: /./, not: /^$/, ja: [[/^そのためのタ/, 'ありがとう'], [/^タ([、。！!])/, 'ありがとう$1']] },
    { en: /^\s*ta-ra\b/i, cue: /./, not: /^$/, ja: [[/^タラ(?:です)?/, 'じゃあね']] },
    { en: /\bon holiday\b/i, cue: /./, not: /^$/, ja: [[/休日に行きます/g, '休暇で出かけます'], [/休日に行く/g, '休暇で出かける']] },
    { en: /\bnippy\b/i, cue: /./, not: /^$/, ja: [[/少し気になります/g, '少し肌寒いです'], [/気になります/g, '肌寒いです']] },
    { en: /\bit'?s spitting\b/i, cue: /./, not: /^$/, ja: [[/外に吐き出しています/g, '外は小雨がぱらついています'], [/吐き出しています/g, '小雨がぱらついています']] },
    { en: /\bchucking it down\b/i, cue: /./, not: /^$/, ja: [[/それはそれを打ち砕いています/g, '土砂降りです'], [/打ち砕いています/g, '土砂降りです'],
        // コートを着せば、それはそれを投げ捨てます (DE08, 2026-12-09): the same approved entry, another draft shape.
        [/を着せば、(?:それはそれを)?投げ捨て(?:ます|る)/g, 'を着て、土砂降りです'], [/それはそれを投げ捨て(?:ます|る)/g, '土砂降りです']] },
    { en: /\bit'?s boiling (in here|today|outside)\b/i, cue: /./, not: /\b(kettle|water|pot|pan)\b/i, ja: [[/ここで沸騰しています/g, 'ここはすごく暑いです'], [/ここは沸騰しています/g, 'ここはすごく暑いです'], [/沸騰しています/g, 'すごく暑いです']] },
    { en: /\bparched\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?乾いた/g, '喉がからからです'], [/(?:私は)?乾きました/g, '喉がからからです']] },
    { en: /\bwhat'?s for tea\b/i, cue: /./, not: /^$/, ja: [[/お茶は何ですか/g, '夕飯は何ですか'], [/お茶は何/g, '夕飯は何']] },
    { en: /\bmind the gap\b/i, cue: /./, not: /^$/, ja: [[/ギャップに気をつけて/g, '足元の隙間に気をつけて']] },
    { en: /\b(grab|get) a takeaway\b/i, cue: /./, not: /^$/, ja: [[/テイクアウトを手に入れ/g, 'テイクアウトを買い']] },
    // オーブンを開けて (DC25, 2026-12-09): “pop the oven on” is the same switching on as the approved pop the kettle on.
    { en: /\b(?:pop|stick) the (?:oven|heating|telly|tv|radio|lights?|fire|hob) on\b/i, cue: /./, not: /^$/, ja: [[/(オーブン|暖房|テレビ|ラジオ|電気|明かり|ヒーター|コンロ)を(?:開け|貼り付け|置い|入れ)て/g, '$1をつけて'], [/(オーブン|暖房|テレビ|ラジオ|電気|明かり|ヒーター|コンロ)を(?:開け|貼り付け|置き|入れ)ます/g, '$1をつけます']] },
    { en: /\b(stick|put|pop) the kettle on\b/i, cue: /./, not: /^$/, ja: [[/やかんを貼り付けます/g, 'お湯を沸かしてください'], [/やかんを貼り付けて/g, 'お湯を沸かして'], [/やかんをつけて/g, 'お湯を沸かして'], [/やかんをつけます/g, 'お湯を沸かします'], [/やかんをオンにして/g, 'お湯を沸かして']] },
    // 家の中の状態 (215〜227)
    { en: /\b(phone|mobile)( is|'s) dead\b/i, cue: /./, not: /^$/, ja: [[/(?:私の)?(電話|携帯|スマホ)(?:は|が)死んでいます/g, '$1の電池が切れています']] },
    { en: /\b(drain|sink|toilet|loo|pipe)( is|'s) blocked\b/i, cue: /./, not: /^$/, ja: [[/(排水口|排水溝|流し|シンク|トイレ|パイプ)(?:は|が)塞がれています/g, '$1が詰まっています']] },
    { en: /\b(toast|bread|rice|cake|pizza)( is|'s|'s been| was) (burnt|burned)\b/i, cue: /./, not: /^$/, ja: [[/(トースト|パン|ご飯|ケーキ|ピザ)(?:は|が)焼けています/g, '$1が焦げています'], [/(トースト|パン|ご飯|ケーキ|ピザ)(?:は|が)焼けた/g, '$1が焦げた']] },
    { en: /\b(tyre|tire)( is|'s) flat\b/i, cue: /./, not: /^$/, ja: [[/タイヤ(?:は|が)パンクします/g, 'タイヤがパンクしています']] },
    { en: /\brice( is|'s) overcooked\b/i, cue: /./, not: /^$/, ja: [[/(?:ご飯|お米|米)(?:は|が)焼き過ぎです/g, 'ご飯が柔らかすぎます'], [/(?:ご飯|お米|米)(?:は|が)焼きすぎです/g, 'ご飯が柔らかすぎます']] },
    { en: /\b(cake|bread|dough|loaf)s? (didn'?t|did not|won'?t|hasn'?t) rise(n)?\b/i, cue: /./, not: /^$/, ja: [[/上がらなかった/g, '膨らまなかった'], [/上がりませんでした/g, '膨らみませんでした']] },
    { en: /\b(jam|jelly|custard)( has|'s) set\b/i, cue: /./, not: /^$/, ja: [[/(ジャム|ゼリー|カスタード)が決まりました/g, '$1が固まりました'], [/(ジャム|ゼリー|カスタード)が決まった/g, '$1が固まった']] },
    { en: /\bpaint( is|'s) (still )?tacky\b/i, cue: /./, not: /^$/, ja: [[/塗装はまだ粘着性があります/g, 'ペンキがまだベタベタしています'], [/粘着性があります/g, 'ベタベタしています']] },
    { en: /\bhumming\b/i, cue: /\b(fridge|freezer|machine|computer|boiler|heater)\b/i, not: /^$/, ja: [[/ハミングしています/g, 'ブーンと鳴っています'], [/ハミング音を立てて/g, 'ブーンという音を立てて']] },
    { en: /\bbulb( has|'s) gone\b/i, cue: /./, not: /^$/, ja: [[/電球がなくなった/g, '電球が切れた'], [/電球がなくなりました/g, '電球が切れました']] },
    { en: /\blumpy\b/i, cue: /\b(sauce|gravy|custard|batter|porridge)\b/i, not: /^$/, ja: [[/ゴツゴツした/g, 'ダマになった'], [/ゴツゴツしました/g, 'ダマになりました'], [/ゴツゴツします/g, 'ダマになります'], [/ゴツゴツする/g, 'ダマになる']] },
    { en: /\bpastry( is|'s) soggy\b/i, cue: /./, not: /^$/, ja: [[/ペストリーはねっとりしています/g, 'パイ生地がべちゃっとしています']] },
    { en: /\bteething\b/i, cue: /./, not: /^$/, ja: [[/歯が生えるのを待っています/g, '歯が生えかけています']] },
    // 体・身なり (228〜239)
    { en: /\b(your|his|my) fly( is|'s) (undone|open|down)\b|\bflies are (undone|open|down)\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?フライは元に戻されます/g, 'ズボンのチャックが開いています'], [/(?:あなたの)?フライが開いています/g, 'ズボンのチャックが開いています']] },
    { en: /\bnose( is|'s) running\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?鼻が走っています/g, '鼻水が出ています']] },
    { en: /\bladder in (your|my|her) tights\b/i, cue: /./, not: /^$/, ja: [[/タイツにはしごがあります/g, 'タイツが伝線しています']] },
    { en: /\buntucked\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?シャツはくっついていません/g, 'シャツの裾が出ています']] },
    { en: /\b(look|looks|feel|feeling|am|I'?m) shattered\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたは)?粉々になっているように見えます/g, 'くたくたに見えます'], [/粉々になっています/g, 'くたくたです']] },
    { en: /\bpins and needles\b/i, cue: /./, not: /^$/, ja: [[/(.+?)にピンと針があります/g, '$1がしびれています'], [/ピンと針があります/g, 'しびれています']] },
    { en: /\bgot a stitch\b/i, cue: /./, not: /\b(sew|sewing|needle|stitches)\b/i, ja: [[/ステッチがあります/g, '脇腹が痛いです']] },
    { en: /\bsplinter\b/i, cue: /./, not: /^$/, ja: [[/破片があります/g, 'とげが刺さりました'], [/破片が刺さりました/g, 'とげが刺さりました']] },
    { en: /\bears popped\b/i, cue: /./, not: /^$/, ja: [[/(?:私の)?耳が飛行機に飛び出しました/g, '飛行機で耳がキーンとなりました'], [/耳が飛び出しました/g, '耳がキーンとなりました']] },
    { en: /\b(foot|leg|arm|hand)( has|'s) gone to sleep\b/i, cue: /./, not: /^$/, ja: [[/(?:私の)?(足|脚|腕|手)は眠りについた/g, '$1がしびれた'], [/(?:私の)?(足|脚|腕|手)は眠りにつきました/g, '$1がしびれました']] },
    { en: /\bpulled a muscle\b/i, cue: /./, not: /^$/, ja: [[/筋肉を引っ張った/g, '筋を痛めた'], [/筋肉を引っ張りました/g, '筋を痛めました']] },
    { en: /\bstubbed\b/i, cue: /./, not: /^$/, ja: [[/つま先を突き刺しました/g, 'つま先をぶつけました'], [/つま先を突き刺した/g, 'つま先をぶつけた']] },
    // 家での指示 (240〜270)
    { en: /\bwith your mouth full\b/i, cue: /./, not: /^$/, ja: [[/口いっぱいに話さないで/g, '口に物を入れたまま話さないで']] },
    { en: /\blights out in (\w+) minutes\b/i, cue: /./, not: /^$/, ja: [[/(\d+)\s?分で消灯してください/g, '$1分後に消灯です']] },
    { en: /\bturn the tap off\b|\bturn off the tap\b/i, cue: /./, not: /^$/, ja: [[/タップを正しくオフにします/g, '蛇口をしっかり閉めてください'], [/タップを(?:正しく)?オフにして/g, '蛇口をしっかり閉めて'], [/タップをオフにします/g, '蛇口を閉めてください']] },
    { en: /\bput the (toilet )?seat down\b/i, cue: /./, not: /\bcar seat\b/i, ja: [[/シートを下に置きます/g, '便座を下ろしてください'], [/シートを下に置いて/g, '便座を下ろして']] },
    { en: /\bopen the window a crack\b/i, cue: /./, not: /^$/, ja: [[/^窓を開けてひび割れ.*$/, '窓を少しだけ開けてください。']] },
    { en: /\bprop the (door|gate|window) open\b/i, cue: /./, not: /^$/, ja: [[/(ドア|門|窓)を開けます/g, '$1を開けたままにしてください'], [/(ドア|門|窓)を開けて/g, '$1を開けたままにして']] },
    { en: /\brun (yourself|me|him|her) a bath\b/i, cue: /./, not: /^$/, ja: [[/自分でお風呂に入れて/g, 'お風呂を入れて']] },
    { en: /\bput the plug in\b/i, cue: /\b(sink|bath|basin)\b/i, not: /^$/, ja: [[/プラグを(シンク|浴槽|お風呂|洗面台)に入れ/g, '$1に栓をし']] },
    { en: /\bgive the (plants|flowers|garden|tomatoes) a drink\b/i, cue: /./, not: /^$/, ja: [[/に飲み物を与えます/g, 'に水をやってください'], [/に飲み物を与えて/g, 'に水をやって']] },
    { en: /\bgive the (cat|dog|puppy|kitten|horse|rabbit) a stroke\b/i, cue: /./, not: /^$/, ja: [[/(.+?)に脳卒中を与えます/g, '$1をなでてください'], [/(.+?)に脳卒中を与えて/g, '$1をなでて']] },
    // オーブンのドアには十分なスクラブが必要です (DA50, 2026-12-09): “needs a good scrub”, the same approved entry (250).
    // 車は十分な洗濯が必要です (DC50, 2026-12-09): “needs a good wash”, the same approved entry (250).
    // フロント ステップには適切なスイープが必要です (DD50, 2026-12-09): “needs a good sweep”, the same approved entry (250).
    { en: /\bneeds? a (?:good |proper |real )?sweep\b/i, cue: /./, not: /\bchimney\b/i, ja: [[/(?:には|は)(?:適切な|十分な|良い|しっかりした)?スイープが必要です/g, 'はしっかり掃く必要があります'], [/(?:には|は)(?:適切な|十分な|良い|しっかりした)?スイープが必要だ/g, 'はしっかり掃く必要がある']] },
    { en: /\bneeds? a (?:good |proper |real )?(?:wash|clean)\b/i, cue: /./, not: /\b(clothes|shirt|jumper|dress|trousers|socks|towels?|sheets|laundry|washing)\b/i, ja: [[/(?:には|は)(?:十分な|良い|しっかりした)?洗濯が必要です/g, 'はしっかり洗う必要があります'], [/(?:には|は)(?:十分な|良い|しっかりした)?洗濯が必要だ/g, 'はしっかり洗う必要がある']] },
    { en: /\bneeds? a (?:good |proper |real )?scrub\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)(?:十分な|良い|しっかりした)?スクラブが必要です/g, 'はしっかりこすり洗いする必要があります'], [/(?:には|は)(?:十分な|良い|しっかりした)?スクラブが必要だ/g, 'はしっかりこすり洗いする必要がある']] },
    { en: /\bgive (the|this|that) (\w+) a (good )?scrub\b/i, cue: /./, not: /^$/, ja: [[/(.+?)に良いスクラブを与えます/g, '$1をしっかりこすり洗いしてください'], [/(.+?)にスクラブを与えます/g, '$1をこすり洗いしてください']] },
    { en: /\btake the washing off the line\b/i, cue: /./, not: /^$/, ja: [[/洗濯物から洗い流して/g, '物干しから洗濯物を取り込んで']] },
    { en: /\blie-in\b/i, cue: /./, not: /^$/, ja: [[/寝そべって/g, '朝寝坊して']] },
    { en: /\bdo your teeth\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?歯をやって/g, '歯を磨いて']] },
    { en: /\bdo up your (coat|jacket|buttons|zip)\b/i, cue: /./, not: /^$/, ja: [[/(コート|ジャケット|上着)を着て/g, '$1のボタンを留めて']] },
    { en: /\bget the door\b/i, cue: /./, not: /^$/, ja: [[/ドアを手に入れましょう/g, 'ドアに出てください'], [/ドアを手に入れて/g, 'ドアに出て']] },
    { en: /\bgo easy on\b/i, cue: /./, not: /^$/, ja: [[/(.+?)を簡単に食べて/g, '$1は控えめにして']] },
    { en: /\bkeep the change\b/i, cue: /./, not: /^$/, ja: [[/変更を保持します/g, 'おつりは取っておいてください'], [/変更を保持して/g, 'おつりは取っておいて']] },
    { en: /\blet the tea brew\b/i, cue: /./, not: /^$/, ja: [[/お茶を淹れましょう/g, 'お茶を蒸らしてください'], [/お茶を淹れて/g, 'お茶を蒸らして']] },
    { en: /\brun the tap\b/i, cue: /./, not: /^$/, ja: [[/寒くなるまで蛇口を動かします/g, '冷たくなるまで水を出してください'], [/寒くなるまで蛇口を動かして/g, '冷たくなるまで水を出して']] },
    { en: /\brun a comb through\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?髪にくしを走らせます/g, '髪をくしでとかしてください'], [/(?:あなたの)?髪にくしを走らせて/g, '髪をくしでとかして']] },
    { en: /\bhelp yourself to\b/i, cue: /./, not: /^$/, ja: [[/もっと(.+?)を自分で手伝ってください/g, '$1をもっと自由に取ってください'], [/(.+?)を自分で手伝ってください/g, '$1を自由に取ってください']] },
    { en: /^\s*say thank you to\b/i, cue: /./, not: /^$/, ja: [[/^(.+?)に感謝します/, '$1にありがとうと言ってください']] },
    { en: /\bdawdl(e|ing)\b/i, cue: /./, not: /^$/, ja: [[/そんなことしないで/g, 'ぐずぐずしないで']] },
    { en: /\bwinding (\w+ )+up\b/i, cue: /./, not: /^$/, ja: [[/を巻き上げるのはやめましょう/g, 'をからかうのはやめてください'], [/を巻き上げるのはやめて/g, 'をからかうのはやめて']] },
    { en: /\bpulling faces\b/i, cue: /./, not: /^$/, ja: [[/顔を引っ張るのはやめましょう/g, '変な顔をするのはやめてください'], [/顔を引っ張るのはやめて/g, '変な顔をするのはやめて']] },
    { en: /^\s*stop showing off\b/i, cue: /./, not: /^$/, ja: [[/^Stop showing off[.!]?$/i, '見せびらかすのはやめてください。']] },
    { en: /\bstop moaning\b/i, cue: /./, not: /^$/, ja: [[/うめき声はやめましょう/g, '文句を言うのはやめてください'], [/うめき声はやめて/g, '文句を言うのはやめて']] },
    { en: /\bpicking at your food\b/i, cue: /./, not: /^$/, ja: [[/食べ物を選ぶのはやめましょう/g, '食べ物をつつくのはやめてください'], [/食べ物を選ぶのはやめて/g, '食べ物をつつくのはやめて']] },
    { en: /\bbanging the door\b/i, cue: /./, not: /^$/, ja: [[/ドアを叩かないで/g, 'ドアをバタンと閉めないで']] },
    { en: /\bhave you seen (the|my|your|our)\b/i, cue: /./, not: /\b(?:forecast|film|movie|news|play|show|programme|program|episode|series|exhibition|game|match|email|message|price|view|garden|photos?|pictures?)\b/i, ja: [[/を見たことがありますか|を見ましたか/g, 'を見かけませんでしたか'], [/を見た(?:の)?(?=[？?])/g, 'を見かけませんでしたか']] }, // を見ましたか / を見た？ too: 私のヘッドフォンを見たの？ (Sho, 2026-12-10)
    { en: /\bhave you seen (?:them|it)\b/i, cue: /\b(?:can't find|cannot find|lost|looking for|missing)\b/i, not: /^$/, ja: [[/(^|[。、])見たことがありますか|(^|[。、])見ましたか/g, (m, a, b) => (a || b || '') + '見かけませんでしたか']] },
    // あいさつ・ひとこと (271〜284)
    { en: /^\s*good job\b/i, cue: /./, not: /^$/, ja: [[/^頑張れ/, 'よくやったね'], [/^頑張って/, 'よくやったね']] },
    { en: /^\s*nice one\b/i, cue: /./, not: /^$/, ja: [[/ナイスワン/g, 'いいね']] },
    { en: /^\s*spot on\b/i, cue: /./, not: /^$/, ja: [[/^スポット(?:です)?[。！!]?$/, 'その通りです。']] },
    { en: /\bmind how you go\b/i, cue: /./, not: /^$/, ja: [[/どうやって行くか気をつけて/g, '気をつけて帰って']] },
    { en: /^\s*after you\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/^あなたの後(?:です)?[。！!]?$/, 'お先にどうぞ。']] },
    { en: /^\s*there you are\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/^そこにいます[。！!]?$/, 'はい、どうぞ。']] },
    { en: /^\s*up you get\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/^あなたが得(?:る|ます)[。！!]?$/, 'さあ、起きて。']] },
    { en: /^\s*in you go\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/^あなたが行(?:く|きます)[。！!]?$/, 'さあ、入って。']] },
    { en: /^\s*over to you\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/^あなたに[。！!]?$/, 'あなたの番です。']] },
    { en: /\bpopping out\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?ちょうど飛び出しています/g, 'ちょっと出かけてきます'], [/飛び出しています/g, '出かけてきます']] },
    { en: /\bI'?ll be (\w+) minutes\b/i, cue: /./, not: /^$/, ja: [[/^(?:私は)?(\d+)\s?分です/, '$1分で済みます']] },
    { en: /\bI'?m on my way\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?途中です/g, '今向かっています']] },
    { en: /\bcheers for the lift\b|\bthanks for the lift\b/i, cue: /./, not: /^$/, ja: [[/リフトに乾杯/g, '車で送ってくれてありがとう'], [/リフトをありがとう/g, '車で送ってくれてありがとう']] },
    // love as a vocative (284): 愛. Leave it out. “Night, love.” → 夜、愛 is the good-night greeting.
    { en: /,\s*love\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/^夜、愛([。！!]?)$/, 'おやすみなさい$1'], [/、愛([。！!]?)$/, '$1']] },
    // Stop Xing (seen 5 times in the sweep: XE36・XE37・XE38・XE40・XE44): the draft says “let's stop” (やめましょう). A form rule.
    { en: /^\s*(please\s+)?stop \w+ing\b/i, cue: /./, not: /\b(let'?s|we)\b/i, ja: [[/のはやめましょう([。！!]?)$/, 'のはやめてください$1'], [/はやめましょう([。！!]?)$/, 'はやめてください$1']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 286〜295・CK50)。290 は郵便の「届いた」に限る(SNS の投稿は arrived と言わない)。 =====
    { en: /\b(collect|pick up)\b.{0,20}\b(kids|children|son|daughter|boys|girls|him|her|them)\b|\b(collect|pick)\b.{0,6}\b(kids|children)\b.{0,10}\bup\b/i, cue: /\b(school|nursery|club|practice|station|airport|party)\b/i, not: /^$/, ja: [[/を集められ/g, 'を迎えに行け'], [/を集めることができ/g, 'を迎えに行くことができ'], [/を集めて/g, 'を迎えに行って'], [/を集め/g, 'を迎えに行き']] },
    { en: /\b(left|leave|leaving) the (lid|cap|top) off\b/i, cue: /./, not: /^$/, ja: [[/(.{1,8}?)から蓋をした/g, '$1の蓋を開けっぱなしにした'], [/(.{1,8}?)から蓋を外した/g, '$1の蓋を開けっぱなしにした']] },
    { en: /\bclear(ing|ed)? (the|away the) snow\b/i, cue: /./, not: /^$/, ja: [[/雪解け/g, '雪かき'], [/雪をクリア/g, '雪かき']] },
    { en: /\blay(ing)? the table\b/i, cue: /./, not: /^$/, ja: [[/テーブルを置いて/g, '食卓の用意をして'], [/テーブルを置きます/g, '食卓の用意をします'], [/テーブルを置く/g, '食卓の用意をする'], [/テーブルを敷いて/g, '食卓の用意をして'], [/テーブルを寝かせて/g, '食卓の用意をして'], [/テーブルを寝かせます/g, '食卓の用意をします'], [/テーブルを寝かせる/g, '食卓の用意をする']] },
    { en: /\bpost('s| has| is)? (arrived|come|here)\b|\bpost came\b/i, cue: /./, not: /\b(blog|online|instagram|facebook|twitter|social|forum|thread|feed)\b/i, ja: [[/投稿/g, '郵便'], [/^あっという間に、/, '早く、']] },
    { en: /^\s*shall i make you an? /i, cue: /./, not: /^$/, ja: [[/^(.{1,12}?)にしましょうか/, '$1を作りましょうか']] },
    { en: /\bwatch your head\b/i, cue: /./, not: /^$/, ja: [[/頭を観察して/g, '頭上に気をつけて'], [/頭を見て/g, '頭上に気をつけて']] },
    { en: /\bcling ?film\b/i, cue: /./, not: /^$/, ja: [[/粘着フィルム/g, 'ラップ'], [/しがみつくフィルム/g, 'ラップ']] },
    { en: /,\s*petal\s*[,.!?]/i, cue: /./, not: /^$/, ja: [[/、ペタル(?=、)/g, ''], [/、ペタル([。！!？?])$/, '$1']] },
    { en: /\bkeys\b/i, cue: /\b(left|lost|find|found|car|house|door|front|hook|forgot|where|my|your|the)\b/i, not: /\b(keyboard|laptop|computer|typing|piano|answer|key ?words?)\b/i, ja: [[/キー(?![ボワホー])/g, '鍵']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 296〜307・CL50)。 =====
    { en: /\blean(ing)? back\b/i, cue: /\b(chair|stool|seat|bench)\b/i, not: /^$/, ja: [[/に背を向けない/g, 'に寄りかからない'], [/で背を向けない/g, 'で寄りかからない'], [/にもたれないで/g, 'に寄りかからないで']] },
    { en: /\b(fetch|get) the (washing|laundry) in\b/i, cue: /./, not: /^$/, ja: [[/洗濯物を送って/g, '洗濯物を取り込んで'], [/洗濯物を取って/g, '洗濯物を取り込んで'], [/洗濯物を持って/g, '洗濯物を取り込んで']] },
    { en: /\b(shoe ?laces?|laces?) (is|are|has come|have come|'s) undone\b/i, cue: /./, not: /^$/, ja: [[/は元に戻しました/g, 'がほどけています'], [/は元に戻した/g, 'がほどけている'], [/が元に戻されています/g, 'がほどけています'], [/は元に戻っています/g, 'がほどけています']] },
    { en: /\bkeep(ing)? an eye on\b/i, cue: /./, not: /^$/, ja: [[/に目を向けていませんか/g, 'を見ていてもらえませんか'], [/に目を向けていてもらえ/g, 'を見ていてもらえ'], [/に目を向けて/g, 'を見ていて'], [/に目を光らせて/g, 'を見ていて']] },
    { en: /\biced over\b/i, cue: /./, not: /^$/, ja: [[/が冷えました/g, 'が凍りました'], [/が冷えた/g, 'が凍った'], [/が氷結しました/g, 'が凍りました']] },
    { en: /\btake the (washing|laundry) (off|in from) the line\b/i, cue: /./, not: /^$/, ja: [[/洗い流して/g, '洗濯物を取り込んで'], [/洗濯物をラインから外して/g, '洗濯物を取り込んで'], [/洗濯物を線から外して/g, '洗濯物を取り込んで']] },
    { en: /\bkeep it down\b/i, cue: /./, not: /^$/, ja: [[/^やめてください/, '静かにしてください'], [/^やめて/, '静かにして'], [/それを下げて/g, '静かにして'], [/下げておいて/g, '静かにして']] },
    { en: /^\s*well done on (your|the) /i, cue: /./, not: /^$/, ja: [[/^よくやった(.{1,12}?)([。！!]?)$/, '$1、よく頑張ったね$2'], [/^(.{1,12}?)、?よくやりました([。！!]?)$/, '$1、よく頑張りましたね$2']] },
    { en: /\bI'?ll do the \w+/i, cue: /\b(chop|peel|slice|wash|dry|cut|onions?|carrots?|potatoes?|veg|vegetables|salad|dishes)\b/i, not: /^$/, ja: [[/(?:私が|私は)?([^、。]{1,6}?)を作ります/g, '$1は私がやります'], [/(?:私が|私は)?([^、。]{1,6}?)を作る/g, '$1は私がやる']] },
    { en: /\brun (you |him |her |them |me |us )?a bath\b/i, cue: /./, not: /^$/, ja: [[/お風呂に入れ/g, 'お風呂を入れ'], [/お風呂を走らせ/g, 'お風呂を入れ'], [/風呂に入れ/g, '風呂を入れ']] },
    { en: /\bchippy\b/i, cue: /./, not: /^$/, ja: [[/チッピー/g, 'フィッシュアンドチップスの店'], [/チッピ/g, 'フィッシュアンドチップスの店']] },
    { en: /\bfold (the |in the )?[\w ]{1,20}? into\b/i, cue: /\b(mixture|batter|dough|cream|egg whites?|flour|bowl)\b/i, not: /^$/, ja: [[/を混合物に入れ/g, 'を生地にさっくり混ぜ'], [/を混合物に折り込/g, 'を生地にさっくり混ぜ込'], [/を混合物に折りたた/g, 'を生地にさっくり混ぜ込']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 308〜321・CM50)。315 は文脈で決める(Sho 注記): 救急の文脈だけ絆創膏、壁・天井・左官の文脈は石膏のまま。 =====
    { en: /\breach (?:the |that |this |my |your |a |an |some )?[\w ]{1,20}? (?:down )?for me\b/i, cue: /./, not: /^$/, ja: [[/にたどり着けますか/g, 'を取ってもらえますか'], [/にたどり着ける/g, 'を取ってもらえる'], [/に手が届きますか/g, 'を取ってもらえますか'], [/に届きますか/g, 'を取ってもらえますか']] },
    { en: /\bdrop (?:off )?(?:the |this |that |these |those |my |your |a |an )?[\w ]{1,20}? (?:off )?at the post office\b/i, cue: /./, not: /^$/, ja: [[/を落とすことができますか/g, 'を出してきてもらえますか'], [/を落とすことはできますか/g, 'を出してきてもらえますか'], [/を落として/g, 'を出してきて'], [/を落とす/g, 'を出してくる']] },
    { en: /\b(?:your|my|his|her|their) fringe needs a trim\b/i, cue: /./, not: /^$/, ja: [[/フリンジ(?:に)?は(?:トリム|トリミング|カット)が必要です/g, '前髪を少し切ったほうがいいです'], [/フリンジ(?:に)?は(?:トリム|トリミング|カット)が必要だ/g, '前髪を少し切ったほうがいい']] },
    // pick up a loaf on the way back → パンを拾って (CN20, 2026-12-08): the same approved entry (311), “pick up”.
    { en: /\bpick(?:ing)? up (?:some |a |the )?(?:milk|bread|loaf|eggs|butter|coffee|tea|teabags)\b/i, cue: /\b(on (?:your|the|my) way|shop|store|home|back)\b/i, not: /^$/, ja: [[/(牛乳|パン|卵|バター|コーヒー|紅茶)を拾って/g, '$1を買ってきて'], [/(牛乳|パン|卵|バター|コーヒー|紅茶)を拾う/g, '$1を買ってくる']] },
    { en: /\bgrab(?:bing)? (?:some |a |the )?(?:milk|bread|loaf|eggs|butter|coffee|tea|teabags)\b/i, cue: /\b(on (?:your|the|my) way|shop|store|home|back)\b/i, not: /^$/, ja: [[/(牛乳|パン|卵|バター|コーヒー|紅茶)を(?:飲んで|食べて|つかんで|掴んで|手に取って|取って)(?:きて)?/g, '$1を買ってきて'], [/(屋|店|ショップ)から(牛乳|パン|卵|バター)を買ってきて/g, '$1で$2を買ってきて'], [/を買ってきてみませんか/g, 'を買ってきてもらえませんか']] },
    { en: /,\s*duck\s*[,.!?]/i, cue: /./, not: /^$/, ja: [[/、アヒル(?=、)/g, ''], [/、アヒル([。！!？?])$/, '$1']] },
    { en: /\b(?:curtains?|room|house|garden|kitchen|hall|car|shoes|coat|suit|jacket|shirt|sofa|table|uniform|outfit|hair|hedge|fence|door|window|wallpaper|carpet|cushions?) (?:looks?) (?:very |really |so |quite )?smart\b/i, cue: /./, not: /^$/, ja: [[/賢く見えます/g, 'すてきです'], [/賢く見える/g, 'すてきだ'], [/頭が良さそうです/g, 'すてきです']] },
    { en: /\bcod\b/i, cue: /\b(chips?|chippy|fish|batter|fillet|dinner|tea|supper|lunch|eat|cook|bake|fry|shop|menu|order|decent)\b/i, not: /\bcash on delivery\b/i, ja: [[/まともな代金引換をします/g, 'タラがなかなかおいしいです'], [/代金引換/g, 'タラ'], [/代引き/g, 'タラ']] },
    // 315: plasters = 絆創膏 only in a first-aid context; plaster on walls / ceilings stays 石膏 (Sho 2026-12-08).
    { en: /\b(?:plasters|sticking plasters?|a plaster (?:on|for))\b/i, cue: /./, not: /\b(walls?|ceilings?|plasterboard|plastering|plasterer|paint|cast|mou?ld|sand|cracks?|skim|render|of paris|builders?|dust|bag|bags|trowel|lath|drywall)\b/i, ja: [[/石膏/g, '絆創膏'], [/プラスター/g, '絆創膏'], [/漆喰/g, '絆創膏'], [/しっくい/g, '絆創膏']] },
    { en: /\bconkers?\b/i, cue: /./, not: /^$/, ja: [[/コンカーが倒れ/g, 'トチの実が落ち'], [/コンカー/g, 'トチの実']] },
    { en: /\b(?:my|your|his|her|our|their) (?:nan|nanna|nana)\b/i, cue: /./, not: /\b(bread|naan|curry|garlic|tandoori|keema|peshwari)\b/i, ja: [[/(?<![ァ-ヶー])(?:ナンナ|ナナ|ナン)(?![ァ-ヶー])/g, 'おばあちゃん']] },
    { en: /\bclothes ?pegs?\b/i, cue: /./, not: /^$/, ja: [[/洋服ペグ/g, '洗濯ばさみ'], [/衣類ペグ/g, '洗濯ばさみ'], [/服のペグ/g, '洗濯ばさみ'], [/洗濯ペグ/g, '洗濯ばさみ'], [/洋服のペグ/g, '洗濯ばさみ']] },
    { en: /\b(?:I'?ve|I have) left (?:your|his|her|their|the) (?:dinner|tea|supper|lunch|plate|food|breakfast) in the (?:oven|fridge|microwave)\b/i, cue: /./, not: /^$/, ja: [[/に残しました/g, 'に入れておきました'], [/に残した/g, 'に入れておいた']] },
    { en: /\bpoppet\b/i, cue: /./, not: /^$/, ja: [[/、ポペット(?=、)/g, ''], [/、ポペット([。！!？?])$/, '$1'], [/^ポペット、/, '']] },
    { en: /\b(?:frost|cold|heat|drought|snow|ice|wind) (?:has |have )?killed (?:my|the|our|all the|her|his|their) \w+/i, cue: /./, not: /^$/, ja: [[/を殺しました/g, 'を枯らしました'], [/を殺した/g, 'を枯らした']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 322〜334・CN50)。 =====
    { en: /\btake the long way (?:home|back|round)\b/i, cue: /./, not: /^$/, ja: [[/長い(?:道のり|道)を(?:([^、。]{1,10}?)を)?家に持ち帰り/g, (m, a) => (a ? a + 'を' : '') + '遠回りして帰り'], [/長い(?:道のり|道)を(?:([^、。]{1,10}?)を)?家に帰り/g, (m, a) => (a ? a + 'を' : '') + '遠回りして帰り']] },
    { en: /\btake (?:these |those |the |this |that |my |your |our )?[\w ]{0,15}?back to the library\b/i, cue: /./, not: /^$/, ja: [[/図書館に持ち帰ることができますか/g, '図書館に返してきてもらえますか'], [/図書館に持ち帰ることはできますか/g, '図書館に返してきてもらえますか'], [/図書館に持ち帰って/g, '図書館に返してきて'], [/図書館に持ち帰る/g, '図書館に返してくる'], [/図書館に持ち帰り/g, '図書館に返しに行き']] },
    { en: /\bairing cupboard\b/i, cue: /./, not: /^$/, ja: [[/空気中の食器棚/g, '乾燥用の戸棚'], [/エアリング(?:カップボード|食器棚)/g, '乾燥用の戸棚'], [/通気(?:用の)?食器棚/g, '乾燥用の戸棚'], [/換気口棚/g, '乾燥用の戸棚']] },
    { en: /\bschool play\b/i, cue: /./, not: /^$/, ja: [[/学校のプレー/g, '学校の劇'], [/学校のプレイ/g, '学校の劇'], [/スクールプレイ/g, '学校の劇'], [/学校の遊び/g, '学校の劇']] },
    { en: /\bbin ?bags?\b|\bbin liners?\b/i, cue: /./, not: /^$/, ja: [[/ビンバッグ/g, 'ゴミ袋'], [/ビン袋/g, 'ゴミ袋'], [/瓶袋/g, 'ゴミ袋'], [/ビンライナー/g, 'ゴミ袋']] },
    { en: /^\s*alright\s*,\s*(?:love|mate|pet|duck|petal|darling)\s*,/i, cue: /./, not: /^$/, ja: [[/^(?:オーケー|大丈夫|わかりました|了解|よし)、(?:愛しい人|恋人|愛|相棒|ペット|アヒル|仲間|ダーリン)、/, 'やあ、']] },
    { en: /\bsecateurs\b/i, cue: /./, not: /^$/, ja: [[/裁判官/g, '剪定ばさみ'], [/セカチュール/g, '剪定ばさみ'], [/セカテュール/g, '剪定ばさみ']] },
    { en: /\bhalf past\b/i, cue: /./, not: /^$/, ja: [[/半分過ぎに/g, '半に'], [/半分過ぎ/g, '半'], [/半分を過ぎ/g, '半']] },
    { en: /^\s*steady on\b/i, cue: /./, not: /^$/, ja: [[/^(?:着実に|安定して|しっかりと)、/, '落ち着いて、'], [/^(?:着実に|安定して)/, '落ち着いて']] },
    { en: /\bcongratulations on (?:the|your) new (?:flat|house|home|place)\b/i, cue: /./, not: /^$/, ja: [[/^(?:新築|新しいフラット|新しいアパート|新しい家|新居)(?:の|に)?おめでとうございます/, '新居おめでとうございます']] },
    { en: /\bsleep well\s*\?/i, cue: /./, not: /^$/, ja: [[/よく寝る[？?]/g, 'よく眠れた？'], [/よく寝ますか[？?]/g, 'よく眠れましたか？'], [/よく眠る[？?]/g, 'よく眠れた？'], [/よく眠りますか[？?]/g, 'よく眠れましたか？']] },
    { en: /\b(?:radiator|kettle|oven|stove|hob|iron|pan|plate|dish|tray|cup|mug|water|soup|tea|coffee|bath|handle|pot)\b.*\bit'?s (?:very |really |too |still )?hot\b/i, cue: /./, not: /\b(weather|day|today|outside|summer|room|in here|sun)\b|\b(when|if|because|while|since|as) it'?s\b/i, ja: [[/暑いです/g, '熱いです'], [/暑い/g, '熱い']] },
    { en: /\bsun(?:'s| is) in (?:my|your|our|his|her) eyes\b/i, cue: /./, not: /^$/, ja: [[/太陽が(?:私の|あなたの|僕の)?目にあります/g, '日がまぶしいです'], [/太陽が(?:私の|あなたの|僕の)?目にある/g, '日がまぶしい'], [/太陽が目に眩しいです/g, '日がまぶしいです']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 335〜355・CO50)。 =====
    // keep it down (905) extended (CP32, 2026-12-08): the draft dropped the order and kept the reason; put the order back.
    { en: /^\s*keep (?:it|your voices?|the noise) down\s*,/i, cue: /./, not: /^$/, ja: [[/^(?!静か|やめ|それを下げ|下げ)([^、。]+)([。！!]?)$/, '静かにして、$1$2']] },
    { en: /\ballotments?\b/i, cue: /./, not: /\ballotments? of\b|\b(budget|quota|shares?|tickets?|seats?)\b/i, ja: [[/割り当て地/g, '市民菜園'], [/割り当て/g, '市民菜園'], [/割当地/g, '市民菜園'], [/割当/g, '市民菜園']] },
    { en: /\bsplash(?:ing)? (?:about |around )?in (?:the )?puddles?\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,10}?)の靴の水たまりに飛び散ら/g, '$1の靴のまま水たまりでバシャバシャし'], [/水たまり(?:に|で)飛び散ら/g, '水たまりでバシャバシャし'], [/水たまり(?:に|で)はね(?:ら|散ら)/g, '水たまりでバシャバシャし']] },
    { en: /\bnip (?:to|down to|out to|round to|over to) the chemist'?s?\b|\bthe chemist'?s\b/i, cue: /./, not: /^$/, ja: [[/化学者とつながれますか/g, 'ちょっと行ってきてもらえますか'], [/化学者に(?:つながれ|接続でき)ますか/g, 'ちょっと行ってきてもらえますか'], [/化学者とつながる/g, 'ちょっと行ってくる'], [/化学者/g, '薬局']] },
    { en: /\bfinished (?:off )?(?:the |all the |my |your |our )?(biscuits|cake|chocolates?|crisps|cookies|sweets|pie|bread|cereal|ice cream|cheese|scones?)\b/i, cue: /./, not: /^$/, ja: [[/を完成させたのは/g, 'を全部食べたのは'], [/を完成させました/g, 'を全部食べました'], [/を完成させた/g, 'を全部食べた'], [/を仕上げました/g, 'を全部食べました'], [/を仕上げた/g, 'を全部食べた']] },
    { en: /\b(?:in|into) (?:a|the) tub\b/i, cue: /\b(rice|leftovers?|leftover|soup|butter|ice cream|yogh?urt|sauce|stew|curry|food|biscuits|beans|pasta)\b/i, not: /\b(bath|bubbles?|hot tub|soak)\b/i, ja: [[/浴槽/g, '容器'], [/バスタブ/g, '容器']] },
    { en: /\bgutters? (?:need|needs|want|wants) (?:clearing|cleaning|doing)(?: out)?\b/i, cue: /./, not: /^$/, ja: [[/溝が(?:晴れる|クリアされる|片付けられる|掃除される)必要があります/g, '雨どいを掃除する必要があります'], [/溝が(?:晴れる|クリアされる|片付けられる|掃除される)必要がある/g, '雨どいを掃除する必要がある'], [/溝を(?:晴らす|クリアする|掃除する)/g, '雨どいを掃除する']] },
    { en: /\bfetch the post on your way in\b/i, cue: /./, not: /^$/, ja: [[/途中で投稿を取得できますか/g, '入るついでに郵便物を取ってきてもらえますか']] },
    { en: /\b(?:fetch|get|grab|bring in|pick up) the post\b/i, cue: /./, not: /\b(blog|forum|online|social|instagram|facebook|reddit|tweet|job)\b/i, ja: [[/投稿を取得できますか/g, '郵便物を取ってきてもらえますか'], [/投稿を取得して/g, '郵便物を取ってきて'], [/投稿を取得/g, '郵便物を取って']] },
    { en: /,\s*pet\s*[,.!?]|^\s*(?:hiya|hi|hello|morning|night|ta|thanks)\s*,?\s*pet\b/i, cue: /./, not: /\b(my|your|the|a|our|his|her|their) pet\b|\bpets\b/i, ja: [[/、ペット(?:さん)?、/g, '、'], [/、ペット(?:さん)?([。！!？?])/g, '$1']] },
    { en: /\bmist(?:ed|s|ing)? up\b/i, cue: /./, not: /^$/, ja: [[/めちゃくちゃになりました/g, '曇りました'], [/めちゃくちゃになった/g, '曇った'], [/霧がかかりました/g, '曇りました'], [/霧がかかった/g, '曇った']] },
    { en: /\bspirit levels?\b/i, cue: /./, not: /^$/, ja: [[/精神レベル/g, '水準器'], [/スピリットレベル/g, '水準器']] },
    { en: /\b(?:saved|kept) you (?:a|some) (?:slice|piece|bit)\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,10}?)の(?:スライス|一切れ|一片|ピース)を保存しました/g, 'あなたに$1を一切れ取っておきました'], [/([^、。]{1,10}?)の(?:スライス|一切れ|一片|ピース)を保存した/g, 'あなたに$1を一切れ取っておいた'], [/を保存しました/g, 'を取っておきました'], [/を保存した/g, 'を取っておいた']] },
    { en: /^\s*pipe down\b/i, cue: /./, not: /^$/, ja: [[/^パイプを下げて/, '静かにして'], [/^パイプダウン/, '静かにして']] },
    // 347 + 508 (Sho 2026-12-09: まとめる): the pub by / on / near the green.
    { en: /\bpub (?:by|on|near|opposite) the (?:village )?green\b/i, cue: /./, not: /^$/, ja: [[/パブ ?(?:バイ|オン|ニア) ?ザ ?(?:ビレッジ ?)?グリーン/g, '広場のそばのパブ'], [/(?:グリーン|緑)の(?:そば|近く|横|上)のパブ/g, '広場のそばのパブ']] },
    { en: /\b(?:run|put|push|get) the hoover (?:round|around|over)\b/i, cue: /./, not: /^$/, ja: [[/フーバー ?ラウンドを実行し/g, '掃除機をかけ'], [/フーバー ?ラウンドを(?:実行|走らせ)/g, '掃除機をかけ']] },
    { en: /\bhoover\b/i, cue: /./, not: /\b(dam|edgar|herbert|institution)\b/i, ja: [[/フーバー/g, '掃除機']] },
    { en: /^\s*(?:close|shut) the (?:curtains?|doors?|windows?)\s*,\s*there'?s a draught\b/i, cue: /./, not: /^$/, ja: [[/を閉めると、ドラフトがあります/g, 'を閉めてください、すきま風が入ってきます'], [/を閉めると、ドラフトがある/g, 'を閉めて、すきま風が入ってくる']] },
    { en: /\bthere'?s a draught\b|\bdraughty\b|\bdraught (?:from|coming|under|through)\b/i, cue: /./, not: /\b(beer|ale|lager|bitter|pint|on draught|draughts)\b/i, ja: [[/ドラフトがあります/g, 'すきま風が入ってきます'], [/ドラフトがある/g, 'すきま風が入ってくる'], [/ドラフト/g, 'すきま風']] },
    { en: /\b(daffodils|tulips|crocuses|snowdrops|bluebells|bulbs|seedlings|seeds|potatoes|flowers|shoots|peas|beans|roses|lilies)\b.*\b(?:are|is) (?:just |already )?coming up\b/i, cue: /./, not: /^$/, ja: [[/がやってくる/g, 'が芽を出している'], [/がやってきます/g, 'が芽を出しています'], [/がやって来る/g, 'が芽を出している'], [/が上がってきて(いる|います)/g, 'が芽を出して$1']] },
    { en: /\bgravy\b/i, cue: /./, not: /\bjuices\b/i, ja: [[/肉汁を始め/g, 'グレービーを作り始め'], [/グレービーを始め/g, 'グレービーを作り始め'], [/肉汁/g, 'グレービー']] },
    { en: /^\s*cheerio\b/i, cue: /./, not: /^$/, ja: [[/^チェリオ/, 'じゃあね']] },
    { en: /\bsort(?:ing|ed|s)? out (?:the |my |your |that |this |our )?(?:[\w-]+ ){0,2}(legs?|taps?|doors?|hinges?|boiler|leaks?|shelf|shelves|lights?|fence|gate|drawers?|windows?|locks?|chairs?|tables?|heating|radiators?|toilet|sink|car|bike|washing machine)\b/i, cue: /./, not: /^$/, ja: [[/を整理して/g, 'を直して'], [/を整理した/g, 'を直した'], [/を整理し/g, 'を直し']] },
    { en: /\bhampers?\b/i, cue: /\b(sent|send|sends|gift|christmas|food|got|received|bought|gave|give)\b/i, not: /\b(laundry|washing|clothes|picnic)\b/i, ja: [[/(?:かご|カゴ|バスケット|ハンパー)を/g, '詰め合わせを'], [/(?:かご|カゴ|バスケット|ハンパー)が/g, '詰め合わせが']] },
    { en: /\b(?:looks?|looking) (?:absolutely |really |so )?gorgeous\b/i, cue: /./, not: /^$/, ja: [[/豪華に見えます/g, 'とてもきれいです'], [/豪華に見える/g, 'とてもきれい'], [/ゴージャスに見えます/g, 'とてもきれいです'], [/ゴージャスに見える/g, 'とてもきれい']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 356〜369・CP50)。 =====
    { en: /\bmind(?:ing)? (?:the |my |your |our )?(kids|children|baby|little ones|twins)\b/i, cue: /./, not: /^$/, ja: [[/を気遣って/g, 'を見ていて'], [/を気遣った/g, 'を見ていた'], [/を気にかけて/g, 'を見ていて']] },
    { en: /\bcarv(?:e|es|ed|ing) (?:the |a |some )?(chicken|turkey|roast|joint|meat|ham|beef|lamb|pork|duck|goose)\b/i, cue: /./, not: /^$/, ja: [[/を彫って/g, 'を切り分けて'], [/を彫った/g, 'を切り分けた'], [/を彫ります/g, 'を切り分けます'], [/を彫る/g, 'を切り分ける'], [/を彫り/g, 'を切り分け']] },
    { en: /\b(?:grab|get|bring|fetch) the washing in\b/i, cue: /./, not: /^$/, ja: [[/洗濯物を飲んで/g, '洗濯物を取り込んで'], [/洗濯物を飲む/g, '洗濯物を取り込む'], [/洗濯物を(?:つかんで|掴んで)/g, '洗濯物を取り込んで']] },
    { en: /\bwashing[- ]up liquid\b/i, cue: /./, not: /^$/, ja: [[/洗い流し(?:液)?/g, '食器用洗剤'], [/食器洗い液/g, '食器用洗剤'], [/洗浄液/g, '食器用洗剤'], [/食器用洗剤の液体/g, '食器用洗剤']] },
    { en: /,\s*love\s*[,.!?]|^\s*(?:ta|thanks|cheers|hiya|hi|hello|morning|night|alright)\s*,?\s*love\b/i, cue: /./, not: /\b(i|we|they|you) love\b|\bin love\b/i, ja: [[/、愛(?:しい人)?、/g, '、'], [/、愛(?:しい人)?([。！!？?])/g, '$1']] },
    { en: /\b(?:steamed|steaming) up\b/i, cue: /./, not: /^$/, ja: [[/すべて蒸し暑いです/g, 'すっかり曇っています'], [/すべて蒸し暑い/g, 'すっかり曇っている'], [/蒸し暑いです/g, '曇っています'], [/蒸し暑い/g, '曇っている']] },
    { en: /\bpasting tables?\b/i, cue: /./, not: /^$/, ja: [[/貼り付け(?:用の)?テーブル/g, '壁紙用の作業台'], [/ペースト(?:用の)?テーブル/g, '壁紙用の作業台']] },
    { en: /^\s*get a move on\b/i, cue: /./, not: /^$/, ja: [[/^先に進んでください/, '急いでください'], [/^先に進んで/, '急いで'], [/^先に進みます([。、])/, '急いでください$1'], [/^先に進む([。、])/, '急いで$1'], [/^動いてください/, '急いでください'], [/^動いて/, '急いで']] },
    { en: /\b(?:ripped|blew|tore|whipped) the washing off the line\b/i, cue: /./, not: /^$/, ja: [[/洗濯物から洗い流しました/g, '物干しから洗濯物を吹き飛ばしました'], [/洗濯物から洗い流した/g, '物干しから洗濯物を吹き飛ばした']] },
    { en: /\bfry-?ups?\b/i, cue: /./, not: /^$/, ja: [[/フライ ?アップ/g, 'イギリス式の朝食']] },
    { en: /\blett?ing (?:the |all the )?(?:heat|warmth|warm air) out\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたは)?熱を出しています/g, '暖かい空気が逃げています'], [/(?:あなたは)?熱を出している/g, '暖かい空気が逃げている'], [/(?:あなたは)?熱を逃がしています/g, '暖かい空気が逃げています'], [/(?:あなたは)?熱を逃がしている/g, '暖かい空気が逃げている']] },
    { en: /\bon your way out\b/i, cue: /./, not: /^$/, ja: [[/抜け道の/g, '出るときに'], [/抜け道で/g, '出るときに']] },
    { en: /,\s*it'?s (?:a bit |very |really )?wobbly\b/i, cue: /./, not: /^$/, ja: [[/^(?![^。]*(?:ぐらぐら|ぐらつ|揺れ|不安定))([^。！!]+?)([。！!]?)$/, '$1、ぐらぐらしています$2']] },
    { en: /\b(dentist|doctor|gp|hairdresser|optician|vet|clinic|hospital|surgery|barber)\b.*\bappointment\b|\bappointment\b.*\b(dentist|doctor|gp|hairdresser|optician|vet|barber)\b/i, cue: /./, not: /^$/, ja: [[/約束を移動/g, '予約を変更'], [/約束/g, '予約']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 370〜385・CQ50。374・377 は文脈限定)。 =====
    { en: /^\s*bung\b|\bbung (?:it|them|the|a|some|your|my)\b/i, cue: /./, not: /^$/, ja: [[/にたたきます/g, 'に放り込みます'], [/にたたいて/g, 'に放り込んで'], [/にたたく/g, 'に放り込む'], [/に叩きます/g, 'に放り込みます'], [/に叩いて/g, 'に放り込んで'], [/に叩く/g, 'に放り込む']] },
    { en: /\bdripping taps?\b|\btaps? (?:is |are |keeps? )?dripping\b/i, cue: /./, not: /^$/, ja: [[/滴下(?:する)?タップ/g, '水漏れしている蛇口'], [/滴(?:る|り落ちる)タップ/g, '水漏れしている蛇口'], [/滴下蛇口/g, '水漏れしている蛇口']] },
    { en: /\bpeel(?:ing)? (?:the |some |a few |those )?(spuds|potatoes|tatties)\b/i, cue: /./, not: /^$/, ja: [[/スパッドをはがして/g, 'じゃがいもの皮をむいて'], [/スパッドをはがし/g, 'じゃがいもの皮をむき'], [/スパッドの皮/g, 'じゃがいもの皮'], [/(?:じゃがいも|ジャガイモ)をはがして/g, 'じゃがいもの皮をむいて']] },
    { en: /\bspuds?\b/i, cue: /./, not: /^$/, ja: [[/スパッド/g, 'じゃがいも']] },
    { en: /\b(?:hedge|lawn|grass|garden|hair|fence|car|windows?|gutters?|bushes|roses|shed|path|patio|oven|carpet)s?\s+wants?\s+(trimming|cutting|mowing|clearing|cleaning|painting|washing|doing|sweeping)\b/i, cue: /./, not: /^$/, ja: [[/(?:トリミング|剪定|刈り込み)を望んでいます/g, '刈り込む必要があります'], [/(?:トリミング|剪定|刈り込み)を望んでいる/g, '刈り込む必要がある'], [/を望んでいます/g, 'が必要です'], [/を望んでいる/g, 'が必要だ']] },
    // 374 (Sho 2026-12-08: 文脈による): Cheers is thanks only with a thanks cue; a toast (glass, drink, everyone) stays 乾杯.
    { en: /^\s*cheers\b/i, cue: /\b(owe you|for (?:the|that|this|your|my|a|coming|helping|having|bringing|letting|doing|sorting|fixing|picking|getting)|that's (?:very |really |so )?kind|you're a (?:star|gem|lifesaver)|appreciate|lifesaver|lift|help)\b/i, not: /\b(drink|drinks|glass|glasses|toast|raise|bottoms up|pint|wine|beer|champagne|everyone|everybody|to the|to us|to you all|birthday|new year|happy)\b/i, ja: [[/^乾杯、/, 'ありがとう、'], [/^乾杯([。！!])/, 'ありがとう$1'],
        // リフト・ホームに乾杯、 (CR23, 2026-12-08): Cheers for X drafted as a toast to X.
        [/^([^、。]{1,16}?)に乾杯、/, '$1をありがとう、'], [/^([^、。]{1,16}?)に乾杯([。！!])/, '$1をありがとう$2']] },
    { en: /,\s*mate\s*[,.!?]|^\s*(?:cheers|thanks|ta|hiya|hi|hello|morning|night|sorry|bye|see you)\s*,?\s*mate\b/i, cue: /./, not: /\b(my|a|your|his|her|our|their|the|flat|room|team|class|play|school|work|best) ?mates?\b/i, ja: [[/、(?:相棒|仲間|メイト|友よ)、/g, '、'], [/、(?:相棒|仲間|メイト|友よ)([。！!？?])/g, '$1']] },
    { en: /\b(?:hair|it) looks? (?:really |so )?(?:great|lovely|nice|good|fab|brilliant|smart) (short|long)\b/i, cue: /./, not: /^$/, ja: [[/(髪|ヘア)は(短|長)く見えます/g, '$1は$2いのがよく似合っています'], [/(髪|ヘア)は(短|長)く見える/g, '$1は$2いのがよく似合っている']] },
    // 377 (Sho 2026-12-08: 文脈による): Look sharp is “hurry” only as an order at the start with a hurry cue; “you look sharp in that suit” is a compliment.
    { en: /^\s*look sharp\s*[,!.]/i, cue: /\b(arriving|coming|here|due|late|leaving|waiting|now|move|start|starting|open|opening|soon|minutes?|bus|train|taxi|guests?|boss|customers?)\b/i, not: /\b(suit|dress|outfit|jacket|tie|haircut|wearing|shirt|coat|shoes)\b/i, ja: [[/^鋭く見えます、/, '急いでください、'], [/^鋭く見える、/, '急いで、'], [/^鋭く見て(?:ください)?、/, '急いでください、'], [/^シャープに見えます、/, '急いでください、']] },
    { en: /\bfold (?:in )?(?:the |some )?(egg whites?|whites|flour|cream|mixture|berries|chocolate|sugar)\b|\bfold in\b/i, cue: /./, not: /^$/, ja: [[/を(?:軽く|優しく|そっと)?折ります/g, 'をさっくり混ぜます'], [/を(?:軽く|優しく|そっと)?折って/g, 'をさっくり混ぜて'], [/を(?:軽く|優しく|そっと)?折る/g, 'をさっくり混ぜる']] },
    { en: /\bturn (?:the |that )?(telly|tv|television|radio)\s+down\b|\bturn down the (telly|tv|television|radio)\b/i, cue: /./, not: /^$/, ja: [[/(テレビ|ラジオ)を下げて/g, '$1の音を小さくして'], [/(テレビ|ラジオ)を下げます/g, '$1の音を小さくします'], [/(テレビ|ラジオ)を下げる/g, '$1の音を小さくする']] },
    { en: /\bbrush (?:the |it |them )?[\w ]{0,15}?with (?:some |the )?(?:beaten )?(egg|milk|butter|oil|glaze|egg wash)\b/i, cue: /./, not: /^$/, ja: [[/を(溶き卵|卵|牛乳|バター|油|オイル)で磨きます/g, 'に$1を塗ります'], [/を(溶き卵|卵|牛乳|バター|油|オイル)で磨いて/g, 'に$1を塗って'], [/を(溶き卵|卵|牛乳|バター|油|オイル)で磨く/g, 'に$1を塗る']] },
    { en: /\b(?:for|on|in|onto|from) the landing\b|\blanding (?:light|carpet|window|bulb|cupboard)\b/i, cue: /\b(bulbs?|lights?|stairs|upstairs|downstairs|carpet|bedroom|hall|cupboard|window|house|bathroom)\b/i, not: /\b(plane|flight|airport|pilot|moon|runway|craft)\b/i, ja: [[/着陸(?:灯|ライト)/g, '踊り場の電気'], [/着陸用の/g, '踊り場の'], [/着陸(?:場|地)?/g, '踊り場']] },
    { en: /\b(?:pick up|collect|get) (?:a |my |the |your |his |her )?prescription\b/i, cue: /./, not: /^$/, ja: [[/処方箋を(?:もらえ|持ってくれ|受け取ってもらえ)ますか/g, '処方箋を受け取ってきてもらえますか'], [/処方箋をもらって/g, '処方箋を受け取ってきて']] },
    { en: /\bhang (?:out )?(?:the )?(washing|laundry|clothes|sheets)(?: out)?\b/i, cue: /./, not: /^$/, ja: [[/洗濯物を(?:吊るし|吊り下げ|ぶら下げ)/g, '洗濯物を干し']] },
    // ガラスを気にして、… (DF16, 2026-12-09): “Mind the X” is a warning, the approved entry (mind your head), another object.
    { en: /^\s*mind the (?!gap\b)\w+/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,12}?)を気にして(?:ください)?(?=[、。！!]|$)/, '$1に気をつけてください']] },
    { en: /\bmind your head\b/i, cue: /./, not: /^$/, ja: [[/頭を気にして/g, '頭に気をつけて'], [/頭を気にする/g, '頭に気をつける'], [/頭を気をつけて/g, '頭に気をつけて']] },
    { en: /\b(?:take|put|bring) (?:the )?recycling out\b|\brecycling\b.*\bkerb\b|\bkerb\b.*\brecycling\b/i, cue: /./, not: /^$/, ja: [[/リサイクル(?:品)?を/g, '資源ごみを'], [/縁石に/g, '道路脇に'], [/縁石まで/g, '道路脇まで']] },
    // 353 extended (CS36, 2026-12-08): the electrician is sorting it out = 直してくれる, not 整理.
    { en: /\b(?:electrician|plumber|mechanic|engineer|builder|repairman|handyman|landlord|council)\b.*\bsort(?:ing|s|ed)? (?:it|that|them|this) out\b/i, cue: /./, not: /^$/, ja: [[/整理しています/g, '直してくれます'], [/整理している/g, '直してくれる'], [/整理します/g, '直してくれます'], [/整理する/g, '直してくれる']] },
    // gutters extended (CS46, 2026-12-08): ガター in a house context is 雨どい.
    { en: /\bgutters?\b/i, cue: /\b(rain|roof|clean|clear|clearing|looked at|leaves|blocked|overflow\w*|leak\w*|ladder|house)\b/i, not: /\b(bowling|lane|ball)\b/i, ja: [[/ガター/g, '雨どい'], [/溝/g, '雨どい']] },
    // まきて (CS02 and earlier runs, 2026-12-08): 撒く has the て-form まいて.
    { en: /\b(water|watering|sprinkle|spread|scatter|sow)\b/i, cue: /./, not: /^$/, ja: [[/まきて/g, 'まいて']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 386〜398・CR50)。 =====
    { en: /\bsettling in\b/i, cue: /./, not: /^$/, ja: [[/はどうやって落ち着く(?:の|んですか|のですか)?([？?])/g, 'はもう慣れてきた$1'], [/はどのように落ち着いて(?:いますか|いる)?([？?])/g, 'はもう慣れてきた$1']] },
    { en: /\b(?:didn't|did not|never|hasn't|haven't) (?:bring|brought|give|given) (?:it|them) back\b/i, cue: /./, not: /^$/, ja: [[/持ち帰らなかった/g, '返さなかった'], [/持ち帰っていない/g, '返していない']] },
    { en: /\b(?:takes?|took|taking) ages\b/i, cue: /./, not: /^$/, ja: [[/何年もかか/g, 'すごく時間がかか'], [/年齢がかか/g, 'すごく時間がかか']] },
    { en: /\b(?:car|van)\b.*\bneeds? a (?:wash|clean)\b/i, cue: /./, not: /^$/, ja: [[/洗濯が必要/g, '洗車が必要'], [/洗濯する必要/g, '洗車する必要']] },
    { en: /\bparents'? evening\b/i, cue: /./, not: /^$/, ja: [[/(?:両親|親|保護者)の夜/g, '保護者面談']] },
    { en: /\b(?:the|a) lift home\b/i, cue: /./, not: /^$/, ja: [[/(?:リフト・?ホーム|ホームへのリフト)をありがとう/g, '家まで送ってくれてありがとう'], [/リフト・?ホーム|ホームへのリフト/g, '家まで送ってくれたこと']] },
    { en: /^\s*chop[ -]chop\b/i, cue: /./, not: /^$/, ja: [[/^チョップ・?チョップ、/, 'ほら、急いで、'], [/^チョップ・?チョップ([。！!])/, 'ほら、急いで$1']] },
    { en: /\b(?:the|a|that|this) film\b/i, cue: /\b(starts?|started|watch|watched|cinema|on at|showing|seen|see|saw|ends?|tickets?|minutes|tonight|actor|scary|funny|boring)\b/i, not: /\b(camera|cling|plastic|roll|wrap|kitchen|photo)\b/i, ja: [[/フィルム/g, '映画']] },
    { en: /\bgive (?:my|our) love to\b/i, cue: /./, not: /^$/, ja: [[/に(?:私の)?愛を(?:捧げましょう|捧げて(?:ください)?|伝えて(?:ください)?|与えて(?:ください)?|送って(?:ください)?|込めて(?:ください)?)/g, 'によろしく伝えて']] },
    { en: /\bmake (?:us|me|you|them) a brew\b|\bput a brew on\b/i, cue: /./, not: /^$/, ja: [[/(?:私たち|私|あなた|彼ら)(?:に|を|のために)醸造(?:を)?しましょうか/g, 'お茶を淹れましょうか'], [/(?:私たち|私|あなた|彼ら)(?:に|を|のために)醸造(?:を)?して/g, 'お茶を淹れて'], [/(?:私たち|私|あなた|彼ら)(?:に|を|のために)醸造(?:を)?します/g, 'お茶を淹れます']] },
    { en: /\bin the middle of (?:something|it)\b/i, cue: /./, not: /^$/, ja: [[/何か中です/g, '今ちょっと手が離せません'], [/何かの(?:途中|最中|真ん中)(?:です|にいます)/g, '今ちょっと手が離せません']] },
    { en: /,\s*pumpkin\s*[,.!?]|^\s*(?:night|morning|hi|hello|bye|thanks|come on|sorry)\s*,?\s*pumpkin\b/i, cue: /./, not: /^$/, ja: [[/、(?:かぼちゃ|カボチャ|パンプキン)、/g, '、'], [/、(?:かぼちゃ|カボチャ|パンプキン)([。！!？?])/g, '$1']] },
    { en: /\b(?:blocking|on|in|off|up|down|across|clear|clearing|sweep|sweeping|parked on|parked in) the drive\b/i, cue: /./, not: /\b(hard drive|usb|disk|go for a drive|long drive|test drive)\b/i, ja: [[/ドライブ(?:ウェイ)?/g, '私道']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 399〜413・CS50)。 =====
    { en: /\bfry[- ]up\b/i, cue: /./, not: /^$/, ja: [[/揚げ物|炒め物|フライアップ/g, 'イングリッシュ・ブレックファスト']] },
    { en: /\bfancy (?:a |an |some |going |another )?\w[^?]*\?/i, cue: /./, not: /\b(?:him|her|them|you)\s*\?/i, ja: [[/が好きですか([？?])/g, 'はどうですか$1'], [/が好き([？?])/g, 'どう$1']] },
    { en: /\bfiver\b/i, cue: /./, not: /^$/, ja: [[/ファイバー|ファイヴァー|ファイバ/g, '5ポンド']] },
    { en: /\bleft the iron on\b/i, cue: /./, not: /^$/, ja: [[/(?:アイアン|鉄)を(?:残し|置き忘れ|置いてき|置い)た/g, 'アイロンをつけっぱなしにした'], [/(?:アイアン|鉄)をつけ(?:たまま|っぱなし)/g, 'アイロンをつけっぱなし']] },
    { en: /\bone[- ]eighty\b/i, cue: /\b(oven|gas|degrees|bake|baking|roast|preheat)\b/i, not: /^$/, ja: [[/ ?1\/80 ?/g, '180度'], [/ ?ワンエイティ ?/g, '180度']] },
    { en: /\bon (?:its|their|his|her|my) last legs\b/i, cue: /./, not: /^$/, ja: [[/最後の(?:足元|足|脚)(?:に|で)(?:あります|います)/g, 'もう寿命です'], [/最後の(?:足元|足|脚)(?:に|で)(?:ある|いる)/g, 'もう寿命だ']] },
    { en: /\b(?:that|the|this|bottom|top|front|back|last|first) step\b/i, cue: /\b(loose|careful|mind|watch|trip|tripped|stairs?|wobbly|broken|creak\w*|slippery|icy)\b/i, not: /\b(step by step|next step|steps? (?:to|in)|dance|aerobics|step ?counter)\b/i, ja: [[/ステップ/g, '段']] },
    { en: /\b(?:my|your|his|her|our|their|the) nan(?:'s)?\b|\bnan(?:'s)? (?:hip|house|birthday|operation)\b/i, cue: /./, not: /\bnaan\b/i, ja: [[/(?:NAN|Nan|nan) ?(?=[のはがにをとへ])/g, 'おばあちゃん'], [/ナン(?=[のはがにをとへ])/g, 'おばあちゃん']] },
    { en: /\broot(?:ing|ed|s)? (?:through|around|about|in) (?:the|my|our|your)\b/i, cue: /./, not: /^$/, ja: [[/通り抜けて/g, 'あさって'], [/根(?:を張|付い)て/g, 'あさって']] },
    // TA さん、あなたはスターです (DF22, 2026-12-09): “Ta for the lift” lost the lift and read Ta as a name; the approved entry.
    { en: /^\s*ta for the lift\b/i, cue: /./, not: /^$/, ja: [[/^(?:TA|Ta|ta|タ) ?さん、/, '送ってくれてありがとう、'], [/^(?:TA|Ta|ta|タ) ?家に帰るには、/, '家まで送ってくれてありがとう、']] },
    // 花にとっては素敵ですをありがとう (DB22, 2026-12-09): “Ta for the X, they're lovely” drafted as one predicate. Split it, and keep
    // the generic pair off a clause that ends in a verb or です.
    { en: /^\s*ta for\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,10}?)にとっては(素敵|きれい|かわいい|最高)(です|だ)([。！!]?)$/, '$1をありがとう、$2$3$4'],
        // ビスケットの場合、それらはゴージャスでした (DD22, 2026-12-09): “Ta for the X, they were …” drafted as “in the case of X”.
        [/^([^、。]{1,10}?)の場合、(?:それら|それ)は/, '$1をありがとう、'],
        [/^(?![\s\S]*ありがと)([^、。！!？?]+?)(?<!です|ます|だ|た)([、。！!])/, '$1をありがとう$2']] },
    { en: /\b(?:lovely|nice|gorgeous|great|beautiful|smashing) on you\b/i, cue: /./, not: /^$/, ja: [[/あなたにとって(?:素敵|美しい|かわいい|可愛い|素晴らしい)です/g, 'よく似合っています'], [/あなたにとって(?:素敵|美しい|かわいい|可愛い|素晴らしい)(?:だ|ね)?/g, 'よく似合っている']] },
    { en: /\bsay (?:hello|hi) to .+ for me\b/i, cue: /./, not: /^$/, ja: [[/に挨拶して(?:ください)?、?私に代わって/g, 'によろしく伝えて'], [/に私に代わって挨拶して/g, 'によろしく伝えて'], [/に(?:私の代わりに|代わりに)挨拶して/g, 'によろしく伝えて']] },
    { en: /\btied up\b/i, cue: /\b(moment|minute|right now|busy|sorry|work|today|this (?:morning|afternoon|week)|can't|cannot|bit|little|all day)\b/i, not: /\b(rope|dog|boat|horse|parcel|hair|laces|bag|tied up (?:the|his|her|him|them))\b/i, ja: [[/少し縛られています/g, 'ちょっと手が離せません'], [/少し縛られている/g, 'ちょっと手が離せない'], [/縛られています/g, '手が離せません'], [/縛られている/g, '手が離せない']] },
    { en: /\bkeeps? burning\b/i, cue: /./, not: /^$/, ja: [[/を(?:焼き|燃やし)続けます/g, 'をいつも焦がします'], [/を(?:焼き|燃やし)続ける/g, 'をいつも焦がす']] },
    { en: /\bstone[- ]cold\b/i, cue: /./, not: /\b(sober|killer|stone cold steve)\b/i, ja: [[/冷たい冷たいです/g, '冷え切っています'], [/冷たい冷たい/g, '冷え切っている'], [/石のように冷たいです|冷たいです/g, '冷え切っています'], [/石のように冷たい|冷たい(?=[。！!]|$)/g, '冷え切っている']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 414〜424・CT50)。 =====
    { en: /\bhoover(?:s|ed|ing)?\b/i, cue: /./, not: /\bhoover dam\b/i, ja: [[/(?:掃除機|フーバー)をやります/g, '掃除機をかけます'], [/(?:掃除機|フーバー)をやる/g, '掃除機をかける'], [/(?:掃除機|フーバー)をやって/g, '掃除機をかけて'], [/を引っ張って/g, 'に掃除機をかけて'], [/を引っ張ります/g, 'に掃除機をかけます'], [/を引っ張る/g, 'に掃除機をかける']] },
    { en: /\bnicked\b/i, cue: /./, not: /\b(?:finger|chin|skin|hand|thumb|shaving|razor)\b/i, ja: [[/^誰かが(?:私たちの|うちの)?([^、。]+?)から([^、。]+?)を割ってくれ(ました|た)/, '誰かに$1の$2を取られ$3'],
        // 誰が私のペンに再び傷を負ったの (DG07) / 誰かが正門から看板に傷を負っています (DG18, 2026-12-09): the same approved entry.
        [/^誰が(私の|僕の)?([^、。]+?)に(?:再び|また)傷を負った/, '誰がまた$1$2を持っていった'], [/^誰が(私の|僕の)?([^、。]+?)に傷を負った/, '誰が$1$2を持っていった'],
        [/^誰かが([^、。]+?)から([^、。]+?)に傷を負わせ(ました|た)/, '誰かに$1で$2を取られ$3'],
        [/^誰かが([^、。]+?)から([^、。]+?)に傷をつけ(ました|た)/, '誰かに$1の$2を取られ$3'],
        [/^誰かが([^、。]+?)を(再び|また)?傷つけ(ました|た)/, (m, a, b, c) => '誰かに' + (b ? 'また' : '') + a + 'を取られ' + c],
        [/^誰かが([^、。]+?)から([^、。]+?)に傷を負っています/, '誰かに$1の$2を取られました'], [/^誰かが([^、。]+?)から([^、。]+?)に傷を負っている/, '誰かに$1の$2を取られた'], [/^誰かが([^、。]+?)を傷つけ(ました|た)/, '誰かに$1を取られ$2'], [/を傷つけました/g, 'を取りました'], [/を傷つけた/g, 'を取った']] },
    { en: /\bhob\b/i, cue: /./, not: /\bhob ?nob/i, ja: [[/ホブ/g, 'コンロ']] },
    { en: /\bkick (?:(?:your|his|her|my|their|the|our) )?(?:shoes|trainers|boots|sneakers|wellies) off\b|\bkick off (?:your|his|her|my|their|our) (?:shoes|trainers|boots|sneakers|wellies)\b/i, cue: /./, not: /^$/, ja: [[/を蹴り飛ばして/g, 'を脱いで'], [/を蹴り飛ばします/g, 'を脱ぎます'], [/を蹴り飛ばす/g, 'を脱ぐ'], [/を蹴(?:って|り)(?:捨て|脱い)で?/g, 'を脱いで']] },
    { en: /^\s*well done (?:for|on)\b/i, cue: /./, not: /^$/, ja: [[/^(.{1,16}?)をするのは(?:よくできました|よくできています)([。！!]?)$/, '$1をして、よくやったね$2'], [/^(.{1,10}?)の片付けは(?:よくできています|よくできました)([。！!]?)$/, '$1を片付けて、よくやったね$2'],[/^([^、。]+?)に向けて、よくやった/, '$1、よくやったね'],
        // あなたの妹を助けるためによくやった (DB47, 2026-12-09): “for helping” became “in order to help”.
        [/^(?:あなたの)?([^、。]+?)を助けるためによくやった(?:ね)?([。！!]?)$/, '$1を助けてくれて、よくやったね$2'],
        // あなたの寝室を片付けるのはよくできています (DE47, 2026-12-09): the same approved entry, another draft shape (ichidan verbs only).
        [/^(?:あなたの)?([^、。]+?)を([^、。を]{0,5}?[作取座帰走切送])るのは(?:よくでき(?:ています|ている|ました|た)|よくやった)([。！!]?)$/, '$1を$2って、よくやったね$3'],
        [/^(?:あなたの)?([^、。]+?)を([^、。を]{0,5}?[けせてねべめれえげぜでへきしちにびみりいぎじ])るのは(?:よくでき(?:ています|ている|ました|た)|よくやった)([。！!]?)$/, '$1を$2て、よくやったね$3'],
        [/^(?:あなたの)?([^、。]+?)を手伝うためによくやった(?:ね)?([。！!]?)$/, '$1を手伝ってくれて、よくやったね$2'],
        // 運転免許試験に合格できました (CU47, 2026-12-08): the praise was lost; the same approved entry, another draft shape.
        [/^(?![\s\S]*よくやっ)([^、。]+?)に合格(?:でき|し)(?:ました|た)([。！!]?)$/, '$1の合格、よくやったね$2'],
        // 頼まれずに部屋を片付けてくれて良かったです (CV47, 2026-12-08): the praise became “I'm glad”.
        [/^(?![\s\S]*よくやっ)([^、。]+?[てで])(?:くれて)?(?:本当に)?(?:良|よ)かった(?:です)?ね?([。！!]?)$/, (m, a, e) => a.replace(/くれ$/, '') + '、よくやったね' + e]] },
    { en: /\b(?:trodden|tracked|trod) mud (?:all over|through|into|across)\b/i, cue: /./, not: /^$/, ja: [[/([^、。]+?)のいたるところで泥を踏みにじって(?:います|いました)/g, '$1を泥だらけにしました'], [/([^、。]+?)のいたるところで泥を踏みにじって(?:いる|いた)/g, '$1を泥だらけにした'], [/([^、。]+?)のいたるところで泥を踏みにじって/g, '$1を泥だらけにして']] },
    { en: /\bsmells? (?:(?:a bit|a little|slightly|rather|a tad|a touch) )?off\b/i, cue: /./, not: /^$/, ja: [[/(少し|ちょっと)?臭いです/g, '$1傷んだにおいがします'], [/(少し|ちょっと)?臭い(?=[。！!]|$)/g, '$1傷んだにおいがする']] },
    { en: /\bsuits? you\b/i, cue: /./, not: /^$/, ja: [[/あなたに(?:よく)?合っています/g, 'よく似合っています'], [/あなたに(?:よく)?合っている/g, 'よく似合っている']] },
    { en: /\bthanks? (?:you )?for picking (?!(?:me|us) up)\S.*\bup\b|\bthanks? (?:you )?for picking up (?!me\b|us\b)/i, cue: /./, not: /\bpicking (?:me|us) up\b/i, ja: [[/迎えに来てくれて/g, '迎えに行ってくれて']] },
    { en: /\bmind your head\b/i, cue: /./, not: /^$/, ja: [[/([^、。\s]+?)で頭(?:に|を)(?:気をつけ|気にし|注意し)て/g, '$1に頭をぶつけないように気をつけて']] },
    { en: /\bfor a (?:minute|sec|second|mo|moment)\b/i, cue: /\b(can|could|may|borrow|use|have|lend|hold|wait|hang on|just|nip|pop)\b/i, not: /\b(?:at least|only|exactly)\b/i, ja: [[/ ?1 ?分間 ?/g, 'ちょっと'], [/ ?1 ?分だけ ?/g, 'ちょっと']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 425〜431・CU50)。 =====
    { en: /\bpop (?:(?:your|his|her|my|their|our|the|some|a) )?(?:\w+ )?(?:wellies|wellingtons|shoes|boots|trainers|slippers|sandals) on\b/i, cue: /./, not: /\bon (?:the|a|that|this|your|my) (?:rack|shelf|shelves|mat|doormat|stairs?|step|side|floor|radiator|landing|porch|hook|peg)\b/i, ja: [[/を(?:はがし|剥がし|ポップし|つけ|置い|乗せ|入れ)て/g, 'を履いて'], [/を(?:はがし|剥がし|ポップし|つけ|置き|乗せ|入れ)ます/g, 'を履きます']] },
    { en: /\bpop (?:(?:your|his|her|my|their|our|the|some|a) )?(?:\w+ )?(?:coat|jacket|jumper|cardigan|dressing gown|fleece|hoodie|top) on\b/i, cue: /./, not: /\bon (?:the|a|that|this|your|my) (?:rack|shelf|shelves|mat|doormat|stairs?|step|side|floor|radiator|landing|porch|hook|peg|hanger|chair|bed|banister)\b/i, ja: [[/を(?:はがし|剥がし|ポップし|つけ|置い|乗せ|入れ)て/g, 'を着て'], [/を(?:はがし|剥がし|ポップし|つけ|置き|乗せ|入れ)ます/g, 'を着ます']] },
    { en: /\bcuppa\b/i, cue: /./, not: /^$/, ja: [[/^(?:カップパ|カッパ|カップア|カップ)に乾杯/, 'お茶をありがとう'], [/カップパ|カップア/g, 'お茶'], [/一杯を飲/g, 'お茶を飲'], [/一杯を取りましょう/g, 'お茶を飲みましょう'], [/(?:簡単な|ちょっと|さっと)?一杯を食べましょう/g, 'お茶を飲みましょう'], [/(?:簡単な|ちょっと|さっと)?一杯を食べよう/g, 'お茶を飲もう'], [/一杯を取ろう/g, 'お茶を飲もう'], [/お茶を食べましょう/g, 'お茶を飲みましょう'], [/お茶を食べよう/g, 'お茶を飲もう'], [/お茶を食べ/g, 'お茶を飲み']] },
    { en: /\bnip (?:out|down|over|round|across)? ?(?:to [^,?.]+? )?for\b/i, cue: /./, not: /\bfor (?:lunch|dinner|breakfast|tea|a bite|a meal|a drink|a pint|a coffee|a fag|a smoke|a walk)\b/i, ja: [[/を(?:食べ|取り|とり|飲み)に行(こう|きましょう|く|きます|って)/g, 'をちょっと買いに行$1']] },
    { en: /\b(?:rushed|run) off (?:my|our|his|her|their|your) feet\b/i, cue: /./, not: /^$/, ja: [
        // 私は子供たちと一緒に足を離しています (CX42, 2026-12-08): “run off my feet with X”, the same approved entry 428.
        [/(?:私は)?([^、。]{1,12}?)と一緒に足を離しています/g, '$1のことで目が回るほど忙しいです'], [/(?:私は)?([^、。]{1,12}?)と一緒に足を離している/g, '$1のことで目が回るほど忙しい'],
        [/(?:急いで)?足を離してしまいました/g, '目が回るほど忙しいです'], [/(?:急いで)?足を離してしまった/g, '目が回るほど忙しい'], [/(?:急いで)?足を離して(?:います|しまいます)/g, '目が回るほど忙しいです']] },
    { en: /\b(?:one|two)[- ](?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b|\btwo hundred\b/i, cue: /\b(oven|gas|degrees|bake|baking|roast|preheat|chicken|cake|in at)\b/i, not: /^$/, ja: [[/^(.+?)を ?(\d+) ?時間で ?(\d{3}) ?で入れ(?:ます|る)/, '$1を$3度で$2時間焼きます'], [/(\d{3}) ?で(?!度)/g, '$1度で'], [/ ?1\/(\d0) ?/g, '1$1度'], [/ ?([12]) ?- ?(\d0) ?(?=[にでま])/g, '$1$2度']] },
    { en: /\bsay (?:thanks|thank you) to (?:your|his|her|their|the|my) \w+ for\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの|君の|そなたの)?([^、。の]+?)の([^、。]+?)に感謝(?:します|してください|して)/g, '$1に$2のお礼を言って']] },
    { en: /\b(?:nearly|almost|running) out of\b|\brunning low on\b|\b(?:nearly|almost) run out of\b/i, cue: /./, not: /^$/, ja: [
        // トイレットペーパーを使い果たしました (CZ20, 2026-12-09): “nearly run out of” lost “nearly”. パンがもうすぐ尽きました (DA20) too.
        [/がもうすぐ尽きました/g, 'が残り少なくなりました'], [/がもうすぐ尽きた/g, 'が残り少なくなった'],
        // ティーバッグがなくなってしまいました (DF20, 2026-12-09): “nearly” lost again; the same approved entry.
        [/が(また)?なくなってしまいました/g, 'が$1もうすぐなくなります'], [/が(また)?なくなってしまった/g, 'が$1もうすぐなくなる'],
        // キッチンロールをもうすぐ使い切ってしまいました (DD20, 2026-12-09): the same approved entry.
        [/をもうすぐ使い切ってしまいました/g, 'がもうすぐなくなります'], [/をもうすぐ使い切ってしまった/g, 'がもうすぐなくなる'],
        [/を使い果たしました/g, 'が残り少なくなりました'], [/を使い果たした/g, 'が残り少なくなった'],
        [/がなくなりました/g, 'が残り少なくなりました'], [/がなくなった/g, 'が残り少なくなった'], [/がなくなっています/g, 'が残り少なくなっています']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 433〜444・CV50)。432 は 169 と重複(169 の項目を広げた)。 =====
    { en: /\bleft the (?:garden )?hose(?:pipe)? running\b/i, cue: /./, not: /^$/, ja: [[/ホースを([^、。]{1,6}?)に置いたまま/g, '$1のホースの水を出しっぱなし'], [/ホースを置いたまま/g, 'ホースの水を出しっぱなし']] },
    { en: /\bweed (?:the|our|my|your|his|her|their) (?:flower )?borders?\b/i, cue: /./, not: /^$/, ja: [[/(?:国境|境界|縁|ボーダー)を(?:雑草|除草)し/g, '花壇の草取りをし'], [/(?:国境|境界|縁|ボーダー)を(?:雑草|除草)する/g, '花壇の草取りをする']] },
    { en: /\bback (?:step|doorstep)s?\b/i, cue: /./, not: /^$/, ja: [[/後段/g, '裏口の段'], [/バックステップ/g, '裏口の段']] },
    // 前面の氷に気をつけて (DB16, 2026-12-09): “the front step”, the same approved entry (435) for the front door.
    { en: /\bfront (?:step|doorstep)s?\b/i, cue: /./, not: /^$/, ja: [[/前面の/g, '玄関の段の'], [/フロント ?ステップ/g, '玄関の段'], [/前段/g, '玄関の段']] },
    // あなたの兄弟は新しい仕事にどのように取り組んでいますか (DB17, 2026-12-09): the approved entry, other relatives and a new job / school.
    { en: /\bhow(?:'s| is) (?:your|his|her|their) (?:nan|nana|gran|granny|grandma|grandmother|grandad|granddad|grandpa|grandfather|mum|mom|mother|dad|father|aunt|auntie|uncle|brother|sister|son|daughter|cousin|husband|wife) (?:coping|getting on|doing|managing)\b/i, cue: /./, not: /^$/, ja: [[/^(?:あなたの)?([^、。]{1,6}?)は新しい([^、。]{1,6}?)(?:に|で)(?:どのように|どう)取り組んでいますか[？?]$/, '$1は新しい$2でうまくやっていますか？'], [/^(?:あなたの)?([^、。]{1,6}?)は([^、。]{1,6}?)でどう(?:やって)?過ごしている(?:の|のですか)?[？?]$/, '$1は$2でうまくやっていますか？'], [/^((?:お?じい|お?ばあ|祖父|祖母|お母|お父|叔母|伯母|叔父|伯父|おば|おじ)[^、。]{0,4})、転倒後の(?:対処法|対処|様子)は[？?]$/, '$1は転んだ後、どうしていますか？'], [/^((?:お?じい|お?ばあ|祖父|祖母|お母|お父|叔母|伯母|叔父|伯父|おば|おじ)[^、。]{0,4})、([^、。]+?)の(?:対処法|対処|様子)は[？?]$/, '$1は$2、どうしていますか？']] },
    { en: /\b(?:gran|nan|nana|granny|grandma)'s\b/i, cue: /./, not: /^$/, ja: [[/グランズ|ナンズ|ナナズ|グラニーズ|グランマズ/g, 'おばあちゃんの家']] },
    { en: /\bloo rolls?\b/i, cue: /./, not: /^$/, ja: [[/ルーロール/g, 'トイレットペーパー'], [/(?:お手洗い|トイレ) ?ロール/g, 'トイレットペーパー'], [/loo ?rolls? ?/gi, 'トイレットペーパー']] },
    { en: /^\s*peg (?:the |some |your )?(?:washing|laundry|clothes) out\b|^\s*peg out the (?:washing|laundry|clothes)\b/i, cue: /./, not: /^$/, ja: [[/洗い流す([。！!]?)$/, '洗濯物を干して$1'], [/洗い流して/g, '洗濯物を干して']] },
    { en: /\bpeg (?:the |some |your )?(?:washing|laundry|clothes) out\b|\bpeg out the (?:washing|laundry|clothes)\b/i, cue: /./, not: /^$/, ja: [[/洗い流/g, '洗濯物を干']] },
    // コートをはがします (DA25, 2026-12-09): “Pop your coat on the hook” puts it there. The approved pop X on, the place sense.
    { en: /\bpop (?:your|the|my|his|her|our|their) [\w ]{2,20}? on (?:the|that|this|a) (?:hook|peg|hanger|banister)\b/i, cue: /./, not: /^$/, ja: [[/を(?:はがし|剥がし|ポップし|つけ|置い|乗せ|入れ|着)て/g, 'を掛けて'], [/を(?:はがし|剥がし|ポップし|つけ|置き|乗せ|入れ|着)ます/g, 'を掛けます']] },
    // 洗い流しましょうか (DA39, 2026-12-09): “put the washing out” is the same hanging out as the approved peg the washing out.
    { en: /\b(?:put|hang|get) (?:the |some |your )?(?:washing|laundry) out\b/i, cue: /./, not: /^$/, ja: [[/洗い流/g, '洗濯物を干'], [/洗い物を(?:ぶら下げ|吊るし|つるし)て/g, '洗濯物を干して'], [/洗い物を(?:ぶら下げ|吊るし|つるし)ます/g, '洗濯物を干します'], [/洗い物を(?:ぶら下げる|吊るす|つるす)/g, '洗濯物を干す']] },
    { en: /\bback field\b/i, cue: /./, not: /^$/, ja: [[/後方/g, '裏の畑'], [/バックフィールド/g, '裏の畑']] },
    { en: /\b(?:can|could|may) I (?:have|take) a (?:quick |little )?look at (?:your|his|her|their|the)\b/i, cue: /./, not: /^$/, ja: [[/を(?:簡単に|ちょっと|少し)?見てもらえますか/g, 'をちょっと見せてもらえますか'], [/を(?:簡単に|ちょっと|少し)?見てもらえる/g, 'をちょっと見せてもらえる']] },
    // 一週間ずっと目の前にいました (DJ42, 2026-12-09): “up to my eyes” without “in X”, the approved 442.
    { en: /\bup to (?:my|our|his|her|their) eyes\b(?!\s+(?:in|with)\b)/i, cue: /./, not: /^$/, ja: [[/(?:私は)?(.{0,8}?)ずっと目の前にいました/g, '$1ずっと手が回らないほど忙しかったです'], [/(?:私は)?(.{0,8}?)ずっと目の前にいた/g, '$1ずっと手が回らないほど忙しかった']] },
    { en: /\bup to (?:my|our|his|her|their) eyes (?:in|with)\b/i, cue: /./, not: /^$/, ja: [
        // 今週は仕事があります (CY42, 2026-12-09): “up to my eyes with work” drafted as “I have work”.
        [/(仕事|宿題|家事|洗濯|書類)があります/g, '$1に追われています'], [/(仕事|宿題|家事|洗濯|書類)がある/g, '$1に追われている'],
        [/(?:私は)?([^、。]+?)に目を向けています/g, '$1に追われています'], [/(?:私は)?([^、。]+?)に目を向けている/g, '$1に追われている']] },
    { en: /\btak(?:e|es|ing|en|ook) (?:the |a |my |your |that |this )?(?:parcel|package|delivery) in\b/i, cue: /./, not: /^$/, ja: [[/を(?:持って|運んで|取って)くれ/g, 'を受け取ってくれ'], [/を(?:持って|運んで|取って)もらえ/g, 'を受け取ってもらえ']] },
    { en: /\bminding (?:the|our|my|your|his|her|their) (?:dog|cat|puppy|kitten|pets?|rabbit|hamster)\b/i, cue: /./, not: /^$/, ja: [[/のことを(?:気遣って|気にかけて|気にして)/g, 'を預かって'], [/を(?:気遣って|気にかけて|気にして)/g, 'を預かって']] },
    // ===== 2026-12-08 Sho 承認(glossary-candidates.md 445〜459・CW50)。 =====
    { en: /\bpeaky\b/i, cue: /./, not: /^$/, ja: [[/ピーキーな気分です/g, '体調がすぐれません'], [/ピーキーな気分だ/g, '体調がすぐれない'], [/ピーキーな気分/g, '体調がすぐれない感じ'], [/ピーキー/g, '体調がすぐれない']] },
    // あなたの傘を連れて行ってください、土砂降りです (DH08, 2026-12-09): the approved brolly entry, any weather word after it.
    { en: /\b(?:grab|take|bring) (?:a|your|the|my) brolly\b/i, cue: /./, not: /^$/, ja: [[/^(?:あなたの)?(?:ブロリー|傘)を連れて行って/, '傘を持って行って']] },
    { en: /\b(?:grab|take|bring) (?:a|your|the|my) brolly\b[^.]*\bchucking it down\b/i, cue: /./, not: /^$/, ja: [[/^(?:ブロリー|傘)を(?:連れて行って|持って行って)(?:ください)?([。！!]?)$/, '傘を持って行って、土砂降りだよ$1'], [/^(?:ブロリー|傘)をつかむ、それはそれを打ちのめしている([。！!]?)$/, '傘を持って行って、土砂降りだよ$1'], [/^(?:ブロリー|傘)をつかんで、それはそれを打ちのめしている([。！!]?)$/, '傘を持って行って、土砂降りだよ$1']] },
    { en: /\bbroll(?:y|ies)\b/i, cue: /./, not: /^$/, ja: [[/ブロリー/g, '傘']] },
    { en: /\b(?:it'?s|it is) chucking it down\b/i, cue: /./, not: /^$/, ja: [[/それはそれを打ちのめしている/g, '土砂降りだ'], [/それはそれを打ちのめしています/g, '土砂降りです']] },
    { en: /\bdrop(?:ping|ped|s)? (?:the |my |your |some |a |his |her )?(?:\w+ )?(?!all\b|it\b)\w+ (?:round|over|by)\b(?! (?:the|my|your|our|his|her|their|a)\b)/i, cue: /./, not: /^$/, ja: [[/([ァ-ヴー]{2,})ラウンドを(?:落とし|届け)て/g, '$1を届けて'], [/を落としてくれて/g, 'を届けてくれて'], [/を丸めて/g, 'を届けて'], [/を丸め(ます|る)/g, 'を届け$1'], [/を投げて/g, 'を届けて'], [/を投げ(ます|る)/g, 'を届け$1'], [/を落として/g, 'を届けて']] },
    { en: /\b(?:ask|asked|asking|tell|check with|borrow from) next door\b/i, cue: /./, not: /^$/, ja: [[/隣のドア(?:に|へ)/g, 'お隣さんに'], [/隣の扉(?:に|へ)/g, 'お隣さんに']] },
    { en: /\bspare ladder\b/i, cue: /./, not: /^$/, ja: [[/スペア ?ラダー/g, '予備のはしご']] },
    { en: /\bat the bottom of (?:the|his|her|my|our|their|your) garden\b/i, cue: /./, not: /^$/, ja: [[/(?:庭|お庭)の底に/g, '庭の奥で'], [/(?:庭|お庭)の底で/g, '庭の奥で']] },
    { en: /\bkeeps? bees\b|\bkeeping bees\b/i, cue: /./, not: /^$/, ja: [[/(ミツバチ|蜂)を([^、。]{0,12}?)に置いて/g, '$1を$2で飼って'], [/(ミツバチ|蜂)を([^、。]{0,12}?)に置き/g, '$1を$2で飼い'], [/(ミツバチ|蜂)を([^、。]{0,12}?)置いて/g, '$1を$2飼って'], [/(ミツバチ|蜂)を([^、。]{0,12}?)置き/g, '$1を$2飼い']] },
    // 453 (Sho 2026-12-08 承認・文脈による): bike is a bicycle unless the line says motor/motorbike/engine etc.
    { en: /\bbikes?\b/i, cue: /./, not: /\b(motor ?bikes?|motorcycles?|motorbike|engine|petrol|helmet and leathers|dirt bike|quad bike|scooter|licen[cs]e plate)\b/i, ja: [[/バイク/g, '自転車']] },
    { en: /\bbrings? out (?:your|his|her|their|my) eyes\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの|君の)?目を引き出しています/g, '目の色が映えます'], [/(?:あなたの|君の)?目を引き出している/g, '目の色が映える'], [/(?:あなたの|君の)?目を引き出します/g, '目の色が映えます'], [/(?:あなたの|君の)?目を引き出す/g, '目の色が映える']] },
    { en: /\b(?:baby|toddler|little one|kids?|children)\b[^.]*\b(?:has|have|'s|'ve) (?:just )?gone down\b/i, cue: /./, not: /^$/, ja: [[/が倒れた/g, 'が寝た'], [/が倒れました/g, 'が寝ました']] },
    { en: /\b(?:go|goes|going|gone|went) lumpy\b/i, cue: /./, not: /^$/, ja: [[/(?:ゴツゴツ|ごつごつ|でこぼこ|ぶつぶつ)し(ない|ません)/g, 'ダマになら$1'], [/(?:ゴツゴツ|ごつごつ|でこぼこ|ぶつぶつ)(?:に)?なら(ない|ません)/g, 'ダマになら$1']] },
    { en: /\b(?:toilet|loo|cistern|tap)\b[^.]*\bkeeps running\b/i, cue: /./, not: /^$/, ja: [[/(?:は|が)走り続けています/g, 'の水が止まりません'], [/(?:は|が)走り続けている/g, 'の水が止まらない']] },
    { en: /\b(?:collect|collecting|collected|pick up|picking up) (?:the |our |my |your )?(?:kids|children|boys|girls|twins)\b/i, cue: /\bschool|nursery|party|club|practice\b/i, not: /^$/, ja: [[/(?:学校|保育園|幼稚園)から(子供たち|子どもたち|子供|子ども|息子たち|娘たち)を集めて/g, '学校に$1を迎えに行って'], [/(子供たち|子どもたち|子供|子ども)を集めて/g, '$1を迎えに行って']] },
    { en: /\bdishwasher tablets?\b/i, cue: /./, not: /^$/, ja: [[/食器洗い機のタブレット/g, '食洗機用の洗剤'], [/食器洗い機用のタブレット/g, '食洗機用の洗剤']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 460〜474・CX50)。 =====
    { en: /\bbins?\b/i, cue: /./, not: /\b(bottles?|jars?|recycling glass|bin ?liners? of glass)\b/i, ja: [[/ビン用のビニール袋/g, 'ゴミ袋'], [/ビン用の袋/g, 'ゴミ袋'], [/(?<![ァ-ヶー])ビン(?![ァ-ヶー])/g, 'ゴミ箱']] },
    { en: /\bschool run\b/i, cue: /./, not: /^$/, ja: [[/学校の運営/g, '学校の送り迎え'], [/学校の走り/g, '学校の送り迎え'], [/学校(?:が|へ|に)走った後/g, '学校の送り迎えの後']] },
    { en: /\bwrap (?:up )?warm\b|\bwrap up\b[^.]*\b(?:warm|cold|bitter|freezing)\b/i, cue: /./, not: /\b(meeting|project|session|presents?|gifts?)\b/i, ja: [[/暖かく包み込んで/g, '暖かくして'], [/暖かく包み込み、/g, '暖かくして、'], [/^暖かく締めくくります/, '暖かくして'], [/^暖かく締めくくる/, '暖かくして'], [/暖かく締めくく(?:ります|る|って)/g, '暖かくして'], [/暖かく包み込(?:みます|む|んで)/g, '暖かくして']] },
    // 今朝は苦い (DB08, 2026-12-09): “it's bitter this morning”, the same approved entry with a time word.
    { en: /\b(?:it'?s|it is) (?:bitter|perishing|baltic) (?:out there|outside|out|this morning|today|tonight|this evening)\b/i, cue: /./, not: /^$/, ja: [[/(今朝|今日|今夜|今晩)は苦いです/g, '$1はひどく寒いです'], [/(今朝|今日|今夜|今晩)は苦い/g, '$1はひどく寒い'], [/(?:そこ|それ)は苦いです/g, '外はひどく寒いです'], [/それは苦い(?=[。！!]|$)/g, '外はひどく寒い'], [/そこは苦い/g, '外はひどく寒い'], [/外は苦いです/g, '外はひどく寒いです'], [/外は苦い/g, '外はひどく寒い']] },
    { en: /\bpop(?:ping|ped|s)? (?:round|over|by) with\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,10}?)を持って飛び(?:回っ|出し)て/g, '$1を持って来て'], [/([^、。]{1,10}?)と一緒に飛び(?:回っ|出し)て/g, '$1を持って来て'], [/([^、。]{1,10}?)と一緒に飛び(?:回り|出し)/g, '$1を持って来']] },
    { en: /\b(?:across|on|in|blocking|up|down) (?:our|my|your|his|her|their|the) drive\b|\b(?:our|my|your|his|her|their) drive(?:way)?\b[^.]*\bpark/i, cue: /./, not: /\b(hard drive|usb|disk|test drive|long drive|drive (?:to|home|there))\b/i, ja: [[/ドライブ(?=[にのをはがで])/g, '私道'], [/(?:私道|ドライブ)の向こう(?:側)?に駐車/g, '私道をふさいで駐車']] },
    { en: /\bpick up (?:a|some|the|another) (?:loaf|bread|milk|paper|eggs|butter)\b/i, cue: /./, not: /\b(from the floor|off the floor)\b/i, ja: [[/(パン|牛乳|卵|バター|新聞)を手に取って/g, '$1を買ってきて'], [/(パン|牛乳|卵|バター|新聞)を拾って/g, '$1を買ってきて']] },
    { en: /\bbubbl(?:e|ing) away\b/i, cue: /\b(stew|soup|sauce|pot|pan|curry|casserole|chilli|gravy)\b/i, not: /^$/, ja: [[/^(?:お茶|夕食|夕飯)(?:を求めて|のために|用に|に)泡立つ([^、。]{1,10}?)を(?:持って|用意して)い(ます|る)/, '夕飯に$1をコトコト煮てい$2'],
        [/^泡立つ([^、。]{1,10}?)を(?:持って|用意して)い(ます|る)/, '$1をコトコト煮てい$2'],
        // お茶を求めて泡立つシチューを持っています (DB30, 2026-12-09): “I've got a stew bubbling away for tea”, the approved bubble away + for tea.
        [/泡立て(ます|る|て)/g, 'コトコト煮$1'], [/泡立た(せ)/g, 'コトコト煮']] },
    // 家に帰るのは TA です (DC22, 2026-12-09): “Ta for the lift home”, the same approved entry.
    { en: /^\s*ta for the lift\b/i, cue: /./, not: /^$/, ja: [[/^(?:家に帰るの|家まで|帰り)は ?(?:TA|Ta|ta|タ) ?(?:です|だ)?([。！!]?)$/, '家まで送ってくれてありがとう$1'], [/^リフトの ?(?:TA|Ta|ta|タ)を/, '送ってくれて'], [/^リフトの ?(?:TA|Ta|ta|タ)(?=[、。！!])/, '送ってくれてありがとう']] },
    { en: /^\s*ta for\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,12}?)の ?(?:TA|Ta|ta)を/, '$1を'], [/^([^、。]{1,12}?)の ?(?:TA|Ta|ta)(?=[、。！!])/, '$1をありがとう']] },
    { en: /\bthe immersion\b/i, cue: /./, not: /\b(language|course|programme|program|blender|baptism|heater element)\b/i, ja: [[/浸漬(?:ヒーター)?/g, '給湯器'], [/没入(?:ヒーター)?/g, '給湯器']] },
    // ハトを小屋に置いています (DB26, 2026-12-09): the approved keeps hens entry, other animals.
    { en: /\bkeeps? (?:hens|chickens|goats|ducks|pigs|pigeons|rabbits|bees|sheep)\b|\bkeeping (?:hens|chickens|goats|ducks|pigs|pigeons|rabbits|bees|sheep)\b/i, cue: /./, not: /^$/, ja: [[/雌鶏/g, '鶏'], [/([^、。]{1,12}?)に(鶏|ニワトリ|ヤギ|アヒル|豚|ハト|鳩|ウサギ|ミツバチ|羊)を飼って/g, '$1で$2を飼って'], [/(鶏|ニワトリ|ヤギ|アヒル|豚|ハト|鳩|ウサギ|ミツバチ|羊)を([^、。]{0,12}?)に置いて/g, '$1を$2で飼って'], [/(鶏|ニワトリ|ヤギ|アヒル|豚|ハト|鳩|ウサギ|ミツバチ|羊)を([^、。]{0,12}?)置いて/g, '$1を$2飼って']] },
    { en: /\b(?:have|having|had|take|taking) a (?:nosey|nosy|nose)\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,16}?)でおせっかいにしてもらえますか/g, '$1をちょっと見せてもらえますか'], [/([^、。]{1,16}?)をおせっかいにしてもらえますか/g, '$1をちょっと見せてもらえますか'], [/おせっかいにして(?:もいい|もよろしい)ですか/g, 'ちょっと見せてもらえますか']] },
    { en: /\bfold (?:the |in the |in )?(?:flour|sugar|egg whites?|cream|mixture|berries)\b[^.]*\bin\b|\bfold in (?:the )?(?:flour|sugar|egg whites?|cream|mixture)\b/i, cue: /./, not: /^$/, ja: [[/そっと折/g, '折'], [/(小麦粉|砂糖|卵白|クリーム|生地)を([^、。]{0,12}?)折ります/g, '$1を$2さっくり混ぜます'], [/(小麦粉|砂糖|卵白|クリーム|生地)を([^、。]{0,12}?)折る/g, '$1を$2さっくり混ぜる'], [/(小麦粉|砂糖|卵白|クリーム|生地)を([^、。]{0,12}?)折って/g, '$1を$2さっくり混ぜて']] },
    { en: /\btap\b[^.]*\bwon'?t turn off\b|\btap\b[^.]*\b(?:doesn'?t|does not|will not) turn off\b/i, cue: /./, not: /^$/, ja: [[/蛇口が([^、。]{0,8}?)消えません/g, '蛇口の水が$1止まりません'], [/蛇口が([^、。]{0,8}?)消えない/g, '蛇口の水が$1止まらない'], [/蛇口が([^、。]{0,8}?)オフになりません/g, '蛇口の水が$1止まりません']] },
    { en: /\bbulb\b[^.,]{0,30}\b(?:has|'s) (?:gone|blown|died)\b|\bbulbs? (?:have|'ve) (?:gone|blown)\b/i, cue: /./, not: /^$/, ja: [[/電球が(また|再び|もう)?消えました/g, '電球が$1切れました'], [/電球が(また|再び|もう)?消えた/g, '電球が$1切れた'], [/電球がなくなりました/g, '電球が切れました'], [/電球がなくなった/g, '電球が切れた']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 475〜487・CY50)。 =====
    { en: /\b(?:i'?m|i am|we'?re|we are|he'?s|she'?s|they'?re|you'?re|you must be|you look|feel(?:ing)?|felt|was|were) (?:a bit |so |absolutely |completely |totally |really |just )?shattered\b/i, cue: /./, not: /\b(glass|window|vase|plate|mirror|screen|dreams?|hopes?|record)\b/i, ja: [[/粉々になりました/g, 'くたくたです'], [/粉々になった/g, 'くたくただ'], [/粉々になっています/g, 'くたくたです'], [/粉々になっている/g, 'くたくただ'], [/粉々です/g, 'くたくたです'], [/粉々だ/g, 'くたくただ']] },
    { en: /\bafter (?:the|the bin|the rubbish|the recycling) collection\b/i, cue: /\bbins?|rubbish|recycling|wheel\b/i, not: /^$/, ja: [[/コレクションの後に?/g, 'ゴミの収集の後に'], [/収集後の/g, 'ゴミの収集の後に']] },
    { en: /\b(?:the )?wind(?:'s| is) (?:really |a bit )?biting\b/i, cue: /./, not: /^$/, ja: [[/風が吹いています/g, '風が身を切るように冷たいです'], [/風が吹いている/g, '風が身を切るように冷たい'], [/風が噛んでいます/g, '風が身を切るように冷たいです'], [/風が噛んでいる/g, '風が身を切るように冷たい']] },
    { en: /\b(?:the|a|local) chemist(?:'s)?\b/i, cue: /./, not: /\b(lab|laboratory|science|scientist|university|research|degree|nobel|chemistry|experiment)\b/i, ja: [[/化学者/g, '薬局'], [/薬局(は|が)い(ます|る)/g, (m, p, e) => '薬局' + p + 'あ' + (e === 'ます' ? 'ります' : 'る')]] },
    { en: /\bget a move on\b/i, cue: /./, not: /^$/, ja: [[/^移動して/, '急いで'], [/移動してください/g, '急いでください'], [/移動して/g, '急いで']] },
    { en: /\b(?:the )?(?:taxi|cab|car|bus)(?:'s| is) (?:here |waiting )?outside\b/i, cue: /./, not: /^$/, ja: [[/(タクシー|車)は外に出ます/g, '$1が外で待っています'], [/(タクシー|車)は外に出る/g, '$1が外で待っている'], [/(タクシー|車)が外に出ています/g, '$1が外で待っています']] },
    { en: /\bfor (?:our |your |my |the kids' )?(?:tea|dinner|supper)\b/i, cue: /\b(oven|hob|pie|lasagne|stew|curry|soup|chilli|casserole|chops|sausages|fish|chips|cook|cooking|put|made|making|having)\b/i, not: /\b(cup of tea|kettle|teabags?|teapot|brew)\b/i, ja: [[/お茶のオーブンで(.{1,10}?)を持ってい(ます|る)/g, '夕飯用に$1をオーブンで焼いてい$2'], [/([^、。]{1,10}?)のお茶の(.{1,10}?)を持ってい(ます|る)/g, '夕飯用に$1で$2を作ってい$3'], [/お茶のオーブンに(.{1,14}?)を入れ/g, '夕食用に$1をオーブンに入れ'], [/(?:私は)?お茶の(?:コンロ|ホブ)に(.{1,12}?)を(?:入れ|置い)てい(ます|る)/g, '夕飯用にコンロで$1を煮てい$2'], [/お茶用のオーブンで(.{1,12}?)を持ってい(ます|る)/g, '夕飯用に$1をオーブンで焼いてい$2'], [/(?:私は)?(?:夕食|夕飯|お茶)のためにオーブンで(.{1,12}?)を持ってい(ます|る)/g, '夕飯用に$1をオーブンで焼いてい$2'], [/お茶の(?:コンロ|ホブ)に(.{1,12}?)があります/g, '夕飯用にコンロで$1を煮ています'], [/^(?:私は)?(スロークッカー|鍋|オーブン)(?:の|に|で)お茶(?:用)?の(.{1,10}?)があります/, '夕飯用に$1で$2を煮ています'], [/^(?:私は)?(スロークッカー|鍋|オーブン)(?:の|に|で)お茶(?:用)?の(.{1,10}?)がある/, '夕飯用に$1で$2を煮ている'], [/お茶の(?:コンロ|ホブ)に(.{1,12}?)がある/g, '夕飯用にコンロで$1を煮ている'], [/お茶のために/g, '夕食に'], [/お茶用に/g, '夕食用に'], [/お茶に/g, '夕食に']] },
    { en: /\b(?:baby|toddler|little one|kids?|children)\b[^.]*\b(?:has|have|'s|'ve) (?:only )?(?:just )?gone off\b/i, cue: /./, not: /\b(milk|food|meat|alarm|lights?)\b/i, ja: [[/が去った/g, 'が寝た'], [/が去りました/g, 'が寝ました'], [/が出かけた/g, 'が寝た'], [/が出かけました/g, 'が寝ました']] },
    { en: /\bgive (?:my|our) (?:best|regards) to\b/i, cue: /./, not: /^$/, ja: [[/に(?:私の)?最善を尽くして/g, 'によろしく伝えて'], [/に(?:私の)?最善を(?:与えて|伝えて)/g, 'によろしく伝えて']] },
    { en: /\b(?:take|taking|took|taken) (?:the|our|my|your) (?:post|mail|parcels?) in\b/i, cue: /./, not: /^$/, ja: [[/投稿して/g, '郵便物を預かって'], [/投稿する/g, '郵便物を預かる'], [/ポストを取り込んで/g, '郵便物を預かって']] },
    { en: /\b(?:nip|pop)(?:ping|ped|s)? (?:out|down|over|round) (?:to the shop )?for\b/i, cue: /./, not: /\bfor (?:lunch|dinner|breakfast|tea|a bite|a meal|a drink|a pint|a coffee|a walk)\b/i, ja: [[/([^、。]{1,10}?)を食べに行(?=って|き|く|け)/g, '$1を買いに行'], [/([^、。]{1,10}?)を食べに出かけ/g, '$1を買いにちょっと出かけ'], [/([^、。]{1,10}?)のために出かけ/g, '$1を買いにちょっと出かけ']] },
    { en: /\bchips\b/i, cue: /./, not: /\b(computer|micro ?chips|poker|casino|silicon|chocolate chips|wood ?chips|bargaining|crisps|tortilla|paint chips|blue[- ]chips?|fish (?:and|&|n'?) chips)\b/i, ja: [[/(?<![ァ-ヶー])チップス?(?![ァ-ヶー])/g, 'フライドポテト']] },
    { en: /\bleave (?:the |your |it |them )?\w*\s?to simmer\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,10}?)をそのままにしておき/g, '$1を弱火で煮込んでおき'], [/([^、。]{1,10}?)をそのままにしておいて/g, '$1を弱火で煮込んでおいて'], [/([^、。]{1,10}?)をそのままにして/g, '$1を弱火で煮込んで']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 488〜497・CZ50。496 sleepyhead は 46・56・139 と重複のため取り下げ)。 =====
    { en: /\bwho'?s been at (?:my|the|our|your|his|her) \w+/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,14}?)に行ったのは(誰|どなた)/g, '$1を食べたのは$2'], [/([^、。]{1,14}?)にいたのは(誰|どなた)/g, '$1を食べたのは$2']] },
    { en: /\bnippy\b/i, cue: /./, not: /\b(car|dog|little runner|scooter)\b/i, ja: [[/外出していますよね/g, '外は肌寒いですよね'], [/外出してるよね/g, '外は肌寒いよね'], [/外出しているよね/g, '外は肌寒いよね'], [/気まぐれです/g, '肌寒いです'], [/気まぐれだ/g, '肌寒い'], [/気まぐれ/g, '肌寒い'], [/ニッピー(?:です)?/g, '肌寒いです']] },
    { en: /\b(?:milk|cream|yog(?:h)?urt|meat|chicken|fish|ham|cheese|mince|prawns)\b[^.]*\b(?:has|have|'s|'ve) (?:gone|turned) off\b/i, cue: /./, not: /^$/, ja: [[/(?:消え|泡立ってしまい|泡立ち|なくなり|オフになり|去り)ました/g, '傷んでしまいました'], [/(?:消え|泡立ってしまっ|泡立っ|なくなっ|オフになっ|去っ)た/g, '傷んでしまった']] },
    { en: /\bon the verge\b(?! of)/i, cue: /./, not: /\bverge of\b/i, ja: [[/最果て/g, '道路脇の草地'], [/瀬戸際/g, '道路脇の草地']] },
    { en: /\bboil(?:ing|s|ed)? over\b/i, cue: /./, not: /\b(tension|anger|rage|frustration)\b/i, ja: [[/沸騰する可能性があります/g, '吹きこぼれるかもしれません'], [/沸騰する可能性がある/g, '吹きこぼれるかもしれない'], [/沸騰しています/g, '吹きこぼれそうです'], [/沸騰します/g, '吹きこぼれそうです'], [/沸騰する([。！!]|$)/g, '吹きこぼれそう$1'], [/沸騰している([。！!]|$)/g, '吹きこぼれそう$1']] },
    { en: /^\s*quick\s*,/i, cue: /./, not: /^$/, ja: [[/^すぐに、/, '急いで、']] },
    { en: /\bsort(?:ing|ed)? (?:out )?(?:the|our|my|your) (?:broadband|internet|wi-?fi|router)\b/i, cue: /./, not: /^$/, ja: [[/(?:ブロードバンド|インターネット|Wi-?Fi|ルーター)の仕分けを(ありがとう)/g, 'ネットを直してくれて$1'], [/(?:ブロードバンド|インターネット|Wi-?Fi|ルーター)の仕分け/g, 'ネットの修理'], [/(?:ブロードバンド|インターネット|Wi-?Fi|ルーター)を仕分けして/g, 'ネットを直して']] },
    { en: /\b(?:packed|packs|packing) up\b/i, cue: /\b(boiler|car|van|tv|telly|washing machine|fridge|freezer|kettle|laptop|printer|engine|heater|cooker|oven|phone|dishwasher)\b/i, not: /\b(suitcase|bags?|boxes|stall|things|stuff)\b/i, ja: [[/が詰め込まれました/g, 'が故障しました'], [/が詰め込まれた/g, 'が故障した'], [/が梱包されました/g, 'が故障しました'], [/が梱包された/g, 'が故障した'], [/が荷造りしました/g, 'が故障しました']] },
    { en: /\b(?:radiator|heater|oven|room|house|car|flat|bath|water)\b[^.]*\b(?:isn'?t|is not|won'?t|aren'?t|wasn'?t) (?:warming|heating) up\b/i, cue: /./, not: /^$/, ja: [[/は(?:ウォーミングアップ|準備運動)ではありません/g, 'が暖まりません'], [/は(?:ウォーミングアップ|準備運動)ではない/g, 'が暖まらない'], [/が(?:ウォーミングアップ|準備運動)していません/g, 'が暖まりません']] },
    { en: /\bplug ?holes?\b/i, cue: /./, not: /^$/, ja: [[/プラグ ?ホール/g, '排水口']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 498〜510・DA50。508 は 347 と重複のため 347 の項を広げてまとめた)。 =====
    { en: /\bthe empties\b/i, cue: /./, not: /^$/, ja: [[/空の人/g, '空き瓶'], [/空のもの/g, '空き瓶'], [/空(?:き)?の(?:もの|物)/g, '空き瓶']] },
    { en: /\b(?:i'?m|i am|we'?re|we are|you look|you must be|he'?s|she'?s|they'?re) (?:absolutely |completely |totally |utterly |so |really |just )?knackered\b/i, cue: /./, not: /^$/, ja: [[/(?:絶対に|完全に|本当に|すっかり|とても)疲れ(?:果て)?ます/g, 'へとへとです'], [/(?:絶対に|完全に|本当に|すっかり|とても)疲れ(?:果て)?ています/g, 'へとへとです'], [/(?:絶対に|完全に|本当に|すっかり|とても)疲れ(?:果て)?(?:る|ている)([。！!]|$)/g, 'へとへとだ$1']] },
    { en: /\btrolleys?\b/i, cue: /./, not: /\b(tea trolley|drinks? trolley|hostess|luggage|airport|tram|trolley ?bus|hospital|off (?:my|your|his|her) trolley)\b/i, ja: [[/買い物用の?トロリー/g, 'ショッピングカート'], [/トロリー/g, 'ショッピングカート']] },
    { en: /\bbring (?:the |your |our )?(?:washing|laundry) in\b/i, cue: /./, not: /^$/, ja: [[/洗濯物を(忘れずに)?持参して/g, '洗濯物を$1取り込んで'], [/洗濯物を(忘れずに)?持ち込んで/g, '洗濯物を$1取り込んで'], [/洗濯物を(忘れずに)?持ってきて/g, '洗濯物を$1取り込んで']] },
    { en: /\bkeeps? (?:a |her |his |their |the )?(?:vegetable|veg|veggie) patch\b/i, cue: /./, not: /^$/, ja: [[/後ろに野菜のパッチを置いて/g, '裏で家庭菜園をやって'], [/裏に野菜のパッチを置いて/g, '裏で家庭菜園をやって'], [/野菜のパッチを置いて/g, '家庭菜園をやって'], [/野菜のパッチ/g, '家庭菜園']] },
    { en: /\b(?:got|have|'ve got) (?:a|the) (?:chicken|joint|turkey|leg of lamb|bit of beef) roasting\b/i, cue: /./, not: /^$/, ja: [[/のランチにチキンローストを食べました/g, 'のランチ用に鶏肉をオーブンで焼いています'], [/のランチにチキンローストを食べた/g, 'のランチ用に鶏肉をオーブンで焼いている'], [/チキンローストを食べました/g, '鶏肉をオーブンで焼いています'], [/チキンローストを食べた/g, '鶏肉をオーブンで焼いている']] },
    { en: /\b(?:baby|toddler|little one|kids?|children|he|she)\b[^.]*\b(?:has|have|'s|'ve) (?:only )?(?:just )?dropped off\b(?! (?:the|a|some|my|your|to)\b)(?! at (?!last\b))/i, cue: /./, not: /^$/, ja: [[/が(?:落ち|脱落し|降り)たところ/g, 'が寝たところ'], [/が脱落した/g, 'が寝た'], [/が脱落しました/g, 'が寝ました'], [/が降りた/g, 'が寝た'], [/が降りました/g, 'が寝ました']] },
    // 壁に自転車を置き忘れました (DB18, 2026-12-09): “left a bike against our wall”, the same approved entry.
    { en: /\b(?:bike|bicycle|ladder|board|spade|broom|rake)\b[^.]*\bagainst (?:the|our|my|your|their|his|her) (?:fence|wall|gate)\b/i, cue: /./, not: /^$/, ja: [[/(フェンス|壁|塀|門)に([^、。]{1,6}?)を置き忘れました/g, '$1に$2を立てかけていきました'], [/(フェンス|壁|塀|門)に([^、。]{1,6}?)を置き忘れた/g, '$1に$2を立てかけていった'], [/(フェンス|壁|塀|門)にぶつかる/g, '$1に立てかけてある'], [/(フェンス|壁|塀|門)にもたれ(?:かかっ)?ている/g, '$1に立てかけてある'], [/(フェンス|壁|塀|門)に対する/g, '$1に立てかけてある']] },
    { en: /\bwindow cleaner\b/i, cue: /./, not: /\b(spray|bottle|fluid|squirt|cloth)\b/i, ja: [[/ウィンドウ ?クリーナー/g, '窓拭きの人'], [/窓 ?クリーナー/g, '窓拭きの人'], [/窓クリーナー/g, '窓拭きの人']] },
    { en: /\brun ragged\b/i, cue: /./, not: /^$/, ja: [[/は荒れ果ててしまいました/g, 'はへとへとでした'], [/は荒れ果ててしまった/g, 'はへとへとだった'], [/([^、。]{1,10}?)と仲良くなりました/g, '$1の世話でへとへとです'], [/([^、。]{1,10}?)と仲良くなった/g, '$1の世話でへとへとだ'], [/ぼろぼろに走って(?:い)?ます/g, 'へとへとです']] },
    { en: /\bgrab (?:a|some|the) (?:newspaper|paper|loaf|pint of milk|milk|bread) on (?:your|the) way\b/i, cue: /./, not: /^$/, ja: [[/(新聞|パン|牛乳)を手に取れますか/g, '$1を買ってきてもらえますか'], [/(新聞|パン|牛乳)を手に取って/g, '$1を買ってきて'], [/(新聞|パン|牛乳)をつかんで/g, '$1を買ってきて']] },
    { en: /\bmake (?:the|some|a|us a|me a|a pot of) (?:tea|cuppa)\b|\bmaking (?:the )?tea\b/i, cue: /./, not: /\b(dinner|supper|for tea|tea for)\b/i, ja: [[/お茶を作って/g, 'お茶を入れて'], [/お茶を作った/g, 'お茶を入れた'], [/お茶を作ります/g, 'お茶を入れます'], [/お茶を作りましょう/g, 'お茶を入れましょう'], [/お茶を作る/g, 'お茶を入れる'], [/お茶を作り/g, 'お茶を入れ'], [/お茶を作ろう/g, 'お茶を入れよう']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 511〜517・DB50。514 は 269 banging the door を広げる形)。 =====
    { en: /\b(?:have|having|get|getting|had) an early night\b/i, cue: /./, not: /^$/, ja: [[/早(?:い|め の|めの)夜を過ごして/g, '早めに寝て'], [/早(?:い|めの)夜を過ごします/g, '早めに寝ます'], [/早(?:い|めの)夜を過ごしましょう/g, '早めに寝ましょう'], [/早(?:い|めの)夜を過ごす/g, '早めに寝る'], [/早(?:い|めの)夜を過ごし/g, '早めに寝']] },
    { en: /\bnod(?:ded|s|ding)? off\b/i, cue: /./, not: /^$/, ja: [[/うなずきました/g, 'うとうとしました'], [/うなずいた/g, 'うとうとした'], [/うなずいて/g, 'うとうとして'], [/うなずきます/g, 'うとうとします'], [/うなずく/g, 'うとうとする']] },
    { en: /\b(?:hot water|water|gas|electricity|heating)\b[^.]*\bran out\b/i, cue: /./, not: /^$/, ja: [[/(お湯|水|ガス)が出てきました/g, '$1が出なくなりました'], [/(お湯|水|ガス)が出てきた/g, '$1が出なくなった']] },
    // 2026-12-09 Sho 承認(540・DG50): the hot tap gone cold, the same situation as 513, kept with it.
    { en: /\bhot tap\b[^.]*\b(?:gone|going|run|turned) cold\b/i, cue: /./, not: /^$/, ja: [[/熱い蛇口が(また)?冷え(?:てきました|ました)/g, 'お湯の蛇口から$1水しか出なくなりました'], [/熱い蛇口が(また)?冷え(?:てきた|た)/g, 'お湯の蛇口から$1水しか出なくなった']] },
    { en: /\b(?:gate|door|shutter|window)s? (?:keeps|kept|is|was|has been) banging\b/i, cue: /./, not: /^$/, ja: [[/フロントゲート/g, '表の門'], [/ゲート/g, '門'], [/(表の門|門|ドア|窓)は風に(?:なびいて|揺れて|ぶつかって)い(ます|る)/g, '$1が風でバタンバタンいってい$2']] },
    { en: /\bwork ?tops?\b/i, cue: /./, not: /^$/, ja: [[/ワーク ?トップ/g, '調理台']] },
    { en: /\bcupboard under the stairs\b|\bunder-?stairs cupboard\b/i, cue: /./, not: /^$/, ja: [[/階段の?下の(?:食器棚|戸棚|クローゼット)/g, '階段下の物置']] },
    { en: /\bgas ?man\b/i, cue: /./, not: /^$/, ja: [[/ガス ?マン/g, 'ガス屋さん'], [/ガス男/g, 'ガス屋さん']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 518〜525・DC50)。 =====
    { en: /\bput (?:your|my|his|her|our|their) feet up\b/i, cue: /./, not: /^$/, ja: [[/足を(?:上げ|上に上げ)て/g, 'ゆっくり休んで'], [/足を(?:上げ|上に上げ)ます/g, 'ゆっくり休みます'], [/足を上げる/g, 'ゆっくり休む']] },
    { en: /\bwho'?s pinched\b|\bwho (?:has|have) pinched\b|\bsomeone'?s pinched\b/i, cue: /./, not: /^$/, ja: [[/をもう一度つまんだ/g, 'をまた持っていった'], [/をもう一度つまみました/g, 'をまた持っていきました'], [/をつまんだ/g, 'を持っていった'], [/をつまみました/g, 'を持っていきました']] },
    { en: /\bstrimmers?\b/i, cue: /./, not: /^$/, ja: [[/ストライマー/g, '草刈り機'], [/ストリマー/g, '草刈り機']] },
    { en: /\bleave (?:the |your |some )?(?:dough|bread|loaf|buns?) (?:to rise|to prove)\b/i, cue: /./, not: /^$/, ja: [[/([^、。]*?)に放置して/g, '$1で発酵させて'], [/([^、。]*?)に放置します/g, '$1で発酵させます'], [/([^、。]*?)に放置してください/g, '$1で発酵させてください'], [/を放置して/g, 'を発酵させて'], [/を放置します/g, 'を発酵させます']] },
    { en: /\bget (?:your|our|my) skates on\b/i, cue: /./, not: /^$/, ja: [[/^スケート靴を履いて(?:ください)?/, '急いで'], [/スケート靴を履いて(?:ください)?/g, '急いで']] },
    { en: /\btea ?towels?\b/i, cue: /./, not: /^$/, ja: [[/ティー ?タオル/g, 'ふきん'], [/お茶のタオル/g, 'ふきん']] },
    { en: /\bwithout being asked twice\b/i, cue: /./, not: /^$/, ja: [[/(?:2|２|二)\s?回(?:尋ねら|頼ま|聞か)れずに/g, '二度言われなくても'], [/(?:2|２|二)度(?:尋ねら|頼ま|聞か)れずに/g, '二度言われなくても']] },
    { en: /\b(?:left|leaves|leave|leaving) (?:their|his|her|your|my|the) (?:bikes?|toys|shoes|boots|bags?|coats?|scooters?|things) (?:on|in|all over) the (?:lawn|grass|floor|stairs|drive|garden|hall)\b/i, cue: /./, not: /^$/, ja: [[/置き忘れています/g, '置きっぱなしにしています'], [/置き忘れている/g, '置きっぱなしにしている'], [/置き忘れました/g, '置きっぱなしにしました'], [/置き忘れた/g, '置きっぱなしにした'], [/階段の中に/g, '階段中に']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 526〜532・DD50)。 =====
    { en: /\b(?:look|looks|looking|looked) (?:absolutely |completely )?done in\b/i, cue: /./, not: /^$/, ja: [[/^(?:あなた|君)は終わったように見え(?:ます|る)?(?=、|。|$)/, 'くたくたみたいだ'], [/終わったように見えます/g, 'くたくたみたいです'], [/終わったように見え(?=、|。|$)/g, 'くたくたみたいだ']] },
    { en: /\bgo (?:and )?have a (?:little )?lie[- ]down\b/i, cue: /./, not: /^$/, ja: [[/行って横になってください/g, '横になってきてください'], [/行って横になります/g, '横になってきてください'], [/行って横になって/g, '横になってきて'], [/行って横になる/g, '横になってきて']] },
    { en: /\bbin (?:it|them|that|those|this)\b/i, cue: /./, not: /^$/, ja: [[/、(?:ビン|ゴミ箱)に?([。！!]?)$/, '、捨てて$1'], [/、ゴミ箱です([。！!]?)$/, '、捨ててください$1'], [/、ゴミ箱だ([。！!]?)$/, '、捨てて$1'], [/^ゴミ箱です([。！!]?)$/, '捨ててください$1']] },
    { en: /\b(?:they were|it was|that was|they're|it's) (?:absolutely )?gorgeous\b/i, cue: /\b(?:biscuits?|cakes?|scones?|pies?|dinner|lunch|breakfast|tea|meal|soup|buns?|sandwich(?:es)?|chocolates?|tarts?|strawberries|cookies|pudding|roast|stew|casserole|curry|bread)\b/i, not: /^$/, ja: [[/ゴージャスでした/g, 'とてもおいしかったです'], [/(?<=[、。]|^)(?:すばらしかった|素晴らしかった)です/g, 'とてもおいしかったです'], [/(?<=[、。]|^)(?:すばらしかった|素晴らしかった)(?!で)/g, 'とてもおいしかった'], [/ゴージャスだった/g, 'とてもおいしかった'], [/ゴージャスです/g, 'とてもおいしいです'], [/ゴージャスだ/g, 'とてもおいしい']] },
    { en: /\b(?:while|when) (?:I|he|she|you|we|they) (?:was|were) (?:a bit |really )?poorly\b/i, cue: /./, not: /^$/, ja: [[/(私|僕|彼|彼女|あなた|君)が(?:苦手|貧乏)な(間|とき|時)/g, '$1の具合が悪い$2'], [/(?:苦手|貧乏)な(間|とき|時)/g, '具合が悪い$1']] },
    { en: /\bwet (?:coats?|jackets?)\b/i, cue: /./, not: /^$/, ja: [[/ウェット ?コート/g, '濡れたコート'], [/ウェット ?ジャケット/g, '濡れた上着']] },
    { en: /\bhall lights?\b/i, cue: /./, not: /^$/, ja: [[/ホール ?ライト/g, '廊下の電気'], [/ホールの(?:明かり|照明|ライト|電気)/g, '廊下の電気']] },
    // ===== 2026-12-09 承認済みの項の拡張(DE50)。 =====
    // 子供たちは靴を廊下に置いてきました (DE48): “left X all over the hall”, the approved entry (525), another draft shape.
    { en: /\b(?:left|leaves|leave|leaving) (?:their|his|her|your|my|the) (?:bikes?|toys|shoes|boots|bags?|coats?|scooters?|things) all over the (?:floor|stairs|garden|hall|house|lawn)\b/i, cue: /./, not: /^$/, ja: [[/を(廊下|階段|床|庭|芝生|家)に置いてきました/g, 'を$1中に置きっぱなしにしました'], [/を(廊下|階段|床|庭|芝生|家)に置いてきた/g, 'を$1中に置きっぱなしにした']] },
    // 昼食前に紙を食べに行って (DE27): “nip out for a paper” is a newspaper, the approved sense of 509.
    { en: /\bnip (?:out|down|round|over)? ?(?:to the shop )?for a (?:paper|newspaper)\b/i, cue: /./, not: /^$/, ja: [[/紙を(?:食べ|買い|取り)に行/g, '新聞を買いに行'], [/紙をちょっと買いに行/g, '新聞を買いに行']] },
    // 夜、ナン (DE49): Nan as a vocative after a greeting, the approved entry (nan = grandma), another draft shape.
    { en: /^\s*(?:night|nighty[- ]night|morning|evening|bye|hi|hello|cheerio|ta-?ra|thanks|ta)\b[^,]{0,20},\s*nan\b/i, cue: /./, not: /\bnaan\b/i, ja: [[/、ナン(?=[、。！!]|$)/, '、おばあちゃん']] },
    // お茶のオーブンでXを手に入れました (DE30): “for tea”, the approved entry, another draft shape.
    { en: /\bin the oven for (?:tea|dinner|supper)\b/i, cue: /./, not: /^$/, ja: [[/お茶のオーブンで(.{1,12}?)を手に入れました/g, '夕飯用に$1をオーブンで焼いています'], [/お茶のオーブンで(.{1,12}?)を手に入れた/g, '夕飯用に$1をオーブンで焼いている']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 533〜535・DE50)。 =====
    { en: /\b(?:a )?(?:bit |little |rather |quite |proper )?parky\b/i, cue: /./, not: /^$/, ja: [[/、パーキー、(?:外に)?出て(?:ません|ない)か[？?]$/, '、外は寒いですね。'], [/(?:は|、)?パーキーを少し噛んだ(ね|よね)?/g, 'はちょっと寒い$1'], [/(?:は|、)?パーキーを少し噛みました(ね)?/g, 'はちょっと寒いです$1'], [/少しパーキー(?:です|だ)?/g, 'ちょっと寒い'], [/パーキー(?:です|だ)?/g, '寒い']] },
    { en: /\bslow ?coach(?:es)?\b/i, cue: /./, not: /^$/, ja: [[/スロー ?コーチ/g, 'のんびり屋さん']] },
    { en: /\b(?:having|have|had|has|having a quick|grab|grabbing|get|getting) (?:a |forty |a quick |a little )?kip\b/i, cue: /./, not: /^$/, ja: [[/(?:に|で)キップを持っています/g, 'でうたた寝しています'], [/(?:に|で)キップを持っている/g, 'でうたた寝している'], [/キップを持っています/g, 'うたた寝しています'], [/キップを持っている/g, 'うたた寝している'], [/キップをしてい(ます|る)/g, 'うたた寝してい$1']] },
    // ===== 2026-12-09 承認済みの項の拡張(DF50)。 =====
    // 買い物をしてくれて (DF09): “dropping the shopping round” is bringing it, the approved drop X round.
    { en: /\bdrop(?:ping|ped|s)? (?:the|my|your|our|some) shopping (?:round|over|off)\b/i, cue: /./, not: /^$/, ja: [[/買い物をしてくれて/g, '買い物の荷物を届けてくれて']] },
    // ガソリンスタンドから牛乳をもらえますか (DF19): an errand, the approved “could you get X” (642).
    { en: /^\s*(?:could|can|would) you (?:get|grab|pick up) (?:some|a|the) [\w-]+ (?:from|at) the (?:shop|petrol station|garage|corner shop|supermarket|bakery|chemist'?s?)\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,14}?)から([^、。]{1,10}?)をもらえますか/, '$1で$2を買ってきてもらえますか'], [/^([^、。]{1,14}?)から([^、。]{1,10}?)をもらえる/, '$1で$2を買ってきてもらえる']] },
    // 図書館の本を取り戻す (DF24): “take your library books back”, the approved entry (323), another draft shape.
    { en: /\btake (?:your|the|my|our|those|these) library books? back\b/i, cue: /./, not: /^$/, ja: [[/図書館の本を取り戻す/g, '図書館の本を返す'], [/図書館の本を取り戻して/g, '図書館の本を返して']] },
    // ちょっとスーに一周して (DF27): “nip round to X's”, the approved nip, another draft shape.
    { en: /\bnip (?:round|over|across) to \w+'s\b/i, cue: /./, not: /^$/, ja: [[/に一周して/g, 'のところに行ってきて'], [/に一周し/g, 'のところに行ってき']] },
    // そのドレスは本当によく似合っています、グラン (DF28): Gran as a vocative at the end, the approved gran (おばあちゃん).
    { en: /,\s*(?:gran|granny|nan|nana|nanna)\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/、(?:グラン|グラニー|ナン|ナナ|ナンナ)(?=[。！!]?$)/, '、おばあちゃん']] },
    // 敷物には良い掃除機が必要です (DF50): “needs a good hoover”, the approved needs a good X + hoover.
    { en: /\bneeds? a (?:good |proper |real )?clear[- ]?out\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)(?:十分な|良い|しっかりした|適切な|大きな)?(?:片付け|整理)が必要です/g, 'はしっかり片付ける必要があります'], [/(?:には|は)(?:十分な|良い|しっかりした|適切な|大きな)?(?:片付け|整理)が必要だ/g, 'はしっかり片付ける必要がある']] },
    { en: /\bneeds? a (?:good |proper |real )?mop\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)(?:良い|十分な|しっかりした|適切な)?モップ(?:がけ)?が必要です/g, 'はしっかりモップをかける必要があります'], [/(?:には|は)(?:良い|十分な|しっかりした|適切な)?モップ(?:がけ)?が必要だ/g, 'はしっかりモップをかける必要がある']] },
    { en: /\bneeds? a (?:good |proper |real )?hoover\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)(?:良い|十分な|しっかりした|適切な)?(?:掃除機|フーバー)が必要です/g, 'はしっかり掃除機をかける必要があります'], [/(?:には|は)(?:良い|十分な|しっかりした|適切な)?(?:掃除機|フーバー)が必要だ/g, 'はしっかり掃除機をかける必要がある']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 536〜539・DF50)。 =====
    { en: /\btipping (?:it )?down\b/i, cue: /./, not: /^$/, ja: [[/、?それはそれをひっくり返しています/g, '、土砂降りです'], [/、?それはそれをひっくり返している/g, '、土砂降りだ'], [/ひっくり返しています/g, '土砂降りです']] },
    { en: /\bbunting\b/i, cue: /./, not: /\b(?:bird|birds|nest|feeder|species|reed bunting|corn bunting|snow bunting)\b/i, ja: [[/ホオジロ/g, '旗飾り'], [/バンティング/g, '旗飾り']] },
    { en: /\b(?:get|got|getting|gets|catch|catching|caught) (?:the|a) (?:bus|train|tube)\b/i, cue: /./, not: /^$/, ja: [[/(バス|電車|地下鉄)を手に入れて/g, '$1に乗って'], [/(バス|電車|地下鉄)を手に入れる/g, '$1に乗る'], [/(バス|電車|地下鉄)を手に入れます/g, '$1に乗ります'], [/(バス|電車|地下鉄)を手に入れました/g, '$1に乗りました']] },
    { en: /\byou(?:'re| are) (?:a (?:star|gem|diamond)|an angel)\b/i, cue: /./, not: /\b(?:film|movie|pop|rock|football|tv|telly|show)\b/i, ja: [[/(?:あなた|君)は(?:スター|宝石|ダイヤモンド|天使)です/g, 'ほんとに助かりました'], [/(?:あなた|君)は(?:スター|宝石|ダイヤモンド|天使)だ/g, 'ほんとに助かった']] },
    // ===== 2026-12-09 承認済みの項の拡張(DG50)。 =====
    // エレベーターを持ってくれる？ (DG02): “hold the lift”, the approved hold the door (12).
    { en: /\bhold the lift\b/i, cue: /./, not: /^$/, ja: [[/エレベーターを持って/g, 'エレベーターを止めておいて']] },
    // キッチンのいたるところに置き忘れました (DG48): “left X all over the kitchen”, the approved entry (525), another place.
    { en: /\b(?:left|leaves|leave|leaving) (?:their|his|her|your|my|the) [\w ]{1,20}? all over the (?:kitchen|lounge|living room|bedroom|floor|stairs|hall|house|garden|lawn)\b/i, cue: /./, not: /^$/, ja: [[/のいたるところに置き忘れ(ました|た)/g, '中に置きっぱなしにし$1'], [/のいたるところに置き忘れてい(ます|る)/g, '中に置きっぱなしにしてい$1']] },
    // オーブンをつけますか？ (DG25): “Stick the X on, would you?” is a request, the approved stick the X on.
    { en: /^\s*(?:stick|pop|put) the [\w ]{1,12}? on,? would you\b/i, cue: /./, not: /^$/, ja: [[/をつけますか([？?])$/, 'をつけてくれますか$1']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 541・DG50)。540 は 513 の項の隣に入れた。 =====
    { en: /\b(?:start|put on|get on with|do|cook) the rice\b|\bput the rice on\b/i, cue: /./, not: /^$/, ja: [[/(?:ご飯|お米)を始め(ます|る|て)/g, 'ご飯を炊き始め$1']] },
    // ===== 2026-12-09 承認済みの項の拡張(DH50)。 =====
    // オーケー、クラークさん、… (DH01): “Alright” as a greeting, the approved entry (327), before a name.
    { en: /^\s*[Aa]lright\s*,\s*(?:(?:Mr|Mrs|Ms|Miss|Dr)\.?\s+)?[A-Z][a-z]+\s*,/, cue: /./, not: /^$/, ja: [[/^(?:オーケー|大丈夫|わかりました|了解|よし)、/, 'やあ、']] },
    // お茶はダイヤモンドです (DH22): “Ta for the X, you're a diamond” lost the thanks; the approved Ta for X + 539.
    { en: /^\s*ta for the [\w ]{1,15}?,\s*you(?:'re| are) a (?:star|gem|diamond)\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,10}?)は(?:スター|宝石|ダイヤモンド)です/, '$1をありがとう、ほんとに助かりました'], [/^([^、。]{1,10}?)は(?:スター|宝石|ダイヤモンド)だ/, '$1をありがとう、ほんとに助かった']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 542〜543・DH50)。 =====
    { en: /\b(?:cat|cats|dog|dogs|puppy|kitten|rabbit|hamster)(?:'s)?\b[^.]*\b(?:hairs?|fur)\b|\b(?:cat|dog) (?:hairs?|fur)\b/i, cue: /./, not: /\b(?:my|your|her|his) hair\b|\bfur (?:coat|hat|collar)\b/i, ja: [[/髪の毛/g, '毛'], [/毛皮/g, '毛'], [/(?<![毛])髪(?=を|が|は|の|に|で)/g, '毛']] },
    { en: /\bremember(?:ing|ed) (?:your|my|his|her|their|our|the) (?:keys|key|lunch|packed lunch|coat|umbrella|brolly|wallet|purse|phone|bag|homework|pe kit|swimming kit|glasses|ticket)\b/i, cue: /./, not: /\bremember(?:ing|ed)? (?:where|when|what|how)\b/i, ja: [[/([^、。を]{1,8}?)を覚えておいて/g, '$1を忘れずに持ってきて'], [/([^、。を]{1,8}?)を覚えていて/g, '$1を忘れずに持ってきて']] },
    // ===== 2026-12-09 承認済みの項の拡張(DI50)。 =====
    // お湯を沸かしますか？ (DI25): “Put the kettle on, would you?” is a request, the approved Stick the X on, would you.
    { en: /\bput the kettle on,?\s*(?:would|will|could|can) you\b/i, cue: /./, not: /^$/, ja: [[/^(?:お湯を沸かし|やかんをつけ|やかんを火にかけ)ますか[？?]$/, 'お湯を沸かしてくれますか？'], [/^(?:お湯を沸かす|やかんをつける)[？?]$/, 'お湯を沸かしてくれる？']] },
    // おやすみなさい、おじいちゃん (DI49): Gran / Nan is a grandmother (approved Gran → おばあちゃん).
    { en: /\b(?:gran|granny|nan|nana|nanna|grandma|grandmother)\b/i, cue: /./, not: /\b(?:grandad|granddad|grandpa|grandfather|gramps)\b/i, ja: [[/おじいちゃん/g, 'おばあちゃん'], [/祖父/g, '祖母'], [/グラン(?=の|に|が|は|を|と|、)/g, 'おばあちゃん'], [/(?:ナン|ナナ)(?=の|に|が|は|を|と)/g, 'おばあちゃん']] },
    // 今朝は紙を持ってきてくれて (DI09): “the paper” brought round is a newspaper (approved paper → 新聞).
    { en: /\bcancel (?:the|our|my) (?:papers?|newspapers?)\b/i, cue: /./, not: /^$/, ja: [[/(?:書類|紙|論文)をキャンセルする/g, '新聞の配達を止める'], [/(?:書類|紙|論文)をキャンセルして/g, '新聞の配達を止めて']] },
    { en: /\b(?:bring|bringing|brought|drop|dropping|dropped|fetch|fetching|fetched|get|getting|got|deliver|delivering|delivered)\b[^.]*\b(?:the|my|your|today's|a) paper\b/i, cue: /./, not: /\b(?:paper (?:towel|plate|cup|bag|clip)s?|toilet paper|wrapping paper|sandpaper|piece of paper|sheet of paper)\b/i, ja: [[/(?<![新])紙を(?=持って|届け|取って|買って)/g, '新聞を']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 544〜545・DI50)。546 は 150 の項の隣に入れた。 =====
    { en: /\b(?:window|door|drawer|lid|zip|zipper|gate)s? (?:is|are|'s|has got|got|gets) stuck\b|\b(?:window|door|drawer|gate)s? keeps? sticking\b|\b(?:window|door|drawer|lid|gate) won't (?:open|shut|close|budge)\b/i, cue: /./, not: /^$/, ja: [[/(窓|ドア|扉|引き出し|ふた|蓋|門)が(?:再び|また)?(?:詰まって|動けなくなって|立ち往生して|くっついて|固まって|行き詰まって|引っかかって)い(ます|る)/g, (m, a, b) => a + 'が' + (/再び|また/.test(m) ? 'また' : '') + '開かなくなってい' + b]] },
    { en: /\bleave (?:the |it |them )?(?:[\w-]+ )?(?:to set|to firm up)\b/i, cue: /\b(?:jelly|jellies|cheesecake|mousse|custard|panna cotta|trifle|fridge|chocolate)\b/i, not: /^$/, ja: [[/^(.{1,10}?)を(冷蔵庫|冷凍庫)に入れたままにします([。！!]?)$/, '$1が固まるまで$2に入れておきます$3'], [/(.{1,10}?)を(冷蔵庫|冷凍庫)に入れたままにして/g, '$1が固まるまで$2に入れておいて'], [/(.{1,10}?)を(冷蔵庫|冷凍庫)で(?:設定|セット)(?:したまま|のまま)?にして/g, '$1が固まるまで$2に入れておいて']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 547〜548・DJ50)。 =====
    { en: /\b(?:lovely|beautiful|gorgeous|nice|glorious|fine) morning\b/i, cue: /^\s*(?:hi|hello|hiya|morning|good morning|alright)\b/i, not: /^$/, ja: [[/、(?:おはようございます|こんにちは|素敵な朝(?:ですね)?|美しい朝(?:ですね)?)([。！!？?]?)$/, '、いい朝ですね。']] },
    { en: /\b(?:lovely|beautiful|gorgeous|nice|glorious|fine|grand) day\b/i, cue: /^\s*(?:hi|hello|hiya|morning|good morning|afternoon|alright)\b/i, not: /^$/, ja: [[/、(?:おはようございます|こんにちは|お疲れ様でした(?:ね)?|素敵な(?:日|一日)(?:ですね)?|美しい(?:日|一日)(?:ですね)?)([。！!？?]?)$/, '、いい日ですね。']] },
    { en: /\b(?:make|making|made|makes) (?:your|his|her|their|my|the|our) beds?\b/i, cue: /./, not: /^$/, ja: [[/^(?:あなたの)?ベッドを作るために(?:よくやった|よくやりました|よくできました)(?:ね)?([。！!]?)$/, 'ベッドを整えて、よくやったね$1'], [/(?:あなたの|自分の)?ベッドを作(って|った)/g, (m, a) => 'ベッドを整え' + a.slice(1)], [/(?:あなたの|自分の)?ベッドを作(る|り)/g, (m, a) => 'ベッドを整え' + (a === 'る' ? 'る' : '')], [/(?:あなたの|自分の)?ベッドを作らな/g, 'ベッドを整えな']] },
    // ===== 2026-12-09 規則の修正と承認済みの項の拡張(DK50)。 =====
    // オレンジジュースを食べ終わった (DK07): a drink with 食べる; the approved cuppa fix (お茶を食べ → 飲み) for any drink.
    { en: /\b(?:juice|milk|tea|coffee|water|squash|lemonade|cola|coke|wine|beer|cuppa|smoothie)\b/i, cue: /\b(?:finish(?:ed)?|drunk|drink|drank|had|have)\b/i, not: /^$/, ja: [[/(ジュース|牛乳|ミルク|お茶|紅茶|コーヒー|水|レモネード|コーラ|ワイン|ビール|スムージー)を食べ(終わ|ます|ました|ません|て|た|る)/g, (m, d, t) => d + 'を' + ({ '終わ': '飲み終わ', 'ます': '飲みます', 'ました': '飲みました', 'ません': '飲みません', 'て': '飲んで', 'た': '飲んだ', 'る': '飲む' })[t]]] },
    // 隣のドアを挟んでもらえますか (DK27): “nip next door” read as pinching the door; the approved nip round to X's.
    { en: /^\s*can i nip (?:next door|round|over)\b/i, cue: /./, not: /^$/, ja: [[/隣の(?:ドア|家)を挟んで(?:もらえますか|くれませんか|もいいですか|いいですか)[？?]$/, '隣に行ってきてもいいですか？']] },
    // 中国のテイクアウトは、素敵な春巻きです (DK38): the approved does lovely X (152), a takeaway and a comma.
    { en: /\b(does|do) (?:a |an |some )?(lovely|great|good|nice|brilliant|cracking|smashing|gorgeous|decent) \w+/i, cue: /\b(takeaway|chippy|caf[eé]|bakery|restaurant|pub|diner)\b/i, not: /^$/, ja: [[/は、(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな)([^、。！!？?]{1,10}?)です([。！!]?)$/, 'は$1がおいしいです$2'], [/は、(?:素晴らしい|すばらしい|おいしい|美味しい|素敵な|すてきな)([^、。！!？?]{1,10}?)だ([。！!]?)$/, 'は$1がおいしい$2']] },
    // 蓋をしていただけますか (DK02): “hold the lid” is holding it down, the approved hold the door (12).
    { en: /\bhold the (?:lid|pan|bowl|jar|bag|ladder)\b/i, cue: /./, not: /^$/, ja: [[/(蓋|ふた)をして(?=くれ|もら|いただ|くださ)/g, '$1を押さえて'], [/(はしご|梯子)を持って(?=くれ|もら|いただ|くださ)/g, '$1を押さえて']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 549〜551・DK50)。 =====
    { en: /\bthe big light\b/i, cue: /./, not: /^$/, ja: [[/(?:大きな|大きめの|大型の)(?:ライト|照明|光|明かり)/g, '部屋の電気']] },
    { en: /\b(?:been |was |were |am |are |is )?on (?:your|my|his|her|our|their) feet all day\b/i, cue: /./, not: /^$/, ja: [[/一日中(?:立ち上がって|足で立って|足の上に)い(ます|る)/g, (m, a) => '一日中立ちっぱなし' + (a === 'ます' ? 'でした' : 'だった')], [/一日中立ち上がっていました/g, '一日中立ちっぱなしでした'], [/一日中立ち上がっていた/g, '一日中立ちっぱなしだった']] },
    { en: /\bfront room\b/i, cue: /./, not: /^$/, ja: [[/(?:前の|正面の|表の|フロント)(?:部屋|ルーム)/g, '居間']] },
    // ===== 2026-12-09 承認済みの項の拡張(DL50)。 =====
    // アフターティーの後、サリーズに立ち寄って (DL27): the approved nip round to X's (pop too) and “after tea” as the evening meal.
    { en: /\b(?:pop|nip)(?:ping|ped|s)? (?:round|over) to [A-Z][a-z]+(?<!ce|se|ze|xe)'s\b/, cue: /./, not: /^$/, ja: [[/([ァ-ヴー]{2,})ズ(?:に|へ)/g, '$1のところに']] },
    // ローのところ (DW27, 2026-12-09): Rose / Rose's, the name itself ends in ズ; keep it.
    { en: /\b(?:pop|nip)(?:ping|ped|s)? (?:round|over) to [A-Z][a-z]*(?:ce|se|ze|xe)'s\b/, cue: /./, not: /^$/, ja: [[/([ァ-ヴー]{2,}[スズ])ズ(?:に|へ)(?!の)/g, '$1のところに'], [/([ァ-ヴー]{2,}ズ)(?:に|へ)(?!の)/g, '$1のところに']] },
    { en: /\bafter (?:our |your |the kids' )?tea\b/i, cue: /./, not: /\b(?:cup|pot|mug|drink|cuppa) of tea\b/i, ja: [[/アフターティーの後/g, '夕飯の後'], [/アフタヌーンティーの後/g, '夕飯の後']] },
    // 庭には良い雑草が必要です (DL50): “needs a good weed”, the approved weed (434) and needs a good X.
    { en: /\bneeds? a (?:good |proper )?weed(?:ing)?\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)(?:良い|十分な|しっかりした)?(?:雑草|除草)(?:取り)?が必要です/g, 'はしっかり草取りをする必要があります'], [/(?:には|は)(?:良い|十分な|しっかりした)?(?:雑草|除草)(?:取り)?が必要だ/g, 'はしっかり草取りをする必要がある']] },
    // 静かに、妹さんが… (DL31): “Shh, …” — make it the request it is, so the polite voices end it with ください.
    { en: /^\s*(?:shh+|sh|hush|shush)\s*,/i, cue: /./, not: /^$/, ja: [[/^静かに、/, '静かにして、']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 552〜557・DL50)。 =====
    { en: /\b(?:put|putting|have|having|got) (?:your|his|her|their|my|our|the dog's|muddy) (?:feet|shoes|boots) (?:up )?on (?:the|my|our|your) (?:coffee table|table|sofa|settee|couch|bed|chair|seat)s?\b/i, cue: /./, not: /^$/, ja: [[/に足を踏み入れ(ない|ないで|て|ます|る)/g, 'に足をのせ$1'], [/に足を置か(ない)/g, 'に足をのせ$1'], [/に足を置(いて|きます|く)/g, (m, a) => 'に足をのせ' + ({ 'いて': 'て', 'きます': 'ます', 'く': 'る' })[a]]] },
    { en: /\bshall i do (?:you|us|him|her|them|the kids) (?:a |an |some )?(?:[\w-]+ )?(?:sandwich|sarnie|butty|toastie|fry-up|fry up|omelette|egg|eggs|toast|bacon|breakfast|cuppa|brew|pasta|soup|salad|plate|bowl|tea|dinner|lunch)\b/i, cue: /./, not: /^$/, ja: [[/^(.{1,16}?)を(?:しましょうか|やりましょうか|しようか|いたしましょうか)([？?]?)$/, '$1を作りましょうか$2']] },
    { en: /\bdish(?:ing)? (?:it |them |the dinner |the food |the tea )?up\b/i, cue: /./, not: /^$/, ja: [[/私が料理し(ます|ましょう|よう|ておく|てる)/g, '私が盛り付け$1'], [/私が料理する/g, '私が盛り付ける'], [/料理を(?:出|皿に入れ)(ます|る)/g, '盛り付け$1']] },
    { en: /\bwheelie ?bins?\b/i, cue: /./, not: /^$/, ja: [[/(?:車輪付きの?|ホイール付きの?)(?:ゴミ箱|ビン|箱)/g, 'ゴミ箱'], [/車輪(?!付)/g, 'ゴミ箱'], [/ウィリー ?ビン|ホイーリー ?ビン|ウイリー ?ビン/g, 'ゴミ箱']] },
    { en: /\byou(?:'re| are) (?:a |such a )?(?:sweetheart|sweetie|darling|treasure)\b/i, cue: /\b(?:thanks|thank you|ta|cheers)\b/i, not: /^$/, ja: [[/(?:あなた|君)は(?:恋人|スイートハート|ダーリン|宝物|愛しい人)です/g, 'ほんとに優しいですね'], [/(?:あなた|君)は(?:恋人|スイートハート|ダーリン|宝物|愛しい人)だ/g, 'ほんとに優しいね']] },
    { en: /\bfish ?fingers?\b/i, cue: /./, not: /^$/, ja: [[/(?:お)?魚の指/g, 'フィッシュフィンガー'], [/フィッシュ ?フィンガー(?:ズ)?/g, 'フィッシュフィンガー']] },
    // ===== 2026-12-09 承認済みの項の拡張(DM50)。 =====
    // 市民菜園られています (DM26, rule error): the allotment entry turned 割り当てられて into 市民菜園られて.
    { en: /\ballotments?\b/i, cue: /./, not: /\ballotments? of\b|\b(budget|quota|shares?|tickets?|seats?)\b/i, ja: [[/で市民菜園られてい/g, 'で市民菜園をやってい'], [/市民菜園られてい/g, '市民菜園を持ってい']] },
    // チーズトーストを食べましょうか (DM05): 553, another draft verb.
    { en: /\bshall i do (?:you|us|him|her|them|the kids) (?:a |an |some )?(?:[\w-]+ )?(?:sandwich|sarnie|butty|toastie|fry-up|fry up|omelette|egg|eggs|toast|bacon|breakfast|pasta|soup|salad)\b/i, cue: /./, not: /^$/, ja: [[/^(.{1,16}?)を食べましょうか([？?]?)$/, '$1を作りましょうか$2']] },
    // 、ゆっくり休んでいます (DM06): put your feet up after a comma is the request.
    { en: /,\s*put (?:your|his|her|their) feet up\b/i, cue: /./, not: /^$/, ja: [[/、ゆっくり休んでいます([。！!]?)$/, '、ゆっくり休んでください$1']] },
    // それは死んでいます (DM08): the approved perishing, “it's perishing out”.
    { en: /\b(?:it'?s|it is) perishing\b/i, cue: /./, not: /^$/, ja: [[/それは死んでい(ます|る)/g, (m, a) => '外はひどく寒い' + (a === 'ます' ? 'です' : '')]] },
    // 買い物に行ってくれて (DM09): the approved drop X round, “dropping the shopping in”.
    { en: /\bdropp(?:ing|ed) (?:the |some |my |our )?(?:shopping|groceries|parcels?) (?:in|round|over|off)\b/i, cue: /./, not: /^$/, ja: [[/買い物に(?:行って|来て)くれて/g, '買い物を届けてくれて']] },
    // ドアに指を置いてください (DM16): the approved mind your head / Mind the X, “mind your fingers”.
    { en: /\bmind your fingers\b/i, cue: /./, not: /^$/, ja: [[/(ドア|扉|引き出し|窓)に指を(?:置いて|入れて|気にして)/g, '$1に指を挟まないように気をつけて'], [/指を気にして/g, '指に気をつけて']] },
    // 駐車スペースに再び傷を負わせました (DM18): the approved nicked, a space taken.
    { en: /\bnicked (?:our|my|your|the) (?:parking )?(?:space|spot|seat|place)\b/i, cue: /./, not: /^$/, ja: [[/^誰かが(私たちの|うちの|私の)?([^、。]+?)に(再び|また)?傷を負わせ(ました|た)/, (m, w, x, again, end) => '誰かに' + (again ? 'また' : '') + (w || '') + x + 'を取られ' + end]] },
    // 今夜のお茶のオーブンでラザニアを飲んでいます (DM30): the approved for tea (in the oven), another draft shape.
    { en: /\bin the oven for (?:tonight's |our |your |the kids' )?(?:tea|dinner|supper)\b/i, cue: /./, not: /^$/, ja: [[/お茶のオーブンで(.{1,12}?)を(?:飲んで|食べて|持って|手に入れて)い(ます|る)/g, '夕飯用に$1をオーブンで焼いてい$2']] },
    // 素敵なベーコン ロールができます (DM38): the approved does lovely X (152).
    { en: /\bdoes (?:a )?lovely\b/i, cue: /./, not: /^$/, ja: [[/では(?:素敵な|すてきな)?([^、。]{1,16}?)ができ(ます|る)/g, (m, x, e) => 'では' + x + 'がおいしい' + (e === 'ます' ? 'です' : '')]] },
    // ビールを飲みましょうか (DM39): the approved brew, “grab a brew”.
    { en: /\b(?:grab|have|get|fancy) a (?:quick )?brew\b/i, cue: /./, not: /^$/, ja: [[/ビールを飲み/g, 'お茶を飲み'], [/醸造を/g, 'お茶を']] },
    // 冷めてしまった、花びら (DM46): the approved petal, another draft word.
    { en: /,\s*petal\s*[,.!?]/i, cue: /./, not: /^$/, ja: [[/、花びら(?=[、。！!？?]|$)/g, '']] },
    // 赤ちゃんはちょうど落ちただけです (DM31): the approved dropped off.
    { en: /\b(?:baby|toddler|little one|kids?|children|he|she)\b[^.]*\b(?:has|have|'s|'ve) (?:only )?(?:just )?dropped off\b(?! (?:the|a|some|my|your|to)\b)(?! at (?!last\b))/i, cue: /./, not: /^$/, ja: [[/は(?:ちょうど)?落ちただけ/, 'はちょうど寝ついたところ']] },
    // ニュースのテリーをポップしますよね (DM25): the approved pop the telly on.
    { en: /\b(?:pop|stick) the (?:telly|tv) on\b/i, cue: /./, not: /^$/, ja: [[/^(.{0,8}?)の(?:テリー|テレビ)をポップしますよね[？?]$/, '$1を見るので、テレビをつけてくれますか？'], [/(?:テリー|テレビ)をポップし/g, 'テレビをつけ']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 558〜563・DM50)。 =====
    { en: /\b(?:been |was |were )?on the go all day\b/i, cue: /./, not: /^$/, ja: [[/一日中外出しており、/g, '一日中動き回っていましたね。'], [/一日中外出しており/g, '一日中動き回っていました'], [/一日中外出して(?:いました|いた)/g, '一日中動き回っていました'], [/一日中(?:移動中|外出中)(?:でした|だった|です)/g, '一日中動き回っていました']] },
    { en: /\b(?:we're|we are|i'm|i am) down to (?:the |our |my )?last\b/i, cue: /./, not: /^$/, ja: [[/^(?:私たちは)?最後の(.{1,10}?)にかかってい(ます|る)/, (m, x, e) => '残り' + x + 'だけ' + (e === 'ます' ? 'です' : 'だ')], [/最後の(.{1,10}?)まで(?:下がって|減って)い(ます|る)/g, (m, x, e) => '残り' + x + 'だけ' + (e === 'ます' ? 'です' : 'だ')]] },
    { en: /\b(?:gate|door|window)s? keeps? blowing open\b/i, cue: /./, not: /^$/, ja: [[/が(?:吹き続け|開き続け|吹き開け続け)(ます|る)/g, 'が風で何度も開いてしまい$1'], [/が(?:吹き続け|開き続け)(てい)(ます|る)/g, (m, a, e) => 'が風で何度も開いてしまい' + e]] },
    { en: /\bpop(?:ping)? out to\b/i, cue: /./, not: /^$/, ja: [[/(.{1,12}?)ために飛び出して/g, 'ちょっと$1ために出てきて'], [/(?:ちょっと)?飛び出して/g, 'ちょっと出てきて']] },
    { en: /^\s*shake a leg\b/i, cue: /./, not: /^$/, ja: [[/^足を(?:振って|揺らして)(?:ください)?/, '急いで']] },
    { en: /\bpudding\b/i, cue: /\b(?:before|after|for) (?:the |our |your )?pudding\b|\bpudding (?:time|bowl)\b|\bwhat's for pudding\b/i, not: /\b(?:black|yorkshire|christmas|rice|bread) pudding\b/i, ja: [[/プリン/g, 'デザート']] },
    // ===== 2026-12-09 承認済みの項の拡張(DN50)。 =====
    // 今夜は肌寒いですに出かけますね (DN01, rule error): the nippy entry turned ニッピー into 肌寒いです inside 「ニッピーに出かけます」.
    { en: /\bnippy\b/i, cue: /./, not: /\b(car|dog|little runner|scooter)\b/i, ja: [[/は肌寒いですに出かけ(?:ます|る)(よね|ね)/g, 'は肌寒いです$1'], [/肌寒いですに出かけ(?:ます|る)/g, '肌寒いです']] },
    // 6 歳のときから立ち直っています (DN06): 550 on your feet, “since six”.
    { en: /\bon (?:your|my|his|her|our|their) feet since\b/i, cue: /./, not: /^$/, ja: [[/(\d+) ?歳のときから立ち直ってい(ます|る)/g, (m, n, e) => n + '時から立ちっぱなし' + (e === 'ます' ? 'です' : 'だ')], [/(\d+) ?時から立ち上がってい(ます|る)/g, (m, n, e) => n + '時から立ちっぱなし' + (e === 'ます' ? 'です' : 'だ')]] },
    // 手袋をはめてください。苦いです。 (DN08): 463 bitter out, the word on its own.
    { en: /\b(?:it'?s|it is) bitter (?:out|outside|out there)\b/i, cue: /./, not: /^$/, ja: [[/(^|[。、])苦いです/g, '$1外はひどく寒いです'], [/(^|[。、])苦い(?=[。！!]|$)/g, '$1外はひどく寒い']] },
    // サンデー ティーのオーブンでフィッシュ パイを食べました (DN30): the approved for tea, Sunday tea.
    { en: /\bin the oven for (?:sunday |saturday )?tea\b/i, cue: /./, not: /^$/, ja: [[/(?:サンデー ?ティー|日曜(?:日)?の?(?:お茶|ティー))のオーブンで(.{1,12}?)を(?:食べ|手に入れ|持ち)(?:ました|た)/, '日曜の夕飯用に$1をオーブンで焼いています']] },
    // お父さん、電話中です (DN31): the approved Shh, … dropped by the draft, the father read as a vocative.
    { en: /^\s*(?:shh+|sh|hush|shush)\s*,\s*your (?:dad|mum|mom|brother|sister|nan|gran|grandad|grandpa|grandma)(?:'s| is)\b/i, cue: /./, not: /^$/, ja: [[/^(?!静か|しー|シー)(お父さん|お母さん|お兄ちゃん|お兄さん|お姉ちゃん|お姉さん|弟|妹|おばあちゃん|おじいちゃん)、/, '静かにして、$1が']] },
    // あなたのお母さんに頑張ってください (DN32): the approved give my best to.
    { en: /\bgive (?:my|our) (?:best|regards) to\b/i, cue: /./, not: /^$/, ja: [[/に頑張ってください/g, 'によろしく伝えてください'], [/に頑張って/g, 'によろしく伝えて']] },
    // ビールとビスケット (DN39): the approved brew, “a brew and a biscuit”.
    { en: /\b(?:grab|have|get|fancy) a (?:quick )?brew\b/i, cue: /./, not: /^$/, ja: [[/ビールと/g, 'お茶と'], [/と(?:ビール|醸造)/g, 'とお茶']] },
    // 仕事中は目が覚めました (DN42): 442 up to my eyes in work.
    { en: /\bup to my eyes in\b/i, cue: /./, not: /^$/, ja: [[/(仕事|家事|書類|宿題)中は目が覚めました/g, '$1で手が回らないほど忙しかったです'], [/(仕事|家事|書類|宿題)中は目が覚めた/g, '$1で手が回らないほど忙しかった']] },
    // ジャックスに立ち寄る (DN27): the approved pop round to X's, a name that does not end in s.
    { en: /\b(?:pop|nip)(?:ping|ped|s)? (?:round|over) to [A-Z][a-z]*[a-rt-z](?<!ce|se|ze|xe)'s\b/, cue: /./, not: /^$/, ja: [[/([ァ-ヴー]{2,})ス(?:に|へ)/g, '$1のところに']] },
    // グレイのところ (DV27, 2026-12-09): a name that itself ends in a ス sound (Grace, Rose, Joyce) keeps ス.
    { en: /\b(?:pop|nip)(?:ping|ped|s)? (?:round|over) to [A-Z][a-z]*(?:ce|se|ze|xe)'s\b/, cue: /./, not: /^$/, ja: [[/([ァ-ヴー]{2,}[スズ])ズ(?:に|へ)(?!の)/g, '$1のところに'], [/([ァ-ヴー]{2,}ス)(?:に|へ)(?!の)/g, '$1のところに']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 564〜567・DN50)。 =====
    { en: /\bleave (?:the |your |that )?[\w-]+(?: [\w-]+)? to thicken\b/i, cue: /./, not: /^$/, ja: [[/を ?(?:(\d+) ?(分|秒)間?)?とろみをつけたままにして/g, (m, n, u) => 'にとろみがつくまで' + (n ? n + u + 'ほど' : '') + '置いて'], [/を ?(?:(\d+) ?(分|秒)間?)?とろみをつけたままにし/g, (m, n, u) => 'にとろみがつくまで' + (n ? n + u + 'ほど' : '') + '置き'], [/とろみをつけたままにして/g, 'とろみがつくまで置いて']] },
    { en: /\b(?:the )?fuse (?:went|has gone|'s gone|blew|has blown)\b/i, cue: /./, not: /^$/, ja: [[/ヒューズは(今朝|昨夜|今日|さっき)?(キッチン|台所|風呂場|浴室|居間|寝室)?(?:に|で)?行きました/g, (m, t, r) => (t ? t : '') + (r ? r + 'の' : '') + 'ヒューズが飛びました'], [/ヒューズが(?:行きました|去りました|なくなりました)/g, 'ヒューズが飛びました'], [/ヒューズが(?:行った|去った)/g, 'ヒューズが飛んだ']] },
    { en: /\bpacked lunch(?:es)?\b/i, cue: /./, not: /^$/, ja: [[/自分(?:だけ)?の(?:ランチ|昼食|お昼)を作/g, '自分でお弁当を作'], [/(?:自分だけの|詰めた|パックされた|パック ?)?(?:ランチ|昼食|お昼)(?:ボックス)?(?=を|が|は|も|の|、|。|$)/g, 'お弁当']] },
    { en: /\b(?:i'll|i will|let me|i'm going to) lock up\b/i, cue: /./, not: /^$/, ja: [[/私が(?:ロック|ロックアップ|施錠)し(ます|よう|ておく)/g, '私が戸締まりをし$1'], [/私が(?:ロック|施錠)する/g, '私が戸締まりをする']] },
    // ===== 2026-12-09 承認済みの項の拡張(DO50)。 =====
    // 午後ずっと立ち上がっています (DO06): 550 on your feet, “all afternoon”.
    { en: /\bon (?:your|my|his|her|our|their) feet all (?:afternoon|morning|evening|night|week)\b/i, cue: /./, not: /^$/, ja: [[/(午後|午前|朝|夕方|夜|一晩|今週)(?:中)?ずっと立ち上がってい(ます|る)/g, (m, t, e) => t + 'ずっと立ちっぱなし' + (e === 'ます' ? 'でした' : 'だった')]] },
    // ビスケット缶を食べたのは誰 (DO07): 488 Who's been at my X, a tin.
    { en: /\bwho'?s been at (?:my|the|our|your) (?:biscuit|cookie|sweet|chocolate|cake)s? tin\b/i, cue: /./, not: /^$/, ja: [[/(ビスケット|クッキー|お菓子|チョコレート|ケーキ)缶を食べた/g, '$1缶から$1を食べた']] },
    // 締めくくり、今晩はひどく寒いです (DO08): the approved wrap up warm, “Wrap up, it's …”.
    { en: /^\s*wrap up\b(?! the\b)[^.]*\b(?:bitter|cold|freezing|perishing|nippy|chilly|parky|baltic)\b/i, cue: /./, not: /^$/, ja: [[/^締めくくり、/, '暖かくして、'], [/^(?:包み込んで|包んで)(?:ください)?、/, '暖かくして、']] },
    // スペアキーをおばあちゃんの家に落としてくれて (DO09): the approved drop X round, “round to Gran's”.
    { en: /\bdropp(?:ing|ed) (?:the |a |some |my |our )?[\w ]{1,20}? round to\b/i, cue: /./, not: /^$/, ja: [[/に落としてくれて/g, 'に届けてくれて']] },
    // ミルクが切れてしまいました、チャックです (DO10): 154/490 gone off and the approved bin it (chuck it).
    { en: /\b(?:has |have |'s )?gone off\b/i, cue: /\b(milk|cream|meat|fish|chicken|cheese|yogh?urt|food|butter|juice|soup)\b/i, not: /\b(alarm|bomb|light|lights|fire|gun)\b/i, ja: [[/が切れてしまいました/g, 'が傷んでしまいました'], [/が切れてしまった/g, 'が傷んでしまった']] },
    { en: /,\s*chuck it(?: out| away)?\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/、チャック(?:です|だ)?([。！!]?)$/, '、捨てて$1']] },
    // あなたは命の恩人です (DO22): the approved you're a star / gem, “a lifesaver”.
    { en: /\byou(?:'re| are) (?:a |an absolute |a real )?(?:lifesaver|life-saver|life saver)\b/i, cue: /./, not: /^$/, ja: [[/(?:あなた|君)は(?:命の恩人|救世主)です/g, 'ほんとに助かりました'], [/(?:あなた|君)は(?:命の恩人|救世主)だ/g, 'ほんとに助かった']] },
    // 醸造しましょうか (DO39): the approved brew, “and have a brew”.
    { en: /\b(?:grab|have|get|fancy) a (?:quick )?brew\b/i, cue: /./, not: /^$/, ja: [[/醸造しましょう/g, 'お茶を淹れましょう'], [/醸造しよう/g, 'お茶を淹れよう']] },
    // ヒューズが再びホールに入りました (DO41): 565 the fuse went, “has gone in the hall again”.
    { en: /\bfuse (?:has gone|'s gone|went|has blown|blew) in the\b/i, cue: /./, not: /^$/, ja: [[/ヒューズが(再び|また)?(ホール|廊下|キッチン|台所|居間|寝室)に(?:入り|行き)ました/g, (m, again, r) => (again ? 'また' : '') + (r === 'ホール' ? '廊下' : r) + 'のヒューズが飛びました']] },
    // アイロンがけに目を向けていました (DO42): 442 up to my eyes in X.
    { en: /\bup to my eyes in\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,8}?)に目を向けていました/g, '$1で手が回らないほど忙しかったです'], [/([^、。]{1,8}?)に目を向けていた/g, '$1で手が回らないほど忙しかった']] },
    // 自分のバッグを梱包するのはよくできています (DO47): the approved Well done for, a verb with its object.
    { en: /^\s*well done (?:for|on)\b/i, cue: /./, not: /^$/, ja: [[/^(.{1,16}?)を([^、。を]{1,6}?)するのは(?:よくできました|よくできています)([。！!]?)$/, '$1を$2して、よくやったね$3']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 568〜571・DO50)。 =====
    { en: /^\s*you dry\b/i, cue: /\b(?:wash|put (?:them |it )?away|i'll)\b/i, not: /^$/, ja: [[/^(あなた|君)は乾いて(ください|くだされ|くださいまし)?/, '$1はお皿を拭いて$2'], [/^(あなた|君)は乾かして/, '$1はお皿を拭いて']] },
    { en: /\bbeans on toast\b/i, cue: /./, not: /^$/, ja: [[/^トーストに豆を(?:入れ|のせ|載せ)ましょうか([？?]?)$/, 'ベイクドビーンズのトーストを作りましょうか$1'], [/トーストに豆を(?:入れ|のせ|載せ)/g, 'ベイクドビーンズのトーストを作り'], [/トースト(?:の上)?の豆/g, 'ベイクドビーンズのトースト']] },
    { en: /\bleave (?:the |your |that )?(?:pastry|dough|batter|meat|steak|joint) to rest\b/i, cue: /./, not: /^$/, ja: [[/を冷蔵庫に置いたままにして/g, 'を冷蔵庫で寝かせて'], [/を冷蔵庫に置いたままにします/g, 'を冷蔵庫で寝かせます'], [/を冷蔵庫に置いたままにし/g, 'を冷蔵庫で寝かせ'], [/を(?:休ませて|置いたままにして)/g, 'を寝かせて']] },
    { en: /\bleave the iron on\b/i, cue: /./, not: /^$/, ja: [[/アイロンをかけないで/g, 'アイロンをつけっぱなしにしないで'], [/アイロンをオンにしたままにしないで/g, 'アイロンをつけっぱなしにしないで']] },
    // ===== 2026-12-09 承認済みの項の拡張(DP50)。 =====
    // 暖かく締めくくってください、そこはバルト海です (DP08): the approved wrap up warm and baltic.
    { en: /\bwrap (?:up )?warm\b/i, cue: /./, not: /^$/, ja: [[/暖かく締めくくり、/g, '暖かくして、'], [/暖かく締めくくって/g, '暖かくして']] },
    { en: /\b(?:it'?s|it is) baltic\b/i, cue: /./, not: /^$/, ja: [[/(?:そこ|それ|外)はバルト海(?:です)?/g, '外はひどく寒いです'], [/バルト海のよう(?:です|だ)/g, 'ひどく寒いです']] },
    // フーバー、ほこりを払うよ (DP12): the approved You A, I'll B, the you-half drafted as a bare noun.
    { en: /^\s*you hoover\s*,\s*I'?ll\s+([a-z]+)/i, cue: /./, not: /^$/, ja: [[/^(?:フーバー|掃除機)、(?:私が|私は)?([^、。]+?)(?:う|います)よ?([。！!]?)$/, (m, b, e) => 'あなたは掃除機をかけてください、私が' + b + 'います' + (e || '。')]] },
    // ああ、映画が始まったばかりです (DP31): the approved Shh, … drafted as ああ.
    { en: /^\s*(?:shh+|sh|hush|shush)\s*,/i, cue: /./, not: /^$/, ja: [[/^ああ、/, '静かにして、']] },
    // 素敵なソーセージ ロールをしています (DP38): the approved does lovely X (152).
    { en: /\bdoes (?:a )?lovely\b/i, cue: /./, not: /^$/, ja: [[/は(?:素敵な|すてきな)([^、。]{1,16}?)をしてい(ます|る)/g, (m, x, e) => 'は' + x + 'がおいしい' + (e === 'ます' ? 'です' : '')]] },
    // ジーンズを一列に並べて (DP40): the approved hang X on the line (51).
    { en: /\bhang (?:the |your |my )?[\w ]{1,20}? on the line\b/i, cue: /./, not: /^$/, ja: [[/を一列に並べ/g, 'を物干しに干し']] },
    // 子供たちと一緒にいました (DP42): 442 up to my eyes with X.
    { en: /\bup to my eyes with\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?([^、。]{1,8}?)と一緒にいました/g, '$1の世話で手が回らないほど忙しかったです'], [/(?:私は)?([^、。]{1,8}?)と一緒にいた/g, '$1の世話で手が回らないほど忙しかった']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 572〜575・DP50)。 =====
    { en: /\b(?:bit |a bit |quite |very |rather )?blowy\b/i, cue: /./, not: /^$/, ja: [[/(少し|ちょっと|かなり|とても)?ブロ(?:ー)?ジー(です|だ)?/g, (m, a, e) => (a || '') + '風が強い' + (e === 'です' ? 'です' : '')], [/(少し|ちょっと)?ブローイー(です)?/g, (m, a, e) => (a || '') + '風が強い' + (e || '')]] },
    { en: /\b(?:leave|leaving|left) the (?:tap|taps|water) running\b/i, cue: /./, not: /^$/, ja: [[/蛇口を(?:動かした|走らせた|流した|開けた|つけた)まま/g, '水を出しっぱなし'], [/蛇口を(?:走らせ|動かし)(ない|ないで)/g, '水を出しっぱなしにし$1']] },
    { en: /\btake the weight off(?: (?:your|my) feet)?\b/i, cue: /./, not: /^$/, ja: [[/体重を(?:減らして|落として|取って)(ください|くだされ|くださいまし)?/g, '座って休んで$1'], [/体重を減らし(ます|ましょう)/g, '座って休み$1']] },
    { en: /^\s*look lively\b/i, cue: /./, not: /^$/, ja: [[/^元気そうに見え(?:ます|る)(?:か)?、/, '急いで、'], [/^活発に見えて(?:ください)?、/, '急いで、']] },
    // ===== 2026-12-09 承認済みの項の拡張(DQ50)。 =====
    // 少しブロイ (DQ01): 572 blowy, another katakana.
    { en: /\bblowy\b/i, cue: /./, not: /^$/, ja: [[/(少し|ちょっと|かなり|とても)?ブロイ(です|だ)?/g, (m, a, e) => (a || '') + '風が強い' + (e === 'です' ? 'です' : '')]] },
    // 夜明けから外出してきましたが、 (DQ06): 558 on the go, “since X”.
    { en: /\bon the go since\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,6}?)から外出して(?:きました|いました)が、/g, '$1から動き回っていましたね。'], [/([^、。]{1,6}?)から外出して(?:きました|いました)/g, '$1から動き回っていました']] },
    // 乳母車のラウンドを届けて (DQ09): the approved drop X round, a kanji noun.
    { en: /\bdropp(?:ing|ed) (?:the |a |some |my |our )?[\w ]{1,20}? round\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,8}?)のラウンドを(?:落とし|届け)て/g, '$1を届けて']] },
    // ハムが切れました (DQ10): 154/490 gone off, more foods.
    { en: /\b(?:has |have |'s )?gone off\b/i, cue: /\b(ham|bacon|sausages?|prawns|salad|eggs?|mince|lettuce|beef|pork|lamb)\b/i, not: /\b(alarm|bomb|light|lights|fire|gun)\b/i, ja: [[/が切れました/g, 'が傷んでしまいました'], [/が切れた/g, 'が傷んでしまった'], [/が切れてしまいました/g, 'が傷んでしまいました']] },
    // リードを切り落としました (DQ18): the approved nicked, a part taken off something.
    { en: /\bnicked (?:the |our |my )?[\w ]{1,15}? (?:off|out of|from) \b/i, cue: /./, not: /\b(?:finger|chin|skin|hand|thumb|shaving|razor)\b/i, ja: [[/^誰かが(.+?)から([^、。]+?)を(?:切り落とし|切り取り|取り外し|外し)(ました|た)/, '誰かに$1から$2を取られ$3']] },
    // 牛乳の最後のパイントまで (DQ20): 559 down to the last X, drafted with no verb.
    { en: /\b(?:we're|we are|i'm|i am) down to (?:the |our |my )?last\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,8}?)の最後の([^、。\d]{1,8}?)まで([。！!]?)$/, '$1は残り1$2だけです$3'], [/^([^、。]{1,8}?)の最後の(\d[^、。]{0,8}?)まで([。！!]?)$/, '$1は残り$2だけです$3']] },
    // 本を借りるために、ミアのところに行ってくれますか (DQ27): the approved pop round to X's, “Can I”.
    { en: /^\s*can i (?:pop|nip) (?:round|over) to\b/i, cue: /./, not: /^$/, ja: [[/に行ってくれますか([？?]?)$/, 'に行ってもいいですか$1'], [/に立ち寄ってくれますか([？?]?)$/, 'に立ち寄ってもいいですか$1']] },
    // うーん、ラジオを… (DQ31): the approved Shh, … drafted as うーん.
    { en: /^\s*(?:shh+|sh|hush|shush)\s*,/i, cue: /./, not: /^$/, ja: [[/^(?:うーん|えー|うん|しっ|シュ)、/, '静かにして、']] },
    // 装飾に目を向けていました (DQ42): 442 up to my eyes with X.
    { en: /\bup to my eyes with\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?([^、。]{1,8}?)に目を向けていました/g, '$1で手が回らないほど忙しかったです'], [/(?:私は)?([^、。]{1,8}?)に目を向けていた/g, '$1で手が回らないほど忙しかった']] },
    // 十分なスイープが必要です (DQ50): the approved needs a good X, sweep.
    { en: /\bneeds? a (?:good |proper )?sweep\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)、?(?:十分な|良い|しっかりした)?スイープが必要です/g, 'はしっかり掃く必要があります'], [/(?:には|は)、?(?:十分な|良い|しっかりした)?スイープが必要だ/g, 'はしっかり掃く必要がある']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 576〜579・DQ50)。 =====
    { en: /\bbring(?:ing)? (?:the |our |my )?(?:shopping|groceries|bags) in\b/i, cue: /./, not: /^$/, ja: [[/(私|僕)が買い物をしている間/g, '$1が買い物を運び込む間'], [/買い物をしている間/g, '買い物を運び込む間'], [/買い物を(?:持って|連れて)(?:きて|入って)いる間/g, '買い物を運び込む間']] },
    { en: /^\s*you clear(?: up| the table)?\s*,\s*I'?ll\s+wash\b/i, cue: /./, not: /^$/, ja: [[/^クリア(?:なら|して|、)?、?(?:私が|私は)?洗(?:います|うよ|う|ってくれ)([。！!]?)$/, 'あなたは食卓を片付けてください、私が洗います$1'], [/^(あなた|君)は(?:クリア|晴れ)(?:して|てい)?(?:ください)?、/, '$1は食卓を片付けてください、']] },
    { en: /\b(?:window|windows|mirror|glasses|windscreen)\b[^.]*\bsteam(?:s|ing|ed)? up\b/i, cue: /./, not: /^$/, ja: [[/が熱くなってい(ます|る)/g, (m, e) => 'が曇ってしまい' + (e === 'ます' ? 'ます' : 'う')], [/が(?:蒸気で|湯気で)?(?:蒸れて|蒸して)(?:しまい)?(ます|る)/g, (m, e) => 'が曇ってしまい' + (e === 'ます' ? 'ます' : 'う')]] },
    { en: /\b(?:the |our |my )?decorating\b/i, cue: /\b(?:up to my eyes|busy|been|doing|finish|help(?:ing)?|room|bedroom|lounge|kitchen|hall)\b/i, not: /\b(?:cake|christmas tree|tree)\b/i, ja: [[/装飾/g, '模様替え'], [/デコレーション/g, '模様替え']] },
    // ===== 2026-12-09 承認済みの項の拡張(DR50)。 =====
    // 今夜はすばらしい (DR01): 572 blowy, “a blowy one”.
    { en: /\bblowy one\b/i, cue: /./, not: /^$/, ja: [[/(今夜|今日|今朝|今晩)はすばらしい(です)?/g, (m, d, e) => d + 'は風が強い' + (e ? 'です' : '')]] },
    // 犬を抱きしめて (DR02): 12 hold the door, hold an animal still.
    { en: /\bhold (?:the |my |our )?(?:dog|cat|puppy|kitten|rabbit)\b/i, cue: /\bwhile\b/i, not: /^$/, ja: [[/を抱きしめて/g, 'を押さえて']] },
    // 鏡が動き続けています (DR03): 578 steaming up.
    { en: /\b(?:window|windows|mirror|glasses|windscreen)\b[^.]*\bsteam(?:s|ing|ed)? up\b/i, cue: /./, not: /^$/, ja: [[/が動き続けてい(ます|る)/g, (m, e) => 'が曇ってしまい' + (e === 'ます' ? 'ます' : 'う')]] },
    // ジャケットポテトにしましょうか (DR05): 553 Shall I do you a X.
    { en: /^\s*shall i do you (?:a|some)\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,16}?)にしましょうか([？?]?)$/, '$1を作りましょうか$2']] },
    // 一週間ずっと外出してきましたが、今夜は立ち上がって (DR06): 558 on the go, put your feet up.
    { en: /\bon the go all (?:week|morning|afternoon|evening)\b/i, cue: /./, not: /^$/, ja: [[/(一週間|午前中|午後|夕方)ずっと外出して(?:きました|いました)が、/g, '$1ずっと動き回っていましたね。']] },
    { en: /\bput (?:your|my|his|her|our|their) feet up\b/i, cue: /./, not: /^$/, ja: [[/立ち上がって/g, 'ゆっくり休んで']] },
    // 今朝は死んでいます (DR08): the approved perishing.
    { en: /\bperishing\b/i, cue: /./, not: /^$/, ja: [[/(今朝|今日|今夜|今晩|外)は死んでい(ます|る)/g, (m, d, e) => d + 'はひどく寒い' + (e === 'ます' ? 'です' : '')]] },
    // ジャンパー ラウンドを落として (DR09): drop X round, a space before ラウンド.
    { en: /\bdrop(?:ping|ped|s)? (?:the |my |your |some |a |his |her )?[\w ]{1,20}? round\b/i, cue: /./, not: /^$/, ja: [[/([ァ-ヴー]{2,}) ラウンドを(?:落とし|届け)て/g, '$1を届けて']] },
    // ニワトリが消えて、ゴミ箱に投げ込まれます (DR10): gone off and chuck it.
    { en: /\b(?:chicken|turkey)\b[^.]*\bgone off\b/i, cue: /./, not: /^$/, ja: [[/(?:ニワトリ|鶏|チキン)が(?:消えて|切れて|なくなって)、/g, '鶏肉が傷んでいるので、']] },
    { en: /\bchuck (?:it|them) in the bin\b/i, cue: /./, not: /^$/, ja: [[/、ゴミ箱に投げ込まれ(?:ます|る)/g, '、ゴミ箱に捨ててください']] },
    // 裏口は風になびいています (DR14): 514 keeps banging in the wind.
    { en: /\b(?:gate|door|shutter|window)s? (?:keeps|kept|is|was|has been) banging\b/i, cue: /./, not: /^$/, ja: [[/(裏口|玄関|戸|扉)は風に(?:なびいて|揺れて|ぶつかって)い(ます|る)/g, '$1が風でバタンバタンいってい$2']] },
    // 最後のパンに尽きます (DR20): 559 down to the last bit of X.
    { en: /\bdown to (?:the |our |my )?last (?:bit|few|drop|slice)\b/i, cue: /./, not: /^$/, ja: [[/^最後の([^、。]{1,8}?)に尽き(?:ます|る)([。！!]?)$/, '$1は残り少しだけです$2']] },
    // ルビーに寄って (DR27): the approved pop round to X's.
    { en: /\b(?:pop|nip)(?:ping|ped|s)? (?:round|over) to [A-Z][a-z]*'s\b/, cue: /./, not: /^$/, ja: [[/([ァ-ヴー]{2,})に(寄って|立ち寄って|行って)/g, '$1のところに$2']] },
    // あなたのリフトはここにあります (DR29): the approved lift (a ride).
    { en: /\byour lift(?:'s| is) here\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?リフトは(?:ここに|ここ)(?:あります|ある|です|来ました)/g, '迎えの車が来ました']] },
    // おじいちゃんによろしくですね (DR32): give my love / say hello to X for me.
    { en: /\b(?:say hello|give my (?:love|best|regards))\b/i, cue: /./, not: /^$/, ja: [[/によろしくね/g, 'によろしく伝えてね']] },
    // 仕事で目を合わせました (DR42): 442 up to my eyes with X.
    { en: /\bup to my eyes with\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,8}?)で目を合わせました/g, '$1で手が回らないほど忙しかったです']] },
    // あなたの乾杯は冷めてしまった (DR46): 128 / 217 toast is bread.
    { en: /\b(?:your|my|the|his|her) toast\b/i, cue: /\b(?:cold|burnt|burning|butter|jam|ready|eat)\b/i, not: /^$/, ja: [[/乾杯/g, 'トースト']] },
    // 猫に餌をやるのはよくできています (DR47): the approved Well done for.
    { en: /^\s*well done (?:for|on)\b/i, cue: /./, not: /^$/, ja: [[/^(.{1,16}?)(やる|する|あげる)のは(?:よくできています|よくできました)([。！!]?)$/, (m, x, v, e) => x + ({ 'やる': 'やって', 'する': 'して', 'あげる': 'あげて' })[v] + '、よくやったね' + e]] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 580〜582・DR50)。 =====
    { en: /\b(?:the|our|local) tip\b/i, cue: /\b(?:open|closed|take|run|drop|go(?:ing)? to|down to|trip to)\b/i, not: /\btip of\b/i, ja: [[/チップ/g, 'ごみ処理場']] },
    { en: /\bdescal(?:e|ed|ing)\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)、?(?:十分な|良い|しっかりした)?(?:縮小|スケール除去|スケール)が必要です/g, 'の水垢をしっかり落とす必要があります'], [/(?:には|は)、?(?:十分な|良い|しっかりした)?(?:縮小|スケール除去|スケール)が必要だ/g, 'の水垢をしっかり落とす必要がある']] },
    { en: /^\s*you wipe\s*,\s*I'?ll\s+stack\b/i, cue: /./, not: /^$/, ja: [[/^(?:ワイプ|拭いて|拭きます)(?:して)?、(?:私が|私は)?積み上げ(?:ます|る|るよ)([。！!]?)$/, 'あなたはお皿を拭いてください、私が重ねます$1']] },
    // ===== 2026-12-09 承認済みの項の拡張(DS50)。 =====
    // 少しブロー (DS01): 572 blowy.
    { en: /\bblowy\b/i, cue: /./, not: /^$/, ja: [[/(少し|ちょっと|かなり|とても)?ブロー(?!ド|チ|ク)(です|だ)?/g, (m, a, e) => (a || '') + '風が強い' + (e === 'です' ? 'です' : '')]] },
    // イングリッシュ・ブレックファストをしましょうか (DS05): 553 Shall I do you a X.
    { en: /^\s*shall i do you (?:a|some)\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,24}?)をしましょうか([？?]?)$/, '$1を作りましょうか$2']] },
    // 彼らを追い出します (DS10): chuck them out.
    { en: /\bchuck (?:them|it) out\b/i, cue: /./, not: /^$/, ja: [[/、(?:彼らを|それらを|それを)?追い出し(?:ます|て(?:ください)?)/g, '、捨ててください']] },
    // 銀行休業日のヒント (DS13): 580 the tip.
    { en: /\b(?:the|our|local) tip (?:open|closed)\b/i, cue: /./, not: /^$/, ja: [[/^(.{1,10}?)のヒントはありますか([？?]?)$/, 'ごみ処理場は$1も開いていますか$2'], [/銀行休業日/g, '祝日']] },
    // 最後の数点のティーバッグまで減っています (DS20): 559 down to the last few X.
    { en: /\bdown to (?:the |our |my )?last few\b/i, cue: /./, not: /^$/, ja: [[/^(?:最後の)?数点の([^、。]{1,8}?)まで減ってい(?:ます|る)([。！!]?)$/, '$1は残り数個だけです$2'], [/^残り数点の([^、。]{1,8}?)だけです([。！!]?)$/, '$1は残り数個だけです$2']] },
    // バスの窓がすべて蒸し上がりました (DS23): 578 steamed up.
    { en: /\b(?:window|windows|mirror|glasses|windscreen)\b[^.]*\bsteamed up\b/i, cue: /./, not: /^$/, ja: [[/が(?:すべて|全部)?蒸し上がり(ました|た)/g, (m, e) => 'が' + (/すべて|全部/.test(m) ? 'すっかり' : '') + '曇ってい' + e]] },
    // 生き生きと見えます (DS29): 575 Look lively.
    { en: /^\s*look lively\b/i, cue: /./, not: /^$/, ja: [[/^生き生きと見え(?:ます|て(?:ください)?)。/, '急いで。'], [/タクシーは外にあります/g, 'タクシーが外に来ています']] },
    // お茶のオーブンでフィッシュパイを食べました (DS30): for tea (in the oven).
    { en: /\bin the oven for (?:tonight's |our |your |the kids' )?(?:tea|dinner|supper)\b/i, cue: /./, not: /^$/, ja: [[/お茶のオーブンで(.{1,12}?)を(?:食べ|飲み|作り)(ました|た)/g, '夕飯用に$1をオーブンで焼いています']] },
    // あなたのおばあちゃんに挨拶してください (DS32): say hello to X for me.
    { en: /\bsay hello to\b[^.]*\bfor me\b/i, cue: /./, not: /^$/, ja: [[/に(?:挨拶|あいさつ)して(くれ|ね)?/g, 'によろしく伝えて']] },
    // お茶とビスケットを手に入れましょうか (DS39): the approved grab a brew.
    { en: /\bgrab a brew\b/i, cue: /./, not: /^$/, ja: [[/を手に入れましょう(か?)/g, 'にしましょう$1'], [/を手に入れよう(か?)/g, 'にしよう$1']] },
    // その動きに目を向けていました (DS42): 110 the move = 引っ越し / 442.
    { en: /\bwith the move\b/i, cue: /./, not: /^$/, ja: [[/(?:その|この)?動き(に|で)/g, '引っ越し$1']] },
    { en: /\bup to my eyes with\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?([^、。]{1,8}?)に目を向けていました/g, '$1で手が回らないほど忙しかったです']] },
    // 洗車はよくできました (DS47): the approved Well done for, a noun.
    { en: /^\s*well done (?:for|on)\b/i, cue: /./, not: /^$/, ja: [[/^([^、。を]{1,8}?)は(?:よくできました|よくできています)([。！!]?)$/, '$1をして、よくやったね$2']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 583〜586・DS50)。 =====
    { en: /\bclip(?:ping)? (?:the |her |his |its |their |my |your )?(?:claws|nails)\b/i, cue: /\b(?:cat|dog|puppy|kitten|rabbit|her|his)\b/i, not: /^$/, ja: [[/爪を(?:割って|割る|クリップして|留めて)/g, '爪を切って'], [/爪を割り/g, '爪を切り']] },
    { en: /\bset (?:the |our |off the )?(?:smoke )?alarm off\b|\bset off the (?:smoke )?alarm\b/i, cue: /./, not: /^$/, ja: [[/(?:アラーム|警報)が(?:オフになり|消え)(ます|る)/g, (m, e) => '火災報知器が鳴り' + (e === 'ます' ? 'ます' : 'る')], [/(?:アラーム|警報)をオフにし(ます|ます)/g, '火災報知器が鳴ります']] },
    { en: /\bjam pan\b|\bit'?ll spit\b|\b(?:pan|oil|fat|jam) (?:will |'ll )?spit\b/i, cue: /\b(?:pan|oil|fat|jam|frying|hob|cook)\b/i, not: /\bspitting (?:rain|outside|out)\b/i, ja: [[/ジャムパン/g, 'ジャムの鍋'], [/唾を吐き(?:ます|そうです)/g, '跳ねますよ'], [/唾を吐く/g, '跳ねる']] },
    { en: /\bneeds? a (?:good |proper )?defrost\b|\bdefrost the (?:fridge|freezer)\b/i, cue: /\b(?:fridge|freezer)\b/i, not: /^$/, ja: [[/(?:には|は)、?(?:十分な|良い|しっかりした)?解凍が必要です/g, 'はしっかり霜取りをする必要があります'], [/(?:には|は)、?(?:十分な|良い|しっかりした)?解凍が必要だ/g, 'はしっかり霜取りをする必要がある'], [/を解凍して/g, 'の霜取りをして']] },
    // ===== 2026-12-09 承認済みの項の拡張(DT50)。 =====
    // 窓がいつも沸騰します / メガネが蒸しました (DT03・DT23): 578 steam up.
    { en: /\b(?:window|windows|mirror|glasses|windscreen)\b[^.]*\bsteam(?:s|ed)? up\b/i, cue: /./, not: /^$/, ja: [[/が(いつも)?沸騰し(ます|ました)/g, (m, i, e) => 'が' + (i || '') + '曇り' + e], [/が(?:蒸しました|蒸れてしまいました)/g, 'が曇ってしまいました']] },
    // 一晩中外出してきましたが、一杯飲んでいます (DT06): 558 on the go all evening + cuppa.
    { en: /\bon the go all evening\b/i, cue: /./, not: /^$/, ja: [[/一晩中外出して(?:きました|いました)が、/g, '夜までずっと動き回っていましたね。']] },
    { en: /,\s*have a cuppa\b/i, cue: /./, not: /^$/, ja: [[/一杯飲んでい(ます|る)([。！!]?)$/, 'お茶でも飲んでください$2']] },
    // 浜辺は苦い (DT08): 463 bitter.
    { en: /\b(?:it'?s|it is) bitter (?:on|at|in|by) the\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,6}?)は苦い(です)?/g, (m, x, e) => x + 'はひどく寒い' + (e ? 'です' : '')]] },
    // 乾いて、皿を片付けます / 乾かしてください、私が皿を片付けます (DT12): 568 You dry.
    { en: /^\s*you dry\s*,\s*I'?ll\b/i, cue: /./, not: /^$/, ja: [[/^乾(?:いて|かして(?:ください)?)、(?:私が)?/, 'あなたはお皿を拭いてください、私が']] },
    // ドアが鳴り続けます (DT14): 514 keeps banging.
    { en: /\b(?:gate|door|shutter|window)s? (?:keeps|kept) banging\b/i, cue: /./, not: /^$/, ja: [[/(ドア|門|窓|扉)が鳴り続け(ます|る)/g, (m, x, e) => x + 'がバタンバタンいってい' + (e === 'ます' ? 'ます' : 'る')]] },
    // 牛乳を割ってしまいました (DT18): the approved nicked.
    { en: /\bnicked (?:the |our |my )?[\w ]{1,15}? (?:off|from) \b/i, cue: /./, not: /\b(?:finger|chin|skin|hand|thumb|shaving|razor)\b/i, ja: [[/^誰かが(再び|また)?(.+?)から([^、。]+?)を(?:割って|切って)しまい(ました|た)/, (m, r, x, y, e) => 'また誰かに' + x + 'から' + y + 'を取られ' + e]] },
    // ファームショップから卵を手に入れて (DT19): the approved grab X from the shop.
    { en: /\bgrab (?:some |a |an )?[\w ]{1,15}? from the\b/i, cue: /\b(?:shop|shops|supermarket|grocer'?s|greengrocer'?s|baker'?s|butcher'?s|market)\b/i, not: /^$/, ja: [[/から([^、。]{1,10}?)を手に入れて/g, 'で$1を買ってきて']] },
    // ケーキの最後のスライスまでです (DT20): 559 down to the last slice.
    { en: /\bdown to (?:the |our |my )?last slice\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,8}?)の最後のスライスまで(?:です)?([。！!]?)$/, '$1は残り1切れだけです$2']] },
    // ゼリーを冷蔵庫で一晩冷蔵庫に入れたまま (DT21): 545 leave the jelly to set.
    { en: /\bleave the jelly to set\b/i, cue: /./, not: /^$/, ja: [[/ゼリーを冷蔵庫で一晩冷蔵庫に入れたままにして/g, 'ゼリーが固まるまで冷蔵庫で一晩冷やして'], [/ゼリーを冷蔵庫で(一晩)?(?:冷蔵庫に)?入れたままにして/g, 'ゼリーが固まるまで冷蔵庫で$1冷やして'], [/ゼリーを冷蔵庫で(一晩)?(?:冷蔵庫に)?入れたままにし(ます|て)/g, 'ゼリーが固まるまで冷蔵庫で$1冷やし$2']] },
    // クッションを持ち込む (DT24): 501 bring X in.
    { en: /\bbring (?:the |your |our )?(?:cushions|washing|bins|chairs|toys|bikes?) in\b/i, cue: /./, not: /^$/, ja: [[/を持ち込む/g, 'を取り込む'], [/を持ち込んで/g, 'を取り込んで']] },
    // 元気そうに見えます。 (DT29): 575 Look lively.
    { en: /^\s*look lively\b/i, cue: /./, not: /^$/, ja: [[/^元気そうに見え(?:ます|て(?:ください)?)。/, '急いで。']] },
    // オイルが吐き出します (DT44): 585 the oil will spit.
    { en: /\b(?:oil|fat|pan) (?:will |'ll )?spit\b/i, cue: /./, not: /^$/, ja: [[/(?:オイル|油)が(?:吐き出し|唾を吐き)(ます|そうです)/g, '油が跳ねますよ'], [/チップに注目して/g, 'フライドポテトを見ていて']] },
    // リサイクルの仕分けはよくできています (DT47): the approved Well done for.
    { en: /^\s*well done (?:for|on)\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,12}?)の([^、。を]{1,6}?)は(?:よくできています|よくできました)([。！!]?)$/, '$1を$2して、よくやったね$3']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 587〜588・DT50)。 =====
    { en: /,\s*I was out\b|\bI was out when\b|\bsorry I was out\b/i, cue: /./, not: /\bout of\b/i, ja: [[/(?:私は)?出て行(?:きました|った)/g, '留守にしていました'], [/(?:私は)?外出して(?:いました|いた)/g, '留守にしていました']] },
    { en: /\bwalk(?:ing|ed)? (?:me|us|her|him) home\b/i, cue: /./, not: /^$/, ja: [[/(?:私|私たち|彼女|彼)を家に連れて(?:行って|帰って)くれて/g, '家まで送ってくれて'], [/(?:私|私たち|彼女|彼)を家まで歩いてくれて/g, '家まで送ってくれて']] },
    // ===== 2026-12-09 承認済みの項の拡張(DU50)。 =====
    // 今夜最前線にいる (DU01): 572 blowy, “blowy on the front” (the seafront).
    { en: /\bblowy on the (?:sea)?front\b/i, cue: /./, not: /^$/, ja: [[/(今夜|今日|今朝)(?:は)?最前線にい(ます|る)/g, (m, d, e) => d + 'は海沿いが少し風が強い' + (e === 'ます' ? 'です' : '')]] },
    // 毎朝蒸し暑い / メガネが蒸し上がります (DU03・DU23): 578 steam up.
    { en: /\b(?:window|windows|mirror|glasses|windscreen)\b[^.]*\bsteam(?:s)? up\b/i, cue: /./, not: /^$/, ja: [[/は(毎朝|いつも)?蒸し暑い(です)?/g, (m, t) => 'は' + (t || '') + '曇ります'], [/が蒸し上がり(ます|ました)/g, 'が曇り$1']] },
    // 午後中ずっと外出してきましたが、 (DU06): 558 on the go all afternoon.
    { en: /\bon the go all (?:afternoon|morning|day)\b/i, cue: /./, not: /^$/, ja: [[/(午後|午前)中ずっと外出して(?:きました|いました)が、/g, '$1ずっと動き回っていましたね。']] },
    // 牛乳がなくなって、シンクにチャックします (DU10): gone off and chuck it.
    { en: /\b(?:milk|cream|yoghurt|yogurt)\b[^.]*\bgone off\b/i, cue: /./, not: /^$/, ja: [[/(牛乳|クリーム|ヨーグルト)が(?:なくなって|消えて|切れて)、/g, '$1が傷んでいるので、']] },
    { en: /\bchuck (?:it|them) down the sink\b/i, cue: /./, not: /^$/, ja: [[/シンクに(?:チャック|投げ)し(?:ます|て(?:ください)?)/g, 'シンクに流してください']] },
    // 先端に持っていきましょうか (DU13): 580 the tip.
    { en: /\bto the tip\b/i, cue: /./, not: /\btip of\b/i, ja: [[/先端に(持って|運んで|行)/g, 'ごみ処理場に$1']] },
    // ドアは夜になると叩き続けます (DU14): 514 keeps banging.
    { en: /\b(?:gate|door|shutter|window)s? (?:keeps|kept) banging\b/i, cue: /./, not: /^$/, ja: [[/(ドア|門|窓|扉)は(.{0,8}?)叩き続け(ます|る)/g, (m, x, w, e) => x + 'が' + w + 'バタンバタンいってい' + (e === 'ます' ? 'ます' : 'る')]] },
    // デッキチェアを持参する (DU24): 501 bring X in.
    { en: /\bbring (?:the |your |our )?[\w ]{1,15}? in (?:before|if|when|off)\b/i, cue: /./, not: /^$/, ja: [[/を持参する/g, 'を取り込む'], [/を持参して/g, 'を取り込んで']] },
    // 生き生きと見て、 (DU29): 575 Look lively.
    { en: /^\s*look lively\b/i, cue: /./, not: /^$/, ja: [[/^生き生きと見て(?:ください)?、/, '急いで、']] },
    // 子供たちのパーティーに目を向けてきました (DU42): 442 up to my eyes with X.
    { en: /\bup to my eyes with\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?([^、。]{1,14}?)に目を向けて(?:きました|いました)/g, '$1で手が回らないほど忙しかったです']] },
    // ベリーをポーチに置き去り (DU48): wellies (approved pop your wellies on).
    { en: /\bwellies\b/i, cue: /./, not: /^$/, ja: [[/ベリー/g, '長靴']] },
    // ローズおばさん、あなたにぴったりのドレスです (DU28・DQ28): “That X really suits you, Auntie Y.”, the vocative moved to the front.
    { en: /^\s*that [\w ]{1,15}? (?:really )?suits you\s*,\s*(?:auntie|aunt|uncle|nan|gran|grandma|grandad|mum|dad)\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,10}?(?:おばさん|おじさん|おばあちゃん|おじいちゃん|お母さん|お父さん))、あなたにぴったりの([^、。]{1,10}?)です([。！!]?)$/, 'その$2は本当にあなたに似合います、$1$3']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 589〜596・DU50)。 =====
    { en: /\b(?:egg|eggs) (?:with|and) soldiers\b|\bsoldiers\b[^.]*\begg/i, cue: /\begg/i, not: /^$/, ja: [[/兵士と一緒に(?:ゆで卵|卵)/g, 'ゆで卵と細切りトースト'], [/(ゆで卵|卵)と兵士/g, 'ゆで卵と細切りトースト']] },
    { en: /\btrifle\b/i, cue: /\b(?:been at|eat|ate|made|make|bowl|fridge|pudding|dessert|custard|cream|the trifle|some trifle)\b/i, not: /\ba trifle (?:late|cold|tired|odd|worried|annoyed|early)\b/i, ja: [[/ささいなこと(?:を(?:した|食べた))?/g, 'トライフルを食べた'], [/ささいなもの/g, 'トライフル']] },
    { en: /\b(?:I'?d|I had|I'?ve|I have) locked myself out\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?自分で(?:ロック|鍵をかけ)して(?:い(?:ました|た))/g, '鍵を持たずに締め出されていました'], [/(?:私は)?自分(?:自身)?を締め出して(?:い(?:ました|た))/g, '鍵を持たずに締め出されていました'], [/キーを(?:丸めて|回して)くれて/g, '鍵を届けてくれて']] },
    { en: /\bkeeps? [\w ]{1,15}? in a pen\b/i, cue: /./, not: /^$/, ja: [[/([^、。はが]{1,8}?)をペンで(?:保管|飼育|飼っ)して(い(?:ます|る))/g, '囲いの中で$1を飼って$2'], [/([^、。はが]{1,8}?)をペンに入れて(い(?:ます|る))/g, '囲いの中で$1を飼って$2']] },
    { en: /\bbutt(?:y|ies)\b/i, cue: /./, not: /^$/, ja: [[/(ベーコン|ソーセージ|チップ|卵|エッグ)の?(?:お尻|バット|尻)/g, '$1サンド'], [/^(.{1,12}?)のそばには素敵な(.{1,12}?サンド)があります([。！!]?)$/, '$1のそばのカフェは$2がおいしいです$3']] },
    { en: /\btop and tail\b/i, cue: /\b(?:beans|gooseberries|carrots|courgettes|radishes)\b/i, not: /^$/, ja: [[/([^、。]{1,6}?)を上にして尾を引いて/g, '$1の両端を切り落として'], [/([^、。]{1,6}?)の上と尾を(?:取って|切って)/g, '$1の両端を切り落として']] },
    { en: /\b(?:they'?ll|it'?ll|will) split\b/i, cue: /\b(?:sausage|sausages|banger|bangers|tomatoes)\b/i, not: /^$/, ja: [[/分裂し(ます|そうです)/g, '皮が破れます'], [/分裂する/g, '皮が破れる'], [/に注目して/g, 'を見ていて']] },
    { en: /\b(?:needs? a (?:good )?jet ?wash|jet ?wash(?:ing)? the)\b/i, cue: /./, not: /^$/, ja: [[/(?:には|は)、?(?:良い|十分な|しっかりした)?ジェット ?ウォッシュが必要です/g, 'は高圧洗浄機でしっかり洗う必要があります'], [/(?:には|は)、?(?:良い|十分な|しっかりした)?ジェット ?ウォッシュが必要だ/g, 'は高圧洗浄機でしっかり洗う必要がある']] },
    // ===== 2026-12-09 承認済みの項の拡張(DV50)。 =====
    // 丘の上で少し大騒ぎ (DV01): 572 blowy.
    { en: /\bblowy\b/i, cue: /./, not: /^$/, ja: [[/(少し|ちょっと)大騒ぎ(です|だ)?/g, (m, a, e) => a + '風が強い' + (e === 'です' ? 'です' : '')]] },
    // はしごをしっかりと握って (DV02): 12 hold the ladder.
    { en: /\bhold the ladder\b/i, cue: /./, not: /^$/, ja: [[/はしごを(しっかりと?)?握って/g, 'はしごを$1押さえて']] },
    // やかんを置いて座っています (DV06): put the kettle on and sit down.
    { en: /\bput the kettle on and sit down\b/i, cue: /./, not: /^$/, ja: [[/。?、?やかんを(?:置いて|つけて)座ってい(?:ます|る)/g, '。お湯を沸かして座ってください'], [/一日中外出しており/g, '一日中動き回っていましたね']] },
    // カスタードクリームに参加した (DV07): the approved been at.
    { en: /\bwho'?s been at\b/i, cue: /./, not: /^$/, ja: [[/に参加したのは誰/g, 'を食べたのは誰']] },
    // 食器棚のドアは、たたき続けます (DV14): 514 keeps banging.
    { en: /\b(?:door|gate|window|lid)s? (?:keeps|kept) banging\b/i, cue: /./, not: /^$/, ja: [[/(ドア|門|窓|扉)は、?(?:たたき|叩き)続け(ます|る)/g, (m, x, e) => x + 'が何度もバタンと閉まり' + (e === 'ます' ? 'ます' : 'る')]] },
    // 市場からりんごを手に取って (DV19): the approved grab X from.
    { en: /\bgrab (?:some |a |an )?[\w ]{1,15}? from the\b/i, cue: /\b(?:shop|shops|market|supermarket|grocer'?s|baker'?s|butcher'?s)\b/i, not: /^$/, ja: [[/から([^、。]{1,10}?)を手に取って/g, 'で$1を買ってきて']] },
    // 最後の牛乳までです (DV20): 559 down to the last bit of X.
    { en: /\bdown to (?:the |our |my )?last bit of\b/i, cue: /./, not: /^$/, ja: [[/^最後の([^、。]{1,8}?)まで(?:です)?([。！!]?)$/, '$1は残り少しだけです$2']] },
    // 窓が蒸し暑かった (DV23): 578 steamed up.
    { en: /\b(?:window|windows|mirror|glasses|windscreen)\b[^.]*\bsteamed up\b/i, cue: /./, not: /^$/, ja: [[/が蒸し暑かった(です)?/g, 'が曇りました']] },
    // ハトをロフトに入れています (DV26・DP26・DQ26・DR26): 592 keeps X in a Y.
    { en: /\bkeeps? [\w ]{1,15}? (?:in a|in his|in her|in their|at the bottom of) (?:loft|shed|pond|hutch|garden|coop|run)\b/i, cue: /./, not: /^$/, ja: [[/([^、。はが]{1,8}?)を(ロフト|小屋|池|ハッチ|庭)に入れてい(ます|る)/g, '$2で$1を飼ってい$3']] },
    // 賑やかに見えますが、 (DV29): 575 Look lively.
    { en: /^\s*look lively\b/i, cue: /./, not: /^$/, ja: [[/^(?:賑やか|にぎやか|活発|元気)(?:そう)?に見えますが、/, '急いで、']] },
    // お母さんによろしくお願いします (DV32): say hello to X for me.
    { en: /\bsay hello to\b[^.]*\bfor me\b/i, cue: /./, not: /^$/, ja: [[/によろしくお願いします/g, 'によろしく伝えてください']] },
    // 私にリフトをしてくれて (DV37): the approved lift.
    { en: /\b(?:giving|gave|give) (?:me|us) a lift\b/i, cue: /./, not: /^$/, ja: [[/(?:私|私たち)に(?:リフト|エレベーター)をしてくれて/g, '車で送ってくれて']] },
    // バンガー…彼らは皮が破れます (DV44): 595 will split, bangers.
    { en: /\bbangers\b/i, cue: /./, not: /^$/, ja: [[/バンガー/g, 'ソーセージ'], [/(?:彼ら|それら)は皮が破れ/g, '皮が破れ']] },
    // ===== 2026-12-09 承認済みの項の拡張(DW50)。 =====
    // ミラーが蒸し暑い / 窓が熱くなった (DW03・DW23): 578 steam up.
    { en: /\b(?:window|windows|mirror|glasses|windscreen)\b[^.]*\bsteam(?:s|ed)? up\b/i, cue: /./, not: /^$/, ja: [[/ミラーが蒸し暑い(です)?/g, '鏡が曇ります'], [/が蒸し暑い(です)?/g, 'が曇ります'], [/が熱くなり(ました)/g, 'が曇り$1'], [/が熱くなった/g, 'が曇った']] },
    // 朝食から外出中です (DW06): 558 on the go since X.
    { en: /\bon the go since\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,6}?)から外出中(?:です|だ)/g, '$1からずっと動き回っていましたね']] },
    // 川のそばで苦い (DW08): 463 bitter.
    { en: /\b(?:it'?s|it is) bitter (?:by|on|at|in) the\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,8}?)で苦い(です)?/g, (m, x, e) => x + 'はひどく寒い' + (e ? 'です' : '')]] },
    // ドラフトの中で叩き続けています (DW14): 349 draught + 514 keeps banging.
    { en: /\bdraught\b/i, cue: /./, not: /\b(?:beer|on draught)\b/i, ja: [[/(ドア|窓|扉)は、?ドラフトの中で(?:叩き|たたき)続けてい(ます|る)/g, (m, x, e) => x + 'がすきま風で何度もバタンといってい' + (e === 'ます' ? 'ます' : 'る')], [/ドラフト/g, 'すきま風']] },
    // 洗濯物をオフラインにする (DW24): 501 bring the washing in (off the line).
    { en: /\bbring (?:the )?washing in off the line\b/i, cue: /./, not: /^$/, ja: [[/洗濯物をオフラインに(する|して)/g, (m, e) => '洗濯物を物干しから取り込' + (e === 'する' ? 'む' : 'んで')]] },
    // 生き生きとして、 (DW29): 575 Look lively.
    { en: /^\s*look lively\b/i, cue: /./, not: /^$/, ja: [[/^生き生きとして(?:ください)?、/, '急いで、']] },
    // 今夜お茶をするためにオーブンでXを食べました (DW30): for tea tonight.
    { en: /\bin the oven for (?:tea|dinner|supper)(?: tonight)?\b/i, cue: /./, not: /^$/, ja: [[/(今夜)?お茶をするためにオーブンで(.{1,12}?)を(?:食べ|作り|焼き)(ました|た)/g, (m, t, x) => (t ? '今夜の' : '') + '夕飯用に' + x + 'をオーブンで焼いています']] },
    // ついに倒れた (DW31): the approved dropped off, drafted as 倒れた.
    { en: /\b(?:baby|toddler|little one)\b[^.]*\bdropped off at last\b/i, cue: /./, not: /^$/, ja: [[/がついに(?:倒れ|落ち|降り)(ました|た)/g, 'がやっと寝$1']] },
    // 冷たくなりました、愛しています (DW46): gone cold + the vocative love.
    { en: /\bgone cold,\s*(?:love|pet|dear|darling)\b/i, cue: /./, not: /^$/, ja: [[/、愛しています([。！!]?)$/, '$1'], [/は冷たくなり(ました|た)/g, 'は冷めてしまい$1']] },
    // 着陸中に靴下を置き忘れました (DW48): 381 landing.
    { en: /\ball over the landing\b/i, cue: /./, not: /^$/, ja: [[/着陸中に([^、。]{1,8}?)を(?:置き忘れ|残し|散らし)(ました|た)/g, '踊り場のあちこちに$1を置きっぱなしにし$2']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 597〜598・DW50)。 =====
    { en: /\b(?:you'?ve |you )?saved me a trip\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたは)?私を救ってくれ(ました|た)/g, '出かける手間が省けました'], [/(?:あなたは)?私の旅行を救って(?:くれ)?(ました|た)/g, '出かける手間が省けました']] },
    { en: /\b(?:making|makes|made) a thumping (?:noise|sound)\b/i, cue: /./, not: /^$/, ja: [[/がドキドキし(ます|ています|ている|る)/g, (m, e) => 'がドンドンと音を立てて' + (/ます/.test(e) ? 'います' : 'いる')], [/がドキドキ(?:という|する)音を立てて/g, 'がドンドンと音を立てて']] },
    // ===== 2026-12-09 承認済みの項の拡張(DX50)。 =====
    // シャワースクリーンは蒸し暑い (DX03): 578 steam up.
    { en: /\b(?:screen|screens|tiles|door)\b[^.]*\bsteam(?:s|ed)? up\b/i, cue: /./, not: /^$/, ja: [[/は(?:いつも)?蒸し暑い(です)?/g, (m) => (m.includes('いつも') ? 'はいつも' : 'は') + '曇ります']] },
    // お皿を捨ててくれて (DX09): the approved drop X round.
    { en: /\bdropp(?:ing|ed) (?:the |some |my |our |your )?[\w ]{1,15}? round\b/i, cue: /./, not: /^$/, ja: [[/を捨ててくれて/g, 'を届けてくれて']] },
    // ニワトリが傷んでいます、チャックアウトです (DX10): gone off + chuck it out.
    { en: /\bchicken has gone off\b/i, cue: /./, not: /^$/, ja: [[/ニワトリ/g, '鶏肉'], [/、チャックアウト(?:です)?([。！!]?)$/, '。捨ててください$1']] },
    { en: /\bchuck (?:it|them) out\b/i, cue: /./, not: /^$/, ja: [[/、?チャックアウト(?:です)?([。！!]?)$/, '。捨ててください$1']] },
    // スープの最後の缶に入っています (DX20): 559 down to the last X.
    { en: /\bdown to (?:the |our |my )?last (?:tin|packet|bag|bottle|jar|box) of\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,8}?)の最後の(缶|袋|瓶|箱|パック)に入ってい(?:ます|る)([。！!]?)$/, '$1は最後の1$2だけです$3']] },
    // 温室でトマトを飼っています (DX26): 592 keeps X in a Y, for plants.
    { en: /\bkeeps? (?:tomatoes|plants|herbs|chillies|peppers|cucumbers|orchids|cacti) in (?:a|the|his|her) (?:greenhouse|conservatory|shed|pot)\b/i, cue: /./, not: /^$/, ja: [[/を飼ってい(ます|る)/g, 'を育ててい$1']] },
    // 生き生きと見えます、 (DX29): 575 Look lively.
    { en: /^\s*look lively\b/i, cue: /./, not: /^$/, ja: [[/^生き生きと見え(?:ます|る)、/, '急いで、']] },
    // お茶のオーブンでXがあります (DX30): in the oven for tea.
    { en: /\bin the oven for (?:tea|dinner|supper)\b/i, cue: /./, not: /^$/, ja: [[/お茶のオーブンで([^、。]{1,10}?)があり(ます|る)/g, (m, x, e) => '夕飯用に' + x + 'をオーブンで' + (/シチュー|煮/.test(x) ? '煮込んで' : '焼いて') + (e === 'ます' ? 'います' : 'いる')]] },
    // 双子はちょうど落ちました (DX31): the approved dropped off (asleep).
    { en: /\b(?:twins|kids|children|baby|toddler|little ones?)\b[^.]*\b(?:has|have|'s|'ve) (?:just )?dropped off\b(?! (?:the|a|some|my|your|to)\b)/i, cue: /./, not: /^$/, ja: [[/は(ちょうど)?(?:落ち|降り|倒れ)(ました|た)/g, (m, j, e) => 'は' + (j || '') + '寝たところ' + (e === 'ました' ? 'です' : 'だ')]] },
    // 食器を洗うのはよくできています (DX47): 418 Well done for X-ing.
    { en: /^\s*well done for \w+ing\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,12}?)のはよくでき(?:ています|ている|ました)([。！!]?)$/, (m, x, e) => { const te = x.endsWith('する') ? x.slice(0, -2) + 'して' : /[えけげせぜてでねべめれ]る$/.test(x) ? x.slice(0, -1) + 'て' : /[うつる]$/.test(x) ? x.slice(0, -1) + 'って' : /く$/.test(x) ? x.slice(0, -1) + 'いて' : /ぐ$/.test(x) ? x.slice(0, -1) + 'いで' : /[むぶぬ]$/.test(x) ? x.slice(0, -1) + 'んで' : /す$/.test(x) ? x.slice(0, -1) + 'して' : x + 'て'; return te + '、よくやりましたね' + e; }]] },
    // 着陸のいたるところに (DX48): 381 landing.
    { en: /\ball over the landing\b/i, cue: /./, not: /^$/, ja: [[/着陸の(?:いたるところ|あちこち)に/g, '踊り場のあちこちに']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 599〜603・DX50)。 =====
    { en: /\bround the back\b/i, cue: /./, not: /^$/, ja: [[/、?後ろの周りで/g, '、裏手は'], [/後ろの周り(?:に|で)?/g, '裏手']] },
    { en: /\bhelp(?:ing|ed|s)? (?:me |us )?with the dishes\b/i, cue: /./, not: /^$/, ja: [[/料理を手伝って/g, '皿洗いを手伝って'], [/料理の手伝い/g, '皿洗いの手伝い']] },
    { en: /\bpast(?:y|ies)\b/i, cue: /./, not: /\bpast(?:y|ies)? (?:face|complexion|skin)\b/i, ja: [[/(?:ペースト|パティ|パスティー?)状?/g, 'パスティ(具入りのパイ)'], [/素敵なパスティ\(具入りのパイ\)をしてい(ます|る)/g, 'パスティ(具入りのパイ)がおいしい']] },
    { en: /\bput the (?:toaster|kettle|heater|iron|oven|telly|tv|radio) on\b/i, cue: /./, not: /^$/, ja: [[/を装着する(?:と|とき)/g, 'をつけたら'], [/を装着(?:し)?(たら|た時に|たとき)/g, 'をつけ$1']] },
    { en: /\bcooker\b/i, cue: /./, not: /\brice cooker|slow cooker|pressure cooker\b/i, ja: [[/炊飯器/g, 'コンロ']] },
    // ===== 2026-12-09 承認済みの項の拡張(DY50)。 =====
    // フロントの周りは (DY01): 599 round the X.
    { en: /\bround the front\b/i, cue: /./, not: /^$/, ja: [[/フロントの周り(は|で)?/g, (m, p) => '玄関のあたり' + (p || '')]] },
    // ゲートを持って (DY02): 12 hold the X.
    { en: /\bhold the gate\b/i, cue: /./, not: /^$/, ja: [[/ゲートを(?:持って|握って)/g, '門を押さえて']] },
    // 一晩で蒸し暑い / 蒸し暑くなりました (DY03・DY23): 578 steam up.
    { en: /\b(?:window|windows|mirror|glasses|windscreen|screen)\b[^.]*\bsteam(?:s|ed)? up\b/i, cue: /./, not: /^$/, ja: [[/は一晩で蒸し暑い(です)?/g, 'は一晩で曇ります'], [/が蒸し暑くなり(ました)/g, 'が曇り$1'], [/が蒸し暑くなった/g, 'が曇った']] },
    // 飛び出したときは (DY04): 561 pop out.
    { en: /\bwhen you pop out\b/i, cue: /./, not: /^$/, ja: [[/飛び出した(とき|時)/g, '出かける$1']] },
    // ロフト ハッチは夜に叩き続けます (DY14): 514 keeps banging.
    { en: /\b(?:hatch|door|gate|window|lid)s? (?:keeps|kept) banging\b/i, cue: /./, not: /^$/, ja: [[/ロフト ハッチ/g, 'ロフトのハッチ'], [/(ハッチ|ドア|門|窓|扉)は、?(夜に|風で)?(?:叩き|たたき)続け(ます|る)/g, (m, x, w, e) => x + 'が' + (w || '') + '何度もバタンといい' + (e === 'ます' ? 'ます' : 'う')]] },
    // ビスケットの最後のパケットまでです (DY20): 559 down to the last X.
    { en: /\bdown to (?:the |our |my )?last (?:packet|bag|box|tin|jar|bottle) of\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]{1,8}?)の最後の(?:パケット|パック|袋)まで(?:です)?([。！!]?)$/, '$1は最後の1袋だけです$2']] },
    // ニワトリを走らせています (DY26): 592 keeps X in a run.
    { en: /\bkeeps? [\w ]{1,15}? in a run\b/i, cue: /./, not: /^$/, ja: [[/([^、。はが]{1,8}?)を走らせてい(ます|る)/g, '囲いの中で$1を飼ってい$2']] },
    // 子犬が落ちたところ (DY31): the approved dropped off (asleep), pets.
    { en: /\b(?:puppy|kitten|dog|cat)\b[^.]*\b(?:has|'s) (?:just )?dropped off\b(?! (?:the|a|some|my|your|to)\b)/i, cue: /./, not: /^$/, ja: [[/が(?:落ち|降り|倒れ)たところ/g, 'が寝たところ']] },
    // 後退したところで、これらのXは誰の (DY34): 435 back step.
    { en: /\bby the back step\b/i, cue: /./, not: /^$/, ja: [[/(?:後退した|裏口の段の)ところで、(?:これらの|この)?([^、。]{1,8}?)は誰(の|です)/g, '裏口の段のところにある$1は誰$2'], [/後退したところ/g, '裏口の段のところ']] },
    // 仕事をするためのリフトをしてくれて (DY37): the approved lift.
    { en: /\b(?:giving|gave|give) (?:me|us) a lift to (?:work|school|the shops|town)\b/i, cue: /./, not: /^$/, ja: [[/(仕事|学校|お店|町)(?:をするため|に行くため)?のリフトをしてくれて/g, (m, x) => (x === '仕事' ? '職場' : x) + 'まで車で送ってくれて']] },
    // クリスマス カードを手に入れました (DY42): 442 up to my eyes.
    { en: /\bup to my eyes with\b/i, cue: /./, not: /^$/, ja: [[/^(すみません、)?([^、。]{1,14}?)を手に入れ(ました|た)([。！!]?)$/, (m, a, x, e, z) => (a || '') + x + 'で手が回らないほど忙しかった' + (e === 'ました' ? 'です' : '') + z]] },
    // カカオは冷たくなった、ペット (DY46): gone cold + the vocative pet, plain past.
    { en: /\bgone cold,\s*(?:love|pet|dear|darling)\b/i, cue: /./, not: /^$/, ja: [[/カカオ/g, 'ココア'], [/は冷たくなった/g, 'は冷めてしまった'], [/、ペット([。！!]?)$/, '$1']] },
    // ===== 2026-12-09 Sho 承認(glossary-candidates.md 604〜605・DY50)。 =====
    { en: /\btoad in the hole\b/i, cue: /./, not: /^$/, ja: [[/(?:お茶用の)?オーブンの穴にヒキガエルがい(ます|る)/g, (m, e) => '夕飯用にトード・イン・ザ・ホール(ソーセージ入りの焼きプディング)をオーブンで焼いてい' + (e === 'ます' ? 'ます' : 'る')], [/穴の中の(?:ヒキガエル|カエル)/g, 'トード・イン・ザ・ホール(ソーセージ入りの焼きプディング)']] },
    { en: /\b(?:the |some |beef )?dripping on\b|\bbeef dripping\b/i, cue: /./, not: /\bdripping (?:tap|taps|wet)\b/i, ja: [[/(?:滴下|滴|しずく)を/g, '肉汁の脂(ドリッピング)を']] },
    // ===== 2026-12-09 Claude 判断で追加(glossary-candidates.md 606〜609・DZ50。README (287) により承認省略)。 =====
    // 606 beat the queue: 列を打ち負かす → 列に並ばずに済む.
    { en: /\bbeat the (?:queue|queues|crowds?|traffic|rush)\b/i, cue: /./, not: /^$/, ja: [[/(?:の)?(列|渋滞|混雑|人混み)を打ち負かす(ために)?/g, (m, x, t) => (x === '列' ? 'の列に並ばずに済む' : 'の' + x + 'を避ける') + (t ? 'ように' : '')]] },
    // 607 turn down the music / TV / radio: 断って → 音量を下げて.
    { en: /\bturn (?:down the (?:music|tv|telly|radio|volume)|the (?:music|tv|telly|radio) down)\b/i, cue: /./, not: /^$/, ja: [[/(音楽|テレビ|ラジオ)を断って/g, '$1の音量を下げて']] },
    // 608 take care of the dishes: 料理の世話をします → 皿洗いをします.
    { en: /\btake care of the (?:dishes|washing up)\b/i, cue: /./, not: /^$/, ja: [[/(?:料理|皿|食器)の世話をし(ます|てくれ)/g, '皿洗いをし$1']] },
    // 609 Can you recommend X?: Xをお勧めしますか → Xを教えてもらえますか.
    { en: /^\s*(?:can|could) you recommend\b/i, cue: /./, not: /^$/, ja: [[/をお?(?:勧め|すすめ)しますか([？?])$/, 'を教えてもらえますか$1']] },
    // ===== 2026-12-09 規則の拡張(DZ50)。 =====
    // 再びオフィスに傘を置きました (DZ02): left X at Y = forgot it there.
    { en: /\bI(?:'ve)? left my [\w ]{1,15}? (?:at|in|on) (?:the |my |your )?\w+/i, cue: /./, not: /\bon purpose\b/i, ja: [[/^再び/, 'また'], [/に([^、。]{1,8}?)を置き(ました|た)/g, 'に$1を置き忘れ$2']] },
    // ギターを習いました (DZ18): I've been learning, ongoing.
    { en: /\bI'?ve been (?:learning|studying|practising|practicing)\b/i, cue: /./, not: /^$/, ja: [[/を(習い|勉強し|練習し)(ました|た)([。！!]?)$/, (m, v, e, z) => 'を' + (v === '習い' ? '習って' : v + 'て') + (e === 'ました' ? 'います' : 'いる') + z]] },
    // 来週の予定を変更できますか (DZ25): reschedule our appointment to next week.
    { en: /\breschedule (?:our |my |the |your )?appointment to (next week|tomorrow|Monday|Tuesday|Wednesday|Thursday|Friday)\b/i, cue: /./, not: /^$/, ja: [[/^(来週|明日)の予定を変更/, '予約を$1に変更']] },
    // 猫がテーブルからグラスを叩き落とします (DZ48): past “knocked”.
    { en: /\bknocked (?:a |the |my |his |her )?[\w ]{1,15}? off\b/i, cue: /./, not: /^$/, ja: [[/を叩き落とし?(?:ます|す)([。！!]?)$/, 'を落としました$1']] },
    // ===== 2026-12-09 Claude 判断で追加(glossary-candidates.md 610〜615・EA50。README (287) により承認省略)。 =====
    // 610 free for a (quick) chat.
    { en: /\bfree for a (?:quick |little |short )?chat\b/i, cue: /./, not: /^$/, ja: [[/(?:簡単な|短い)?チャットをするのは空いてい(ます|る)か/g, (m, e) => '少し話す時間はあ' + (e === 'ます' ? 'ります' : 'る') + 'か']] },
    // 611 X sends her/his love.
    { en: /\bsends? (?:her|his|their) love\b/i, cue: /./, not: /^$/, ja: [[/(?:は|が)愛を送り(ます|る)/g, (m, e) => 'がよろしくと言ってい' + (e === 'ます' ? 'ます' : 'る')]] },
    // 612 start without us/me.
    { en: /\bstart without (?:us|me)\b/i, cue: /./, not: /^$/, ja: [[/(?:私たち|私)なしで始めましょう/g, '先に始めていてください'], [/(?:私たち|私)なしで始めよう/g, '先に始めていて']] },
    // 613 can't eat that (not “finish”).
    { en: /\bcan'?t eat (?:that|this|it|them)\b/i, cue: /./, not: /\b(?:all|finish|whole)\b/i, ja: [[/食べきれ(ません|ない)/g, '食べられ$1']] },
    // 614 the parcel was left with the neighbour.
    { en: /\b(?:was|were) left with (?:the |a |our )?neighbou?rs?\b/i, cue: /./, not: /^$/, ja: [[/(?:隣人|近所の人)に残され(ました|た)/g, '隣の人に預けられ$1']] },
    // 615 text you (message).
    { en: /\btext (?:you|me|him|her|them)\b/i, cue: /./, not: /^$/, ja: [[/メールし(ます|て)/g, (m, e) => 'メッセージを送' + (e === 'ます' ? 'ります' : 'って')]] },
    // ===== 2026-12-09 Claude 判断で追加(glossary-candidates.md 616〜623・EB50。README (287) により承認省略)。 =====
    // 616 sells out of X by ten.
    { en: /\bsells? out of [\w ]{1,15}? by (?:ten|nine|eight|eleven|noon|\d{1,2})\b/i, cue: /./, not: /^$/, ja: [[/([^、。]{1,10}?)を ?(\d{1,2}) ?で売り切れ(ます|る)/g, '$1は$2時までに売り切れ$3'], [/^([^、。]{1,10}?)は([^、。]{1,10}?)は(\d{1,2}時までに売り切れ)/, '$1では$2が$3']] },
    // 617 get some on your way back.
    { en: /\bget some on (?:your|the) way (?:back|home)\b/i, cue: /./, not: /^$/, ja: [[/戻ってきて(くれ|ください)ませんか/g, '帰りに買ってきて$1ませんか'], [/戻ってきてくれますか/g, '帰りに買ってきてくれますか']] },
    // 618 the lift (elevator) is out of order.
    { en: /\bthe lift (?:is|was|has|isn'?t|wasn'?t)\b/i, cue: /./, not: /\b(?:thanks|cheers|give|gave|giving|offer)\b/i, ja: [[/リフト/g, 'エレベーター']] },
    // 619 wants to learn to swim / drive / ride.
    { en: /\bwants? to learn to (?:swim|drive|ride|skate|ski|knit|cook)\b/i, cue: /./, not: /^$/, ja: [[/泳ぎたい/g, '泳ぎを習いたい'], [/運転したい/g, '運転を習いたい']] },
    // 620 past its date.
    { en: /\bpast (?:its|the) (?:sell-by |use-by |best-before )?date\b/i, cue: /./, not: /^$/, ja: [[/(?:その)?日を過ぎてい(ます|る)/g, '賞味期限が過ぎてい$1'], [/その賞味期限切れ/g, '賞味期限切れ']] },
    // 621 the tap is dripping (371 の別の形).
    { en: /\btap\b[^.]*\bis dripping\b/i, cue: /./, not: /^$/, ja: [[/蛇口が(?:滴り落ち|滴っ)てい(ます|る)/g, '蛇口から水が垂れてい$1']] },
    // 622 hold the baby.
    { en: /\bhold the baby\b/i, cue: /./, not: /^$/, ja: [[/赤ちゃんを(?:抱きしめ|抱か)させて/g, '赤ちゃんを抱っこさせて']] },
    // 623 X blew down.
    { en: /\b(?:fence|tree|shed|sign|panel)s? blew down\b/i, cue: /./, not: /^$/, ja: [[/は([^、。]{0,8}?)吹き飛ばされ(ました|た)/g, (m, x, e) => 'が' + x + (/嵐|風/.test(x) ? '' : '風で') + '倒れ' + e]] },
    // ===== 2026-12-09 Claude 判断で追加(glossary-candidates.md 624〜629・EC50。README (287) により承認省略)。 =====
    // 624 has no appointments until X (fully booked).
    { en: /\bhas no appointments? (?:until|till|before)\b/i, cue: /./, not: /^$/, ja: [[/は([^、。]{1,8}?)まで予定がありません/g, 'は$1まで予約がいっぱいです'], [/は([^、。]{1,8}?)まで予定がない/g, 'は$1まで予約がいっぱいだ']] },
    // 625 do you have change (money).
    { en: /\b(?:do you have|have you got|got any) (?:any )?(?:small )?change\b/i, cue: /./, not: /^$/, ja: [[/変更はありますか/g, 'お釣りはありますか'], [/変更はある/g, 'お釣りはある']] },
    // 626 the post (mail) arrives.
    { en: /\bthe post (?:usually |normally |always )?(?:arrives?|comes?|came|is late|has come)\b/i, cue: /./, not: /^$/, ja: [[/投稿/g, '郵便']] },
    // 627 closes early on Sundays.
    { en: /\bcloses? early on (?:Sundays?|Saturdays?|Mondays?|Fridays?|weekends?)\b/i, cue: /./, not: /^$/, ja: [[/は(日曜|土曜|月曜|金曜|週末)(?:日)?の早い時間に閉まり(ます|る)/g, (m, d, e) => 'は' + d + (d === '週末' ? '' : '日') + 'は早く閉まり' + e]] },
    // 628 the toilet won't stop running.
    { en: /\btoilet won'?t stop running\b/i, cue: /./, not: /^$/, ja: [[/トイレ(?:が|は)止まり(ません)/g, 'トイレの水が止まり$1'], [/トイレ(?:が|は)止まらない/g, 'トイレの水が止まらない']] },
    // 629 X fell over in the wind.
    { en: /\b(?:tree|fence|shed|sign|bin|ladder)s?[^.]{0,25}? fell over\b/i, cue: /./, not: /^$/, ja: [[/は風になびき(ました|た)/g, 'が風で倒れ$1'], [/は倒れ(ました|た)/g, 'が倒れ$1']] },
    // hung the washing on the line (EC41): approved 51, past tense.
    { en: /\b(?:hung|hanged) (?:the|my|your) (?:washing|laundry|clothes)\b/i, cue: /./, not: /^$/, ja: [[/を線に掛け/g, 'を物干しに干し']] },
    // ===== 2026-12-10 Sho の目視確認の指摘(README (293))。 =====
    // “See you in the morning” is また朝に, not 朝に会いましょう (DZ49).
    { en: /\bsee you in the morning\b/i, cue: /./, not: /^$/, ja: [[/(?:また、?)?(?:明日の)?朝(?:に)?(?:また)?お?会い(?:しましょう|ましょう)/g, 'また朝に'], [/(?:また)?(?:明日の)?朝に(?:また)?会おう/g, 'また朝に']] },
    // teething (EA43): 歯が生えているので、よく眠れません made no sense.
    { en: /\bteething\b/i, cue: /./, not: /^$/, ja: [[/歯が生えて(?:いる|います|いて)(ので|ため|から)/g, 'ちょうど歯が生え始める時期な$1'], [/時期なため/g, '時期のため'], [/時期なから/g, '時期だから'], [/歯が生えて(いる|います)/g, '歯が生え始めて$1']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 630〜639・ED50)。 =====
    // 630 help me choose X.
    { en: /\bhelp me (?:choose|pick)\b/i, cue: /./, not: /\bhow to\b/i, ja: [[/の選び方を教えて(?:ください|くださいませんか|もらえますか|いただけますか)[。？?]?$/, 'を選ぶのを手伝ってもらえますか？']] },
    // 631 burned the toast.
    { en: /\bburn(?:ed|t) the (?:toast|cake|rice|dinner|pie|bread|cookies|biscuits|onions)\b/i, cue: /./, not: /^$/, ja: [[/を(もう一度|再び|また)?焼(?:きました|いた|いてしまいました)/g, (m, a) => 'を' + (a ? 'また' : '') + '焦がしてしまいました']] },
    // 632 it's been painted (a bench, a wall).
    { en: /\b(?:it's|it has|they've) (?:just )?been painted\b/i, cue: /./, not: /\bby\b/i, ja: [[/(?:それは)?描かれて(?:います|いる)/g, 'ペンキを塗ったばかりです']] },
    // 633 smells delicious.
    { en: /\bsmells? (?:so |really |absolutely )?(?:delicious|good|lovely|amazing|wonderful)\b/i, cue: /\b(?:soup|dinner|cake|bread|stew|pie|curry|sauce|chicken|food|kitchen|coffee)\b/i, not: /^$/, ja: [[/(は|が)(?:とても|本当に)?(?:美味しい|おいしい)(?:です)?(?=[。！]?$)/g, '$1おいしそうな匂いがします']] },
    // 634 take the stairs.
    { en: /\b(?:take|took|taking|use) the (?:stairs|steps|escalator)\b/i, cue: /./, not: /^$/, ja: [[/(階段|エスカレーター)を取り/g, '$1を使い'], [/(階段|エスカレーター)を取ろう/g, '$1を使おう'], [/(階段|エスカレーター)を取([るっ])/g, (m, a, b) => a + 'を使' + (b === 'る' ? 'う' : 'っ')]] },
    // 635 the light isn't working.
    { en: /\blights? (?:isn't|aren't|is not|doesn't|don't|won't) (?:working|work|come on|turn on)\b/i, cue: /./, not: /traffic/i, ja: [[/(照明|電気|明かり|ライト|電灯)(が|は)(?:効いて|機能して|動作して|動いて|働いて|作動して)い(ません|ない)/g, (m, a, b, c) => a + 'が' + (c === 'ない' ? 'つかない' : 'つきません')], [/(照明|電気|明かり|ライト|電灯)(?:が|は)(?:機能し|動作し|作動し|働き|動き)ません/g, '$1がつきません']] },
    // 636 I thought you were someone else.
    { en: /\bi thought you were someone else\b/i, cue: /./, not: /^$/, ja: [[/(?:私は)?(?:あなた(?:は|が|を|のことを))?(?:別人|他の人|他の誰か|別の人)だと思(?:いました|っていました|った|っていた)/g, '人違いでした']] },
    // 637 your hair looks lovely.
    { en: /\blooks? (?:so |really |very )?(?:lovely|beautiful|great|nice|pretty|gorgeous)\b/i, cue: /\b(?:you|your)\b/i, not: /\blooks? like\b/i, ja: [[/(素敵|きれい|綺麗)に見えます/g, '$1です'], [/(美しく|素晴らしく|良く|よく)見えます/g, (m, a) => ({ 美しく: 'きれいです', 素晴らしく: '素敵です', 良く: '素敵です', よく: '素敵です' }[a])]] },
    // 638 getting a cold.
    { en: /\b(?:getting|coming down with|catching) a cold\b/i, cue: /./, not: /^$/, ja: [[/風邪を(?:ひいて|引いて)いると思(い|う)/g, '風邪をひきかけていると思$1'], [/風邪を(?:ひいて|引いて)い(ます|る)(?=[。！]?$)/g, '風邪をひきかけてい$1']] },
    // 639 cash machine.
    { en: /\bcash (?:machine|point)\b|\bcashpoint\b/i, cue: /./, not: /^$/, ja: [[/キャッシュ ?(?:マシン|ポイント|ディスペンサー)|現金(?:自動)?(?:機|支払機|預け払い機)/g, 'ATM']] },
    // “Would you like to / Do you want to X?” is an offer: 見たいですか → 見ませんか (ED23・EA09).
    { en: /^\s*(?:[a-z]+,\s*)?(?:would you like to|do you want to|do you fancy)\b/i, cue: /./, not: /\b(?:be|become|know|live|marry|say|really)\b/i, ja: [[/(?:あなたは)?([^、。]*?[いきぎしちにびみりえけげせてねべめれ見])たいですか([？?])$/, '$1ませんか$2']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 640〜647・EE50)。 =====
    // 640 cook something simple.
    { en: /\b(?:cook|make|bake|eat|have) something (?:simple|quick|easy|light|nice|special|different|warm|sweet)\b/i, cue: /./, not: /^$/, ja: [[/(簡単な|手軽な|軽い|特別な|違う|温かい|甘い|素敵な|良い|いい)こと(を|が)(?=作|料理|食べ|焼)/g, '$1もの$2']] },
    // 641 lost his first tooth.
    { en: /\blost (?:his|her|my) first tooth\b/i, cue: /./, not: /^$/, ja: [[/([^、。]*?)(?:が|は)最初の歯を(?:失|なく|無く)(?:いました|しました|った|した)/g, '$1の歯が初めて抜けました']] },
    // 642 show me how X works.
    { en: /\bshow me how (?:the|this|that|your) [a-z ]+? works?\b/i, cue: /./, not: /^$/, ja: [[/の(?:仕組み|動作|働き|動作方法)を(?:教えて|見せて)(?:ください|もらえますか|いただけますか)[。？?]?$/, 'の使い方を教えてもらえますか？']] },
    // 643 saving money for X.
    { en: /\bsav(?:e|ing|ed) (?:up )?(?:some |my |his |her )?money (?:for|to buy)\b/i, cue: /./, not: /^$/, ja: [[/お金を節約し/g, 'お金を貯め']] },
    // 644 you can borrow X if you like.
    { en: /\byou can (?:borrow|use|have|take)\b[^.]*\bif you (?:like|want)\b/i, cue: /./, not: /^$/, ja: [[/(?:必要に応じて|お好みで|ご希望の場合は|よろしければ|もしよければ|気に入ったら)、/g, 'よかったら、'], [/を(?:お)?(?:借りる|使う|使用する)ことができます/g, 'を使ってください']] },
    // 645 still warm from the oven.
    { en: /\bwarm from the oven\b/i, cue: /./, not: /^$/, ja: [[/(は|が)(?:今でも|まだ)?オーブンから(?:でも|出て)?(?:まだ)?(?:温かい|暖かい)(?:まま)?です/g, '$1焼きたてで、まだ温かいです']] },
    // 646 do you want some more X.
    { en: /\b(?:do you want|would you like) (?:some |any )?more [a-z]+\s*\?/i, cue: /./, not: /^$/, ja: [[/^(?:もっと|もう少し)?([^、。]{1,10}?)(?:が|を)(?:もっと|もう少し)?欲しいですか([？?])$/, 'もう少し$1はいかがですか$2']] },
    // 647 the car park was full.
    { en: /\b(?:car park|parking lot)\b[^.]*\bfull\b/i, cue: /./, not: /^$/, ja: [[/(?:完全に|すっかり)?(?:満員|いっぱい)(です|でした|だ)/g, '満車$1']] },
    // Why are you still awake? → 何でまだ起きています (EE21): the draft lost the question. Put it back.
    { en: /^\s*why\b[^?]*\?\s*$/i, cue: /./, not: /^\s*why (?:don't|not)\b/i, ja: [[/^(?:何で|なんで|なぜ|どうして)([^、。]*?)(ています|ていました|ません|ました|ます|です|でした)[。]?$/, (m, a, b) => 'なぜ' + a + (b === 'ています' ? 'ているのですか？' : b === 'ていました' ? 'ていたのですか？' : b + 'か？')]] },
    // 何でまだ起きてるの。 (EE21): the draft dropped the question mark.
    { en: /\?\s*$/, cue: /./, not: /^$/, ja: [[/(の|ですか|ますか|ましたか|ませんか)。$/, '$1？']] },
    // Have you seen the weather forecast / the new film? (EE09): not a lost thing.
    { en: /\bhave you seen (?:the|my|your|our)\b/i, cue: /\b(?:forecast|film|movie|news|play|show|programme|program|episode|series|exhibition|game|match|email|message|price|view|garden|photos?|pictures?)\b/i, not: /^$/, ja: [[/を見たことがありますか|を見かけませんでしたか/g, 'を見ましたか']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 648〜654・EF50)。 =====
    // 648 I left my wallet at the restaurant.
    { en: /\bi(?:'ve| have)? (?:think i )?left (?:my|the) (?:[a-z]+ )?(?:wallet|purse|phone|keys?|bag|glasses|coat|scarf|laptop|gloves?|hat|jacket|book|passport|tickets?|charger|camera|card|pen|notebook|lunch)\b(?: [a-z ]+?)? (?:at|on|in) (?:the|my|a|your|work|home)\b/i, cue: /./, not: /\bfor (?:you|him|her|them)\b|\bon purpose\b|\bleft the [a-z ]+ (?:on|in)\b/i, ja: [[/を([^、。を]*?)に(?:置きました|残しました|置いてきました|置いていきました|置いた)/g, 'を$1に置き忘れました']] },
    // 649 the supermarket was busy.
    { en: /\b(?:supermarket|shops?|station|cafe|café|pool|beach|market|bank|restaurant|pub|gym|museum|park|road|town|airport|train|bus)s? (?:is|was|are|were|gets|got) (?:really |very |so |always |quite |too )*busy\b/i, cue: /./, not: /^$/, ja: [[/忙しかった(?:です)?/g, '混んでいました'], [/忙しいです/g, '混んでいます']] },
    // 650 X are from my garden.
    { en: /\b(?:is|are) (?:all )?from (?:my|our|his|her) (?:own )?(?:garden|allotment)\b/i, cue: /./, not: /^$/, ja: [[/(庭|菜園)からのもの/g, '$1で採れたもの'], [/(庭|菜園)から(?:来てい|来)ます/g, '$1で採れたものです']] },
    // 651 the shop has run out of milk.
    { en: /\b(?:shop|store|supermarket|bakery|cafe) (?:has|had)? ?(?:run|ran) out of\b/i, cue: /./, not: /^$/, ja: [[/^(お店|店|[^、。は]{1,10})は([^、。]{1,10}?)が(?:なくなって(?:います|しまいました)|なくなりました|不足しています)/, '$1では$2が売り切れです']] },
    // 652 the film made me cry.
    { en: /\b(?:film|movie|book|song|story|letter|play|ending) (?:always )?ma(?:de|kes) me (?:cry|laugh)\b/i, cue: /./, not: /^$/, ja: [[/(映画|本|歌|曲|物語|話|手紙|劇|結末)は私を泣かせました/g, '$1で泣いてしまいました'], [/(映画|本|歌|曲|物語|話|手紙|劇|結末)は私を笑わせました/g, '$1で笑ってしまいました']] },
    // 653 X were in my pocket (all along).
    { en: /\b(?:was|were) in (?:my|the|your|his|her)\b/i, cue: /./, not: /\bput\b/i, ja: [[/(に|の中に)入れられてい(ました|た)/g, '$1入ってい$2']] },
    // 654 put your phone away.
    { en: /\bput (?:your|the|my) (?:phones?|mobile|tablet|wallet|toys) away\b|\bput away (?:your|the|my) (?:phones?|mobile|tablet|wallet)\b/i, cue: /./, not: /\btoys\b/i, ja: [[/を片付け/g, 'をしまっ'], [/をしまっ(?:る|ます)/g, 'をしまってください']] },
    // Could you speak a little louder? (EF20): 話せますか asks about ability. A request.
    { en: /^\s*(?:[a-z]+,\s*)?could you\b|^\s*can you\b[^?]*\b(?:for me|louder|slower|slowly|please|more clearly|quieter|quietly)\b/i, cue: /\?\s*$/, not: /^$/, ja: [[/(話せ|運べ|持て|読め|書け|直せ|動かせ|貸せ|送れ|洗え|呼べ|待て|手伝え|作れ|買え|歌え)ますか([？?])$/, (m, v, q) => ({ 話せ: '話して', 運べ: '運んで', 持て: '持って', 読め: '読んで', 書け: '書いて', 直せ: '直して', 動かせ: '動かして', 貸せ: '貸して', 送れ: '送って', 洗え: '洗って', 呼べ: '呼んで', 待て: '待って', 手伝え: '手伝って', 作れ: '作って', 買え: '買って', 歌え: '歌って' }[v] + 'もらえますか' + q)]] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 655〜667・EG50)。 =====
    // 655 got a parking ticket (a fine).
    { en: /\b(?:got|get|getting|gave me|given) a (?:parking|speeding) ticket\b/i, cue: /./, not: /\bmachine\b/i, ja: [[/駐車(?:券|チケット|違反切符)を(?:手に入れ|受け取り|取り|もらい|切られ)(?:まし)?た/g, '駐車違反の切符を切られました'], [/(?:スピード|速度)違反(?:の)?(?:切符|チケット|券)を(?:手に入れ|受け取り|もらい)(?:まし)?た/g, 'スピード違反の切符を切られました']] },
    // 656 brought us the wrong order.
    { en: /\b(?:brought|gave|served) (?:us|me|them) the wrong (?:order|dish|meal|food)\b/i, cue: /./, not: /^$/, ja: [[/(?:私たちに|私に)?間違った(?:注文|料理|食事)を(?:もたらしました|持ってきました|持って来ました|くれました|出しました|渡しました)/g, '注文と違うものを持ってきました']] },
    // 657 close the gate behind you.
    { en: /\b(?:close|shut|lock) the (?:gate|door) behind you\b/i, cue: /./, not: /^$/, ja: [[/^(?:後から、|後ろの|あなたの後ろの|背後の|後ろで)?(門|ゲート|ドア|扉)を(?:後ろで)?/, '通ったら、$1を']] },
    // 658 start dinner without me.
    { en: /\bstart (?:(?:the )?[a-z]+ )?without (?:me|us)\b/i, cue: /./, not: /\b(?:don't|didn't|did|will they|can't)\b/i, ja: [[/私(?:たち)?(?:なしで|抜きで)([^、。]{1,8})を始め(?:ます|てください|て)/g, '先に$1を始めていてください']] },
    // 659 the password doesn't work.
    { en: /\b(?:password|code|pin|card|key) (?:doesn't|does not|didn't|isn't|won't) work(?:ing)?\b/i, cue: /./, not: /^$/, ja: [[/(パスワード|コード|暗証番号|カード|鍵|キー)(?:は|が)(?:機能しません|機能していません|動作しません|働きません)/g, '$1が使えません']] },
    // 660 you can leave your bags here (leave given).
    { en: /^\s*(?:yes, |sure, )?you can (?:leave|sit|use|borrow|stay|park|keep|take|come in|go home|put)\b/i, cue: /./, not: /\bsee\b/i, ja: [[/(置いておく|置く|座る|使う|使用する|借りる|泊まる|滞在する|駐車する|停める|持っていく|取る|入る|帰る)ことができます/g, (m, v) => ({ 置いておく: '置いておいて', 置く: '置いて', 座る: '座って', 使う: '使って', 使用する: '使って', 借りる: '借りて', 泊まる: '泊まって', 滞在する: '泊まって', 駐車する: '停めて', 停める: '停めて', 持っていく: '持っていって', 取る: '取って', 入る: '入って', 帰る: '帰って' }[v] + 'いいですよ')]] },
    // 661 X are cheaper at the market.
    { en: /\b(?:cheaper|better|fresher|nicer) (?:at|in|from) the\b/i, cue: /./, not: /\bthan\b/i, ja: [[/は(市場|スーパー(?:マーケット)?|お?店|村|町)(?:で|では)(?=安い|新鮮|良い|いい)/g, 'は$1のほうが']] },
    // 662 the sea was too cold.
    { en: /\b(?:sea|water|pool|lake|river|shower|bath) (?:is|was|gets|got|looks?) (?:too |very |so |really |freezing |a bit )*cold\b/i, cue: /./, not: /\bby the\b/i, ja: [[/寒すぎ/g, '冷たすぎ'], [/寒かった/g, '冷たかった'], [/寒いです/g, '冷たいです']] },
    // 663 the heating came on.
    { en: /\b(?:heating|lights?|alarm|radio|television|tv) (?:came|comes|come) on\b/i, cue: /./, not: /^$/, ja: [[/(暖房|照明|電気|明かり|ライト|ラジオ|テレビ)が(?:始まり|起動し|来)(ました|ます)/g, '$1がつき$2']] },
    // 664 off sick today.
    { en: /\b(?:is|are|was) off sick\b/i, cue: /./, not: /^$/, ja: [[/病気で休みます/g, '病気で休みです']] },
    // 665 Dr X (a greeting) and an appointment.
    { en: /\b(?:hello|hi|good (?:morning|afternoon|evening)|thanks?|thank you|bye|goodbye|morning|afternoon|evening),? dr\.? [A-Z]/i, cue: /./, not: /^$/, ja: [[/([ァ-ヶー・]{2,})博士/g, '$1先生']] },
    { en: /\bappointment\b/i, cue: /\b(?:dr|doctor|dentist|hairdresser|optician|vet|clinic|at (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|half))\b/i, not: /^$/, ja: [[/約束/g, '予約']] },
    // 666 I forgot her name.
    { en: /\bi(?:'ve| have)? forg[eo]t(?:ten)? (?:her|his|your|their|the|my) (?:name|number|password|address|birthday|pin)\b/i, cue: /./, not: /^$/, ja: [[/を忘れ(?:ていました|ました)/g, 'を忘れてしまいました']] },
    // 667 wait here, I'll find X.
    { en: /\bi'll (?:find|look for) (?:the|your|my|a|some|it)\b/i, cue: /./, not: /^$/, ja: [[/を見つけます/g, 'を探してきます']] },
    // Who left the garage open? → 誰かがガレージを開けておきましたか (EG38): “who” is 誰が, not 誰か.
    { en: /^\s*who\b[^?]*\?\s*$/i, cue: /./, not: /\b(?:someone|anyone|somebody|anybody)\b/i, ja: [[/^誰か(?:が|は)/, '誰が'], [/を開けておき?(?:ました|いた)か/g, 'を開けっぱなしにしましたか']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 668〜677・EH50)。 =====
    // 668 the bakery is closing down.
    { en: /\b(?:is|are) closing down\b/i, cue: /./, not: /^$/, ja: [[/(?:閉まって|閉鎖して|閉じて|閉店して|閉鎖されて)います/g, '閉店することになりました'], [/閉鎖(?:します|されます)/g, '閉店することになりました']] },
    // 669 X doesn't take cards.
    { en: /\b(?:doesn't|don't|does not|do not|didn't) (?:take|accept) (?:credit |bank )?cards?\b/i, cue: /./, not: /^$/, ja: [[/は((?:クレジット ?)?カード)を(?:取り|受け取り|受け入れ|受け付け)ません/g, 'では$1が使えません']] },
    // 670 the sun is in my eyes.
    { en: /\bsun (?:is|was|'s) in my eyes\b|\bsun's in my eyes\b/i, cue: /./, not: /^$/, ja: [[/(?:太陽|日|日差し)(?:は|が)(?:私の)?目(?:に|の中に)(?:あります|入っています|入ります)/g, '日差しがまぶしいです'], [/(?:太陽|日|日差し)(?:は|が)(?:私の)?目(?:に|の中に)(?:ありました|入りました)/g, '日差しがまぶしかったです']] },
    // 671 I can't reach the curtain rail (by hand).
    { en: /\b(?:can't|cannot|couldn't|can) reach (?:the|that|my|those) (?:[a-z]+ )?(?:rail|shelf|switch|cupboard|button|window|ceiling|lamp|bulb|box|jar|handle|lock|hook|branch|plates?|glasses|pedals?|remote)\b/i, cue: /./, not: /^$/, ja: [[/に(?:着き|到着でき|到達でき|たどり着け|届き|届け)ません/g, 'に手が届きません']] },
    // 672 I've got something in my eye.
    { en: /\bsomething in my eye\b/i, cue: /./, not: /^$/, ja: [[/(?:私の)?目(?:に|の中に)(?:は)?何かがあります/g, '目に何か入りました']] },
    // 673 I'm meeting X (a plan).
    { en: /\b(?:i'm|we're|he's|she's|i am|we are) meeting\b/i, cue: /./, not: /\bright now\b|\balready\b/i, ja: [[/と(ランチ|昼食|夕食|ディナー|コーヒー)に会って(?:います|いる)/g, 'と$1をします'], [/コーヒーをします/g, 'コーヒーを飲みます'], [/(と|に)会って(?:います|いる)(?=[。！]?$)/g, '$1会います']] },
    // 674 a cupboard that is not for dishes.
    { en: /\bcupboards?\b/i, cue: /\b(?:bathroom|bedroom|hall|towels?|clothes|shoes|coats?|toys|stairs|airing|sheets|blankets?)\b/i, not: /\b(?:plates?|cups?|mugs?|kitchen|dishes)\b/i, ja: [[/食器棚/g, '戸棚']] },
    // 675 going camping by the lake.
    { en: /\bgo(?:ing|es)? camping (?:by|in|at|near|on)\b/i, cue: /./, not: /^$/, ja: [[/(そば|近く|ほとり|山|森|海|海岸)でキャンプに行/g, '$1へキャンプに行']] },
    // 676 how do you turn this off.
    { en: /^\s*how do (?:you|i) (?:turn|switch) (?:this|that|it|the)\b[^?]*\boff\b/i, cue: /./, not: /^$/, ja: [[/^(?:どうやって|どのように|どのようにして)([^、。]+?)を(?:オフに|切り|消し|止め)(?:し)?(?:ますか|ますか)/, '$1はどうやって消すのですか']] },
    // 677 will you be home for dinner.
    { en: /\bbe home for (?:dinner|lunch|tea|supper)\b/i, cue: /./, not: /^$/, ja: [[/(夕食|昼食|ディナー|ランチ|夕飯)(?:に|のために|には)(?:は)?(?:家に|自宅に)(?:帰り|い)(ますか|ます)/g, '$1までに帰り$2']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 678〜688・EI50)。 =====
    // 678 don't worry about the mess.
    { en: /\b(?:don't worry about|never mind|excuse|sorry about|ignore) the mess\b/i, cue: /./, not: /^$/, ja: [[/(?:混乱|乱雑さ|めちゃくちゃ|汚れ|散らかり)(?:について|のこと|に関して)?(?:を|は)?心配しないで/g, '散らかっていても気にしないで'], [/(?:混乱|乱雑)(?:さ)?(?:を|で|について)?(?:して)?(?:すみません|申し訳ありません|ごめんなさい)/g, '散らかっていてすみません']] },
    // 679 watching cartoons.
    { en: /\bwatch(?:ing|es|ed)?\b[^.]*\bcartoons?\b/i, cue: /./, not: /^$/, ja: [[/漫画を(?=見|観)/g, 'アニメを']] },
    // 680 you forgot to X (told to the listener).
    { en: /^\s*(?:oh, |hey, )?you(?:'ve| have)? forg[eo]t(?:ten)?\b/i, cue: /./, not: /\?|\bmy birthday\b/i, ja: [[/^([^あそ][^、。]*?を)忘れ(?:ていました|ました)/, '$1忘れていますよ']] },
    // 681 my train gets in at noon.
    { en: /\b(?:train|bus|flight|plane|ferry|coach|boat) gets? in\b/i, cue: /./, not: /^$/, ja: [[/に(?:入ります|入ってきます|乗ります)/g, 'に着きます']] },
    // 682 I've had a long day.
    { en: /\b(?:had|been) a (?:very |really )?long (?:day|week)\b/i, cue: /./, not: /^$/, ja: [[/長い(一日|一週間|1日|1週間)を過ごし(?:てき)?ました/g, '長い$1でした']] },
    // 683 the knife isn't sharp enough.
    { en: /\b(?:knife|knives|scissors|blade)\b[^.]*\b(?:isn't|aren't|not) (?:very |really )?sharp\b/i, cue: /./, not: /^$/, ja: [[/(ナイフ|包丁|はさみ|ハサミ|刃)(?:は|が)(?:十分に|あまり)?鋭く(?:ありません|ないです)/g, '$1の切れ味がよくありません']] },
    // 684 the shop gives a discount to X.
    { en: /\b(?:gives?|offers?) (?:a |an )?(?:[a-z]+ )?discounts? (?:to|for)\b/i, cue: /./, not: /^$/, ja: [[/^(?:その|この)?(?:ショップ|お店|店)(?:は|では)([^、。]{1,10}?)に(?:は)?割引を(?:提供し|与え|し)(?:てい)?ます/, 'お店では$1は割引になります']] },
    // 685 the pizza is getting cold.
    { en: /\b(?:pizza|dinner|soup|tea|coffee|food|lunch|breakfast|toast|supper|chips)(?: is|'s) getting cold\b/i, cue: /./, not: /^$/, ja: [[/(?:冷えて|冷たくなって|寒くなって)(?:きて)?(?:います|きました)/g, '冷めてきています']] },
    // 686 my watch is five minutes fast / slow.
    { en: /\b(?:watch|clock)\b[^.]*\bminutes? (?:fast|slow)\b/i, cue: /./, not: /^$/, ja: [[/分(?:速い|早い)です/g, '分進んでいます'], [/分(?:遅い)です/g, '分遅れています']] },
    // 687 look exactly alike.
    { en: /\blooks? (?:exactly |just |so |very )?alike\b/i, cue: /./, not: /^$/, ja: [[/(?:まったく|全く|とても)?(?:同じように|似ているように|似て)見えます/g, 'そっくりです'], [/(?:よく|とても)似ています/g, 'そっくりです']] },
    // 688 always late for work.
    { en: /\balways late for (?:work|school|class|everything)\b/i, cue: /./, not: /^$/, ja: [[/に(?:遅れて|遅刻して)います/g, 'に遅刻します']] },
    // What's your favourite season? → 好きな季節は？ (EI09): no ending for the voices to work on. 何ですか.
    { en: /^\s*(?:[a-z]+,\s*)?what(?:'s| is| are| was)\b[^?]*\?\s*$/i, cue: /./, not: /\b(?:time|like|wrong|price)\b/i, ja: [[/^([^？?。]*[^で])は[？?]$/, '$1は何ですか？']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 689〜699・EJ50)。 =====
    // 689 give me a lift (a ride in a car).
    { en: /\b(?:give|gave|giving|offer(?:ed)?) (?:me|us|him|her|them|you) a (?:lift|ride)\b/i, cue: /./, not: /^$/, ja: [[/(?:エレベーター|リフト|乗り物)をくれませんか/g, '車で送ってくれませんか'], [/(?:エレベーター|リフト)を(?:いただけますか|もらえますか|くださいませんか)/g, '車で送ってくださいませんか'], [/(?:エレベーター|リフト)をくれました/g, '車で送ってくれました']] },
    // 690 the rice is burning (food on the stove).
    { en: /\b(?:rice|toast|onions?|sauce|dinner|garlic|cake|meat|pancakes?|bacon|food|pizza|soup)(?: is|'s| are) burning\b/i, cue: /./, not: /^$/, ja: [[/^米(?=は|が)/, 'ご飯'], [/(?:は|が)(?:燃えて|焼けて)います/g, 'が焦げています']] },
    // 691 haven't seen her for ages.
    { en: /\b(?:haven't|hasn't|have not|has not) seen (?:him|her|them|you|[A-Z][a-z]+) (?:for|in|since)\b/, cue: /./, not: /^$/, ja: [[/(彼女|彼ら|彼|あなた|[ァ-ヶー]{2,})を((?:何年も|長い間|しばらく|ずっと|長らく|[0-9０-９]+(?:年|か月|週間)(?:間)?)?)会っていません/g, '$1に$2会っていません']] },
    // 692 my hands are freezing.
    { en: /\b(?:hands|feet|fingers|toes|ears)(?: are|'re) freezing\b/i, cue: /./, not: /^$/, ja: [[/(?:凍ります|凍っています|凍えます|凍りついています)/g, '凍えそうです']] },
    // 693 staying with friends.
    { en: /\bstaying with (?:my |our |some )?(?:friends?|parents|family|relatives|cousins?|grandparents|aunt|uncle|sister|brother)\b/i, cue: /./, not: /^$/, ja: [[/(友達|友人|両親|家族|親戚|いとこ|祖父母|叔母|叔父|おば|おじ|姉|妹|兄|弟)と一緒に(?:います|滞在しています|泊まっています)/g, '$1の家に泊まっています']] },
    // 694 standing on my foot.
    { en: /\b(?:standing|stood|stepped) on my (?:foot|toes?)\b/i, cue: /./, not: /^$/, ja: [[/(足|つま先|足の指)の上に立っています/g, '$1を踏んでいます'], [/(足|つま先|足の指)の上に立ちました/g, '$1を踏みました']] },
    // 695 the washing is damp (the clothes).
    { en: /\bthe (?:washing|laundry) (?:is|was|isn't|wasn't)\b/i, cue: /\b(?:damp|wet|dry|outside|on the line)\b/i, not: /\bmachine\b/i, ja: [[/洗濯(?=は|が)/g, '洗濯物']] },
    // 696 X will be here soon.
    { en: /\bwill be (?:here|there) (?:soon|shortly|in a (?:minute|moment))\b/i, cue: /./, not: /^$/, ja: [[/(?:は|が)もうすぐです/g, 'はもうすぐ来ます']] },
    // 697 the ceiling is leaking.
    { en: /\b(?:ceiling|roof)(?: is|'s) leaking\b/i, cue: /./, not: /^$/, ja: [[/(天井|屋根)(?:が|は)漏れています/g, '$1から水が漏れています']] },
    // 698 a child learning to walk.
    { en: /\blearning to walk\b/i, cue: /./, not: /^$/, ja: [[/歩くことを(?:学んで|習って|覚えて)います/g, '歩く練習をしています']] },
    // 699 the cat wants to go out.
    { en: /\b(?:cat|dog|puppy|kitten)\b[^.]* wants? to (?:go|come) (?:out|in)\b/i, cue: /./, not: /^$/, ja: [[/外出したいと思っています/g, '外に出たがっています'], [/外に出たいと思っています/g, '外に出たがっています'], [/入りたいと思っています/g, '入りたがっています']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 700〜709・EK50)。 =====
    // 700 can I ask you something?
    { en: /\b(?:can|could|may) i ask you (?:something|a question)\b/i, cue: /./, not: /^$/, ja: [[/(?:何か|質問を?)(?:を)?(?:聞きたい(?:こと(?:が|は)あります|です)か|お?聞きします?か|尋ねますか|質問はありますか)/g, 'ちょっと聞いてもいいですか']] },
    // 701 can you hold this for me?
    { en: /^\s*(?:[a-z]+,\s*)?(?:can|could|will|would) you (?:please )?hold (?:this|that|these|the|my)\b/i, cue: /./, not: /\b(?:line|breath|meeting|party)\b/i, ja: [[/を(?:持って行けますか|持っていけますか|持てますか|持つことができますか|保持できますか|保持してもらえますか)/g, 'を持っていてくださいませんか']] },
    // 702 the tyre is flat.
    { en: /\b(?:tyres?|tires?) (?:is|are|was|were) flat\b/i, cue: /./, not: /^$/, ja: [[/パンクします/g, 'パンクしています'], [/(タイヤ(?:は|が)(?:また)?)(?:平ら|フラット)です/g, '$1パンクしています']] },
    // 703 took the wrong exit / turning.
    { en: /\b(?:took|taken|take) the wrong (?:exit|turning|turn|road)\b/i, cue: /./, not: /^$/, ja: [[/間違った(出口|道|曲がり角)(?:を|に|から)(?:出しました|取りました|出ました|とりました|行きました|進みました|曲がりました)/g, '$1を間違えました']] },
    // 704 the potatoes aren't cooked yet.
    { en: /\b(?:isn't|aren't|not) (?:quite |properly )?cooked\b/i, cue: /./, not: /^$/, ja: [[/(?:調理|料理)されていません/g, '火が通っていません']] },
    // 705 a smell in X.
    { en: /\bsmell in the\b/i, cue: /./, not: /^$/, ja: [[/(キッチン|台所|部屋|浴室|バスルーム|冷蔵庫|車|廊下|地下室|ガレージ)に(?=[^、。]{0,8}(?:匂い|におい|臭い)がし)/g, '$1で']] },
    // 706 open to visitors.
    { en: /\bopen to (?:visitors|the public)\b/i, cue: /./, not: /^$/, ja: [[/(?:訪問者|一般)に(?:開放されます|開放されています|公開されます|公開されています|開いています)/g, '一般公開されています']] },
    // 707 our holiday was too short (a trip).
    { en: /\b(?:our|my|the|your|their) holiday (?:was|is|went)\b/i, cue: /./, not: /\bbank\b/i, ja: [[/休日/g, '休暇']] },
    // 708 nervous about tomorrow.
    { en: /\bnervous about tomorrow\b/i, cue: /./, not: /^$/, ja: [[/明日は(少し|ちょっと|とても)?緊張(?:します|しています)/g, '明日のことで$1緊張しています']] },
    // 709 learning to talk.
    { en: /\blearning to (?:talk|speak)\b/i, cue: /\b(?:baby|toddler|son|daughter|nephew|niece|grandson|granddaughter)\b/i, not: /\b(?:english|french|spanish|japanese|german)\b/i, ja: [[/話すことを(?:学んで|習って|覚えて)います/g, '言葉を覚え始めています']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 710〜717・EL50)。 =====
    // 710 whose turn is it to cook?
    { en: /\bwhose turn is it to\b/i, cue: /./, not: /^$/, ja: [[/^(?:料理人|調理|料理)(?:は|するの(?:は|が))誰の番/, '料理をするのは誰の番'], [/^(?:運転手|ドライバー)は誰の番/, '運転するのは誰の番'], [/^(?:掃除人|清掃|掃除)は誰の番/, '掃除をするのは誰の番']] },
    // 711 can you recommend X?
    { en: /\b(?:can|could) you recommend\b/i, cue: /./, not: /^$/, ja: [[/を(?:お勧め|おすすめ|推薦)(?:することが)?できますか/g, 'を教えてくださいませんか'], [/^(?:良い|いい)(?=[^、。]{1,12}を教えて)/, 'おすすめの']] },
    // 712 the onions are making me cry.
    { en: /\bonions? (?:are|is|always|really)?\s*mak(?:ing|es?) me cry\b/i, cue: /./, not: /^$/, ja: [[/(タマネギ|玉ねぎ|玉葱)(?:は|が)私を泣かせ(?:てい)?ます/g, '$1で涙が出ます']] },
    // 713 good with children.
    { en: /\bgood with (?:children|kids|babies)\b/i, cue: /./, not: /^$/, ja: [[/(子供たち|子供|子ども|赤ちゃん)と(とても|本当に)?仲(?:が)?(?:いい|良い)です/g, '$1の相手が$2上手です'], [/(子供たち|子供|子ども|赤ちゃん)に(とても|本当に)?(?:良い|いい)です/g, '$1の相手が$2上手です']] },
    // 714 my neck is stiff.
    { en: /\b(?:neck|shoulders?|back)(?: is|'s| are| feels?) (?:so |very |really |a bit )?stiff\b/i, cue: /./, not: /^$/, ja: [[/(首|肩|背中)(?:が|は)(?:固い|硬い|堅い|こわばっている)です/g, '$1が凝っています'], [/(首|肩|背中)(?:が|は)(?:硬直して|硬く|固く)(?:なって)?います/g, '$1が凝っています']] },
    // 715 saving up for a holiday.
    { en: /\bsav(?:ing|ed|e) (?:up )?(?:money )?for (?:a|our|my|the) holiday\b/i, cue: /./, not: /^$/, ja: [[/休日のために/g, '旅行のために']] },
    // 716 the handle of a door.
    { en: /\bhandle\b/i, cue: /\b(?:door|drawer|cupboard|window|fridge)\b/i, not: /\b(?:car|bike)\b/i, ja: [[/ハンドル/g, '取っ手']] },
    // 717 could I speak to X?
    { en: /\b(?:could|can|may) i (?:please )?(?:speak|talk) (?:to|with)\b/i, cue: /./, not: /^$/, ja: [[/と(?:話せますか|話すことができますか|話をすることができますか)/g, 'と話をさせてもらえますか']] },
    // ===== 2026-12-10 Claude 判断で追加(glossary-candidates.md 718〜726・EM50)。 =====
    // 718 the eggs are boiling.
    { en: /\b(?:eggs?|potatoes|pasta|vegetables|carrots|noodles)(?: is|'s| are) boiling\b/i, cue: /./, not: /\bboiling (?:hot|over)\b/i, ja: [[/(?:が|は)沸騰しています/g, 'をゆでています']] },
    // 719 make an appointment.
    { en: /\b(?:make|book|cancel|change|need|arrange) (?:an|my|the) appointment\b/i, cue: /./, not: /^$/, ja: [[/約束を(?=し|取|キャンセル|変更)/g, '予約を'], [/約束が(?=必要)/g, '予約が']] },
    // 720 getting a new kitchen.
    { en: /\b(?:getting|having) a new (?:kitchen|bathroom|roof|garage)\b/i, cue: /./, not: /^$/, ja: [[/(新しい(?:キッチン|台所|バスルーム|浴室|屋根|ガレージ))が(?:あります|手に入ります)/g, '$1ができます']] },
    // 721 hanging up his coat.
    { en: /\b(?:hang|hanging|hung|hangs) up (?:his|her|my|your|the|their|our) (?:coat|jacket|clothes|shirt|dress|towel)s?\b/i, cue: /./, not: /^$/, ja: [[/を(?:ぶら下げて|吊るして|つるして)(?=い|くだ|$|。)/g, 'を掛けて'], [/を(?:ぶら下げ|吊るし)ました/g, 'を掛けました']] },
    // 722 a plan for this afternoon in the -ing form.
    { en: /^\s*(?:i'm|we're|i am|we are) (?:cleaning|washing|painting|cooking|baking) [^.]*\b(?:this afternoon|this evening|tonight|tomorrow|on (?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i, cue: /./, not: /\bright now\b/i, ja: [[/して(?:います|いる)(?=[。！]?$)/, 'します'], [/洗っています(?=[。！]?$)/, '洗います'], [/塗っています(?=[。！]?$)/, '塗ります'], [/作っています(?=[。！]?$)/, '作ります'], [/焼いています(?=[。！]?$)/, '焼きます']] },
    // 723 hold my hand, we're crossing the street.
    { en: /,\s*we're crossing the (?:street|road)\b/i, cue: /./, not: /^$/, ja: [[/(?:私たちは)?(通り|道路|道)を渡っています/g, '$1を渡ります'], [/手を握って/g, '手をつないで'], [/私の手をつないで/g, '私と手をつないで']] },
    // 724 my shoelace is undone.
    { en: /\b(?:shoe)?laces?(?: is| are|'s) (?:undone|untied)\b/i, cue: /./, not: /^$/, ja: [[/が(?:外れて|解けて|元に戻されて|緩んで)います/g, 'がほどけています']] },
    // 725 the button fell off / came off.
    { en: /\bbuttons? (?:fell|came|has come|has fallen) off\b/i, cue: /./, not: /^$/, ja: [[/ボタンがシャツから落ちました/g, 'シャツのボタンが取れました'], [/ボタンが(コート|ジャケット|上着|ズボン)から(?:落ちました|外れました)/g, '$1のボタンが取れました']] },
    // 726 the speakers don't work.
    { en: /\b(?:speakers?|headphones|lights?|remote|phone|radio|printer|microphone|doorbell|lift) (?:doesn't|don't|isn't|aren't|does not|do not) work(?:ing)?\b/i, cue: /./, not: /^$/, ja: [[/(スピーカー|ヘッドホン|ヘッドフォン|リモコン|電話|ラジオ|プリンター|マイク)(?:は|が)(?:機能しません|機能していません|働きません)/g, '$1が使えません'], [/(ライト|照明|電気)(?:は|が)(?:機能しません|機能していません|働きません)/g, '$1がつきません']] },
    // 727 the manager: 責任者 (Sho 2026-12-10). Sports teams, bands and titles such as project manager stay as they are.
    { en: /\bmanagers?\b/i, cue: /./, not: /\b(?:team|club|band|football|baseball|project|product|stage|tour)(?:'s)?(?: new| old)? managers?\b/i, ja: [[/マネージャーさん|マネージャー|マネジャー/g, '責任者'], [/責任者を(?:迎えます|取得します|手に入れます|得ます)/g, '責任者を呼んできます']] },
    // 728 moving house to a place.
    { en: /\b(?:thinking (?:of|about)|planning on|dream(?:ing)? of) moving to\b|\b(?:planning|hoping|want|wants) to move to (?:the|a) (?:coast|country|city|sea|countryside|village)\b/i, cue: /./, not: /^$/, ja: [[/移動する(こと|予定|つもり)/g, '引っ越す$1'], [/移動したい/g, '引っ越したい'], [/に移ること/g, 'に引っ越すこと']] },
    // 729 What a lovely X you have!
    { en: /^\s*what (?:an? )?[^.!]+ you have\b/i, cue: /./, not: /^$/, ja: [[/^あなた(?:が|は)持っている(?=なんて)/, ''], [/^なんて([^、。！]+?)を(?:持っているのでしょう|持っているんでしょう|お持ちなのでしょう|持っていますね)/, 'なんて$1でしょう']] },
    // 730 the shop doesn't take cards.
    { en: /\b(?:don't|doesn't|do not|does not) (?:take|accept) (?:credit |debit |bank )?cards?\b/i, cue: /./, not: /^$/, ja: [[/(店|レストラン|カフェ|ホテル|タクシー)(?:は|が)(クレジットカード|カード)を(?:持っていません|取りません|受け取りません|とりません)/g, '$1では$2が使えません'], [/(クレジットカード|カード)を(?:持っていません|取りません|受け取りません|とりません)/g, '$1は使えません']] },
    // 732 move over a little.
    { en: /\b(?:move|moving|shift|shifting|budge) (?:over|up)\b/i, cue: /\ba (?:little|bit)\b|\bplease\b|\bmind\b/i, not: /^$/, ja: [[/(?:引っ越して|移動して|動いて)みませんか/g, '詰めてくれませんか'], [/引っ越して/g, '詰めて']] },
    // 733 ran out of X.
    { en: /\b(?:ran|run|running) out of (?:toilet paper|paper|milk|bread|sugar|coffee|tea|eggs|butter|ink|flour|salt|soap|shampoo|petrol|gas|batteries|rice|water)\b/i, cue: /./, not: /^$/, ja: [[/(ペン|プリンター)(?:が|は)インクを使い果たしました/g, '$1のインクが切れました'], [/プリンター(?:が|は)(?:再び|また)紙を使い果たしました/g, 'プリンターの紙がまた切れました'], [/プリンター(?:が|は)紙を使い果たしました/g, 'プリンターの紙が切れました'], [/を使い果たしました/g, 'を切らしました'], [/を使い果たして/g, 'を切らして']] },
    // 734 did you get my letter?
    { en: /\bdid you (?:get|receive) (?:my|the|our) (?:postcard|letter|message|email|text|note|parcel|package|card|invitation)\b/i, cue: /./, not: /^$/, ja: [[/(ポストカード|絵葉書|手紙|メッセージ|メール|テキスト|メモ|小包|荷物|パッケージ|カード|招待状)(?:を|が)(?:手に入れましたか|入手しましたか|得ましたか|取得しましたか|受け取りましたか)/g, '$1は届きましたか']] },
    // 735 came on by itself.
    { en: /\b(?:came|comes|come|went|goes|turned|switched) (?:on|off) by (?:itself|themselves)\b/i, cue: /./, not: /^$/, ja: [[/それ自体で(?:オンになりました|点灯しました|作動しました)/g, 'ひとりでにつきました'], [/それ自体で(?:オフになりました|消えました)/g, 'ひとりでに消えました'], [/それ自体で/g, 'ひとりでに']] },
    // 736 the neighbours have a new baby.
    { en: /\b(?:have|has|got|had) a new baby\b/i, cue: /./, not: /^$/, ja: [[/(?:私たちの)?(?:隣人|近所の人)(?:たち)?(?:には|は|に)新しい赤ちゃんが(?:います|生まれました|いました)/g, 'お隣に赤ちゃんが生まれました'], [/新しい赤ちゃんがいます/g, '赤ちゃんが生まれました']] },
    // 737 let me hang up your coat.
    { en: /\bhang (?:up )?(?:your|his|her|the) (?:coat|jacket)\b|\bhang (?:your|his|her) (?:coat|jacket) up\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたのために)?(?:あなたの)?(コート|ジャケット|上着)を(?:吊るさ|ぶら下げさ|掛けさ)せて/g, '$1を掛けさせて']] },
    // 738 hurts from digging.
    { en: /\bhurts? from digging\b/i, cue: /./, not: /^$/, ja: [[/^(?:掘って|掘ることで|掘ることから)/, '土を掘ったせいで']] },
    // 739 fell asleep on the train.
    { en: /\bfell asleep (?:on|in|at|during) (?:the|my|a|his|her)\b/i, cue: /./, not: /^$/, ja: [[/眠りにつきました/g, '眠ってしまいました'], [/眠りについた(?=。|$)/g, '眠ってしまった'], [/眠りに落ちました/g, '眠ってしまいました']] },
    // 731 a bare “turn left”: 左折。
    { en: /\bturn (?:left|right)\b/i, cue: /./, not: /^$/, ja: [[/(左折|右折)(?=[。]?$)/, '$1してください']] },
    // 740 it gets dark early in December.
    { en: /\b(?:gets?|getting|got) (?:dark|light|cold) early in (?:january|february|march|april|may|june|july|august|september|october|november|december|winter|summer|autumn|spring)\b/i, cue: /./, not: /^$/, ja: [[/(\d{1,2}月|冬|夏|秋|春)の(?:初め|始め|はじめ|初旬|上旬)(?:に|には)/g, '$1は早く'], [/(\d{1,2}月|冬|夏|秋|春)(?:の早い時期に|初めに|初旬に)/g, '$1は早く']] },
    // 741 do you have any change (coins).
    { en: /\b(?:have|got|need|any|some) (?:any |some |small |the )?change\s*\?|\b(?:have|got) (?:any|some) (?:small )?change\b(?! (?:to|in|of clothes)\b)/i, cue: /./, not: /^$/, ja: [[/何か(?:の)?(?:変化|変更)(?:は|が)/g, '小銭は'], [/(?:変化|変更)(?:は|が)ありますか/g, '小銭はありますか'], [/(?:変化|変更)を持っていますか/g, '小銭を持っていますか']] },
    // 742 got a job at X.
    { en: /\b(?:got|has got|found|gets|has found) a (?:new )?job (?:at|in|with)\b/i, cue: /./, not: /^$/, ja: [[/で仕事をしました/g, 'で働くことになりました'], [/で仕事をした(?=。|$)/g, 'で働くことになった'], [/で仕事を得(?:ました|た)(?=。|$)/g, 'で働くことになりました']] },
    // 743 a sailor.
    { en: /\bsailors?\b/i, cue: /./, not: /\bsailor (?:suit|uniform|moon|collar|hat)\b/i, ja: [[/セーラー(?!服)/g, '船乗り']] },
    // 745 cut her finger on the glass.
    { en: /\bcut (?:my|his|her|your) (?:finger|hand|foot|thumb|knee|leg|arm) on\b/i, cue: /./, not: /^$/, ja: [[/(ガラス|缶|ナイフ|紙|貝殻|石)の上で/g, '$1で']] },
    // 746 a packet of food.
    { en: /\bpackets?\b/i, cue: /./, not: /\b(?:data|network|ip|tcp|loss)\b/i, ja: [[/パケット/g, '袋']] },
    // 747 saving the last piece for you.
    { en: /\b(?:saving|saved|save) (?:you )?(?:the last|a|some|the) (?:piece|slice|bit|seat|biscuit)\b/i, cue: /./, not: /^$/, ja: [[/最後のピースを保存(?:します|しています)/g, '最後の一切れを取っておきます'], [/最後のピース/g, '最後の一切れ'], [/を保存しています/g, 'を取っておいています'], [/を保存します/g, 'を取っておきます'], [/を保存しました/g, 'を取っておきました']] },
    // 748 the doctor will see you now.
    { en: /\b(?:doctor|dentist|nurse) will see you\b/i, cue: /./, not: /^$/, ja: [[/(?:医者|医師|先生)(?:が|は)(?:今)?(?:すぐに)?(?:あなたに|あなたと)会います/g, '先生の診察の番です'], [/歯医者(?:が|は)(?:今)?(?:あなたに|あなたと)会います/g, '歯医者さんの診察の番です']] },
    // 749 my umbrella blew inside out.
    { en: /\b(?:blew|blown|turned|turn) inside out\b/i, cue: /\bumbrella\b/i, not: /^$/, ja: [[/傘(?:が|は)(?:裏返しに)(?:吹き飛ばされました|吹かれました|吹きました|なりました)/g, '傘が風で裏返りました']] },
    // 750 are these seats taken?
    { en: /\b(?:is|are) (?:this|that|these|those) (?:seats?|chairs?|places?|tables?) taken\b/i, cue: /./, not: /^$/, ja: [[/(?:これらの|この)(席|椅子|テーブル|座席)(?:は|が)(?:取られていますか|取られましたか|占領されていますか|撮影されていますか)/g, 'この$1は誰か使っていますか']] },
    // 751 we missed the beginning of the film.
    { en: /\bmissed the (?:beginning|start|end) of\b/i, cue: /./, not: /^$/, ja: [[/見逃していました/g, '見逃しました']] },
    // 752 wipe your feet before you come in.
    { en: /\bwipe your feet\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?足を拭/g, '靴の泥を拭']] },
    // 753 the apples are from our own tree.
    { en: /\bfrom (?:our|my) (?:own )?(?:tree|garden)\b/i, cue: /./, not: /^$/, ja: [[/(?:は|が)(?:私たち自身の|私自身の|私たちの|私の)木から(?:のもの)?です/g, 'はうちの木で採れたものです'], [/(?:は|が)(?:私たち自身の|私自身の|私たちの|私の)庭から(?:のもの)?です/g, 'はうちの庭で採れたものです']] },
    // 754 the restaurant was almost empty.
    { en: /\b(?:restaurant|cafe|café|cinema|bus|train|shop|beach|museum|pub|theatre) (?:was|is) (?:almost|nearly) empty\b/i, cue: /./, not: /^$/, ja: [[/ほとんど空(?=です|でした|だ)/g, 'ほとんどがらがら'], [/ほとんどがらがら/g, 'がらがら']] },
    // 755 I can't open this X.
    { en: /\bcan(?:'t|not) open (?:this|the|my|that)\b/i, cue: /./, not: /^$/, ja: [[/を開けません/g, 'が開けられません'], [/を開けない(?=。|$)/g, 'が開けられない']] },
    // 756 the water is freezing.
    { en: /\b(?:water|sea|pool|lake|shower|river|bath)\b[^.,]*(?: is|'s| was) (?:absolutely |really )?freezing\b/i, cue: /./, not: /\bfreezing over\b/i, ja: [[/(?:凍っています|凍ります|凍りついています|凍えています)/g, 'すごく冷たいです'], [/凍っていました/g, 'すごく冷たかったです']] },
    // 757 my car is at the garage (the repair shop).
    { en: /\bcar(?: is|'s| was|'s still| is still) (?:at|in for repairs at) the garage\b/i, cue: /./, not: /^$/, ja: [[/車(?:は|が)(まだ)?ガレージに(?:あります|います)/g, '車は$1修理工場にあります'], [/車(?:は|が)(まだ)?ガレージにありました/g, '車は$1修理工場にありました']] },
    // 758 meeting a friend for coffee / lunch.
    { en: /\bmeet(?:ing)? (?:a|my|some|an old) friends? for (?:coffee|a coffee|lunch|dinner|a drink)\b/i, cue: /./, not: /^$/, ja: [[/(友達|友人)とコーヒーを飲みに会(?:っています|います)/g, '$1とコーヒーを飲みに行きます'], [/(昼食|夕食|ランチ|ディナー|コーヒー)のために(友達|友人)(?:と|に)会(?:っています|います)/g, '$2と$1に行きます']] },
    // 759 wore X to the party.
    { en: /\bwore [^.]+ to the (?:party|wedding|dance|ball|dinner)\b/i, cue: /./, not: /^$/, ja: [[/(パーティー|結婚式|ダンス|舞踏会|夕食会)に([^。、]+?)を着ていました/g, '$1に$2を着て行きました'], [/(パーティー|結婚式|ダンス|舞踏会|夕食会)に([^。、]+?)を着ていた(?=。|$)/g, '$1に$2を着て行った']] },
    // 760 asleep in my hat.
    { en: /\basleep (?:in|inside)\b/i, cue: /./, not: /^$/, ja: [[/の中に眠って/g, 'の中で眠って'], [/(帽子)をかぶって眠って/g, '$1の中で眠って']] },
    // 761 thanks for giving me a lift.
    { en: /\b(?:give|gave|giving) (?:me|us) a (?:lift|ride)\b/i, cue: /./, not: /^$/, ja: [[/(?:エレベーター|リフト|乗り物)を(?:くれて|与えてくれて|してくれて|くださって)/g, '車で送ってくれて']] },
    // 762 the milk is off.
    { en: /\b(?:milk|cream|meat|fish|chicken|yogh?urt|butter|cheese|ham)(?: is|'s| was| smells| tastes) off\b/i, cue: /./, not: /^$/, ja: [[/(牛乳|ミルク|クリーム|肉|魚|鶏肉|ヨーグルト|バター|チーズ|ハム)(は|が)(?:切れています|切れています|オフです|外れています)/g, '$1$2傷んでいます'], [/(牛乳|ミルク|クリーム|肉|魚|鶏肉|ヨーグルト|バター|チーズ|ハム)(は|が)(?:切れている|オフだ|外れている)/g, '$1$2傷んでいる']] },
    // 763 for once.
    { en: /\bfor once\b/i, cue: /./, not: /^$/, ja: [[/(は|が)(?:一度|一度だけ|一回)(?=時間通り|定刻)/g, '$1珍しく'], [/^(?:一度|一度だけ)(?:は)?、/, '珍しく、']] },
    // 764 is making X tonight (a plan).
    { en: /\b(?:husband|wife|mum|mom|dad|brother|sister|son|daughter|he|she)(?: is|'s) (?:making|cooking|baking) [^.,]*\b(?:tonight|tomorrow|this evening|on (?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i, cue: /./, not: /\bright now\b/i, ja: [[/作っています(?=[。！]?$)/, '作ります'], [/焼いています(?=[。！]?$)/, '焼きます'], [/料理しています(?=[。！]?$)/, '料理します']] },
    // 765 my legs are tired from X.
    { en: /\b(?:legs|feet|arms|eyes)(?: are|'re) tired\b/i, cue: /./, not: /^$/, ja: [[/(足|脚|腕|目)(が|は)疲れます/g, '$1$2疲れています'], [/^登り(?:で|から)/, '山登りで']] },
    // 766 the small print.
    { en: /\bthe small print\b/i, cue: /./, not: /^$/, ja: [[/小さな(?:活字|印刷物|印刷|プリント)/g, '小さい字']] },
    // 767 knocked over the plant (a pot).
    { en: /\bknock(?:ed|s|ing)? (?:over the|the) (?:house)?plants?\b/i, cue: /./, not: /^$/, ja: [[/植物を(倒|ひっくり返|ノック)/g, '鉢植えを$1']] },
    // 768 your room is ready.
    { en: /\byour (?:room|table)(?: is|'s) ready\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの|お)?(部屋|テーブル|席)(?:は|の|が)準備ができ(?:ています|ました)/g, '$1の用意ができました']] },
    // 769 sheets on a bed or a washing line.
    { en: /\b(?:bed ?)?sheets\b/i, cue: /\b(?:damp|wet|dry|clean|fresh|bed|wash|washing|washed|iron|ironed|ironing|change|changed|line|cotton|pillow\w*|blankets?)\b/i, not: /\b(?:paper|baking|metal|steel|music|answer|work|spread|plastic)\b/i, ja: [[/シート(?=[はがをも])/g, 'シーツ']] },
    // 770 my other sock (one of a pair).
    { en: /\b(?:my|your|his|her|the) other (?:sock|shoe|glove|boot|slipper|earring|mitten|sandal)\b/i, cue: /./, not: /^$/, ja: [[/(?:他の|別の|もう一つの|もう1つの|もう一方の)(靴下|靴|手袋|ブーツ|長靴|スリッパ|イヤリング|ミトン|サンダル)/g, 'もう片方の$1']] },
    // 771 walk home.
    { en: /\b(?:walk|walked|walking|walks) (?:back )?home\b/i, cue: /./, not: /^$/, ja: [[/(^|[^て])(家|家まで)(に|へ)?帰(?=ら|り|る|っ|ろ)/g, (m, a, b, c) => a + '歩いて' + (b === '家まで' ? '家まで' : '家' + (c || 'に')) + '帰']] },
    // 772 you were right about X.
    { en: /\byou(?:'re| were| are) right about (?:the|this|that|him|her|them|it)\b/i, cue: /./, not: /^$/, ja: [[/^あなたは([^、。]+?)(?:について|に関して)(?:は)?正しかった(?:です|と思います)?(?=[。！]?$)/, '$1のことは、あなたの言うとおりでした'], [/^あなたは([^、。]+?)(?:について|に関して)(?:は)?正しいです(?=[。！]?$)/, '$1のことは、あなたの言うとおりです']] },
    // 773 ice on your knee.
    { en: /\b(?:put|hold) (?:some |an? |the )?ice(?: pack)? on (?:your|it|that|the)\b/i, cue: /./, not: /^$/, ja: [[/(ひざ|膝|足首|足|手首|肩|頭|目|ひじ|肘)(?:の上)?に氷を置(?:いて|きます)/g, (m, a) => a + 'を氷で冷やし' + (/きます$/.test(m) ? 'ます' : 'て')]] },
    // 774 can you hear the sea?
    { en: /\bhear the (?:sea|ocean|river|rain|wind)\b/i, cue: /./, not: /^$/, ja: [[/(^|[、。])(海|川|雨|風)が聞こえ/g, (m, a, b) => a + b + 'の音が聞こえ']] },
    // 775 turn off the iron.
    { en: /\bturn(?:ed)? (?:off the iron|the iron off)\b/i, cue: /./, not: /^$/, ja: [[/アイロンを止め(?=ま|た|て)/g, 'アイロンを切り'], [/アイロンを切り(?=た|て)/g, 'アイロンを切っ']] },
    // 776 have you been waiting long?
    { en: /\bhave you been waiting (?:long|for long)\b/i, cue: /./, not: /^$/, ja: [[/(?:ずっと|長い間|長く|長らく|長いこと)待って(?:いました|います)か/g, '長く待ちましたか']] },
    // 777 X was very helpful.
    { en: /\b(?:was|were|is|are) (?:very |really |so |extremely )?helpful\b/i, cue: /\b(?:assistant|staff|waiter|waitress|driver|nurse|doctor|guide|receptionist|man|woman|lady|officer|teacher|librarian|clerk|neighbours?)\b/i, not: /^$/, ja: [[/(は|が)(とても|本当に)?助かりました/g, '$1$2親切でした'], [/(は|が)(とても|本当に)?(?:役に立ちました|役立ちました)/g, '$1$2親切でした']] },
    // 778 can you peel / chop / wash X? (a request)
    { en: /^\s*(?:can|could|will|would) you (?:please )?peel\b/i, cue: /./, not: /^$/, ja: [[/(じゃがいも|ジャガイモ|にんじん|ニンジン|りんご|リンゴ|玉ねぎ|みかん|オレンジ)(?:は|が|の|を)?皮を(?:むくことができますか|むけますか|剥けますか|むいてもらえますか)/g, '$1の皮をむいてくれませんか']] },
    // 779 we're full tonight (a restaurant or a hotel).
    { en: /\b(?:afraid|sorry),? (?:but )?we(?:'re| are) (?:completely |fully )?(?:full|booked)\b/i, cue: /./, not: /^$/, ja: [[/(?:私たちは)?お腹(?:が)?(?:いっぱい|一杯)(?:です|だ)/g, 'あいにく満席です'], [/あいにく、?あいにく/g, 'あいにく']] },
    // 780 turn off your phone.
    { en: /\b(?:turn|switch) (?:off (?:your|the|all) (?:mobile )?phones?|(?:your|the) phone off)\b/i, cue: /./, not: /^$/, ja: [[/(電話|携帯電話|携帯|スマホ)を(?:消して|切って|オフにして)/g, '$1の電源を切って']] },
    // 781 having fish for dinner (tonight's plan).
    { en: /^\s*(?:we're|we are|i'm|i am) having [^.,]+ for (?:dinner|lunch|tea|supper)(?: tonight| today)?\s*[.!]?\s*$/i, cue: /./, not: /^$/, ja: [[/(夕食|昼食|夕飯|昼ごはん|晩ごはん)に([^、。]+?)を食べています/g, '$1は$2です'], [/^私たちは(夕食|昼食|夕飯)は/, '$1は'], [/^私たちの?は?(夕食|昼食)は/, '$1は']] },
    // 782 out of paper.
    { en: /\b(?:printer|copier|photocopier)\b[^.]*\bout of paper\b/i, cue: /./, not: /^$/, ja: [[/(プリンター|コピー機)(?:が|は)(?:紙切れです|用紙切れです|紙がありません)/g, '$1の紙が切れています']] },
    // 783 put your coat in the hall (of a house).
    { en: /\b(?:coat|coats|jacket|shoes|boots|umbrella|bag)s?\b[^.]*\bin the hall(?:way)?\b/i, cue: /./, not: /\b(?:concert|school|village|town|sports) hall\b/i, ja: [[/ホールに(?:入れました|置きました|入れておきました)/g, '玄関に置きました'], [/ホールに(?=あります|あり|ある)/g, '玄関に']] },
    // 784 please come in.
    { en: /\bplease come in\b|\bcome in,? please\b|\bdo come in\b/i, cue: /./, not: /^$/, ja: [[/(^|、|どうぞ)来てください/g, '$1中へ入ってください']] },
    // 785 you look great in that coat.
    { en: /\byou look (?:really |so )?(?:great|good|lovely|nice|beautiful|wonderful|smart) in (?:that|this|your) (?:new )?(?:coat|dress|hat|jacket|shirt|suit|jumper|scarf|skirt|colour)\b/i, cue: /./, not: /^$/, ja: [[/^あなたは(その|この|あの)(新しい)?(コート|ドレス|帽子|ジャケット|シャツ|スーツ|セーター|スカーフ|スカート|色)(?:で|を着て|を着ると|では)(?:、)?(とても|本当に)?(?:よく見えます|素敵に見えます|素晴らしく見えます|素敵です|きれいに見えます|美しく見えます|素晴らしいです)/, '$1$2$3がとても似合っています']] },
    // 786 the honey comes from a local farm.
    { en: /\b(?:honey|milk|eggs?|cheese|vegetables|fruit|apples|meat|potatoes) comes? from\b/i, cue: /\bfarm|garden|village|valley\b/i, not: /^$/, ja: [[/から来(?:ています|ます)/g, 'のものです']] },
    // 787 celebrated with a bottle of wine.
    { en: /\bwith a bottle of (?:wine|champagne)\b/i, cue: /\bcelebrat/i, not: /^$/, ja: [[/(ワイン|シャンパン)の(?:ボトル|瓶)で(?:お)?祝い(ました|ます)/g, '$1を1本開けてお祝いし$2']] },
    // 788 the fire kept us warm.
    { en: /\bkept (?:us|me|them) warm\b/i, cue: /./, not: /^$/, ja: [[/(火|たき火|焚き火|暖炉)(?:は|が)(?:私たち|私|彼ら)を暖かく(?:しました|してくれました|保ちました|保ってくれました)/g, '$1のおかげで暖かかったです']] },
    // 789 your change (coins given back).
    { en: /\b(?:your|my|his|her|the) change\b/i, cue: /\b(?:forgot|forgotten|here's|here is|keep|left|count|give|gave|take)\b/i, not: /\b(?:change of|of address|the change in|climate)\b/i, ja: [[/(?:変更|変化|チェンジ)(?=を|は|が|です)/g, 'おつり']] },
    // 790 the flowers are dead.
    { en: /\b(?:flowers?|plants?|roses?|tulips?|tree|leaves|grass|lavender|basil)\b[^.,]*\b(?:is|are|was|were|died|has died) ?(?:dead|dying)?\b/i, cue: /\b(?:dead|dying|died)\b/i, not: /^$/, ja: [[/死んでいます/g, '枯れています'], [/死んでいました/g, '枯れていました'], [/死んでしまいました/g, '枯れてしまいました'], [/死にました/g, '枯れました'], [/死んだ(?=。|$)/g, '枯れた'], [/死んでいる/g, '枯れている'], [/死にかけて/g, '枯れかけて']] },
    // 791 the path through the woods is shorter.
    { en: /\b(?:path|road|way|route|walk)\b[^.,]* is (?:shorter|quicker)\b/i, cue: /./, not: /\bthan\b/i, ja: [[/(道|道路|ルート|道のり)(は|が)短い(?:です)?(?=。|$)/g, '$1のほうが近いです']] },
    // 792 he gave me his seat.
    { en: /\b(?:gave|give|offered) (?:me|her|him|us|up) (?:his|her|their|my) seat\b/i, cue: /./, not: /^$/, ja: [[/バスの席をくれました/g, 'バスで席を譲ってくれました'], [/席をくれました/g, '席を譲ってくれました'], [/席を(?:あげました|与えました)/g, '席を譲りました']] },
    // 793 staying with us.
    { en: /\bstaying with (?:us|me)\b/i, cue: /./, not: /^$/, ja: [[/(?:私たち|私)と一緒に(?:います|滞在しています)/g, 'うちに泊まっています'], [/(?:私たち|私)と滞在しています/g, 'うちに泊まっています'], [/(?:私たち|私)の(?:家|ところ)に滞在しています/g, 'うちに泊まっています']] },
    // 794 don't eat all the biscuits.
    { en: /\bdon't (?:eat|drink|use|take) all (?:of )?(?:the|my|our)\b/i, cue: /./, not: /^$/, ja: [[/^(?:すべての|全ての|全部の)([^、。]+?)を(食べ|飲ま|飲み|使わ|取ら)ないで/g, (m, a, b) => a + 'を全部' + b + 'ないで']] },
    // 795 a picnic by the river.
    { en: /\bby the (?:river|lake|sea|canal|stream)\b/i, cue: /\b(?:picnic|lunch|walk|walked|sat|sit|camp|camped)\b/i, not: /^$/, ja: [[/(^|[、はが])(川|湖|海|運河|小川)で(?=ピクニック|昼食|キャンプ)/g, '$1$2のほとりで'], [/海のほとりで/g, '海辺で']] },
    // 796 the soup is getting cold.
    { en: /\b(?:soup|tea|coffee|dinner|food|lunch|breakfast|supper|pizza)(?: is|'s) getting cold\b/i, cue: /./, not: /^$/, ja: [[/(?:が|は)冷めています/g, 'が冷めてきています'], [/(?:が|は)(?:冷たくなっています|寒くなっています)/g, 'が冷めてきています']] },
    // 797 a jumper that shrank or is in the wash: the knitted one (EU18: the approved default gave ジャンパースカート).
    { en: /\bjumpers?\b/i, cue: /\b(?:shrank|shrunk|shrink|in the wash|washed|itchy|sleeves?|moths?|cosy|borrow)\b/i, not: /\bjumper (?:cables?|leads?)\b/i, ja: [[/ジャンパースカート|ジャンパー/g, 'セーター'], [/ウォッシュで縮/g, '洗濯で縮']] },
    { en: /\b(?:shrank|shrunk) in the wash\b/i, cue: /./, not: /^$/, ja: [[/ウォッシュで縮/g, '洗濯で縮'], [/洗浄で縮/g, '洗濯で縮']] },
    // 798 I'll have the same as you (ordering).
    { en: /^\s*(?:i'll|i will|i'd like to|we'll) have the same\b/i, cue: /./, not: /^$/, ja: [[/^私も(?:あなたと)?同じです/, '私もあなたと同じものにします'], [/^(?:私は)?(?:あなたと)?同じもの(?:を(?:食べます|持ちます|いただきます)|です)/, '私も同じものにします']] },
    // 799 you can keep the change.
    { en: /\bkeep the change\b/i, cue: /./, not: /^$/, ja: [[/(?:変更|変化|おつり|お釣り)(?:を|は)(?:保持できます|保つことができます|保持することができます|キープできます|持っていてもいいです)/g, 'おつりは取っておいてください'], [/(?:変更|変化)を(?:保持して|保って|維持して)/g, 'おつりは取っておいて']] },
    // 800 we're out of coffee.
    { en: /\b(?:we're|we are|i'm|i am) (?:all )?out of (?:coffee|tea|milk|bread|sugar|eggs|butter|flour|salt|soap|rice|toilet paper)\b/i, cue: /./, not: /^$/, ja: [[/^(?:私たちは|私は)?(コーヒー|お茶|紅茶|牛乳|ミルク|パン|砂糖|卵|バター|小麦粉|塩|石鹸|お米|米|トイレットペーパー)(?:を使い果たしています|を使い果たしました|が切れています|がありません|を切らしています|不足です)/, '$1がなくなりました']] },
    // 801 wearing a ring.
    { en: /\b(?:wear|wears|wearing|wore) [^.,]*\b(?:ring|watch|necklace|earrings|bracelet)\b/i, cue: /./, not: /^$/, ja: [[/(指輪|時計|腕時計|ネックレス|イヤリング|ブレスレット)を(?:着て|着用して|身に着けて)/g, '$1をつけて'], [/(指輪|時計|腕時計|ネックレス|イヤリング|ブレスレット)を着ました/g, '$1をつけました']] },
    // 802 the hotel lost our booking.
    { en: /\blost (?:our|my|the) (?:booking|reservation)\b/i, cue: /./, not: /^$/, ja: [[/ホテル(?:は|が)(?:私たちの|私の)?予約を失いました/g, 'ホテルの手違いで予約が消えていました']] },
    // 803 carrying a rucksack.
    { en: /\b(?:carrying|carries|carried) [^.,]*\b(?:rucksack|backpack)\b/i, cue: /./, not: /^$/, ja: [[/(リュックサック|リュック|バックパック)を(?:持って|運んで)/g, '$1を背負って']] },
    // 804 the sun is going down.
    { en: /\bsun(?: is|'s) (?:going down|setting)\b/i, cue: /./, not: /^$/, ja: [[/太陽が沈みます/g, '日が沈みかけています'], [/太陽が沈む(?=。|$)/g, '日が沈みかけています'], [/太陽が沈んでいます/g, '日が沈みかけています']] },
    // 805 don't wake your father.
    { en: /\bdon't wake (?:up )?your (?:father|mother|dad|mum|mom)\b/i, cue: /./, not: /^$/, ja: [[/(^|[、。]|あなたの)父を/g, '$1お父さんを'], [/(^|[、。]|あなたの)母を/g, '$1お母さんを']] },
    // 806 where shall I put X?
    { en: /^\s*where shall (?:i|we) (?:put|leave|hang)\b/i, cue: /./, not: /^$/, ja: [[/どこに置(?:く|きます)(?:か)?([？?])/g, 'どこに置けばいいですか$1'], [/どこに置けばいいですか([？?]).*/, 'どこに置けばいいですか$1']] },
    // 807 congratulations: をめでとう is a slip of the draft (L46).
    { en: /\bcongratulations\b|\bwell done\b|\bhappy\b/i, cue: /./, not: /^$/, ja: [[/をめでとう/g, 'おめでとう']] },
    // 808 my brother (one person): 兄弟 reads as “brothers”. The machine translation itself picks 兄 most of the time.
    { en: /\bmy brother\b(?!-in-law|s\b)/i, cue: /./, not: /\bbrothers\b|\bbrother and\b|\band (?:my )?(?:sister|brother)\b|\b(?:younger|little|baby) brother\b/i, ja: [[/私の兄弟(?=[はがをもにとの、でだ])/g, '私の兄'], [/(^|[、。はが])兄弟(?=[はがをもにとのだで])/g, '$1兄']] },
    // 809 stop for a break.
    { en: /\bstop for a (?:break|rest|coffee|drink|bite|snack)\b/i, cue: /./, not: /^$/, ja: [[/(?:ちょっと|少し)?(?:立ち止まり|止まり)ましょう/g, 'ちょっと休憩しましょう'], [/休憩のために(?:ちょっと)?休憩しましょう/g, 'ちょっと休憩しましょう']] },
    // 810 what's for dinner?
    { en: /\bwhat(?:'s| is) for (?:dinner|lunch|breakfast|supper)\s*\?/i, cue: /./, not: /^$/, ja: [[/(夕飯|夕食|晩ごはん|晩御飯|昼食|昼ごはん|お昼|朝食|朝ごはん)(?:は)?何に(?:する|しますか)(?:の)?([？?])/g, '$1は何ですか$2']] },
    // 811 an argument (a quarrel).
    { en: /\b(?:had|having|have) (?:an|a big|a terrible|another) argument\b/i, cue: /./, not: /^$/, ja: [[/お金について議論し/g, 'お金のことで言い争いをし'], [/(と|は|が)([^、。]{0,8})議論をし/g, '$1$2言い争いをし'], [/について議論し/g, 'のことで言い争いをし'], [/議論しました/g, '言い争いをしました']] },
    // 812 afraid of flying.
    { en: /\b(?:afraid|scared|frightened) of flying\b/i, cue: /./, not: /^$/, ja: [[/(彼女|彼)は(?:飛ぶの|飛ぶこと|飛行)が怖い(?:です)?/g, '$1は飛行機に乗るのを怖がっています'], [/(?:飛ぶの|飛ぶこと|飛行)が怖/g, '飛行機に乗るのが怖'], [/飛ぶことを恐れて/g, '飛行機に乗るのを怖がって']] },
    // 813 never seen so much X.
    { en: /\bnever seen so (?:much|many)\b/i, cue: /./, not: /^$/, ja: [[/こんなに(雪|雨|水|お金|食べ物|人|星|本)(は|を)見たこと/g, 'こんなにたくさんの$1$2見たこと']] },
    // 814 the shop opens again in March.
    { en: /\b(?:opens?|opening) again\b/i, cue: /./, not: /^$/, ja: [[/(?:が|は)(?:オープンします|開きます)/g, 'がまた開きます'], [/またがまた/g, 'がまた']] },
    // 815 your coffee is ready.
    { en: /\byour (?:coffee|tea|breakfast|lunch|dinner|order|taxi|soup|food)(?: is|'s) ready\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?(コーヒー|お茶|紅茶|朝食|昼食|夕食|スープ|食事|料理)(?:は|の|が)準備ができ(?:ています|ました)/g, '$1ができました']] },
    // 816 too early to have lunch.
    { en: /\btoo early (?:to|for)\b/i, cue: /./, not: /^$/, ja: [[/のは時期尚早/g, 'にはまだ早い'], [/には時期尚早/g, 'にはまだ早い'], [/時期尚早/g, 'まだ早い'], [/早いでした/g, '早かったです']] },
    // 817 first day at work.
    { en: /\bfirst day (?:at|of) (?:your |the |my )?(?:new )?(?:work|job|school)\b/i, cue: /./, not: /^$/, ja: [[/(仕事|学校)(?:で)?の(?:最初の日|初日)/g, (m, a) => a + 'の初日']] },
    // 818 put her hair up.
    { en: /\b(?:put|puts|putting) (?:her|my|your) hair up\b/i, cue: /./, not: /^$/, ja: [[/髪を上げました/g, '髪をまとめました'], [/髪を上げた/g, '髪をまとめた'], [/髪を上げて/g, '髪をまとめて']] },
    // 819 the waves are huge.
    { en: /\bwaves? (?:is|are|was|were) (?:huge|enormous|massive)\b/i, cue: /./, not: /^$/, ja: [[/(波)(は|が)巨大(?:です)/g, '$1$2とても高いです'], [/(波)(は|が)巨大でした/g, '$1$2とても高かったです']] },
    // 820 the candles make the room cosy.
    { en: /\bmakes? (?:the|this|our|my) (?:room|house|flat|place|kitchen) (?:feel |look )?(?:so |very |really )?(?:cosy|cozy)\b/i, cue: /./, not: /^$/, ja: [[/(ろうそく|キャンドル|ランプ|カーテン|火|暖炉)(?:が|は)(部屋|家|台所|キッチン)を居心地(?:の良い|のいい|の良|よい|良い)(?:もの)?に?(?:します|く(?:します)?)/g, '$1のおかげで$2の居心地がいいです']] },
    // 821 can I help you with X? (an offer, drafted as a request)
    { en: /\b(?:can|could|may|shall) (?:i|we) help you (?:with|carry|find)\b/i, cue: /./, not: /^$/, ja: [[/(?:それらの|その|あの)?(バッグ|荷物|袋|カバン|かばん|スーツケース|箱)を手伝って(?:もらえますか|くれますか|くれませんか|いただけますか|くださいませんか)/g, '$1を運ぶのを手伝いましょうか'], [/手伝って(?:もらえますか|くれますか|くれませんか|いただけますか|くださいませんか)/g, '手伝いましょうか']] },
    // 822 expecting guests.
    { en: /\bexpecting (?:guests|visitors|company|friends|a guest|a visitor)\b/i, cue: /./, not: /^$/, ja: [[/(\d{1,2}時)(?:から)?(?:の|に)(?:ゲスト|お客様|お客さん|来客|訪問者)を(?:期待して|待って|予定して|迎えて)います/g, '$1にお客さんが来ます'], [/(?:ゲスト|お客様|お客さん|来客|訪問者)を(?:期待して|予定して)います/g, 'お客さんが来る予定です']] },
    // 823 do you take sugar (in tea or coffee)?
    { en: /\bdo you take (?:sugar|milk)\b/i, cue: /./, not: /^$/, ja: [[/(砂糖|牛乳|ミルク)(?:を|は)(?:取る|摂る|とる|取りますか|摂りますか|とりますか|飲みますか)/g, '$1は入れますか']] },
    // 824 get a stain out.
    { en: /\bget (?:this|the|that|these) (?:\w+ )?stains? out\b/i, cue: /./, not: /^$/, ja: [[/(染み|シミ|しみ|汚れ)(?:は|を|が)(?:出せません|取り出せません|出すことができません|外に出せません)/g, '$1が落とせません']] },
    // 825 the shoes don't fit any more.
    { en: /\b(?:shoes?|boots?|trousers|jeans|dress|coat|jacket|shirt|clothes|gloves|uniform)\b[^.,]* (?:don't|doesn't|do not|does not|didn't) fit\b/i, cue: /./, not: /^$/, ja: [[/収まりません/g, '合いません'], [/収まらない/g, '合わない'], [/フィットしません/g, '合いません']] },
    // 826 raining too hard to go out.
    { en: /\b(?:raining|snowing) too (?:hard|heavily|much) to\b/i, cue: /./, not: /^$/, ja: [[/^(?:外に出る|外出する|出かける)(?:の|に)は(雨|雪)が(?:強|激し|ひど)すぎます/, '$1がひどくて出かけられません'], [/^(雨|雪)が(?:強|激し|ひど)すぎて(?:外に)?出られません/, '$1がひどくて出かけられません']] },
    // 827 why are you whispering?
    { en: /^\s*why are you (?:whispering|crying|smiling|shouting|running|hiding|laughing|waiting|standing)\b/i, cue: /./, not: /^$/, ja: [[/ささやきますか/g, 'ささやいているのですか'], [/泣きますか/g, '泣いているのですか'], [/笑いますか/g, '笑っているのですか'], [/叫びますか/g, '叫んでいるのですか'], [/走りますか/g, '走っているのですか']] },
    // 828 a hand with this.
    { en: /\bgive me a hand with (?:this|that|these|it)\b/i, cue: /./, not: /^$/, ja: [[/(これ|それ|あれ)で手を貸して/g, '$1を手伝って']] },
    // 829 took a boat around the island.
    { en: /\btook a (?:boat|ferry|boat trip) (?:a)?round the (?:island|lake|bay|harbour)\b/i, cue: /./, not: /^$/, ja: [[/(島|湖|湾|港)の周りをボートに乗りました/g, 'ボートで$1を一周しました'], [/(島|湖|湾|港)の周りをボートに乗った/g, 'ボートで$1を一周した']] },
    // 830 the lock is stiff.
    { en: /\block (?:is|was) (?:a bit |very |really )?(?:stiff|stuck|broken)\b/i, cue: /./, not: /^$/, ja: [[/ロック(?=が|は)/g, '鍵'], [/鍵(が|は)(?:固い|硬い)(?:です)?/g, '鍵$1固くて回しにくいです']] },
    // 831 in the study (a room).
    { en: /\bin (?:the|my|his|her|our) study\b/i, cue: /\b(?:bed|desk|sofa|lamp|window|books?|chair|fire|sitting|is|are|left)\b/i, not: /\b(?:participants?|patients|results?|found|university|case study|published)\b/i, ja: [[/研究(?:の中)?(?:では|で|に|には|室に|室には)(?=[^、。]*(?:あり|い(?:ます|る)|ベッド))/g, '書斎に'], [/研究(?=に|で)/g, '書斎']] },
    // 832 is it far to X?
    { en: /^\s*is it (?:very )?far to\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]+?)に(?:は)?遠い/, '$1まで遠い']] },
    // 833 hung the washing outside.
    { en: /\b(?:hang|hung|hanging|hangs)(?: out)? (?:the|my|our|your) (?:washing|laundry|sheets|clothes)\b/i, cue: /./, not: /^$/, ja: [[/外で(洗濯物|服|シーツ)を(?:掛け|かけ|吊るし|ぶら下げ)/g, '外に$1を干し'], [/(洗濯物|服|シーツ)を(外に)?(?:掛け|かけ|吊るし|ぶら下げ)/g, (m, a, b) => a + 'を' + (b || '') + '干し']] },
    // 834 a battery for a watch or a torch.
    { en: /\bbatter(?:y|ies)\b/i, cue: /\b(?:watch|clock|torch|remote|radio|smoke alarm|doorbell|toy)\b/i, not: /^$/, ja: [[/バッテリー/g, '電池']] },
    // 835 too dark for reading.
    { en: /\btoo dark (?:for reading|to read)\b/i, cue: /./, not: /^$/, ja: [[/暗すぎて読むことができません/g, '暗すぎて本が読めません'], [/暗すぎて読めません/g, '暗すぎて本が読めません'], [/読書には暗すぎます/g, '暗すぎて本が読めません']] },
    // 836 the bread was baked this morning.
    { en: /\b(?:bread|cake|rolls|pie|biscuits) (?:was|were) baked\b/i, cue: /./, not: /\bby\b/i, ja: [[/^(パン|ケーキ|パイ|ビスケット|ロールパン)は([^、。]*?)焼きました/, '$1は$2焼いたものです'], [/^(パン|ケーキ|パイ|ビスケット|ロールパン)は([^、。]*?)焼かれました/, '$1は$2焼いたものです']] },
    // 837 the heavy one.
    { en: /\bcarry the heavy one\b/i, cue: /./, not: /^$/, ja: [[/重いもの/g, '重いほう']] },
    // 838 have a safe journey.
    { en: /\bhave a safe (?:journey|trip|flight)\b/i, cue: /./, not: /^$/, ja: [[/(?:安全な|良い|よい)(?:旅|旅行|フライト|旅路)を(?:お過ごしください|してください|お楽しみください)?(?=[。！!]?$)/g, '道中気をつけてください']] },
    // 839 posted the letter (by mail).
    { en: /\b(?:post|posts|posted|posting) (?:the|a|this|my|your|that|these|some)\b[^.,]*\b(?:letters?|parcels?|cards?|postcards?|package)\b/i, cue: /./, not: /\b(?:online|blog|website|facebook|forum)\b/i, ja: [[/(手紙|小包|荷物|カード|はがき|ハガキ|ポストカード|絵葉書)を投稿し/g, '$1を出し'], [/(手紙|小包|荷物|カード|はがき|ハガキ|ポストカード|絵葉書)を投稿する/g, '$1を出す']] },
    // 840 a child's balloon.
    { en: /\bballoons?\b/i, cue: /\b(?:girl|boy|child|children|kids?|party|birthday|burst|popped|pop|blow|blew|red|blue|yellow)\b/i, not: /\bhot[- ]air\b|\b(?:ride|flight)\b/i, ja: [[/気球|バルーン/g, '風船']] },
    // 841 X has a broken Y.
    { en: /\bhas (?:a |two )?broken (?:wheels?|handles?|zip|legs?|screen|window|strap|lock|lid)\b/i, cue: /./, not: /\b(?:he|she|brother|sister|son|daughter|horse|dog|cat|man|woman|boy|girl)\b/i, ja: [[/^([^、。]+?)(?:に|には|は)(車輪|ホイール|タイヤ|ハンドル|取っ手|持ち手|ファスナー|ジッパー|脚|足|画面|窓|ストラップ|鍵|ふた|蓋)が壊れ/, '$1は$2が壊れ']] },
    // 842 X needs washing / cleaning (not clothes).
    { en: /\b(?:windows?|car|floor|dishes|plates|dog|van|bike)\b[^.,]* needs? (?:washing|a wash)\b/i, cue: /./, not: /^$/, ja: [[/(窓|車|床|皿|お皿|食器|犬|バン|自転車)(?:は|には|に|が)(?:洗濯|洗浄)が必要です/g, '$1を洗わないといけません']] },
    // 843 locked the door behind him.
    { en: /\b(?:locked|locks|shut|closed) the door behind (?:him|her|me|us|them)\b/i, cue: /./, not: /^$/, ja: [[/(?:彼の|彼女の|私の)?(?:後ろの|背後の)(ドア|扉)をロックし/g, '$1を閉めて鍵をかけ'], [/(?:彼の|彼女の|私の)?(?:後ろの|背後の)(ドア|扉)を閉め/g, '$1を閉め']] },
    // 844 strong coffee.
    { en: /\b(?:coffee|tea)\b[^.,]*\b(?:too|very|really|so|quite) strong\b/i, cue: /./, not: /\bsmell/i, ja: [[/(コーヒー|お茶|紅茶)(が|は)(とても|本当に|かなり)?強/g, (m, a, b, c) => a + b + (c || '') + '濃']] },
    // 845 you dropped your X, said to the owner: 落としました alone reads as “I dropped”.
    { en: /\byou(?:'ve| have)? dropped (?:your|something|this)\b/i, cue: /./, not: /\?/, ja: [[/(^|、)(?:あなたは)?([^、。]+?)を落とし(?:ました|た)(?=。|$)/, '$1$2を落としましたよ']] },
    // 846 burned the sausages (food).
    { en: /\bburn(?:ed|t|s|ing)? (?:the|my|our|his|her) (?:\w+ )?(?:sausages?|toast|rice|dinner|cake|onions?|bread|pancakes?|biscuits|chicken|pizza|eggs?|bacon|garlic|soup)\b/i, cue: /./, not: /\bcalories\b/i, ja: [[/を(?:燃やし|焼却し)(?:まし)?た/g, 'を焦がしました'], [/を燃やしてしま/g, 'を焦がしてしま']] },
    // 847 past its date (food).
    { en: /\b(?:past|after) (?:its|their|the) (?:sell-by |use-by |best-before |expiry )?date\b/i, cue: /./, not: /^$/, ja: [[/時代を過ぎて(?:います|いる)/g, '賞味期限が切れています'], [/(?:その)?日付を過ぎて(?:います|いる)/g, '賞味期限が切れています']] },
    // 848 change (coins) for the parking meter.
    { en: /\b(?:some|any|enough|no) (?:small |loose )?change for the\b/i, cue: /\b(?:meter|machine|bus|parking|tram|laundry|locker|trolley)\b/i, not: /^$/, ja: [[/(パーキングメーター|駐車メーター|バス|機械|自動販売機|ロッカー|路面電車|トラム)(?:の|に|のための|用の)(?:いくつかの|いくらかの)?(?:変更|変化)(?=が|は|を)/g, '$1用の小銭']] },
    // 849 another chair (one more).
    { en: /\b(?:ask|asked|asking) [^.,]*\bfor another (?:chair|spoon|glass|plate|blanket|fork|cup|pillow)\b/i, cue: /./, not: /^$/, ja: [[/(?:別の|もう一つの)(椅子|スプーン|グラス|皿|お皿|毛布|フォーク|カップ|枕)を(?:求め|頼み|お願いし)ましょう/g, '$1をもう一つ頼みましょう'], [/(?:別の|もう一つの)(椅子|スプーン|グラス|皿|お皿|毛布|フォーク|カップ|枕)を(?:求め|頼み)ました/g, '$1をもう一つ頼みました']] },
    // 850 ran under / behind X (to hide).
    { en: /\b(?:ran|runs|run) (?:under|behind) (?:the|my|our) (?:fridge|sofa|bed|table|cupboard|cooker|car|shed|chair|wardrobe)\b/i, cue: /./, not: /^$/, ja: [[/の(下|後ろ)(?:を|で)(?:走りました|走った)/g, 'の$1に駆け込みました'], [/の(下|後ろ)に(?:走りました|走った)/g, 'の$1に駆け込みました']] },
    // 851 nervous about X.
    { en: /\bnervous about\b/i, cue: /./, not: /^$/, ja: [[/(面接|試験|テスト|発表|スピーチ|手術|試合|結婚式)に不安です/g, '$1のことで緊張しています'], [/(面接|試験|テスト|発表|スピーチ|手術|試合|結婚式)に(?:ついて)?(?:神経質|緊張)(?:です|しています)/g, '$1のことで緊張しています']] },
    // 852 he's peeling the carrots (now).
    { en: /\b(?:he|she|they|dad|mum)(?:'s|'re| is| are) peeling\b/i, cue: /./, not: /\b(?:tomorrow|later|tonight)\b/i, ja: [[/皮を(?:むきます|剥きます|むく|剥く)(?=。|$)/g, '皮をむいています']] },
    // 853 two different socks.
    { en: /\b(?:two )?different (?:socks|shoes|gloves)\b/i, cue: /\b(?:wear|wears|wearing|wore)\b/i, not: /^$/, ja: [[/(?:(?:2|二) *(?:つ|足|種類)の)?(?:異なる|違う)(靴下|ソックス|靴|手袋)を/g, '左右違う$1を']] },
    // 854 the queue for tickets.
    { en: /\bqueue for (?:the )?tickets\b/i, cue: /./, not: /^$/, ja: [[/チケットの(?:列|行列|キュー)/g, 'チケットを買う列']] },
    // 855 broke my sunglasses.
    { en: /\b(?:broke|broken) (?:my|his|her|your) (?:sunglasses|glasses|headphones)\b/i, cue: /./, not: /^$/, ja: [[/(サングラス|メガネ|眼鏡|ヘッドフォン|ヘッドホン)を(?:割り|破り)ました/g, '$1を壊しました'], [/(サングラス|メガネ|眼鏡|ヘッドフォン|ヘッドホン)を(?:割った|破った)/g, '$1を壊した']] },
    // 856 the radio doesn't work any more.
    { en: /\b(?:radio|tv|television|lamp|torch|toaster|heater|clock|phone|printer|fan|camera|iron|hairdryer)\b[^.,]* (?:doesn't|does not|didn't|isn't) work(?:ing)?\b/i, cue: /./, not: /^$/, ja: [[/(?:もう)?機能しません/g, (m) => (m.startsWith('もう') ? 'もう' : '') + '動きません'], [/(?:もう)?機能していません/g, (m) => (m.startsWith('もう') ? 'もう' : '') + '動いていません']] },
    // 857 enjoy your holiday.
    { en: /\benjoy your holidays?\b|\bhave a (?:nice|good|great|lovely) holiday\b/i, cue: /./, not: /^$/, ja: [[/休日(?=を)/g, '休暇']] },
    // 858 the bridge is closed to lorries.
    { en: /\b(?:is|are|was|were) closed to (?:\w+ )?(?:lorries|cars|traffic|visitors|the public|cyclists|pedestrians|trucks)\b/i, cue: /./, not: /^$/, ja: [[/(橋|道路|道|通り|トンネル)(は|が)(大型トラック|トラック|車|自転車|歩行者)に(?:対して)?(?:は)?閉鎖されて(?:います|いる)/g, '$3は$1を通れなくなっています'], [/(?:訪問者|来場者|観光客)に閉鎖されて/g, '一般には閉鎖されて']] },
    // 859 fixed the toaster (repaired).
    { en: /\b(?:fixed|fix|fixes|fixing|mended) (?:the|my|our|his|her|your) (?:\w+ )?(?:toaster|radio|bike|car|tap|washing machine|printer|lamp|clock|roof|fence|door|kettle|boiler|computer|chair|gate)\b/i, cue: /./, not: /\bto the (?:wall|ceiling|floor)\b/i, ja: [[/を固定し(まし)?た/g, (m, a) => a ? 'を直しました' : 'を直した'], [/を固定し/g, 'を直し'], [/を固定する/g, 'を直す']] },
    // 860 a den (children's).
    { en: /\b(?:built|build|building|made|make|making) (?:a|their) den\b/i, cue: /./, not: /\b(?:fox|bear|wolf|lion|badger)\b/i, ja: [[/巣穴|書斎|穴蔵|デン(?=を)/g, '秘密基地']] },
    // 861 I missed you (past).
    { en: /^\s*(?:i|we) (?:really )?missed you\b/i, cue: /./, not: /\b(?:call|at the station|by)\b/i, ja: [[/(?:いないと|いなくて)(とても|本当に|すごく)?寂しいです/g, (m, a) => 'いなくて' + (a || '') + '寂しかったです'], [/(?:いないと|いなくて)(とても|本当に|すごく)?寂しい(?=。|$)/g, (m, a) => 'いなくて' + (a || '') + '寂しかったです']] },
    // 862 the builder left his tools.
    { en: /\bbuilders?\b/i, cue: /./, not: /\b(?:body|ship|boat|website|app|form|query)[- ]?builders?\b/i, ja: [[/ビルダー/g, '大工さん'], [/自分のツール|彼のツール/g, '道具']] },
    { en: /\bleft (?:his|her|their|my|the) tools\b/i, cue: /./, not: /^$/, ja: [[/(?:自分の|彼の)?(?:ツール|工具|道具)をここに残しました/g, 'ここに道具を置いていきました'], [/(?:自分の|彼の)?ツール/g, '道具']] },
    // 863 he's afraid of spiders.
    { en: /\b(?:he|she)(?:'s| is) (?:afraid|scared|frightened|terrified) of (?:spiders|dogs|the dark|heights|snakes|mice|thunder|water|ghosts|wasps|bees)\b/i, cue: /./, not: /^$/, ja: [[/^(彼女|彼)は([^、。]+?)が怖い(?:です)?(?=。|$)/, '$1は$2を怖がっています']] },
    // 864 you have flour on your sleeve.
    { en: /\byou(?:'ve got| have) (?:flour|paint|mud|sauce|ink|jam|chocolate|toothpaste|something|soup|egg) on your\b/i, cue: /./, not: /^$/, ja: [[/^(?:あなたの)?([^、。]+?)に(?:は)?(小麦粉|ペンキ|絵の具|泥|ソース|インク|ジャム|チョコレート|歯磨き粉|何か|スープ|卵)があります/, '$1に$2が付いています']] },
    // 865 the ship is leaving (now).
    { en: /\b(?:ship|boat|ferry|train|bus)(?: is|'s) leaving the (?:harbour|port|station)\b/i, cue: /./, not: /\b(?:at|tomorrow|soon|in)\b/i, ja: [[/(港|駅)を(?:出ます|出発します|離れます)/g, '$1を出ていくところです']] },
    // 866 hot plates.
    { en: /\bplates? (?:is|are|was|were)\b/i, cue: /\b(?:hot|dirty|clean|cupboard|dishwasher|sink|table)\b/i, not: /\b(?:number|licence|license|metal) plates?\b/i, ja: [[/プレート/g, 'お皿']] },
    // 867 may I take your coat? (an offer)
    { en: /\b(?:may|can|shall|let me) (?:i )?take your (?:coat|jacket|hat|umbrella|bag)\b/i, cue: /./, not: /^$/, ja: [[/(?:あなたの)?(コート|ジャケット|上着|帽子|傘|バッグ|かばん)を(?:持ってきて|持って|取って)(?:もらえますか|くれますか|いただけますか|くださいませんか|もいいですか|行ってもいいですか|いってもいいですか)/g, '$1をお預かりしましょうか'], [/(?:あなたの)?(コート|ジャケット|上着|帽子|傘|バッグ|かばん)を(?:取り|持ち|受け取り)ましょうか/g, '$1をお預かりしましょうか']] },
    // 868 sell stamps.
    { en: /\b(?:sell|sells|selling|sold|need|any|some|two|ten) (?:\w+ )?stamps\b/i, cue: /./, not: /\b(?:rubber|ink|collects?)\b/i, ja: [[/スタンプ/g, '切手'], [/^ショップ/g, 'お店']] },
    // 869 had to stand the whole way.
    { en: /\bhad to stand\b/i, cue: /\b(?:the whole|all the|way|journey|train|bus|hour|trip)\b/i, not: /\bstand up\b/i, ja: [[/立ち上がらなければなりません/g, '立っていなければなりません'], [/立たなければなりません/g, '立っていなければなりません']] },
    // 870 help you with the dishes.
    { en: /\bhelp (?:you|him|her|them|mum|dad) with the dishes\b/i, cue: /./, not: /^$/, ja: [[/料理(の|を)(お手伝い|手伝)/g, '皿洗い$1$2']] },
    // 871 everybody liked your X.
    { en: /^\s*every(?:body|one) (?:liked|loved|enjoyed) your\b/i, cue: /./, not: /^$/, ja: [[/^(?:皆さん|みなさん|みんな|皆)の(?:あなたの)?([^、。]+?)が気に入りました/, 'みんなあなたの$1を気に入っていました'], [/^(?:皆さん|みなさん|みんな|皆)の([^、。]+?)が好きでした/, 'みんなあなたの$1を気に入っていました']] },
    // 872 staying in tonight.
    { en: /\b(?:stay|staying|stayed) in (?:tonight|this evening|today|last night|all day)\b/i, cue: /./, not: /^$/, ja: [[/(今夜|今晩|今日)(は)?滞在します/g, '$1は家にいます'], [/(昨夜|昨晩|一日中)(は)?滞在しました/g, '$1$2家にいました']] },
    // 873 the glasses are in the sink (for drinking).
    { en: /\bglasses\b/i, cue: /\b(?:sink|dishwasher|wine|cupboard|tray|champagne|beer|dirty|wash)\b/i, not: /\b(?:sun|reading|wears?|wearing|my|his|her|your|pair of) ?glasses\b/i, ja: [[/メガネ|眼鏡/g, 'グラス']] },
    // 874 it's warmer inside.
    { en: /^\s*it(?:'s| is) (?:much |a bit )?(?:warmer|cooler|quieter|colder|drier|nicer) (?:inside|outside|upstairs|downstairs|here|in here)\b/i, cue: /./, not: /\bthan\b/i, ja: [[/^(中|外|室内|二階|2階|1階|一階|ここ|こちら)(?:は|が)(暖かい|温かい|涼しい|静か|寒い)(?=です|だ)/, '$1のほうが$2']] },
    // 875 something on your chin.
    { en: /\byou(?:'ve got| have) something on your\b/i, cue: /./, not: /^$/, ja: [[/^(?:あなたの)?([^、。]+?)に(?:は)?何か(?:が)?あります/, '$1に何か付いています']] },
    // 876 the lamp in the hall (of a house).
    { en: /\b(?:lamp|light|mirror|carpet|rug|clock|picture|shoes) in the hall\b|\bhanging (?:a|the) (?:picture|mirror) in the hall\b/i, cue: /./, not: /\b(?:concert|school|village|town|sports) hall\b/i, ja: [[/ホール/g, '玄関']] },
    // 877 can you explain it again? (a request)
    { en: /^\s*can you (?:explain|repeat|say|show)\b[^?]*\bagain\b/i, cue: /./, not: /^$/, ja: [[/説明できますか/g, '説明してくれますか'], [/繰り返せますか|繰り返すことができますか/g, '繰り返してくれますか'], [/言えますか/g, '言ってくれますか'], [/見せられますか/g, '見せてくれますか']] },
    // 878 on the back of the chair.
    { en: /\bon the back of (?:the|a|my|your) chair\b/i, cue: /./, not: /^$/, ja: [[/椅子の(?:後ろ|裏|背中)に(?:あります|います)/g, '椅子の背に掛かっています']] },
    // 879 broken a nail (on a finger).
    { en: /\b(?:broke|broken|break|bit|bite|painted|cut) (?:a|my|her|his|your) (?:finger)?nails?\b/i, cue: /./, not: /\b(?:hammer|wall|wood)\b/i, ja: [[/釘/g, '爪']] },
    // 880 going to be late: not an intention.
    { en: /\b(?:going to|gonna) be (?:late|sick|early|hot|cold|tired|hungry)\b/i, cue: /./, not: /^$/, ja: [[/遅刻するつもりです/g, '遅刻しそうです'], [/遅れるつもりです/g, '遅れそうです'], [/(病気になる|寒くなる|暑くなる)つもりです/g, '$1でしょう']] },
    // 881 the milk boiled over.
    { en: /\bboil(?:ed|s|ing)? over\b/i, cue: /./, not: /^$/, ja: [[/(?:沸騰|煮沸)しました/g, '吹きこぼれました'], [/(?:沸騰|煮沸)しています/g, '吹きこぼれています'], [/(?:沸騰|煮沸)した(?=。|$)/g, '吹きこぼれました']] },
    // 882 the glove compartment.
    { en: /\bglove (?:compartment|box)\b/i, cue: /./, not: /^$/, ja: [[/グローブ ?コンパートメント|手袋入れ|手袋のコンパートメント|手袋箱/g, 'グローブボックス']] },
    // 883 good at fixing things.
    { en: /\b(?:fix|fixing|fixes|mend|mending|break|breaking) things\b/i, cue: /./, not: /^$/, ja: [[/物事を(直す|壊す|修理する)/g, '物を$1'], [/物事の修理/g, '物の修理']] },
    // 884 the heating is too high.
    { en: /\bheating (?:is|was) (?:\w+ )?(?:too )?high\b/i, cue: /./, not: /\b(?:cost|bill|price)\b/i, ja: [[/暖房(が|は)高すぎ/g, '暖房$1強すぎ'], [/暖房(が|は)高い/g, '暖房$1強い']] },
    // 885 dry your hands on this towel.
    { en: /\bdry (?:your|my|his|her) (?:hands|face|feet) (?:on|with)\b/i, cue: /./, not: /^$/, ja: [[/(手|顔|足)を乾かして/g, '$1を拭いて'], [/(手|顔|足)を乾かし/g, '$1を拭き']] },
    // 886 the music is coming from next door.
    { en: /\b(?:music|noise|sound|smell) (?:is|was) coming from\b/i, cue: /./, not: /^$/, ja: [[/(音楽|騒音|音)(は|が)([^、。]+?)から来て/g, '$1$2$3から聞こえて'], [/(におい|匂い|臭い)(は|が)([^、。]+?)から来て/g, '$1$2$3からして']] },
    // 887 thank you for your visit.
    { en: /\bthank(?:s| you) for (?:your visit|visiting)\b/i, cue: /./, not: /\b(?:website|site|page)\b/i, ja: [[/(?:ご)?訪問(?:、|を|いただき|していただき)?ありがとう/g, '来てくれてありがとう']] },
    // 888 the postwoman rang twice (the bell).
    { en: /\brang (?:once|twice|three times|again)\b/i, cue: /\b(?:post|delivery|neighbour|driver|visitor)\w*\b/i, not: /\bbell\b/i, ja: [[/(\d|二|三|一)( ?)(回|度)鳴らし/g, 'ベルを$1$3鳴らし']] },
    // 889 sat next to X on the plane.
    { en: /\b(?:sat|sitting|sit) next to [^.,]+ on the (?:plane|train|bus|flight|coach)\b/i, cue: /./, not: /^$/, ja: [[/(飛行機|電車|列車|バス|フライト|機内)の([^、。]+?)の隣に/g, '$1で$2の隣に']] },
    // 890 snores.
    { en: /\bsnor(?:e|es|ed|ing)\b/i, cue: /./, not: /^$/, ja: [[/いびきをかいで(?=い|る)/g, 'いびきをかいて'], [/いびきをかぎ/g, 'いびきをかき'], [/いびきをします/g, 'いびきをかきます']] },
    { en: /^\s*my \w+ snores\b/i, cue: /./, not: /^$/, ja: [[/いびきをかいています/g, 'いびきをかきます']] },
    // 891 filling the bath.
    { en: /\b(?:fill|fills|filling|filled|run|running|ran) (?:the|a|my|your) bath\b/i, cue: /./, not: /^$/, ja: [[/(?:お風呂|風呂|浴槽|バスタブ)を(?:埋め|満たし|いっぱいにし|充填し)て/g, 'お風呂にお湯を入れて'], [/(?:お風呂|風呂|浴槽|バスタブ)を(?:埋め|満たし|いっぱいにし|充填し)ま/g, 'お風呂にお湯を入れま']] },
    // 892 the boat has a leak.
    { en: /\b(?:boat|canoe|ship|dinghy)\b[^.,]* has a (?:small |big |slow )?leak\b/i, cue: /./, not: /^$/, ja: [[/(ボート|船|カヌー)に(?:は)?(?:小さな|大きな)?(?:水)?漏れがあります/g, (m, a) => a + (/小さな/.test(m) ? 'は少し' : 'は') + '水漏れしています']] },
    // 893 hair gets curly.
    { en: /\bhair (?:gets|goes|got|went) (?:curly|frizzy)\b/i, cue: /./, not: /^$/, ja: [[/(?:雨の中で|雨で|雨の日に)?髪(の毛)?が(?:巻き毛|カーリー|縮れ毛)になります/g, '雨の日は髪がくるくるになります']] },
    // 894 the twins share a room.
    { en: /\b(?:twins|brothers|sisters|boys|girls|they|children) share a (?:room|bedroom|flat)\b/i, cue: /./, not: /^$/, ja: [[/は(部屋|寝室|アパート)を共有します/g, 'は同じ$1を使っています']] },
    // 895 who's that at the door?
    { en: /\b(?:who's|who is) (?:that )?at the door\b/i, cue: /./, not: /^$/, ja: [[/(?:ドア|扉|玄関)にいるのは誰/g, '玄関に来ているのは誰']] },
    // 896 the cleaner (a person).
    { en: /\bcleaners?\b/i, cue: /\b(?:comes?|came|coming|arrives?|found|said|told|twice|once|every|works?)\b/i, not: /\b(?:vacuum|oven|window|carpet|toilet|pipe|dry) cleaners?\b|\bcleaner than\b/i, ja: [[/クリーナー/g, '清掃員']] },
    // 897 string (to tie with).
    { en: /\bstring\b/i, cue: /\b(?:short|long|tie|tied|ball|piece|kite|parcel|cut|knot|thick|thin)\b/i, not: /\b(?:code|character|variable|guitar|violin|text|quartet)\b/i, ja: [[/文字列|ストリング/g, 'ひも']] },
    // 898 has a flat tyre.
    { en: /\b(?:has|have|had|got) a (?:flat|punctured) tyre\b|\b(?:has|have|had|got) a flat tire\b/i, cue: /./, not: /^$/, ja: [[/^([^、。]*?(?:自転車|車|バイク|バス|トラック|バン))(?:は|に(?:は)?)(?:パンクしたタイヤ|フラットタイヤ|平らなタイヤ)(?:です|があります|を持っています)/, '$1はタイヤがパンクしています']] },
    // 899 turn off the tap.
    { en: /\b(?:turn|turned|turning) (?:off the tap|the tap off)\b/i, cue: /./, not: /^$/, ja: [[/(?:タップ|蛇口)をオフにする/g, '水道を止める'], [/(?:タップ|蛇口)をオフにし/g, '水道を止め'], [/(?:タップ|蛇口)を消し/g, '水道を止め'], [/(?:タップ|蛇口)を消す/g, '水道を止める']] },
    // 900 the tide is coming in.
    { en: /\btide (?:is|was) (?:coming in|going out|rising)\b/i, cue: /\bcoming in|rising\b/i, not: /^$/, ja: [[/潮が(?:来ます|来ています|入ってきます|入ってきています|来る)/g, '潮が満ちてきています']] },
    { en: /\btide (?:is|was) going out\b/i, cue: /./, not: /^$/, ja: [[/潮が(?:出ます|出ています|出ていきます|消えています)/g, '潮が引いていきます']] },
    // 901 I don't need a bag (at the till).
    { en: /\b(?:don't|do not) need a bag\b/i, cue: /./, not: /^$/, ja: [[/(?:バッグ|鞄|カバン|袋)は(?:必要ありません|要りません|いりません)/g, '袋は要りません']] },
    // 902 the crow took a piece of bread.
    { en: /\btook a piece of (?:bread|cake|cheese|meat)\b/i, cue: /\b(?:crow|seagull|gull|bird|dog|cat|fox|magpie|squirrel)\b/i, not: /^$/, ja: [[/(パン|ケーキ|チーズ|肉)(?:を|の一切れを|の一片を|のかけらを)取りました/g, '$1を一切れ取っていきました']] },
    // 903 stay on the path (do not leave it).
    { en: /\b(?:stay|keep) (?:on|to) the (?:\w+ )?(?:path|track|footpath|trail)\b/i, cue: /./, not: /^$/, ja: [[/(道|小道|歩道|トラック|遊歩道)(?:を進んで|にとどまって|に留まって|に滞在して|にいて)(?=ください)/g, (m, a) => (a === 'トラック' ? '道' : a) + 'から外れないで']] },
    // 904 the tap is leaking.
    { en: /\btap\b[^.,]* (?:is|was|keeps) (?:leaking|dripping)\b/i, cue: /./, not: /^$/, ja: [[/(?:蛇口|タップ)(?:が|は)漏れて/g, '蛇口から水が漏れて']] },
    // 905 free for children.
    { en: /\bfree for (?:children|students|kids|pensioners)\b/i, cue: /./, not: /^$/, ja: [[/(博物館|美術館|プール|動物園|バス|入場|入場料)は(子供|子ども|学生|年金受給者)(?:に|には|のために)無料/g, '$1は$2なら無料']] },
    // 906 made a pot of tea.
    { en: /\b(?:make|made|making) (?:a pot of |some |a cup of |us )?tea\b/i, cue: /./, not: /\bfor tea\b/i, ja: [[/(紅茶|お茶)を作り/g, '$1をいれ'], [/(紅茶|お茶)を作って/g, '$1をいれて'], [/(紅茶|お茶)を作った/g, '$1をいれた']] },
    // 907 too windy for an umbrella.
    { en: /\btoo windy for an umbrella\b/i, cue: /./, not: /^$/, ja: [[/傘(?:には|にしては|に|は)風が強すぎ(?:ます|る)/g, '風が強すぎて傘は差せません'], [/風が強すぎて傘(?:が|は)(?:使えません|必要です|ありません)/g, '風が強すぎて傘は差せません']] },
    // 908 take care on the stairs.
    { en: /\b(?:take care|be careful) on the (?:stairs|steps|ice)\b/i, cue: /./, not: /^$/, ja: [[/(階段|氷|氷の上)で(?:は)?気をつけ/g, '$1に気をつけ']] },
    // 909 can I come with you: 行く in Japanese.
    { en: /\b(?:can|could|may) (?:i|we) (?:come|go) (?:with you|along|too)\b/i, cue: /./, not: /^$/, ja: [[/来てもいい/g, '行ってもいい'], [/来ても(?=よろしい|構い)/g, '行っても'], [/来ることができますか/g, '行ってもいいですか'], [/来られますか/g, '行ってもいいですか']] },
    // 910 寝れました: the ら is dropped.
    { en: /\bsle(?:ep|pt)\b/i, cue: /./, not: /^$/, ja: [[/寝れ(?=ま|な|た|る)/g, '眠れ']] },
    // 911 どこ行くのですか: a particle is missing in the polite line.
    { en: /^\s*where (?:are|is|were|did|do|does|shall|should)\b/i, cue: /\bgo(?:ing)?\b/i, not: /^$/, ja: [[/どこ(?=行)/g, 'どこに']] },
    // 912 the calf was born: the animal.
    { en: /\b(?:calf|calves)\b/i, cue: /\b(?:born|cow|farm|farmer|field|barn|milk|mother|grass)\b/i, not: /\b(?:muscle|leg|pain|cramp)\b/i, ja: [[/ふくらはぎ/g, '子牛']] },
    // 913-926: longer input (LG50, 2026-12-10).
    { en: /\bjust over (?:that|the|this) (?:hill|ridge|mountain)\b/i, cue: /./, not: /^$/, ja: [[/(丘|山|尾根)のすぐ上に/g, '$1のすぐ向こうに']] },
    { en: /\bgiv(?:e|ing) it everything\b|\bgiv(?:e|ing) it my all\b/i, cue: /./, not: /^$/, ja: [[/(?:私が)?持っているものは?(?:すべて|全て|全部)を?(?:あげます|与えます|捧げます)/g, '全力を尽くします']] },
    { en: /\bat all\b[^.]*\?\s*$/i, cue: /./, not: /\b(?:not|n't|no|nothing|nobody|never)\b|n't\b/i, ja: [[/全然(?=[^、。]*(?:ましたか|ますか|た|る)[？?]$)(?![^、。]*(?:ない|ません|なかった))/, '少しは']] },
    { en: /\b(?:that's|that is|this is|it's|it is) an order\b/i, cue: /./, not: /\b(?:customer|shop|pizza|delivery|online|restaurant)\b/i, ja: [[/注文(?=です|だ|[！!。]|$)/g, '命令']] },
    { en: /\bwe're having (?:a|an|some) (?:\w+ )?(?:barbecue|bbq|party|picnic|dinner|lunch|drinks|get-together)\b/i, cue: /\b(?:we'd love|we would love|would you|you're invited|come|join)\b/i, not: /\b(?:now|right now)\b/i, ja: [[/(バーベキュー|パーティー|ピクニック|夕食会|ランチ会|飲み会)をしています/g, '$1をします'], [/(パーティー|夕食会|ランチ会|飲み会)を開いています/g, '$1を開きます']] },
    { en: /\bcelebrate (?:this weekend|tonight|tomorrow|today|on \w+day|next \w+)\b/i, cue: /./, not: /^$/, ja: [[/(今週末|来週末|[月火水木金土日]曜日|来週|来月)を祝いましょう/g, '$1にお祝いしましょう'], [/(今夜|今晩|明日|今日)を祝いましょう/g, '$1お祝いしましょう']] },
    { en: /\btoo tired to cook anything (?:difficult|complicated|fancy|special|big)\b/i, cue: /./, not: /^$/, ja: [[/疲れすぎて(?:難しい)?料理が苦手(?:です|だ)/g, '疲れていて、手の込んだ料理は作れません']] },
    { en: /\b(?:phone|mobile|laptop|battery)(?: is|'s) (?:almost|nearly|about) dead\b/i, cue: /./, not: /^$/, ja: [[/(電話|携帯電話|携帯|スマホ|スマートフォン|ノートパソコン|ラップトップ)(?:は|が)(?:ほとんど|ほぼ|もうすぐ)死んでいます/g, '$1の電池が切れそうです'], [/(?:電池|バッテリー)(?:は|が)(?:ほとんど|ほぼ)(?:死んでいます|切れています)/g, '電池が切れそうです']] },
    { en: /\b(?:things?|something|what|words) I (?:didn't|did not|don't) mean\b/i, cue: /\b(?:said|say|saying)\b/i, not: /^$/, ja: [[/意味のないことを(?=言)/g, '心にもないことを'], [/意味しないことを(?=言)/g, '心にもないことを']] },
    { en: /\bgetting married\b/i, cue: /./, not: /\?\s*$/, ja: [[/(が|は)結婚([。！!]?)$/, '$1結婚します$2']] },
    { en: /\bI (?:didn't|did not) know (?:anyone|anybody)\b|\bI knew (?:nobody|no one)\b/i, cue: /./, not: /\b(?:anyone|anybody|nobody|no one) (?:who|could|would|had|was|else)\b/i, ja: [[/(?:私は)?誰も知りませんでした/g, '知り合いは一人もいませんでした'], [/(?:私は)?誰も知らなかった/g, '知り合いは一人もいなかった']] },
    { en: /\blov(?:e|ed|ing) every (?:minute|second|moment) of it\b/i, cue: /./, not: /^$/, ja: [[/(?:それの)?毎分(?:が)?大好きです/g, 'どの瞬間も楽しいです'], [/(?:それの)?毎分(?:が)?大好きでした/g, 'どの瞬間も楽しかったです']] },
    { en: /\b(?:people|man|woman|couple|family|girl|boy|students?|tourists?|guy|friends?) from [A-Z]/, cue: /\b(?:met|meet|talked|spoke|know)\b/i, not: /^$/, ja: [[/([ァ-ヶー一-龯]{2,})から((?:[^、。をにがは]{1,8}(?:な|い))?(?:人たち|人々|人|男性|女性|夫婦|カップル|家族|女の子|男の子|学生|観光客|友人))(?=に|と)/g, '$1から来た$2']] },
    { en: /\b(?:floor|water|bench|metal|sheets?|tea|soup|sand) (?:is|was|were|are) (?:\w+ )?cold\b/i, cue: /./, not: /^$/, ja: [[/(床|水|ベンチ|金属|シーツ|お茶|スープ|砂)(は|が)(とても|すごく|少し|本当に)?寒(?=い|か)/g, '$1$2$3冷た']] },
    // 927-935: idioms from longer input (LH50, 2026-12-10).
    { en: /\bmy (?:feet|foot|legs?|back|head|knees?|shoulders?|neck|arms?) (?:is|are|was|were) killing me\b/i, cue: /./, not: /^$/, ja: [[/(?:私の)?(足|脚|背中|腰|頭|膝|ひざ|肩|首|腕)(?:は|が)(?:私を)?殺していました/g, '$1が痛くてたまりませんでした'], [/(?:私の)?(足|脚|背中|腰|頭|膝|ひざ|肩|首|腕)(?:は|が)(?:私を)?殺してい(?:ます|る)/g, '$1が痛くてたまりません']] },
    { en: /^\s*(?:oh,? )?you (?:really )?shouldn't have[.!]*\s*$/i, cue: /./, not: /^$/, ja: [[/^.*(?:持ってはいけ|べきではな|べきではあり|はずがな|すべきではな).*?([。！!]?)$/, '気を使わなくてよかったのに$1']] },
    { en: /\bitalian place\b|\b(?:chinese|indian|thai|french|mexican|greek|japanese|turkish) place\b/i, cue: /./, not: /^$/, ja: [[/(イタリア|中国|インド|タイ|フランス|メキシコ|ギリシャ|日本|トルコ)の場所/g, '$1料理の店']] },
    { en: /^\s*(?:it's|it is|it was) a surprise[.!]*\s*$/i, cue: /./, not: /^$/, ja: [[/(?:それは)?驚き(?=です|でした|だ|[。！!]|$)/g, 'サプライズ']] },
    { en: /\bgive (?:me|us) a lift\b/i, cue: /./, not: /^$/, ja: [[/エレベーターで仕事をして(?=くれ|くだ|もら|いただ)/g, '職場まで車で送って'], [/(駅|家|空港|学校|職場|会社|病院)(?:まで|に|へ)(?:の)?(?:エレベーター|リフト)を(?:くれ|貸して|与えて)(?=ませんか|ますか|くれ|くだ|もら)/g, '$1まで車で送って']] },
    { en: /\b(?:can|could|will|'ll) drop (?:them|it) off\b/i, cue: /./, not: /^$/, ja: [[/(?:それらを|それを)?降ろすことができます/g, '届けられます'], [/(?:それらを|それを)降ろします/g, '届けます']] },
    { en: /\bhaven't slept (?:this|so) well (?:in|for) (?:years|months|ages|weeks)\b/i, cue: /./, not: /^$/, ja: [[/(何年も|何年間も|何ヶ月も|何か月も|何週間も|長い間)(?:こんなに)?よく眠れ(?:ていませんでした|ていなかった|ませんでした|ていません|なかった|ていない)/g, (m, t) => 'こんなによく眠れたのは' + (/年/.test(t) ? '数年ぶりです' : /月/.test(t) ? '数か月ぶりです' : /週/.test(t) ? '数週間ぶりです' : '久しぶりです')]] },
    { en: /\bstop(?:s|ped)? to (?:look|listen|watch)\b/i, cue: /./, not: /^$/, ja: [[/見るのをやめてい(ます|る)/g, '足を止めて見てい$1'], [/見るのをやめ(ます|ました|る|た)/g, (m, e) => '足を止めて見' + e]] },
    { en: /\b(?:box|bundle|pile|stack|bag) of (?:\w+ )?letters\b/i, cue: /./, not: /\b(?:alphabet|wooden|plastic|magnetic)\b/i, ja: [[/文字の(?=箱|束|山|袋)/g, '手紙の']] },
    // chief as a vocative (116): 首長 (CB02).
    { en: /(?:^|,\s*)chief\s*[,.!?]/i, cue: /./, not: /^$/, ja: [[/首長/g, 'ボス']] },
  ];
  function fixWords(en, ja) {
    for (const w of WORD_FIX) if (w.en.test(en) && w.cue.test(en) && !w.not.test(en)) for (const [re, to] of w.ja) ja = ja.replace(re, to);
    return ja;
  }

  // ---------- after Sho's read-through (2026-12-10, README (293)) ----------
  // Replace [i, j) of the joined text and keep the other segments (and their notes).
  function splice(segs, i, j, t, n) {
    const out = []; let pos = 0, done = false;
    for (const s of segs) {
      const b = pos, e = pos + s.t.length; pos = e;
      if (e <= i && !(e === i && i === j && !done)) { out.push(s); continue; }
      if (b >= j && done) { out.push(s); continue; }
      const head = s.t.slice(0, Math.max(0, i - b)), tail = s.t.slice(Math.min(s.t.length, Math.max(0, j - b)));
      if (head) out.push({ ...s, t: head });
      if (!done) { out.push({ t, o: '', n }); done = true; }
      if (tail) out.push(head ? { t: tail } : { ...s, t: tail });
    }
    return out;
  }
  const join = sg => sg.map(x => x.t).join('');
  // 侍: カーターさん → カーター殿. Names only: not family words, trades (大工さん) or たくさん.
  function samuraiNames(segs, en, tk) {
    if (!/[a-z,.]\s+[A-Z][a-z]|^[A-Z][a-z]+(?:'s)?\b/.test(en)) return segs;
    for (let g = 0; g < 4; g++) {
      const s = join(segs); let hit = -1, pos = 0; const ts = tk.tokenize(s);
      for (let i = 0; i < ts.length; i++) {
        const t = ts[i];
        if (t.surface_form === 'さん' && i && (/^人名$/.test(ts[i - 1].pos_detail_2) || /^[ァ-ヴー・]{2,}$/.test(ts[i - 1].surface_form)) && !/^(?:コック|ドライバー|パイロット|オーナー|マネージャー|パン|クマ|ウサギ|ネコ|ゾウ|サル)$/.test(ts[i - 1].surface_form)) { hit = pos; break; }
        pos += t.surface_form.length;
      }
      if (hit < 0) return segs;
      segs = splice(segs, hit, hit + 2, '殿', '“-dono”: how a samurai addresses someone by name');
    }
    return segs;
  }
  // 常体: a bare statement reads like a diary. Statements (not questions, requests or let's) end in よ, or ね where the speaker
  // shares an impression (seems / looks like / probably / a compliment / a tag question).
  function casualEnd(segs, en, tk) {
    let s0 = join(segs);
    // いかがだったの？ / どうだったの？ → どうだった？ (DZ01)
    for (const re of [/(?:いかが|どう)だった(?:の)?(?=[？?])/]) { const m = s0.match(re); if (m && m[0] !== 'どうだった') { segs = splice(segs, m.index, m.index + m[0].length, 'どうだった'); s0 = join(segs); } }
    // 待たなければならなかったよ is stiff: 待たないといけなかったよ.
    for (let m; (m = s0.match(/なければならな(?=い[。！]|かった[。！])/));) { segs = splice(segs, m.index, m.index + m[0].length, 'ないといけな'); s0 = join(segs); }
    // コップ一杯の水をいただけるの？ (ED13) → もらえる？
    { const m = s0.match(/(?:いただける|頂ける)(?:の)?(?=[？?])/); if (m) { segs = splice(segs, m.index, m.index + m[0].length, 'もらえる'); s0 = join(segs); } }
    // An invitation in everyday speech: 行かないか？ → 行かない？ (EA09)
    { const m = s0.match(/ないか(?=[？?])/); if (m) { segs = splice(segs, m.index, m.index + 3, 'ない'); s0 = join(segs); } }
    // お待ちしておるよ (EE25): humble speech does not fit plain style. 待っているよ.
    for (const [re, to] of [[/お待ちして(?:おる|いる)/, '待っている'], [/(?<=[てで])おる(?=よ?[。、！])/, 'いる'], [/(?<=[てで])おった(?=[。、！])/, 'いた']]) { const m = s0.match(re); if (m) { segs = splice(segs, m.index, m.index + m[0].length, to); s0 = join(segs); } }
    // お待たせしたよ (EH49): お待たせ。
    { const m = s0.match(/お待たせした(?=[。！]?$)/); if (m) { segs = splice(segs, m.index, m.index + m[0].length, m.index ? '待たせてしまった' : 'お待たせ'); s0 = join(segs); } }
    // 好きな季節は何なの？ → 何？
    { const m = s0.match(/(?<=は)何なの(?=[？?])/); if (m) { segs = splice(segs, m.index, m.index + 3, '何'); s0 = join(segs); } }
    // 掃除ありがとうございますよ (EK49, 2026-12-10): ありがとう。 何をお探しなの (EK44): 探しているの。
    { const m = s0.match(/ありがとうござい(?:ます|ました)(?=[、。！]|$)/); if (m) { segs = splice(segs, m.index, m.index + m[0].length, 'ありがとう'); s0 = join(segs); } }
    { const m = s0.match(/お(探し|待ち|持ち)なの(?=[？?])/); if (m) { segs = splice(segs, m.index, m.index + m[0].length, { 探し: '探している', 待ち: '待っている', 持ち: '持っている' }[m[1]] + 'の'); s0 = join(segs); } }
    // なんて素敵なプレゼントだろう！ → なんだろう！, as people say it (EL48, 2026-12-10).
    { const m = s0.match(/(?<=(?:なんて|なんと|何て|何と)[^。、！？]*)だろう(?=[。！]?$)/); if (m && (tk.tokenize(s0.slice(0, m.index)).pop() || {}).pos === '名詞') { segs = splice(segs, m.index, m.index + 3, 'なんだろう'); s0 = join(segs); } }
    // どちらでもいいだ (XF33): いい takes no だ.
    for (let m; (m = s0.match(/いいだ(?=[。！])/));) { segs = splice(segs, m.index, m.index + 3, 'いい'); s0 = join(segs); }
    // コーヒーをお願いする。 → お願い。 / 現金がないんだが、 → ないんだけど、: written forms in speech.
    for (let m; (m = s0.match(/をお願いする(?=[。！])/));) { segs = splice(segs, m.index, m.index + m[0].length, 'をお願い'); s0 = join(segs); }
    for (let m; (m = s0.match(/(?<=んだ|[^し]い|[うくぐすつぬぶむる]|た|だ)が(?=、)/)) && /^(?:動詞|形容詞|助動詞)$/.test((tk.tokenize(s0.slice(0, m.index)).pop() || {}).pos || '');) { segs = splice(segs, m.index, m.index + 1, 'けど'); s0 = join(segs); }
    const tag = /,\s*(?:isn't|aren't|wasn't|weren't|don't|doesn't|didn't|won't|hasn't|haven't|can't|is|are|was|does|did)\s+(?:it|he|she|they|we|you|that|there)\s*\?\s*$/i.test(en);
    const praise = /\byou(?:'re| are| look| sing| play| cook)\b[^.]*\b(?:great|lovely|beautiful|well|beautifully|nice|good|wonderful|amazing|kind|smart|clever)\b|\bsuits? you\b|\byours? (?:[a-z]+ ){1,3}(?:is|are|looks?|smells?|sounds?)\b[^.,]*\b(?:great|lovely|beautiful|pretty|delicious|wonderful|amazing|cute|gorgeous)\b|^\s*what an?\b/i.test(en);
    const self = /^\s*(?:i|we|my|our)\b/i.test(en);
    // A warning after an order (火を消して、牛乳が吹きこぼれそうだよ): よ, not a shared impression.
    const warn = /^\s*(?!(?:it|the|i|we|you|they|he|she|there|this|that|these|those|my|your|our|his|her|what|maybe|perhaps|sorry|thanks?|congratulations|hi|hello|hey|good|morning|afternoon|evening|looks|seems)\b)[a-z'’]+\b[^,.]*[,.]\s*\S/i.test(en);
    // “will / going to” with no “probably” is not a guess: 10時までに来るだろう → 来るよ.
    if (/(?:\bwill\b|'ll\b|\bgoing to\b)/i.test(en) && !/\b(?:probably|perhaps|maybe|i think|i guess|might|may)\b/i.test(en)) {
      const m = s0.match(/だろう(?=[。！]$)/);
      if (m) { const t = tk.tokenize(s0.slice(0, m.index)).pop(); if (t && /^(?:動詞|形容詞|助動詞)$/.test(t.pos)) { segs = splice(segs, m.index, m.index + 3, ''); s0 = join(segs); } else if (t) { segs = splice(segs, m.index, m.index + 3, 'だ'); s0 = join(segs); } }
    }
    const ins = []; let pos = 0;
    for (const part of s0.match(/[^。！？?!]*[。！？?!]*/g).filter(Boolean)) {
      const body = part.replace(/[。！？?!」]*$/, ''), punct = part.slice(body.length), start = pos; pos += part.length;
      if (!body || /[？?]/.test(punct)) continue;
      const pick = (clause, last) => {
        const ts = tk.tokenize(clause), t = ts[ts.length - 1]; if (!t) return null;
        if (/(?:よ|ね|な|ぞ|わ|さ|の|か|て|で|を|に|から|けど|が|し|と|は|も)$/.test(clause)) return null;
        // なんて素敵なプレゼントだろうね (EL48): an exclamation takes neither.
        if (/だろう$/.test(clause) && /(?:^|、)(?:なんて|なんと|何て|何と)/.test(clause)) return null;
        if (/だろう$/.test(clause)) return warn ? 'よ' : 'ね';
        if (/[おこそとのもろよごぞどぼぽょ]う$/.test(clause) && t.pos === '助動詞') return null;
        if (!/^(?:動詞|形容詞|助動詞)$/.test(t.pos) || t.conjugated_form !== '基本形') return null;
        if (/^(?:お願いする|失礼する)$/.test(clause.replace(/^.*を|^.*、/, ''))) return null;
        // この小包を日本に送りたいよ (EI46): “I'd like to …” asks for something. 送りたいんだけど。
        if (/たい$/.test(clause) && /^\s*(?:[a-z]+,\s*)?i'd like to\b/i.test(en)) return 'んだけど';
        if (tag || praise) return 'ね';
        if (/(?:ようだ|みたいだ|そうだ|らしい)$/.test(clause)) return warn ? 'よ' : 'ね';
        if (/かもしれない$/.test(clause)) return self || warn ? 'よ' : 'ね';
        return 'よ';
      };
      const e = pick(body, true);
      if (e) { ins.push([start + body.length, e]); continue; }
      // もう食べた、ありがとう。 / よく似合っている、お父さん。: the statement is before the thanks or the name.
      const c = body.lastIndexOf('、');
      if (c > 0) {
        const rest = tk.tokenize(body.slice(c + 1));
        if (rest.length && rest.every(t => /^(?:名詞|感動詞|接頭詞)$/.test(t.pos) || /^(?:ありがとう|また)$/.test(t.surface_form))) { const h = pick(body.slice(0, c), false); if (h) ins.push([start + c, h]); }
      }
    }
    for (const [i, e] of ins.reverse()) segs = splice(segs, i, i, e, e === 'よ' ? '“yo”: tells the listener something, as in everyday speech' : '“ne”: shares an impression with the listener');
    return segs;
  }

  // Two wordings Sho preferred in the blind comparison with the on-device model (README 331, 2026-12-10).
  // 犬は穴を掘っています → 犬が穴を掘っています: something seen happening now is told with が. Only for animals, children and the like as
  // “The X is …ing”; a subject already talked about in the sentence before keeps は.
  const SEEN = /^\s*(?:the|some|two|three) (?:(?:little|small|big|old|young|black|white|brown) )?(dogs?|cats?|pupp(?:y|ies)|kittens?|birds?|ducks?|ducklings?|geese|swans?|hens?|chickens?|cows?|calves|horses?|pon(?:y|ies)|sheep|lambs?|goats?|pigs?|rabbits?|squirrels?|fox(?:es)?|bears?|monkeys?|deer|frogs?|seals?|bees?|ants?|seagulls?|pigeons?|crows?|owls?|children|kids|boys?|girls?|students|workers|bab(?:y|ies))(?: next door)?(?: is| are|'s|'re) (?!learning|getting|going|trying|teething|feeling|having|being|becoming|growing|missing|looking forward|not\b)\w+ing\b[^,;?]*$/i;
  function scene(enText, ja, prevEn) {
    const m = SEEN.exec(enText);
    if (!m || /\b(?:because|but|when|while|if|so|than|always|usually|still|every|tomorrow|tonight|next (?:week|month|year))\b/i.test(enText)) return ja;
    if (prevEn && new RegExp('\\b' + m[1].replace(/(?:ies|y|s)$/i, '') + '|\\b(?:he|she|it|they)\\b', 'i').test(prevEn)) return ja;
    return ja.replace(/^([^、。はがをも]{1,12})は、?(?=[^、。はが]*[てで]い(?:ます|る)[。！!]?$)/, '$1が');
  }
  // 私の妹はきのこが嫌いです → 妹は…: Japanese family words already say whose. Also one's own pocket, and a body part as the subject.
  // Kept when someone else's family is in the same line (my brother and your sister), and before everything else (私の自転車).
  const KIN = '(?:義理の|一番上の|一番下の)?(?:両親|父親|母親|父|母|お父さん|お母さん|パパ|ママ|兄弟|兄|弟|姉妹|姉|妹|夫|妻|主人|息子|娘|祖父母|祖父|祖母|おじいちゃん|おばあちゃん|曽祖父|曽祖母|叔父|伯父|叔母|伯母|おじ|おば|いとこ|従兄弟|甥|姪|孫)';
  const KIN_RE = new RegExp('私の(?=' + KIN + '(?:たち)?(?:[はがをにとのもでへ、。]|から|より|によ|です|だ))', 'g');
  function ownKin(enText, ja) {
    if (/\bmy\b/i.test(enText) && !/\b(?:your|his|her|their|our|mine|yours)\s+(?:\w+\s+)?(?:parents?|father|mother|dad|mum|mom|brothers?|sisters?|husband|wife|sons?|daughters?|grand\w+|gran|nan|uncles?|aunts?|cousins?|nephews?|nieces?)\b|\b(?:mine|yours|not my)\b/i.test(enText)) ja = ja.replace(KIN_RE, '');
    if (/\bin my pocket\b/i.test(enText) && !/\b(?:he|she|they|you|who|someone)\b/i.test(enText)) ja = ja.replace(/私の(?=ポケット)/, '');
    if (/^\s*my (?:\w+ )?(?:eyes?|ears?|nose|teeth|tooth|head|neck|back|shoulders?|arms?|hands?|fingers?|legs?|knees?|feet|foot|toes?|stomach|throat|hair)\b/i.test(enText)) ja = ja.replace(/^私の(?=[^、。はが]{1,6}[はが])/, '');
    return ja;
  }

  // What he / she / it / they stand for is in the sentences before (LG50, 2026-12-10). Chrome's translator takes each sentence alone, so the keys
  // became 彼ら…いました and the dog 彼女. ctx = the English sentences before this one.
  const PERSON = /\b(?:people|person|man|men|woman|women|boys?|girls?|kids?|child|children|bab(?:y|ies)|friends?|neighbou?rs?|parents?|mothers?|fathers?|mums?|moms?|dads?|brothers?|sisters?|sons?|daughters?|husband|wife|uncles?|aunts?|cousins?|nephews?|nieces?|grand\w+|gran|nan|twins|famil(?:y|ies)|couples?|teachers?|students?|doctors?|dentists?|nurses?|drivers?|workers?|colleagues?|boss|guests?|visitors?|police|soldiers?|players?|team|king|queen|prince|princess|someone|everyone|anyone|nobody|who|he|him|his|mr|mrs|ms)\b/i;
  const ANIMAL = /\b(?:cats?|dogs?|pupp(?:y|ies)|kittens?|birds?|parrots?|horses?|pon(?:y|ies)|cows?|goats?|sheep|hens?|chickens?|rabbits?|hamsters?|ducks?|ducklings?|pigs?|foal|lambs?|calf|calves|squirrels?|foxes|bees|ants|mice|mouse|geese|tortoises?)\b/i;
  // A name counts as a person: a capital inside a sentence, or a first word that is not an ordinary opener. “Her name is Luna” does not.
  const OPENER = /^(?:The|This|That|These|Those|There|They|Then|A|An|And|At|All|After|Are|As|Because|Before|But|By|Can|Could|Did|Do|Does|Don't|Every|Finally|For|From|Give|Good|Guess|Happy|Has|Have|Hello|Her|Here|Hey|Hi|His|How|I|I'm|I've|I'll|I'd|If|In|Is|It|It's|Its|Just|Last|Leave|Let's|Look|Many|Maybe|More|Most|My|Never|New|Next|No|Not|Now|Oh|On|One|Only|Our|Please|She|She's|He|He's|Should|Sit|So|Some|Sometimes|Sorry|Thanks|Thank|Today|Tomorrow|Tonight|Two|Three|Until|Was|We|We're|We've|We'll|We'd|Were|What|What's|When|Where|Which|Who|Why|Will|Would|Yes|Yesterday|You|You're|You've|You'll|Your)$/;
  const hasName = ctx => ctx.replace(/\b(?:name is|called|named|call (?:him|her|it)) [A-Z]\w+/g, '').split(/(?<=[.!?])\s+/).some(s => s.split(/\s+/).some((w, i) => {
    const x = w.replace(/[^\w']/g, ''); return /^[A-Z][a-z]/.test(x) && !/^(?:I'\w+|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|English|French|Japanese|Japan)$/.test(x) && (i > 0 || !OPENER.test(x) && !/(?:ly|ing)$/.test(x) && /^\w+ (?:is|was|has|had|and|\w+ed)\b/.test(s));
  }));
  // “It's raining cats and dogs.” is weather, not a pet (2026-12-13).
  const noIdiom = t => t.replace(/\braining cats and dogs\b/gi, 'raining hard');
  // “She has a cat.” → she is the owner, and her / him after it is the animal (2026-12-13).
  const OWNS = new RegExp('(?:\\b(?:he|she)\\b|' + PERSON.source.replace(/\|(?:who|he|him|his)\b/g, '') + ')[^.!?]*\\b(?:has|had|have|got|gets|owns|owned|adopted|found|bought|keeps|kept|feeds|walks|rescued)\\b[^.!?]*' + ANIMAL.source, 'i');
  const ANIMAL_JA = { cat: '猫', kitten: '子猫', dog: '犬', puppy: '子犬', bird: '鳥', parrot: 'インコ', horse: '馬', pony: 'ポニー', rabbit: 'うさぎ', hamster: 'ハムスター', tortoise: 'カメ' };
  const petCtx = (enText, ctx) => !!ctx && /\b(?:he|she|his|her|him)\b/i.test(enText) && ANIMAL.test(noIdiom(ctx)) && !OWNS.test(ctx) && !OWNS.test(enText) && !hasName(ctx) && !PERSON.test(ctx.replace(/\b(?:he|him|his)\b/gi, '')) && !PERSON.test(enText.replace(/\b(?:he|him|his)\b/gi, ''));
  function fromContext(enText, ja, ctx) {
    if (/\bI'm (?:\w+ )?sure (?:that )?you\b/i.test(enText)) ja = ja.replace(/^(?:私は、?)?あなた(?:は|が)(.+?)と(?:確信しています|確信している|思います)([。！!]?)$/, 'きっと$1と思います$2');
    if (!ctx) return ja;
    if (petCtx(enText, ctx)) ja = ja.replace(/^(?:彼女|彼)(?:は、?|の(?=名前))/, '');
    // She has a cat. She loves her very much. → 彼女はその猫をとても… (Haiku wrote その人, Chrome 彼女を).
    if (OWNS.test(ctx) && /^\s*(?:she|he)\b[^.!?]*\b(?:her|him)\b/i.test(enText)) {
      const m = ctx.match(OWNS), w = m && (m[0].match(ANIMAL) || [''])[0].toLowerCase().replace(/s$/, '').replace(/ie$/, 'y'), j = ANIMAL_JA[w] || 'その子';
      ja = ja.replace(/^((?:彼女|彼)は、?[^、。]*?)(?:彼女|彼|その人|その方|あの人)(を|に|と|が)/, (x, a, b) => a + (j === 'その子' ? j : 'その' + j) + b);
    }
    // Things: the last sentence that names a plural, with no people or animals anywhere before.
    if (/\b(?:they|them|they're|they've)\b/i.test(enText) && !PERSON.test(ctx) && !hasName(ctx) && !ANIMAL.test(ctx) && !PERSON.test(enText) && /\b(?:my|your|our|the|these|those|some|all|two|three|four|five|new|old|of) (?:\w+ )?\w{2,}[^s\W]s\b/i.test(ctx)) {
      const had = /彼ら/.test(ja);
      ja = ja.replace(/(^|、)彼ら(?:は|が|を)、?/g, '$1').replace(/彼ら/g, 'それら');
      if (had && /\b(?:they|they're|they've) ?(?:are|were|'re|'ve been|have been)? (?:\w+ )?(?:in|on|under|behind|next to|beside|at|near|inside|here|there|still)\b/i.test(enText)) ja = ja.replace(/に(い)(ます|ました|る|た)([。！!]?)$/, (m, a, e, p) => 'に' + ({ ます: 'あります', ました: 'ありました', る: 'ある', た: 'あった' }[e]) + p);
    }
    if (/\b(?:break|broke|broken|breaking) it\b/i.test(enText) && /\b(?:promise|rule|law|word)\b/i.test(ctx) && !/\b(?:vase|glass|cup|plate|window|phone|toy)\b/i.test(ctx)) ja = ja.replace(/(?:それを)?壊(?=す|し|さ|そ)/g, '破').replace(/破す/g, '破る').replace(/破し(?=ま|た|て)/g, m => '破り').replace(/破り(?=た|て)/g, '破っ').replace(/破さな/g, '破らな');
    return ja;
  }

  // ---------- pipeline ----------
  // opts: { addr: 'up' | 'peer' | 'down', emotion: 'auto' | 'calm' | ..., mode: 'restrained' | 'strong' }
  function run(enText, std, voiceId, tk, opts) {
    opts = opts || {};
    const en = readEnglish(enText);
    const draft = std; std = fixWords(enText, std);
    // “I lost my umbrella. Have you seen it?” (TS06, 2026-12-10): the page sends one sentence at a time, so what “it” is stands in the one before.
    if (/\b(?:can't find|cannot find|lost|looking for|missing)\b/i.test(opts.prevEn || '') && /^\s*have you seen (?:it|them|him|her)\b/i.test(enText)) std = std.replace(/(?:(?:それ|これ)(?:ら)?を)?(?:見たことがありますか|見ましたか|見た(?:の)?(?=[？?]))/, '見かけませんでしたか');
    const ctx = opts.ctxEn || opts.prevEn || '';
    std = fromContext(enText, std, ctx);
    // ピアノを習っているのは50である (LG49): “at fifty” is an age, and no voice touched である.
    if (/\bat (?:\w+ty(?:-\w+)?|\d\d)\b(?! (?:degrees|percent|miles|km))/i.test(enText)) std = std.replace(/^(.+?)(ている|でいる)のは ?(\d+) ?(?:歳)?(?:である|です|だ)([。！!]?)$/, (m, a, b, n, p) => n + '歳で' + a + b.slice(0, -1) + 'ます' + p);
    std = std.replace(/([^てで])である([。！!]?)$/, '$1です$2');
    std = scene(enText, std, opts.prevEn);
    if (voiceId === 'keitai' || voiceId === 'joutai') std = ownKin(enText, std);
    // 角で待ってて (BE04, 2026-12-07) is 待っていて, an order. The voices read the last て as てる and made 待ってています.
    if (en.imperative) std = std.replace(/([っんい][てで])て([。！!]?)$/, '$1いて$2');
    const emotion = !opts.emotion || opts.emotion === 'auto' ? en.emotion : opts.emotion;
    const persona = !!GLOSS[voiceId];
    // 2026-12-03 (Sho): the characters always speak to an equal. Who the listener is now belongs to the plain 敬体 / 常体 translations.
    const plainStyle = voiceId === 'keitai' || voiceId === 'joutai';
    const addr = persona ? 'peer' : undefined;
    // The translator left the line in English: The warm bath relaxes me after work → (same) (AZ01, 2026-12-06).
    // The voices then hang でござる on the English. Pass it through untouched and say so.
    if (!/[ぁ-ゖァ-ヺ一-龯]/.test(std)) {
      return { stages: { english: { ...en, emotionUsed: emotion }, translation: draft, repaired: null, voice: std, persona: persona ? std : null }, segs: [{ t: std }],
        check: { meaning: ['not translated: the translation is still English'], kinds: [], tone: false, beyondEnding: false, beyondPronouns: false } };
    }
    const strong = opts.mode === 'strong' && persona && !plainStyle;
    // When the order ends before the comma (Hurry up, the movie starts …), the last verb is not the order:
    // repairCommand would make 映画は始まってください (P31, P36, 2026-12-04). Only the clause before the comma is touched.
    // 水着をお持ちください、ホテルにはプールがあります (AY30, 2026-12-06): an お〜ください request before a comma is left alone
    // by the voices (only the last clause gets its ending), so 常体 kept お持ちください. Make it the て-form request first
    // (持ってください); the comma repair then handles it as for any other request. 敬体 and the lady keep お〜ください.
    if (tk && (voiceId === 'joutai' || voiceId === 'samurai')) {
      std = std.replace(/お([一-龯][ぁ-ゖ]{0,2})(ください|下さい)(?=、)/g, (m, stem, k) => {
        const t = tk.tokenize(stem + 'ます')[0], x = t && t.pos === '動詞' && t.surface_form === stem && Voice.te(t.basic_form, t.conjugated_type);
        return x ? x + k : m;
      });
    }
    // 常体: 後で住所をお送りするよ (EF25, 2026-12-10): humble お〜します does not fit plain speech. 送るよ.
    if (tk && voiceId === 'joutai') {
      std = std.replace(/(?:お|ご)([一-龯][一-龯ぁ-ゖ]{0,3}?)(します|しました|しましょう|しています|したい)/g, (m, stem, e) => {
        if (/^(?:願い|詫び|邪魔|世話|礼|料理|食事|風呂|茶|酒)$/.test(stem)) return m;
        const t = tk.tokenize(stem + 'ます')[0];
        if (t && t.pos === '動詞' && t.surface_form === stem && /^連用/.test(t.conjugated_form)) {
          if (e === 'しています') { const x = Voice.te(t.basic_form, t.conjugated_type); return x ? x + 'います' : m; }
          return stem + e.replace(/^し/, '');
        }
        return /^[一-龯]{2}$/.test(stem) ? stem + e : m;
      });
    }
    const comma = commaOrder(enText, std, tk);
    // 常体 keeps the plain て-form order (開けて、…); the others get ください.
    let fixed = comma ? (voiceId !== 'joutai' ? repairFirstClause(enText, std, tk) : comma.conv ? comma.head + '、' + comma.rest : null) : (persona && addr ? repairCommand(en, std, tk, addr) : null);
    // “Take an umbrella, or you'll get wet.” → 傘を持っていくと、濡れてしまいます (AR36, 2026-12-06): the draft made the order a condition.
    // Putting the order back is not enough (持っていってください、濡れてしまいます): the “or” goes back in as でないと.
    if (en.orElse && comma && comma.conv && !/^(でないと|さもないと|そうしないと|でなければ)/.test(comma.rest)) {
      fixed = comma.head + (voiceId !== 'joutai' ? 'ください' : '') + '、でないと' + comma.rest;
    }
    // “Wash the rice, then soak it for an hour.” → ご飯を洗い、1時間浸します (AQ46, 2026-12-06): the clause after “then” is an order too.
    // Both verbs go into the て-form (洗って、1時間浸して) and the voice makes the end a request, as for a one-clause order.
    const thenM = enText.match(/,\s*(?:and\s+)?then\s+(.+)$/i);
    // After “then” a bare verb starts an order (soak is not in IMPV); a subject or an auxiliary does not (then we'll eat).
    const thenOrder = thenM && (IMPV.test(thenM[1].toLowerCase()) || !/^(i|you|he|she|it|we|they|the|a|an|my|your|his|her|our|their|this|that|these|those|there|it's|i'll|you'll|we'll|they'll|he'll|she'll|let's|maybe|perhaps|not|no|so|everyone|someone|nobody)\b/i.test(thenM[1]));
    if (comma && tk && thenOrder && /^[a-z]+\s/i.test(thenM[1])) {
      // みじん切りにしてから、鍋に加えます (AS14, 2026-12-06): 〜てから before the comma is the first order too.
      const head = (comma.done ? comma.head.replace(/([てで])(ください|下さい)$/, '$1') : comma.head).replace(/([てで])から$/, '$1');
      const rest = /[てで]$/.test(head) ? repairCommand({ imperative: true }, comma.rest, tk, 'peer') : null;
      if (rest) fixed = head + '、' + rest;
    }
    // Draft slip: 乗 + する (乗しましょう, V29 2026-12-04) is 乗る. kuromoji reads 乗 as a suffix noun there.
    if (tk) { const b = fixed || std, s = slipRide(b, tk); if (s !== b) fixed = s; }
    // “Stop …ing” came out as a suggestion: 叩くのはやめましょう → 叩くのはやめてください (A40, L40, S40, X40, 2026-12-04).
    if (en.stopIng) { const b = fixed || std, s = b.replace(/(の|こと)(は|を)やめましょう(?=[。！!]?$)/, '$1$2やめてください'); if (s !== b) fixed = s; }
    // How long / how far drafted as a bare topic question: 湖まで歩く時間は？ (AG48, 2026-12-05). No question word,
    // so no voice can end it. Supply どのくらいですか (a bare どのくらい ends in a particle and gets no ending); 常体 then makes it どのくらいなの？.
    if (/^how\s+(long|far)\b/i.test(enText.trim())) { const b = fixed || std, s = b.replace(/^([^、。！!？?]*[^、。！!？?\s])は([？?])$/, (m, a, q) => /(どのくらい|どれくらい|どれだけ|何|いつ|いくら)/.test(a) ? m : a + 'はどのくらいですか' + q); if (s !== b) fixed = s; }
    // “Will you carry this box upstairs?” drafted as a plain question about the future: 運びますか (AO37, 2026-12-06).
    // With an object right after the verb it is a request, so the verb takes てくれますか. be / go / come / stay … stay questions.
    // “Will you take out the trash tonight?” (AQ08): a particle (out / up / off …) may come between the verb and the object.
    if (tk && /^will you\s+(?!(be|go|come|stay|need|have|want|still|ever|really|also|like|know|see)\b)\w+\s+(?:(?:out|up|off|away|down|back|in|on)\s+)?(?:(this|that|these|those|the|my|me|it|them|him|her|us|our|your|his|their|some|a|an)|(?<=\b(?:up|out|off|away|down|back|in)\s)(when|before|after|while|tonight|today|later|tomorrow))\b[^?]*\?\s*$/i.test(enText.trim())) {
      // “Will you pick up some milk on the way home?” (BU19, 2026-12-07): some / a / an before the object too.
    // Will you lock up when you leave? (BI21, 2026-12-07): a verb + particle with no object, then when / before …, is a request too.
      // 猫に餌をやるの? (BG15, 2026-12-07): the question の goes too.
      const b = fixed || std, qm = (b.match(/[？?]$/) || ['？'])[0], t = tk.tokenize(b.replace(/(?<=[うくぐすつぬぶむるた])の?[？?]$/, '').replace(/[？?]$/, '')), n = t.length;
      if (n >= 3 && t[n - 1].surface_form === 'か' && t[n - 2].surface_form === 'ます' && t[n - 3].pos === '動詞' && t[n - 3].conjugated_form === '連用形' && (t[n - 3].pos_detail_1 !== '非自立' || /^(来る|くる)$/.test(t[n - 3].basic_form)) && !(n >= 4 && /^[てで]$/.test(t[n - 4].surface_form) && !/^(来る|くる)$/.test(t[n - 3].basic_form))) {
        // “Will you bring an extra chair?” → 持ってきますか (BW11, 2026-12-07): 〜てくる is a verb of its own, not a request already made.
        // 持ってきてくれますか.
        // Already a request (手伝ってくれますか / ポストしてもらえますか, AI47 G49 H45): not again.
        const x = Voice.te(t[n - 3].basic_form, t[n - 3].conjugated_type);
        if (x) fixed = t.slice(0, n - 3).map(z => z.surface_form).join('') + x + 'くれますか' + qm;
      } else if (n >= 2 && t[n - 1].pos === '動詞' && t[n - 1].conjugated_form === '基本形' && t[n - 1].pos_detail_1 !== '非自立' && !/^[てで]$/.test(t[n - 2].surface_form)) {
        // The draft can be a plain question too: 明日トマトに水をやる？ (AP06, 2026-12-06).
        const x = Voice.te(t[n - 1].basic_form, t[n - 1].conjugated_type);
        if (x) fixed = t.slice(0, n - 1).map(z => z.surface_form).join('') + x + 'くれますか' + qm;
      }
    }
    // “Shall I peel the apples for you?” → りんごの皮をむいてもいいですか (AW25, 2026-12-06): an offer drafted as asking permission.
    // The voices make an offer of 〜ましょうか (申そうか / いたしましょうか), so the end becomes 〜ましょうか. Should I … stays (it may ask for advice).
    if (tk && /^shall\s+i\b/i.test(enText.trim())) {
      // ゴミ箱を出してみませんか (CQ40, 2026-12-08): the offer drafted as an invitation.
      const b = fixed || std, m = b.match(/^(.*[てで])も(いい|良い|よろしい)(ですか|でしょうか)([？?]?)$/) || b.match(/^(.*[てで])()()みませんか([？?]?)$/);
      if (m) {
        const t = tk.tokenize(m[1]), n = t.length, v = n >= 2 && t[n - 2].pos === '動詞' ? t[n - 2] : null;
        const r = v && Voice.conj(v.basic_form, v.conjugated_type, 'renyo');
        if (r) fixed = t.slice(0, n - 2).map(z => z.surface_form).join('') + r + 'ましょうか' + (m[4] || '？');
      }
    }
    // 図書館は何時に閉まりますか (AW35, 2026-12-06): the English asks, the draft ends in か with no ？. 常体 then reads 閉まるの。
    // and loses the question. The ？ goes back before the voices.
    // “Would you mind opening the curtains?” → カーテンを開けてみませんか (BA34, 2026-12-06): an invitation (“why not try”), not the request.
    // Make it the request 開けてくれませんか; the voices then treat it like “Could you …?” (渡してくださらぬか).
    // “Would you mind turning the music down?” → 音楽を下げてよろしいですか (“may I lower it?”, BF17 / BC18, 2026-12-07):
    // with -ing the listener acts, so a permission question is the wrong way round. Make it a request.
    if (/^would you mind\s+\w+ing\b/i.test(enText.trim())) { const b = fixed || std, s = b.replace(/([てで])(?:も)?(?:よろしい|いい|構いません)(?:です)?か([？?]?)$/, '$1くれませんか$2'); if (s !== b) fixed = s; }
    // “Would you mind watering my ferns?” → シダに水をまきませんか (BL14, 2026-12-07): a bare 〜ませんか is an invitation too.
    // The verb goes into the て-form: 水をまいてくれませんか.
    if (tk && /^would you mind\s+\w+ing\b/i.test(enText.trim())) {
      const b = fixed || std, qm = (b.match(/[？?]$/) || ['？'])[0], t = tk.tokenize(b.replace(/[？?]$/, '')), n = t.length;
      if (n >= 4 && t[n - 1].surface_form === 'か' && t[n - 2].surface_form === 'ん' && t[n - 3].surface_form === 'ませ' && t[n - 4].pos === '動詞' && t[n - 4].conjugated_form === '連用形' && t[n - 4].pos_detail_1 !== '非自立') {
        const x = Voice.te(t[n - 4].basic_form, t[n - 4].conjugated_type);
        if (x) fixed = t.slice(0, n - 4).map(z => z.surface_form).join('') + x + 'くれませんか' + qm;
      }
    }
    // “Would you mind watering the roses?” → バラに水をまくのはよろしいですか (BT14, 2026-12-07): “is watering OK?” is the
    // permission question again, with のは. The verb goes into the て-form: 水をまいてくれませんか.
    if (tk && /^would you mind\s+\w+ing\b/i.test(enText.trim())) {
      const b = fixed || std, m = b.match(/^(.+)のは(?:よろしい|大丈夫|いい|構いません)(?:です|でしょう)?か([？?]?)$/);
      if (m) { const t = tk.tokenize(m[1]), v = t[t.length - 1]; const x = v && v.pos === '動詞' && v.conjugated_form === '基本形' && Voice.te(v.basic_form, v.conjugated_type); if (x) fixed = t.slice(0, -1).map(z => z.surface_form).join('') + x + 'くれませんか' + (m[2] || '？'); }
    }
    if (/^would you mind\b/i.test(enText.trim())) { const b = fixed || std, s = b.replace(/([てで])(?:み)?ませんか([？?]?)$/, '$1くれませんか$2'); if (s !== b && !/(くれ|もらえ|いただけ)ませんか/.test(b)) fixed = s; }
    if (/\?["')\s]*$/.test(enText.trim())) { const b = fixed || std, s = b.replace(/か[。.]?$/, 'か？'); if (s !== b) fixed = s; }
    let src = fixed || std, vocTail = null;
    // “Have you seen my green umbrella?” → 見たことがありますか (BT45, BB29, 2026-12-07): it asks where the thing is, not about
    // experience. 見ましたか, as the draft already says for AE02 / BP45.
    if (/^have you seen\b/i.test(enText.trim())) src = src.replace(/を見たことが(?:あります|ある)(?:の)?か([？?]?)$/, 'を見ましたか$1');
    // “Feed the rabbit” → うさぎに食べさせて (BT10) / “feeding the cat” → 猫に食べさせて (BS12, 2026-12-07): for an animal,
    // feed is 餌をあげる. Not for a baby or a person, where 食べさせる is right.
    if (/\b(?:feed|feeds|feeding|fed)\s+(?:the|my|your|our|his|her|their)\s+(?:cat|cats|dog|dogs|rabbit|rabbits|fish|goldfish|bird|birds|ducks?|hamster|horse|horses|chickens?|hens?|puppy|kitten|pets?|goat|goats)\b/i.test(enText)) src = src.replace(/[にを]食べさせ(?=て|ます|ません|る|た|よう|まし)/, 'に餌をあげ'); // 猫を食べさせて (CB38, 2026-12-07): with を too.
    // “Evening, neighbor.” → 夕方、隣人です / “Afternoon, sleepy.” → 午後、眠いです (BT01, BT48, 2026-12-07): the time of day said
    // alone is the greeting. こんばんは / こんにちは / おはよう; the word after it is then a vocative (greetVoc below).
    { const g = enText.match(/^\s*(?:good\s+)?(morning|afternoon|evening|night)(?:\s+night)?\s*[,!.]/i);
      // “Night night, Ollie.” → 夜の夜、オリー (CB01, 2026-12-07): night night too.
      // “Night, everyone, see you tomorrow.” → 夜、みんな (BZ50, 2026-12-07): Night, is good night.
      // 夜、夜、ポペット、ぐっすり眠れ (CX49, 2026-12-08): Night night drafted word for word (夜、夜、).
      if (g) src = src.replace(/^(?:朝|午前|午後|夕方|夜、夜|夜夜|夜の夜|夜|晩)(?:に)?、/, { morning: 'おはよう、', afternoon: 'こんにちは、', evening: 'こんばんは、', night: 'おやすみ、' }[g[1].toLowerCase()]); }
    // 常体: そうですね、みんな、食べよう (BU20, 2026-12-07): the polite interjection before the comma is left alone by the voices.
    if (voiceId === 'joutai') src = src.replace(/^そうですね、/, 'そうだね、');
    // “Hey, everybody, good morning.” → 皆さん、おはようございます (BX11, 2026-12-07): a greeting after the vocative is left alone by
    // the voices, so 常体 kept the polite form and the samurai and the lady had no mark. Give each voice its own good morning.
    if (/\bgood morning[.!]*\s*$/i.test(enText) && /^(joutai|samurai|ojou)$/.test(voiceId)) src = src.replace(/、おはようございます([。！!]?)$/, (m, p) => '、' + { joutai: 'おはよう', samurai: 'おはようでござる', ojou: 'ごきげんよう' }[voiceId] + (p || '。'));
    // 嬢: あなたの兄弟に挨拶してくれ (CX32, 2026-12-08): the voices leave the plain order てくれ at the end as it is, so 敬体 and the
    // lady kept a rough order. Make it てください first; each voice then gives its own (くだされ / くださいまし).
    if (/^(keitai|samurai|ojou)$/.test(voiceId)) src = src.replace(/([てで])くれ([。！!]?)$/, '$1ください$2');
    // 敬体: もう寝たほうがいいよ、遅いですよ (BX44, 2026-12-07): the casual よ of the advice before the comma stayed.
    if (/^(keitai|samurai|ojou)$/.test(voiceId)) src = src.replace(/^([^、。]*ほうが)いいよ、/, (m, a) => a + { keitai: 'いいですよ', samurai: 'よいぞ', ojou: 'よろしくてよ' }[voiceId] + '、');
    // “Right, kids, time for bed.” → そうです、子供たち (BV03) / “Right, everybody, let's eat.” → そうですね (BU20, 2026-12-07):
    // Right before a comma starts something; it does not agree. さあ.
    if (/^\s*right\s*,/i.test(enText)) src = src.replace(/^(?:そう(?:です|だ)?(?:ね)?|そうだね|その通り|右)、/, 'さあ、');
    // 常体・侍: おやすみ、あなた、朝に会いましょう (CY49, 2026-12-09): after the good-night greeting the voices do not reach the
    // see-you clause. Make it a sentence of its own so each voice ends it.
    if (/^\s*(?:good ?night|night(?: night)?|nighty night)\s*,[^.]*,\s*see you\b/i.test(enText)) src = src.replace(/^(おやすみ(?:なさい)?、[^、。]{1,8})、(?=[^、。]+[。！!]?$)/, '$1。');
    // 敬体・侍・嬢: 楽しんで、週末に会いましょう (BV06, 2026-12-07): the order before “see you …” was left casual. Give it the
    // voice's request ending; the voices only end the last clause.
    if ((en.imperative || /^\s*(?:have fun|have a good time|enjoy\b[^,]*|rest well|take it easy|drive safely|stay warm|stay safe|be good)\s*,/i.test(enText)) && /,\s*see you\b/i.test(enText) && /^(keitai|samurai|ojou)$/.test(voiceId)) src = src.replace(/^([^、。]{2,}[てで])、(?=[^、。]+[。！!]?$)/, '$1' + { keitai: 'ください', samurai: 'くだされ', ojou: 'くださいまし' }[voiceId] + '、');
    // 敬体: こんにちは、サンシャイン、元気？ (BT09, 2026-12-07): “how are you” after the greeting kept the casual 元気？.
    if (/\bhow are you\b/i.test(enText) && voiceId !== 'joutai') src = src.replace(/、元気[？?]$/, '、お元気ですか？');
    // “Whose scarf is this on the bench?” → このスカーフは誰? (BO23) / 自転車は? (BL27, 2026-12-07): “whose” lost its の,
    // so the question asks who the scarf is. Put back 誰のものですか.
    if (/^whose\b/i.test(enText.trim()) && !/誰の|どなたの|だれの/.test(src)) src = src.replace(/は(?:誰|だれ)?(?:ですか)?([？?])$/, 'は誰のものですか$1');
    // またね、またね (BG07, 2026-12-07): the draft said the same short phrase twice. Once is enough.
    src = src.replace(/^([^、。]{2,10})、\1([。！!]?)$/, '$1$2');
    // 花をありがとう、素敵な香りがします (BI34, 2026-12-07): only the last clause got a voice, so 敬体 kept ありがとう.
    // Thanks before a comma is a sentence of its own: 花をありがとう。素敵な香りがします。
    // 新しい家、おめでとう、素敵です (BL11, 2026-12-07): one short phrase may come before the thanks, with its own comma.
    src = src.replace(/^((?:[^、。]{1,12}、)?[^、。]*(?:ありがとう|おめでとう))、(?=[^、。]{2,})/, '$1。');
    // Sweet dreams → 良い夢を見て、朝に会いましょう (BJ20, 2026-12-07): a good-night greeting, not an order; 敬体 kept 見て.
    // Say it as おやすみなさい, which every voice already has (ゆるりと休まれよ / おやすみなさいませ).
    // ポストカード、ありがとうございます (BJ34, 2026-12-07): 常体 kept the polite thanks after a comma. Only 常体, only this shape:
    // a table entry for ありがとう in voice.js turned 〜をありがとう into 〜にありがとう, so it is not done there.
    if (voiceId === 'joutai') src = src.replace(/、ありがとうございま(?:す|した)([。！!]?)$/, '、ありがとう$1');
    // 明かりを消して、お願いします、寝ます (CG41, 2026-12-07): a “please” in the middle. 常体 says お願い, not お願いする.
    if (voiceId === 'joutai') src = src.replace(/、お願いします、/g, '、お願い、');
    // お弁当を忘れずに (CE25, 2026-12-07): a bare 〜ずに gets no voice (no marker for 侍・嬢, no です・ます for 敬). Say it as a request.
    if (voiceId !== 'joutai' && /\bdon'?t forget\b/i.test(enText)) src = src.replace(/を忘れずに([。！!]?)$/, 'を忘れないでください$1');
    // お弁当箱を忘れずに持っていきましょう (CJ25, 2026-12-07): “don't forget to take” became “let's take”. Same approved rule,
    // another draft shape: the ましょう after 忘れずに is the request.
    if (tk && /\bdon'?t forget\b/i.test(enText) && !/\b(let'?s|let us|we)\b/i.test(enText)) {
      const m = src.match(/^(.*忘れずに)(.+?)ましょう([。！!]?)$/);
      if (m) {
        const t = tk.tokenize(m[2]), v = t[t.length - 1];
        const ta = v && v.pos === '動詞' && v.conjugated_form === '連用形' && Voice.conj(v.basic_form, v.conjugated_type, 'ta');
        if (ta) src = m[1] + t.slice(0, -1).map(z => z.surface_form).join('') + ta.replace(/た$/, 'て').replace(/だ$/, 'で') + 'ください' + m[3];
      }
    }
    // この夏、フェンスを塗る必要があります (CK47, 2026-12-08; CJ47, BS38 the same shape): “should” is advice, not a need.
    // Verb + 必要があります → 〜たほうがいいです. Not for “should I / should we …?” (an offer or a question).
    if (tk && /\b(i|you|we|they|he|she|it)\s+should\b(?!\s+not)/i.test(enText) && !/^\s*should\b/i.test(enText) && !/\?\s*$/.test(enText)) {
      const m = src.match(/^(.*?)([^、。！!]*?)必要があります([。！!]?)$/);
      if (m) {
        const t = tk.tokenize(m[2]), v = t[t.length - 1];
        const ta = v && v.pos === '動詞' && v.conjugated_form === '基本形' && Voice.conj(v.basic_form, v.conjugated_type, 'ta');
        if (ta) src = m[1] + t.slice(0, -1).map(z => z.surface_form).join('') + ta + 'ほうがいいです' + m[3];
      }
    }
    // A polite reason left in plain speech: 暗くなりますから (CC26, 2026-12-07). Only the forms with one plain reading.
    if (voiceId === 'joutai') src = src.replace(/(て?い)ますから/g, '$1るから').replace(/([ぁ-ん一-龠々])りますから/g, '$1るから').replace(/しますから/g, 'するから').replace(/([^な])ですから/g, '$1だから');
    // 良い夢、小さな子 (BK04): the draft can drop を too. “Sweet dreams, little one” is the greeting + a vocative: keep the comma,
    // so the voices leave it as it is (おやすみ、ママ、パパ！ AH15); a vocative alone after 。 got a copula (小さな子です).
    // “Night night, sweet dreams.” → 夜の夜、良い夢 (BP48, 2026-12-07): the whole line is the good-night greeting. Sleep tight too (BR09).
    if (/^\s*(good night|night night|nighty night)\s*,?\s*(sweet dreams|sleep tight|sleep well)\s*[.!]*\s*$/i.test(enText)) src = 'おやすみなさい。';
    // “Good night, sleep well, kids.” (BS03, 2026-12-07): with a vocative after it. Keep the vocative, as Sweet dreams does.
    else if (/^\s*(good night|night night|nighty night)\s*,?\s*(sweet dreams|sleep tight|sleep well)\s*,\s*(?:my\s+)?[a-z]+(?:\s+[a-z]+)?\s*[.!]?\s*$/i.test(enText)) {
      const m = src.match(/、([^、。！!]{1,8})[。！!]?$/);
      // “Good night, sleep tight, my dear.” (BU09): the draft dropped the vocative and the last piece is the clause
      // ぐっすり眠ってね. Not a vocative.
      if (m && !/(?:て|で|ね)$/.test(m[1])) { src = 'おやすみ、' + m[1] + '。'; vocTail = m[1]; }
    }
    // “Good night, Sophie, sweet dreams.” → おやすみ、ソフィー、いい夢 (CG01, 2026-12-07): the voices put a copula on the last
    // piece (いい夢です = “it is a good dream”). The good night already says it: keep the greeting and the vocative.
    else if (/^\s*(good night|night night|nighty night|night)\s*,\s*(?:my\s+)?[a-z]+(?:\s+[a-z]+)?\s*,\s*(sweet dreams|sleep tight|sleep well)\s*[.!]?\s*$/i.test(enText)) {
      const m = src.replace(/、(?:良い|よい|いい|素敵な|すてきな)夢(?:を(?:見て|みて)?(?:ください|ね)?)?[。！!]?$/, '。').match(/^おやすみ(?:なさい)?、([^、。！!]{1,8})。$/);
      if (m) { src = 'おやすみ、' + m[1] + '。'; vocTail = m[1]; }
    }
    // “Sleep well, Grandma.” → よく眠れ、おばあちゃんです (ET50, 2026-12-10): said to an older relative it is the good-night greeting.
    else if (/^\s*sleep (?:well|tight)\s*,\s*(?:dad|mum|mom|daddy|mummy|gran|granny|grandad|grandpa|grandma|nan|nana)\s*[.!]?\s*$/i.test(enText)) {
      const m = src.match(/、([^、。！!]{1,8})[。！!]?$/);
      if (m && !/(?:て|で|ね)$/.test(m[1])) { src = 'おやすみ、' + m[1] + '。'; vocTail = m[1]; }
    }
    // “What a cheerful little bakery!” → なんて陽気な小さなパン屋さん！ (BP36): with no でしょう the voices put です on it
    // (なんて…パン屋さんです！). Supply でしょう, as the other drafts of “What a …!” have.
    if (/^\s*what an?\b/i.test(enText) && /^なんて[^、。]*[^、。うょのね]！$/.test(src)) src = src.replace(/！$/, 'でしょう！');
    if (/^\s*sweet dreams\b/i.test(enText)) {
      const voc = /^\s*sweet dreams\s*,\s*(?:my\s+)?[a-z]+(?:\s+[a-z]+)?\s*[.!]?\s*$/i.test(enText);
      // 素敵な夢、ダーリン (BL01, 2026-12-07): the draft can say 素敵な too.
      // 良い夢を見てください、朝食でお会いしましょう (BM02, 2026-12-07): with ください too.
      // いい夢だ、眠そうな王子様 (BX01, 2026-12-07): with だ / です too.
      src = src.replace(/^(?:良い|よい|いい|素敵な|すてきな)夢(?:を(?:見て|みて)?(?:ください|ね)?|だ|です)?[、。]/, voc ? 'おやすみ、' : 'おやすみなさい。');
      if (voc) { const m = src.match(/^おやすみ、([^、。！!]+)[。！!]?$/); if (m) vocTail = m[1]; }
    }
    // おやすみなさい、ぐっすり眠って、小さな子よ (BM49, 2026-12-07): a vocative at the end hides the last clause from the voices,
    // so 敬体 kept the casual 眠って. Take the vocative off, voice the rest, and put it back unchanged.
    // ぐっすり眠って、また明日 (BE40, 2026-12-07): a parting phrase after the comma takes no ending (また明日です).
    // Voice the part before it and put the phrase back unchanged.
    // 幸運を祈ります。また後でね (BF07) / お誕生日おめでとう、良い一日を (BF40): after 。 too, with ね, and “have a good day”.
    // 嬢: 金曜日に駅で会いましょう (BN04, BL05, 2026-12-07): a bare 会いましょう has no mark of the lady. お会いしましょう, which
    // her voice already turns into お会いいたしましょう (BN05).
    if (voiceId === 'ojou') src = src.replace(/(^|[^お])会いましょう(?!か)/g, '$1お会いしましょう');
    // 常体・侍: また会いましょう、体に気をつけて (BQ48, 2026-12-07): a ましょう before the comma is left alone by the voices
    // (only the last clause gets its ending). Make it the plain volitional first: また会おう、 / 侍 また会おうぞ、.
    if (tk && (voiceId === 'joutai' || voiceId === 'samurai')) {
      const m = src.match(/^([^、。]*?)ましょう、/);
      if (m) {
        const t = tk.tokenize(m[1]), v = t[t.length - 1];
        const u = v && v.pos === '動詞' && v.conjugated_form === '連用形' && Voice.conj(v.basic_form, v.conjugated_type, 'u');
        if (u) src = t.slice(0, -1).map(z => z.surface_form).join('') + u + (voiceId === 'samurai' ? 'ぞ' : '') + src.slice(m[0].length - 1);
      }
    }
    // さようなら、子供たち、元気でね (BQ49, 2026-12-07): “be good / take care” as a parting phrase. 敬体 and the lady drop the casual ね
    // (お元気で), the samurai says 達者でな.
    const bye = src.match(/([、。])((?:また明日|また朝に|またね|また後で|また来週|また来月|また来年|また週末|また今度|また次回|じゃあね|元気で|おやすみ(?:なさい)?|(?:良い|よい|いい|素敵な|すてきな)(?:一日|週末|旅|夜)を)(?:ね)?)([。！!]?)$/);
    if (bye) src = src.slice(0, bye.index) + '。';
    // 気をつけて、子供たち、また明日ね (BR06) / 良い一日を、ハニー (BR50, 2026-12-07): the vocative can come before the parting
    // phrase, or after one with nothing to voice. Read it after the parting phrase is taken off.
    let tailVoc = null;
    // 家まで送ってくれてありがとう。デイブ。(CW22) / おやすみなさい。ダーリン。(CW49, 2026-12-08): an earlier step (thanks, sweet
    // dreams) cut the vocative off with 。, so the voices gave it a copula (デイブです). Read it as the vocative again.
    if (!vocTail) {
      const m = src.match(/^(.{2,}?[^。、])。([ァ-ヶー・]{2,8}|愛しい人)。$/);
      if (m && (/,\s*[A-Z][a-z]+\s*(?:,[^,]*)?[.!]?\s*$/.test(enText) || /,\s*(?:my\s+)?(?:darling|sweetheart|honey|dear|love|pet|mate|sweetie)\s*(?:,[^,]*)?[.!]?\s*$/i.test(enText))) { src = m[1] + '。'; tailVoc = '、' + m[2] + '。'; }
    }
    // “Sleep tight, my little star.” → 私の小さな星です (BW02, 2026-12-07): “my (little / dear …) X” at the end is a vocative too.
    if (!vocTail && (/,\s*(?:my\s+(?:(?:little|dear|sweet|brave|darling|precious|lovely)\s+)?[a-z]+|(?:my\s+)?(?:little one|darling|sweetheart|honey|dear|kids|children|everyone|everybody|guys|buddy|son|sweetie|mate|love|kiddo|pal|champ|you two|you lot|folks|pet))\s*(?:,[^,]*)?[.!]?\s*$/i.test(enText)
        // “See you at lunch, Mina.” → ランチで会いましょう、ミナです (BY33, 2026-12-07): a name at the end is a vocative too
        // (one capitalized word in the English, katakana in the draft).
        || (/,\s*[A-Z][a-z]+\s*[.!]?\s*$/.test(enText) && /、[ァ-ヶー・]{2,8}[。！!]?$/.test(src))
        // “See you on Monday, Mr Evans.” → 月曜日に会いましょう、エバンスさんです (EN50, 2026-12-10): a title and a surname too.
        || (/^[^,]+,\s*(?:Mr|Mrs|Ms|Miss|Dr)\.?\s+[A-Z][a-z]+\s*[.!]?\s*$/.test(enText) && !/^\s*(?:good (?:morning|afternoon|evening|night)|hello|hi|hey|goodbye|bye|morning)\s*,/i.test(enText) && /、[^、。！!？?]{1,6}(?:さん|先生|博士)[。！!]?$/.test(src))
        // あのセーターは本当によく似合っています、お父さんです (DD28, 2026-12-09): a family word after a full statement is a vocative too.
        // Only with 4+ words before it: “Morning, Gran!” / “Welcome back, Dad!” keep the greeting path (祖母上・父上).
        || (/^\s*(?:\S+\s+){3,}\S+,\s*(?:(?:auntie|aunty|aunt|uncle|cousin|nan|gran|grandma|grandad|grandpa)\s+[A-Z][a-z]+|dad|mum|mom|gran|granny|grandad|grandpa|grandma|nan|nana|auntie|uncle)\s*[.!]?\s*$/i.test(enText) && /、[^、。！!？?]{1,8}[。！!]?$/.test(src))
        // “Sleep tight, Max, see you tomorrow.” → ぐっすり眠れ、マックスです、また明日 (CI01, 2026-12-07): the name can come before
        // the parting phrase. The parting phrase is off by now (bye), so the name is at the end of src.
        || (bye && /,\s*[A-Z][a-z]+\s*,[^,]+$/.test(enText) && /、[ァ-ヶー・]{2,8}[。！!]?$/.test(src)))) {
      const m = src.match(/^(.{4,})、([^、。！!？?]{1,8})([。！!]?)$/);
      // 侍: 後で会おうぞ、相棒でござる (BT49, 2026-12-07): the samurai's volitional above ends in ぞ.
      // ぐっすり眠れ、テオです (BZ01, 2026-12-07): the plain imperative before the vocative ends in れ / ろ.
      // 心配しないでください、相棒です / よくやりました、愛です (sweep XB10, XE45, 2026-12-07): mate / love / kiddo / you two are vocatives
      // too, and a past tense (た) can come before one.
      // さようなら、愛しい人です、良い一日を (CK50, 2026-12-08): a greeting or parting word can come before the vocative too
      // (an endearment only: a family word or a name keeps the greeting path, as 母上 / お母様 in AL46・CJ50).
      // あの帽子が本当に似合いますね、おばあちゃんだ (DG28, 2026-12-09): a statement ending in ね / よ before the vocative too.
      // Only after a predicate (ますね・ですよ・たね …): また明日ね、サム (CB33) and 小さな子よ、… (DA49) keep their own paths.
      if (m && (/[てでいうくぐすつぬぶむるをぞれろた]$/.test(m[1]) || /(?:ます|です|だ|た|る|い)[ねよ]$/.test(m[1]) || /^(?:さようなら|バイバイ|こんにちは|こんばんは|おはよう(?:ございます)?)$/.test(m[1]) && /^\s*\w+,\s*(?:love|pet|petal|mate|darling|sweetheart|honey|dear|kiddo|pal|champ|sweetie)\s*,/i.test(enText))) { src = m[1] + '。';
        // 似合っているでござる、おばあちゃん (DF28・DG28, 2026-12-09): a family vocative kept as drafted missed the samurai's 祖母上
        // and the lady's おばあ様, which the greeting path gives (AI15). Use the same words.
        const fam = { samurai: { 'おばあちゃん': '祖母上', 'おじいちゃん': '祖父上', 'お母さん': '母上', 'お父さん': '父上', 'ママ': '母上', 'パパ': '父上' }, ojou: { 'おばあちゃん': 'おばあ様', 'おじいちゃん': 'おじい様', 'お母さん': 'お母様', 'お父さん': 'お父様', 'ママ': 'お母様', 'パパ': 'お父様' } }[voiceId];
        const titled = voiceId === 'samurai' && /,\s*(?:Mr|Mrs|Ms|Miss)\.?\s+[A-Z][a-z]+\s*[.!]?\s*$/.test(enText) ? m[2].replace(/さん$/, '殿') : m[2];
        tailVoc = '、' + ((fam && fam[m[2]]) || titled) + (m[3] || '。'); }
    }
    // “Morning, sleepyhead.” → おはようございます、眠い頭です (BS47, 2026-12-07): after a greeting, the one word left is a
    // vocative, whatever the word is. The voices put an ending on it; take that ending off after the voice step (fixEnd).
    // Voicing the greeting alone instead gave こんばんはです and lost 祖母上 (AJ15, AI15), so the voice step still sees the vocative.
    const greetVoc = !vocTail && !tailVoc && /^\s*(?:good\s+)?(?:morning|afternoon|evening|hi|hello|hey)\s*,\s*(?:my\s+)?[a-z]+(?:\s+[a-z]+)?\s*[.!]?\s*$/i.test(enText)
      && /^(?:おはよう(?:ございます)?|こんにちは|こんばんは|やあ|ねえ|ハイ)、[^、。！!？?]{1,8}[。！!]?$/.test(src)
      // “See you next week, Hana.” → また来週、ハナです (CA33, 2026-12-07): a parting phrase + a name is the same shape.
      || !vocTail && !tailVoc && /,\s*[A-Z][a-z]+\s*[.!]?\s*$/.test(enText)
      // また明日ね、おじいちゃんです (EH50, 2026-12-10): a family word after the parting phrase too.
      && (/^(?:また(?:明日|後で|来週|来月|来年|週末|今度|次回|ね)?ね?|また[^、。！!？?]{1,8}|じゃあね|さようなら|バイバイ|おやすみ(?:なさい)?)、[ァ-ヶー・]{2,8}[。！!]?$/.test(src)
        || /^(?:また(?:明日|後で|来週|来月|来年|週末|今度|次回|ね)?ね?|また[^、。！!？?]{1,8}|じゃあね)、(?:お(?:じい|ばあ|父|母|兄|姉|じ|ば)(?:ちゃん|さん)|パパ|ママ)[。！!]?$/.test(src));
    // 敬体: 気をつけてください、また来週ね (BK15, 2026-12-07) mixed a casual ね into polite speech. Drop ね; またね / じゃあね → ではまた (as BG07).
    const byeText = bye && /^元気で/.test(bye[2]) ? ({ keitai: 'お元気で', samurai: '達者でな', ojou: 'お元気で' }[voiceId] || bye[2]) : bye && (/^(keitai|samurai|ojou)$/.test(voiceId) ? (/^(またね|じゃあね)$/.test(bye[2]) ? (voiceId === 'samurai' ? 'いずれまた' : 'ではまた') : bye[2].replace(/^(また(?:明日|後で|来週|来月|来年|週末|今度|次回))ね$/, '$1')) : bye[2]);
    // 侍・嬢: ゆっくりしてくだされ、またね / さらばでござる、皆さん、また来週ね (BS49, BS06, 2026-12-07): the casual ね does not fit
    // them either. The samurai says いずれまた (as his See you later), the lady ではまた, and both drop ね after また来週 etc.
    const addBye = sg => { if (!bye) return sg; const a = sg.slice(), l = a[a.length - 1]; if (bye[1] === '、') { if (l && l.t === '。') a.pop(); else if (l && /。$/.test(l.t)) a[a.length - 1] = { ...l, t: l.t.slice(0, -1) }; } return a.concat([{ t: (bye[1] === '、' ? '、' : '') + byeText + (bye[3] || '。') }]); };
    // 常体 keeps no honorific for a family member or a greeting about health: おばあ様はいかがお過ごしですか → おばあさんは元気にしてる？ (AP35, 2026-12-06).
    if (voiceId === 'joutai') { const s = src.replace(/(おばあ|おじい|お祖母|お祖父|お母|お父|お姉|お兄)様/g, (m, a) => ({ お祖母: 'おばあ', お祖父: 'おじい' }[a] || a) + 'さん').replace(/はいかがお過ごし(ですか|でしょうか)([？?])$/, 'は元気にしてる$2'); if (s !== src) { src = s; fixed = s; } }
    // Stage 3: the voice's endings for this listener only. Stage 4: glossary, honorifics and (character-heavy) variety.
    // A request asked as a question (can you / could you / will you / would you …?): 常体 drops の (AH45, 2026-12-05).
    const req = /(^|,\s*)(please\s+)?(can|could|will|would)\s+you\b[^?]*\?\s*$/i.test(enText.trim());
    // Shall I / should I …? is an offer, not an invitation (samurai 申そうか / ojou お〜いたしましょうか, 2026-12-06).
    // “Hi, Mrs Kelly, can I help you with those bags?” is one too (EW01, 2026-12-10).
    const offer = /^(shall|should)\s+i\b/i.test(enText.trim()) || /\b(?:can|could|may|shall) i (?:help you|take your)\b/i.test(enText) && /ましょうか/.test(src), lets = /\b(let['’]s|let us)\b/i.test(enText);
    // After the voice step:
    // 侍 傘がドアのそばにござるのでござるか (BK27, 2026-12-07): ある became ござる and the question の also got でござるか.
    // おやすみ、小さな子です (BK04): a vocative after the greeting takes no ending.
    const fixEnd = sg => {
      let a = sg.map(s => ({ ...s }));
      for (let i = 0; i + 1 < a.length; i++) if (/ござる$/.test(a[i].t) && /^のでござるか/.test(a[i + 1].t)) a[i + 1].t = a[i + 1].t.replace(/^のでござるか/, 'か');
      a.forEach(s => { s.t = s.t.replace(/ござるのでござるか/g, 'ござるか'); });
      if (vocTail) {
        // 侍 拙者の小さなクマでござる (BV09, 2026-12-07): the voice turned 私の into 拙者の / わたくしの, so the vocative
        // did not match. Match it without the 私の.
        const vt = vocTail.replace(/^私の/, '');
        const j = a.findIndex(s => s.t.endsWith(vt));
        if (j >= 0) { let k = j + 1; while (k < a.length && !/^[。！!？?]/.test(a[k].t)) k++; a = a.slice(0, j + 1).concat(k < a.length ? a.slice(k) : [{ t: '。' }]); }
      }
      // 常体・侍: 朝食でお会いしよう (BM02, 2026-12-07): the humble お会いする does not fit a plain volitional. 会おう.
      if (voiceId === 'joutai' || voiceId === 'samurai') for (let i = 0; i + 1 < a.length; i++) if (/お会い$/.test(a[i].t) && /^しよう/.test(a[i + 1].t)) { a[i].t = a[i].t.replace(/お会い$/, '会'); a[i + 1].t = a[i + 1].t.replace(/^しよう/, 'おう'); }
      // さようならです、また次回 (BR49, 2026-12-07): a greeting left alone before the parting phrase takes no ending.
      for (let i = 0; i < a.length; i++) {
        a[i].t = a[i].t.replace(/^(さようなら|バイバイ)(?:です|だ)(?=[、。！!]|$)/, '$1');
        if (/^(?:さようなら|バイバイ)$/.test(a[i].t) && a[i + 1] && /^(?:です|だ)(?=[、。！!]|$)/.test(a[i + 1].t)) a[i + 1].t = a[i + 1].t.replace(/^(?:です|だ)/, '');
      }
      // 侍 ぐっすり眠ってくだされ、私の小さな星 (BW02, 2026-12-07): the vocative is put back as drafted, so its 私の skipped the
      // voice. Say it the way the voice says it everywhere else.
      const tv = tailVoc && tailVoc.replace(/^、私の/, '、' + ({ samurai: '拙者の', ojou: 'わたくしの' }[voiceId] || '私の'));
      if (tailVoc && bye) { const last = a.pop(); a.push({ t: tv.replace(/[。！!]$/, '') }); a.push(last); }
      else if (tailVoc) { const l = a[a.length - 1]; if (l && l.t === '。') a.pop(); else if (l && /[。！!]$/.test(l.t)) a[a.length - 1] = { ...l, t: l.t.slice(0, -1) }; a.push({ t: tv }); }
      if (greetVoc) { const s = a.map(x => x.t).join(''); const t = s.replace(/(、[^、。！!？?]{1,8}?)(?:でござる|でございます|ですわ|ですの|です|だ)([。！!]?)$/, '$1$2'); if (t !== s) a = [{ t }]; }
      // また来月ね、トム (CD33・CB33, 2026-12-07): once the copula is off the name, the parting phrase is left with no voice.
      // 敬 drops the casual ね (as line “byeText”); 侍 / 嬢 say “let us meet again” in their own way.
      if (greetVoc && /^(keitai|samurai|ojou)$/.test(voiceId)) {
        const s = a.map(x => x.t).join('');
        const t = s.replace(/^また(明日|後で|来週|来月|来年|週末|今度|次回)ね?、/, (m, w) => ({ keitai: 'また' + w + '、', samurai: 'また' + w + '会おうぞ、', ojou: 'また' + w + 'お会いいたしましょう、' }[voiceId]));
        // また次の金曜日、オリバー (CL33, 2026-12-08): a day that is not in the list above takes に.
        const t2 = t !== s ? t : s.replace(/^また([^、。！!？?]{1,8}?)に?ね?、/, (m, w) => ({ keitai: m, samurai: 'また' + w + 'に会おうぞ、', ojou: 'また' + w + 'にお会いいたしましょう、' }[voiceId]));
        if (t2 !== s) a = [{ t: t2 }];
      }
      // お先にどうぞです / ほら、どうぞです (sweep XF08・XF09, 2026-12-08): どうぞ takes no ending.
      { const s = a.map(x => x.t).join(''); const t = s.replace(/どうぞ(?:でござる|でございます|ですわ|ですの|です|だ)([。！!]?)$/, 'どうぞ$1'); if (t !== s) a = [{ t }]; }
      // 皆さん、おはようだ / 皆様、ごきげんようですわ (BX11): the good morning given above still got the voice's ending.
      { const s = a.map(x => x.t).join(''); const t = s.replace(/、(おはよう|ごきげんよう)(?:ですわ|ですの|です|だ)([。！!]?)$/, '、$1$2'); if (t !== s) a = [{ t }]; }
      return a;
    };
    // Where shall we meet? → 侍 どこで会おうではござらぬか / 嬢 どこで会いませんの (EI44, 2026-12-10): with a question word it is
    // not an invitation. 侍 どこで会うでござるか, 嬢 どこでお会いしますの.
    if (/^(?:samurai|ojou)$/.test(voiceId) && /^\s*(?:where|when|what|which|who|how)\b[^?]*\bshall\b/i.test(enText)) src = src.replace(/ましょうか([？?])$/, 'ますか$1').replace(/(^|[^お])会いますか([？?])$/, voiceId === 'ojou' ? '$1お会いしますか$2' : '$1会いますか$2');
    // 侍 お腹いっぱいです、かたじけない (ET42, 2026-12-10): the polite です before the thanks was left as it was.
    if (voiceId === 'samurai') src = src.replace(/^([^、。]+)です、(?=(?:どうも)?ありがとう)/, '$1でござる、');
    if (voiceId === 'ojou') src = src.replace(/^([^、。]+)です、(?=(?:どうも)?ありがとう)/, '$1ですわ、');
    // 本当にごめんなさい、… (EU08, 2026-12-10): the adverb hid the apology from the voices, so every voice kept ごめんなさい.
    src = src.replace(/^(?:本当に|とても|大変|誠に)(?:ごめんなさい|申し訳ありません|すみません)、/, m => ({ joutai: '本当にごめん、', samurai: 'まことに申し訳ござらぬ、', ojou: '本当にごめんあそばせ、' }[voiceId] || m));
    // 気に入っていただけてうれしいよ (EU48) / お越しいただく必要はないよ (I39): the humble いただく is too polite for 常体 and the samurai.
    if (voiceId === 'joutai' || voiceId === 'samurai') src = src.replace(/お越しいただ(?=[くけいき])/g, '来ていただ').replace(/([てで])いただけ(?=て|ま|る|た)/g, '$1もらえ').replace(/([てで])いただく(?=必要|こと)/g, '$1もらう');
    // また明日ね、アンダーセンさん、よく眠って (EZ50, 2026-12-10): また明日ね was only voiced when the line ended with the name.
    if (/^\s*see you (?:tomorrow|next \w+)\b/i.test(enText)) src = src.replace(/^(また(?:明日|来週|来月|来年))(?:ね)?、(?=[^、。]+、)/, (m, d) => d + ({ keitai: '', joutai: 'ね', samurai: '会おうぞ', ojou: 'お会いいたしましょう' }[voiceId] ?? '') + '、');
    // 誰が…連れて行ってくれるの？ (FC44, 2026-12-10): a question about who, not a request to the listener.
    if (/^\s*who\b/i.test(enText)) src = src.replace(/^誰が(.+?[てで])(?:くれるの|くれる|くれますか|くれるのですか|もらえますか)([？?])$/, '$1くれるのは誰ですか$2');
    // 月曜日にお会いしましょう、ビアンキ殿、そして… (FC50): voiced only when the name ended the line.
    if (/^\s*see you\b/i.test(enText) && (voiceId === 'samurai' || voiceId === 'ojou')) src = src.replace(/^([^、。]+?[にで])(?:お会いし|会い)ましょう、(?=[^、。]+、)/, (m, d) => d + (voiceId === 'samurai' ? '会おうぞ、' : 'お会いいたしましょう、'));
    // 必要ありません、かたじけない (FF08, 2026-12-10): the clause before a closing thank-you kept its polite ending.
    if (voiceId === 'samurai' || voiceId === 'ojou') src = src.replace(/(必要|要り|いり)(ありません|ません)、(?=ありがとう)/, (m, a, b) => (voiceId === 'samurai' ? (a === '必要' ? '必要ござらぬ' : a.slice(0, -1) + 'らぬ') : a + b + 'わ') + '、');
    // “Excuse me, Mr Tanaka, …” → ごめん、田中さん / 申し訳ござらぬ (EP01, 2026-12-10): it gets attention, it is not an apology.
    if (/^\s*excuse me\s*,/i.test(enText) && (voiceId === 'joutai' || voiceId === 'samurai')) src = src.replace(/^(?:すみません|すいません|失礼します|失礼ですが|ごめんなさい)、/, voiceId === 'joutai' ? 'あの、' : '失礼いたす、');
    // 744 (EO43, 2026-12-10): a question about the listener's family: 兄は → お兄さんは. Questions only: “Stop teasing your sister!” is a
    // parent's line and keeps 妹. The samurai and the lady have 兄上 / お兄様 already.
    if (/^(?:keitai|joutai)$/.test(voiceId) && /\?\s*$/.test(enText) && /\byour (?:(?:older|elder|big|younger|little) )?(?:brother|sister|mother|father|grandmother|grandfather)\b/i.test(enText) && !/\b(?:my|our|his|her|their) (?:\w+ )?(?:brother|sister|mother|father|grandmother|grandfather)\b/i.test(enText))
      src = src.replace(/(^|[、。 ]|あなたの)(兄|姉|母|父|祖母|祖父|弟|妹)(?=[はがもをにとの])/g, (m, a, b) => a + ({ 兄: 'お兄さん', 姉: 'お姉さん', 母: 'お母さん', 父: 'お父さん', 祖母: 'おばあさん', 祖父: 'おじいさん' }[b] || b + 'さん'));
    // 2人用のテーブルを予約したいのですが。 (EJ46, 2026-12-10): no voice touched it. Back to たいです, which each voice ends in its own way.
    if (voiceId !== 'keitai') src = src.replace(/たいのですが([。]?)$/, 'たいです$1');
    // 予約を変更したいと思うよ (EL46): the same for たいと思います after “I'd like to”.
    if (voiceId !== 'keitai' && /^\s*(?:[a-z]+,\s*)?i(?:'d| would) like to\b/i.test(enText)) src = src.replace(/たいと思います([。]?)$/, 'たいです$1');
    // これにします、ありがとう → 侍 これにするでござる、かたじけない (Sho OK 2026-12-27): only the last clause got a voice. The one clause right
    // before a closing thank-you is voiced like the end of a sentence; everything else is the line as it was. An apology, congratulations,
    // a set phrase, a quotation and a dialect negative (行けんです) stay as drafted.
    const STAY = /(?:す(?:み|い)ません|ごめんなさい|申し訳(?:あり|ござい)ません|申し訳ないです|失礼(?:し|いたし|致し)ま(?:す|した)|お?詫び(?:し|いたし|致し|申し上げ)ま(?:す|した)|(?:ごちそう|ご馳走|御馳走|お疲れ|おつかれ|御疲れ|ご苦労|ごくろう|御苦労)(?:様|さま)(?:でした|です)|お祝い(?:し|いたし|致し|申し上げ)ます|ございま(?:す|した)|(?:^|[、。！？])(?:です|でした|ます|ました|ません))(?:でした)?$/;
    const inQuote = t => ['「」', '『』', '“”', '‘’', '（）', '()'].some(([a, b]) => t.split(a).length > t.split(b).length) || t.split('"').length % 2 === 0;
    const dialectNo = t => { const m = t.match(/^(.*(?<!ませ)ん)(?:です|でした)$/s), w = m && tk.tokenize(m[1].split(/[、。！？]/).pop()).pop().surface_form; return !!m && /^ん?$/.test(w.slice(-1) === 'ん' && w.length > 1 ? 'x' : w) && !/[うくぐすつぬぶむるたいだな]ん$/.test(m[1]); };
    const THANKS = /^(?:(?:どうも|本当に|ほんとうに|ほんとに|まことに|誠に|いつも|わざわざ|いろいろと?)){0,3}(?:かたじけな|ありがと)/;
    // 降ります is 降る (rain) or 降りる (get off), and the reader mixes them up (そろそろ降るでござる): that clause stays as drafted.
    const speakUp = o => {
      const whole = Voice.transform(src, voiceId, tk, o), at = [];
      if (voiceId === 'samurai') for (const m of src.matchAll(/、(?=(?:どうも|本当に|ほんとうに|ほんとに|誠に|いつも|わざわざ|いろいろと?){0,3}ありがとう(?:ございま(?:す|した))?[ねよ]?[…〜～ー♪]*(?:$|[、。！!？?](?!と(?:言|いう(?!か|より)|いっ(?!ても)|伝|書|答|話))))/g)) {
        const pre = src.slice(0, m.index);
        if (/(?:ます|ました|ません|です|でした)$/.test(pre) && !STAY.test(pre) && !dialectNo(pre) && !/降り(?:ます|ました|ません|ませんでした|たい[^、。]*|たく[^、。]*)$/.test(pre) && !inQuote(pre)) at.push(m.index);
      }
      if (!at.length) return whole;
      const cut = Voice.transform(src.split('').map((c, i) => at.includes(i) ? '。' : c).join(''), voiceId, tk, o);
      // Clauses with their places: [start, end, the mark after it].
      const clauses = sg => [...sg.map(x => x.t).join('').matchAll(/([^、。！？!?]*)([、。！？!?]|$)/g)].map(m => [m.index, m.index + m[1].length, m[2], m[1]]);
      const W = clauses(whole), C = clauses(cut);
      if (W.length !== C.length) return whole;
      const part = (sg, a, b) => { let p = 0; const out = []; for (const x of sg) { const t = x.t.slice(Math.max(0, a - p), Math.max(0, b - p)); p += x.t.length; if (t) out.push(t === x.t ? x : { ...x, t }); } return out; };
      const out = []; let from = 0;
      W.forEach((w, i) => { if (w[2] === '、' && C[i][2] === '。' && W[i + 1] && THANKS.test(W[i + 1][3])) { out.push(...part(whole, from, w[0]), ...part(cut, C[i][0], C[i][1])); from = w[1]; } });
      return out.concat(part(whole, from, Infinity));
    };
    let plainVoice = addBye(speakUp(persona ? { addr, excl: en.exclaim, req, offer, lets } : req ? { req: true } : undefined));
    const self = /^(i|we)('m|'ve|'ll|'d)?\s/i.test(enText.trim()) && !en.question;
    // “Feed the cat, she is hungry.” → 彼女はお腹が… (BD21, 2026-12-07): 彼 / 彼女 → あの方 is for people. When the English
    // has an animal and he / she, the pronoun is the animal: keep 彼 / 彼女.
    const gloss = glossFor(voiceId);
    // Only when the animal comes first: “She walks her dog” is a person (BD49).
    const anI = enText.search(/\b(cat|dog|puppy|kitten|bird|parrot|horse|pony|cow|goat|sheep|hen|chicken|rabbit|hamster|fish|duck|pig|mare|calf|lamb)s?\b/i), heI = enText.search(/\b(she|he|her|him|his)\b/i);
    // 嬢: あの方は振り返ることさえ… (LH35・LH46, 2026-12-10): one's own child is not あの方.
    const ownChild = /\b(?:my|our) (?:\w+ )?(?:son|daughter|youngest|eldest|oldest|child|kid|baby|little one|grandson|granddaughter|niece|nephew)\b/i.test(ctx + ' ' + enText);
    if ((anI >= 0 && heI > anI) || petCtx(enText, ctx) || ownChild) { delete gloss['彼']; delete gloss['彼女']; }
    let segs = persona ? addBye(speakUp({ addr, excl: en.exclaim, gloss, strong, self, req, offer, lets })) : plainVoice;
    if (persona) segs = translatorInterjection(segs, voiceId);
    if (strong) segs = varyEndings(segs, voiceId, emotion, opts.prevEnd);
    segs = fixEnd(segs); plainVoice = fixEnd(plainVoice);
    if (voiceId === 'samurai') { segs = samuraiNames(segs, enText, tk); plainVoice = samuraiNames(plainVoice, enText, tk); }
    if (voiceId === 'joutai') segs = plainVoice = casualEnd(plainVoice, enText, tk);
    // 常体: 恥ずかしがり屋が、すでに… / 医者から、 (LG36, 2026-12-10): です before が / けど / から was dropped, after a noun too. だけど / だから.
    if (voiceId === 'joutai') {
      const J = segs.map(s => s.t).join(''); let K = J;
      for (const m of src.matchAll(/([^、。]+?)(?:です|だ)(が|けど|けれど|から)(?=、)/g)) {
        const t = tk.tokenize(m[1]).pop(); if (!t || /^[のん]$/.test(t.surface_form)) continue;
        const w = t.surface_form, e = m[2] === 'から' ? 'から' : 'けど', at = [w + m[2] + '、', w + 'だ' + m[2] + '、'].find(x => K.includes(x));
        if (at) K = K.replace(at, w + (t.pos === '名詞' ? 'だ' : '') + e + '、');
      }
      if (K !== J) segs = plainVoice = [{ t: K, o: J, k: 'end', n: 'the ending of this voice' }];
    }
    // 敬体: 行くんです → 行くのです (Haiku drafts, 2026-12-13): the polite line keeps the draft's spoken んです.
    if (voiceId === 'keitai' && /んで(?:す|した)/.test(src)) {
      const J = segs.map(s => s.t).join(''); let K = J;
      for (const m of src.matchAll(/([^、。？！]{1,3})んで(す|した)/g)) K = K.replace(m[1] + 'ので' + m[2], m[1] + 'んで' + m[2]);
      if (K !== J) segs = [{ t: K, o: J, k: 'end', n: 'the ending of this voice' }];
    }
    // 昨夜は少々は寝まして (LG08): 少しは stays.
    if (voiceId === 'ojou') segs.forEach((s, i) => { if (s.t === '少々' && segs[i + 1] && /^は/.test(segs[i + 1].t)) { s.t = '少し'; delete s.k; } });
    // 私もあなたと同じですよ / 同じです (EU44, 2026-12-10): the voices skipped the copula after 同じ.
    { const J = segs.map(s => s.t).join(''), K = voiceId === 'joutai' ? J.replace(/同じです(?:よ)?([。！]?)$/, '同じだよ$1') : voiceId === 'samurai' ? J.replace(/同じです([。！]?)$/, '同じでござる$1') : voiceId === 'ojou' ? J.replace(/同じです([。！]?)$/, '同じですわ$1') : J; if (K !== J) { segs = [{ t: K, o: J, k: 'end', n: 'the ending of this voice' }]; if (voiceId === 'joutai') plainVoice = segs; } }
    // チケットを2枚お願いするよ (EW35, 2026-12-10): an order at a counter is 〜をお願い, as with please (ER37).
    if (voiceId === 'joutai' && /^\s*(?:i'd|i would|we'd) like\b(?! to\b)/i.test(enText)) { const J = segs.map(s => s.t).join(''), K = J.replace(/お願いするよ([。！]?)$/, 'お願い$1'); if (K !== J) segs = plainVoice = [{ t: K, o: J, k: 'end', n: 'the ending of this voice' }]; }
    // 私のヘッドフォンを見たの？ (Sho, 2026-12-10): asking after a lost thing is 見かけなかった？, without の.
    if (voiceId === 'joutai') { const J = segs.map(s => s.t).join(''), K = J.replace(/見かけなかったの(?=[？?])/g, '見かけなかった'); if (K !== J) segs = plainVoice = [{ t: K, o: J, k: 'end', n: 'the ending of this voice' }]; }
    // こんにちはです / はいだよ (2026-12-10): a greeting or a yes / no from the phrasebook takes no です / だ.
    if (plainStyle) {
      const J = segs.map(s => s.t).join(''), jo = voiceId === 'joutai', K = J.replace(/^(こんにちは|こんばんは|はじめまして|はい|いいえ)(?:です|だよ|だ)(?=[。！]?$)/, (m, a) => jo ? ({ はい: 'うん', いいえ: 'ううん' }[a] || a) : a)
        .replace(/^お元気なの(?=？)/, '元気').replace(/^承知したよ(?=[。！]?$)/, 'わかったよ').replace(/^なんということ(?:です|だよ)(?=[。！]?$)/, jo ? 'なんてことだ' : 'なんということでしょう');
      if (K !== J) segs = plainVoice = [{ t: K, o: J, k: 'end', n: 'the ending of this voice' }];
    }
    // お水ぶくれ (EQ14, 2026-12-10): 水 as the first half of another word takes no お.
    if (voiceId === 'ojou') segs.forEach((s, i) => { if (s.t === 'お水' && segs[i + 1] && /^(?:ぶくれ|膨れ|たまり|溜まり|やり|遊び|漏れ|しぶき|浸し|びたし)/.test(segs[i + 1].t)) { s.t = '水'; delete s.k; } });
    // Ojou, strong: a calm exclamation (What a …!) opens with まあ.
    const ij = strong && (INTERJ[voiceId][emotion] || (voiceId === 'ojou' && emotion === 'calm' && en.exclaim && !en.imperative && !/^\s*(?:i|we|i'm|i'll|i've|i'd|we're|we'll|we've|thanks?|see you|sure|of course|got it|understood|happy)\b/i.test(enText) && !/^(command|request)$/.test(en.act) && ['まあ', '“mā”: a lady’s “oh my”']));
    const first = tk.tokenize(src)[0];
    if (ij && !(first && first.pos === '感動詞') && !segs.some(s => s.k === 'add')) segs = [{ t: ij[0], o: '', n: ij[1] + ' (added for the “' + emotion + '” mood)', k: 'add' }, { t: '、' }, ...segs];
    return {
      stages: { english: { ...en, emotionUsed: emotion }, translation: draft, repaired: fixed || (std !== draft ? std : null), voice: Voice.textOf(plainVoice), persona: persona ? Voice.textOf(segs) : null },
      segs, check: check(en, src, segs, voiceId, tk),
    };
  }

  const api = { run, readEnglish, GLOSS, INTERJ };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Persona = api;
})(typeof self !== 'undefined' ? self : this);
