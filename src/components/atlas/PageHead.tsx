import type { ReactNode } from "react";

/**
 * Masthead for the record pages: a folio column (eyebrow) beside the title
 * and its standfirst, closed by a double rule. One column below 700px.
 *
 * Companion layout classes, defined in styles/index.css:
 *   .gq-section  the same 15rem / 1fr grid, 48px block padding, 1px rule
 *                between neighbours, no card background. First child is the
 *                margin column (heading), second the content.
 *   .gq-sheet    a double-neatline frame for a chart sheet or plate.
 * The page wrapper supplies the max width and side padding.
 */
export function PageHead({
  eyebrow,
  title,
  titleId,
  children,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  titleId?: string;
  children?: ReactNode;
}) {
  return (
    <header className="gq-page-head">
      <p className="gq-eyebrow gq-page-head__folio !text-inkmuted">{eyebrow}</p>
      <div>
        <h1 id={titleId} className="gq-page-head__title">
          {title}
        </h1>
        {children ? <div className="gq-page-head__stand">{children}</div> : null}
      </div>
    </header>
  );
}
