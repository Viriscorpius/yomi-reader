import { toRomaji } from "wanakana";
import { DictionaryEntry } from "../../types/domain";
import jmdictData from "./jmdictCompact.json";

const entry = (expression: string, reading: string, meanings: string[], partOfSpeech = "word"): DictionaryEntry => ({
  id: `bundled:${expression}`,
  expression,
  reading,
  romaji: toRomaji(reading),
  meanings,
  partOfSpeech,
});

export const bundledLexicon: DictionaryEntry[] = [
  entry("根源的", "こんげんてき", ["fundamental", "basic", "essential"], "adjectival noun"),
  entry("根源", "こんげん", ["root", "source", "origin"], "noun"),
  entry("的", "てき", ["-like", "-al", "-ic"], "suffix"),
  entry("身", "み", ["body", "oneself", "one's position"], "noun"),
  entry("身を置く", "みをおく", ["to place oneself", "to be in a position"], "expression"),
  entry("身を置いてきた", "みをおいてきた", ["has placed oneself", "has spent time in that position"], "verb phrase"),
  entry("置く", "おく", ["to put", "to place", "to leave"], "verb"),
  entry("置いてきた", "おいてきた", ["came having placed", "has placed over time"], "verb phrase"),
  entry("てくる", "てくる", ["to come to do", "to have been doing up to now"], "auxiliary verb"),
  entry("何か", "なにか", ["something"], "pronoun"),
  entry("という", "という", ["called", "that", "the fact that"], "expression"),
  entry("それ", "それ", ["that", "it"], "pronoun"),
  entry("こと", "こと", ["thing", "matter", "fact"], "noun"),
  entry("起きた", "おきた", ["occurred", "happened"], "past verb"),
  entry("起きる", "おきる", ["to occur", "to happen", "to wake up"], "verb"),
  entry("広がっている", "ひろがっている", ["is spreading", "is widening"], "verb phrase"),
  entry("広がる", "ひろがる", ["to spread", "to widen"], "verb"),
  entry("集まっている", "あつまっている", ["are gathered", "are concentrated"], "verb phrase"),
  entry("集まる", "あつまる", ["to gather", "to collect"], "verb"),
  entry("呼ばれ", "よばれ", ["is called", "being called"], "verb"),
  entry("呼ぶ", "よぶ", ["to call", "to name"], "verb"),
  entry("始めた", "はじめた", ["started", "began"], "past verb"),
  entry("始める", "はじめる", ["to start", "to begin"], "verb"),
  entry("構える", "かまえる", ["to set up", "to establish", "to maintain"], "verb"),
  entry("見合わせている", "みあわせている", ["is postponing", "is suspending"], "verb phrase"),
  entry("見合わせる", "みあわせる", ["to postpone", "to suspend"], "verb"),
  entry("壊れていなくても", "こわれていなくても", ["even if it is not broken"], "verb phrase"),
  entry("壊れる", "こわれる", ["to break", "to be damaged"], "verb"),
  entry("立っていない", "たっていない", ["has not been set", "is not standing"], "verb phrase"),
  entry("立つ", "たつ", ["to stand", "to be established"], "verb"),
  entry("座っていた", "すわっていた", ["was sitting"], "verb phrase"),
  entry("座る", "すわる", ["to sit"], "verb"),
  entry("止めて", "とめて", ["stopped", "having stopped"], "verb"),
  entry("止める", "とめる", ["to stop"], "verb"),
  entry("置いた", "おいた", ["placed", "set down"], "past verb"),
  entry("工場", "こうじょう", ["factory", "plant"], "noun"),
  entry("製品", "せいひん", ["product", "manufactured goods"], "noun"),
  entry("大手", "おおて", ["major company", "large firm"], "noun"),
  entry("調査", "ちょうさ", ["investigation", "survey"], "noun; suru verb"),
  entry("時間", "じかん", ["time"], "noun"),
  entry("多い", "おおい", ["many", "numerous"], "i-adjective"),
];

