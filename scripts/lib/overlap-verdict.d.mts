import type { LoadReport } from './load-reruns.mjs';

/** How a vitest process ended. */
export interface End {
  part: string;
  code: number | null;
  signal: string | null;
  /** Whether `vitest-overlap.mjs` sent it a signal. */
  told: boolean;
  report: LoadReport | null;
}

export interface Stop {
  status: 70 | 75;
  line?: string;
  why: string;
}

export function stopOf(end: End): Stop | undefined;

export function endsOf<P extends { part: string; stop(signal: 'SIGTERM'): unknown }>(
  processes: readonly P[],
  ended: (process: P) => Promise<End>,
  say: (line: string) => void,
): Promise<End[]>;

export function settledBy(state: { runs: readonly End[]; reruns: readonly End[] }): number[];

export type Step =
  | { print: string[]; status: number; rerun?: undefined }
  | { print: string[]; rerun: { files: string[]; process?: number }; status?: undefined };

export function nextStep(state: { runs: readonly End[]; reruns: readonly End[]; toldToStop: boolean }): Step;
