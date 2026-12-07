/** Edits to a gitgraph's commands as a collection, each command's fields, and the graph's options, as plain data in and
 *  out. */
import { freshName, insertAt, moveAt, removeAt, updateAt, withOptional } from '../editing/lists';
import { withPicksKept } from './picks';
import { gitBranchHead, gitCommitAt, replayGitGraph } from './replay';
import type { GitCommand, GitCommitType, GitGraphData } from './types';

/** The kinds of command a graph runs. */
export const GIT_COMMAND_KINDS = ['commit', 'branch', 'checkout', 'merge', 'cherry-pick'] as const;

/** A command's fields besides its kind. */
export type GitCommandField = 'id' | 'type' | 'tag' | 'message' | 'name' | 'branch' | 'order' | 'parent';

/** The fields each kind of command holds; `id` on a cherry-pick names the commit it picks. */
export const GIT_COMMAND_FIELDS: { readonly [K in GitCommand['kind']]: readonly GitCommandField[] } = {
  commit: ['id', 'type', 'tag', 'message'],
  branch: ['name', 'order'],
  checkout: ['name'],
  merge: ['branch', 'id', 'type', 'tag'],
  'cherry-pick': ['id', 'tag', 'parent'],
};

const mainOf = (data: GitGraphData): string => data.mainBranch ?? 'main';

/** The branches the graph names, its main branch first. */
export const gitBranchNames = (data: GitGraphData): string[] =>
  [mainOf(data), ...data.commands.flatMap((c) => (c.kind === 'branch' && c.name !== mainOf(data) ? [c.name] : []))];

/** `data` with `command` inserted before command `at`; absent, a plain commit. Each cherry-pick after it keeps the
 *  commit it named, as with {@link removeGitCommand}, {@link moveGitCommand}, and {@link setGitCommandKind}. */
export const insertGitCommand = (data: GitGraphData, at: number, command: GitCommand = { kind: 'commit' }): GitGraphData =>
  withPicksKept(data, { ...data, commands: insertAt(data.commands, at, command, 'insertGitCommand') }, (k) => (k < at ? k : k + 1));

/** `data` without command `command`. Throws on a command it does not hold. */
export const removeGitCommand = (data: GitGraphData, command: number): GitGraphData =>
  withPicksKept(data, { ...data, commands: removeAt(data.commands, command, 'removeGitCommand') },
    (k) => (k === command ? undefined : k < command ? k : k - 1));

/** `data` with command `from` moved to index `to`, counted once it is taken out. */
export function moveGitCommand(data: GitGraphData, from: number, to: number): GitGraphData {
  if (from === to) return data;
  const moved = { ...data, commands: moveAt(data.commands, from, to, 'moveGitCommand') };
  return withPicksKept(data, moved, (k) => {
    if (k === from) return to;
    const r = k > from ? k - 1 : k;
    return r >= to ? r + 1 : r;
  });
}

/** `data` with command `at` replaced by `command`. Throws on a command it does not hold. */
export const setGitCommand = (data: GitGraphData, at: number, command: GitCommand): GitGraphData =>
  (data.commands[at] === command ? data : { ...data, commands: updateAt(data.commands, at, () => command, 'setGitCommand') });

/**
 * `data` with command `at` turned into a command of `kind`, keeping the fields both kinds hold. What the new kind needs
 * and the old did not hold is filled in, from the history before it: a fresh name for a branch, the main branch to check
 * out, the latest other branch to merge, the latest commit on another branch to pick.
 */
export function setGitCommandKind(data: GitGraphData, at: number, kind: GitCommand['kind']): GitGraphData {
  const old = data.commands[at];
  if (old === undefined) throw new Error(`setGitCommandKind: no command ${at}`);
  if (old.kind === kind) return data;
  const kept = Object.fromEntries(GIT_COMMAND_FIELDS[kind].flatMap((f) => {
    const v = (old as Record<string, unknown>)[f];
    return v === undefined || (f === 'id' && (old.kind === 'cherry-pick') !== (kind === 'cherry-pick')) ? [] : [[f, v]];
  }));
  const branches = gitBranchNames(data);
  const needs: Record<string, unknown> =
    kind === 'branch' ? { name: freshName('branch', branches, branches.length, '-') }
    : kind === 'checkout' ? { name: mainOf(data) }
    : kind === 'merge' ? { branch: mergeable(data, at) }
    : kind === 'cherry-pick' ? { id: pickable(data, at) }
    : {};
  return withPicksKept(data, setGitCommand(data, at, { ...needs, ...kept, kind } as GitCommand), (k) => (k === at ? undefined : k));
}

/** What replaying the commands before `at` leaves: its history, and the branch checked out. */
function replayedBefore(data: GitGraphData, at: number) {
  const history = replayGitGraph({ ...data, commands: data.commands.slice(0, at) });
  let current = mainOf(data);
  for (const c of data.commands.slice(0, history.error?.command ?? at)) if (c.kind === 'branch' || c.kind === 'checkout') current = c.name;
  return { history, current };
}

/** The latest branch made before `at` that a merge there can take in: not the one checked out, and with a head of its
 *  own that is not the checked-out branch's. */
function mergeable(data: GitGraphData, at: number): string {
  const { history, current } = replayedBefore(data, at);
  const own = history.branches.find((b) => b.name === current);
  const ours = own === undefined ? undefined : gitBranchHead(own);
  const others = history.branches.filter((b) => b.name !== current);
  const order = data.commands.slice(0, at).flatMap((c) => (c.kind === 'branch' ? [c.name] : []));
  others.sort((a, b) => order.lastIndexOf(b.name) - order.lastIndexOf(a.name));
  const merges = (b: (typeof others)[number]) => { const head = gitBranchHead(b); return head !== undefined && head !== ours; };
  return (others.find(merges) ?? others[0])?.name ?? mainOf(data);
}

