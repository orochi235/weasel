/** The shape `restore` needs of a serialized history before it reads one, which arrives from storage or the wire. */
import { reachableBranches } from './branchReachability';
import { deepEqual, isPlainObject } from '@weasel-js/registry';
import { textOf } from './textOf';

/** Ids at or below this leave a restored history 2^52 more entries before its counter passes
 *  `Number.MAX_SAFE_INTEGER`, where two entries would take one id. */
const MAX_ID = 2 ** 52;
const isId = (v: unknown): boolean => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= MAX_ID;
const isOptional = (v: unknown, ok: (v: unknown) => boolean): boolean => v === undefined || ok(v);
const isIdList = (v: unknown): boolean => Array.isArray(v) && v.every((s) => typeof s === 'string');
const isOps = (v: unknown): boolean => Array.isArray(v) && v.every((o) => isPlainObject(o) && typeof o.name === 'string');

const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

/** Whether `pairs` names, for each of `forward` ops, null or a base op of `base` that no other names. */
function isPairing(pairs: unknown, forward: number, base: number): boolean {
  if (!Array.isArray(pairs) || pairs.length !== forward) return false;
  const seen = new Set<unknown>();
  for (const j of pairs as unknown[]) {
    if (j === null) continue;
    if (!isCount(j) || j >= base || seen.has(j)) return false;
    seen.add(j);
  }
  return true;
}

/** Whether the ops of two halves name the same op at each place: `name` and `args`, the op's identity, and not its
 *  `state`, which is what its owner remembers of it. */
function sameOps(forward: readonly unknown[], base: readonly unknown[]): boolean {
  return forward.every((f, k) => {
    const a = f as { name: string; args?: unknown }, b = base[k] as { name: string; args?: unknown };
    return a.name === b.name && deepEqual(a.args, b.args);
  });
}

/** What is wrong with an entry's `runs`, read against its halves: a run without `pairs` holds the same ops in both. */
function runsFault(runs: unknown, forwardOps: readonly unknown[], baseOps: readonly unknown[]): string | null {
  if (!Array.isArray(runs)) return 'has `runs` that are not a list';
  let forward = 0;
  let base = 0;
  for (const run of runs as unknown[]) {
    if (!isPlainObject(run) || !isCount(run.forward) || !isCount(run.base)) return 'has a run without whole `forward` and `base` counts';
    if (run.pairs === undefined ? run.forward !== run.base : !isPairing(run.pairs, run.forward, run.base)) return 'has a run whose `pairs` do not match its ops';
    if (!isOptional(run.repeated, (v) => v === true)) return 'has a run with a `repeated` that is not true';
    if (forward + run.forward > forwardOps.length || base + run.base > baseOps.length) return 'has `runs` that do not add up to its ops';
    if (run.pairs === undefined && !sameOps(forwardOps.slice(forward, forward + run.forward), baseOps.slice(base, base + run.base))) {
      return 'has a run without `pairs` whose halves hold different ops';
    }
    forward += run.forward;
    base += run.base;
  }
  return forward === forwardOps.length && base === baseOps.length ? null : 'has `runs` that do not add up to its ops';
}

function entryFault(e: unknown): string | null {
  if (!isPlainObject(e)) return 'is not an object';
  if (!isId(e.id)) return 'has no integer `id` from 0 to 2^52';
  if (typeof e.label !== 'string') return 'has no string `label`';
  if (!isOps(e.forwardOps)) return 'has `forwardOps` that are not a list of named ops';
  if (!isOps(e.baseOps)) return 'has `baseOps` that are not a list of named ops';
  if (!isOptional(e.timestamp, Number.isFinite)) return 'has a `timestamp` that is not a finite number';
  if (!isOptional(e.pushes, (n) => Number.isSafeInteger(n) && (n as number) >= 1)) return 'has a `pushes` that is not a positive integer';
  if (!isOptional(e.selectionBefore, isIdList) || !isOptional(e.selectionAfter, isIdList)) return 'has a selection that is not a list of ids';
  if (e.runs !== undefined) return runsFault(e.runs, e.forwardOps as unknown[], e.baseOps as unknown[]);
  return null;
}

function entriesFault(list: unknown, where: string): string | null {
  if (!Array.isArray(list)) return `${where} is not a list`;
  for (let i = 0; i < list.length; i++) {
    const fault = entryFault(list[i]);
    if (fault) return `${where} entry ${i} ${fault}`;
  }
  return null;
}

/** What is wrong with `snapshot` as a serialized history, or `null` when `restore` can read it. */
export function snapshotFault(snapshot: unknown): string | null {
  if (!isPlainObject(snapshot)) return 'it is not an object';
  if (snapshot.version !== 1) return `\`version\` is ${snapshot.version === undefined ? 'missing' : textOf(snapshot.version)}, not 1, the only version this reads`;
  if (!isId(snapshot.nextEntryId)) return '`nextEntryId` is not an integer from 0 to 2^52';
  if (!isOptional(snapshot.floor, isId)) return '`floor` is not an integer from 0 to 2^52';
  const fault = entriesFault(snapshot.undoStack, '`undoStack`') ?? entriesFault(snapshot.redoStack, '`redoStack`');
  if (fault) return fault;
  const lists = [snapshot.undoStack, snapshot.redoStack] as { id: number }[][];
  if (snapshot.branches !== undefined) {
    if (!Array.isArray(snapshot.branches)) return '`branches` is not a list';
    for (let i = 0; i < snapshot.branches.length; i++) {
      const b: unknown = snapshot.branches[i];
      if (!isPlainObject(b) || !isId(b.at)) return `branch ${i} has no integer \`at\` from 0 to 2^52`;
      const inner = entriesFault(b.entries, `branch ${i}'s \`entries\``);
      if (inner) return inner;
      if ((b.entries as unknown[]).length === 0) return `branch ${i} has no entries`;
      lists.push(b.entries as { id: number }[]);
    }
  }
  const seen = new Set<number>();
  for (const list of lists) {
    for (const { id } of list) {
      if (seen.has(id)) return `it names entry id ${id} more than once`;
      seen.add(id);
    }
  }
  const floor = (snapshot.floor ?? 0) as number;
  if (seen.has(floor)) return `it names entry id ${floor}, which is the floor it starts from`;
  const branches = (snapshot.branches ?? []) as { at: number; entries: { id: number }[] }[];
  for (const [i, b] of branches.entries()) {
    if (b.at !== floor && !seen.has(b.at)) return `branch ${i} forks from entry ${b.at}, which it does not hold`;
  }
  return unreachedBranch(floor, lists.slice(0, 2), branches);
}

/** What is wrong when a branch forks from an entry no walk from the floor, the stacks, or another branch reaches. */
function unreachedBranch(floor: number, stacks: { id: number }[][], branches: { at: number; entries: { id: number }[] }[]): string | null {
  const roots = [floor];
  for (const list of stacks) for (const { id } of list) roots.push(id);
  const reached = reachableBranches(roots, branches);
  for (const [i, branch] of branches.entries()) {
    if (!reached.has(branch)) return `branch ${i} forks from entry ${branch.at}, which no walk from the stacks reaches`;
  }
  return null;
}
