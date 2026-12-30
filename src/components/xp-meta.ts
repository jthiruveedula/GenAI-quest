import { nextRank } from "../engine";

/** The progress sentence for an XP total, shared by the ring and its caption. */
export function xpMeta(lifetimeXp: number) {
  const next = nextRank(lifetimeXp);
  const label = next
    ? `${lifetimeXp} / ${next.minLifetimeXp} XP to ${next.name}`
    : `${lifetimeXp} XP — top rank`;
  return { next, label };
}
