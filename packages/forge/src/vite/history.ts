import { execFile } from 'node:child_process';
import { dirname, posix, resolve } from 'node:path';
import { packageNameOf } from './packageName.ts';
import { setOwn } from './ownKeys.ts';
import type { ComponentHistory } from '../story/types.ts';

/** Runs git in `cwd` and answers its stdout. */
export type Git = (args: readonly string[], cwd: string) => Promise<string>;

/** A git runner that fails a run lasting past `timeoutMs`, such as one waiting on a credential helper. */
export const gitRunner =
  (timeoutMs: number): Git =>
  (args, cwd) =>
    new Promise((done, fail) => {
      execFile('git', ['-c', 'core.quotepath=off', ...args], { cwd, maxBuffer: 1 << 30, timeout: timeoutMs }, (error, stdout) =>
        error ? fail(error) : done(stdout),
      );
    });

export const runGit: Git = gitRunner(120_000);

/** A commit header in the log `fileDates` reads: a NUL, the hash, a tab, the author date. */
const LOG_FORMAT = '--format=%x00%H%x09%aI';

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

interface FileDates {
  created: string;
  modified: string;
  /** The commit that added the file. */
  createdBy: string;
  /** The commit that last changed it. */
  modifiedBy: string;
}

/**
 * When each of `paths` was added and last changed, from one `git log --name-status -M` read newest first, a merge's
 * combined status among them. A file is followed back through its renames, so one that moved keeps the date it was
 * first written.
 */
export function fileDates(log: string, paths: readonly string[]): Map<string, FileDates> {
  const out = new Map<string, FileDates>();
  /** The name each still-followed file goes by at the commit being read. */
  const names = new Map(paths.map((path) => [path, path]));
  let commit = '';
  let date = '';
  // A commit's changes to `names` wait for its last line, so a name one of its renames vacates and another takes still
  // means, for every line of it, the file that holds it after the commit.
  const gone: string[] = [];
  const moved: [string, string][] = [];
  const settle = () => {
    for (const name of gone.splice(0)) names.delete(name);
    for (const [name, path] of moved.splice(0)) names.set(name, path);
  };
  for (const line of log.split('\n')) {
    if (line.startsWith('\0')) {
      settle();
      if (names.size === 0) break;
      [commit = '', date = ''] = line.slice(1).split('\t');
      continue;
    }
    const [statuses, ...files] = line.split('\t').map((field, i) => (i === 0 ? field : unquoted(field)));
    // A merge's combined status has a letter per parent (`MM`, `AA`); the first reads as a plain one, `R100` as `R`.
    const status = statuses?.[0];
    const name = files.at(-1);
    const path = name === undefined ? undefined : names.get(name);
    const renamed = status === 'R' ? files[0] : undefined;
    // Deleted or renamed away since: the file at that name now is uncommitted, not one this history wrote.
    if (status === 'D' && name !== undefined) gone.push(name);
    if (renamed !== undefined) gone.push(renamed);
    if (!status || status === 'D' || name === undefined || path === undefined) continue;
    const newer = out.get(path);
    out.set(path, {
      created: date,
      modified: newer?.modified ?? date,
      createdBy: commit,
      modifiedBy: newer?.modifiedBy ?? commit,
    });
    if (status === 'A' || renamed !== undefined) gone.push(name);
    if (renamed !== undefined) moved.push([renamed, path]);
  }
  return out;
}

const IDS = String.raw`[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*`;
/** A release's tag, `v1.2.0`, `1.2.0` or `name@1.2.0`, whose version may carry semver's prerelease and build. */
const RELEASE = new RegExp(String.raw`(?:^v?|@)(\d+\.\d+\.\d+(?:-${IDS})?(?:\+${IDS})?)$`);

/** The version in a `git name-rev` answer such as `@scope/pkg@1.2.0~3^2`; null when it names no release. */
export function versionOf(named: string): string | null {
  const tag = named.trim().split(/[~^]/)[0] ?? '';
  return RELEASE.exec(tag)?.[1] ?? null;
}

/** How many commits one `git name-rev` names at most. */
const NAME_REV_BATCH = 500;

/** The characters one `git name-rev` command line may take, under Windows' 32,767. */
const COMMAND_ROOM = 30_000;
/** A commit's room on that line: its 40-character hash and a space. */
const SHA_ARG = 41;

/** The tag names a `git show-ref --tags` answer lists. */
const tagsIn = (showRef: string): string[] =>
  showRef.split('\n').flatMap((line) => {
    const ref = line.split(' ')[1] ?? '';
    return ref.startsWith('refs/tags/') ? [ref.slice('refs/tags/'.length)] : [];
  });

/**
 * The `git name-rev` flags admitting the release tags of the package `name`: `v1.2.0`, `1.2.0` and `name@1.2.0`.
 * Anchored: name-rev also tries a pattern on every tail after a `/`, so `foo@[0-9]*` would take `@scope/foo@2.0.0`.
 * A tag a pattern admits that names no version (`v2-preview`) is excluded, or name-rev could prefer it to a release.
 */