/** The latest commit before `at`, named by an id of its own, that a cherry-pick there can take: not a merge, and on
 *  another branch. */
function pickable(data: GitGraphData, at: number): string {
  const { history, current } = replayedBefore(data, at);
  const named = (k: number) => (data.commands[k] as { id?: string }).id !== undefined;
  const picks = history.commits.filter((c) => c.branch !== current && c.parents.length <= 1 && c.source === undefined && named(c.command));
  return picks.at(-1)?.id ?? '';
}

const TYPES: readonly GitCommitType[] = ['NORMAL', 'REVERSE', 'HIGHLIGHT'];

/**
 * `data` with field `field` of command `at` set to `value`; `undefined` drops an optional field. A branch's new name
 * follows into the checkouts and merges after it, and a commit's new id into the cherry-picks after it. Throws on a
 * field its kind does not hold, a value of the wrong type, dropping a field the kind needs, or a branch name or commit
 * id another holds.
 */
export function setGitCommandField(data: GitGraphData, at: number, field: GitCommandField, value: string | number | undefined): GitGraphData {
  const cmd = data.commands[at];
  if (cmd === undefined) throw new Error(`setGitCommandField: no command ${at}`);
  if (!GIT_COMMAND_FIELDS[cmd.kind].includes(field)) throw new Error(`setGitCommandField: a ${cmd.kind} holds no ${field}`);
  const required = field === 'name' || field === 'branch' || (field === 'id' && cmd.kind === 'cherry-pick');
  if (value === undefined && required) throw new Error(`setGitCommandField: a ${cmd.kind} needs its ${field}`);
  if (value !== undefined && (field === 'order') !== (typeof value === 'number')) throw new Error(`setGitCommandField: ${field} takes a ${field === 'order' ? 'number' : 'string'}`);
  if (field === 'type' && value !== undefined && !TYPES.includes(value as GitCommitType)) throw new Error(`setGitCommandField: no commit type "${value}"`);
  if ((cmd as Record<string, unknown>)[field] === value) return data;
  if (cmd.kind === 'branch' && field === 'name' && gitBranchNames(data).includes(value as string)) {
    throw new Error(`setGitCommandField: a branch is already called "${value}"`);
  }
  if ((cmd.kind === 'commit' || cmd.kind === 'merge') && field === 'id' && value !== undefined && idsBesides(data, at).has(value as string)) {
    throw new Error(`setGitCommandField: a commit already has id "${value}"`);
  }
  const next = setGitCommand(data, at, withOptional(cmd as Record<string, unknown>, field, value) as GitCommand);
  if (cmd.kind === 'branch' && field === 'name') {
    return cmd.name === mainOf(data) ? next : renameAfter(next, at, (c) => {
      if (c.kind === 'checkout' && c.name === cmd.name) return { ...c, name: value as string };
      if (c.kind === 'merge' && c.branch === cmd.name) return { ...c, branch: value as string };
      return c;
    });
  }
  if ((cmd.kind === 'commit' || cmd.kind === 'merge') && field === 'id') {
    const old = gitCommitAt(data, at)?.id ?? cmd.id;
    const now = gitCommitAt(next, at)?.id ?? (value as string | undefined);
    if (old === undefined || now === undefined || old === now) return next;
    return renameAfter(next, at, (c) => (c.kind !== 'cherry-pick' || (c.id !== old && c.parent !== old) ? c
      : { ...c, ...(c.id === old ? { id: now } : {}), ...(c.parent === old ? { parent: now } : {}) }));
  }
  return next;
}

/** The ids every command but `at` holds: those given in the commands, and those the replay gives the rest. */
const idsBesides = (data: GitGraphData, at: number): Set<string> => new Set([
  ...data.commands.flatMap((c, k) => ((c.kind === 'commit' || c.kind === 'merge') && c.id !== undefined && k !== at ? [c.id] : [])),
  ...replayGitGraph(data).commits.flatMap((c) => (c.command === at ? [] : [c.id])),
]);


/** `data` with every command after `at` run through `rename`. */
const renameAfter = (data: GitGraphData, at: number, rename: (c: GitCommand) => GitCommand): GitGraphData =>
  ({ ...data, commands: data.commands.map((c, i) => (i > at ? rename(c) : c)) });

/** `data` drawn left to right (the default), top to bottom, or bottom to top. */
export const setGitOrientation = (data: GitGraphData, orientation: 'LR' | 'TB' | 'BT'): GitGraphData =>
  ((data.orientation ?? 'LR') === orientation ? data : withOptional(data, 'orientation', orientation === 'LR' ? undefined : orientation));

/** `data` with its main branch called `name`, trimmed, every checkout and merge of it renamed too. Throws on an empty
 *  name or one another branch holds. */
export function setGitMainBranch(data: GitGraphData, name: string): GitGraphData {
  const next = name.trim();
  const old = mainOf(data);
  if (next === old) return data;
  if (next === '') throw new Error('setGitMainBranch: a branch needs a name');
  if (gitBranchNames(data).includes(next)) throw new Error(`setGitMainBranch: a branch is already called "${next}"`);
  const commands = data.commands.map((c): GitCommand => {
    if (c.kind === 'checkout' && c.name === old) return { ...c, name: next };
    if (c.kind === 'merge' && c.branch === old) return { ...c, branch: next };
    return c;
  });
  return withOptional({ ...data, commands }, 'mainBranch', next === 'main' ? undefined : next);
}
