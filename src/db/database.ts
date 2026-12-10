import Dexie, { Table } from "dexie";
import {
  Annotation,
  Chapter,
  Deck,
  DictionaryEntry,
  Paragraph,
  PenStroke,
  ReaderSettings,
  ReadingDocument,
  ReadingPosition,
  Review,
  TokenOverride,
  TranslationCache,
  VocabularyItem,
} from "../types/domain";
import {
  defaultDeck,
  defaultSettings,
  sampleChapter,
  sampleDictionary,
  sampleDocument,
  sampleParagraphs,
  secondSampleChapter,
  secondSampleDocument,
  secondSampleParagraphs,
} from "./sampleData";

export class YomiDatabase extends Dexie {
  documents!: Table<ReadingDocument, string>;
  chapters!: Table<Chapter, string>;
  paragraphs!: Table<Paragraph, string>;
  dictionary!: Table<DictionaryEntry, string>;
  vocabulary!: Table<VocabularyItem, string>;
  decks!: Table<Deck, string>;
  reviews!: Table<Review, string>;
  tokenOverrides!: Table<TokenOverride, string>;
  translations!: Table<TranslationCache, string>;
  annotations!: Table<Annotation, string>;
  penStrokes!: Table<PenStroke, string>;
  readingPositions!: Table<ReadingPosition, string>;
  settings!: Table<ReaderSettings, string>;

  constructor() {
    super("yomi-reader-v1");
    this.version(1).stores({
      documents: "id, title, type, updatedAt",
      chapters: "id, documentId, order",
      paragraphs: "id, documentId, chapterId, order",
      dictionary: "id, expression, reading",
      vocabulary: "id, expression, documentId, paragraphId, deckId, createdAt",
      decks: "id, documentId, title",
      reviews: "id, vocabularyId, createdAt",
      tokenOverrides: "id, expression, mode, updatedAt",
      translations: "id, text, sourceLanguage, targetLanguage",
      annotations: "id, documentId, paragraphId, kind, createdAt",
      penStrokes: "id, documentId, paragraphId, createdAt",
      readingPositions: "documentId, paragraphId, updatedAt",
      settings: "id",
    });
    this.version(2).stores({
      documents: "id, title, type, updatedAt",
      chapters: "id, documentId, order",
      paragraphs: "id, documentId, chapterId, order",
      dictionary: "id, expression, reading",
      vocabulary: "id, expression, documentId, paragraphId, deckId, createdAt",
      decks: "id, documentId, title",
      reviews: "id, vocabularyId, createdAt",
      tokenOverrides: "id, expression, mode, updatedAt",
      translations: "id, text, sourceLanguage, targetLanguage",
      annotations: "id, documentId, paragraphId, kind, createdAt",
      penStrokes: "id, documentId, paragraphId, createdAt",
      readingPositions: "documentId, paragraphId, updatedAt",
      settings: "id",
    });
    this.version(3).stores({
      documents: "id, title, type, updatedAt",
      chapters: "id, documentId, order",
      paragraphs: "id, documentId, chapterId, order",
      dictionary: "id, documentId, expression, reading",
      vocabulary: "id, expression, documentId, paragraphId, deckId, createdAt",
      decks: "id, documentId, title",
      reviews: "id, vocabularyId, createdAt",
      tokenOverrides: "id, documentId, expression, mode, updatedAt",
      translations: "id, text, sourceLanguage, targetLanguage",
      annotations: "id, documentId, paragraphId, kind, createdAt",
      penStrokes: "id, documentId, paragraphId, createdAt",
      readingPositions: "documentId, paragraphId, updatedAt",
      settings: "id",
    });
  }
}

export const db = new YomiDatabase();

const FLASHCARD_RESET_KEY = "yomi-reader-flashcards-cleared-2026-08-27";
const DELETED_DOCUMENTS_KEY = "yomi-reader-deleted-document-ids";

function deletedDocumentIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(DELETED_DOCUMENTS_KEY) ?? "[]") as string[]);
  } catch {
    return new Set<string>();
  }
}

function rememberDeletedDocument(documentId: string) {
  const ids = deletedDocumentIds();
  ids.add(documentId);
  localStorage.setItem(DELETED_DOCUMENTS_KEY, JSON.stringify([...ids]));
}

async function clearExistingFlashcardsOnce() {
  if (localStorage.getItem(FLASHCARD_RESET_KEY) === "true") return;

  await db.transaction("rw", db.vocabulary, db.reviews, async () => {
    await db.vocabulary.clear();
    await db.reviews.clear();
  });

  localStorage.setItem(FLASHCARD_RESET_KEY, "true");
}

