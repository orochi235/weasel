/** A git graph's commands replayed into its history: the commits each made, and the branches they sit on. */
import { freshId } from '@weasel-js/registry';
import type { GitCommand, GitCommitType, GitGraphData } from './types';

/** One commit, as the replay made it. */
export interface GitCommit {
  /** The index in `commands` of the command that made it. */
  command: number;
  /** The command's own id, else one the replay gave it. */
  id: string;
  branch: string;
  /** Its place in the whole history, from 0. */
  seq: number;
  /** The commit it follows, then for a merge the one it merges. */
  parents: readonly string[];
  type: GitCommitType;
  /** For a cherry-pick, the commit it copies. */
  source?: string;
}

/** One branch: its name, where it forked, and its commits in order. */
export interface GitBranch {
  name: string;
  order?: number;
  /** The commit it was branched from; none for the main branch, or one branched before any commit. */
  fork?: string;
  commits: string[];
}

/** A replayed history. `branches` in lane order: the main branch first, then by `order`, then as created. */
export interface GitHistory {
  commits: GitCommit[];
  branches: GitBranch[];
  /** The first command that could not run, and why; the history holds what ran before it. */
  error?: { command: number; message: string };
}

interface ReplayState {
  history: GitHistory;
  byId: Map<string, GitCommit>;
  branches: Map<string, GitBranch & { created: number }>;
  current: string;
  /** The id each command's commit takes, by the command's index. */
  ids: readonly (string | undefined)[];
}

/** Whether a command of `kind` makes a commit. */
export const makesCommit = (kind: GitCommand['kind']): boolean => kind !== 'branch' && kind !== 'checkout';

/** The id `c` gives the commit it makes, where it gives one; a cherry-pick's `id` names the commit it copies. */
export const givenId = (c: GitCommand): string | undefined => (c.kind === 'commit' || c.kind === 'merge' ? c.id : undefined);

/** The id of the commit each command makes, by the command's index, whether or not the replay reaches it; none for a
 *  branch or a checkout. A commit given no id takes the first `#n` from its place on that no commit before it holds and
 *  no command gives. */
export function gitCommitIds({ commands }: GitGraphData): (string | undefined)[] {
  const taken = new Set(commands.flatMap((c) => givenId(c) ?? []));
  let seq = 0;
  return commands.map((c) => {
    if (!makesCommit(c.kind)) return undefined;
    const id = givenId(c) ?? freshId('#', taken, { sep: '', from: seq });
    taken.add(id);
    seq++;
    return id;
  });
}

/** A branch's latest commit, else the one it forked from. */
export const gitBranchHead = (b: GitBranch): string | undefined => b.commits.at(-1) ?? b.fork;

const headOf = (s: ReplayState, branch: string): string | undefined => {
  const b = s.branches.get(branch);
  return b === undefined ? undefined : gitBranchHead(b);
};

/** Adds a commit to the current branch. Returns why it cannot, or `null`. */
function add(s: ReplayState, command: number, rest: Omit<GitCommit, 'command' | 'id' | 'branch' | 'seq'>): string | null {
  const seq = s.history.commits.length;
  const name = s.ids[command]!;
  if (s.byId.has(name)) return `a commit "${name}" already exists`;
  const commit: GitCommit = { command, id: name, branch: s.current, seq, ...rest };
  s.history.commits.push(commit);
  s.byId.set(name, commit);
  s.branches.get(s.current)!.commits.push(name);
  return null;
}

function merge(s: ReplayState, k: number, cmd: Extract<GitCommand, { kind: 'merge' }>): string | null {
  const other = cmd.branch;
  const head = headOf(s, s.current);
  if (other === s.current) return `"${other}" cannot be merged into itself`;
  if (head === undefined) return `cannot merge into "${s.current}": it has no commits`;
  if (!s.branches.has(other)) return `cannot merge "${other}": there is no such branch`;
  const theirs = headOf(s, other);
  if (theirs === undefined) return `cannot merge "${other}": it has no commits`;
  if (theirs === head) return `cannot merge "${other}" into "${s.current}": both have the same head`;
  return add(s, k, { parents: [head, theirs], type: cmd.type ?? 'NORMAL' });
}

