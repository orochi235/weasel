/** The node ids a history's ops add or remove: ones an undo or redo can bring back. */
import { revertName } from './opTable';

const ADDS = new Set(['kit:add', revertName('kit:add')]);
const REMOVES = new Set(['kit:remove', revertName('kit:remove')]);

/** The node ids each of `ops`, live or saved, adds or removes. */
export function* idsNamedBy(ops: Iterable<{ readonly name?: string; readonly args?: unknown }>): Generator<string, void, undefined> {
  for (const { name, args: read } of ops) {
    if (name === undefined || read === null || typeof read !== 'object') continue;
    const args = read as { id?: unknown; nodes?: unknown };
    if (ADDS.has(name) && typeof args.id === 'string') yield args.id;
    if (!REMOVES.has(name) || !Array.isArray(args.nodes)) continue;
    for (const n of args.nodes as unknown[]) {
      const id = n !== null && typeof n === 'object' ? (n as { id?: unknown }).id : undefined;
      if (typeof id === 'string') yield id;
    }
  }
}
