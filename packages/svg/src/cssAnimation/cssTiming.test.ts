import { describe, expect, it } from 'vitest';
import { resolveKeyEasing } from '@weasel-js/animator';
import { cssEasing, reversedEasing } from './cssTiming';
import { animationsOf } from './cssAnimationList';

describe('cssEasing', () => {
  it('carries steps() jumping at both ends or neither', () => {
    expect(cssEasing('steps(4, jump-both)')).toEqual({ steps: 4, jump: 'both' });
    expect(cssEasing('steps(4, jump-none)')).toEqual({ steps: 4, jump: 'none' });
    expect(cssEasing('steps(1, jump-none)')).toBeNull();
    expect(cssEasing('steps(2, sideways)')).toBeNull();
  });

  it('plays steps(4, jump-both) and steps(3, jump-none) as a browser does', () => {
    const both = resolveKeyEasing({ steps: 4, jump: 'both' });
    expect([0, 0.1, 0.3, 0.6, 0.9, 1].map(both)).toEqual([0.2, 0.2, 0.4, 0.6, 0.8, 1]);
    const none = resolveKeyEasing({ steps: 3, jump: 'none' });
    expect([0, 0.3, 0.5, 0.9, 1].map(none)).toEqual([0, 0, 0.5, 1, 1]);
  });

  it('carries linear() stops with zero, one or two percentages', () => {
    expect(cssEasing('linear(0, 0.25 75%, 1 90% 100%)')).toEqual({ linear: [0, [0.25, 0.75], [1, 0.9, 1]] });
    expect(cssEasing('linear(0, 50% 0.8, 1)')).toEqual({ linear: [0, [0.8, 0.5], 1] });
    expect(cssEasing('linear(0)')).toBeNull();
    expect(cssEasing('linear(0, 1 2 3)')).toBeNull();
  });

  it('plays linear() as a browser does', () => {
    const f = resolveKeyEasing(cssEasing('linear(0, 0.25 75%, 1)')!);
    expect(f(0.375)).toBeCloseTo(0.125, 12);
    expect(f(0.875)).toBeCloseTo(0.625, 12);
  });
});

describe('reversedEasing', () => {
  it('swaps a step\'s jump between start and end, and keeps both and none', () => {
    expect(reversedEasing({ steps: 3, jump: 'start' })).toEqual({ steps: 3, jump: 'end' });
    expect(reversedEasing({ steps: 3 })).toEqual({ steps: 3, jump: 'start' });
    expect(reversedEasing({ steps: 3, jump: 'both' })).toEqual({ steps: 3, jump: 'both' });
    expect(reversedEasing({ steps: 3, jump: 'none' })).toEqual({ steps: 3, jump: 'none' });
  });

  it('runs a linear() curve backward: f\'(u) = 1 − f(1 − u)', () => {
    const e = cssEasing('linear(0, 0.25 75%, 0.4 80% 90%, 1)')!;
    const f = resolveKeyEasing(e);
    const g = resolveKeyEasing(reversedEasing(e)!);
    for (const u of [0, 0.05, 0.15, 0.3, 0.5, 0.77, 0.95, 1]) expect(g(u)).toBeCloseTo(1 - f(1 - u), 12);
  });

  it('places unset inputs evenly before reversing them', () => {
    const e = cssEasing('linear(0, 0.1, 0.5 50%, 0.7, 0.9, 1)')!;
    const f = resolveKeyEasing(e);
    const g = resolveKeyEasing(reversedEasing(e)!);
    for (const u of [0.1, 0.25, 0.4, 0.6, 0.8]) expect(g(u)).toBeCloseTo(1 - f(1 - u), 12);
  });
});

