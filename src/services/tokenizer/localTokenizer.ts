import { toRomaji } from "wanakana";
import { db } from "../../db/database";
import { DictionaryEntry, Token, TokenOverride } from "../../types/domain";
import { bundledLexicon, jmdictLexicon } from "../dictionary/bundledLexicon";
import { TokenizerProvider } from "./types";

const punctuation = /[、。！？!?「」（）()[\]{}『』【】\s]/;
const kanaOnly = /^[ぁ-んァ-ンー]+$/;
const kanjiOrKana = /[一-龯ぁ-んァ-ン]/;

interface LexicalRule {
  expression: string;
  reading?: string;
  romaji?: string;
  partOfSpeech?: string;
  source: "override" | "dictionary";
  override?: TokenOverride;
  entry?: DictionaryEntry;
}

interface SegmentPart {
  surface: string;
  start: number;
  end: number;
  isWordLike: boolean;
}

export class HybridJapaneseTokenizer implements TokenizerProvider {
  async tokenize(text: string, documentId: string): Promise<Token[]> {
    const [storyEntries, overrides] = await Promise.all([
      db.dictionary.where("documentId").equals(documentId).toArray(),
      db.tokenOverrides.where("documentId").equals(documentId).toArray(),
    ]);
    const rules = buildLexicalRules(storyEntries, overrides);
    const rulesByFirstCharacter = bucketRulesByFirstCharacter(rules);
    const tokens: Token[] = [];
    let index = 0;

    while (index < text.length) {
      const char = text[index];
      if (punctuation.test(char)) {
        tokens.push({ surface: char, start: index, end: index + 1 });
        index += 1;
        continue;
      }

      const override = findRuleAt(text, index, rulesByFirstCharacter, "override")?.override;
      if (override) {
        tokens.push(...tokensFromOverride(override, index));
        index += override.expression.length;
        continue;
      }

      const entry = findRuleAt(text, index, rulesByFirstCharacter, "dictionary")?.entry;
      if (entry) {
        const compoundTokens = splitKanjiCompound(entry, index, rulesByFirstCharacter);
        if (compoundTokens) {
          tokens.push(...compoundTokens);
          index += entry.expression.length;
          continue;
        }
        tokens.push(tokenFromEntry(entry, index));
        index += entry.expression.length;
        continue;
      }

      const nextRuleStart = nextLexicalRuleStart(text, index + 1, rulesByFirstCharacter);
      const nextPunctuation = nextPunctuationIndex(text, index + 1);
      const end = Math.min(nextRuleStart, nextPunctuation);
      tokens.push(...segmentUnknownText(text.slice(index, end), index));
      index = end;
    }

    return tokens.filter((token) => token.surface.length > 0);
  }
}

function buildLexicalRules(storyEntries: DictionaryEntry[], overrides: TokenOverride[]) {
  const overrideRules: LexicalRule[] = overrides
    .filter((override) => override.expression.trim())
    .map((override) => ({
      expression: override.expression,
      reading: override.reading,
      romaji: override.romaji,
      source: "override" as const,
      override,
    }));

  const dictionaryRules: LexicalRule[] = [...storyEntries, ...bundledLexicon, ...jmdictLexicon]
    .filter((entry) => entry.expression.trim())
    .map((entry) => ({
      expression: entry.expression,
      reading: entry.reading,
      romaji: entry.romaji,
      partOfSpeech: entry.partOfSpeech,
      source: "dictionary" as const,
      entry,
    }));

  return [...overrideRules, ...dictionaryRules].sort((a, b) => b.expression.length - a.expression.length);
}

function bucketRulesByFirstCharacter(rules: LexicalRule[]) {
  return rules.reduce<Record<string, LexicalRule[]>>((buckets, rule) => {
    const first = rule.expression[0];
    if (!first) return buckets;
    buckets[first] = [...(buckets[first] ?? []), rule];
    return buckets;
  }, {});
}

function findRuleAt(text: string, index: number, buckets: Record<string, LexicalRule[]>, source: LexicalRule["source"]) {
  return (buckets[text[index]] ?? []).find((rule) => rule.source === source && text.startsWith(rule.expression, index));
}

function tokensFromOverride(override: TokenOverride, start: number) {
  if (override.mode === "split" && override.parts?.length) {
    let cursor = start;
    return override.parts
      .map((part) => part.trim())
      .filter(Boolean)
      .map((surface) => {
        const token = enrichKanaToken({ surface, start: cursor, end: cursor + surface.length });
        cursor += surface.length;
        return token;
      });
  }

  return [
    enrichKanaToken({
      surface: override.expression,
      reading: override.reading,
      romaji: override.romaji,
      start,
      end: start + override.expression.length,
    }),
  ];
}

function tokenFromEntry(entry: DictionaryEntry, start: number): Token {
  return {
    surface: entry.expression,
    baseForm: baseFormFor(entry),
    reading: entry.reading,
    romaji: entry.romaji,
    partOfSpeech: entry.partOfSpeech,
    start,
    end: start + entry.expression.length,
  };
}

function splitKanjiCompound(entry: DictionaryEntry, start: number, buckets: Record<string, LexicalRule[]>): Token[] | null {
  if (!/^[一-龯]{4,}$/.test(entry.expression)) return null;

  const pieces = findCompoundPieces(entry.expression, 0, buckets, entry.expression);
  if (!pieces || pieces.length < 2) return null;

  let cursor = start;
  return pieces.map((piece) => {
    const token = tokenFromEntry(piece, cursor);
    cursor += piece.expression.length;
    return token;
  });
}

