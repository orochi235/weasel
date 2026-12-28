/** Pair each vertex with a neighbor or, where allowed, itself. */
export function reciprocalMatching(edges: readonly number[][], fixed: readonly boolean[]): number[] | null {
  const n = edges.length;
  if (fixed.every(Boolean)) return edges.map((_, i) => i);
  const graph = edges.map((row) => [...row]);
  // One dummy per possible fixed point. Unused dummies pair among themselves.
  const optional = fixed.flatMap((canStay, i) => canStay ? [i] : []);
  const dummies = optional.map((_, i) => n + i);
  if ((n + dummies.length) % 2) dummies.push(n + dummies.length);
  dummies.forEach((dummy, i) => {
    const owner = optional[i];
    graph.push(dummies.filter((other) => other !== dummy));
    if (owner !== undefined) {
      graph[owner].push(dummy);
      graph[dummy].push(owner);
    }
  });
  const match = new Array<number>(graph.length).fill(-1);
  for (let i = 0; i < graph.length; i++) {
    if (match[i] < 0 && !augment(graph, match, i)) return null;
  }
  return match.slice(0, n).map((j, i) => j < n ? j : i);
}

/** Find an augmenting path, contracting odd alternating cycles as blossoms. */
function augment(graph: readonly number[][], match: number[], root: number): boolean {
  const parent = match.map(() => -1);
  const base = match.map((_, i) => i);
  const queued = match.map(() => false);
  const queue = [root];
  queued[root] = true;
  for (let head = 0; head < queue.length; head++) {
    const v = queue[head];
    for (const u of graph[v]) {
      if (base[v] === base[u] || match[v] === u) continue;
      if (u === root || (match[u] >= 0 && parent[match[u]] >= 0)) {
        const cycle = blossom(v, u, match, parent, base);
        for (let i = 0; i < base.length; i++) {
          if (!cycle.members.has(base[i])) continue;
          base[i] = cycle.root;
          if (!queued[i]) { queued[i] = true; queue.push(i); }
        }
      } else if (parent[u] < 0) {
        parent[u] = v;
        if (match[u] < 0) {
          flipPath(match, parent, u);
          return true;
        }
        const partner = match[u];
        queued[partner] = true;
        queue.push(partner);
      }
    }
  }
  return false;
}

function blossom(a: number, b: number, match: number[], parent: number[], base: number[]): {
  root: number; members: Set<number>;
} {
  const ancestors = new Set<number>();
  for (let v = base[a];; v = base[parent[match[v]]]) {
    ancestors.add(v);
    if (match[v] < 0) break;
  }
  let root = base[b];
  while (!ancestors.has(root)) root = base[parent[match[root]]];
  const members = new Set<number>();
  const mark = (v: number, child: number) => {
    while (base[v] !== root) {
      const mate = match[v];
      members.add(base[v]);
      members.add(base[mate]);
      parent[v] = child;
      child = mate;
      v = parent[mate];
    }
  };
  mark(a, b);
  mark(b, a);
  return { root, members };
}

function flipPath(match: number[], parent: number[], end: number): void {
  for (let u = end; u >= 0;) {
    const v = parent[u];
    const next = match[v];
    match[u] = v;
    match[v] = u;
    u = next;
  }
}
