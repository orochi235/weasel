/** Keeping a gitgraph's cherry-picks on the commits they name across an edit that renumbers or moves commands. */
import { gitCommitIds, givenId } from './replay';
import type { GitCommand, GitGraphData } from './types';

/** `id` marked as naming a removed commit, made unlike every id `taken` holds. */
const goneName = (id: string, taken: ReadonlySet<string>): string => {
  let name = `${id} (removed)`;
  while (taken.has(name)) name = `${name}'`;
  return name;
};

/**
 * `after`, an edit of `before` that put command `k` at `placeOf(k)` (`undefined` for one it took out, or left making no
 * commit), with every cherry-pick it left alone still naming, as its commit and parent, the commands it named before.
 * A commit given no id is numbered by its place and by the ids other commands give, so without this an edit elsewhere
 * would quietly point a pick at another commit. A pick naming a commit the edit took out is renamed to an id no commit
 * holds, `#2 (removed)`, so the replay stops at it; one the edit itself wrote keeps what it was given.
 */
export function withPicksKept(before: GitGraphData, after: GitGraphData, placeOf: (k: number) => number | undefined): GitGraphData {
  const commandOf = new Map<string, number>();
  gitCommitIds(before).forEach((id, k) => { if (id !== undefined && !commandOf.has(id)) commandOf.set(id, k); });
  const now = gitCommitIds(after);
  const taken = new Set(after.commands.flatMap((c) => givenId(c) ?? []));
  const renamed = (id: string): string => {
    const k = commandOf.get(id);
    if (k === undefined) return id;
    const p = placeOf(k);
    return (p === undefined ? undefined : now[p]) ?? goneName(id, taken);
  };
  let commands: GitCommand[] | undefined;
  before.commands.forEach((c, k) => {
    const p = placeOf(k);
    if (c.kind !== 'cherry-pick' || p === undefined || after.commands[p] !== c) return;
    const id = renamed(c.id);
    const parent = c.parent === undefined ? undefined : renamed(c.parent);
    if (id === c.id && parent === c.parent) return;
    commands ??= [...after.commands];
    commands[p] = { ...c, id, ...(parent !== undefined ? { parent } : {}) };
  });
  return commands === undefined ? after : { ...after, commands };
}
