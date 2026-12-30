// Keep these faces recognizable in older captions without offering them for insertion.
const retiredFaces=[
  "(੭*ˊ꒳\u200bˋ)੭♡",
  "ᵕ᷄≀ ̠ᵕ᷅",
  "•᷄ᯅ•᷅",
  "( ･᷅ὢ･᷄ )",
  "⁝(ᵒ̴̶̷᷄൧̑ ᵒ̴̶̷᷅ )⁝",
  "(・᷄ ᵌ・᷅)",
  "(⑉･̆⌓･̆⑉)",
  "( ⑉¯ ꇴ ¯⑉ )",
  "( \u00a0･᷄֊･᷅ )",
  "₍₍ (̨̡ ‾᷄⌂‾᷅ )̧̢ ₎₎",
  "(,, -᷅ ̫̈-᷄ ,,)",
  "(⌯˃̶᷄ ⁻̫ ˂̶᷄⌯)",
  "( ;ᯅ; )",
  "｡°(°¯᷄◠¯᷅°)° ｡",
  "( ߹꒳\u200b߹ )",
  "(  ˃᷄˶˶̫˶˂᷅  )",
  "( ᵒ̴̶̷᷄꒳ᵒ̴̶̷᷅ )",
  "(๑⃙⃘·́ω·̀๑⃙⃘)"
];

const additionalFaces=[
  "◟꒰◍´Д‵◍꒱◞",
  "( \u00a0ૢ⁼̴̤̆ ꇴ ⁼̴̤̆ ૢ)",
  "( ˊ̱˂˃ˋ̱ )",
  "(;´༎ຶД༎ຶ`)",
  "｡ﾟヽ(ﾟ´Д`)ﾉﾟ｡",
  "╰(〒皿〒)╯",
  "(΄◞ิ౪◟ิ‵)",
  "ヾ(´･_･`)ノ",
  "(ಠ_ಠ)",
  "థ౪థ",
  "ꉂ(°▹｡)",
  "(σ′▽‵)′▽‵)σ",
  "σ`∀´)σ",
  "( ՞ټ՞)",
  "⁼̴̤̆◡̶͂⁼̴̤̆",
  "٩(˃̶͈̀௰˂̶͈́)و",
  "⁽⁽٩(๑˃̶͈̀ ᗨ ˂̶͈́)۶⁾⁾",
  "( •̥́ ˍ •̀ू )",
  "(〃∀〃)",
  "٩(๑`н´๑)۶",
  "ꉂ(ˊᗜˋ*)",
  "（ ´///_ゝ///｀）",
  "(*´艸`*)",
  "(ʘᴗʘ)",
  "(•̤̀ᵕ•̤́๑)",
  "∠( ᐛ 」∠)_",
  "୧(๑•̀ᴗ•́๑)୨",
  "ヽ(✿ﾟ▽ﾟ)ノ",
  "٩(✿∂‿∂✿)۶",
  "(ง •_•)ง",
  "٩( ´ω`* )و",
  "ᕙ(˵ ಠ ਊ ಠ ˵)ᕗ",
  "Σ(*ﾟдﾟﾉ)ﾉ",
  "(´ﾟдﾟ`)",
  "(｢･ω･)｢",
  "(･ิω･ิ)",
  "( ⸝⸝>⤚<)",
  "ಥ_ಥ",
  "(˘̩̩̩ε˘̩ƪ)",
  "(˚ ˃̣̣̥⌓˂̣̣̥ )",
  "థ◡ಥ",
  "╰(；▽；)╯",
  "ᕕ( ᐛ ) ᕗ",
  "ʅ(´◔౪◔)ʃ",
  "( ´༎ຶㅂ༎ຶ`)",
  "(꒦໊ྀㅇ꒦໊ི )",
  "(*꒦ິ⌓꒦ີ)",
  "( ・◇・)",
  "´͈ ᵕ `͈",
  "( ⸝⸝⸝⁼̴́◡︎⁼̴̀⸝⸝⸝)",
  "(●´◡`●)",
  "(つд⊂)",
  "(´_ゝ`)",
  "(´,_ゝ`)"
];

