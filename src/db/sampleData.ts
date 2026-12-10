import { Chapter, Deck, DictionaryEntry, Paragraph, ReaderSettings, ReadingDocument } from "../types/domain";

export const sampleDocument: ReadingDocument = {
  id: "kumamoto-article",
  title: "熊本地震と半導体産業",
  author: "Yomi Reader Demo",
  source: "Reference article",
  type: "article",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const sampleChapter: Chapter = {
  id: "kumamoto-chapter-1",
  documentId: sampleDocument.id,
  title: "Article 1",
  order: 1,
};

export const secondSampleDocument: ReadingDocument = {
  id: "morning-station-story",
  title: "朝の駅",
  author: "Yomi Reader Demo",
  source: "Short sample story",
  type: "pasted",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const secondSampleChapter: Chapter = {
  id: "morning-station-chapter-1",
  documentId: secondSampleDocument.id,
  title: "Story 1",
  order: 1,
};

export const sampleParagraphs: Paragraph[] = [
  {
    id: "kumamoto-p1",
    documentId: sampleDocument.id,
    chapterId: sampleChapter.id,
    order: 1,
    text: "熊本県で28日に起きた最大震度7の地震で、経済活動にも影響が広がっている。九州は半導体産業の集積地であり、工場の稼働停止が長引くと、様々な製品の供給が滞りかねない。",
    referenceTranslation:
      "The magnitude 7 seismic-intensity earthquake that occurred in Kumamoto Prefecture on the 28th is also affecting economic activity. Kyushu is a hub for the semiconductor industry, and if factory shutdowns drag on, the supply of various products could be disrupted.",
    referenceRomaji:
      "Kumamoto-ken de 28-nichi ni okita saidai shindo 7 no jishin de, keizai katsudo ni mo eikyo ga hirogatte iru. Kyushu wa handotai sangyo no shusekichi de ari, kojo no kado teishi ga nagabiku to, samazama na seihin no kyokyu ga todokori kanenai.",
  },
  {
    id: "kumamoto-p2",
    documentId: sampleDocument.id,
    chapterId: sampleChapter.id,
    order: 2,
    text: "九州は「シリコンアイランド」とも呼ばれ、半導体関連産業が集まっている。熊本県はその中心で、2024年に稼働を始めた台湾積体電路製造（TSMC）のほか、ソニーグループやルネサスエレクトロニクス、東京エレクトロン、三菱電機など大手が製造拠点を構える。",
    referenceTranslation:
      "Kyushu is also known as Silicon Island because semiconductor-related industries are concentrated there. Kumamoto Prefecture is at its center, with major companies such as TSMC, which began operations in 2024, Sony Group, Renesas Electronics, Tokyo Electron, and Mitsubishi Electric maintaining manufacturing bases there.",
    referenceRomaji:
      "Kyushu wa 'Shirikon Airando' to mo yobare, handotai kanren sangyo ga atsumatte iru. Kumamoto-ken wa sono chushin de, 2024-nen ni kado o hajimeta Taiwan Sekitai Denro Seizo (TSMC) no hoka, Soni Gurupu ya Runesasu Erekutoronikusu, Tokyo Erekutoron, Mitsubishi Denki nado ote ga seizo kyoten o kamaeru.",
  },
  {
    id: "kumamoto-p3",
    documentId: sampleDocument.id,
    chapterId: sampleChapter.id,
    order: 3,
    text: "各社とも建屋や設備の被害、製造中の製品への影響を調査中で、生産を見合わせている。半導体は極めて微細な加工をするため、たとえ建屋が壊れていなくても、設備の調整などには時間がかかる。29日の時点で再開のめどが立っていないところが多い。",
    referenceTranslation:
      "Each company is investigating damage to buildings and equipment as well as effects on products in production, and has suspended manufacturing. Because semiconductors require extremely fine processing, adjustments to equipment can take time even if buildings are not damaged. As of the 29th, many sites still had no clear timeline for resuming operations.",
    referenceRomaji:
      "Kakusha tomo tateya ya setsubi no higai, seizo-chu no seihin e no eikyo o chosa-chu de, seisan o miawasete iru. Handotai wa kiwamete bisai na kako o suru tame, tatoe tateya ga kowarete inakute mo, setsubi no chosei nado ni wa jikan ga kakaru. 29-nichi no jiten de saikai no medo ga tatte inai tokoro ga oi.",
  },
];

export const secondSampleParagraphs: Paragraph[] = [
  {
    id: "morning-station-p1",
    documentId: secondSampleDocument.id,
    chapterId: secondSampleChapter.id,
    order: 1,
    text: "朝の駅で、小さな猫がベンチの下に座っていた。高校生の美咲は、急ぐ足を止めて、そっと水を置いた。",
    referenceTranslation:
      "At the morning station, a small cat was sitting under a bench. Misaki, a high school student, stopped hurrying and gently set down some water.",
    referenceRomaji:
      "Asa no eki de, chiisana neko ga benchi no shita ni suwatte ita. Kokosei no Misaki wa, isogu ashi o tomete, sotto mizu o oita.",
  },
];

const dict = (expression: string, reading: string, romaji: string, meanings: string[], partOfSpeech = "noun", documentId = sampleDocument.id): DictionaryEntry => ({
  id: `${documentId}:${expression}`,
  documentId,
  expression,
  reading,
  romaji,
  meanings,
  partOfSpeech,
});

export const sampleDictionary: DictionaryEntry[] = [
  dict("震度", "しんど", "shindo", ["seismic intensity"], "noun"),
  dict("影響が広がる", "えいきょうがひろがる", "eikyo ga hirogaru", ["effects spread", "impact widens"], "expression"),
  dict("半導体", "はんどうたい", "handotai", ["semiconductor"], "noun"),
  dict("産業", "さんぎょう", "sangyo", ["industry"], "noun"),
  dict("集積地", "しゅうせきち", "shusekichi", ["cluster", "concentration area", "hub"], "noun"),
  dict("稼働", "かどう", "kado", ["operation", "running"], "noun; suru verb"),
  dict("稼働停止", "かどうていし", "kado teishi", ["shutdown", "halt in operations"], "compound noun"),
  dict("長引く", "ながびく", "nagabiku", ["to drag on", "to be prolonged"], "verb"),
  dict("供給", "きょうきゅう", "kyokyu", ["supply", "provision"], "noun; suru verb"),
  dict("滞る", "とどこおる", "todokoru", ["to be delayed", "to be held up", "to stagnate"], "verb"),
  dict("かねない", "かねない", "kanenai", ["could happen", "may well; often undesirable"], "auxiliary expression"),
  dict("滞りかねない", "とどこおりかねない", "todokori kanenai", ["could be disrupted", "may be held up"], "conjugated expression"),
  dict("関連産業", "かんれんさんぎょう", "kanren sangyo", ["related industries"], "compound noun"),
  dict("製造拠点", "せいぞうきょてん", "seizo kyoten", ["manufacturing base"], "compound noun"),
  dict("拠点を構える", "きょてんをかまえる", "kyoten o kamaeru", ["to establish a base", "to maintain a base"], "expression"),
  dict("各社", "かくしゃ", "kakusha", ["each company"], "noun"),
  dict("建屋", "たてや", "tateya", ["building", "plant building"], "noun"),
  dict("設備", "せつび", "setsubi", ["equipment", "facilities"], "noun"),
  dict("被害", "ひがい", "higai", ["damage", "harm"], "noun"),
  dict("製造中", "せいぞうちゅう", "seizo chu", ["in production"], "noun phrase"),
  dict("調査中", "ちょうさちゅう", "chosa chu", ["under investigation"], "noun phrase"),
  dict("生産", "せいさん", "seisan", ["production", "manufacture"], "noun; suru verb"),
  dict("見合わせる", "みあわせる", "miawaseru", ["to postpone", "to suspend"], "verb"),
  dict("極めて", "きわめて", "kiwamete", ["extremely", "exceedingly"], "adverb"),
  dict("微細", "びさい", "bisai", ["minute", "fine", "microscopic"], "adjectival noun"),
  dict("加工", "かこう", "kako", ["processing", "machining"], "noun; suru verb"),
  dict("微細な加工", "びさいなかこう", "bisai na kako", ["extremely fine processing", "microscopic fabrication"], "phrase"),
  dict("調整", "ちょうせい", "chosei", ["adjustment", "tuning"], "noun; suru verb"),
  dict("再開", "さいかい", "saikai", ["resumption", "restart"], "noun; suru verb"),
  dict("めど", "めど", "medo", ["prospect", "outlook", "clear timeline"], "noun"),
  dict("めどが立つ", "めどがたつ", "medo ga tatsu", ["to have a clear prospect", "to see a path forward"], "expression"),
  dict("熊本県", "くまもとけん", "Kumamoto-ken", ["Kumamoto Prefecture"], "proper noun"),
  dict("起きた", "おきた", "okita", ["occurred", "happened"], "past verb"),
  dict("起きる", "おきる", "okiru", ["to occur", "to happen"], "verb"),
  dict("最大", "さいだい", "saidai", ["largest", "maximum"], "noun; adjectival noun"),
  dict("地震", "じしん", "jishin", ["earthquake"], "noun"),
  dict("九州", "きゅうしゅう", "Kyushu", ["Kyushu"], "proper noun"),
  dict("経済活動", "けいざいかつどう", "keizai katsudo", ["economic activity"], "noun"),
  dict("製品", "せいひん", "seihin", ["product", "manufactured goods"], "noun"),
  dict("朝", "あさ", "asa", ["morning"], "noun", secondSampleDocument.id),
  dict("駅", "えき", "eki", ["station"], "noun", secondSampleDocument.id),
  dict("小さな", "ちいさな", "chiisana", ["small", "little"], "pre-noun adjectival", secondSampleDocument.id),
  dict("猫", "ねこ", "neko", ["cat"], "noun", secondSampleDocument.id),
  dict("ベンチ", "べんち", "benchi", ["bench"], "noun", secondSampleDocument.id),
  dict("下", "した", "shita", ["under", "below"], "noun", secondSampleDocument.id),
  dict("座っていた", "すわっていた", "suwatte ita", ["was sitting"], "verb phrase", secondSampleDocument.id),
  dict("高校生", "こうこうせい", "kokosei", ["high school student"], "noun", secondSampleDocument.id),
  dict("美咲", "みさき", "Misaki", ["Misaki"], "proper noun", secondSampleDocument.id),
  dict("急ぐ", "いそぐ", "isogu", ["to hurry"], "verb", secondSampleDocument.id),
  dict("足を止める", "あしをとめる", "ashi o tomeru", ["to stop walking", "to stop in one's tracks"], "expression", secondSampleDocument.id),
  dict("そっと", "そっと", "sotto", ["gently", "softly"], "adverb", secondSampleDocument.id),
  dict("水", "みず", "mizu", ["water"], "noun", secondSampleDocument.id),
  dict("置いた", "おいた", "oita", ["placed", "set down"], "past verb", secondSampleDocument.id),
];

export const defaultDeck: Deck = {
  id: "deck-kumamoto",
  title: "Kumamoto Semiconductor Article",
  documentId: sampleDocument.id,
  createdAt: new Date().toISOString(),
};

export const defaultSettings: ReaderSettings = {
  id: "reader",
  fontSize: 23,
  lineHeight: 1.95,
  readingWidth: 720,
  paragraphSpacing: 1.5,
  theme: "old",
  paperTexture: 0.45,
  showRomaji: true,
  fontFamily: "'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif JP', serif",
};
