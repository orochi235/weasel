import { describe, expect, it } from 'vitest';
import { smilKind, smilValue, type SmilKind } from '../smil/smilValues';
import { clipTimingOf, valueText } from './plan';

/** A property of each kind, and raw values of it: every kind is here, so a new one cannot drift unseen. */
const SAMPLES: Record<SmilKind, [prop: string, raws: string[]]> = {
  number: ['stroke-width', ['3', '0.5', '-2']],
  opacity: ['opacity', ['0.25', '50%']],
  pair: ['stdDeviation', ['2', '2 3']],
  list: ['points', ['0 0 10 5']],
  dashes: ['stroke-dasharray', ['none', '4 2', '3']],
  color: ['fill', ['#ff0000', 'rgba(0, 128, 255, 0.5)']],
  path: ['d', ['M0 0L10 0']],
  display: ['display', ['none', 'inline', 'block']],
  string: ['visibility', ['hidden', 'visible']],
};

describe('valueText', () => {
  it('writes each kind of value as smilValue reads it back', () => {
    for (const [kind, [prop, raws]] of Object.entries(SAMPLES) as [SmilKind, [string, string[]]][]) {
      expect(smilKind(prop)).toBe(kind);
      for (const raw of raws) {
        const value = smilValue(kind, raw)!;
        const text = valueText(prop, value);
        expect(text, `${prop}: ${raw}`).not.toBeNull();
        expect(text, `${prop}: ${raw}`).not.toBe('');
        expect(smilValue(kind, text!), `${prop}: ${raw}`).toEqual(value);
      }
    }
  });

  it('writes display 0 as none and any other number as inline, and an empty dash list as none', () => {
    expect(valueText('display', 0)).toBe('none');
    expect(valueText('display', 1)).toBe('inline');
    expect(valueText('stroke-dasharray', [])).toBe('none');
  });
});

it('exports zero requested loops as one pass', () => {
  expect(clipTimingOf({ version: 1, duration: 1000, tracks: [], loop: 0 }).passes).toBe(1);
});