// Curated Unicode symbols: editable plain text, no external library or image dependency.
// Curated text-only entries from https://emojidb.org/aesthetic-emojis (ranked page, accessed 2026-12-30).
export const CG_SYMBOL_GROUPS=[
  {
    "name": "愛心",
    "symbols": [
      "♡",
      "❤︎",
      "𖹭 ֶָ֢",
      "𐙚⋆°｡⋆♡",
      "𖹭",
      "𑣲ᢉ𐭩",
      "𑣲",
      "₊˚⊹ᰔ",
      "ᢉ𐭩",
      "♥︎",
      "ꨄ︎",
      "‹𝟹",
      "₊˚⊹♡",
      "ᯓᡣ𐭩",
      "<𝟑 .ᐟ"
    ]
  },
  {
    "name": "星光",
    "symbols": [
      "⋆˚꩜｡",
      "⊹ ࣪ ˖",
      "✮⋆˙",
      "⋆˙⟡",
      "★",
      "ᯓ★",
      "⋆˚࿔",
      "๋࣭ ⭑⚝",
      "☆",
      "✶⋆.˚",
      ".✦ ݁˖",
      "⋆˚꩜｡ּ",
      "⋆",
      "⋆.˚",
      "₊⊹",
      "⋆✴︎˚｡⋆",
      "✮",
      "⋆⭒˚.⋆",
      "✰",
      "⚝",
      "˙⋆✮",
      "ִ ࣪𖤐"
    ]
  },
  {
    "name": "花草",
    "symbols": [
      ".⋆❀°",
      ".☘︎ ݁˖",
      "𓍯 ִֶָ",
      ".˚❆ .˚",
      "˚˖𓍢ִ໋❀",
      "❀",
      "𓇢𓆸",
      "✿",
      "ꫂ❁"
    ]
  },
  {
    "name": "其他",
    "symbols": [
      "˚. ᵎᵎ",
      "ᝰ.ᐟ",
      "𖦹",
      "ᶻ 𝗓 𐰁 .ᐟ",
      "ˎˊ˗",
      "｡𖦹°‧",
      ".ᐟ",
      "ּ ֶָ֢.",
      "ֶָ֢",
      "ഒ·˚",
      ".⋆♱",
      "☾",
      "☽"
    ]
  },
  {
    "name": "蝴蝶結",
    "symbols": [
      "⋆.𐙚 ̊",
      "˚.⋆꒰১ ໒꒱⋆.˚",
      "ꪮৎ",
      ". ݁⋆ ۶ৎ ݁˖ . ݁",
      "𑣲⋆",
      "𐙚",
      "ꫂ᭪݁",
      "𝜗ৎ",
      "ᨳଓ",
      "⋆𐙚 ̊.",
      "𐙚⋆",
      "⋆˚𝜗𝜚˚⋆",
      "༘˚⋆𐙚｡⋆𖦹.✧˚",
      "⋆𐙚 ̊",
      "୨ৎ",
      "ʚɞ",
      "𑁤",
      "⊹ ࣪ ˖ ໒꒱",
      "݁ ˖Ი𐑼⋆"
    ]
  },
  {
    "name": "顏文字",
    "symbols": [
      "≽^• ˕ • ྀི≼",
      "⸜(｡˃ ᵕ ˂ )⸝♡",
      "𐔌՞. .՞𐦯",
      "˙𐃷˙",
      "(శωశ)",
      "(๑´ڡ`๑)",
      "(❛◡❛✿)",
      "( • ̀ω•́ )",
      "-`д´-",
      "｡ﾟ(ﾟ´ω`ﾟ)ﾟ｡",
      "(｡í _ ì｡)",
      "(｡ŏ_ŏ)",
      "(•ө•)",
      "( ⸝⸝´꒳`⸝⸝)",
      "(づ♡ ᵕ ♡)づ",
      "♡(ӦｖӦ｡)",
      "(҂ `з´ )",
      "ଘ(੭ˊᵕˋ)੭",
      ...additionalFaces
    ]
  }
];
// Retired options are kept for rendering already-saved captions, not offered as choices.
const retiredSymbols=["────୨ৎ────","── .✦","────۶ৎ────","⋮ ⌗ ┆","﹌﹌﹌﹌﹌﹌﹌﹌","⏔⏔⏔ ꒰ ᧔ෆ᧓ ꒱ ⏔⏔⏔","──── ୨୧ ────","╰┈➤","˖ ݁♬⋆.˚𝄞","𓏲ּ𝄢","▶︎ •၊၊||၊|။||||| 0:10","𝄞","⊹₊˚‧︵‿₊୨ᰔ୧₊‿︵‧˚₊⊹",". ݁₊ ⊹ . ݁ ⟡ ݁ . ⊹ ₊ ݁.","✮ ⋆ ˚｡𖦹 ⋆｡°✩","𓇼 ⋆.˚ 𓆉 𓆝 𓆡⋆.˚ 𓇼","°❀⋆.ೃ࿔*:･°❀⋆.ೃ࿔*:･","𓆝 𓆟 𓆞 𓆝 𓆟","°❀⋆.ೃ࿔*:･","𓇼","ꕤ","࣪ ִֶָ☾.","𓍼","⡞⠳⣄⣀⣠⠞⢷ ֹ۪","𖾕𖾝𖽙𖾟","༘⋆","⤷ ゛ ˎˊ˗","ᵗ᷒ᰰ","⋆.˚໑ ݁༝ ۫ ׅ","᭪༊","𓍯𓂃𓏧♡","ᥫ᭡.","ᥫ᭡.ִֶָ𓂃","ᥫ᭡","ᥬᩤ","𐔌՞ ܸ.ˬ.ܸ՞𐦯",">ᴗ<"];
// Former palette entries are kept solely as a recognition dictionary for captions already saved.
// They are not offered unless an existing CG actually uses them.
const legacyByCategory=[["♡","♥︎","❥","ღ","ෆ","ʚ♡ɞ","꒰♡꒱","₊˚⊹♡","♡‧₊˚","❣︎","❤︎","♡⃛","ᥫ᭡","♡̷̷","♡₊˚","༺♡༻","꒰ა ♡ ໒꒱","♥","❣","❤"],["୨୧","꒰ა ໒꒱","ʚɞ","⋆ ˚｡⋆୨୧˚","˚₊‧꒰ა ♡ ໒꒱ ‧₊˚"],["✧","✦","☆","★","⋆","⟡","₊˚⊹","⋆｡˚","✧˖°","✩","✪","✫","✬","✭","✮","✯","✰","✵","✶","✷","✸","✹","✺","✻","✧･ﾟ:*","｡⋆୨୧˚"],["❦","✿","❀","❁","⚘","✼","✽","✾","❃","❋","❊","❈","❇︎","ꕤ","❀˖°","☾","☽","☁︎","☀︎","☼","☄︎","☂︎","❄︎","☽⋆","☾⋆⁺₊","˚☽˚｡⋆","✩°｡⋆⸜","❇","☁","☀","☄","☂","❄"],["──♡──","──────","═══","┈┈┈","· · ─ ·✶· ─ · ·"],["(˶ᵔ ᵕ ᵔ˶)","(๑˃̵ᴗ˂̵)","(｡･ω･｡)","(◕‿◕)","(≧▽≦)","( ´ ▽ ` )","(❁´◡`❁)","(ˊᗜˋ*)","٩(ˊᗜˋ*)و","(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧","(๑•̀ㅂ•́)و","ヽ(✿ﾟ▽ﾟ)ノ","(∩˃o˂∩)♡","(*´▽`*)","(っ˘ω˘ς )","(｡•̀ᴗ-)✧","(o´ω`o)","(๑´ㅂ`๑)","ฅ^•ﻌ•^ฅ","=^･ω･^=","(ฅ'ω'ฅ)","(=^･^=)","(=｀ω´=)","ฅ( ̳• ·̫ • ̳ฅ)","(=ↀωↀ=)","(ᵔᴥᵔ)","ʕ•ᴥ•ʔ","ʕっ•ᴥ•ʔっ","(ᐢ. .ᐢ)","૮₍ ˶ᵔ ᵕ ᵔ˶ ₎ა","U｡･ｪ･｡U","(•ө•)","(・θ・)","(=①ω①=)","(=^ ◡ ^=)","ฅ(•ㅅ•❀)ฅ","(づ♡ ᵕ ♡)づ","(♡˙︶˙♡)","(⁄ ⁄•⁄ω⁄•⁄ ⁄)","(〃ω〃)","(〃▽〃)","(⁄ ⁄>⁄ ▽ ⁄<⁄ ⁄)","(♡°▽°♡)","(｡♥︎‿♥︎｡)","(つ≧▽≦)つ","(っ˘з(˘⌣˘ )","(◍•ᴗ•◍)♡","(˶˃ ᵕ ˂˶)","(ᵕ—ᴗ—)","(｡・//ε//・｡)","(づ￣ ³￣)づ","(,,>﹏<,,)","(｡ŏ_ŏ)","(╥﹏╥)","(ಥ﹏ಥ)","(っ◞‸◟c)","(｡•́︿•̀｡)","(｡•́ - •̀｡)","(つω`｡)","(；ω；)","(T_T)","(๑•́ ₃ •̀๑)","(╯︵╰,)","(ノД`)","(இ﹏இ`｡)","( ; ω ; )","(˘̩̩̩ε˘̩ƪ)","(っ- ‸ - ς)","(つ﹏⊂)","(｀Д´)","(｀へ´)","(╬ Ò﹏Ó)","(ง •̀_•́)ง","(¬_¬)","(¬‿¬)","(눈_눈)","(ー_ー゛)","(￣へ￣)","(￣▽￣;)","(｡•̀⤙•́｡)","(＃`Д´)","(ノಠ益ಠ)ノ","(╯°□°)╯︵ ┻━┻","(＃￣ω￣)","( •̀_•́ )","(⊙_⊙)","(°ロ°)","(・_・;)","(・・?)","(・・)","(ﾟДﾟ;)","Σ(°△°|||)","(๑•ૅㅁ•๑)","(◎_◎;)","(￣□￣)","(－_－) zzZ","(ᴗ˳ᴗ)","(。-ω-)","(∪｡∪)｡｡｡zzz","(×_×)","(=_=)","(๑•﹏•)","(꒪⌓꒪)","(｡♥‿♥｡)"],["♩","♪","♫","♬","♭","♮","♯","𝄞"],["∞","・｡・","⊹ ࣪ ˖","⊹","⟢","◇","◆","♢","◈","◊","❖","✢","✣","✤","✥","✴︎","❂","༶","༄","࿐","༺ ༻","『』","「」","【】","〈〉","⋯♡⋯","꧁༺༻꧂","☜","☞","☚","☛","☯︎","♠︎","♣︎","♦︎","♧","♤","♔","♕","♚","♛","⚜︎","⚔︎","⚙︎","☘︎","♾︎","⚝","☑︎","✓","✔︎","✕","✖︎","✗","➳","➵","➶","➷","➸","➹","➺","➻","➼","➽","➾","↬","↫","☺","☻","🫶","☔","☃","✴","☝","✌","✋","☯","♠","♣","♦","⚜","⚔","☠","☕","⚓","⚙","☘","♾","☑","✔","✖"]];
const legacySymbols=[...legacyByCategory.flat(),...retiredSymbols,...retiredFaces];
const symbols=[...new Set([...CG_SYMBOL_GROUPS.flatMap(group=>group.symbols),...legacySymbols])].sort((a,b)=>b.length-a.length);
const isTextOption=value=>typeof value==="string"&&!!value.trim()&&!/[\p{Emoji_Presentation}\uFE0F☺☻☃☝✌☠]/u.test(value);
const asTextOption=value=>Array.from(value).map((ch,i,chars)=>/\p{Emoji}/u.test(ch)&&/\p{Extended_Pictographic}/u.test(ch)&&chars[i+1]!=="\uFE0E"?ch+"\uFE0E":ch).join("");
// Scan only the live CG captions, without sending their text anywhere or modifying it.
export function collectCGUsedSymbols(entries){
  const captions=(entries||[]).flatMap(entry=>[entry.title,entry.description]).filter(value=>typeof value==="string");
  return [...new Set(symbols.filter(isTextOption).filter(symbol=>captions.some(caption=>caption.includes(symbol))).map(asTextOption))];
}
// Merge only previously used text symbols into their matching aesthetic categories.
export function mergeCGSymbolGroups(entries){
  const groups=CG_SYMBOL_GROUPS.map(group=>({...group,symbols:[...group.symbols]}));
  const existing=new Set(groups.flatMap(group=>group.symbols));
  // Legacy category order: heart, bow, star, nature, divider, kaomoji, music, other.
  const categoryIndexes=[0,4,1,2,-1,5,-1,3];
  const categoryBySymbol=new Map(legacyByCategory.flatMap((items,index)=>items.map(symbol=>[asTextOption(symbol),categoryIndexes[index]])));
  const retired=new Set([...retiredSymbols,...retiredFaces].map(asTextOption));
  const graphemes=typeof Intl.Segmenter==="function"?new Intl.Segmenter("zh",{granularity:"grapheme"}):null;
  for(const symbol of collectCGUsedSymbols(entries)){
    if(existing.has(symbol)||retired.has(symbol))continue;
    const category=categoryBySymbol.get(symbol);
    if(category===undefined||category<0)continue;
    const length=graphemes?[...graphemes.segment(symbol)].length:Array.from(symbol).length;
    if(groups[category].name!=="顏文字"&&length>=12)continue;
    groups[category].symbols.push(symbol);existing.add(symbol);
  }
  return groups;
}
const escapeRegex=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const emojiAtom=String.raw`\p{Extended_Pictographic}[\uFE0E\uFE0F]?\p{Emoji_Modifier}?`;
// A caption may use only part of an aesthetic ornament (for example a left
// half before the title and a right half after it). Match those fragments
// as well, while ordinary letters, punctuation and ellipses remain plain.
const fragmentSegmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter("zh",{granularity:"grapheme"}):null;
function symbolGraphemes(value){return fragmentSegmenter?[...fragmentSegmenter.segment(value)].map(part=>part.segment):Array.from(value);}
function distinctiveGlyph(value){
  if(/^[\x00-\x7F\s…⋯・。．，、！？：；（）「」『』【】〈〉《》—–－]+$/u.test(value))return false;
  if(/^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{M}]+$/u.test(value)&&!/[\u02b0-\u02ff\u1d00-\u1dff]/u.test(value))return false;
  return true;
}
const fragments=new Set(symbols);
for(const symbol of symbols){
  // Faces and ornaments can be split and recombined. Only distinctive fragments are highlighted.
  const units=symbolGraphemes(symbol);
  for(let start=0;start<units.length;start++){
    if(/^\s+$/u.test(units[start]))continue;
    let hasDecoration=false,fragment="";
    for(let end=start;end<units.length;end++){
      fragment+=units[end];hasDecoration||=distinctiveGlyph(units[end]);
      if(hasDecoration&&!/^\s+$/u.test(units[end]))fragments.add(fragment);
    }
  }
}
const highlightTokens=[...fragments].sort((a,b)=>b.length-a.length);
const pattern=new RegExp([...highlightTokens.filter(s=>s.length>1).map(escapeRegex),emojiAtom+String.raw`(?:\u200D`+emojiAtom+")*",...highlightTokens.filter(s=>s.length===1).map(escapeRegex)].join("|"),"gu");

