export declare const STATE_DIR: string;
export declare const CORES_DIR: string;
export interface CoreCapture {
  wrap(command: string, args: string[]): [string, string[]];
  settle(pid: number, signal: string | null, about?: Record<string, unknown>): string | undefined;
  sweep(wait?: number): Promise<void>;
}
export declare function coreCapture(options?: {
  state?: string;
  cores?: string;
  free?: (dir: string) => number;
  live?: (pid: number) => boolean;
  now?: number;
}): CoreCapture | undefined;
