import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseChangesetFile } from '@changesets/parse';
import { marked } from 'marked';
import { type ChangelogEntry, compareEntries, type Release, type Tag, UNRELEASED } from '../../apps/shared/releases.ts';
import { readMarker } from './entry-marker.ts';
import { isChangesetFile } from './bumps.mjs';
import { type FixNote, readPendingFixes, readReleasedFixes } from './fixes.ts';
import { splitSummary } from './summary.ts';
import { packageDir, packageDirs } from '../lib/package-dirs.mjs';

/** One package's changelog, as the pure parser wants it. */
export interface ChangelogSource {
  /** Unscoped package directory name, used as the chip label. */
  pkg: string;
  text: string;
}

/** Tags and rank for entries published before markers existed, keyed by changeset hash. */
export type HistoryMeta = Record<string, { tags: Tag[]; rank: number }>;

export const HISTORY_META = 'scripts/release/history-meta.json';

/** Every release, newest first, with pending changesets leading as Unreleased. */
export function readReleases(root: string): Release[] {
  const sources: ChangelogSource[] = [];
  for (const { name, dir } of packageDirs(root)) {
    const file = resolve(dir, 'CHANGELOG.md');
    if (existsSync(file)) sources.push({ pkg: name, text: readFileSync(file, 'utf8') });
  }

  const historyFile = resolve(root, HISTORY_META);
  const history: HistoryMeta = existsSync(historyFile) ? JSON.parse(readFileSync(historyFile, 'utf8')) : {};
  const releases = releasesFromChangelogs(sources, history);
  const dates = new Map<string, Map<string, string>>();
  for (const release of releases) {
    const heading = new RegExp(`^## ${release.version.replace(/\./g, '\\.')}$`, 'm');
    const source = sources.find((s) => heading.test(s.text));
    if (!source) continue;
    if (!dates.has(source.pkg)) dates.set(source.pkg, headingDates(changelogLog(source.pkg, root)));
    release.date = dates.get(source.pkg)?.get(release.version);
  }

  const fixes = readReleasedFixes(root);
  for (const release of releases) release.entries = withFixes(release.entries, fixes.get(release.version));

  const pending = withFixes(readPendingChangesets(root)?.entries, readPendingFixes(root));
  return pending.length ? [{ version: UNRELEASED, entries: pending }, ...releases] : releases;
}

/** `entries` with the plain fixes its changelogs only count, in order. */
export function withFixes(entries: readonly ChangelogEntry[] = [], notes: readonly FixNote[] = []): ChangelogEntry[] {
  if (notes.length === 0) return [...entries];
  const fixes = notes.map(({ id, packages, text, rank = 0 }): ChangelogEntry => {
    const [title, rest] = splitSummary(text);
    return { id, packages, titleHtml: renderInline(title), bodyHtml: renderBlock(rest), tags: ['fix'], rank, pick: false };
  });
  return [...entries, ...fixes].sort(compareEntries);
}

/**
 * Merge per-package changelogs into one release history, newest first. Pure —
 * the plugin supplies the file contents and stamps dates afterwards.
 */
export function releasesFromChangelogs(
  sources: readonly ChangelogSource[],
  history: HistoryMeta = {},
): Release[] {
  const byVersion = new Map<string, Map<string, ChangelogEntry>>();
  // One commit can add several changesets, so an entry is its hash and its text: the same pair in
  // two packages' changelogs is one change to both. The first of a hash keeps the bare hash as id.
  const perHash = new Map<string, number>();

  for (const source of sources) {
    for (const raw of parseChangelog(source.text, source.pkg)) {
      let entries = byVersion.get(raw.version);
      if (!entries) byVersion.set(raw.version, (entries = new Map()));

      const key = `${raw.id}\0${raw.body}`;
      const existing = entries.get(key);
      if (existing) {
        if (!existing.packages.includes(raw.pkg)) existing.packages.push(raw.pkg);
        continue;
      }
      const seen = perHash.get(`${raw.version}\0${raw.id}`) ?? 0;
      perHash.set(`${raw.version}\0${raw.id}`, seen + 1);
      const id = seen === 0 ? raw.id : `${raw.id}-${seen + 1}`;
      entries.set(key, makeEntry(id, raw.pkg, raw.body, history[raw.id]));
    }
  }

  // A prerelease is a step toward its release, so once that release is out it reads as part of it.
  for (const [version, entries] of [...byVersion]) {
    const release = byVersion.get(version.split('-')[0]);
    if (version.includes('-') && release) {
      for (const [id, entry] of entries) if (!release.has(id)) release.set(id, entry);
      byVersion.delete(version);
    }
  }

  const releases: Release[] = [];
  for (const [version, entries] of byVersion) {
    releases.push({ version, entries: finishEntries(entries) });
  }
  return releases.sort((a, b) => compareVersions(b.version, a.version));
}

