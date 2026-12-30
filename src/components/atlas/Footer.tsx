import type { CSSProperties } from "react";
import { loadWorlds } from "../../content/loader";
import { ViewTransitionLink } from "../ViewTransitionLink";
import { TerritoryEmblem } from "./emblems";

/**
 * Colophon: where progress lives, and a gazetteer of the six territories.
 * Deliberately heading-free so it adds nothing to a page's outline.
 */
export function Footer() {
  return (
    <footer className="gq-foot">
      <div className="gq-neat gq-neat--foot" aria-hidden="true" />
      <div className="gq-foot__grid">
        <div>
          <p className="text-small text-inkmuted">
            GenAI Quest — The Latent Atlas. Progress lives in this browser;
            export it from Profile to keep it safe.
          </p>
          <ViewTransitionLink to="/profile" className="gq-textlink">
            Export from Profile
          </ViewTransitionLink>
        </div>
        <nav aria-label="Territories">
          <ul className="gq-gazetteer">
            {loadWorlds().map((world) => (
              <li key={world.id}>
                <ViewTransitionLink to={`/world/${world.id}`}>
                  <span
                    className="gq-gazetteer__mark"
                    style={
                      {
                        "--mark-paper": `var(--accent-w${world.order})`,
                        "--mark-night": `var(--scene-w${world.order})`,
                      } as CSSProperties
                    }
                  >
                    <TerritoryEmblem worldId={world.id} size={28} />
                  </span>
                  <span>
                    <span className="gq-gazetteer__name">{world.territoryName ?? world.title}</span>
                    <span className="gq-gazetteer__meta">
                      {`${world.order}\u00a0·\u00a0${world.title}`}
                    </span>
                  </span>
                </ViewTransitionLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
