import { BookOpen, Highlighter, MessageSquareText, PenLine, Trash2, Underline } from "lucide-react";
import { ContextJump } from "../../app/App";
import { db } from "../../db/database";
import { useAsyncValue } from "../../hooks/useLiveQuery";
import { Annotation, PenStroke } from "../../types/domain";

export function AnnotationsView({
  documentId,
  refreshKey,
  onViewContext,
  onChange,
}: {
  documentId: string;
  refreshKey: number;
  onViewContext: (id: string, jump?: ContextJump) => void;
  onChange: () => void;
}) {
  const annotations = useAsyncValue<Annotation[]>(
    () => db.annotations.where("documentId").equals(documentId).toArray().then((items) => items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    [],
    [documentId, refreshKey],
  );
  const penStrokes = useAsyncValue<PenStroke[]>(
    () => db.penStrokes.where("documentId").equals(documentId).toArray().then((items) => items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    [],
    [documentId, refreshKey],
  );
  const counts = {
    highlights: annotations.filter((item) => item.kind === "highlight").length,
    notes: annotations.filter((item) => item.kind === "note").length,
    underlines: annotations.filter((item) => item.kind === "underline").length,
    pen: penStrokes.length,
  };

  const deleteAnnotation = async (annotation: Annotation) => {
    const confirmed = window.confirm(`Delete this ${annotation.kind}: "${annotation.text}"?`);
    if (!confirmed) return;
    await db.annotations.delete(annotation.id);
    onChange();
  };

  const deletePenStroke = async (stroke: PenStroke) => {
    const confirmed = window.confirm(`Delete this ${stroke.tool === "highlighter" ? "freehand highlighter" : "freehand pen"} mark?`);
    if (!confirmed) return;
    await db.penStrokes.delete(stroke.id);
    onChange();
  };

  return (
    <section className="collection-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Annotations</p>
          <h1>Annotations</h1>
        </div>
        <div className="annotation-stats">
          <span><Highlighter size={15} /> {counts.highlights}</span>
          <span><MessageSquareText size={15} /> {counts.notes}</span>
          <span><Underline size={15} /> {counts.underlines}</span>
          <span><PenLine size={15} /> {counts.pen}</span>
        </div>
      </header>
      <div className="collection-list">
        {annotations.map((item) => (
          <article className="annotation-row" key={item.id}>
            <div>
              <p className="eyebrow">{item.kind}</p>
              <h2>{item.text}</h2>
              {item.note && <p>{item.note}</p>}
            </div>
            <div className="row-actions">
              <button
                className="ghost-button"
                onClick={() =>
                  onViewContext(item.documentId, {
                    documentId: item.documentId,
                    paragraphId: item.paragraphId,
                    characterStart: item.characterStart,
                    characterEnd: item.characterEnd,
                  })
                }
              >
                <BookOpen size={17} />
                Source
              </button>
              <button className="danger-button" onClick={() => deleteAnnotation(item)}>
                <Trash2 size={17} />
                Delete
              </button>
            </div>
          </article>
        ))}
        {penStrokes.map((stroke) => (
          <article className="annotation-row" key={stroke.id}>
            <div>
              <p className="eyebrow">pen mark</p>
              <h2>{stroke.tool === "highlighter" ? "Freehand highlighter" : "Freehand pen"}</h2>
            </div>
            <div className="row-actions">
              <button className="ghost-button" onClick={() => onViewContext(stroke.documentId, { documentId: stroke.documentId, paragraphId: stroke.paragraphId })}>
                <BookOpen size={17} />
                Source
              </button>
              <button className="danger-button" onClick={() => deletePenStroke(stroke)}>
                <Trash2 size={17} />
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