// Recognize edited and recombined faces, even when the exact string is not
// present in the picker. Only known face glyphs are accepted within brackets;
// normal words, numbers and Chinese/English punctuation remain uncolored.
const faceGlyphs=new Set([...CG_SYMBOL_GROUPS.find(group=>group.name==="顏文字").symbols,...legacyByCategory[5],...retiredFaces,...CG_SYMBOL_GROUPS.flatMap(group=>group.symbols)].flatMap(value=>Array.from(value)));
const customFacePattern=/[（(]([^()（）\r\n]{1,64})[)）]/gu;
function customFaceRanges(source){
  const ranges=[];
  for(const match of source.matchAll(customFacePattern)){
    const inner=match[1],units=symbolGraphemes(inner);
    if(!Array.from(inner).every(ch=>faceGlyphs.has(ch)||/^[\p{M}\p{Zs}]$/u.test(ch)))continue;
    if(!units.some(unit=>distinctiveGlyph(unit))&&!/[・･•·_][ωθдД][・･•·_]/u.test(inner))continue;
    if(/[A-Za-z]{2,}|[0-9]{2,}/u.test(inner))continue;
    ranges.push([match.index,match.index+match[0].length]);
  }
  return ranges;
}

export function cgTextParts(text){
  const source=String(text??""),parts=[];let last=0;
  const ranges=[...source.matchAll(pattern)].map(match=>[match.index,match.index+match[0].length]);
  ranges.push(...customFaceRanges(source));
  ranges.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
  const merged=[];
  for(const range of ranges){
    const previous=merged.at(-1);
    if(previous&&range[0]<previous[1])previous[1]=Math.max(previous[1],range[1]);
    else merged.push(range);
  }
  for(const [start,end] of merged){
    if(start>last)parts.push({text:source.slice(last,start),symbol:false});
    parts.push({text:source.slice(start,end),symbol:true});last=end;
  }
  if(last<source.length)parts.push({text:source.slice(last),symbol:false});
  return parts;
}
// Unrelated punctuation remains ordinary caption text; decorations use the existing warm-gold span.
export function renderCGSymbolText(target,text){
  const doc=target.ownerDocument;
  target.replaceChildren(...cgTextParts(text).map(part=>{
    if(!part.symbol)return doc.createTextNode(part.text);
    const span=doc.createElement("span");span.className="cg-text-symbol";span.textContent=part.text;return span;
  }));
}

