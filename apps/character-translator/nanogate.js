(function (root) {
  'use strict';
  const STOP = new Set('a an the to of in on at for is am are was were be been being this that these those some any very so too it its it’s really just please there here'.split(' '));
  function words(en) {
    return en.toLowerCase().replace(/[’]/g, "'")
      .replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not')
      .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/'s\b/g, '').replace(/'d\b/g, ' would')
      .replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
  }
  function grams(en) {
    const w = words(en), u = w.filter(x => !STOP.has(x)), g = new Set(u);
    for (let i = 0; i + 1 < w.length; i++) g.add(w[i] + ' ' + w[i + 1]);
    return g;
  }
  function score(en, back) {
    const a = grams(en), b = grams(back); let hit = 0;
    for (const x of b) if (a.has(x)) hit++;
    return a.size + b.size ? 2 * hit / (a.size + b.size) : 0;
  }
  const MIN = 0.7;
  const NEG = en => (words(en).filter(x => x === 'not' || x === 'never' || x === 'no').length) + (/^(please\s+)?stop\s+\w+ing\b/i.test(en.trim()) ? 1 : 0);
  const ORDER_EN = /^(please\s+|don'?t\s+|do not\s+|never\s+)*((wash|soak|stop|turn|bring|take|close|shut|open|lock|unlock|call|wait|come|go|put|give|tell|help|feed|pass|keep|leave|sit|stand|look|write|read|check|send|buy|clean|eat|drink|try|hold|move|remember|forget|finish|start|carry|pick|get|make|show|use|ask|answer|follow|listen|be|watch|hurry|stay|throw|fill|cut|wear|water|fix|pay|sign|run|find|fetch|clear|prepare|cook|sweep|wake|hide|return|count|light|wipe|tie|fold|pour|dig|boil|mop|polish|stir|tidy|hang|wrap|plant|dust|post|mail|plug|unplug|rinse|peel|slice|chop|push|pull|lift|grab|vacuum|knock|squeeze|lean|touch|slam|kick|speak|scrub|rub|shake|knead|worry|cry|shout|laugh|panic|trim|sprinkle|grate|sew|glue|sharpen|fasten|whisk|unwrap|untie|unzip|buckle|tap|rake)\b|crack\s+(the|a|an|one|two|three|four|five|\d+|some|all|it|them|these|those|open)\b|(slow|calm)\s+down\b|cheer\s+up\b|(preheat|scatter|zip|tape|measure|spray|sort|stack|label|scan|roll|flip|melt|chill|season|toss|freeze|paint|draw|mix|set|change|drop|print|copy|park|pack|ring|charge|heat|cover|dry|save|empty|warm|serve|iron|bake|add|switch|spread|drive|stroke|pet|brush|comb|lower|raise|dim|dice|fry|grill|roast|mash|drain|simmer|marinate|whip|beat|break|prop|grease|wash|do|sift|butter|pop|stick|bung|drizzle)\s+(the|a|an|my|your|his|her|our|their|this|that|these|those|it|them|me|him|us|some|all|every|in|on|off|up)\b)/i;
  const ORDER_JA = /(ください|下さい|なさい|て|で|な|ろ|ように|こと|くれ|ちょうだい)[。！!]*$/;
  const hasOrder = ja => ja.replace(/(ごめん|おやすみ)なさい/g, '').split(/[。！!、]/).some(x => ORDER_JA.test(x.trim()));
  const SUB_ORDER = /^(after|before|when|once|as soon as|if|while|until)\b[^,?]+,\s*(.+)$/i;
  const isOrder = en => { const x = en.replace(/[’]/g, "'").trim(), m = x.match(SUB_ORDER); return ORDER_EN.test(x) || (!!m && ORDER_EN.test(m[2])); };
  const KANJI = s => (s.match(/[一-龯]/g) || []);
  const orderVerb = en => ORDER_EN.test(en.replace(/[’]/g, "'").trim()) &&!/^(please\s+)?stop\s+\w+ing\b/i.test(en.trim()) ?words(en).filter(w => !/^(please|do|not|never)$/.test(w))[0] : null;
  const SYN = { wake: /\bget up\b/i, feed: /\b(give|gives|giving|gave)\b/i };
  const hasVerb = (v, back) => { const st = v.replace(/e$/, ''); return words(back).some(w => w === v || (st.length >= 3 && w.startsWith(st))) || !!(SYN[v] && SYN[v].test(back)); };
  const ADVERB = [[/なかなか|どうしても/, /\b(seem|hard|quite|just|still)\b/], [/とても|すごく|本当に/, /\b(very|so|really|truly|extremely|such|what a|what an|how)\b/],
    [/きっと|たぶん|おそらく/, /\b(sure|surely|must|bet|maybe|probably|perhaps|might|may)\b/], [/やっと|ようやく/, /\b(finally|at last|eventually)\b/]];
  function guards(en, ja0, ja) {
    const g = [];
    const HEDGE = /(ない|る|た|だ|い)そう(です|だ|でござる)|らしい|みたい|ようです|かもしれ|でしょう|だろう/;
    const warnOr = /,\s*or( else)?\b/i.test(en) && !/(ない|る|た|だ|い)そう(です|だ|でござる)|らしい|みたい|ようです|でしょう|だろう/.test(ja);
    if (HEDGE.test(ja) && !HEDGE.test(ja0) && !warnOr && !/\b(seem|seems|seemed|look|looks|heard|hear|say|says|said|apparently|might|may|maybe|perhaps|probably|likely|must|guess|think|suppose)\b/i.test(en)) g.push('hearsay or guess added');
    for (const w of ja0.match(/[ぁ-ゖ]{4,}/g) || []) {
      if (ja.indexOf(w) >= 0 || new RegExp('[をがはにでとも]' + w.slice(1)).test(ja0)) continue;
      const before = ja0[ja0.indexOf(w) - 1] || '^';
      const m = ja.match(new RegExp('(^|.)[をがはにでとものお]' + w.slice(1)));
      if (m && (m[1] || '^') === before) { g.push('word broken (' + w + ')'); break; }
    }
    const PLAINREQ = /(ないで|て|[んい]で)、/;
    if (PLAINREQ.test(ja) && /(ます|です)[。！!]*$/.test(ja) && !PLAINREQ.test(ja0)) g.push('plain and polite mixed');
    if (/\bfor (?:an?|one|two|three|\d+|ten|twenty|thirty|forty|fifty) (?:hours?|minutes?|mins?)\b/i.test(en) && /(?:時間|分)(?:間)?(?:ください|下さい)/.test(ja) && !/(?:時間|分)(?:間)?(?:ください|下さい)/.test(ja0)) g.push('duration became a request');
    if (/一度に/.test(ja) && !/一度に/.test(ja0) && !/\b(?:at once|at a time|in one go|all together|at the same time)\b/i.test(en)) g.push('at once added');
    if (/\b(?:your|his|her|their|my|our) (?:nan|nana|gran|granny|grandma|grandmother|grandad|granddad|grandpa|grandfather|mum|mom|mother|dad|father|aunt|auntie|uncle)\b/i.test(en) && !/^\s*(?:hi|hello|morning|evening|night|bye|goodbye|ok|okay)\b/i.test(en) && /^(?:お?ばあ|お?じい|お母|お父|母上|父上|叔母|伯母|叔父|伯父|おば|おじ)[^、。はがもをにの]{0,4}、/.test(ja) && !/^(?:お?ばあ|お?じい|お母|お父|母上|父上|叔母|伯母|叔父|伯父|おば|おじ)[^、。はがもをにの]{0,4}、/.test(ja0)) g.push('kin became the addressee');
    if (/\bfunny (?:noise|sound|smell|taste)\b/i.test(en) && /おかしな|変な|妙な|おかしい/.test(ja0) && !/おかしな|変な|妙な|おかしい|異音/.test(ja)) g.push('strange became loud (funny noise)');
    if (/\b(?:nan|nana|nanna|gran|granny|grandma|grandmother|grandad|granddad|grandpa|grandfather)(?:'s)?\b/i.test(en) && /母|父/.test(ja) && !/祖母|祖父|おばあ|おじい|お祖|ばあ|じい/.test(ja) && !/母|父/.test(ja0)) g.push('kin changed (grandparent)');
    if (/\bpick(?:ing)? up\b|\bpick \w+(?: \w+)? up\b|\bcollect\b/i.test(en) && /持って(?:くれ|ください|もらえ|いただけ)/.test(ja) && !/持って(?:くれ|ください|もらえ|いただけ)/.test(ja0)) g.push('verb of the order wrong (持って)');
    if (/[てで]お(ください|下さい)/.test(ja) && !/[てで]お(ください|下さい)/.test(ja0)) g.push('verb form broken');
    if (/(?:こい|来い)[てで](?!る|た)/.test(ja) && !/(?:こい|来い)[てで]/.test(ja0)) g.push('verb form broken (こいて)');
    { const k = ja.match(/を([一-龯])し(?:忘れ|ま|て|た)/); if (k && /^[鍵錠門窓戸箱皿袋紙水火]$/.test(k[1]) && ja0.indexOf(k[1] + 'し') < 0) g.push('verb form broken (' + k[1] + 'し)'); }
    for (const m of ja0.matchAll(/([一-龯])([ぁ-ゖ])/g)) {
      const c = m[1];
      if (/[さしすせそ]/.test(m[2]) || ja0.indexOf(c + 'し') >= 0) continue;
      if (new RegExp(c + 'し(ま|よ|て|た)').test(ja) && !new RegExp(c + '[ぁ-ゖ]').test(ja.replace(new RegExp(c + 'し', 'g'), ''))) { g.push('verb form broken (' + c + 'し)'); break; }
    }
    const BIKA = /^(皿|茶|米|水|湯|酒|箸|金|店|菓子|弁当|風呂|腹|花|肉|寿司|天気|礼|祝い|土産|鍋|飯|盆|椀|釣り)/;
    if (!/\byour\b/i.test(en)) for (const m of ja.matchAll(/[おご]([一-龯]+)/g))
      if (ja0.indexOf(m[1]) >= 0 && ja0.indexOf(m[0]) < 0 && !BIKA.test(m[1])) { g.push('polite prefix added (' + m[0] + ')'); break; }
    const KEEP = ['ここ', 'そこ', 'あそこ', 'また', 'まだ', 'もう', 'いつも', 'ずっと', 'すべて', 'みんな', 'ぜんぶ', 'だけ'];
    const gone = KEEP.filter(w => ja0.indexOf(w) >= 0 && ja.indexOf(w) < 0);
    if (gone.length) g.push('a kana word of the draft dropped (' + gone.join(',') + ')');
    const KEPTWORD = [[/\bhum(s|med|ming)?\b/i, /ハミング|鼻歌/], [/\bwhistl(e|es|ed|ing)\b/i, /口笛/], [/\bwhisper(s|ed|ing)?\b/i, /ささや|囁/]];
    for (const [e, j] of KEPTWORD) if (e.test(en) && j.test(ja0) && !j.test(ja)) { g.push('the right word of the draft dropped'); break; }
    if (/あなた(?:が|は)/.test(ja) && !/あなた/.test(ja0) && !/\byou\b/i.test(en)) g.push('subject “you” added');
    if (/^\s*whose\b/i.test(en) && ja.length < ja0.length * 0.8) { const kk = (ja0.match(/[ァ-ヴー]{2,}/g) || []).filter(w => ja.indexOf(w) < 0); if (kk.length) g.push('a katakana word of the draft dropped (' + kk.join(',') + ')'); }
    const GREET = /おやすみなさい|おやすみ[。！!]|いってきます|行ってきます|いってらっしゃい|いただきます|ごちそうさま|ただいま|おかえり|こんにちは|こんばんは|おはよう/;
    if (GREET.test(ja) && !GREET.test(ja0) && !/\b(good night|good morning|good evening|hello|hi|welcome back|bon appetit|thanks for the meal)\b/i.test(en)) g.push('greeting added');
    const notOrder = /\?\s*$/.test(en) || /^(i|you|we|he|she|it|they|this|that|these|those|there|the|a|an|my|your|his|her|our|their|someone|everyone|shall|should|did|does|is|are|was|were|have|has|had|do you|do we|do they)\b/i.test(en.trim());
    if (notOrder && !isOrder(en) && hasOrder(ja) && !hasOrder(ja0)) g.push('order added');
    for (const [j, e] of ADVERB) { const m = ja.match(j); if (m && !j.test(ja0) && !e.test(en.toLowerCase())) g.push('adverb added (' + m[0] + ')'); }
    if (/\b(give|hand|pass|send|show|lend|bring|tell|buy|get|make)\s+(me|us)\b/i.test(en) && /あげ/.test(ja) && !/あげ/.test(ja0)) g.push('giving turned around (あげる)');
    const SORRY = /すみません|すまない|ごめん|申し訳|失礼|お詫び|悪かった/, THANKS = /ありがと|感謝|お礼|助か/;
    if (/\b(sorry|apologi[sz]e|apologies|excuse me|pardon)\b/i.test(en) && SORRY.test(ja0) && !SORRY.test(ja)) g.push('apology dropped');
    if (/\b(thank|thanks)\b/i.test(en) && THANKS.test(ja0) && !THANKS.test(ja)) g.push('thanks dropped');
    const WH = [[/^why\b/i, /なぜ|どうして|なんで/], [/^where\b/i, /どこ/], [/^when\b/i, /いつ|何時/], [/^who\b/i, /誰|だれ|どなた/], [/^how\s+(long|far|much|many|often)\b/i, /どのくらい|どれくらい|どれだけ|何|いくら|どの程度/]];
    for (const [e, j] of WH) if (e.test(en.trim()) && j.test(ja0) && !j.test(ja)) { g.push('question word dropped'); break; }
    if (isOrder(en) && !/^let'?s\b/i.test(en.trim()) && !/(ください|なさい)/.test(ja) && /ましょう/.test(ja) && !/ましょう/.test(ja0)) g.push('order became a suggestion');
    else if (!isOrder(en) && !/\b(let'?s|let us|shall|why don'?t we|how about|what about)\b/i.test(en.replace(/[’]/g, "'")) && /ましょう/.test(ja) && !/ましょう/.test(ja0)) g.push('statement became a suggestion');
    if (!/\b(should|better|could|might|ought|maybe|perhaps)\b/i.test(en) && /(たら|れば|えば|けば|せば|てば|べば|めば|ねば|と)(いい|良い|よい)/.test(ja) && !/(たら|ば|と)(いい|良い|よい)/.test(ja0)) g.push('advice added (〜たらいい)');
    if (!/\b(quick\w*|hurry|fast|soon|now|early|right away|immediately|asap|at once|before)\b/i.test(en) && /早く|急いで|すぐに/.test(ja) && !/早く|急いで|すぐに|すぐ/.test(ja0)) g.push('urgency added (早く)');
    for (const m of ja0.matchAll(/([一-龠々ァ-ヶー]{2,})を/g)) if (ja.includes(m[1] + 'に') && !ja.includes(m[1] + 'を')) { g.push('object became a target (' + m[1] + 'を→に)'); break; }
    for (const [tr, it] of [['入れ', '入っ'], ['開け', '開い'], ['閉め', '閉ま'], ['付け', '付い'], ['止め', '止ま']])
      if (ja0.includes(tr) && !ja.includes(tr) && ja.includes(it) && /を/.test(ja)) { g.push('transitive verb became intransitive (' + tr + '→' + it + ')'); break; }
    if (/たしま[いっう]/.test(ja) && !/たしま[いっう]/.test(ja0)) g.push('broken verb form (〜たしまう)');
    if (/ま(?:した|す)[一-龠][ぁ-ん]{0,3}ます/.test(ja) && !/ま(?:した|す)[一-龠][ぁ-ん]{0,3}ます/.test(ja0)) g.push('two verbs run together (〜ました〜ます)');
    for (const [a, b] of [['遅', '早'], ['早', '遅'], ['暑', '寒'], ['寒', '暑'], ['熱', '冷'], ['冷', '熱'], ['重', '軽'], ['軽', '重'], ['高', '安'], ['安', '高']])
      if (ja0.includes(a) && !ja0.includes(b) && ja.includes(b) && !ja.includes(a)) { g.push('opposite word (' + a + '→' + b + ')'); break; }
    if (/ますか[？?]?$/.test(ja0) && /(?:の|ん)ですか[？?]?$/.test(ja) && !/(?:の|ん)です/.test(ja0)) g.push('explanatory の added to the question (〜のですか)');
    { const z = t => t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\s+/g, '');
      const K = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
      const kan = t => t.replace(/[一二三四五六七八九十]+(?=[時分秒日週つか月年個人本枚回度])/g, x => x.replace(/([一二三四五六七八九]?)十([一二三四五六七八九]?)/g, (m, a, b) => String((a ? K[a] : 1) * 10 + (b ? K[b] : 0))).replace(/[一二三四五六七八九]/g, c => String(K[c])));
      const n0 = kan(z(ja0)).match(/\d+/g) || [], n1 = kan(z(ja));
      const lost = n0.find(n => !n1.includes(n) && !(n === '1' && /毎|一/.test(ja)) && !(n === '30' && /半/.test(ja)));
      if (lost) g.push('a number of the draft dropped (' + lost + ')'); }
    if (/\bwhose\b/i.test(en) && /どちらの|どの|どっちの/.test(ja) && !/誰の|だれの|どなたの/.test(ja) && !/どちらの|どの|どっちの/.test(ja0)) g.push('whose became which (どちらの)');
    if (/^would you like\b/i.test(en.trim()) && /いかが|どう/.test(ja0) && !/いかが|どう/.test(ja) && /欲し/.test(ja)) g.push('offer became “do you want” (欲しい)');
    for (const m of ja.matchAll(/([おご])([ぁ-ゖ]{2,})/g)) {
      const i = ja0.indexOf(m[2]);
      if (i >= 0 && ja0.indexOf(m[0]) < 0 && (ja0[i - 1] || '^') === (ja[m.index - 1] || '^')) { g.push('polite prefix added (' + m[0] + ')'); break; }
    }
    for (let i = 0; i < ja0.length; i++) if ('にをがはでとへものや'.includes(ja0[i]) && /[ぁ-ゖ]/.test(ja0[i + 1] || '') && ja0.slice(0, i) + ja0.slice(i + 1) === ja) { g.push('only a particle dropped (' + ja0[i] + ')'); break; }
    if (/(ないで|て|で)ください[。！!]?$/.test(ja0) && /ませんように[。！!]?$/.test(ja)) g.push('request became a wish (ませんように)');
    if (/\b(let|lets|letting|make|makes|made)\b/i.test(en) && /させ(ない|て|ず|ま|る)/.test(ja0) && !/させ/.test(ja)) g.push('causative lost (させ)');
    const WOWO = /を[一-龯ァ-ヶー]{1,3}を/;
    if (WOWO.test(ja) && !WOWO.test(ja0)) g.push('two を in one clause');
    return g;
  }
  function triggers(en, draft) {
    const t = [];
    if (isOrder(en) && !hasOrder(draft)) t.push('order lost');
    if (/[A-Za-z]{3,}/.test(draft)) t.push('English left untranslated');
    if (/[ァ-ヶー]{3,}(する|し[てたま]|します)/.test(draft)) t.push('katakana verb (フォローする)');
    if (/\?\s*$/.test(en) && !/[？?]|か[。.]?$/.test(draft)) t.push('question lost');
    if (/^(could|would|can|will) you\b/i.test(en) && /ください。?$/.test(draft)) t.push('polite question became an order');
    if (/^(how|what)\b/i.test(en.trim()) && /\?\s*$/.test(en) && /[一-龯ァ-ヶーぁ-ゖ]は[？?]$/.test(draft)) t.push('question cut at a noun');
    if (/[ァ-ヶー]{4,}/.test(draft.replace(/(ウィンドウ|キッチン|ゲスト|ゲート|パーティー|ホテル|バッグ|コート|ドア|ランチ|スープ|ライト|ディナー|ゲーム|ニュース|メッセージ|チケット|プレゼント|レストラン|トイレ|ベッド|チャンス|トラブル|ナイフ|ジョーク|ランプ|テスト|ルール|メンバー|リーダー|プラン|アイデア|ストーリー|ダンス|マップ|ペン|ノート|キー|ワイン|ビール|ミルク|ピアノ|ケーキ|コンサート|バス|パン|ボス)/g, ''))) t.push('unusual katakana word');
    return t;
  }
  function subject(en, draft) {
    if (!/^(the|a|an|my|your|his|her|our|their|this|that|these|those|someone|somebody|nobody|no one|everyone|[A-Z][a-z]+(?= [a-z]+s\b| [a-z]+ed\b))\b/i.test(en)) return null;
    if (/^(i|you|he|she|we|they|it)\b/i.test(en)) return null;
    const m = draft.replace(/^[^、]*、/, x => /^(昨夜|今朝|今日|昨日|明日|今夜|毎日|突然)/.test(x) ? '' : x).match(/^([一-龯ァ-ヶーぁ-ゖ]+?)(は|が)/);
    const head = m && (m[1].match(/[一-龯ァ-ヶー]+$/) || [])[0];
    return head && !/^(私|あなた|私たち|僕|俺)$/.test(head) ? head : null;
  }
  function decide(r) {
    const why = [], t = triggers(r.en, r.ja0);
    if (!r.ja || r.ja === r.ja0) return { use: false, t, why: ['no rewrite'] };
    if (!/[ぁ-ゖァ-ヺ一-龯]/.test(r.ja0) && /[ぁ-ゖ]/.test(r.ja) && !/[A-Za-z]{2,}/.test(r.ja) && /\?\s*$/.test(r.en) === /[？?]$/.test(r.ja)) return { use: true, t: t.concat('not translated'), why: [] };
    const s0 = score(r.en, r.back0), s1 = score(r.en, r.back);
    const pv = (r.en.toLowerCase().match(/^(?:please\s+)?(\w+)\s+(up|down|off|on|out|in)\b/) || []).slice(1);
    const pvWrong = pv.length && new RegExp('\\b' + pv[0] + '\\w*\\s+(up|down|off|on|out|in)\\b', 'i').test(r.back0) && !new RegExp('\\b' + pv[0] + '\\w*\\s+' + pv[1] + '\\b', 'i').test(r.back0);
    const pvBad = pvWrong && new RegExp('\\b' + pv[0] + '\\w*\\s+(?!' + pv[1] + '\\b)(up|down|off|on|out|in)\\b', 'i');
    const v = orderVerb(r.en), v0 = v && hasVerb(v, r.back0) && !pvWrong, v1 = v && (pvWrong ? !pvBad.test(r.back) : hasVerb(v, r.back));
    const verbWrong = !!v && !v0 && v1;
    if (verbWrong) t.push('verb of the order wrong');
    const ordPlace = r.en.match(/\b(?:round|around|to|at|in|out) the (back|front|side|top|bottom)\b/i);
    if (ordPlace && new RegExp('\\b' + ordPlace[1] + '\\b', 'i').test(r.back0) && !new RegExp('\\b' + ordPlace[1] + '\\b', 'i').test(r.back)) why.push('the place of the order lost (' + ordPlace[1] + ')');
    if (v && v0 && !v1) why.push('the verb of the order changed (' + v + ')');
    for (const part of v ? r.en.split(/\s*(?:,|\band\b|\bthen\b)\s*/i).slice(1) : []) {
      const w0 = words(part)[0], v2 = w0 && !STOP.has(w0) && !/^(i|you|he|she|we|they|my|your|his|her|our|their|not|do|did|will|would|can|could|so|but|or)$/.test(w0) ? w0 : null;
      if (v2 && v2 !== v && hasVerb(v2, r.back0) && !hasVerb(v2, r.back)) why.push('the verb of the order changed (' + v2 + ')');
    }
    const sing = w => w.replace(/(?<=[^s])s$/, '');
    const FALSE_FRIEND = [['ストーブ', 'stove']];
    const ff = w => FALSE_FRIEND.some(([k, e]) => e === w && r.ja0.indexOf(k) >= 0 && r.ja.indexOf(k) < 0);
    const gone = words(r.en).filter(w => !ff(w)).filter(w => w.length >= 5 && !/ing$/.test(w) && !/^(sorry|thanks|would|could|should|never|always|really|about|there|their|where|which|these|those)$/.test(w)
      && !STOP.has(w) && w !== v && hasVerb(sing(w), r.back0) && !hasVerb(sing(w), r.back));
    const latin = words((r.ja0.match(/[A-Za-z][A-Za-z' ]*/g) || []).join(' ')).filter(w => w.length >= 4 && !STOP.has(w));
    const latinBack = latin.filter(w => hasVerb(sing(w), r.back)).length;
    const engFix = t.includes('English left untranslated') && !/[A-Za-z]/.test(r.ja) && latinBack >= 0.75 * latin.length;
    if (gone.length && !engFix) why.push('a word of the English lost (' + gone.join(',') + ')');
    const back1 = words(r.en).filter(w => w.length >= 4 && !STOP.has(w) && !/^(sorry|thanks|would|could|should|never|always|really|about|there|their|where|which|these|those|have|will|been|with|what|when|your|from|they|them|then|than)$/.test(w)
      && !hasVerb(sing(w), r.back0) && hasVerb(sing(w), r.back));
    const wordFix = back1.length > 0 && !gone.length;
    const ol = t.includes('order lost');
    const head = s => s.replace(/[をにでへとがは]([^をにでへとがは]*?(ます|ください|[うくぐすつぬぶむる]))[。！!]*$/, m => m.slice(0, 1));
    const keep = ol ? head(r.ja0) : r.ja0;
    const lost = KANJI(keep).filter(c => r.ja.indexOf(c) < 0 && !/[私僕俺達]/.test(c) && !(c === '供' && r.ja.indexOf('子ども') >= 0));
    const newKanji = KANJI(r.ja).some(c => r.ja0.indexOf(c) < 0);
    if (verbWrong || wordFix) { const i = lost.findIndex(c => new RegExp(c + (newKanji ? '' : '(?![でにをがはのともへや])') + '[ぁ-ゖ]').test(r.ja0)); if (i >= 0) lost.splice(i, 1); }
    if (ADVERB.some(([j, e]) => j.test(r.ja) && !j.test(r.ja0) && e.test(r.en.toLowerCase()))) {
      const run = (r.ja0.match(/[一-龯]+(?=に)/g) || []).find(w => [...w].every(c => lost.includes(c)));
      if (run) for (const c of run) lost.splice(lost.indexOf(c), 1);
    }
    if (t.includes('question cut at a noun') && /(か|の)[？?]$/.test(r.ja) && !/は[？?]$/.test(r.ja)) {
      const cutNoun = (r.ja0.match(/([一-龯]+)[ぁ-ゖァ-ヶー]*は[？?]$/) || [])[1] || '';
      for (const c of cutNoun) { const i = lost.indexOf(c); if (i >= 0) lost.splice(i, 1); }
    }
    const HOMO = ['暑熱厚', '早速', '会合', '聞聴', '見観', '温暖', '堅固硬', '計測量', '治直'];
    for (const c of [...lost]) {
      const grp = HOMO.find(h => h.includes(c)); if (!grp) continue;
      const m = r.ja0.match(new RegExp(c + '([ぁ-ゖ]+)')); if (!m) continue;
      if ([...grp].some(d => d !== c && r.ja.indexOf(d + m[1]) >= 0)) lost.splice(lost.indexOf(c), 1);
    }
    const kata = (r.ja0.match(/[ァ-ヶー]{2,}/g) || []).filter(w => r.ja.indexOf(w) < 0);
    if (kata.length && !KANJI(ol ? head(r.ja) : r.ja).some(c => r.ja0.indexOf(c) < 0)) lost.push(...kata);
    if (ol && /[をがはに](ください|下さい|ちょうだい)/.test(r.ja)) why.push('the verb of the order dropped');
    else if (ol) {
      const tail = r.ja0.slice(head(r.ja0).length);
      if (KANJI(tail).length && !KANJI(tail).some(c => r.ja.indexOf(c) >= 0) && /[をがはに]し(て|なさい)/.test(r.ja)) why.push('the verb of the order dropped');
    }
    const clauses = s => s.replace(/[。！!？?]+$/, '').split(/[、。！!？?]/).filter(x => x.trim()).length;
    const clauseLost = ol && /,/.test(r.en) && clauses(r.ja0) >= 2 && clauses(r.ja) < 2 && !/ないように/.test(r.ja);
    if (clauseLost) why.push('a clause of the draft dropped');
    const lw = (r.ja0.match(/[一-龯]+/g) || []).filter(w => [...w].some(c => lost.includes(c)));
    const cut = lw.some(w => w.length > 1 && lost.includes(w[0]) && r.ja.indexOf(w[w.length - 1]) >= 0);
    const seqAfter = w => w === '後' && /[たっ]後[、に]/.test(r.ja0) && /[てで](から)?、/.test(r.ja) && (/\bthen\b/i.test(r.en) || /^after\b/i.test(r.en.trim()));
    const place = lw.some(w => w.length === 1 && /[上下前後中外内横隣奥左右]/.test(w) && !seqAfter(w));
    const swap = ol && hasOrder(r.ja) && lost.length > 0 && lw.length <= 2 && !cut && !place && !gone.length && !clauseLost && s1 >= 0.5;
    if (lost.length && !swap && !engFix) why.push('a word of the draft dropped (' + lost.join('') + ')');
    const orderFix = t.includes('order lost') && hasOrder(r.ja) && (!lost.length || swap) && !clauseLost;
    if (t.includes('order lost') && !hasOrder(r.ja)) why.push('still not an order');
    const verbFix = verbWrong && hasOrder(r.ja) && !lost.length;
    if (t.length && s1 < MIN && !orderFix && !verbFix && !engFix) why.push('back-translation not close enough to the English (' + s1.toFixed(2) + ' < ' + MIN + ')');
    if (!t.length && s1 <= s0) why.push('back-translation not closer than the draft');
    const tailOf = s => (s.trim().match(/[。．.！!？?]\s*([^。．.！!？?\s][^。．.！!？?]*)$/) || [])[1] || '';
    if (tailOf(r.ja) && !tailOf(r.ja0)) why.push('words after the end of the sentence (' + tailOf(r.ja).trim() + ')');
    const nSent = s => (s.trim().match(/[。．！!？?](?=\s*\S)/g) || []).length;
    const enParts = (r.en.trim().match(/[,;:.!?]\s+\S/g) || []).length + 1;
    if (nSent(r.ja) > nSent(r.ja0) && nSent(r.ja) + 1 > enParts) why.push('a sentence added');
    if (/\btoo\b/i.test(r.en) && /(すぎ|過ぎ)/.test(r.ja0) && !/(すぎ|過ぎ)/.test(r.ja)) why.push('“too” (すぎ) dropped');
    if (/ティー[ァ-ヶー]{2,}/.test(r.ja0) && /お茶の/.test(r.ja) && !/お茶の/.test(r.ja0)) why.push('a loanword glossed word by word');
    if (/散らし/.test(r.ja0) && /散らかし/.test(r.ja) && !/散らかし/.test(r.ja0)) why.push('散らす became 散らかす');
    if (/(?:ですか|ますか)、[^。？?]+[？?]$/.test(r.ja) && !/(?:ですか|ますか)、/.test(r.ja0)) why.push('a question split in two');
    if (/消え/.test(r.ja0) && /消し/.test(r.ja) && !/消し/.test(r.ja0) && !/\b(?:switch|turn|put)(?:ed|ing|s)? (?:it |them |the \w+ )?off\b/i.test(r.en)) why.push('消える became 消す');
    if (/^\s*(?:bye|goodbye|good-bye|see you|see ya|cheerio|ta-ra|night|good night|morning|good morning)\b/i.test(r.en) && /^(?:さようなら|さよなら|じゃあね|またね|ではまた|バイバイ|おやすみ|おはよう)/.test(r.ja0) && !/^(?:さようなら|さよなら|じゃあね|またね|ではまた|バイバイ|おやすみ|おはよう|お早う)/.test(r.ja)) why.push('the opening greeting dropped');
    if (/\bloud(?:ly)?\b/i.test(r.en) && /大き|うるさ|大音|騒々し|やかまし/.test(r.ja0) && !/大き|うるさ|大音|騒々し|やかまし|激し/.test(r.ja)) why.push('“loud” dropped');
    { const rep = (r.ja.match(/[\u4e00-\u9faf]{1,3}[ぁ-ん]{1,2}て/g) || []).filter((w, i, a) => a.indexOf(w) !== i && w.length >= 3); if (rep.some(w => (r.ja0.split(w).length - 1) < 2)) why.push('a phrase said twice'); }
    if (/^\s*(?:shh+|sh|hush|shush)\b/i.test(r.en) && /^(?:シー|しー|静か)/.test(r.ja0) && !/^(?:シー|しー|静か)/.test(r.ja)) why.push('the shush dropped');
    { const ing = { 'ごま': /sesame/i, 'オリーブ': /olive/i, 'バター': /butter/i, 'サラダ油': /salad|vegetable/i, 'しょうゆ': /soy/i, '醤油': /soy/i, 'にんにく': /garlic/i }; for (const k in ing) if (r.ja.includes(k) && !r.ja0.includes(k) && !ing[k].test(r.en)) { why.push('an ingredient added'); break; } }
    if (/お好み(?:の|で)/.test(r.ja) && !/お好み/.test(r.ja0) && !/\b(?:to taste|desired|you like|preference|prefer)\b/i.test(r.en)) why.push('a condition added');
    { const nm = (r.ja0.match(/[ァ-ヴー]{2,}(?=おばさん|おじさん|さん|夫人|くん|ちゃん)/g) || []); if (nm.some(n => r.ja.indexOf(n) < 0)) why.push('a name dropped'); }
    { const acts = ['冷ま', 'つけたまま', 'つけっぱなし', '沸か']; if (acts.some(v => r.ja0.includes(v) && !r.ja.includes(v))) why.push('an action dropped'); }
    if (/\bI'll\b/.test(r.en) && !/ください/.test(r.ja0) && /ください[。！!]?$/.test(r.ja) && !/私/.test(r.ja)) why.push('a request added');
    if (/\bgetting\b/i.test(r.en) && /ができます[。！]?$/.test(r.ja0) && /が(?:あります|います)[。！]?$/.test(r.ja)) why.push('a change lost');
    if (/\b(?:after|past|beyond)\b/i.test(r.en) && /手前|の前[でに]|前に/.test(r.ja) && !/手前|の前[でに]|前に/.test(r.ja0)) why.push('“after” became “before”');
    if (/\bbefore\b/i.test(r.en) && !/\bafter\b/i.test(r.en) && /後[でに]|あと[でに]|過ぎて|渡って/.test(r.ja) && !/後[でに]|あと[でに]|過ぎて|渡って/.test(r.ja0)) why.push('“before” became “after”');
    if (/に恵まれ/.test(r.ja0) && !/恵まれ/.test(r.ja)) why.push('a set phrase lost');
    if (/\b(?:un)?lock/i.test(r.en) && /ロック|鍵|施錠/.test(r.ja0) && !/ロック|鍵|カギ|施錠|戸締/.test(r.ja)) why.push('“lock” dropped');
    if (/実り/.test(r.ja) && !/実り/.test(r.ja0)) why.push('実り added');
    { const w = r.ja.match(/([一-龯][ぁ-ん]?)忘れ/); if (w && /飲み忘れ|食べ忘れ|買い忘れ|言い忘れ|書き忘れ/.test(r.ja) && !r.ja0.includes(w[0]) && !/\bforg[eo]t(?:ten)? to\b/i.test(r.en)) why.push('a verb added to 忘れる'); }
    if (/午[前後]/.test(r.ja) && !/午[前後]/.test(r.ja0) && !/\b(?:a\.?m|p\.?m|morning|afternoon|evening|noon|night|tonight)\b/i.test(r.en)) why.push('a.m. or p.m. added');
    if (/\btoo\b[^.,]*\bfor me\b/i.test(r.en) && /私には/.test(r.ja0) && !/私に/.test(r.ja)) why.push('“for me” dropped');
    if (/^\s*who wants\b/i.test(r.en) && /欲しがって/.test(r.ja) && !/欲しがって/.test(r.ja0)) why.push('the offer became a report');
    if (/(?:いない|ない)と[^、。]*(?:寂し|さびし|困)/.test(r.ja) && !/ないと/.test(r.ja0) && !/\b(?:if|when|without|unless)\b/i.test(r.en)) why.push('a fact became a condition');
    if (/\bsmells? (?:of|like)\b/i.test(r.en) && /(?:におい|匂い|香り)がし/.test(r.ja0) && /(?:におい|匂い|香り)は/.test(r.ja)) why.push('the smell became the subject');
    if (/[一-龯ぁ-ん]い(?:くて|くない|かった)/.test(r.ja) && !/いいくて/.test(r.ja0) && /(?:[長短高低古安暗深広重軽強弱寒暑熱近遠多早速遅若太細厚薄狭青赤白黒固硬辛甘苦痛悪良丸]|[しかなたるさきまぶつむゆ])い(?:くて|くない|かった)/.test(r.ja) && !/(?:[長短高低古安暗深広重軽強弱寒暑熱近遠多早速遅若太細厚薄狭青赤白黒固硬辛甘苦痛悪良丸]|[しかなたるさきまぶつむゆ])い(?:くて|くない|かった)/.test(r.ja0)) why.push('broken adjective form');
    { const dbl = /^[^、。]{1,10}が[^、。のでにを]{1,6}が/; if (dbl.test(r.ja) && !dbl.test(r.ja0)) why.push('a double subject'); }
    const rare = (r.ja.match(/([一-龯])られ(?=[まただるて])/g) || []).filter(m => r.ja0.indexOf(m[0]) >= 0 && r.ja0.indexOf(m) < 0);
    if (rare.length) why.push('respectful られ added (' + rare.join(',') + ')');
    if (/からです[。！!]?$/.test(r.ja0) && !/から/.test(r.ja)) why.push('reason から dropped');
    const q = /\?\s*$/.test(r.en);
    if (q !== /[？?]/.test(r.ja)) why.push('question ' + (q ? 'lost' : 'added'));
    else if (!q && /か[。.]?$/.test(r.ja) && !/か[。.]?$/.test(r.ja0)) why.push('question added (か)');
    const purposeNot = /ないように/.test(r.ja) && !/ないように/.test(r.ja0) && /\bso(\s+that)?\s+[^,.]*\b(not|never)\b/i.test(r.back) ? 1 : 0;
    if (NEG(r.en) !== NEG(r.back) - purposeNot) why.push('“not” count differs in the back-translation');
    const sub = subject(r.en, r.ja0);
    const subWord = (words(r.en).find(w => !STOP.has(w) && !/^(my|your|his|her|our|their)$/.test(w)) || '');
    const subOk = sub && /^[ァ-ヶー]+$/.test(sub) && subWord.length >= 4 && hasVerb(sing(subWord), r.back);
    if (sub && r.ja.indexOf(sub) < 0 && !subOk) why.push('subject dropped (' + sub + ')');
    why.push(...guards(r.en, r.ja0, r.ja).filter(g => !(wordFix && g === 'order added')));
    const HON = (s, k) => (s.match(k ? /[ごお][一-龯]|なさ[らりるれ]|いたし|いただ|申し上|参り|伺|くださ[っるり]|くださいま/g : /[ごお][一-龯]|ございま|なさ[らりるれ]|いたし|いただ|申し上|参り|伺|くださ[っるり]|くださいま/g) || []).length
      + (s.match(/[一-龯]様(?![子々])/g) || []).length;
    const onlyKata = t.length && t.every(x => x === 'unusual katakana word');
    if ((!t.length || onlyKata) && HON(r.ja, onlyKata) > HON(r.ja0, onlyKata)) why.push('more honorific than the draft');
    return { use: !why.length, t, why, s0, s1 };
  }
  const api = { decide, score, triggers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NanoGate = api;
})(typeof self !== 'undefined' ? self : this);
