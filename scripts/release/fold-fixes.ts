/**
 * `npm run release:fold-fixes`: move each pending changeset that is a plain fix into
 * `scripts/release/fixes/unreleased.json`, where the Releases page and the next release read it.
 */
import { rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseChangesetFile } from '@changesets/parse';
import { UNRELEASED } from '../../apps/shared/releases.ts';
import { cli } from '../lib/help.mjs';
import { readMarker } from './entry-marker.ts';
import { type FixNote, isPlainFix, readFixesFile, writeFixesFile } from './fixes.ts';
import { DIR, type Pending, readPending } from './pick.ts';

function noteOf({ file, text, summary, meta }: Pending): FixNote {
  const releases = parseChangesetFile(text).releases.filter((r) => r.type !== 'none');
  return {
    id: file.replace(/\.md$/, ''),
    packages: releases.map((r) => r.name.replace(/^@[^/]+\//, '')).sort(),
    text: readMarker(summary).body,
    ...(meta.rank ? { rank: meta.rank } : {}),
  };
}

/** Folds the plain fixes of the changeset folder `dir` into its repository's file, by id, and says how many. */
export function foldFixes(dir: string): number {
  const plain = readPending(dir).pending.filter((p) => isPlainFix(p.meta));
  if (plain.length === 0) return 0;
  const root = dirname(dir);
  const notes = new Map(readFixesFile(root, UNRELEASED).map((n) => [n.id, n]));
  for (const p of plain) notes.set(p.file.replace(/\.md$/, ''), noteOf(p));
  writeFixesFile(root, UNRELEASED, [...notes.values()].sort((a, b) => (a.id < b.id ? -1 : 1)));
  for (const p of plain) rmSync(join(dir, p.file));
  return plain.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  cli(import.meta.url, { summary: 'Moves each pending changeset that is a plain fix into scripts/release/fixes/unreleased.json.' });
  console.log(`[changesets] ${foldFixes(DIR)} plain fix(es) moved to scripts/release/fixes/unreleased.json.`);
}
