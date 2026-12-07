/** Keeping a gitgraph's cherry-picks on the commits they name across an edit that moves commands. */
import { replayGitGraph } from './replay';
import type { GitCommand, GitGraphData } from './types';

/** Each replayed commit's id by the index of the command that made it. */
const idsByCommand = (data: GitGraphData): Map<number, string> => new Map(replayGitGraph(data).commits.map((c) => [c.command, c.id]));

const renamedPick = (c: GitCommand, renames: ReadonlyMap<string, string>): GitCommand => {
  if (c.kind !== 'cherry-pick') return c;
  const id = renames.get(c.id);
  const parent = c.parent === undefined ? undefined : renames.get(c.parent);
  return id === undefined && parent === undefined ? c : { ...c, ...(id !== undefined ? { id } : {}), ...(parent !== undefined ? { parent } : {}) };
};

const sameRenames = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): boolean =>
  a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

/**
 * `after`, an edit of `before` that put command `k` at `placeOf(k)` (`undefined` for one it took out or replaced), with
 * every cherry-pick it kept naming, as its commit and parent, the ids the replay now gives the commits it named before.
 * A commit given no id is named by its place, so without this an insertion would quietly point a pick at another commit.
 */
export function withPicksKept(before: GitGraphData, after: GitGraphData, placeOf: (k: number) => number | undefined): GitGraphData {
  const was = idsByCommand(before);
  const kept = new Set<number>();
  for (let k = 0; k < before.commands.length; k++) { const p = placeOf(k); if (p !== undefined) kept.add(p); }
  let out = after;
  let renames = new Map<string, string>();
  // A pick that names a shifted commit may stop the replay until it is renamed, hiding the commits past it; each pass
  // reaches further, and the passes stop once the renames settle.
  for (let pass = 0; pass <= after.commands.length; pass++) {
    const now = idsByCommand(out);
    const next = new Map<string, string>();
    for (const [k, id] of was) {
      const p = placeOf(k);
      const moved = p === undefined ? undefined : now.get(p);
      if (moved !== undefined && moved !== id) next.set(id, moved);
    }
    if (sameRenames(next, renames)) return out;
    renames = next;
    out = { ...after, commands: after.commands.map((c, i) => (kept.has(i) ? renamedPick(c, renames) : c)) };
  }
  return out;
}