function findCompoundPieces(
  text: string,
  index: number,
  buckets: Record<string, LexicalRule[]>,
  original: string,
): DictionaryEntry[] | null {
  if (index === text.length) return [];

  const candidates = (buckets[text[index]] ?? [])
    .filter((rule) => {
      if (rule.source !== "dictionary" || !rule.entry) return false;
      if (rule.expression === original) return false;
      if (rule.expression.length < 2) return false;
      if (!/^[一-龯]+$/.test(rule.expression)) return false;
      return text.startsWith(rule.expression, index);
    })
    .sort((a, b) => b.expression.length - a.expression.length);

  for (const candidate of candidates) {
    const rest = findCompoundPieces(text, index + candidate.expression.length, buckets, original);
    if (rest) return [candidate.entry!, ...rest];
  }

  return null;
}

function nextLexicalRuleStart(text: string, start: number, buckets: Record<string, LexicalRule[]>) {
  for (let index = start; index < text.length; index += 1) {
    if ((buckets[text[index]] ?? []).some((rule) => text.startsWith(rule.expression, index))) return index;
  }
  return text.length;
}

function nextPunctuationIndex(text: string, start: number) {
  for (let index = start; index < text.length; index += 1) {
    if (punctuation.test(text[index])) return index;
  }
  return text.length;
}

function segmentUnknownText(text: string, offset: number) {
  const segmented = segmentWithBrowser(text, offset);
  return composeJapaneseSegments(segmented).map(enrichKanaToken);
}

function segmentWithBrowser(text: string, offset: number): SegmentPart[] {
  const Segmenter = (Intl as typeof Intl & {
    Segmenter?: new (locale: string, options: { granularity: "word" }) => {
      segment: (value: string) => Iterable<{ segment: string; index: number; isWordLike?: boolean }>;
    };
  }).Segmenter;

  if (Segmenter) {
    const segmenter = new Segmenter("ja", { granularity: "word" });
    return [...segmenter.segment(text)].map((part) => ({
      surface: part.segment,
      start: offset + part.index,
      end: offset + part.index + part.segment.length,
      isWordLike: Boolean(part.isWordLike),
    }));
  }

  return fallbackSegments(text, offset);
}

function fallbackSegments(text: string, offset: number) {
  const parts: SegmentPart[] = [];
  let index = 0;

  while (index < text.length) {
    let end = index + 1;
    const japanese = kanjiOrKana.test(text[index]);
    while (end < text.length && kanjiOrKana.test(text[end]) === japanese) end += 1;
    parts.push({
      surface: text.slice(index, end),
      start: offset + index,
      end: offset + end,
      isWordLike: japanese,
    });
    index = end;
  }

  return parts;
}

function composeJapaneseSegments(parts: SegmentPart[]) {
  const tokens: SegmentPart[] = [];
  let index = 0;

  while (index < parts.length) {
    const six = joinParts(parts, index, 6);
    if (six === "身を置いてきた") {
      tokens.push(mergeParts(parts, index, 6, "身を置く + てくる"));
      index += 6;
      continue;
    }

    const four = joinParts(parts, index, 4);
    if (four === "置いてきた") {
      tokens.push(mergeParts(parts, index, 4, "置く + てくる"));
      index += 4;
      continue;
    }

    const three = joinParts(parts, index, 3);
    if (/^[一-龯]+[ぁ-ん]+た$/.test(three) || /^[一-龯]+[ぁ-ん]+て$/.test(three)) {
      tokens.push(mergeParts(parts, index, 3));
      index += 3;
      continue;
    }

    const two = joinParts(parts, index, 2);
    if (shouldMergePair(parts[index], parts[index + 1], two)) {
      tokens.push(mergeParts(parts, index, 2));
      index += 2;
      continue;
    }

    tokens.push(parts[index]);
    index += 1;
  }

  return tokens;
}

function shouldMergePair(left: SegmentPart, right: SegmentPart | undefined, text: string) {
  if (!right) return false;
  if (bundledLexicon.some((entry) => entry.expression === text)) return true;
  if (/^[一-龯]+[ぁ-ん]+$/.test(text) && /^(た|て|ない|ます|れる|られる|いる|いた|きた|った|した)$/.test(right.surface)) return true;
  if (/^[ぁ-ん]+$/.test(left.surface) && /^(た|て|ない|ます|いる|いた|きた)$/.test(right.surface)) return true;
  return false;
}

function joinParts(parts: SegmentPart[], start: number, count: number) {
  return parts.slice(start, start + count).map((part) => part.surface).join("");
}

function mergeParts(parts: SegmentPart[], start: number, count: number, baseForm?: string): SegmentPart & { baseForm?: string } {
  const selected = parts.slice(start, start + count);
  return {
    surface: selected.map((part) => part.surface).join(""),
    start: selected[0].start,
    end: selected[selected.length - 1].end,
    isWordLike: selected.some((part) => part.isWordLike),
    baseForm,
  };
}

function enrichKanaToken(part: Pick<Token, "surface" | "start" | "end"> & Partial<Token>): Token {
  if (part.reading || part.romaji || !kanaOnly.test(part.surface)) return part;
  const reading = part.surface;
  return {
    ...part,
    reading,
    romaji: toRomaji(reading),
  };
}

function baseFormFor(entry: DictionaryEntry) {
  if (entry.expression === "身を置いてきた") return "身を置く + てくる";
  if (entry.expression === "置いてきた") return "置く + てくる";
  return entry.expression;
}

export const tokenizerProvider = new HybridJapaneseTokenizer();
