import { describe, expect, it } from 'vitest';
import { createHistory } from '@weasel-js/history';
import { swapOp } from './document';
import { mapSwaps } from './swaps';

interface Doc { n: number }

describe('mapSwaps', () => {
  const [a, b, c]: Doc[] = [{ n: 0 }, { n: 1 }, { n: 2 }];
  const history = createHistory(null);
  history.applyOps([swapOp(a, b, () => {})], 'edit schema');
  history.applyOps([swapOp(b, c, () => {})], 'edit schema');
  history.undo();
  const stacks = history.serialize();

  it('puts both values of every step through the function, back and forward', () => {
    const mapped = mapSwaps(stacks, (doc: Doc) => doc.n);
    expect(mapped.undoStack.map((e) => e.forwardOps[0]!.args)).toEqual([{ before: 0, after: 1 }]);
    expect(mapped.undoStack.map((e) => e.baseOps[0]!.args)).toEqual([{ before: 0, after: 1 }]);
    expect(mapped.redoStack.map((e) => e.forwardOps[0]!.args)).toEqual([{ before: 1, after: 2 }]);
    expect(mapped.redoStack.map((e) => e.baseOps[0]!.args)).toEqual([{ before: 1, after: 2 }]);
  });

  it('keeps everything else of the stacks and leaves the ones it was given alone', () => {
    const mapped = mapSwaps(stacks, (doc: Doc) => doc);
    expect(mapped).toEqual(stacks);
    expect(mapped).not.toBe(stacks);
    mapSwaps(stacks, (doc: Doc) => doc.n);
    expect(stacks.undoStack[0]!.forwardOps[0]!.args).toEqual({ before: a, after: b });
  });

  it('puts the steps of a saved branch through the function too', () => {
    const branched = { ...stacks, branches: [{ at: 1, entries: stacks.redoStack }] };
    const mapped = mapSwaps(branched, (doc: Doc) => doc.n);
    expect(mapped.branches!.map((br) => br.entries.map((e) => [e.forwardOps[0]!.args, e.baseOps[0]!.args]))).toEqual([
      [[{ before: 1, after: 2 }, { before: 1, after: 2 }]],
    ]);
    expect(mapped.branches![0]!.at).toBe(1);
  });
});
