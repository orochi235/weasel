interface Branch {
  at: number;
  entries: readonly { id: number }[];
}

export function reachableBranches<T extends Branch>(roots: Iterable<number>, branches: readonly T[]): Set<T> {
  const byFork = new Map<number, T[]>();
  for (const branch of branches) {
    const siblings = byFork.get(branch.at);
    if (siblings) siblings.push(branch);
    else byFork.set(branch.at, [branch]);
  }
  const reached = new Set<T>();
  const pending = Array.from(roots);
  for (let i = 0; i < pending.length; i++) {
    const at = pending[i]!;
    const siblings = byFork.get(at);
    if (!siblings) continue;
    byFork.delete(at);
    for (const branch of siblings) {
      reached.add(branch);
      for (const entry of branch.entries) pending.push(entry.id);
    }
  }
  return reached;
}

/** `forks`, branches by the id they fork from, without those no walk from `roots` reaches, one nested in a kept branch
 *  included. */
export function reachableForks<T extends { id: number }>(
  roots: Iterable<number>, forks: ReadonlyMap<number, readonly T[][]>,
): Map<number, T[][]> {
  const branches = [...forks].flatMap(([at, kept]) => kept.map((entries) => ({ at, entries })));
  const reached = reachableBranches(roots, branches);
  const out = new Map<number, T[][]>();
  for (const { at, entries } of branches.filter((b) => reached.has(b))) out.set(at, [...(out.get(at) ?? []), entries]);
  return out;
}