function cherryPick(s: ReplayState, k: number, cmd: Extract<GitCommand, { kind: 'cherry-pick' }>): string | null {
  const source = s.byId.get(cmd.id);
  const head = headOf(s, s.current);
  if (source === undefined) return `cannot cherry-pick "${cmd.id}": there is no such commit`;
  if (source.branch === s.current) return `cannot cherry-pick "${cmd.id}": it is already on "${s.current}"`;
  if (head === undefined) return `cannot cherry-pick onto "${s.current}": it has no commits`;
  if (source.parents.length > 1 && (cmd.parent === undefined || !source.parents.includes(cmd.parent))) {
    return `cherry-picking the merge "${cmd.id}" needs a parent, one of ${source.parents.map((p) => `"${p}"`).join(', ')}`;
  }
  if (source.parents.length <= 1 && cmd.parent !== undefined) return `"${cmd.id}" is not a merge, so takes no parent`;
  return add(s, k, { parents: [head], type: 'NORMAL', source: source.id });
}

/** Runs one command. Returns why it cannot, or `null`. */
function step(s: ReplayState, k: number, cmd: GitCommand): string | null {
  switch (cmd.kind) {
    case 'commit': {
      const head = headOf(s, s.current);
      return add(s, k, { parents: head === undefined ? [] : [head], type: cmd.type ?? 'NORMAL' });
    }
    case 'branch': {
      if (s.branches.has(cmd.name)) return `a branch "${cmd.name}" already exists; check it out instead`;
      const fork = headOf(s, s.current);
      s.branches.set(cmd.name, {
        name: cmd.name, created: s.branches.size, commits: [],
        ...(cmd.order !== undefined ? { order: cmd.order } : {}), ...(fork !== undefined ? { fork } : {}),
      });
      s.current = cmd.name;
      return null;
    }
    case 'checkout':
      if (!s.branches.has(cmd.name)) return `cannot check out "${cmd.name}": there is no such branch; create it with "branch ${cmd.name}"`;
      s.current = cmd.name;
      return null;
    case 'merge': return merge(s, k, cmd);
    case 'cherry-pick': return cherryPick(s, k, cmd);
  }
}

/** Replays `data`'s commands before `end` from an empty main branch, stopping at the first one that cannot run: the
 *  history they make, its commits named as in the whole graph's, and the branch they leave checked out. */
export function replayGitCommands(data: GitGraphData, end: number): { history: GitHistory; current: string } {
  const main = data.mainBranch ?? 'main';
  const s: ReplayState = {
    history: { commits: [], branches: [] }, byId: new Map(), current: main,
    ids: gitCommitIds(data),
    branches: new Map([[main, { name: main, created: 0, commits: [] }]]),
  };
  for (let k = 0; k < Math.min(end, data.commands.length); k++) {
    const error = step(s, k, data.commands[k]!);
    if (error !== null) {
      s.history.error = { command: k, message: error };
      break;
    }
  }
  // An order that is not a number places a branch as one with none.
  const rank = (b: GitBranch & { created: number }) =>
    (b.name === main ? Number.NEGATIVE_INFINITY : b.order !== undefined && !Number.isNaN(b.order) ? b.order : b.created);
  s.history.branches = [...s.branches.values()]
    .sort((a, b) => rank(a) - rank(b) || a.created - b.created)
    .map(({ created: _, ...b }) => b);
  return { history: s.history, current: s.current };
}

/** Replays `data`'s commands from an empty main branch, stopping at the first one that cannot run, as Mermaid does. */
export const replayGitGraph = (data: GitGraphData): GitHistory => replayGitCommands(data, data.commands.length).history;

/** The commit command `command` makes when `data` replays; none for one that makes no commit or that the replay does
 *  not reach. */
export const gitCommitAt = (data: GitGraphData, command: number): GitCommit | undefined =>
  replayGitGraph(data).commits.find((c) => c.command === command);
