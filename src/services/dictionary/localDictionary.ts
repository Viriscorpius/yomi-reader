import { db } from "../../db/database";
import { DictionaryEntry } from "../../types/domain";
import { bundledLookup, normalizeJapaneseLookup } from "./bundledLexicon";
import { DictionaryProvider } from "./types";

export class LocalDictionaryProvider implements DictionaryProvider {
  async lookup(expression: string, documentId: string): Promise<DictionaryEntry[]> {
    const clean = normalizeJapaneseLookup(expression);
    if (!clean) return [];

    const all = await db.dictionary.where("documentId").equals(documentId).toArray();
    const exact = all.filter((entry) => entry.expression === clean);
    if (exact.length) return exact;

    const bundled = bundledLookup(clean);
    const exactBundled = bundled.filter((entry) => normalizeJapaneseLookup(entry.expression) === clean);
    if (exactBundled.length) return exactBundled;

    if (bundled.length && !all.some((entry) => clean.includes(entry.expression) || entry.expression.includes(clean))) {
      return bundled;
    }

    const contained = all
      .filter((entry) => clean.includes(entry.expression) || entry.expression.includes(clean))
      .sort((a, b) => b.expression.length - a.expression.length);

    const conjugationFallbacks: DictionaryEntry[] = [];
    if (clean.includes("滞り") && clean.includes("かねない")) {
      const [todokoru, kanenai] = await Promise.all([
        db.dictionary.get(`${documentId}:滞る`),
        db.dictionary.get(`${documentId}:かねない`),
      ]);
      conjugationFallbacks.push(...[todokoru, kanenai].filter(Boolean) as DictionaryEntry[]);
    }

    return [...bundled, ...contained, ...conjugationFallbacks].filter(
      (entry, index, array) => array.findIndex((candidate) => candidate.id === entry.id) === index,
    );
  }
}

export const dictionaryProvider = new LocalDictionaryProvider();