/**
 * The pending changesets, as a leading "Unreleased" pseudo-release, or null
 * when `.changeset/` holds nothing but its own config.
 */
export function readPendingChangesets(root: string): Release | null {
  const dir = resolve(root, '.changeset');
  if (!existsSync(dir)) return null;

  const entries = new Map<string, ChangelogEntry>();
  for (const file of readdirSync(dir)) {
    if (!isChangesetFile(file)) continue;
    const parsed = parseChangeset(readFileSync(resolve(dir, file), 'utf8'));
    if (!parsed) continue;
    const id = file.replace(/\.md$/, '');
    const entry = makeEntry(id, parsed.packages[0] ?? '', parsed.body);
    entry.packages = parsed.packages;
    entries.set(id, entry);
  }
  if (entries.size === 0) return null;
  return { version: UNRELEASED, entries: finishEntries(entries) };
}

/**
 * A single `.changeset/*.md`, read by changesets' own parser: the packages it bumps and the highest
 * level among them, then the entry prose. Null for a file changesets cannot read, or one with no prose.
 */
export function parseChangeset(
  text: string,
): { packages: string[]; level: 'major' | 'minor' | 'patch'; body: string } | null {
  let parsed: ReturnType<typeof parseChangesetFile>;
  try {
    parsed = parseChangesetFile(text);
  } catch {
    return null;
  }
  const bumps = parsed.releases.filter((r) => r.type !== 'none');
  const level = (['major', 'minor'] as const).find((l) => bumps.some((r) => r.type === l)) ?? 'patch';
  if (!parsed.summary) return null;
  return { packages: bumps.map((r) => unscope(r.name)), level, body: parsed.summary };
}

/** Every line names a package version (`@weasel-js/geom@1.7.3`) and nothing else. */
function isVersionList(body: string): boolean {
  return body.split('\n').every((line) => /^(-\s+)?@[\w-]+\/[\w.-]+@\S+$/.test(line.trim()));
}

/** `@weasel-js/core` → `core`. */
function unscope(name: string): string {
  return name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name;
}

function makeEntry(
  id: string,
  pkg: string,
  body: string,
  fallback?: { tags: Tag[]; rank: number },
): ChangelogEntry {
  const marker = readMarker(body);
  const meta = marker.ok ? marker.meta : { tags: fallback?.tags ?? [], rank: fallback?.rank ?? 0, pick: false };
  const [summary, rest] = splitSummary(marker.body);
  return {
    id,
    packages: pkg ? [pkg] : [],
    titleHtml: renderInline(summary),
    bodyHtml: renderBlock(rest),
    tags: meta.tags,
    rank: meta.rank,
    pick: meta.pick,
  };
}

/** Sort each entry's packages, then order entries by group, rank and breadth. */
function finishEntries(entries: Map<string, ChangelogEntry>): ChangelogEntry[] {
  for (const entry of entries.values()) entry.packages.sort();
  return [...entries.values()].sort(compareEntries);
}

interface RawEntry {
  id: string;
  pkg: string;
  version: string;
  body: string;
}

/**
 * Pull `## <version>` / `### <Level> Changes` / `- ` bullets out of one
 * changesets-authored CHANGELOG. Continuation lines are indented two spaces;
 * the dedent has to happen before markdown sees them or every multi-line
 * entry renders as an indented code block.
 */
