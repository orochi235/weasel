/**
 * The inline run grammar under grammars drawn at random, and its reader fuzzed with any text: reading never
 * throws, keeps the input's text in order, and reads back what the writer writes for every flag a grammar
 * can spell on its own.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  markdownToRuns, runsToMarkdown, runsToPlainText, toRuns, MARKDOWN_RUN_GRAMMAR, type RunFlag, type RunGrammar, type RunMarker,
  type StyledRun,
} from './runs';
import { mixedText, runs, tally } from './pbt.fixture';

const RUNS = 400;
const FLAGS: readonly RunFlag[] = ['bold', 'italic', 'underline', 'strikethrough', 'overline'];

/** A grammar: one or two delimiters, each with markers of distinct repeats. */
const grammar: fc.Arbitrary<RunGrammar> = fc.uniqueArray(fc.constantFrom('*', '_', '~', '^', '=', '+'), { minLength: 1, maxLength: 2 })
  .chain((delims) => fc.tuple(...delims.map((d) => fc.uniqueArray(fc.integer({ min: 1, max: 3 }), { minLength: 1, maxLength: 3 })
    .chain((repeats) => fc.tuple(...repeats.map((repeat) => fc.subarray([...FLAGS], { minLength: 1, maxLength: 2 })
      .map((flags): RunMarker => ({ delimiter: d, repeat, flags }))))))))
  .map((lists) => ({ markers: lists.flat() }));

const delimitedText = fc.array(fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom('*', '_', '~', '^', '=', '+', '\\', 'a', ' ', '**', '__') },
  { weight: 1, arbitrary: mixedText(2) },
), { maxLength: 8 }).map((a) => a.join(''));

const styledRuns = fc.array(fc.record({
  text: fc.oneof(delimitedText, mixedText(3)),
  flags: fc.subarray([...FLAGS]),
}), { maxLength: 6 }).map((rs) => rs.map(({ text, flags }): StyledRun => {
  const run: StyledRun = { text };
  for (const f of flags) run[f] = true;
  return run;
}));

const onOf = (r: StyledRun): RunFlag[] => FLAGS.filter((f) => r[f]);

/** Every set of flags some run of `g`'s markers leaves on, each marker toggling its own. */
function reachable(g: RunGrammar): RunFlag[][] {
  let sets = new Map<string, RunFlag[]>([['', []]]);
  for (const m of g.markers) {
    const next = new Map(sets);
    for (const s of sets.values()) {
      const on = FLAGS.filter((f) => s.includes(f) !== m.flags.includes(f));
      next.set(on.join('+'), on);
    }
    sets = next;
  }
  return [...sets.values()];
}

/** The most of `on` a run can wear in a grammar that reaches `sets`, gaining no other flag. */
const mostWorn = (on: readonly RunFlag[], sets: readonly RunFlag[][]): number =>
  Math.max(...sets.filter((s) => s.every((f) => on.includes(f))).map((s) => s.length));

/** Whether two markers written back to back on one delimiter read as the pair: the greedy split of their
 *  joined delimiter run toggles the same flags they do. */
function fusesCleanly(g: RunGrammar): boolean {
  const byD = new Map<string, RunMarker[]>();
  for (const m of g.markers) byD.set(m.delimiter, [...(byD.get(m.delimiter) ?? []), m]);
  for (const list of byD.values()) {
    const sorted = [...list].sort((a, b) => b.repeat - a.repeat);
    const toggles = (n: number): string | null => {
      const on = new Set<RunFlag>();
      while (n > 0) {
        const m = sorted.find((x) => x.repeat <= n);
        if (!m) return null;
        for (const f of m.flags) if (on.has(f)) on.delete(f); else on.add(f);
        n -= m.repeat;
      }
      return [...on].sort().join('+');
    };
    for (const a of list) for (const b of list) {
      const want = new Set<RunFlag>();
      for (const f of [...a.flags, ...b.flags]) if (want.has(f)) want.delete(f); else want.add(f);
      if (toggles(a.repeat + b.repeat) !== [...want].sort().join('+')) return false;
    }
  }
  return true;
}

/** The flags each UTF-16 unit of the runs' text has on. */
function perUnit(rs: readonly StyledRun[]): RunFlag[][] {
  return rs.flatMap((r) => Array.from({ length: r.text.length }, () => onOf(r)));
}

describe('run grammar under any grammar, property', () => {
  it('reads back the text and as many of each run\'s flags as markers reach, in any grammar whose markers fuse cleanly', async () => {
    const t = tally();
    await fc.assert(fc.property(grammar.filter(fusesCleanly), styledRuns, (g, rs) => {
      const md = runsToMarkdown(rs, g);
      const back = markdownToRuns(md, g);
      expect(runsToPlainText(back), md).toBe(runsToPlainText(rs));
      const sets = reachable(g);
      const got = perUnit(back);
      const on = perUnit(rs);
      got.forEach((worn, k) => {
        expect(on[k], md).toEqual(expect.arrayContaining(worn));
        expect(worn.length, md).toBe(mostWorn(on[k]!, sets));
      });
      if (new Set(got.map(String)).size > 1) t.count('mixed');
      if (got.some((worn) => worn.length > 0 && !g.markers.some((m) => m.flags.every((f) => worn.includes(f))))) t.count('only by combining');
    }), runs(RUNS));
    t.atLeast('mixed', 80);
    t.atLeast('only by combining', 5);
  });

  it('never reads back a flag a run lacks, in any grammar, and keeps the text', async () => {
    const t = tally();
    await fc.assert(fc.property(grammar, styledRuns, (g, rs) => {
      const md = runsToMarkdown(rs, g);
      const back = markdownToRuns(md, g);
      expect(runsToPlainText(back), md).toBe(runsToPlainText(rs));
      const on = perUnit(rs);
      const got = perUnit(back);
      got.forEach((worn, k) => expect(on[k], md).toEqual(expect.arrayContaining(worn)));
      if (!fusesCleanly(g) && new Set(got.map(String)).size > 1) t.count('ambiguous');
    }), runs(RUNS));
    t.atLeast('ambiguous', 40);
  });

  it('reads any text without throwing, keeping its characters in order', async () => {
    const t = tally();
    await fc.assert(fc.property(fc.oneof(grammar, fc.constant(MARKDOWN_RUN_GRAMMAR)), fc.oneof(delimitedText, fc.string({ unit: 'binary' })), (g, input) => {
      const read = markdownToRuns(input, g);
      const plain = runsToPlainText(read);
      let at = 0;
      for (const ch of plain) {
        at = input.indexOf(ch, at);
        expect(at, `${JSON.stringify(input)} → ${JSON.stringify(plain)}`).toBeGreaterThanOrEqual(0);
        at += ch.length;
      }
      for (const r of read) {
        expect(r.text.length).toBeGreaterThan(0);
        for (const k of Object.keys(r)) expect(k === 'text' || (FLAGS as string[]).includes(k), k).toBe(true);
      }
      if (plain.length < input.length) t.count('consumed');
      expect(toRuns(read)).toBe(read);
    }), runs(RUNS));
    t.atLeast('consumed', 12);
  });

  it('reads text holding no delimiter or backslash as one plain run', async () => {
    await fc.assert(fc.property(grammar, mixedText(8), (g, raw) => {
      const banned = new Set(['\\', ...g.markers.map((m) => m.delimiter)]);
      const text = [...raw].filter((c) => !banned.has(c)).join('');
      expect(markdownToRuns(text, g)).toEqual(text ? [{ text }] : []);
      expect(runsToMarkdown(text ? [{ text }] : [], g)).toBe(text);
    }), runs(RUNS));
  });
});
