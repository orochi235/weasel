import { describe, it, expect } from 'vitest';
import { resolveExplicit } from './explicit';
import { buildSequences } from './sequences';
import type { BidiClass } from './types';

const C = (s: string): BidiClass[] => s.split(' ') as BidiClass[];
const seqs = (s: string, p: 0 | 1 = 0) =>
  buildSequences(resolveExplicit(C(s), p));

describe('BD13 — isolating run sequences', () => {
  it('makes one sequence of uniform text', () => {
    const r = seqs('L L L');
    expect(r).toHaveLength(1);
    expect(r[0].indices).toEqual([0, 1, 2]);
  });

  it('splits at a level change', () => {
    // 'L RLE R PDF L' — the embedding codes are removed, leaving levels 0,1,0.
    const r = seqs('L RLE R PDF L');
    expect(r.map((s) => s.indices)).toEqual([[0], [2], [4]]);
  });

  it('joins a run ending in an isolate initiator to its matching PDI run', () => {
    // The outside text is one sequence across the isolate; the inside is its
    // own. This is the whole point of BD13 — an isolate does not break the
    // sequence around it the way an embedding does.
    const r = seqs('L RLI R PDI L');
    expect(r.map((s) => s.indices)).toEqual([[0, 1, 3, 4], [2]]);
  });

  it('does not join across an unmatched initiator', () => {
    const r = seqs('L RLI R R');
    expect(r.map((s) => s.indices)).toEqual([[0, 1], [2, 3]]);
  });
});

describe('X10 — sos and eos', () => {
  it('takes the paragraph level at both ends of a lone sequence', () => {
    const [s] = seqs('L L');
    expect(s.sos).toBe('L');
    expect(s.eos).toBe('L');
  });

  it('reports R at both ends inside an odd paragraph', () => {
    const [s] = seqs('R R', 1);
    expect(s.sos).toBe('R');
    expect(s.eos).toBe('R');
  });

  it('compares against the neighbouring run, taking the higher level', () => {
    // The level-1 run sits between two level-0 runs, so both its boundaries
    // compare 1 against 0 and take the higher — odd, therefore R.
    const r = seqs('L RLE R PDF L');
    const inner = r.find((s) => s.level === 1)!;
    expect(inner.sos).toBe('R');
    expect(inner.eos).toBe('R');
  });

  it('uses the paragraph level for eos when an isolate is unmatched', () => {
    // The rule is about the sequence *ending with* the unmatched initiator —
    // here the outer one. Without it, eos would compare against the raised
    // text inside the isolate and come back R.
    const r = seqs('L RLI R R');
    const outer = r.find((s) => s.level === 0)!;
    expect(outer.eos).toBe('L');
  });

  it('still ends the isolate contents against the paragraph', () => {
    // The inner sequence does not end in an initiator, so it takes the level
    // after it — nothing follows, so the paragraph level — and the higher of
    // that and its own level is odd.
    const r = seqs('L RLI R R');
    expect(r.find((s) => s.level === 1)!.eos).toBe('R');
  });

  it('builds a sequence from a level run of a million characters', () => {
    const r = buildSequences(resolveExplicit(new Array<BidiClass>(1_000_000).fill('L'), 0));
    expect(r).toHaveLength(1);
    expect(r[0].indices).toHaveLength(1_000_000);
  });
});

describe('P1 — a paragraph separator ends its sequences', () => {
  it('starts a new sequence after a B, against the paragraph level', () => {
    // Every character sits at level 1, so one level run would cross the B.
    const r = seqs('R B ON R', 1);
    expect(r.map((s) => s.indices)).toEqual([[0, 1], [2, 3]]);
    expect(r[0].eos).toBe('R');
    expect(r[1].sos).toBe('R');
  });

  it('takes sos from the paragraph, not from an embedding before the B', () => {
    const r = seqs('RLE L B L', 0);
    const after = r.find((s) => s.indices[0] === 3)!;
    expect(after.sos).toBe('L');
  });
});

describe('isolate topology under an override', () => {
  // An override rewrites an isolate initiator's and its PDI's own classes to
  // L or R; the sequence still joins across the isolate as X5a–X6a paired it.
  it('joins across a matched isolate under LRO', () => {
    const r = seqs('LRO L RLI R PDI L PDF');
    expect(r.map((s) => s.indices)).toEqual([[1, 2, 4, 5], [3]]);
  });

  it('joins across a matched isolate under RLO', () => {
    const r = seqs('RLO L RLI R PDI L PDF');
    expect(r.map((s) => s.indices)).toEqual([[1, 2, 4, 5], [3]]);
  });

  it('ends an unmatched initiator under an override against the paragraph', () => {
    const r = seqs('LRO L RLI R R');
    const outer = r.find((s) => s.level === 2)!;
    expect(outer.indices).toEqual([1, 2]);
    expect(outer.eos).toBe('L');
  });
});
