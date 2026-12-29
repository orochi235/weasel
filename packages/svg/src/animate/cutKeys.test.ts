import type { ClipKey } from '@weasel-js/animator';
import { describe, expect, it } from 'vitest';
import { keysWithin } from './cutKeys';
import { lerpFor } from './lerpFor';

describe('cutting a discrete animation', () => {
  const switches: [string, ClipKey['value'], ClipKey['value']][] = [
    ['d', 'M0 0L50 0', 'M0 0Q25 20 50 0'],
    ['stroke-dasharray', [4, 2], 'none'],
    ['fill', '#ff0000', 'none'],
    ['visibility', 'hidden', 'visible'],
    ['display', 'none', 'inline'],
    ['display', 0, 1],
  ];

  it.each(switches)('keeps the value shown by %s on both sides of halfway', (prop, from, to) => {
    const blend = (a: ClipKey['value'], b: ClipKey['value'], u: number) => lerpFor(prop, a, b, u);
    const window = (start: number, end: number) => keysWithin([
      { t: start, value: from }, { t: start + 1000, value: to },
    ], end, blend);

    expect(window(0, 250).at(-1)?.value).toEqual(from);
    expect(window(0, 750)).toContainEqual({ t: 500, value: to, easing: { steps: 1 } });
    expect(window(0, 750).at(-1)?.value).toEqual(to);
    expect(window(-250, 750)[0].value).toEqual(from);
    expect(window(-750, 250)[0].value).toEqual(to);
  });

  it('keeps imported discrete display hidden until its actual step', () => {
    const result = keysWithin([{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { steps: 1 } }], 750,
      (a, b, u) => lerpFor('display', a, b, u));
    expect(result.at(-1)?.value).toBe(0);
  });
});
