export function isRunTotal(text: string): boolean;

export function mergeProgress(
  children: number,
  expected?: number,
): { line(child: number, text: string): string[]; finish(settled?: readonly number[]): string[] };