export async function initializeDatabase() {
  await clearExistingFlashcardsOnce();

  const [documentCount, settings] = await Promise.all([
    db.documents.count(),
    db.settings.get("reader"),
  ]);

  const deletedDocuments = deletedDocumentIds();

  if (documentCount === 0 && !deletedDocuments.has(sampleDocument.id)) {
    await db.transaction("rw", db.documents, db.chapters, db.paragraphs, db.decks, async () => {
      await db.documents.put(sampleDocument);
      await db.chapters.put(sampleChapter);
      await db.paragraphs.bulkPut(sampleParagraphs);
      await db.decks.put(defaultDeck);
    });
  }

  if (!deletedDocuments.has(secondSampleDocument.id) && !(await db.documents.get(secondSampleDocument.id))) {
    await db.transaction("rw", db.documents, db.chapters, db.paragraphs, async () => {
      await db.documents.put(secondSampleDocument);
      await db.chapters.put(secondSampleChapter);
      await db.paragraphs.bulkPut(secondSampleParagraphs);
    });
  }

  const legacyDictionaryEntries = (await db.dictionary.toArray()).filter((entry) => !entry.documentId);
  if (legacyDictionaryEntries.length) {
    await db.dictionary.bulkPut(
      legacyDictionaryEntries.map((entry) => ({
        ...entry,
        id: `${sampleDocument.id}:${entry.expression}`,
        documentId: sampleDocument.id,
      })),
    );
  }

  const legacyTokenOverrides = (await db.tokenOverrides.toArray()).filter((override) => !override.documentId);
  if (legacyTokenOverrides.length) {
    await db.tokenOverrides.bulkPut(
      legacyTokenOverrides.map((override) => ({
        ...override,
        id: `${sampleDocument.id}:${override.expression}`,
        documentId: sampleDocument.id,
      })),
    );
  }

  const existingDictionaryIds = new Set((await db.dictionary.toArray()).map((entry) => entry.id));
  const missingDictionaryEntries = sampleDictionary.filter((entry) => !deletedDocuments.has(entry.documentId ?? "") && !existingDictionaryIds.has(entry.id));
  if (missingDictionaryEntries.length) {
    await db.dictionary.bulkPut(missingDictionaryEntries);
  }

  if (!settings) {
    await db.settings.put(defaultSettings);
  }
}

export async function deleteReadingDocument(documentId: string) {
  const [chapterIds, paragraphIds, dictionaryIds, vocabularyIds, deckIds, tokenOverrideIds, annotationIds, penStrokeIds] = await Promise.all([
    db.chapters.where("documentId").equals(documentId).primaryKeys(),
    db.paragraphs.where("documentId").equals(documentId).primaryKeys(),
    db.dictionary.where("documentId").equals(documentId).primaryKeys(),
    db.vocabulary.where("documentId").equals(documentId).primaryKeys(),
    db.decks.where("documentId").equals(documentId).primaryKeys(),
    db.tokenOverrides.where("documentId").equals(documentId).primaryKeys(),
    db.annotations.where("documentId").equals(documentId).primaryKeys(),
    db.penStrokes.where("documentId").equals(documentId).primaryKeys(),
  ]);
  const reviewIds = vocabularyIds.length ? await db.reviews.where("vocabularyId").anyOf(vocabularyIds as string[]).primaryKeys() : [];

  await db.transaction(
    "rw",
    [
      db.documents,
      db.chapters,
      db.paragraphs,
      db.dictionary,
      db.vocabulary,
      db.decks,
      db.reviews,
      db.tokenOverrides,
      db.annotations,
      db.penStrokes,
      db.readingPositions,
    ],
    async () => {
      await Promise.all([
        db.documents.delete(documentId),
        db.chapters.bulkDelete(chapterIds as string[]),
        db.paragraphs.bulkDelete(paragraphIds as string[]),
        db.dictionary.bulkDelete(dictionaryIds as string[]),
        db.vocabulary.bulkDelete(vocabularyIds as string[]),
        db.decks.bulkDelete(deckIds as string[]),
        db.reviews.bulkDelete(reviewIds as string[]),
        db.tokenOverrides.bulkDelete(tokenOverrideIds as string[]),
        db.annotations.bulkDelete(annotationIds as string[]),
        db.penStrokes.bulkDelete(penStrokeIds as string[]),
        db.readingPositions.delete(documentId),
      ]);
    },
  );

  rememberDeletedDocument(documentId);
}

export const uid = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