describe('animationsOf', () => {
  const animationsFor = (css: string) => {
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg"><style>#r { ${css} }</style><rect id="r"/></svg>`, 'image/svg+xml');
    return animationsOf(doc.getElementById('r')!);
  };

  it('reads none after a name in the shorthand as the fill mode', () => {
    expect(animationsFor('animation: spin 1s none').map((a) => [a.name, a.fill])).toEqual([['spin', 'none']]);
    expect(animationsFor('animation: none 1s spin').map((a) => [a.name, a.fill])).toEqual([['spin', 'none']]);
    expect(animationsFor('animation: none')).toEqual([]);
  });

  it('keeps the shorthand\'s value over an invalid longhand', () => {
    const [a] = animationsFor('animation: spin 1s 3 linear alternate forwards; animation-iteration-count: auto; '
      + 'animation-timing-function: bouncy; animation-direction: sideways; animation-fill-mode: always; animation-duration: -1s');
    expect(a).toMatchObject({ iterations: 3, easing: undefined, direction: 'alternate', fill: 'forwards', duration: 1000 });
    expect(animationsFor('animation: spin 1s; animation-iteration-count: -2')[0].iterations).toBe(1);
  });

  it('keeps the easing before one CSS rejects', () => {
    for (const bad of ['cubic-bezier(1.2, 0, 0.5, 1)', 'cubic-bezier(0, 0, -0.1, 1)', 'cubic-bezier(0,, 1, 1)', 'steps(2, end, end)']) {
      expect([bad, animationsFor(`animation: a 1s; animation-timing-function: linear; animation-timing-function: ${bad}`)[0].easing]).toEqual([bad, undefined]);
    }
    expect(animationsFor('animation: a 1s cubic-bezier(0, -2, 1, 3)')[0].easing).toEqual({ bezier: [0, -2, 1, 3] });
  });

  it('drops a shorthand CSS rejects whole, keeping the one before it', () => {
    for (const bad of ['slide -1s ease', '2s red blue', 'slide 1s 2s 3s', 'slide 1s 2 3', 'slide 1s steps(0)', 'slide 1s,', 'slide 1s, inherit 2s']) {
      const [a] = animationsFor(`animation: fade 1s linear; animation: ${bad}`);
      expect([bad, a.name, a.duration, a.easing]).toEqual([bad, 'fade', 1000, undefined]);
    }
  });

  it('reads every spelling of a CSS number, in the shorthand and the longhands alike', () => {
    for (const [time, ms] of [['1e0s', 1000], ['+.5s', 500], ['25e1ms', 250]] as const) {
      expect([time, animationsFor(`animation: a ${time}`)[0].duration]).toEqual([time, ms]);
      expect([time, animationsFor(`animation: a; animation-duration: ${time}; animation-delay: ${time}`)[0]]).toMatchObject([time, { duration: ms, delay: ms }]);
    }
    for (const [count, n] of [['+2', 2], ['2e0', 2], ['-0', 0], ['.5', 0.5]] as const) {
      expect([count, animationsFor(`animation: a 1s ${count}`)[0].iterations + 0]).toEqual([count, n]);
      expect([count, animationsFor(`animation: a 1s; animation-iteration-count: ${count}`)[0].iterations + 0]).toEqual([count, n]);
    }
    for (const bad of ['1.s', '1e0', '-1s']) expect([bad, animationsFor(`animation: a 3s; animation-duration: ${bad}`)[0].duration]).toEqual([bad, 3000]);
    for (const bad of ['-2', '2.', '2%']) {
      expect([bad, animationsFor(`animation: b 1s 3; animation: a 1s ${bad}`)[0].name]).toEqual([bad, 'b']);
      expect([bad, animationsFor(`animation: a 1s 3; animation-iteration-count: ${bad}`)[0].iterations]).toEqual([bad, 3]);
    }
    expect(cssEasing('linear(0, 25e-2 7.5e1%, 1e0)')).toEqual({ linear: [0, [0.25, 0.75], 1] });
  });

  it('reads a calculation in place of any number, clamped where a literal would be rejected', () => {
    expect(animationsFor('animation: a 1s linear both; animation-duration: calc(1s + 1s); animation-delay: min(1s, -20ms); animation-iteration-count: calc(1 + 0.5)')[0])
      .toMatchObject({ duration: 2000, delay: -20, iterations: 1.5 });
    expect(animationsFor('animation: a calc(0.5s * (1 + 2)) steps(calc(1.5 * 2)) max(1, 3) clamp(1ms, 1s, 5ms)')[0])
      .toMatchObject({ name: 'a', duration: 1500, delay: 5, iterations: 3, easing: { steps: 3, jump: 'end' } });
    expect(animationsFor('animation: a 1s; animation-duration: calc(1s - 3s); animation-iteration-count: calc(-1)')[0]).toMatchObject({ duration: 0, iterations: 0 });
    for (const bad of ['calc(1s + 1)', 'calc(1)', 'foo(1s)', 'calc(2px)']) expect([bad, animationsFor(`animation: a 3s; animation-duration: ${bad}`)[0].duration]).toEqual([bad, 3000]);
    expect(animationsFor('animation: b 1s; animation: a foo(1s)')[0].name).toBe('b');
    expect(cssEasing('cubic-bezier(calc(1 + 1), min(0, (1 - 3)), 0.5, 1)')).toEqual({ bezier: [1, -2, 0.5, 1] });
    expect(cssEasing('linear(0, calc(1 / 4) calc(50% + 25%), 1)')).toEqual({ linear: [0, [0.25, 0.75], 1] });
    expect(cssEasing('steps(calc(0), jump-none)')).toEqual({ steps: 2, jump: 'none' });
    for (const bad of ['cubic-bezier(calc(1px), 0, 1, 1)', 'steps(2.5)', 'steps(calc(2deg))', 'linear(0, foo(1))']) expect(cssEasing(bad), bad).toBeNull();
  });

  it('reads a duration of auto as none, over the shorthand\'s', () => {
    const durations = (css: string) => animationsFor(css).map((a) => a.duration);
    expect(durations('animation: fade 2s linear; animation-duration: auto')).toEqual([0]);
    expect(durations('animation-name: a, b, c; animation-duration: 1s, AUTO')).toEqual([1000, 0, 1000]);
  });

  it('names an animation by a keyword whose longhand an earlier one took', () => {
    expect(animationsFor('animation: 1s linear ease')[0]).toMatchObject({ name: 'ease', easing: undefined });
    expect(animationsFor('animation: paused 1s paused')[0].name).toBe('paused');
    expect(animationsFor('animation: 1s infinite infinite')[0]).toMatchObject({ name: 'infinite', iterations: Infinity });
  });

  it('lets the later of the shorthand and a longhand win, by the cascade\'s order', () => {
    expect(animationsFor('animation-duration: 3s; animation: spin 1s')[0].duration).toBe(1000);
    expect(animationsFor('animation: spin 1s; animation-duration: 3s')[0].duration).toBe(3000);
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"><style>#r { animation-duration: 3s } '
      + 'rect { animation: spin 1s }</style><rect id="r"/></svg>', 'image/svg+xml');
    expect(animationsOf(doc.getElementById('r')!)[0].duration).toBe(3000);
  });

  it('reads animation-composition for each animation, which the shorthand leaves alone', () => {
    expect(animationsFor('animation-composition: add; animation: a 1s, b 1s').map((a) => a.composition)).toEqual(['add', 'add']);
    expect(animationsFor('animation: a 1s').map((a) => a.composition)).toEqual(['replace']);
  });
});
