/**
 * Route seam for the level + boss player (M1-T8, Builder D).
 *
 * The shell scaffold that stood here fixed the survey-step order and
 * the honest framing; the full player now lives in src/pages/ (level
 * player + boss player) with its components in src/components/player/.
 * This file only dispatches on the route's `boss` flag so App.tsx's
 * route table is untouched.
 */

import BossPlayerPage from "../pages/BossPlayerPage";
import LevelPlayerPage from "../pages/LevelPlayerPage";

export default function LevelPage({ boss = false }: { boss?: boolean }) {
  return boss ? <BossPlayerPage /> : <LevelPlayerPage />;
}
