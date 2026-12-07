import { flushSync } from "react-dom";
import { Link, useNavigate, type LinkProps } from "react-router-dom";
import { useProgress } from "./progress-context";

type ViewTransitionDocument = Document & {
  startViewTransition?: (cb: () => void) => unknown;
};

/**
 * Link that routes through the native View Transitions API (M-09) when
 * available — and MANUALLY skips it under reduced motion, because the API
 * does not honour prefers-reduced-motion itself (motion-design §2).
 * Falls back to a plain router navigation everywhere else.
 */
export function ViewTransitionLink({
  to,
  onClick,
  ...rest
}: LinkProps) {
  const navigate = useNavigate();
  const { reducedMotion } = useProgress();

  return (
    <Link
      to={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) {
          return;
        }
        const doc = document as ViewTransitionDocument;
        if (reducedMotion || typeof doc.startViewTransition !== "function") {
          return; // plain <Link> navigation proceeds
        }
        e.preventDefault();
        doc.startViewTransition(() => {
          flushSync(() => {
            navigate(to);
          });
        });
      }}
      {...rest}
    />
  );
}
