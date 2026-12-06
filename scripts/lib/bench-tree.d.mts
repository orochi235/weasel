import type { TreeCheck } from './fleet-tree.mjs';

export function benchTree(
  root: string,
  env: Record<string, string | undefined>,
  output: string,
): { stamp: string; check: TreeCheck; head: string; dirty: number; sha: string | null };
