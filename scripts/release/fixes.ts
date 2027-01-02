/**
 * Plain fixes: changes that correct a defect and do nothing else a reader must act on. They are listed on the site's
 * Releases page alone, and each package's `CHANGELOG.md` counts its own. A new one is a line in its commit's message,
 *
 *     Fix-note: The pencil draws a stroke that starts over a shape.
 *
 * and it has no changeset. `version-packages` gathers the notes since the last release, and those already in
 * `scripts/release/fixes/unreleased.json`, into that folder's `<version>.json`. Guide: `docs/releasing.md`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { UNRELEASED } from '../../apps/shared/releases.ts';
import type { EntryMeta } from './entry-marker.ts';
import { workspaceNameOf, workspaceOf } from '../lib/package-dirs.mjs';

export const FIXES_DIR = 'scripts/release/fixes';
/** The Releases page, open at `version`. */
const releasesPage = (version: string) => `https://orochi235.github.io/weasel/?v=${version}#__releases`;

export interface FixNote {
  /** Its commit's short hash, or the name of the changeset it was written as. */
  id: string;
  /** Unscoped package names, alphabetical. */
  packages: string[];
  text: string;
  /** How far up the fixes it sorts; left out where 0. */
  rank?: number;
}

/** Whether an entry goes to the Releases page alone. One picked as a highlight stays an entry of its changelogs. */
export function isPlainFix(meta: EntryMeta): boolean {
  return meta.tags.length === 1 && meta.tags[0] === 'fix' && !meta.pick;
}

const NOTED = ['--no-merges', '--grep=^Fix-note:', '--name-only', '--format=%x00%h%x01%H%x01%(trailers:key=Fix-note,valueonly,unfold,separator=%x02)%x01'];
const REVERTS = ['--no-merges', '--grep=^This reverts commit [0-9a-f]\\{7,40\\}', '--format=%B'];

/** Every fix the next release makes: those noted in commits, then those its file already holds. */
export function readPendingFixes(root: string): FixNote[] {
  return [...readFixNotes(root), ...readFixesFile(root, UNRELEASED)];
}

/** The fixes noted in commits since the last release, newest first, without those since reverted. None outside a git checkout. */
export function readFixNotes(root: string): FixNote[] {
  if (!existsSync(join(root, '.git'))) return [];
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  // The commit that last set the version, since a checkout need not have the release's tag.
  const released = git('log', '-1', '--format=%H', '-G^  "version"', '--', 'packages/core/package.json').trim();
  const since = released ? `${released}..HEAD` : 'HEAD';
  return fixNotesFrom(git('log', ...NOTED, since), git('log', ...REVERTS, since));
}

/** `readFixNotes` over what git printed. */
export function fixNotesFrom(noted: string, reverts: string): FixNote[] {
  const reverted = [...reverts.matchAll(/^This reverts commit ([0-9a-f]{7,40})/gm)].map((m) => m[1]);
  return noted.split('\0').slice(1).flatMap((commit) => {
    const [short, sha, notes, files] = commit.split('\x01');
    if (reverted.some((r) => sha.startsWith(r))) return [];
    const packages = packagesOf(files.split('\n').filter(Boolean));
    return notes.split('\x02').map((n) => n.trim()).filter(Boolean)
      .map((text, i) => ({ id: i === 0 ? short : `${short}-${i + 1}`, packages, text }));
  });
}

const UNSHIPPED = /\.(test|stories|fixture|bench)\.|\/(__tests__|test|testing|stories|examples)\/|\.md$/;

/** The packages whose shipped source `files` change, or those they touch at all where that is none. */
function packagesOf(files: readonly string[]): string[] {
  const inPackages = files.filter((f) => f.startsWith('packages/') && workspaceOf(f));
  const shipped = inPackages.filter((f) => !UNSHIPPED.test(f));
  return [...new Set((shipped.length ? shipped : inPackages).map((f) => workspaceNameOf(f)!))].sort();
}

/** The plain fixes of each released version. */
export function readReleasedFixes(root: string): Map<string, FixNote[]> {
  const dir = resolve(root, FIXES_DIR);
  if (!existsSync(dir)) return new Map();
  const versions = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -'.json'.length));
  return new Map(versions.filter((v) => v !== UNRELEASED.toLowerCase()).map((v) => [v, readFixesFile(root, v)]));
}

const fixesPath = (root: string, version: string) => resolve(root, FIXES_DIR, `${version.toLowerCase()}.json`);

export function readFixesFile(root: string, version: string): FixNote[] {
  const path = fixesPath(root, version);
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as FixNote[]) : [];
}

/** Writes a release's file of fixes, a note to a line so that git can merge and compare them. */
export function writeFixesFile(root: string, version: string, notes: readonly FixNote[]): void {
  mkdirSync(resolve(root, FIXES_DIR), { recursive: true });
  const lines = notes.map((n) => `  ${JSON.stringify(n)}`).join(',\n');
  writeFileSync(fixesPath(root, version), notes.length ? `[\n${lines}\n]\n` : '[]\n');
}

/** What changesets writes for a package with no entry of its own. */
const NO_CHANGES = 'No changes in this release.\n';

/** `changelog` with a line under `version`'s heading that counts its `count` plain fixes and says where they are listed. */
export function withFixCount(changelog: string, version: string, count: number): string {
  if (count === 0) return changelog;
  const heading = `\n## ${version}\n`;
  const at = changelog.indexOf(heading);
  if (at < 0) throw new Error(`no "${heading.trim()}" heading to count its fixes under`);
  const rest = changelog.slice(at + heading.length).trimStart();
  const line = `${count} fix${count === 1 ? '' : 'es'}, listed on the [Releases page](${releasesPage(version)}).`;
  return `${changelog.slice(0, at)}${heading}\n${line}\n\n${rest.startsWith(NO_CHANGES) ? rest.slice(NO_CHANGES.length).trimStart() : rest}`;
}