function releaseRefs(name: string | null, tags: readonly string[]): string[] {
  const prefixes = ['v', '', ...(name === null ? [] : [`${name}@`])];
  const admitted = (tag: string) => prefixes.some((prefix) => tag.startsWith(prefix) && /^[0-9]/.test(tag.slice(prefix.length)));
  return [
    ...prefixes.map((prefix) => `--refs=refs/tags/${prefix}[0-9]*`),
    ...tags.filter((tag) => admitted(tag) && versionOf(tag) === null).map((tag) => `--exclude=refs/tags/${tag}`),
  ];
}

/** The repository's top directory, and the vite root's path inside it. */
interface Where {
  top: string;
  prefix: string;
}

/** What one read of the repository found, and the package names it looked releases up by, one per source. */
interface Loaded {
  at: Where;
  packages: readonly (string | null)[];
  history: Record<string, ComponentHistory>;
}

export interface HistoryReader {
  /** The history of each of `sources`, paths relative to the vite root. A file git has never committed has none. */
  read(sources: readonly string[]): Promise<Record<string, ComponentHistory>>;
}

/**
 * Reads component history from git, once per `HEAD` and set of tags: every date comes from a commit and every version
 * from a tag, so nothing changes until one of those does. Outside a repository, or with no git to run, every read
 * answers empty.
 */
export function createHistoryReader(root: string, git: Git = runGit): HistoryReader {
  let cached: { refs: string; sources: string; read: Loaded } | null = null;

  /** The package each of `sources` belongs to, whose name picks the tags its releases are looked for among. */
  const packagesOf = (sources: readonly string[], { top, prefix }: Where): (string | null)[] => {
    const byDir = new Map<string, string | null>();
    return sources.map((source) => {
      const file = resolve(top, prefix, source);
      const dir = dirname(file);
      if (!byDir.has(dir)) byDir.set(dir, packageNameOf(file, top));
      return byDir.get(dir) ?? null;
    });
  };

  async function load(sources: readonly string[], tags: readonly string[]): Promise<Loaded> {
    const [top = '', prefix = ''] = (await git(['rev-parse', '--show-toplevel', '--show-prefix'], root)).split('\n');
    // Read once, for the queries and the cache alike: a package may be renamed while git runs.
    const packages = packagesOf(sources, { top, prefix });
    const packageOf = new Map(sources.map((source, i) => [source, packages[i] ?? null]));
    const inRepo = new Map(sources.map((source) => [posix.normalize(posix.join(prefix, source)), source]));
    // dense-combined lists, for a merge, the files it changed from every parent: a conflict's resolution among them.
    const log = await git(['log', '--name-status', '-M', '--diff-merges=dense-combined', LOG_FORMAT], top);
    const dates = fileDates(log, [...inRepo.keys()]);

    /** Per package, the files it holds: a release is looked for among that package's tags and the unscoped ones. */
    const byPackage = new Map<string | null, string[]>();
    for (const path of dates.keys()) {
      const name = packageOf.get(inRepo.get(path)!) ?? null;
      byPackage.set(name, [...(byPackage.get(name) ?? []), path]);
    }
    const history: Record<string, ComponentHistory> = {};
    for (const [name, paths] of byPackage) {
      const refs = releaseRefs(name, tags);
      const size = Math.max(1, Math.min(NAME_REV_BATCH, Math.floor((COMMAND_ROOM - refs.join(' ').length) / SHA_ARG)));
      const commits = [...new Set(paths.flatMap((path) => [dates.get(path)!.createdBy, dates.get(path)!.modifiedBy]))];
      const named = new Map<string, string>();
      for (let at = 0; at < commits.length; at += size) {
        const batch = commits.slice(at, at + size);
        const names = (await git(['name-rev', '--tags', '--name-only', ...refs, ...batch], top)).split('\n');
        batch.forEach((commit, i) => named.set(commit, names[i] ?? ''));
      }
      for (const path of paths) {
        const { created, modified, createdBy, modifiedBy } = dates.get(path)!;
        setOwn(history, inRepo.get(path)!, {
          created,
          modified,
          introduced: versionOf(named.get(createdBy) ?? ''),
          modifiedIn: versionOf(named.get(modifiedBy) ?? ''),
        });
      }
    }
    return { at: { top, prefix }, packages, history };
  }

  return {
    async read(sources) {
      try {
        // HEAD and every tag by name and target: a release tagged onto a commit already read, or a tag renamed, changes
        // no date but does change a version.
        const refs = (await git(['show-ref', '--head', '--tags'], root)).trim();
        // And each source's package name, read from the working tree: renaming a package changes its release tags.
        const sorted = [...sources].sort();
        const key = JSON.stringify(sorted);
        if (cached?.refs === refs && cached.sources === key) {
          const { at, packages, history } = cached.read;
          const now = packagesOf(sorted, at);
          if (now.every((name, i) => name === packages[i])) return history;
        }
        const read = await load(sorted, tagsIn(refs));
        cached = { refs, sources: key, read };
        return read.history;
      } catch {
        return {};
      }
    },
  };
}