// Insert at current selection, keeping the original text intact if maxlength would be exceeded.
export function cgSymbolInsertion(value,start,end,symbol,maxLength=-1){
  start=Math.max(0,Math.min(value.length,start??value.length));end=Math.max(start,Math.min(value.length,end??start));
  const next=value.slice(0,start)+symbol+value.slice(end);
  if(maxLength>=0&&next.length>maxLength)return null;
  return {value:next,caret:start+symbol.length,start,end};
}

// Font fallback differs by device. Compare text drawn in the actual editor font
// against the browser's missing-glyph box; never change the stored captions.
export function createFaceFilter(field){
  const doc=field.ownerDocument;
  const font=doc.defaultView?.getComputedStyle?.(field)?.fontFamily;
  if(!font)return ()=>true;
  try{
    const canvas=doc.createElement("canvas");
    canvas.width=48;canvas.height=48;
    const ctx=canvas.getContext?.("2d",{willReadFrequently:true});
    if(!ctx)return ()=>true;
    ctx.font="24px "+font;
    const pixels=char=>{
      ctx.clearRect(0,0,48,48);ctx.fillText(char,8,32);
      return ctx.getImageData(0,0,48,48).data;
    };
    const box=pixels("\u0378");
    if(!box.some(v=>v)||!pixels("\u0379").every((v,i)=>v===box[i]))return ()=>true;
    const supported=new Map();
    return face=>{
      try{
        for(const char of face){
          if(/[\x00-\x7f\s\u200b\ufe0e]/u.test(char))continue;
          if(!supported.has(char)){
            const data=pixels(char);
            supported.set(char,!data.every((v,i)=>v===box[i]));
          }
          if(!supported.get(char))return false;
        }
      }catch{return true;}
      return true;
    };
  }catch{return ()=>true;}
}

