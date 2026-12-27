export interface LoadFailure {
  test: string;
  file: string;
  commit: string;
  branch: string;
  date: string;
}

/** Left when a test is filed, or found in the TODO already; its failures count again from here. */
export interface Filed {
  filed: string;
  date: string;
}

export type LoadRecord = LoadFailure | Filed;

export interface Offender {
  test: string;
  file: string;
  runs: number;
  commits: string[];
}

export declare function loadRecordPath(env?: { WEASEL_LOAD_RECORD?: string }): string;
export declare function loadFailureOf(line: string): { test: string; file: string } | undefined;
export declare function recordedLine(count: number, repeats: number, path: string): string;
export declare function appendLoadFailures(path: string, entries: readonly LoadRecord[]): void;
export declare function readLoadFailures(path: string): LoadRecord[];
export declare function repeatOffenders(entries: readonly LoadRecord[], options?: { runs?: number }): Offender[];
export declare function todoEntry(offender: Offender): string;
export declare function fileTodo(checkout: string, offenders: readonly Offender[]): Offender[];
