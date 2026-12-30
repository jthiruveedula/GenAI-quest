import type {ThemeName} from './tokens';

/** Learner-result JSON consumed by ChartCardAnimated (remotion-plan §4). */
export type ChartResult = {
  learnerName: string;
  rank: string;
  xp: number;
  /** World numbers fully charted (boss passed). */
  worldsCharted: number[];
  theme: ThemeName;
};

/** Sample result CI renders for README/social (plan §4, marketing cut). */
export const SAMPLE_RESULT: ChartResult = {
  learnerName: 'A. Cartographer',
  rank: 'Atlas Keeper',
  xp: 3100,
  worldsCharted: [1, 2, 3, 4, 5, 6],
  theme: 'light',
};