// This archive has its own single-surface Markdown editor. Keep the shared palette
// and recognition rules, but insert directly into that editor to retain its caret.
export function mountCGSymbolPickers(form, controls, entries, signal){
 const doc=form.ownerDocument,groups=mergeCGSymbolGroups(entries);
 let active=null;
 function close(restoreFocus=false){
  if(!active)return false;
  const c=active;active=null;c.panel.hidden=true;c.toggle.setAttribute("aria-expanded","false");
  if(restoreFocus)c.toggle.focus({preventScroll:true});return true;
 }
 for(const c of controls){
  const {panel,toggle,editor,source}=c;
  const tablist=doc.createElement("div"),grid=doc.createElement("div"),status=doc.createElement("p");
  tablist.className="cg-symbol-tabs";tablist.setAttribute("role","tablist");tablist.setAttribute("aria-label","顏文字分類");
  grid.className="cg-symbol-grid";grid.setAttribute("role","tabpanel");grid.id=panel.id+"-options";
  status.className="cg-symbol-status";status.setAttribute("role","status");
  let selected=0,faceFilter;
  const tabs=groups.map((group,index)=>{
   const b=doc.createElement("button");b.type="button";b.className="cg-symbol-tab";b.textContent=group.name;
   b.id=panel.id+"-tab-"+index;b.setAttribute("role","tab");b.setAttribute("aria-controls",grid.id);
   b.onclick=()=>{selected=index;renderGroup();};
   b.onkeydown=e=>{let next;if(e.key==="ArrowRight")next=(index+1)%groups.length;else if(e.key==="ArrowLeft")next=(index+groups.length-1)%groups.length;else if(e.key==="Home")next=0;else if(e.key==="End")next=groups.length-1;else return;e.preventDefault();selected=next;renderGroup();tabs[next].focus({preventScroll:true});};
   tablist.append(b);return b;
  });
  function renderGroup(){
   const group=groups[selected];grid.replaceChildren();grid.scrollTop=0;status.textContent="";
   tabs.forEach((tab,i)=>{tab.setAttribute("aria-selected",String(i===selected));tab.tabIndex=i===selected?0:-1;});
   grid.setAttribute("aria-labelledby",tabs[selected].id);
   for(const symbol of group.symbols){
    if(group.name==="顏文字"){faceFilter??=createFaceFilter(editor.view);if(!faceFilter(symbol))continue;}
    const b=doc.createElement("button");b.type="button";b.className="cg-symbol-option";b.textContent=symbol;b.setAttribute("aria-label","插入 "+symbol);
    b.onclick=()=>{if(!source.disabled&&!editor.insertText(symbol))status.textContent="已達文字長度上限";else status.textContent="";};
    grid.append(b);
   }
  }
  for(const target of [toggle,panel])target.addEventListener("mousedown",e=>{if(doc.activeElement===editor.view)e.preventDefault();});
  panel.append(tablist,grid,status);renderGroup();
  toggle.onclick=()=>{
   if(source.disabled)return;
   if(active===c){close();return;}
   close();active=c;panel.hidden=false;toggle.setAttribute("aria-expanded","true");
   panel.scrollIntoView({block:"nearest",inline:"nearest"});
  };
 }
 form.addEventListener("click",e=>{if(active&&!active.wrapper.contains(e.target))close();},{signal});
 form.addEventListener("keydown",e=>{if(e.key==="Escape"&&!e.isComposing&&active){e.preventDefault();e.stopPropagation();close(true);}},{signal});
 return {close};
}
