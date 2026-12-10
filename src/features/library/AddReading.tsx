import { ArrowLeft, Plus, Save } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { db, uid } from "../../db/database";
import { sampleChapter, sampleDocument, sampleParagraphs } from "../../db/sampleData";
import { formatReadingText, plainTextImporter, splitReadingText } from "../../services/importers/plainTextImporter";
import { Chapter, Paragraph, ReadingDocument } from "../../types/domain";

interface AssistanceDraft {
  translation: string;
  romaji: string;
}

export function AddReading({
  documentId,
  onAdded,
  onCancel,
}: {
  documentId?: string;
  onAdded: (documentId: string) => void;
  onCancel: () => void;
}) {
  const isEditing = Boolean(documentId);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [source, setSource] = useState("");
  const [chapter, setChapter] = useState("");
  const [text, setText] = useState("");
  const [existingDocument, setExistingDocument] = useState<ReadingDocument | undefined>();
  const [existingChapter, setExistingChapter] = useState<Chapter | undefined>();
  const [existingParagraphs, setExistingParagraphs] = useState<Paragraph[]>([]);
  const [assistanceDrafts, setAssistanceDrafts] = useState<AssistanceDraft[]>([]);

  useEffect(() => {
    if (!documentId) return;

    let alive = true;
    async function load() {
      const [document, chapters, paragraphs] = await Promise.all([
        db.documents.get(documentId!),
        db.chapters.where("documentId").equals(documentId!).sortBy("order"),
        db.paragraphs.where("documentId").equals(documentId!).sortBy("order"),
      ]);

      const fallbackDocument = documentId === sampleDocument.id ? sampleDocument : undefined;
      const fallbackChapter = documentId === sampleDocument.id ? sampleChapter : undefined;
      const fallbackParagraphs =
        documentId === sampleDocument.id
          ? (paragraphs.length ? paragraphs : sampleParagraphs).map((paragraph) => {
              const seeded = sampleParagraphs.find((sample) => sample.id === paragraph.id);
              return {
                ...paragraph,
                referenceTranslation: paragraph.referenceTranslation ?? seeded?.referenceTranslation,
                referenceRomaji: paragraph.referenceRomaji ?? seeded?.referenceRomaji,
              };
            })
          : paragraphs;
      const activeDocument = document ?? fallbackDocument;
      const activeChapter = chapters[0] ?? fallbackChapter;

      if (!alive || !activeDocument) return;
      setExistingDocument(activeDocument);
      setExistingChapter(activeChapter);
      setExistingParagraphs(fallbackParagraphs);
      setTitle(activeDocument.title);
      setAuthor(activeDocument.author ?? "");
      setSource(activeDocument.source ?? "");
      setChapter(activeChapter?.title ?? "");
      setText(fallbackParagraphs.map((paragraph) => paragraph.text).join("\n\n"));
      setAssistanceDrafts(
        fallbackParagraphs.map((paragraph) => ({
          translation: paragraph.referenceTranslation ?? "",
          romaji: paragraph.referenceRomaji ?? "",
        })),
      );
    }

    load();
    return () => {
      alive = false;
    };
  }, [documentId]);

  const paragraphsFromText = () =>
    splitReadingText(text);

  const updateText = (value: string) => {
    setText(value);
    const paragraphCount = splitReadingText(value).length;
    setAssistanceDrafts((drafts) =>
      Array.from({ length: paragraphCount }, (_, index) => drafts[index] ?? { translation: "", romaji: "" }),
    );
  };

  const cleanTextFormatting = () => {
    updateText(formatReadingText(text));
  };

  const updateAssistanceDraft = (index: number, patch: Partial<AssistanceDraft>) => {
    setAssistanceDrafts((drafts) =>
      drafts.map((draft, draftIndex) => (draftIndex === index ? { ...draft, ...patch } : draft)),
    );
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    if (isEditing && documentId) {
      const now = new Date().toISOString();
      const chapterId = existingChapter?.id ?? uid("chapter");
      const nextParagraphTexts = paragraphsFromText();
      const nextParagraphs = nextParagraphTexts.map<Paragraph>((paragraphText, index) => {
        const existing = existingParagraphs[index];
        const assistance = assistanceDrafts[index];
        return {
          id: existing?.id ?? uid("paragraph"),
          documentId,
          chapterId,
          order: index + 1,
          text: paragraphText,
          referenceTranslation: assistance?.translation.trim() || undefined,
          referenceRomaji: assistance?.romaji.trim() || undefined,
        };
      });
      const deletedParagraphIds = existingParagraphs.slice(nextParagraphs.length).map((paragraph) => paragraph.id);

      await db.transaction("rw", db.documents, db.chapters, db.paragraphs, db.decks, async () => {
        await db.documents.put({
          id: documentId,
          title: title || "Untitled Reading",
          author,
          source,
          type: existingDocument?.type ?? "pasted",
          createdAt: existingDocument?.createdAt ?? now,
          updatedAt: now,
        });
        await db.chapters.put({
          id: chapterId,
          documentId,
          title: chapter || "Reading",
          order: existingChapter?.order ?? 1,
        });
        await db.paragraphs.bulkPut(nextParagraphs);
        if (deletedParagraphIds.length) {
          await db.paragraphs.bulkDelete(deletedParagraphIds);
        }
        const deck = await db.decks.where("documentId").equals(documentId).first();
        await db.decks.put({
          id: deck?.id ?? `deck-${documentId}`,
          title: title || "Untitled Reading",
          documentId,
          createdAt: deck?.createdAt ?? now,
        });
      });
      onAdded(documentId);
      return;
    }

    const result = plainTextImporter.import({ title, author, source, chapter, text });
    await db.transaction("rw", db.documents, db.chapters, db.paragraphs, db.decks, async () => {
      await db.documents.put(result.document);
      await db.chapters.put(result.chapter);
      await db.paragraphs.bulkPut(result.paragraphs);
      await db.decks.put({
        id: `deck-${result.document.id}`,
        title: result.document.title,
        documentId: result.document.id,
        createdAt: new Date().toISOString(),
      });
    });
    onAdded(result.document.id);
  };

  return (
    <section className="form-page">
      <button className="ghost-button" onClick={onCancel}>
        <ArrowLeft size={18} />
        Library
      </button>
      <form className="reading-form" onSubmit={submit}>
        <p className="eyebrow">{isEditing ? "Edit Reading" : "Add Reading"}</p>
        <h1>{isEditing ? "Revise this reading" : "Paste Japanese text"}</h1>
        <div className="form-grid">
          <label>
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} required />
          </label>
          <label>
            Author
            <input value={author} onChange={(event) => setAuthor(event.target.value)} />
          </label>
          <label>
            Source
            <input value={source} onChange={(event) => setSource(event.target.value)} />
          </label>
          <label>
            Chapter
            <input value={chapter} onChange={(event) => setChapter(event.target.value)} />
          </label>
        </div>
        <label>
          <span className="field-label-row">
            Japanese text
            <button className="inline-tool-button" type="button" onClick={cleanTextFormatting}>
              Clean format
            </button>
          </span>
          <textarea value={text} onChange={(event) => updateText(event.target.value)} required />
          <span className="field-hint">Blank lines make paragraph breaks. Clean format removes pasted line wraps and groups long Japanese text into readable paragraphs.</span>
        </label>
        {isEditing && (
          <section className="assistance-editor" aria-label="Reference assistance">
            <div>
              <p className="eyebrow">Reference Assistance</p>
              <h2>English and romaji by paragraph</h2>
            </div>
            {paragraphsFromText().map((paragraphText, index) => (
              <div className="assistance-block" key={`${index}-${paragraphText.slice(0, 12)}`}>
                <p className="assistance-source">{paragraphText}</p>
                <label>
                  English translation
                  <textarea
                    className="assistance-textarea"
                    value={assistanceDrafts[index]?.translation ?? ""}
                    onChange={(event) => updateAssistanceDraft(index, { translation: event.target.value })}
                  />
                </label>
                <label>
                  Romaji
                  <textarea
                    className="assistance-textarea"
                    value={assistanceDrafts[index]?.romaji ?? ""}
                    onChange={(event) => updateAssistanceDraft(index, { romaji: event.target.value })}
                  />
                </label>
              </div>
            ))}
          </section>
        )}
        <button className="primary-action" type="submit">
          {isEditing ? <Save size={18} /> : <Plus size={18} />}
          {isEditing ? "Save Changes" : "Add to Library"}
        </button>
      </form>
    </section>
  );
}
