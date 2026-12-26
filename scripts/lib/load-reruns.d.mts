export function noteNetworkChanged(): void;
export function networkChanged(): boolean;

export interface TimedOutFile {
  file: string;
  failed: string[];
}

export interface LoadReport {
  networkChanged: boolean;
  files: string[];
  otherFailures: boolean;
  timedOut: TimedOutFile[];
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

export function timeoutRerunArgs(argv: readonly string[], files: readonly string[]): string[];
