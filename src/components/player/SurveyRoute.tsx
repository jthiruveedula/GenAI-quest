/**
 * The drawn step route for a waypoint: nodes joined by a line, each row an
 * in-page anchor once its section exists. State comes only from the progress fields the player
 * already has; nothing here records anything.
 */
import type { MouseEvent, ReactNode } from "react";
import "./desk.css";

export interface SurveyStep {
  label: string;
  /** Id of the section this step points at; none until that section exists. */
  target?: string;
  done: boolean;
}

/** Scroll and focus in place; a hash change would look like a navigation. */
function goTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
  const el = document.getElementById(id);
  if (!el || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  el.setAttribute("tabindex", "-1");
  el.scrollIntoView({ block: "start" });
  el.focus({ preventScroll: true });
}

function StepRow({ target, children }: { target?: string; children: ReactNode }) {
  if (!target) return <span className="gq-steps-link">{children}</span>;
  return (
    <a href={`#${target}`} className="gq-steps-link" onClick={(e) => goTo(e, target)}>
      {children}
    </a>
  );
}

export function SurveyRoute({ steps, current }: { steps: SurveyStep[]; current: string }) {
  return (
    <ol aria-label="Survey steps" className="gq-steps">
      {steps.map((step, i) => (
        <li
          key={step.label}
          className="gq-steps-step"
          data-done={step.done || undefined}
          aria-current={step.label === current ? "step" : undefined}
        >
          <StepRow target={step.target}>
            <span className="gq-steps-node" aria-hidden="true">
              {step.done ? (
                <svg width="14" height="14" viewBox="0 0 14 14" focusable="false">
                  <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            <span className="gq-steps-label">{step.label}</span>
            {step.done && <span className="sr-only">, done</span>}
          </StepRow>
        </li>
      ))}
    </ol>
  );
}
