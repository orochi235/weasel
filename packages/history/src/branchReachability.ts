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
