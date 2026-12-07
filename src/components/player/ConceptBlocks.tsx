/**
 * Concept block renderer (M1-T8) — every `ConceptBlock` kind the
 * content schema allows, rendered in the field-journal voice:
 * paragraphs, labelled callouts (state is text, never colour alone),
 * formulae, code, comparisons, figures, and tryIt pointers into the
 * lab below.
 *
 * Figure blocks: there is no figure registry in the app yet (the
 * content validator warns "figure-registry-unavailable" by design),
 * so a figure renders its alt text as the visible instrument reading
 * plus its caption inside a plate-styled frame — the information is
 * never held hostage by a missing image. Flagged in the T8 report.
 */

import type { ConceptBlock } from "../../content/types";
import { LatexMath } from "./Latex";

const CALLOUT_LABEL: Record<"key" | "warning" | "myth", string> = {
  key: "Key survey note",
  warning: "Hazard",
  myth: "Myth — surveyed and corrected",
};

export function ConceptBlocks({ blocks }: { blocks: ConceptBlock[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((block, i) => {
        switch (block.kind) {
          case "paragraph":
            return (
              <p key={i} className="leading-relaxed">
                {block.text}
              </p>
            );
          case "callout":
            return (
              <aside
                key={i}
                className="rounded-[var(--radius-instrument)] border-l-4 border-[var(--accent)] bg-[var(--surface)] px-4 py-3"
              >
                <p className="font-mono text-[0.7rem] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
                  {CALLOUT_LABEL[block.variant]}
                </p>
                <p className="mt-1 leading-relaxed">{block.text}</p>
              </aside>
            );
          case "formula":
            return (
              <figure key={i} className="rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <p className="overflow-x-auto">
                  <LatexMath latex={block.latex} />
                </p>
                <figcaption className="mt-1 text-sm text-inkmuted">{block.caption}</figcaption>
              </figure>
            );
          case "code":
            return (
              <figure key={i} className="overflow-hidden rounded-[var(--radius-instrument)] border border-[var(--border)]">
                <pre className="overflow-x-auto bg-[var(--surface)] px-4 py-3 font-mono text-[0.85rem] leading-relaxed">
                  <code>{block.code}</code>
                </pre>
                <figcaption className="bg-[var(--surface)] px-4 pb-3 text-sm text-inkmuted">
                  {block.caption}
                </figcaption>
              </figure>
            );
          case "comparison":
            return (
              <div key={i} className="overflow-x-auto rounded-[var(--radius-instrument)] border border-[var(--border)]">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th scope="col" className="border-b border-[var(--border)] px-3 py-2 text-left font-mono text-[0.75rem] uppercase">
                        Measure
                      </th>
                      {block.columns.map((c) => (
                        <th key={c} scope="col" className="border-b border-[var(--border)] px-3 py-2 text-left font-mono text-[0.75rem] uppercase">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row" className="border-b border-[var(--border)] px-3 py-2 text-left font-medium">
                          {row.label}
                        </th>
                        {row.cells.map((cell, j) => (
                          <td key={j} className="border-b border-[var(--border)] px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "figure":
            return (
              <figure
                key={i}
                className="rounded-[var(--radius-instrument)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              >
                <p className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-inkmuted">
                  Figure · {block.figureId}
                </p>
                <p className="mt-1 leading-relaxed">{block.alt}</p>
                <figcaption className="mt-1 text-sm text-inkmuted">{block.caption}</figcaption>
              </figure>
            );
          case "tryIt":
            return (
              <p
                key={i}
                className="rounded-[var(--radius-instrument)] border border-[var(--border)] px-4 py-3 font-mono text-[0.85rem]"
              >
                Hands on: this survey continues at the machine below — station{" "}
                <span className="font-bold">{block.labAnchor}</span>.
              </p>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
