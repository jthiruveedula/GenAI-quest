/*
 * The Latent Atlas — design tokens for the video workspace.
 *
 * Values are MIRRORED verbatim from src/styles/tokens.css (design-system.md
 * §4.1/§4.2, WCAG-verified pairs) and the territory names from
 * design-system.md §3 / r2-narrative-designer.md. App code is never imported
 * here — the video project is self-contained so either renderer (Remotion
 * now, HyperFrames candidate at M2) consumes the same numbers.
 */

export const themes = {
  light: {
    bg: '#FBFAF6',
    surface: '#FFFFFF',
    ink: '#191A24',
    inkMuted: '#4B4F5E',
    brand: '#4B2FBF',
    onBrand: '#FFFFFF',
    xp: '#FFC94D',
    onXp: '#191A24',
    success: '#1E6B34',
    danger: '#B3261E',
  },
  dark: {
    bg: '#0D0E15',
    surface: '#171924',
    ink: '#F4F2EA',
    inkMuted: '#B9BBC9',
    brand: '#B7A6FF',
    onBrand: '#191A24',
    xp: '#FFC94D',
    onXp: '#191A24',
    success: '#6FE08C',
    danger: '#FF9D94',
  },
} as const;

export type ThemeName = keyof typeof themes;
export type Theme = (typeof themes)[ThemeName];

export type World = {
  n: number;
  /** Syllabus title, e.g. FOUNDATIONS (design-system §3). */
  title: string;
  /** Territory (place) name — the header identity, per panel R2 F2. */
  territory: string;
  /** Accent ink on light chart paper. */
  accentLight: string;
  /** Bright accent fill on dark chart. */
  accentDark: string;
  /** Signature lab glimpse key for the stinger's beat 5. */
  glimpse: 'tokenizer' | 'prompt-blocks' | 'retrieval' | 'agent-loop' | 'gauges' | 'strata';
};

export const WORLDS: World[] = [
  {n: 1, title: 'FOUNDATIONS', territory: 'The Token Coast', accentLight: '#96460A', accentDark: '#FFB35C', glimpse: 'tokenizer'},
  {n: 2, title: 'PROMPTING', territory: 'The Script Terraces', accentLight: '#35459E', accentDark: '#A3B1FF', glimpse: 'prompt-blocks'},
  {n: 3, title: 'EMBEDDINGS & RAG', territory: 'The Vector Archipelago', accentLight: '#0A6653', accentDark: '#4FE0C3', glimpse: 'retrieval'},
  {n: 4, title: 'AGENTS & TOOLS', territory: 'The Toolworks Highlands', accentLight: '#6A2FBF', accentDark: '#CDA6FF', glimpse: 'agent-loop'},
  {n: 5, title: 'PRODUCTION', territory: 'The Observatory Plateau', accentLight: '#1D5C86', accentDark: '#84CCF5', glimpse: 'gauges'},
  {n: 6, title: 'ADVANCED', territory: 'The Deep Latent', accentLight: '#9C1568', accentDark: '#FF8FC7', glimpse: 'strata'},
];

export const worldByNumber = (n: number): World => WORLDS[n - 1] ?? WORLDS[0];

/** Ember tile fill (remotion-plan §3 — verified 9.76:1 against ink text). */
export const EMBER_FILL = '#FFB35C';

export const fontDisplay =
  '"Space Grotesk Variable", "Space Grotesk", system-ui, sans-serif';
export const fontBody = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const fontMono =
  'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace';

/** --ease-route / --ease-ink from tokens.css, as cubic-bezier control points. */
export const EASE_ROUTE: [number, number, number, number] = [0.45, 0, 0.15, 1];
export const EASE_INK: [number, number, number, number] = [0.22, 0.8, 0.24, 1];
/** Historical stamp fallback easing recorded in tokens.css prose. */
export const EASE_STAMP: [number, number, number, number] = [0.2, 1.4, 0.3, 1];
