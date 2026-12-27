/**
 * The log `fileDates` reads: every commit ahead of its parents, under a header of a NUL, the hash, the parents' hashes,
 * and the author date. dense-combined lists, for a merge, the files it changed from every parent: a conflict's
 * resolution among them.
 */
export const LOG_ARGS = [
  'log', '--topo-order', '--name-status', '-M', '--diff-merges=dense-combined', '--combined-all-paths',
  '--format=%x00%H%x09%P%x09%aI',
];

/**
 * The log of the files each merge has and one of its parents lacks, or the reverse, under a header of the hash and
 * `(from <parent>)`. The log above leaves out a file that a merge took whole from one side.
 */
export const MERGES_ARGS = [
  'log', '--merges', '--diff-merges=separate', '--no-renames', '--name-status', '--diff-filter=AD',
  '--no-abbrev-commit', '--no-decorate', '--no-color', '--pretty=oneline',
];

const ESCAPES = new Map(Object.entries({ a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 }));

/** A path as git writes it in a log: C-quoted when it holds a quote, a backslash, or a control character. */
function unquoted(name: string): string {
  if (!(name.length > 1 && name.startsWith('"') && name.endsWith('"'))) return name;
  const bytes: number[] = [];
  const body = name.slice(1, -1);
  for (let i = 0; i < body.length; i++) {
    const ch = String.fromCodePoint(body.codePointAt(i)!);
    if (ch !== '\\') {
      bytes.push(...Buffer.from(ch, 'utf8'));
      i += ch.length - 1;
      continue;
    }
    const octal = /^[0-7]{3}/.exec(body.slice(i + 1))?.[0];
    if (octal) {
      bytes.push(parseInt(octal, 8));
      i += 3;
    } else {
      bytes.push(ESCAPES.get(body[i + 1] ?? '') ?? body.charCodeAt(i + 1));
      i += 1;
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

export interface FileDates {
  created: string;
  modified: string;
  /** The commit that added the file. */
  createdBy: string;
  /** The commit that last changed it. */
  modifiedBy: string;
}

interface Commit {
  hash: string;
  parents: readonly string[];
  date: string;
  changes: Change[];
}

/** One file a commit changed: against each parent, the status letter and the name the file had there. */
interface Change {
  name: string;
  from: { status: string; name: string }[];
}

/** A followed file under the name it has at one commit. */
interface Track {
  path: string;
  /** Whether a commit past this one, on the way here, changed it. */
  changed: boolean;
}

/** The files followed at one commit, by the name each has there; one name may lead to several of them. */
type Names = ReadonlyMap<string, readonly Track[]>;

function* commitsOf(log: string): Generator<Commit> {
  for (const block of log.split('\0').slice(1)) {
    const [header = '', ...lines] = block.split('\n');
    const [hash = '', parents = '', date = ''] = header.split('\t');
    const commit: Commit = { hash, parents: parents.split(' ').filter(Boolean), date, changes: [] };
    for (const line of lines) {
      const [statuses = '', ...fields] = line.split('\t');
      const files = fields.map(unquoted);
      const name = files.at(-1);
      if (name === undefined) continue;
      // A merge has a letter and a name per parent, then its own name; any other has one, scored for a rename (`R100`).
      const letters = commit.parents.length > 1 ? [...statuses] : statuses.slice(0, 1);
      commit.changes.push({ name, from: [...letters].map((status, i) => ({ status, name: files[i] ?? name })) });
    }
    yield commit;
  }
}

/** For each merge and parent, `<merge> <parent>`, the lines naming the files only one of the two has. */
function oneSided(merges: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let lines: string[] = [];
  for (const line of merges.split('\n')) {
    const header = /^([0-9a-f]+) \(from ([0-9a-f]+)\)/.exec(line);
    if (header) out.set(`${header[1]} ${header[2]}`, (lines = []));
    else if (/^[AD]\t/.test(line)) lines.push(line);
  }
  return out;
}

/** `a` and `b`, the files two children of one commit follow into it. */
function joined(a: Names, b: Names): Names {
  if (a === b || b.size === 0) return a;
  const out = new Map(a);
  for (const [name, tracks] of b) out.set(name, joinedTracks(out.get(name) ?? [], tracks));
  return out;
}

function joinedTracks(a: readonly Track[], b: readonly Track[]): readonly Track[] {
  if (a === b) return a;
  const byPath = new Map(a.map((track) => [track.path, track]));
  for (const track of b) {
    const held = byPath.get(track.path);
    if (!held || (track.changed && !held.changed)) byPath.set(track.path, track);
  }
  return [...byPath.values()];
}

/** `names` at `commit`, as its `i`th parent names them: less the files that parent lacks, listed or in `absent`. */
function namesIn(names: Names, commit: Commit, i: number, absent: readonly string[]): Names {
  const out = new Map(names);
  // Every name goes before any comes back, so one that a rename vacates and another takes keeps the two files apart.
  for (const line of absent) out.delete(unquoted(line.slice(2)));
  for (const { name, from } of commit.changes) {
    out.delete(name);
    const source = from[i];
    if (source?.status === 'R') out.delete(source.name);
  }
  for (const { name, from } of commit.changes) {
    const source = from[i];
    const tracks = names.get(name);
    if (!tracks || !source || source.status === 'A' || source.status === 'D') continue;
    out.set(source.name, joinedTracks(out.get(source.name) ?? [], tracks.map(({ path }) => ({ path, changed: true }))));
  }
  return out;
}

interface Found {
  created: Commit | null;
  /** The oldest change read, standing in for a creation the log does not show. */
  first: Commit;
  modified: Commit;
}

const older = (a: Commit, b: Commit): Commit => (Date.parse(b.date) < Date.parse(a.date) ? b : a);
const newer = (a: Commit, b: Commit): Commit => (Date.parse(b.date) > Date.parse(a.date) ? b : a);

/** Records what `commit` did to each file followed into it. */
function record(found: Map<string, Found>, names: Names, commit: Commit): void {
  for (const { name, from } of commit.changes) {
    if (from.every(({ status }) => status === 'D')) continue;
    const creates = from.every(({ status }) => status === 'A');
    for (const { path, changed } of names.get(name) ?? []) {
      const held = found.get(path);
      if (!held) {
        found.set(path, { created: creates ? commit : null, first: commit, modified: commit });
        continue;
      }
      held.first = older(held.first, commit);
      if (creates) held.created = held.created ? older(held.created, commit) : commit;
      if (!changed) held.modified = newer(held.modified, commit);
    }
  }
}

/**
 * When each of `paths` was added and last changed, from the output of `LOG_ARGS` and, where the history has merges,
 * `MERGES_ARGS`. A file is followed back through its renames, so one that moved keeps the date it was first written,
 * and into each parent of a merge under the name it has there. Where lines of history that never met both added it, or
 * both changed it, the older addition and the newer change count.
 */
export function fileDates(log: string, paths: readonly string[], merges = ''): Map<string, FileDates> {
  const absences = oneSided(merges);
  const found = new Map<string, Found>();
  let head: Names | null = new Map(paths.map((path) => [path, [{ path, changed: false }]]));
  /** The files followed into each commit still to be read. */
  const pending = new Map<string, Names>();
  for (const commit of commitsOf(log)) {
    const names = head ?? pending.get(commit.hash);
    head = null;
    pending.delete(commit.hash);
    if (names) {
      record(found, names, commit);
      commit.parents.forEach((parent, i) => {
        const absent = absences.get(`${commit.hash} ${parent}`) ?? [];
        const there = absent.length === 0 && !touches(names, commit) ? names : namesIn(names, commit, i, absent);
        if (there.size === 0) return;
        const held = pending.get(parent);
        pending.set(parent, held ? joined(held, there) : there);
      });
    }
    if (pending.size === 0) break;
  }
  return new Map(
    [...found].map(([path, { created, first, modified }]) => {
      const begun = created ?? first;
      return [path, { created: begun.date, modified: modified.date, createdBy: begun.hash, modifiedBy: modified.hash }];
    }),
  );
}

/** Whether `commit` changed, or renamed another file away from, a name in `names`. */
const touches = (names: Names, { changes }: Commit): boolean =>
  changes.some(({ name, from }) => names.has(name) || from.some((source) => source.status === 'R' && names.has(source.name)));
