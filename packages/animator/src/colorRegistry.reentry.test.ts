import { describe, expect, it } from 'vitest';
import { createColorOverrideRegistry } from './colorRegistry';

const red = [1, 0, 0, 1];
const blue = [0, 0, 1, 1];

describe('ColorOverrideRegistry and subscribers that write back', () => {
  it('keeps an override a subscriber installs in reply to clear', () => {
    const r = createColorOverrideRegistry();
    r.target('n', 'fill', 4).commit(red);
    r.set('n', 'fill', red);
    let calls = 0;
    r.subscribe(() => {
      // A theme change: the first notification installs the replacement, whatever it finds.
      if (calls++ === 0) r.set('n', 'fill', blue);
    });
    r.clear('n', 'fill');
    expect(r.get('n', 'fill')).toEqual(blue);
    expect(calls).toBe(2);
  });

  it('keeps what a subscriber paints in reply to clearAll', () => {
    const r = createColorOverrideRegistry();
    r.target('a', 'fill', 4).commit(red);
    r.target('b', 'stroke', 4).commit(red);
    r.set('c', 'fill', red);
    let replied = false;
    let calls = 0;
    r.subscribe(() => {
      calls++;
      if (replied) return;
      replied = true;
      r.set('d', 'fill', blue);
      r.target('e', 'fill', 4).commit(blue);
    });
    r.clearAll();
    expect(r.get('a', 'fill')).toBeUndefined();
    expect(r.get('b', 'stroke')).toBeUndefined();
    expect(r.get('c', 'fill')).toBeUndefined();
    expect(r.get('d', 'fill')).toEqual(blue);
    expect(r.get('e', 'fill')).toEqual(blue);
    expect(calls).toBeGreaterThanOrEqual(1);
  });

  it.each([
    ['clears the node', (r: ReturnType<typeof createColorOverrideRegistry>) => r.clear('n', 'fill')],
    ['releases the node', (r: ReturnType<typeof createColorOverrideRegistry>) => r.release('n', 'fill')],
    ['installs another length', (r: ReturnType<typeof createColorOverrideRegistry>) => { r.target('n', 'fill', 12); }],
  ])('answers a live target of the asked length when a subscriber %s on a resize', (_, reply) => {
    const r = createColorOverrideRegistry();
    r.target('other', 'fill', 8);
    r.target('n', 'fill', 4).commit(red);
    let once = false;
    r.subscribe(() => {
      if (once) return;
      once = true;
      reply(r);
    });
    const target = r.target('n', 'fill', 8);
    expect(target.axisCount).toBe(8);
    target.commit([...blue, ...blue]);
    expect(r.get('n', 'fill')).toEqual([...blue, ...blue]);
    expect(r.target('n', 'fill', 8)).toBe(target);
    expect(r.target('other', 'fill', 8)).not.toBe(target);
  });

  it('resolves a function override that releases the node it paints', () => {
    const r = createColorOverrideRegistry();
    r.target('n', 'fill', 4).commit(red);
    r.set('n', 'fill', (base) => {
      r.release('n', 'fill');
      return base.map(() => 0.5);
    });
    expect(r.resolve('n', 'fill', red, 0)).toEqual([0.5, 0.5, 0.5, 0.5]);
  });
});
