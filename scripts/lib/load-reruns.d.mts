export const RERUNS_ENV: 'WEASEL_RERUNS';
export const LAST_RUN_ENV: 'WEASEL_LAST_RUN';
export function noteNetworkChanged(): void;
export function networkChanged(): boolean;

export interface TimedOutFile {
  file: string;
  failed: string[];
}

export interface LoadReport {
  networkChanged: boolean;
  tooLoaded: boolean;
  files: string[];
  failedFiles: string[];
  unplaced: boolean;
  otherFailures: boolean;
  timedOut: TimedOutFile[];
  voided?: boolean;
}

export interface TimeoutRun {
  process: number;
  files: string[];
  failed: string[];
}

export interface ReportedModule {
  moduleId: string;
  state(): string;
  errors(): ReadonlyArray<{ message?: string }>;
  children: {
    allTests(): Iterable<{ fullName: string; result(): { state: string; errors?: ReadonlyArray<{ message?: string }> } }>;
    allSuites(): Iterable<{ errors(): ReadonlyArray<{ message?: string }> }>;
  };
}

export { TIMEOUT_ERROR } from './timeout-error.mjs';

export function onlyTimedOut(errors?: ReadonlyArray<{ message?: string }>): boolean;

export function loadReport(
  modules: Iterable<ReportedModule>,
  options: {
    root: string;
    networkChanged: boolean;
    unhandledErrors?: number;
    timeoutBudgetSpent?: boolean;
    interrupted?: boolean;
  },
): LoadReport;

export function rerunPlan(reports: ReadonlyArray<LoadReport | null>): {
  files: string[];
  settles: number[];
  timeoutRuns: TimeoutRun[];
};

export function voidLoadReport(path: string | undefined): void;
export function passedAlone(files: readonly string[], end: { code: number | null; report: LoadReport | null }): string[];
export function mustRun(argv: readonly string[]): string[];
export function rerunArgs(argv: readonly string[], files: readonly string[]): string[];
