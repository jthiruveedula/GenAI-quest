import { createElement } from "react";
import type { ConceptBlock } from "../../content/types";
import { getFigure } from "./registry";
import "./figures.css";

type FigureBlock = Extract<ConceptBlock, { kind: "figure" }>;

/**
 * One concept figure block. A registered figureId renders on the night
 * scene plate ([data-scene], tokens.css): the visible title, the drawing
 * (exposed to assistive tech as one image named by the block alt text), a
 * screen-reader reading of the values it draws and the visible caption. An
 * unregistered figureId keeps the dashed instrument frame with the alt
 * text as the visible reading, so the information is never held hostage
 * by a missing drawing; the content validator reports such ids as
 * figure-unknown errors before they can ship.
 */
export function FigurePlate({ block }: { block: FigureBlock }) {
  const entry = getFigure(block.figureId);
  if (!entry) {
    return (
      <figure className="rounded-[var(--radius-instrument)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-inkmuted">
          Figure · {block.figureId}
        </p>
        <p className="mt-1 leading-relaxed">{block.alt}</p>
        <figcaption className="mt-1 text-sm text-inkmuted">{block.caption}</figcaption>
      </figure>
    );
  }
  return (
    <figure data-scene className="gq-figure px-4 py-4 sm:px-5" data-figure={block.figureId}>
      <p className="gq-figure-title font-mono text-[0.7rem] uppercase tracking-[0.06em]">
        Figure · {entry.title}
      </p>
      <div role="img" aria-label={block.alt} className="mt-2">
        {createElement(entry.Component)}
      </div>
      <p className="sr-only">{entry.Component.reading}</p>
      <figcaption className="mt-2 text-sm leading-relaxed text-inkmuted">{block.caption}</figcaption>
    </figure>
  );
}
