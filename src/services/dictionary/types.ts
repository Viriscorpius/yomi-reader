import { DictionaryEntry } from "../../types/domain";

export interface DictionaryProvider {
  lookup(expression: string, documentId: string): Promise<DictionaryEntry[]>;
}
