/**
 * Which track each of a chain node's side edges runs sideways in, between the
 * line and the nodes hung on it.
 */

/** An edge's run along the line: from its port on the chain node to its port on the hung one. */
export interface SideRun {
  port: number;
  hung: number;
}

const strictlyIn = (at: number, run: SideRun): boolean =>
  at > Math.min(run.port, run.hung) && at < Math.max(run.port, run.hung);

/** What it costs to run `inner` nearer the line than `outer`: one for each crossing of a run by the other's climb or
 *  stub, and more than any crossing for a climb laid along a stub. */
const costOf = (inner: SideRun, outer: SideRun): number =>
  (inner.hung === outer.port ? 3 : 0) + Number(strictlyIn(inner.hung, outer)) + Number(strictlyIn(outer.port, inner));

const lower = (run: SideRun): boolean => run.hung < run.port;

/** Whether two runs need tracks of their own: they overlap, or turn the same way, as a fan does. */
const apart = (a: SideRun, b: SideRun): boolean => lower(a) === lower(b)
  || Math.max(Math.min(a.port, a.hung), Math.min(b.port, b.hung)) < Math.min(Math.max(a.port, a.hung), Math.max(b.port, b.hung));

/** The runs' indices as a fan nests: those turning low from the lowest port up, then the others from the highest down. */
function fanOrder(runs: readonly SideRun[]): number[] {
  const all = runs.map((_, i) => i);
  return [
    ...all.filter((i) => lower(runs[i]!)).sort((a, b) => runs[a]!.port - runs[b]!.port),
    ...all.filter((i) => !lower(runs[i]!)).sort((a, b) => runs[b]!.port - runs[a]!.port),
  ];
}

/**
 * Each run's track, counted from 1 at the line outward, and how many there are.
 * No two runs on one track overlap. Of two that need tracks of their own, the
 * inner is the one that crosses the other less; where such preferences form a
 * loop, the run with the fewest still ahead of it goes first.
 */
export function tracksOf(runs: readonly SideRun[]): { tracks: number[]; count: number } {
  const tracks = runs.map(() => 0);
  const left = new Set(fanOrder(runs));
  /** Whether `a` has to run nearer the line than `b`. */
  const before = (a: number, b: number): boolean =>
    apart(runs[a]!, runs[b]!) && costOf(runs[a]!, runs[b]!) < costOf(runs[b]!, runs[a]!);
  const ahead = runs.map((_, i) => runs.reduce((n, _run, j) => n + Number(j !== i && before(j, i)), 0));
  const placed: number[] = [];
  while (left.size > 0) {
    let next: number | undefined;
    for (const i of left) if (next === undefined || ahead[i]! < ahead[next]!) next = i;
    const run = next!;
    left.delete(run);
    for (const i of left) if (before(run, i)) ahead[i]!--;
    tracks[run] = 1 + placed.reduce((most, i) => (apart(runs[i]!, runs[run]!) ? Math.max(most, tracks[i]!) : most), 0);
    placed.push(run);
  }
  return { tracks, count: tracks.reduce((a, b) => Math.max(a, b), 0) };
}
