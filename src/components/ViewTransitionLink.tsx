import { flushSync } from "react-dom";
import {
  Link,
  useLocation,
  useNavigate,
  type LinkProps,
} from "react-router-dom";
import {
  applyNavDirection,
  resolveNavDirection,
  type NavDirection,
} from "./nav-direction";
import { useProgress } from "./progress-context";

type ViewTransitionDocument = Document & {
  startViewTransition?: (cb: () => void) => unknown;
};

export interface ViewTransitionLinkProps extends LinkProps {
  /**
   * Cinematic F2: explicit cut direction. Omit to use the total rule —
   * the map and ancestor routes are "back" (settle), everything else is
   * "forward" (rise). See components/nav-direction.ts.
   */
  navDirection?: NavDirection;
}

/**
 * Link that routes through the native View Transitions API (M-09) when
 * available — and MANUALLY skips it under reduced motion, because the API
 * does not honour prefers-reduced-motion itself (motion-design §2).
 * Falls back to a plain router navigation everywhere else.
 */
export function ViewTransitionLink({
  to,
  onClick,
  navDirection,
  ...rest
}: ViewTransitionLinkProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { reducedMotion } = useProgress();

  return (
    <Link
      to={to}
      onClick={(e) => {
        onClick?.(e);
        // Never hijack what the browser must own: modified clicks (new
        // tab/window/download), non-primary buttons, external targets.
        if (
          e.defaultPrevented ||
          e.button !== 0 ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          (rest.target && rest.target !== "_self") ||
          rest.download !== undefined
        ) {
          return;
        }
        const doc = document as ViewTransitionDocument;
        if (reducedMotion || typeof doc.startViewTransition !== "function") {
          return; // plain <Link> navigation proceeds
        }
        e.preventDefault();
        // Direction must be stamped BEFORE the transition snapshots the
        // new page — tokens.css reads html[data-nav] at animation start.
        applyNavDirection(resolveNavDirection(to, pathname, navDirection));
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