interface CompactJmdictEntry {
  w: string;
  a?: string;
  r: string;
  m: string[];
  p?: string;
}

const jmdictEntries = jmdictData as CompactJmdictEntry[];
const jmdictIndex = new Map<string, DictionaryEntry[]>();
export const jmdictLexicon: DictionaryEntry[] = [];

for (const item of jmdictEntries) {
  for (const expression of [item.w, item.a].filter(Boolean) as string[]) {
    const entry: DictionaryEntry = {
      id: `jmdict:${expression}:${item.r}`,
      expression,
      reading: item.r,
      romaji: toRomaji(item.r),
      meanings: item.m,
      partOfSpeech: item.p,
    };
    jmdictLexicon.push(entry);
    jmdictIndex.set(expression, [...(jmdictIndex.get(expression) ?? []), entry]);
  }
}

export function bundledLookup(expression: string) {
  const clean = normalizeJapaneseLookup(expression);
  if (!clean) return [];

  const exact = [...bundledLexicon.filter((candidate) => candidate.expression === clean), ...(jmdictIndex.get(clean) ?? [])];
  if (exact.length) return exact;

  const deinflected = deinflect(clean).flatMap((candidate) => jmdictIndex.get(candidate) ?? []);
  if (deinflected.length) return deinflected;

  const curatedContained = bundledLexicon
    .filter((candidate) => clean.includes(candidate.expression) || candidate.expression.includes(clean))
    .sort((a, b) => b.expression.length - a.expression.length);
  if (curatedContained.length) return curatedContained;

  return jmdictEntries
    .filter((candidate) => clean.includes(candidate.w) || Boolean(candidate.a && clean.includes(candidate.a)))
    .slice(0, 8)
    .map((candidate) => ({
      id: `jmdict:${candidate.w}:${candidate.r}`,
      expression: candidate.w,
      reading: candidate.r,
      romaji: toRomaji(candidate.r),
      meanings: candidate.m,
      partOfSpeech: candidate.p,
    }));
}

function deinflect(expression: string) {
  const candidates = new Set<string>();
  const add = (suffix: string, replacements: string[]) => {
    if (!expression.endsWith(suffix)) return;
    const stem = expression.slice(0, -suffix.length);
    for (const replacement of replacements) candidates.add(`${stem}${replacement}`);
  };

  add("しました", ["する"]);
  add("している", ["する"]);
  add("していた", ["する"]);
  add("して", ["する"]);
  add("した", ["する"]);
  add("します", ["する"]);
  add("ません", ["る", "う", "く", "ぐ", "す", "つ", "ぬ", "ぶ", "む"]);
  add("ました", ["る", "う", "く", "ぐ", "す", "つ", "ぬ", "ぶ", "む"]);
  add("ない", ["る", "う", "く", "ぐ", "す", "つ", "ぬ", "ぶ", "む"]);
  add("なかった", ["る", "う", "く", "ぐ", "す", "つ", "ぬ", "ぶ", "む"]);
  add("っている", ["う", "つ", "る"]);
  add("っていた", ["う", "つ", "る"]);
  add("った", ["う", "つ", "る"]);
  add("って", ["う", "つ", "る"]);
  add("んだ", ["む", "ぶ", "ぬ"]);
  add("んで", ["む", "ぶ", "ぬ"]);
  add("いた", ["く", "いる"]);
  add("いて", ["く", "いる"]);
  add("いだ", ["ぐ"]);
  add("いで", ["ぐ"]);
  add("した", ["す"]);
  add("して", ["す"]);
  add("れた", ["る"]);
  add("れて", ["る"]);
  add("られた", ["る"]);
  add("られて", ["る"]);
  add("た", ["る"]);
  add("て", ["る"]);

  return [...candidates].filter((candidate) => candidate !== expression);
}

export function normalizeJapaneseLookup(value: string) {
  return value.trim().replace(/[、。！？「」（）\s]/g, "");
}
