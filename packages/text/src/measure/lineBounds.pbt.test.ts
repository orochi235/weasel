/** `textLineBounds` holds every line box `textLineBoxes` lays out, whatever the text. */
import { beforeAll, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Rect } from '@weasel-js/geom';
import { textLineBoxes } from './lineBoxes';
import { textLineBounds } from './lineBounds';
import type { TextPose } from '../pose';
import type { StyledRun } from '../runs';
import { cutInto, fixtureText, mixedText, registerPropertyFont, runs, tally, timeoutFor } from '../pbt.fixture';

const RUNS = 600;

beforeAll(registerPropertyFont);

const words = fc.array(fc.oneof(
  { weight: 6, arbitrary: fc.stringMatching(/^[A-Za-z0-9,.!-]{1,14}$/) },
  { weight: 1, arbitrary: fc.constantFrom('\n', '漢字日か', 'averyveryverylongunbrokenword', '--', '  ') },
), { maxLength: 40 }).map((w) => w.join(' '));

const size = fc.oneof(fc.double({ min: 4, max: 60, noNaN: true }), fc.integer({ min: 4, max: 60 }).map((px) => ({ px })));
const pose = fc.record({
  text: fc.oneof({ weight: 4, arbitrary: words }, { weight: 2, arbitrary: mixedText(16) }, { weight: 1, arbitrary: fixtureText }),
  width: fc.integer({ min: 0, max: 600 }),
  height: fc.integer({ min: 0, max: 300 }),
  verticalAlign: fc.constantFrom<TextPose['verticalAlign']>('top', 'center', 'bottom', undefined),
  fit: fc.constantFrom<TextPose['fit']>('none', 'none', 'shrink'),
  style: fc.record({
    fontFamily: fc.constantFrom('inter', 'inter', 'inter', 'unregistered'),
    fontSize: size,
    wrap: fc.boolean(),
    align: fc.constantFrom('left' as const, 'center' as const, 'right' as const, 'start' as const, 'end' as const, 'justify' as const),
    lineHeight: fc.double({ min: 0.4, max: 2.5, noNaN: true }),
    letterSpacing: fc.constantFrom(0, 0, 3, -2, { px: 2 }),
    tabSize: fc.constantFrom(8, 2, 20),
    textTransform: fc.constantFrom('none' as const, 'none' as const, 'none' as const, 'uppercase' as const),
  }),
  cuts: fc.option(fc.array(fc.record({ at: fc.nat(60), run: fc.record({ fontSize: size, bold: fc.boolean() }, { requiredKeys: [] }) }), { minLength: 1, maxLength: 3 }), { freq: 2 }),
}).map(({ cuts, ...rest }): TextPose => {
  const out: TextPose = { x: -30, y: 12, ...rest };
  if (cuts) out.runs = cutInto(rest.text, cuts.map((c) => c.at)).map((text, i): StyledRun => ({ text, ...cuts[i % cuts.length]!.run }));
  return out;
});

const holds = (outer: Rect, inner: Rect): boolean => {
  const e = 1e-6 * (1 + Math.abs(outer.width) + Math.abs(outer.height));
  return inner.x >= outer.x - e && inner.y >= outer.y - e
    && inner.x + inner.width <= outer.x + outer.width + e && inner.y + inner.height <= outer.y + outer.height + e;
};

describe('the bounds of a text found without laying it out', () => {
  it('hold every line box', async () => {
    const t = tally();
    await fc.assert(fc.property(pose, fc.constantFrom(1, 0.5, 3), (p, scale) => {
      const boxes = textLineBoxes(p, { scale });
      const bound = textLineBounds(p, scale);
      t.count(bound ? (p.style!.wrap ? 'wrapped' : 'one line a break') : 'no cheap bound');
      for (const b of boxes) {
        if (bound) expect(holds(bound, b), `bound ${JSON.stringify(bound)} box ${JSON.stringify(b)}`).toBe(true);
      }
    }), runs(RUNS));
    for (const what of ['wrapped', 'one line a break', 'no cheap bound']) t.atLeast(what, 60);
  }, timeoutFor(RUNS, 20));
});
