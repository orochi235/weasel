/**
 * The pass ledger: which test files passed in a fleet run, under which fingerprint
 * (`scripts/lib/test-fingerprint.mjs`), so a later run skips a file whose fingerprint already passed.
 *
 * It lives on the controller, the machine that starts fleet runs, as one JSONL file per ISO week under
 * `~/.cache/weasel-test-ledger/weeks/` (`WEASEL_LEDGER_DIR` moves it). Each run prunes the week files
 * last written more than two weeks ago. Only `test:fleet` writes it, and only for a part of the run that
 * held its tree from start to end (`passesToRecord`); a record says every project the file ran under
 * passed, so one pass on record covers the file.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pruneCache } from './prune-cache.mjs';

const KEEP_MS = 14 * 24 * 3600 * 1000;

export const ledgerDir = (env = process.env) => env.WEASEL_LEDGER_DIR || join(homedir(), '.cache', 'weasel-test-ledger');

/** `2026-W48` for a date, by ISO 8601: the week holding the year's first Thursday is week 1. */
export const isoWeek = (date) => {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((day - yearStart) / 86400000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
};

/** The ledger in `dir`: `has(file, fp)` reads it, `record(entries)` appends one run's passes in one write. */
export const openLedger = (dir, { now = new Date() } = {}) => {
  const weeks = join(dir, 'weeks');
  const pruned = pruneCache(weeks, { before: now.getTime() - KEEP_MS });
  const seen = new Set();
  const entries = new Set();
  if (existsSync(weeks)) {
    for (const name of readdirSync(weeks).filter((n) => n.endsWith('.jsonl'))) {
      for (const line of readFileSync(join(weeks, name), 'utf8').split('\n')) {
        if (!line) continue;
        try {
          const { f, p, fp } = JSON.parse(line);
          seen.add(`${f}\0${fp}`);
          entries.add(`${f}\0${p}\0${fp}`);
        } catch {
          // A line cut short by a crash mid-append; the rest stand.
        }
      }
    }
  }
  const has = (file, fp) => seen.has(`${file}\0${fp}`);
  /** Appends each `{ file, project, fp }` not already on record; returns how many it wrote. */
  const record = (passes, { commit }) => {
    const at = now.toISOString();
    const fresh = passes.filter(({ file, project, fp }) => !entries.has(`${file}\0${project}\0${fp}`));
    if (fresh.length === 0) return 0;
    mkdirSync(weeks, { recursive: true });
    const lines = fresh.map(({ file, project, fp }) => JSON.stringify({ f: file, p: project, fp, c: commit, t: at }));
    appendFileSync(join(weeks, `${isoWeek(now)}.jsonl`), `${lines.join('\n')}\n`);
    for (const { file, project, fp } of fresh) {
      seen.add(`${file}\0${fp}`);
      entries.add(`${file}\0${project}\0${fp}`);
    }
    return fresh.length;
  };
  return { has, record, pruned, size: () => seen.size };
};
