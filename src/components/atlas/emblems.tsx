/**
 * Territory emblems: the six landforms reduced to a 24px stroke mark with the
 * same motifs. Decorative; colour comes from the surrounding text colour.
 */
import type { ReactNode } from "react";

const EMBLEMS: Record<string, ReactNode> = {
  "world-01": (
    <>
      <path d="M2 16c4-3 6 2 10-1s6-2 10 0M2 20c4-3 6 2 10-1s6-2 10 0" />
      <path d="M7 4h5v5H7zM14 7h4v4h-4z" />
    </>
  ),
  "world-02": (
    <>
      <path d="M3 20h18M5 20v-4h14v4M7 16v-4h10v4M9 12V8h6v4" />
      <path d="M11 5h2" />
    </>
  ),
  "world-03": (
    <>
      <path d="M3 17c1-3 5-3 6 0zM14 19c1-3 6-3 7 0z" />
      <path d="M11 12V5l2 0v7zM9 6l-3-1M15 6l3-1" />
      <path d="M8 16l7 2" strokeDasharray="1.5 2.5" />
    </>
  ),
  "world-04": (
    <>
      <path d="M4 18c0-9 16-3 16-12M4 18c6 3 13 1 13-4s-7-4-7 0" />
      <circle cx="4" cy="18" r="2" />
      <path d="M20 6V2l-4 1.5L20 5" />
    </>
  ),
  "world-05": (
    <>
      <path d="M4 18a8 8 0 0 1 16 0z" />
      <path d="M12 18l4-6M12 10V7M6.5 12.5l-2-2M2 21h20" />
    </>
  ),
  "world-06": <path d="M3 7c5-4 13 4 18 0M3 12c5-4 13 4 18 0M3 17c5-4 13 4 18 0M3 21c5-4 13 4 18 0" />,
};

export function TerritoryEmblem({
  worldId,
  size = 24,
  className,
}: {
  worldId: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-territory={worldId}
    >
      {EMBLEMS[worldId]}
    </svg>
  );
}
