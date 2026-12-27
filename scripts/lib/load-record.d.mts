export interface LoadFailure {
  test: string;
  file: string;
  commit: string;
  branch: string;
  date: string;
}

export interface Offender {
  test: string;
  file: string;
  runs: number;
  commits: string[];
}

export declare function loadRecordPath(env?: { WEASEL_LOAD_RECORD?: string }): string;
export declare function loadFailureOf(line: string): { test: string; file: string } | undefined;
export declare function appendLoadFailures(path: string, entries: readonly LoadFailure[]): void;
export declare function readLoadFailures(path: string): LoadFailure[];
export declare function repeatOffenders(entries: readonly LoadFailure[], options?: { runs?: number }): Offender[];
export declare function todoEntry(offender: Offender): string;
export declare function fileTodo(checkout: string, offenders: readonly Offender[]): number;
