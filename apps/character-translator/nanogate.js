// When to use the on-device model's rewrite (Gemini Nano) instead of the machine translation draft.
// The rewrite is a proposal. It is used only when
//   (a) the draft shows a known problem (trigger), and
//   (b) the rewrite translated back to English is at least as close to the English as the draft translated back, and
//   (c) the rewrite keeps the question and the number of “not”s of the English.
// Otherwise the draft is kept. Works in Node and the browser.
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
    for (let i = 0; i + 1 < w.length; i++) g.add(w[i] + ' ' + w[i + 1]); // order matters: “gave you” ≠ “gave me”
    return g;
  }
  function score(en, back) {
    const a = grams(en), b = grams(back); let hit = 0;
    for (const x of b) if (a.has(x)) hit++;
    return a.size + b.size ? 2 * hit / (a.size + b.size) : 0;
  }
  const MIN = 0.7;
  // “Stop teasing …” is the same order as “Don't tease …” (L40, 2026-12-03).
  const NEG = en => (words(en).filter(x => x === 'not' || x === 'never' || x === 'no').length) + (/^(please\s+)?stop\s+\w+ing\b/i.test(en.trim()) ? 1 : 0);
  // An English order (“Wash the dishes”, “Please lock …”, “Don't forget …”) and a Japanese line that still reads as one.
  // Keep in step with IMPV in persona.js (Plug was in neither list: M31, 2026-12-03).
  // Words that are also nouns or adjectives at the start (Mix, Set, Dry, Empty …) count only before a determiner.
  const ORDER_EN = /^(please\s+|don'?t\s+|do not\s+|never\s+)*((wash|soak|stop|turn|bring|take|close|shut|open|lock|unlock|call|wait|come|go|put|give|tell|help|feed|pass|keep|leave|sit|stand|look|write|read|check|send|buy|clean|eat|drink|try|hold|move|remember|forget|finish|start|carry|pick|get|make|show|use|ask|answer|follow|listen|be|watch|hurry|stay|throw|fill|cut|wear|water|fix|pay|sign|run|find|fetch|clear|prepare|cook|sweep|wake|hide|return|count|light|wipe|tie|fold|pour|dig|boil|mop|polish|stir|tidy|hang|wrap|plant|dust|post|mail|plug|unplug|rinse|peel|slice|chop|push|pull|lift|grab|vacuum|knock|squeeze|lean|touch|slam|kick|speak|scrub|rub|shake|knead|worry|cry|shout|laugh|panic|trim|sprinkle|grate|sew|glue|sharpen|fasten|whisk|unwrap|untie|unzip|buckle|tap|rake)\b|crack\s+(the|a|an|one|two|three|four|five|\d+|some|all|it|them|these|those|open)\b|(slow|calm)\s+down\b|cheer\s+up\b|(preheat|scatter|zip|tape|measure|spray|sort|stack|label|scan|roll|flip|melt|chill|season|toss|freeze|paint|draw|mix|set|change|drop|print|copy|park|pack|ring|charge|heat|cover|dry|save|empty|warm|serve|iron|bake|add|switch|spread|drive|stroke|pet|brush|comb|lower|raise|dim|dice|fry|grill|roast|mash|drain|simmer|marinate|whip|beat|break|prop|grease|wash|do|sift|butter|pop|stick|bung|drizzle)\s+(the|a|an|my|your|his|her|our|their|this|that|these|those|it|them|me|him|us|some|all|every|in|on|off|up)\b)/i;
  const ORDER_JA = /(ください|下さい|なさい|て|で|な|ろ|ように|こと|くれ|ちょうだい)[。！!]*$/;
  // Any sentence or clause may carry the order: 窓を開けないでください。寒いです。 / 窓を閉めて、寒い。
  // ごめんなさい / おやすみなさい end in なさい but are not orders (N07).
  const hasOrder = ja => ja.replace(/(ごめん|おやすみ)なさい/g, '').split(/[。！!、]/).some(x => ORDER_JA.test(x.trim()));
  // After you sweep the porch, please water the flowers (AV45, 2026-12-06): the order comes after a time or if clause.
  const SUB_ORDER = /^(after|before|when|once|as soon as|if|while|until)\b[^,?]+,\s*(.+)$/i;
  const isOrder = en => { const x = en.replace(/[’]/g, "'").trim(), m = x.match(SUB_ORDER); return ORDER_EN.test(x) || (!!m && ORDER_EN.test(m[2])); };
  const KANJI = s => (s.match(/[一-龯]/g) || []);
  // The verb of an English order (“Grate some cheese …” → grate) and whether a back-translation still has it.
  // Grate → かけて (Q03): the order came back but the verb did not. Hold → 待って (Q31): the draft had the wrong verb.
  // “Stop teasing” goes back as “don't make fun of” (L40, P40): no verb to look for.
  const orderVerb = en => ORDER_EN.test(en.replace(/[’]/g, "'").trim()) &&!/^(please\s+)?stop\s+\w+ing\b/i.test(en.trim()) ?words(en).filter(w => !/^(please|do|not|never)$/.test(w))[0] : null;
  // Wake up → 起きなさい goes back as “Get up” (AF36, 2026-12-05): the same order with the other verb.
  // feed → give: ガチョウにはクラッカーを与えないで goes back as “don't give the geese crackers” (BI05, 2026-12-07).
  const SYN = { wake: /\bget up\b/i, feed: /\b(give|gives|giving|gave)\b/i };
  const hasVerb = (v, back) => { const st = v.replace(/e$/, ''); return words(back).some(w => w === v || (st.length >= 3 && w.startsWith(st))) || !!(SYN[v] && SYN[v].test(back)); };
  // なかなか見つかりません (Q45): an adverb the English has no word for.
  const ADVERB = [[/なかなか|どうしても/, /\b(seem|hard|quite|just|still)\b/], [/とても|すごく|本当に/, /\b(very|so|really|truly|extremely|such|what a|what an|how)\b/],
    [/きっと|たぶん|おそらく/, /\b(sure|surely|must|bet|maybe|probably|perhaps|might|may)\b/], [/やっと|ようやく/, /\b(finally|at last|eventually)\b/]];
  // Problems the back-translation hides: it drops what the rewrite added, and it reads a broken word as the right one.
  function guards(en, ja0, ja) {
    const g = [];
    // 来られないそうです (L10): hearsay or a guess the English does not have.
    const HEDGE = /(ない|る|た|だ|い)そう(です|だ|でござる)|らしい|みたい|ようです|かもしれ|でしょう|だろう/;
    // はしごを持ってください、滑るかもしれません (AL36, 2026-12-06): the “will” of a warning after “, or” may become かもしれ.
    const warnOr = /,\s*or( else)?\b/i.test(en) && !/(ない|る|た|だ|い)そう(です|だ|でござる)|らしい|みたい|ようです|でしょう|だろう/.test(ja);
    if (HEDGE.test(ja) && !HEDGE.test(ja0) && !warnOr && !/\b(seem|seems|seemed|look|looks|heard|hear|say|says|said|apparently|might|may|maybe|perhaps|probably|likely|must|guess|think|suppose)\b/i.test(en)) g.push('hearsay or guess added');
    // おめでとう → をめでとう (L46): a kana word of the draft is gone and only its tail is left.
    // The first kana became a particle (を/が/は/に/で/と/も/の); 守れますか → 守ることができますか is not broken (G31).
    // 起きないと → 起きてください、そうでないと (AG36, 2026-12-05) is not broken: the same tail comes after other words.
    // The broken word sits where the draft's word was, after the same character.
    for (const w of ja0.match(/[ぁ-ゖ]{4,}/g) || []) {
      if (ja.indexOf(w) >= 0 || new RegExp('[をがはにでとも]' + w.slice(1)).test(ja0)) continue;
      const before = ja0[ja0.indexOf(w) - 1] || '^';
      const m = ja.match(new RegExp('(^|.)[をがはにでとものお]' + w.slice(1)));
      if (m && (m[1] || '^') === before) { g.push('word broken (' + w + ')'); break; }
    }
    // 心配しないで、私が直します (L19): a plain request before the comma and a polite end.
    // 靴を脱いで、カーペットは新着です (W19): the て-form of ん/い verbs ends in で.
    const PLAINREQ = /(ないで|て|[んい]で)、/;
    if (PLAINREQ.test(ja) && /(ます|です)[。！!]*$/.test(ja) && !PLAINREQ.test(ja0)) g.push('plain and polite mixed');
    // 1時間ください / 一度に (CU11, 2026-12-08): a cooking time became a request, and “at once” was added.
    if (/\bfor (?:an?|one|two|three|\d+|ten|twenty|thirty|forty|fifty) (?:hours?|minutes?|mins?)\b/i.test(en) && /(?:時間|分)(?:間)?(?:ください|下さい)/.test(ja) && !/(?:時間|分)(?:間)?(?:ください|下さい)/.test(ja0)) g.push('duration became a request');
    if (/一度に/.test(ja) && !/一度に/.test(ja0) && !/\b(?:at once|at a time|in one go|all together|at the same time)\b/i.test(en)) g.push('at once added');
    // おばあ様、…慣れてらっしゃいますか (CU17, 2026-12-08): “your nan” is someone else; the rewrite spoke to her instead.
    if (/\b(?:your|his|her|their|my|our) (?:nan|nana|gran|granny|grandma|grandmother|grandad|granddad|grandpa|grandfather|mum|mom|mother|dad|father|aunt|auntie|uncle)\b/i.test(en) && !/^\s*(?:hi|hello|morning|evening|night|bye|goodbye|ok|okay)\b/i.test(en) && /^(?:お?ばあ|お?じい|お母|お父|母上|父上|叔母|伯母|叔父|伯父|おば|おじ)[^、。はがもをにの]{0,4}、/.test(ja) && !/^(?:お?ばあ|お?じい|お母|お父|母上|父上|叔母|伯母|叔父|伯父|おば|おじ)[^、。はがもをにの]{0,4}、/.test(ja0)) g.push('kin became the addressee');
    // 騒々しい音 (CT14, 2026-12-08): a funny noise is a strange one, not a loud one; the rewrite dropped おかしな.
    if (/\bfunny (?:noise|sound|smell|taste)\b/i.test(en) && /おかしな|変な|妙な|おかしい/.test(ja0) && !/おかしな|変な|妙な|おかしい|異音/.test(ja)) g.push('strange became loud (funny noise)');
    // お母様の股関節の手術 (CS17, 2026-12-08): nan / gran is a grandmother; a rewrite that makes her the mother is wrong.
    if (/\b(?:nan|nana|nanna|gran|granny|grandma|grandmother|grandad|granddad|grandpa|grandfather)(?:'s)?\b/i.test(en) && /母|父/.test(ja) && !/祖母|祖父|おばあ|おじい|お祖|ばあ|じい/.test(ja) && !/母|父/.test(ja0)) g.push('kin changed (grandparent)');
    // 処方箋を持ってくれますか (CQ07, 2026-12-08): pick up / collect is 受け取ってきて; 持って + くれ is “hold it”.
    if (/\bpick(?:ing)? up\b|\bpick \w+(?: \w+)? up\b|\bcollect\b/i.test(en) && /持って(?:くれ|ください|もらえ|いただけ)/.test(ja) && !/持って(?:くれ|ください|もらえ|いただけ)/.test(ja0)) g.push('verb of the order wrong (持って)');
    // 注いでおください (N03): お between the て-form and ください.
    if (/[てで]お(ください|下さい)/.test(ja) && !/[てで]お(ください|下さい)/.test(ja0)) g.push('verb form broken');
    // 友達を連れてこいてもよろしいですか (BR12, 2026-12-07): こいて / こいで is no form of 来る.
    if (/(?:こい|来い)[てで](?!る|た)/.test(ja) && !/(?:こい|来い)[てで]/.test(ja0)) g.push('verb form broken (こいて)');
    // 乗ろうか → 乗しましょうか (V29): a verb of the draft (kanji + kana not of the さ row) now goes on with し.
    // 話そう → 話しましょう is right: さ-row verbs take し.
    // 庭の門を鍵し忘れた (CP08, 2026-12-08): a noun of one kanji made into a verb with し.
    { const k = ja.match(/を([一-龯])し(?:忘れ|ま|て|た)/); if (k && /^[鍵錠門窓戸箱皿袋紙水火]$/.test(k[1]) && ja0.indexOf(k[1] + 'し') < 0) g.push('verb form broken (' + k[1] + 'し)'); }
    for (const m of ja0.matchAll(/([一-龯])([ぁ-ゖ])/g)) {
      const c = m[1];
      if (/[さしすせそ]/.test(m[2]) || ja0.indexOf(c + 'し') >= 0) continue;
      if (new RegExp(c + 'し(ま|よ|て|た)').test(ja) && !new RegExp(c + '[ぁ-ゖ]').test(ja.replace(new RegExp(c + 'し', 'g'), ''))) { g.push('verb form broken (' + c + 'し)'); break; }
    }
    // 鍵をくれ → お鍵をください (V10): お/ご put on a word of the draft. Only “your X” may take it,
    // and the everyday words that always take it (皿洗い → お皿を洗って, L31).
    const BIKA = /^(皿|茶|米|水|湯|酒|箸|金|店|菓子|弁当|風呂|腹|花|肉|寿司|天気|礼|祝い|土産|鍋|飯|盆|椀|釣り)/;
    if (!/\byour\b/i.test(en)) for (const m of ja.matchAll(/[おご]([一-龯]+)/g))
      if (ja0.indexOf(m[1]) >= 0 && ja0.indexOf(m[0]) < 0 && !BIKA.test(m[1])) { g.push('polite prefix added (' + m[0] + ')'); break; }
    // ここで待って → 少しお待ち (N04): a kana word that carries a fact has no kanji for the kanji check to see.
    const KEEP = ['ここ', 'そこ', 'あそこ', 'また', 'まだ', 'もう', 'いつも', 'ずっと', 'すべて', 'みんな', 'ぜんぶ', 'だけ'];
    const gone = KEEP.filter(w => ja0.indexOf(w) >= 0 && ja.indexOf(w) < 0);
    if (gone.length) g.push('a kana word of the draft dropped (' + gone.join(',') + ')');
    // 幸せなときはいつもハミングします → いつも歌います (BN43, 2026-12-07): the draft had the right word and Nano swapped it for a near one.
    const KEPTWORD = [[/\bhum(s|med|ming)?\b/i, /ハミング|鼻歌/], [/\bwhistl(e|es|ed|ing)\b/i, /口笛/], [/\bwhisper(s|ed|ing)?\b/i, /ささや|囁/]];
    for (const [e, j] of KEPTWORD) if (e.test(en) && j.test(ja0) && !j.test(ja)) { g.push('the right word of the draft dropped'); break; }
    // すみません、私たちを小屋から締め出しました → あなたが私たちを… (BU34, 2026-12-07): Nano gave the act to the listener.
    if (/あなた(?:が|は)/.test(ja) && !/あなた/.test(ja0) && !/\byou\b/i.test(en)) g.push('subject “you” added');
    // ドアのそばにある靴は? → 誰の靴ですか (BS10, 2026-12-07): Nano answered “whose” and dropped “by the door”. A katakana
    // word has no kanji for the kanji check to see; for a whose question that came out much shorter, keep every katakana word
    // of the draft (BD30 translated ゲート as 門 at the same length, and is right).
    if (/^\s*whose\b/i.test(en) && ja.length < ja0.length * 0.8) { const kk = (ja0.match(/[ァ-ヴー]{2,}/g) || []).filter(w => ja.indexOf(w) < 0); if (kk.length) g.push('a katakana word of the draft dropped (' + kk.join(',') + ')'); }
    // テレビを消して寝る → テレビを消して、おやすみなさい (P16): “go to sleep” became a greeting.
    const GREET = /おやすみなさい|おやすみ[。！!]|いってきます|行ってきます|いってらっしゃい|いただきます|ごちそうさま|ただいま|おかえり|こんにちは|こんばんは|おはよう/;
    if (GREET.test(ja) && !GREET.test(ja0) && !/\b(good night|good morning|good evening|hello|hi|welcome back|bon appetit|thanks for the meal)\b/i.test(en)) g.push('greeting added');
    // 寝たほうがいい → 寝てください (N34): “should” is advice, not an order.
    // Only when the English is clearly not an order: it opens with a subject or an auxiliary, or it is a question.
    // A verb missing from ORDER_EN (Squeeze, O03) must not make a real order look added.
    const notOrder = /\?\s*$/.test(en) || /^(i|you|we|he|she|it|they|this|that|these|those|there|the|a|an|my|your|his|her|our|their|someone|everyone|shall|should|did|does|is|are|was|were|have|has|had|do you|do we|do they)\b/i.test(en.trim());
    if (notOrder && !isOrder(en) && hasOrder(ja) && !hasOrder(ja0)) g.push('order added');
    for (const [j, e] of ADVERB) { const m = ja.match(j); if (m && !j.test(ja0) && !e.test(en.toLowerCase())) g.push('adverb added (' + m[0] + ')'); }
    // 鍵をくれ → 私に鍵をあげてください (R10): “give me” became giving to someone else. Both go back as “give me”.
    if (/\b(give|hand|pass|send|show|lend|bring|tell|buy|get|make)\s+(me|us)\b/i.test(en) && /あげ/.test(ja) && !/あげ/.test(ja0)) g.push('giving turned around (あげる)');
    // すみません、金曜日の夕食はできません → 金曜日の夕食は行けません (B27, 2026-12-04): the apology (or the thanks) of the English is gone.
    // The back-translation does not show it reliably, so look at the Japanese.
    const SORRY = /すみません|すまない|ごめん|申し訳|失礼|お詫び|悪かった/, THANKS = /ありがと|感謝|お礼|助か/;
    if (/\b(sorry|apologi[sz]e|apologies|excuse me|pardon)\b/i.test(en) && SORRY.test(ja0) && !SORRY.test(ja)) g.push('apology dropped');
    if (/\b(thank|thanks)\b/i.test(en) && THANKS.test(ja0) && !THANKS.test(ja)) g.push('thanks dropped');
    // なぜ犬は吠えるのですか → 犬が吠えていますか (AG39, 2026-12-05): the question word of the English is gone,
    // and the back-translation (Is the dog barking…) only looks like a smaller change.
    const WH = [[/^why\b/i, /なぜ|どうして|なんで/], [/^where\b/i, /どこ/], [/^when\b/i, /いつ|何時/], [/^who\b/i, /誰|だれ|どなた/], [/^how\s+(long|far|much|many|often)\b/i, /どのくらい|どれくらい|どれだけ|何|いくら|どの程度/]];
    for (const [e, j] of WH) if (e.test(en.trim()) && j.test(ja0) && !j.test(ja)) { g.push('question word dropped'); break; }
    // エプロンを着てください → エプロンを着ましょう (AG35, 2026-12-05): an order became a suggestion (let's).
    // Also when the draft had already lost the order: 掛けます → かけましょう (AI16, 2026-12-05).
    if (isOrder(en) && !/^let'?s\b/i.test(en.trim()) && !/(ください|なさい)/.test(ja) && /ましょう/.test(ja) && !/ましょう/.test(ja0)) g.push('order became a suggestion');
    // 日の出前に出発します → 出発しましょう (AV17, 2026-12-06): “We'll leave” is a plan, not “let's”. With no let's / shall /
    // why don't we / how about in the English, a ましょう the draft did not have turns a statement into a suggestion.
    else if (!isOrder(en) && !/\b(let'?s|let us|shall|why don'?t we|how about|what about)\b/i.test(en.replace(/[’]/g, "'")) && /ましょう/.test(ja) && !/ましょう/.test(ja0)) g.push('statement became a suggestion');
    // タオルを折りたたんでクローゼットに入れます → 〜しまったらいいですね (BY34, 2026-12-07): an order became advice. Without
    // should / better / could / might in the English, a たらいい / ばいい / といい the draft did not have is advice added.
    if (!/\b(should|better|could|might|ought|maybe|perhaps)\b/i.test(en) && /(たら|れば|えば|けば|せば|てば|べば|めば|ねば|と)(いい|良い|よい)/.test(ja) && !/(たら|ば|と)(いい|良い|よい)/.test(ja0)) g.push('advice added (〜たらいい)');
    // 洗濯物を入れて → 早く洗濯物に入れて (CC26, 2026-12-07): “quickly” with nothing in the English for it.
    if (!/\b(quick\w*|hurry|fast|soon|now|early|right away|immediately|asap|at once|before)\b/i.test(en) && /早く|急いで|すぐに/.test(ja) && !/早く|急いで|すぐに|すぐ/.test(ja0)) g.push('urgency added (早く)');
    // The same noun went from を (the thing acted on) to に (the place it goes): 洗濯物を入れて → 洗濯物に入れて (CC26).
    for (const m of ja0.matchAll(/([一-龠々ァ-ヶー]{2,})を/g)) if (ja.includes(m[1] + 'に') && !ja.includes(m[1] + 'を')) { g.push('object became a target (' + m[1] + 'を→に)'); break; }
    // 皿をシンクに入れます → お皿をシンクに入ってください (CG09, 2026-12-07): “put in” became “go in”. A transitive verb of the
    // draft turned into its intransitive pair, with the を object still there.
    for (const [tr, it] of [['入れ', '入っ'], ['開け', '開い'], ['閉め', '閉ま'], ['付け', '付い'], ['止め', '止ま']])
      if (ja0.includes(tr) && !ja.includes(tr) && ja.includes(it) && /を/.test(ja)) { g.push('transitive verb became intransitive (' + tr + '→' + it + ')'); break; }
    // 引き出しに入れます → 引出しに入れたしまいました (CI31, 2026-12-07): a past た with しまう after it is not Japanese.
    if (/たしま[いっう]/.test(ja) && !/たしま[いっう]/.test(ja0)) g.push('broken verb form (〜たしまう)');
    // ヒューズが切れました → 切れてしまいました蹴ります (sweep XC19, 2026-12-07): a second verb glued on after a finished one.
    if (/ま(?:した|す)[一-龠][ぁ-ん]{0,3}ます/.test(ja) && !/ま(?:した|す)[一-龠][ぁ-ん]{0,3}ます/.test(ja0)) g.push('two verbs run together (〜ました〜ます)');
    // テレビのスイッチを切って、遅い → まだ早い (CL41, 2026-12-08): Nano turned “late” into “early”. Opposite words that the
    // draft did not have.
    for (const [a, b] of [['遅', '早'], ['早', '遅'], ['暑', '寒'], ['寒', '暑'], ['熱', '冷'], ['冷', '熱'], ['重', '軽'], ['軽', '重'], ['高', '安'], ['安', '高']])
      if (ja0.includes(a) && !ja0.includes(b) && ja.includes(b) && !ja.includes(a)) { g.push('opposite word (' + a + '→' + b + ')'); break; }
    // 缶にパンが残っていますか → 残っているのですか (CL46, 2026-12-08): an explanatory の put into a plain yes/no question
    // reads as surprise or a challenge.
    if (/ますか[？?]?$/.test(ja0) && /(?:の|ん)ですか[？?]?$/.test(ja) && !/(?:の|ん)です/.test(ja0)) g.push('explanatory の added to the question (〜のですか)');
    // 生地を 1 時間発酵させます → 生地を発酵させてください (CM22, 2026-12-08): a number of the draft dropped.
    { const z = t => t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\s+/g, '');
      // Kanji numbers count as the same number (二つ = 2 つ・十時 = 10 時); 毎日 / 一日 keeps “1 日”, 半 keeps 30 分 (AG44・CC22).
      const K = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
      const kan = t => t.replace(/[一二三四五六七八九十]+(?=[時分秒日週つか月年個人本枚回度])/g, x => x.replace(/([一二三四五六七八九]?)十([一二三四五六七八九]?)/g, (m, a, b) => String((a ? K[a] : 1) * 10 + (b ? K[b] : 0))).replace(/[一二三四五六七八九]/g, c => String(K[c])));
      const n0 = kan(z(ja0)).match(/\d+/g) || [], n1 = kan(z(ja));
      const lost = n0.find(n => !n1.includes(n) && !(n === '1' && /毎|一/.test(ja)) && !(n === '30' && /半/.test(ja)));
      if (lost) g.push('a number of the draft dropped (' + lost + ')'); }
    // Whose bike …? → どちらの自転車 (CI35, 2026-12-07): “whose” asks for an owner; どちら / どの asks “which”.
    if (/\bwhose\b/i.test(en) && /どちらの|どの|どっちの/.test(ja) && !/誰の|だれの|どなたの/.test(ja) && !/どちらの|どの|どっちの/.test(ja0)) g.push('whose became which (どちらの)');
    // じゃがいもは皮をむいて → じゃがいもを皮をむいて (R03): two を in one clause.
    // 膝の毛布はいかがですか → 膝の毛布が欲しいですか (AL09, 2026-12-06): an offer became a blunt “do you want”.
    if (/^would you like\b/i.test(en.trim()) && /いかが|どう/.test(ja0) && !/いかが|どう/.test(ja) && /欲し/.test(ja)) g.push('offer became “do you want” (欲しい)');
    // 子供たちのために → 子供たちのおために (AX10, 2026-12-06): お/ご put on a kana word of the draft, at the same place
    // (same character before it). The check above sees only お + kanji.
    for (const m of ja.matchAll(/([おご])([ぁ-ゖ]{2,})/g)) {
      const i = ja0.indexOf(m[2]);
      if (i >= 0 && ja0.indexOf(m[0]) < 0 && (ja0[i - 1] || '^') === (ja[m.index - 1] || '^')) { g.push('polite prefix added (' + m[0] + ')'); break; }
    }
    // 燃やしたままにしないで → 燃やしたまましないで (BA37, 2026-12-06): the rewrite is the draft with one particle taken out.
    // That never fixes anything and here it broke the grammar; the back-translation reads both the same.
    // Only before kana (the verb goes on: ままにし): カレーとライス → カレーライス (AX49) and ストーブには → ストーブに (H38) are fine.
    for (let i = 0; i < ja0.length; i++) if ('にをがはでとへものや'.includes(ja0[i]) && /[ぁ-ゖ]/.test(ja0[i + 1] || '') && ja0.slice(0, i) + ja0.slice(i + 1) === ja) { g.push('only a particle dropped (' + ja0[i] + ')'); break; }
    // 開けないでください → 開けませんように (BF15, 2026-12-07): a wish, not a request. The voices cannot put an ending on it.
    if (/(ないで|て|で)ください[。！!]?$/.test(ja0) && /ませんように[。！!]?$/.test(ja)) g.push('request became a wish (ませんように)');
    // スープを沸騰させないで → スープが沸騰しないで (BG17, 2026-12-07): “don't let it boil” told to the soup. The causative carries the order.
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
    // How is your grandmother feeling? → おばあさんの気持ちは？ (AP35, 2026-12-06): a question cut at a noun has no predicate,
    // so no voice can end it, and the noun is often the wrong word (feeling = 気持ち).
    if (/^(how|what)\b/i.test(en.trim()) && /\?\s*$/.test(en) && /[一-龯ァ-ヶーぁ-ゖ]は[？?]$/.test(draft)) t.push('question cut at a noun');
    if (/[ァ-ヶー]{4,}/.test(draft.replace(/(ウィンドウ|キッチン|ゲスト|ゲート|パーティー|ホテル|バッグ|コート|ドア|ランチ|スープ|ライト|ディナー|ゲーム|ニュース|メッセージ|チケット|プレゼント|レストラン|トイレ|ベッド|チャンス|トラブル|ナイフ|ジョーク|ランプ|テスト|ルール|メンバー|リーダー|プラン|アイデア|ストーリー|ダンス|マップ|ペン|ノート|キー|ワイン|ビール|ミルク|ピアノ|ケーキ|コンサート|バス|パン|ボス)/g, ''))) t.push('unusual katakana word');
    return t;
  }
  // When the English subject is a noun (“The cook burned …”, “Someone broke …”), the draft's first は/が phrase
  // must survive the rewrite. The back-translation cannot catch this: a subjectless Japanese line goes back as “I …”.
  function subject(en, draft) {
    if (!/^(the|a|an|my|your|his|her|our|their|this|that|these|those|someone|somebody|nobody|no one|everyone|[A-Z][a-z]+(?= [a-z]+s\b| [a-z]+ed\b))\b/i.test(en)) return null;
    if (/^(i|you|he|she|we|they|it)\b/i.test(en)) return null;
    const m = draft.replace(/^[^、]*、/, x => /^(昨夜|今朝|今日|昨日|明日|今夜|毎日|突然)/.test(x) ? '' : x).match(/^([一-龯ァ-ヶーぁ-ゖ]+?)(は|が)/);
    const head = m && (m[1].match(/[一-龯ァ-ヶー]+$/) || [])[0]; // the last noun: 南から船 → 船
    return head && !/^(私|あなた|私たち|僕|俺)$/.test(head) ? head : null;
  }
  // r = { en, ja0 (draft), ja (rewrite), back0, back }
  function decide(r) {
    const why = [], t = triggers(r.en, r.ja0);
    if (!r.ja || r.ja === r.ja0) return { use: false, t, why: ['no rewrite'] };
    // Our neighbours have three dogs → (same English) (EF28, 2026-12-10): the translator left the line in English.
    // Any clean Japanese rewrite that keeps question / statement is better than no translation.
    if (!/[ぁ-ゖァ-ヺ一-龯]/.test(r.ja0) && /[ぁ-ゖ]/.test(r.ja) && !/[A-Za-z]{2,}/.test(r.ja) && /\?\s*$/.test(r.en) === /[？?]$/.test(r.ja)) return { use: true, t: t.concat('not translated'), why: [] };
    // The draft and its back-translation come from the same translator, so a literal (even wrong) draft
    // goes back to English almost perfectly. For a draft with a known problem, judge the rewrite on its own.
    const s0 = score(r.en, r.back0), s1 = score(r.en, r.back);
    // The verb of an English order decides between the draft and the rewrite when only one of them goes back with it.
    // Turn down the heat → 火を止めると = “turn off” (BB18, 2026-12-06): the verb came back with another particle, so the draft's
    // verb is wrong though turn is there. Treat it as missing; the rewrite (弱めて = reduce) may then change it.
    const pv = (r.en.toLowerCase().match(/^(?:please\s+)?(\w+)\s+(up|down|off|on|out|in)\b/) || []).slice(1);
    const pvWrong = pv.length && new RegExp('\\b' + pv[0] + '\\w*\\s+(up|down|off|on|out|in)\\b', 'i').test(r.back0) && !new RegExp('\\b' + pv[0] + '\\w*\\s+' + pv[1] + '\\b', 'i').test(r.back0);
    // The rewrite fixes it when its back-translation no longer has the verb with a wrong particle (Reduce the heat).
    const pvBad = pvWrong && new RegExp('\\b' + pv[0] + '\\w*\\s+(?!' + pv[1] + '\\b)(up|down|off|on|out|in)\\b', 'i');
    const v = orderVerb(r.en), v0 = v && hasVerb(v, r.back0) && !pvWrong, v1 = v && (pvWrong ? !pvBad.test(r.back) : hasVerb(v, r.back));
    const verbWrong = !!v && !v0 && v1;
    if (verbWrong) t.push('verb of the order wrong');
    // Bring the bikes round the back → 自転車を取り込んで (CP26, 2026-12-08): the place of the order went with the rewrite.
    const ordPlace = r.en.match(/\b(?:round|around|to|at|in|out) the (back|front|side|top|bottom)\b/i);
    if (ordPlace && new RegExp('\\b' + ordPlace[1] + '\\b', 'i').test(r.back0) && !new RegExp('\\b' + ordPlace[1] + '\\b', 'i').test(r.back)) why.push('the place of the order lost (' + ordPlace[1] + ')');
    if (v && v0 && !v1) why.push('the verb of the order changed (' + v + ')');
    // The second order of “Slice the onions and fry them” (T03: fry → ごまかして): every verb after “and” / a comma counts too.
    for (const part of v ? r.en.split(/\s*(?:,|\band\b|\bthen\b)\s*/i).slice(1) : []) {
      // Fry is not in ORDER_EN: the first word of the part is the verb unless it is a subject or a determiner.
      const w0 = words(part)[0], v2 = w0 && !STOP.has(w0) && !/^(i|you|he|she|we|they|my|your|his|her|our|their|not|do|did|will|would|can|could|so|but|or)$/.test(w0) ? w0 : null;
      if (v2 && v2 !== v && hasVerb(v2, r.back0) && !hasVerb(v2, r.back)) why.push('the verb of the order changed (' + v2 + ')');
    }
    // アパート → 新生活 (R15): a word of the English that the draft carried back and the rewrite does not.
    // Long words only (5+ letters): short ones swap with synonyms in the back-translation.
    // -ing forms change with the sentence (Stop teasing → don't make fun of, L40) and sorry becomes apologize (Q27).
    const sing = w => w.replace(/(?<=[^s])s$/, '');
    // ストーブ → 火 (AK44, 2026-12-06): a katakana false friend of the English word (ストーブ is a room heater, a stove is
    // コンロ) comes back as the English word, so losing it is the fix. Only words on this list: アパート → 新生活 (R15) is not one.
    const FALSE_FRIEND = [['ストーブ', 'stove']];
    const ff = w => FALSE_FRIEND.some(([k, e]) => e === w && r.ja0.indexOf(k) >= 0 && r.ja.indexOf(k) < 0);
    const gone = words(r.en).filter(w => !ff(w)).filter(w => w.length >= 5 && !/ing$/.test(w) && !/^(sorry|thanks|would|could|should|never|always|really|about|there|their|where|which|these|those)$/.test(w)
      && !STOP.has(w) && w !== v && hasVerb(sing(w), r.back0) && !hasVerb(sing(w), r.back));
    // Express Train はどのプラットフォームを使用していますか → 特急列車は何番線を使いますか (AX17, 2026-12-06): the draft left
    // English in. A rewrite with no Latin letters is the fix; it rewords the line, so lost words and the back-translation
    // score do not count. The question, the “not” count and the guards still do.
    // The English words the draft left in must come back from the rewrite: Happy anniversary! → おめでとうございます！ (O46)
    // goes back as “Congratulations!” and loses anniversary.
    const latin = words((r.ja0.match(/[A-Za-z][A-Za-z' ]*/g) || []).join(' ')).filter(w => w.length >= 4 && !STOP.has(w));
    // AZ01 (2026-12-06): The warm bath relaxes me after work → お風呂はゆっくり体をほぐしてくれます comes back without warm.
    // So 3 of every 4 such words are enough; anniversary (0 of 2, O46) still fails.
    const latinBack = latin.filter(w => hasVerb(sing(w), r.back)).length;
    const engFix = t.includes('English left untranslated') && !/[A-Za-z]/.test(r.ja) && latinBack >= 0.75 * latin.length;
    if (gone.length && !engFix) why.push('a word of the English lost (' + gone.join(',') + ')');
    // The other way round: a word of the English the draft lost and the rewrite brings back.
    // 目を離さなければなりません → 目を休めてください (S34: rest). The draft had the wrong verb, so its kanji may go.
    const back1 = words(r.en).filter(w => w.length >= 4 && !STOP.has(w) && !/^(sorry|thanks|would|could|should|never|always|really|about|there|their|where|which|these|those|have|will|been|with|what|when|your|from|they|them|then|than)$/.test(w)
      && !hasVerb(sing(w), r.back0) && hasVerb(sing(w), r.back));
    const wordFix = back1.length > 0 && !gone.length;
    // “Stop teasing” → からかわないで goes back as “don't make fun of”: the words change with the form.
    // For a lost order, a rewrite that is an order again and keeps every kanji of the draft is enough (L31, L40).
    // A rewrite that drops a kanji of the draft is not used, on every line (2026-12-03, M50):
    // 外で待つ → お待ちする (G43), 傘をさして、雨のようです → 傘を持ってきて (M36), 再び → 恐ろしいほど (M37), 切り倒し → 切り (M43).
    // 私 / 僕 / 俺 / 達 may go: Japanese leaves them out (私の妹 → 妹, M08).
    // For a lost order the last verb of the draft is what gets rewritten, so its kanji may change:
    // 掛けます → かけて (M03), 掃除します → 掃いて (K40, M10), 差し込みます → 挿して (M31). 皿洗い。 is a noun and stays (J35).
    const ol = t.includes('order lost');
    const head = s => s.replace(/[をにでへとがは]([^をにでへとがは]*?(ます|ください|[うくぐすつぬぶむる]))[。！!]*$/, m => m.slice(0, 1));
    const keep = ol ? head(r.ja0) : r.ja0;
    const lost = KANJI(keep).filter(c => r.ja.indexOf(c) < 0 && !/[私僕俺達]/.test(c) && !(c === '供' && r.ja.indexOf('子ども') >= 0));
    // 待って → 持って (Q31): when the draft has the wrong verb, the kanji of one verb stem (kanji + kana) may go.
    // A noun + particle goes only for a new kanji word: お皿 → 食器 (B50: dishes) is a fix,
    // 大声で → とても大きく (AK39, 2026-12-06) brings no word of its own, and 声 may not go.
    const newKanji = KANJI(r.ja).some(c => r.ja0.indexOf(c) < 0);
    if (verbWrong || wordFix) { const i = lost.findIndex(c => new RegExp(c + (newKanji ? '' : '(?![でにをがはのともへや])') + '[ぁ-ゖ]').test(r.ja0)); if (i >= 0) lost.splice(i, 1); }
    // 最後に → やっと (V28): the rewrite brings in the adverb the English has (finally) and the draft does not.
    // The draft's word for it (one kanji word before に) may go.
    if (ADVERB.some(([j, e]) => j.test(r.ja) && !j.test(r.ja0) && e.test(r.en.toLowerCase()))) {
      const run = (r.ja0.match(/[一-龯]+(?=に)/g) || []).find(w => [...w].every(c => lost.includes(c)));
      if (run) for (const c of run) lost.splice(lost.indexOf(c), 1);
    }
    // おばあさんの気持ちは？ → おばあ様はいかがお過ごしですか？ (AP35): when the rewrite ends the question with a predicate,
    // the noun the draft stopped at may go (it is the word the draft guessed for the predicate).
    if (t.includes('question cut at a noun') && /(か|の)[？?]$/.test(r.ja) && !/は[？?]$/.test(r.ja)) {
      const cutNoun = (r.ja0.match(/([一-龯]+)[ぁ-ゖァ-ヶー]*は[？?]$/) || [])[1] || '';
      for (const c of cutNoun) { const i = lost.indexOf(c); if (i >= 0) lost.splice(i, 1); }
    }
    // 暑い → 熱い (U05): the same word with the other kanji (same reading, same kana after it) is not a lost word.
    const HOMO = ['暑熱厚', '早速', '会合', '聞聴', '見観', '温暖', '堅固硬', '計測量', '治直'];
    for (const c of [...lost]) {
      const grp = HOMO.find(h => h.includes(c)); if (!grp) continue;
      const m = r.ja0.match(new RegExp(c + '([ぁ-ゖ]+)')); if (!m) continue;
      if ([...grp].some(d => d !== c && r.ja.indexOf(d + m[1]) >= 0)) lost.splice(lost.indexOf(c), 1);
    }
    // A katakana word may become an everyday word (ドック → 桟橋, M16), but not just vanish (ゲスト, M10).
    const kata = (r.ja0.match(/[ァ-ヶー]{2,}/g) || []).filter(w => r.ja.indexOf(w) < 0);
    if (kata.length && !KANJI(ol ? head(r.ja) : r.ja).some(c => r.ja0.indexOf(c) < 0)) lost.push(...kata);
    // 水を入れます → 水をください (J44): the order is there, the verb is not.
    if (ol && /[をがはに](ください|下さい|ちょうだい)/.test(r.ja)) why.push('the verb of the order dropped');
    // 引き出しに入れます → 引き出しにしてください (Y16): the verb of the draft became a bare する after a particle,
    // and none of its kanji is left. 掃除します → 掃除してください keeps the kanji; 静かです has no verb to lose.
    else if (ol) {
      const tail = r.ja0.slice(head(r.ja0).length);
      if (KANJI(tail).length && !KANJI(tail).some(c => r.ja.indexOf(c) >= 0) && /[をがはに]し(て|なさい)/.test(r.ja)) why.push('the verb of the order dropped');
    }
    // A lost order put back with the everyday word for one or two kanji words of the draft (2026-12-05):
    // 明かり → 電気 (AD19), 曲線 → カーブ (AE31), 保持 → つかまって (AF19), 暗くなる → 夕暮れ (AF44).
    // Only when no long English word is lost and the back-translation is still fairly close.
    const clauses = s => s.replace(/[。！!？?]+$/, '').split(/[、。！!？?]/).filter(x => x.trim()).length;
    // 靴ひもを結ぶと、つまずきます → 靴ひもを結んでください (AD36): the English and the draft have two clauses, the rewrite one.
    // ご飯が焦げないように火を弱めてください (BB18): the warning after the comma became a purpose clause (〜ないように), not lost.
    const clauseLost = ol && /,/.test(r.en) && clauses(r.ja0) >= 2 && clauses(r.ja) < 2 && !/ないように/.test(r.ja);
    if (clauseLost) why.push('a clause of the draft dropped');
    // Count kanji words (runs of kanji in the draft), not kanji: 保持 + 勾配 is two words.
    const lw = (r.ja0.match(/[一-龯]+/g) || []).filter(w => [...w].some(c => lost.includes(c)));
    // 正門 → 門 (V44): the head (last kanji) is still there and the part before it is gone, so the modifier (front)
    // was cut, not swapped. 急勾配 → 急 (AF19) keeps the front, which is a rewording of “steep”.
    const cut = lw.some(w => w.length > 1 && lost.includes(w[0]) && r.ja.indexOf(w[w.length - 1]) >= 0);
    // その上にのせます → お皿にのせて (AG03, 2026-12-05): a word of place (上・前・中…) is a fact, not wording,
    // and the English word for it (top, front, in) is too short for the check of lost English words.
    // 水をやった後、ロックします → 水をやって、ロックしてください (AU16, 2026-12-06): 〜た後、 is the order of two steps,
    // not a place. 〜て、 keeps that order, so 後 may go.
    const seqAfter = w => w === '後' && /[たっ]後[、に]/.test(r.ja0) && /[てで](から)?、/.test(r.ja) && (/\bthen\b/i.test(r.en) || /^after\b/i.test(r.en.trim())); // After you … (AV45)
    const place = lw.some(w => w.length === 1 && /[上下前後中外内横隣奥左右]/.test(w) && !seqAfter(w));
    const swap = ol && hasOrder(r.ja) && lost.length > 0 && lw.length <= 2 && !cut && !place && !gone.length && !clauseLost && s1 >= 0.5;
    if (lost.length && !swap && !engFix) why.push('a word of the draft dropped (' + lost.join('') + ')');
    const orderFix = t.includes('order lost') && hasOrder(r.ja) && (!lost.length || swap) && !clauseLost;
    if (t.includes('order lost') && !hasOrder(r.ja)) why.push('still not an order');
    const verbFix = verbWrong && hasOrder(r.ja) && !lost.length;
    if (t.length && s1 < MIN && !orderFix && !verbFix && !engFix) why.push('back-translation not close enough to the English (' + s1.toFixed(2) + ' < ' + MIN + ')');
    if (!t.length && s1 <= s0) why.push('back-translation not closer than the draft');
    // 札幌の天気はどんな感じですか？ シアター (AQ13, 2026-12-06): the rewrite has words after its last 。/？ that the draft
    // does not have and that do not end a sentence. That is junk from the model, never a fix.
    const tailOf = s => (s.trim().match(/[。．.！!？?]\s*([^。．.！!？?\s][^。．.！!？?]*)$/) || [])[1] || '';
    if (tailOf(r.ja) && !tailOf(r.ja0)) why.push('words after the end of the sentence (' + tailOf(r.ja).trim() + ')');
    // 卵白を泡立てて、…泡立ててください。スポンジのような泡に… (CY33, 2026-12-09): the rewrite added a whole sentence that the
    // one-sentence English and draft do not have. That is new content, never a fix.
    const nSent = s => (s.trim().match(/[。．！!？?](?=\s*\S)/g) || []).length;
    // One English clause per Japanese sentence is a fair split (ドアを開けてください。誰かがノックしています。 AA19); more is added.
    const enParts = (r.en.trim().match(/[,;:.!?]\s+\S/g) || []).length + 1;
    if (nSent(r.ja) > nSent(r.ja0) && nSent(r.ja) + 1 > enParts) why.push('a sentence added');
    // この靴は少し小さすぎる → 少し小さいですね (AR48, 2026-12-06): “too” is すぎ. A rewrite that loses it changes the fact.
    if (/\btoo\b/i.test(r.en) && /(すぎ|過ぎ)/.test(r.ja0) && !/(すぎ|過ぎ)/.test(r.ja)) why.push('“too” (すぎ) dropped');
    // ティータオル → お茶のタオル (DC40, 2026-12-09): a loanword glossed word by word changes the thing.
    if (/ティー[ァ-ヶー]{2,}/.test(r.ja0) && /お茶の/.test(r.ja) && !/お茶の/.test(r.ja0)) why.push('a loanword glossed word by word');
    // 散らします → 散らかしてください (DD43, 2026-12-09): 散らかす is “make a mess”, not scatter.
    if (/散らし/.test(r.ja0) && /散らかし/.test(r.ja) && !/散らかし/.test(r.ja0)) why.push('散らす became 散らかす');
    // 誰の手袋ですか、ラジエーターに付いている？ (DE34, 2026-12-09): one question split in two, polite and plain mixed.
    if (/(?:ですか|ますか)、[^。？?]+[？?]$/.test(r.ja) && !/(?:ですか|ますか)、/.test(r.ja0)) why.push('a question split in two');
    // 照明が消え続けて → 消し続けて (DI03, 2026-12-09): the light goes off by itself; the rewrite made someone switch it off.
    if (/消え/.test(r.ja0) && /消し/.test(r.ja) && !/消し/.test(r.ja0) && !/\b(?:switch|turn|put)(?:ed|ing|s)? (?:it |them |the \w+ )?off\b/i.test(r.en)) why.push('消える became 消す');
    // さようなら、アン、… → アン、… (DI32, 2026-12-09): the rewrite dropped the leave-taking at the start.
    if (/^\s*(?:bye|goodbye|good-bye|see you|see ya|cheerio|ta-ra|night|good night|morning|good morning)\b/i.test(r.en) && /^(?:さようなら|さよなら|じゃあね|またね|ではまた|バイバイ|おやすみ|おはよう)/.test(r.ja0) && !/^(?:さようなら|さよなら|じゃあね|またね|ではまた|バイバイ|おやすみ|おはよう|お早う)/.test(r.ja)) why.push('the opening greeting dropped');
    // 大きな音 → たくさんカチカチと音 (DI35, 2026-12-09): “loud” was lost.
    if (/\bloud(?:ly)?\b/i.test(r.en) && /大き|うるさ|大音|騒々し|やかまし/.test(r.ja0) && !/大き|うるさ|大音|騒々し|やかまし|激し/.test(r.ja)) why.push('“loud” dropped');
    { const rep = (r.ja.match(/[\u4e00-\u9faf]{1,3}[ぁ-ん]{1,2}て/g) || []).filter((w, i, a) => a.indexOf(w) !== i && w.length >= 3); if (rep.some(w => (r.ja0.split(w).length - 1) < 2)) why.push('a phrase said twice'); }
    if (/^\s*(?:shh+|sh|hush|shush)\b/i.test(r.en) && /^(?:シー|しー|静か)/.test(r.ja0) && !/^(?:シー|しー|静か)/.test(r.ja)) why.push('the shush dropped');
    { const ing = { 'ごま': /sesame/i, 'オリーブ': /olive/i, 'バター': /butter/i, 'サラダ油': /salad|vegetable/i, 'しょうゆ': /soy/i, '醤油': /soy/i, 'にんにく': /garlic/i }; for (const k in ing) if (r.ja.includes(k) && !r.ja0.includes(k) && !ing[k].test(r.en)) { why.push('an ingredient added'); break; } }
    if (/お好み(?:の|で)/.test(r.ja) && !/お好み/.test(r.ja0) && !/\b(?:to taste|desired|you like|preference|prefer)\b/i.test(r.en)) why.push('a condition added');
    { const nm = (r.ja0.match(/[ァ-ヴー]{2,}(?=おばさん|おじさん|さん|夫人|くん|ちゃん)/g) || []); if (nm.some(n => r.ja.indexOf(n) < 0)) why.push('a name dropped'); }
    // DX04・DX21 (2026-12-09): the rewrite dropped the action itself (heater left on / cake cooled).
    { const acts = ['冷ま', 'つけたまま', 'つけっぱなし', '沸か']; if (acts.some(v => r.ja0.includes(v) && !r.ja.includes(v))) why.push('an action dropped'); }
    // DY12 (2026-12-09): “I'll X” became a request to the listener.
    if (/\bI'll\b/.test(r.en) && !/ください/.test(r.ja0) && /ください[。！!]?$/.test(r.ja) && !/私/.test(r.ja)) why.push('a request added');
    // EM35 (2026-12-10): 新しいキッチンができます → あります. The rewrite lost the change.
    if (/\bgetting\b/i.test(r.en) && /ができます[。！]?$/.test(r.ja0) && /が(?:あります|います)[。！]?$/.test(r.ja)) why.push('a change lost');
    // EN33 (2026-12-10): 橋を渡って左折 → 橋の手前で. “after” became “before” (and the other way round).
    if (/\b(?:after|past|beyond)\b/i.test(r.en) && /手前|の前[でに]|前に/.test(r.ja) && !/手前|の前[でに]|前に/.test(r.ja0)) why.push('“after” became “before”');
    if (/\bbefore\b/i.test(r.en) && !/\bafter\b/i.test(r.en) && /後[でに]|あと[でに]|過ぎて|渡って/.test(r.ja) && !/後[でに]|あと[でに]|過ぎて|渡って/.test(r.ja0)) why.push('“before” became “after”');
    // EP48 (2026-12-10): 天気に恵まれました → 天気には幸運でした. The draft had the set phrase.
    if (/に恵まれ/.test(r.ja0) && !/恵まれ/.test(r.ja)) why.push('a set phrase lost');
    // ES08 (2026-12-10): 裏口をロックする → 閉める. “lock” became “close”.
    if (/\b(?:un)?lock/i.test(r.en) && /ロック|鍵|施錠/.test(r.ja0) && !/ロック|鍵|カギ|施錠|戸締/.test(r.ja)) why.push('“lock” dropped');
    // ET12 (2026-12-10): ナッツを集めて → 実りを. 実り is a harvest, not a nut.
    if (/実り/.test(r.ja) && !/実り/.test(r.ja0)) why.push('実り added');
    // EV09 (2026-12-10): 飲み物を忘れて → 飲み忘れ. Who does what changed: a compound 〜忘れ with a verb the draft does not have.
    { const w = r.ja.match(/([一-龯][ぁ-ん]?)忘れ/); if (w && /飲み忘れ|食べ忘れ|買い忘れ|言い忘れ|書き忘れ/.test(r.ja) && !r.ja0.includes(w[0]) && !/\bforg[eo]t(?:ten)? to\b/i.test(r.en)) why.push('a verb added to 忘れる'); }
    // EX20 (2026-12-10): 4時 → 午後4時. Morning or afternoon is not the rewrite's to decide.
    if (/午[前後]/.test(r.ja) && !/午[前後]/.test(r.ja0) && !/\b(?:a\.?m|p\.?m|morning|afternoon|evening|noon|night|tonight)\b/i.test(r.en)) why.push('a.m. or p.m. added');
    // EY43 (2026-12-10): 私には dropped from “too strong for me”.
    if (/\btoo\b[^.,]*\bfor me\b/i.test(r.en) && /私には/.test(r.ja0) && !/私に/.test(r.ja)) why.push('“for me” dropped');
    // EZ44 (2026-12-10): Who wants the last biscuit? → 誰が…欲しがっていますか. An offer, not a question about a third person.
    if (/^\s*who wants\b/i.test(r.en) && /欲しがって/.test(r.ja) && !/欲しがって/.test(r.ja0)) why.push('the offer became a report');
    // FB48 (2026-12-10): いなくて寂しい → いないと寂しい. A fact became a condition.
    if (/(?:いない|ない)と[^、。]*(?:寂し|さびし|困)/.test(r.ja) && !/ないと/.test(r.ja0) && !/\b(?:if|when|without|unless)\b/i.test(r.en)) why.push('a fact became a condition');
    // FB23 (2026-12-10): バニラのにおいがします → においはバニラです.
    if (/\bsmells? (?:of|like)\b/i.test(r.en) && /(?:におい|匂い|香り)がし/.test(r.ja0) && /(?:におい|匂い|香り)は/.test(r.ja)) why.push('the smell became the subject');
    // FE45 (2026-12-10): 長くて → 長いくて, not a word.
    if (/[一-龯ぁ-ん]い(?:くて|くない|かった)/.test(r.ja) && !/いいくて/.test(r.ja0) && /(?:[長短高低古安暗深広重軽強弱寒暑熱近遠多早速遅若太細厚薄狭青赤白黒固硬辛甘苦痛悪良丸]|[しかなたるさきまぶつむゆ])い(?:くて|くない|かった)/.test(r.ja) && !/(?:[長短高低古安暗深広重軽強弱寒暑熱近遠多早速遅若太細厚薄狭青赤白黒固硬辛甘苦痛悪良丸]|[しかなたるさきまぶつむゆ])い(?:くて|くない|かった)/.test(r.ja0)) why.push('broken adjective form');
    // EC43 (2026-12-09): the rewrite made a double が (パンがカビが).
    { const dbl = /^[^、。]{1,10}が[^、。のでにを]{1,6}が/; if (dbl.test(r.ja) && !dbl.test(r.ja0)) why.push('a double subject'); }
    // 配管工が来ました → 配管工さんが今朝に来られました (AS43, 2026-12-06): the rewrite put the draft's verb into the
    // respectful られ form. The voices add their own register, and 常体 kept 来られた.
    const rare = (r.ja.match(/([一-龯])られ(?=[まただるて])/g) || []).filter(m => r.ja0.indexOf(m[0]) >= 0 && r.ja0.indexOf(m) < 0);
    if (rare.length) why.push('respectful られ added (' + rare.join(',') + ')');
    // 電車が遅れたからです → それが、電車が遅れたためです (AS15): the draft already ends as a reason; a rewrite that drops から is not a fix.
    if (/からです[。！!]?$/.test(r.ja0) && !/から/.test(r.ja)) why.push('reason から dropped');
    const q = /\?\s*$/.test(r.en);
    if (q !== /[？?]/.test(r.ja)) why.push('question ' + (q ? 'lost' : 'added'));
    // 登りましょう → 登りましょうか。 (T09): a question with no ？ is still a question added; the voices turn it into ？.
    else if (!q && /か[。.]?$/.test(r.ja) && !/か[。.]?$/.test(r.ja0)) why.push('question added (か)');
    // 犬が逃げないように、門を閉めてください (AA36): "Close the gate, the dog will run off" has no not, but the right Japanese
    // is a purpose clause 〜ないように, which comes back as "so that … not". That one not is not a meaning change.
    const purposeNot = /ないように/.test(r.ja) && !/ないように/.test(r.ja0) && /\bso(\s+that)?\s+[^,.]*\b(not|never)\b/i.test(r.back) ? 1 : 0;
    if (NEG(r.en) !== NEG(r.back) - purposeNot) why.push('“not” count differs in the back-translation');
    const sub = subject(r.en, r.ja0);
    // メカニック → 整備士 (S43): a katakana subject may become an everyday word when the English noun still comes back.
    const subWord = (words(r.en).find(w => !STOP.has(w) && !/^(my|your|his|her|our|their)$/.test(w)) || '');
    const subOk = sub && /^[ァ-ヶー]+$/.test(sub) && subWord.length >= 4 && hasVerb(sing(subWord), r.back);
    if (sub && r.ja.indexOf(sub) < 0 && !subOk) why.push('subject dropped (' + sub + ')');
    // Advice that comes back as a request (should → 休めてください) is kept when it fixes the meaning (S34); not otherwise (N34).
    why.push(...guards(r.en, r.ja0, r.ja).filter(g => !(wordFix && g === 'order added')));
    // A draft with no known problem is not made more honorific: the voices add their own register, and
    // ご合格おめでとうございます stays polite in the plain voice (N15), ご心配なさらないで keeps the samurai from 案ずるな (N19).
    // 止めましたか → 止めてくださいましたか (P49): くださる (not the plain request ください) counts too.
    // あなたのお父さん → お父様…運転されて (X38, 2026-12-04): 様 counts, and a rare katakana word (タクシー) says nothing
    // about register, so that trigger alone does not let the rewrite add honorifics.
    // プロモーションおめでとう → 昇進おめでとうございます (Q15) is still a fix: with that trigger, ございます alone does not count.
    const HON = (s, k) => (s.match(k ? /[ごお][一-龯]|なさ[らりるれ]|いたし|いただ|申し上|参り|伺|くださ[っるり]|くださいま/g : /[ごお][一-龯]|ございま|なさ[らりるれ]|いたし|いただ|申し上|参り|伺|くださ[っるり]|くださいま/g) || []).length
      + (s.match(/[一-龯]様(?![子々])/g) || []).length;
    const onlyKata = t.length && t.every(x => x === 'unusual katakana word');
    if ((!t.length || onlyKata) && HON(r.ja, onlyKata) > HON(r.ja0, onlyKata)) why.push('more honorific than the draft');
    return { use: !why.length, t, why, s0, s1 };
  }
  const api = { decide, score, triggers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NanoGate = api;
})(typeof self !== 'undefined' ? self : this);
