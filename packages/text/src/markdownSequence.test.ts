import { describe, expect, it } from 'vitest';
import { clustersIn, sequenceOf } from './markdownSequence';

describe('clustersIn', () => {
  it.each(['\u200b', '\u2060', '\ufeff'])('does not count a cluster of only %j, which draws nothing', (mark) => {
    const seq = sequenceOf([{ text: `a${mark}b` }]);
    expect(clustersIn(seq, { run: 0, start: 0, end: 3 })).toBe(2);
  });

  it('counts a visible cluster ending in a zero-width joiner, across runs', () => {
    const seq = sequenceOf([{ text: 'A' }, { text: '\u200d' }]);
    expect(clustersIn(seq, { run: 1, start: 0, end: 1 })).toBe(1);
  });
});
