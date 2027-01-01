import type { Clock } from './types';

export const seekLanding = Symbol('seekLanding');

export type LandingClock = Clock & {
  [seekLanding](target: number, line: 'start' | 'end', landed?: () => void): void;
};