function parseChangelog(text: string, pkg: string): RawEntry[] {
  const out: RawEntry[] = [];
  let version: string | null = null;
  let bullet: string[] | null = null;

  const flush = () => {
    if (!bullet || !version) return (bullet = null), undefined;
    const body = dedent(bullet).join('\n').trim();
    bullet = null;
    if (!body || /^Updated dependencies\b/.test(body) || isVersionList(body)) return;
    const hash = /^([0-9a-f]{7,40}):\s*/.exec(body);
    out.push({
      id: hash ? hash[1] : `${pkg}-${version}-${out.length}`,
      pkg,
      version,
      body: hash ? body.slice(hash[0].length) : body,
    });
  };

  for (const line of text.split('\n')) {
    const versionHeading = /^## +(\d\S*)\s*$/.exec(line);
    if (versionHeading) {
      flush();
      version = versionHeading[1];
      continue;
    }
    if (/^### +(Major|Minor|Patch) Changes\s*$/.test(line)) {
      flush();
      continue;
    }
    if (/^- /.test(line)) {
      flush();
      bullet = [line.slice(2)];
      continue;
    }
    // Blank lines and indented continuations belong to the open bullet.
    if (bullet && (line.trim() === '' || /^\s{2,}/.test(line))) bullet.push(line);
    else if (bullet) flush();
  }
  flush();
  return out;
}

/** Strip the two-space continuation indent, leaving nested markdown
 *  (sub-lists, fences, tables) at its own relative depth. */
function dedent(lines: string[]): string[] {
  return lines.map((line, i) => (i === 0 ? line : line.replace(/^ {2}/, '')));
}

function renderInline(markdown: string): string {
  if (!markdown) return '';
  return marked.parseInline(markdown, { async: false });
}

function renderBlock(markdown: string): string {
  if (!markdown) return '';
  return marked.parse(markdown, { async: false, gfm: true });
}

/**
 * A package changelog's history, oldest commit first, as added and removed lines. One pass per
 * changelog: a `git log -G` per version took the site's test run past a timeout on a busy node.
 */
function changelogLog(pkg: string, cwd: string): string {
  try {
    // Both paths of a package that moved into a family, so git reads the move as a rename and not as every line added.
    const paths = [...new Set([`packages/${pkg}`, relative(cwd, packageDir(pkg, cwd))])].map((dir) => `"${dir}/CHANGELOG.md"`);
    return execSync(`git log --reverse --format=%x00%aI -M -p --unified=0 -- ${paths.join(' ')}`, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 1 << 28,
    });
  } catch {
    return '';
  }
}

/**
 * When each version's heading first appeared in `log` (from `changelogLog`). Changesets records no
 * dates, so the `chore: version packages` commit that wrote the heading is the release.
 */
export function headingDates(log: string): Map<string, string> {
  const dates = new Map<string, string>();
  for (const commit of log.split('\0').slice(1)) {
    const [date, ...lines] = commit.split('\n');
    for (const line of lines) {
      const version = /^\+## (\S+)$/.exec(line)?.[1];
      if (version && !dates.has(version)) dates.set(version, date);
    }
  }
  return dates;
}

export function compareVersions(a: string, b: string): number {
  const [coreA, preA] = splitPrerelease(a);
  const [coreB, preB] = splitPrerelease(b);
  const core = compareIdentifiers(coreA, coreB);
  if (core) return core;
  if (preA === undefined || preB === undefined) {
    return preA === preB ? 0 : preA === undefined ? 1 : -1;
  }
  return compareIdentifiers(preA, preB);
}

function splitPrerelease(version: string): [string[], string[] | undefined] {
  const dash = version.indexOf('-');
  if (dash < 0) return [version.split('.'), undefined];
  return [version.slice(0, dash).split('.'), version.slice(dash + 1).split('.')];
}

function compareIdentifiers(pa: string[], pb: string[]): number {
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if (pa[i] === undefined) return -1;
    if (pb[i] === undefined) return 1;
    const na = Number(pa[i]);
    const nb = Number(pb[i]);
    if (Number.isNaN(na) || Number.isNaN(nb)) {
      const cmp = pa[i].localeCompare(pb[i]);
      if (cmp) return cmp;
      continue;
    }
    if (na !== nb) return na - nb;
  }
  return 0;
}
