import { describe, expect, it } from 'vitest';
import { createElementTarget, type StyledElement } from './elementTarget';

function fakeElement(): StyledElement & { style: Record<string, string> } {
  const style: Record<string, string> = {};
  return {
    style: Object.assign(style, { setProperty: (k: string, v: string) => { style[k] = v; } }),
    animate: () => { throw new Error('not here'); },
  } as never;
}

describe('createElementTarget', () => {
  it('refuses `get` without `set`, and `set` without `get`', () => {
    const element = fakeElement();
    const style = (v: number) => ({ opacity: v });
    // @ts-expect-error -- `get` needs `set`.
    expect(() => createElementTarget({ element, style, get: () => 0 })).toThrow(/together/);
    // @ts-expect-error -- `set` needs `get`, and neither goes with `value`.
    expect(() => createElementTarget({ element, style, value: 0, set: () => {} })).toThrow(/together/);
    // @ts-expect-error -- `value` goes without `get` and `set`.
    expect(() => createElementTarget({ element, style, value: 1, get: () => 0, set: () => {} })).toThrow(/not both/);
    let kept = 0;
    const t = createElementTarget({ element, style, get: () => kept, set: (v) => { kept = v; } });
    t.commit(3);
    expect(kept).toBe(3);
    expect(t.read()).toBe(3);
  });

  it('refuses a sampleRate that is not a positive finite number', () => {
    const element = fakeElement();
    const style = (v: number) => ({ opacity: v });
    for (const sampleRate of [Number.NaN, 0, -30, Number.POSITIVE_INFINITY]) {
      expect(() => createElementTarget({ element, style, value: 0, sampleRate })).toThrow(RangeError);
    }
    expect(() => createElementTarget({ element, style, value: 0, sampleRate: 30 })).not.toThrow();
  });

  it('shows its starting value as it is made', () => {
    const element = fakeElement();
    createElementTarget({ element, value: 0.25, style: (v: number) => ({ opacity: v, '--open': v }) });
    expect(element.style.opacity).toBe('0.25');
    expect(element.style['--open']).toBe('0.25');
    const kept = fakeElement();
    createElementTarget({ element: kept, style: (v: number) => ({ opacity: v }), get: () => 0.5, set: () => {} });
    expect(kept.style.opacity).toBe('0.5');
  });

  it('shows a value committed while nothing moves it', () => {
    const element = fakeElement();
    const t = createElementTarget({ element, value: 0, style: (v: number) => ({ opacity: v }) });
    t.commit(1);
    expect(t.read()).toBe(1);
    expect(element.style.opacity).toBe('1');
  });
});

describe('createElementTarget whose CSS changes properties', () => {
  it('takes a property off the element once a value leaves it out', () => {
    const element = fakeElement();
    const style = (v: number): Record<string, string | number> => (v > 0 ? { transform: `translateX(${v}px)`, '--lit': 1 } : {});
    const t = createElementTarget({ element, value: 4, style });
    expect(element.style.transform).toBe('translateX(4px)');
    expect(element.style['--lit']).toBe('1');
    t.commit(0);
    expect(element.style.transform).toBe('');
    expect(element.style['--lit']).toBe('');
    t.commit(2);
    expect(element.style.transform).toBe('translateX(2px)');
  });
});

describe('createElementTarget whose style inherits a property', () => {
  it('writes it, and keeps it on the element through later writes', () => {
    const element = fakeElement();
    const writes: string[] = [];
    let opacity = '';
    Object.defineProperty(element.style, 'opacity', { get: () => opacity, set: (v: string) => { opacity = v; writes.push(v); } });
    const t = createElementTarget({ element, value: 0.5, style: (v: number) => Object.create({ opacity: v }) as Record<string, number> });
    t.commit(0.75);
    expect(writes).toEqual(['0.5', '0.75']);
  });
});

describe('createElementTarget writing through setProperty', () => {
  it('names every property as CSS does, and removes one with an empty value', () => {
    const props = new Map<string, string>();
    const element: StyledElement = {
      style: { setProperty: (k, v) => { if (v === '') props.delete(k); else props.set(k, v); } },
      animate: () => { throw new Error('not here'); },
    };
    const style = (v: number): Record<string, string | number> => (v > 0
      ? { opacity: v, backgroundColor: 'red', webkitTransform: 'none', MozUserSelect: 'none', msFlex: 1, cssFloat: 'left', '--lit': 1 }
      : { opacity: v });
    const t = createElementTarget({ element, value: 1, style });
    expect(Object.fromEntries(props)).toEqual({
      opacity: '1', 'background-color': 'red', '-webkit-transform': 'none', '-moz-user-select': 'none', '-ms-flex': '1', float: 'left', '--lit': '1',
    });
    t.commit(0);
    expect(Object.fromEntries(props)).toEqual({ opacity: '0' });
  });
});

describe('createElementTarget holding a value that may be undefined', () => {
  const axes = {
    count: 2,
    to: (v: number | undefined): number[] => (v === undefined ? [0, 0] : [1, v]),
    from: (a: ArrayLike<number>): number | undefined => (a[0]! >= 0.5 ? a[1]! : undefined),
  };
  const style = (v: number | undefined) => ({ opacity: v ?? 1 });

  it('takes `value: undefined`, and shows it', () => {
    const element = fakeElement();
    const t = createElementTarget<number | undefined>({ element, value: undefined, axes, style });
    expect(t.read()).toBeUndefined();
    expect(element.style.opacity).toBe('1');
    t.commit(0.25);
    expect(element.style.opacity).toBe('0.25');
  });

  it('still refuses options with no `value` and no `get` and `set`', () => {
    const element = fakeElement();
    // @ts-expect-error -- `value`, or `get` and `set`, is required.
    expect(() => createElementTarget<number | undefined>({ element, axes, style })).toThrow(/give `value`/);
  });
});

describe('createElementTarget given named axes', () => {
  it('answers to those names', () => {
    const element = fakeElement();
    const t = createElementTarget({
      element, value: 1, style: (v: number) => ({ opacity: v }),
      axes: { count: 1, names: ['opacity'], to: (v: number) => [v], from: (a) => a[0]! },
    });
    expect(t.axisIndexes(['opacity'])).toEqual([0]);
    // @ts-expect-error the axis is called opacity
    expect(() => t.axisIndexes(['alpha'])).toThrow();
  });
});
