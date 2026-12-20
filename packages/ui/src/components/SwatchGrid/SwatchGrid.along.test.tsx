import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { renderWithIcons as render } from '../../testing/withIcons';
import { arcShape, lineShape, type ArcTrackSpec } from '@weasel-js/geom';
import { Along } from '../Along';
import { createRecentColorsStore } from '../RecentColors';
import { SwatchStrip } from '../SwatchStrip';
import type { SwatchPalette } from '../SwatchStrip';
import { SwatchGrid, type SwatchGridOption } from './SwatchGrid';
import { ringStep, SwatchRings } from './SwatchRings';

// jsdom lays nothing out and applies no stylesheet: a swatch is 20 square, anything else 40 wide, and rings have no gap.
const realOffset = ['offsetWidth', 'offsetHeight'].map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)!] as const);
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get(this: HTMLElement) { return this.hasAttribute('data-swatch') ? 20 : 40; } });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get(this: HTMLElement) { return this.hasAttribute('data-swatch') ? 20 : 16; } });
});
afterAll(() => {
  for (const [k, d] of realOffset) Object.defineProperty(HTMLElement.prototype, k, d);
});
afterEach(cleanup);

const C = { x: 200, y: 200 };
const arc = (spec: Partial<ArcTrackSpec>) => arcShape({ center: C, radius: 100, start: 270, end: 90, ...spec });
/** Each arc, and whether it starts at its left end. */
const ARCS = {
  'top, clockwise': [arc({}), true],
  'top, counterclockwise': [arc({ start: 90, end: 270, direction: 'ccw' }), false],
  'bottom, counterclockwise': [arc({ direction: 'ccw' }), true],
  'bottom, clockwise': [arc({ start: 90, end: 270 }), false],
} as const;

const options = (n: number): SwatchGridOption[] => Array.from({ length: n }, (_, i) => ({ value: `#${String(i).padStart(2, '0')}0000ff`, label: `c${i}` }));

const at = (el: Element) => {
  const style = (el as HTMLElement).style;
  return { x: Number.parseFloat(style.getPropertyValue('--at-x')), y: Number.parseFloat(style.getPropertyValue('--at-y')) };
};
const radius = (el: Element) => Math.hypot(at(el).x - C.x, at(el).y - C.y);
/** Angle about the center, clockwise from 12 o'clock, in radians. */
const angle = (el: Element) => Math.atan2(at(el).x - C.x, C.y - at(el).y);
/** The turn from `a` to `b`, the short way. */
const turn = (a: Element, b: Element) => {
  const d = angle(b) - angle(a);
  return Math.atan2(Math.sin(d), Math.cos(d));
};
const ring = (k: number) => [...document.querySelectorAll(`[data-ring="${k}"] [data-swatch]`)];

describe('SwatchGrid along a curve', () => {
  for (const [name, [shape, fromLeft]] of Object.entries(ARCS)) {
    test(`${name}: row k lies on the arc k rows in, its swatches a pitch apart from the arc's start`, () => {
      render(<Along shape={shape}><SwatchGrid options={options(6)} columns={3} onSelect={() => {}} aria-label="Colors" /></Along>);
      expect(ring(0)).toHaveLength(3);
      expect(ring(1)).toHaveLength(3);
      for (const el of ring(0)) expect(radius(el)).toBeCloseTo(100, 2);
      for (const el of ring(1)) expect(radius(el)).toBeCloseTo(80, 2);
      for (const [k, r] of [[0, 100], [1, 80]] as const) {
        const xs = ring(k).map((el) => at(el).x * (fromLeft ? 1 : -1));
        expect(xs[1]!).toBeGreaterThan(xs[0]!);
        expect(xs[2]!).toBeGreaterThan(xs[1]!);
        // 20 px along a ring of radius r is 20 / r of turn.
        expect(Math.abs(turn(ring(k)[0]!, ring(k)[1]!))).toBeCloseTo(20 / r, 3);
      }
    });
  }

  test('right to left, every ring starts at its right end', () => {
    render(<div dir="rtl"><Along shape={ARCS['top, clockwise'][0]}><SwatchGrid options={options(6)} columns={3} onSelect={() => {}} aria-label="Colors" /></Along></div>);
    for (const [k, r] of [[0, 100], [1, 80]] as const) {
      for (const el of ring(k)) expect(radius(el)).toBeCloseTo(r, 2);
      const xs = ring(k).map((el) => at(el).x);
      expect(xs[0]!).toBeGreaterThan(xs[1]!);
      expect(xs[1]!).toBeGreaterThan(xs[2]!);
    }
  });

  test.each(['ltr', 'rtl'] as const)('in %s, the arrow pointing on along a ring reaches a swatch clipped past its end', (dir) => {
    render(<div dir={dir}><Along shape={arc({ radius: 40 })}><SwatchGrid options={options(10)} columns={10} onSelect={() => {}} aria-label="Colors" /></Along></div>);
    const past = ring(0).findIndex((el) => el.getAttribute('data-clipped') === 'past');
    expect(past).toBeGreaterThan(0);
    const from = ring(0)[past - 1] as HTMLElement;
    from.focus();
    // The ring ends at the arc's horizontal end, where it runs down the screen.
    fireEvent.keyDown(from, { key: 'ArrowUp' });
    expect(from).toHaveFocus();
    fireEvent.keyDown(from, { key: 'ArrowDown' });
    expect(ring(0)[past]).toHaveFocus();
  });

  test('right to left by a class of its own, the rings start at their right end', () => {
    render(
      <>
        <style>{'.rtl { direction: rtl; }'}</style>
        <Along shape={ARCS['top, clockwise'][0]}><SwatchGrid className="rtl" options={options(3)} columns={3} onSelect={() => {}} aria-label="Colors" /></Along>
      </>,
    );
    const xs = ring(0).map((el) => at(el).x);
    expect(xs[0]!).toBeGreaterThan(xs[1]!);
    expect(xs[1]!).toBeGreaterThan(xs[2]!);
  });

  test('outside a curve it is the grid it always was', () => {
    render(<Along shape={lineShape({ x: 0, y: 0 }, { x: 100, y: 0 })}><SwatchGrid options={options(6)} columns={3} onSelect={() => {}} aria-label="Colors" /></Along>);
    expect(document.querySelector('[data-ring]')).toBeNull();
    expect((screen.getAllByRole('button')[0] as HTMLElement).style.getPropertyValue('--at-x')).toBe('');
  });

  for (const columns of [0, -2, 2.5]) {
    test(`reads columns={${columns}} as the flat grid does, a whole number at least 1`, () => {
      render(<Along shape={ARCS['top, clockwise'][0]}><SwatchGrid options={options(4)} columns={columns} onSelect={() => {}} aria-label="Colors" /></Along>);
      expect(screen.getAllByRole('button')).toHaveLength(4);
    });
  }

  test('Home and End still reach the first and last swatch', () => {
    render(<Along shape={ARCS['top, clockwise'][0]}><SwatchGrid options={options(6)} columns={3} onSelect={() => {}} aria-label="Colors" /></Along>);
    const b = (i: number) => screen.getByRole('button', { name: `c${i}` });
    b(1).focus();
    fireEvent.keyDown(b(1), { key: 'End' });
    expect(b(5)).toHaveFocus();
    fireEvent.keyDown(b(5), { key: 'Home' });
    expect(b(0)).toHaveFocus();
  });

  test('Home and End keep to the palette, past one nested in its lead', () => {
    const lead = <SwatchGrid options={[{ value: '#ffffffff', label: 'lead0' }, { value: '#eeeeeeff', label: 'lead1' }]} columns={2} onSelect={() => {}} aria-label="Lead" />;
    render(
      <SwatchRings shape={ARCS['top, clockwise'][0]} align="center" onSelect={() => {}}
        groups={[{ key: 'own', label: 'Own', options: options(4), columns: 4, lead }]} />,
    );
    const b = (i: number) => screen.getByRole('button', { name: `c${i}` });
    b(2).focus();
    fireEvent.keyDown(b(2), { key: 'Home' });
    expect(b(0)).toHaveFocus();
    fireEvent.keyDown(b(0), { key: 'End' });
    expect(b(3)).toHaveFocus();
  });

  test('rings nested in a lead, of the same swatches, keep their own keys and tab stop', () => {
    const rings = (key: string, lead?: ReactNode) => (
      <SwatchRings shape={ARCS['top, clockwise'][0]} align="center" onSelect={() => {}}
        groups={[{ key, label: key, options: options(4), columns: 4, lead }]} />
    );
    render(rings('outer', rings('inner')));
    const outer = screen.getByRole('group', { name: 'outer' });
    const inner = within(screen.getByRole('group', { name: 'inner' })).getAllByRole('button');
    const own = within(outer).getAllByRole('button').filter((b) => !inner.includes(b));
    act(() => inner[1]!.focus());
    fireEvent.keyDown(inner[1]!, { key: 'End' });
    expect(inner[3]).toHaveFocus();
    expect(own.map((b) => b.tabIndex)).toEqual([0, -1, -1, -1]);
    act(() => own[1]!.focus());
    fireEvent.keyDown(own[1]!, { key: 'Home' });
    expect(own[0]).toHaveFocus();
    expect(inner.filter((b) => b.tabIndex === 0)).toHaveLength(1);
  });

  test('one tab stop, on the current swatch', () => {
    render(<Along shape={ARCS['top, clockwise'][0]}><SwatchGrid options={options(6)} columns={3} value={options(6)[4]!.value} onSelect={() => {}} aria-label="Colors" /></Along>);
    const stops = screen.getAllByRole('button').filter((el) => el.tabIndex === 0);
    expect(stops.map((el) => el.getAttribute('aria-label'))).toEqual(['c4']);
    expect(stops[0]).toHaveAttribute('aria-current', 'true');
  });

  test('two swatches of one color are told apart by id', () => {
    const onSelect = vi.fn();
    const same = [{ id: 'a', value: '#2a7ab0ff', label: 'A' }, { id: 'b', value: '#2a7ab0ff', label: 'B', glyph: 'B' }];
    render(<Along shape={ARCS['top, clockwise'][0]}><SwatchGrid options={same} columns={3} value="b" onSelect={onSelect} aria-label="Colors" /></Along>);
    expect(screen.getByRole('button', { name: 'B' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'A' })).not.toHaveAttribute('aria-current');
    fireEvent.click(screen.getByRole('button', { name: 'A' }));
    expect(onSelect).toHaveBeenCalledWith('a', same[0]);
  });

  test('rows past where the arc bends too tight share the last ring that fits', () => {
    // Radius 50, rows 20 apart: ring 1 at 30 keeps a row's clearance off the center, ring 2 at 10 would not.
    render(<Along shape={arc({ radius: 50 })}><SwatchGrid options={options(12)} columns={3} onSelect={() => {}} aria-label="Colors" /></Along>);
    expect(document.querySelector('[data-ring="2"]')).toBeNull();
    expect(ring(0)).toHaveLength(3);
    expect(ring(1)).toHaveLength(9);
    for (const el of ring(1)) expect(radius(el)).toBeCloseTo(30, 2);
  });
});

const WARM: SwatchPalette = { id: 'warm', name: 'Warm', columns: 2, colors: options(4) };
const COOL: SwatchPalette = { id: 'cool', name: 'Cool', columns: 2, colors: [{ value: '#0000ffff', label: 'Blue' }] };

describe('SwatchStrip along a curve', () => {
  test('a swatch whose id is `lead`, or two of one color, share no React key with anything beside them', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const palette = { ...WARM, colors: [{ id: 'lead', value: '#ff0000ff' }, { value: '#00ff00ff' }, { value: '#00ff00ff' }] };
    render(<Along shape={ARCS['top, clockwise'][0]}><SwatchStrip palettes={[palette, COOL]} columns={4} onSelect={() => {}} /></Along>);
    expect(error.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
    error.mockRestore();
  });

  test('the recent rows lie outermost, the palette rows go on further in, each led by its heading', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record(['#111111ff', '#222222ff', '#333333ff']);
    render(<Along shape={ARCS['top, clockwise'][0]}><SwatchStrip store={store} palettes={[WARM]} columns={2} onSelect={() => {}} /></Along>);
    const recent = screen.getByRole('group', { name: 'Recent colors' });
    const warm = screen.getByRole('group', { name: 'Warm' });
    expect([...recent.querySelectorAll('[data-ring]')].map((el) => el.getAttribute('data-ring'))).toEqual(['0', '1']);
    expect([...warm.querySelectorAll('[data-ring]')].map((el) => el.getAttribute('data-ring'))).toEqual(['0', '1']);
    const radii = (group: HTMLElement) => [...group.querySelectorAll('[data-ring]')].map((r) => radius(r.querySelector('[data-swatch]')!));
    expect(radii(recent).map((r) => Math.round(r))).toEqual([100, 80]);
    expect(radii(warm).map((r) => Math.round(r))).toEqual([60, 40]);
    for (const [group, heading] of [[recent, 'Recent'], [warm, 'Warm']] as const) {
      const first = group.querySelector('[data-ring]')!.querySelector('[data-ring-item]')!;
      expect(first).toHaveAttribute('data-ring-item', 'lead');
      expect(first).toHaveTextContent(heading);
      expect(radius(first)).toBeCloseTo(radii(group)[0]!, 2);
    }
  });

  test('with more than one palette the picker leads the palette ring, and no recents is said on its ring', () => {
    render(<Along shape={ARCS['top, clockwise'][0]}><SwatchStrip store={createRecentColorsStore({ storage: null })} palettes={[WARM, COOL]} onSelect={() => {}} /></Along>);
    const recent = screen.getByRole('group', { name: 'Recent colors' });
    expect(within(recent).getByText('No recent colors').closest('[data-ring-item]')).toHaveAttribute('data-ring-item', 'empty');
    const lead = screen.getByRole('group', { name: 'Warm' }).querySelector('[data-ring-item="lead"]')!;
    expect(within(lead as HTMLElement).getByRole('button', { name: /Palette/ })).toBeInTheDocument();
  });

  test('a recent applied from a later ring keeps focus as it moves to the head of the first', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record(['#111111ff', '#222222ff', '#333333ff']);
    render(<Along shape={ARCS['top, clockwise'][0]}><SwatchStrip store={store} palettes={[WARM]} columns={2} onSelect={() => {}} /></Along>);
    const third = within(screen.getByRole('group', { name: 'Recent colors' })).getByRole('button', { name: '#333333' });
    expect(third.closest('[data-ring]')).toHaveAttribute('data-ring', '1');
    third.focus();
    fireEvent.click(third);
    const moved = within(screen.getByRole('group', { name: 'Recent colors' })).getByRole('button', { name: '#333333' });
    expect(moved.closest('[data-ring]')).toHaveAttribute('data-ring', '0');
    expect(document.activeElement).toBe(moved);
  });

  test('a focused recent applied on a ring that scrolls is brought into view as it moves to the head', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
    try {
      const store = createRecentColorsStore({ storage: null });
      store.record(options(10).map((o) => o.value!));
      render(<Along shape={arc({ radius: 40 })}><SwatchStrip store={store} palettes={[]} columns={10} onSelect={() => {}} /></Along>);
      const last = ring(0).at(-1) as HTMLElement;
      act(() => last.focus());
      expect(last).toHaveAttribute('data-clipped', 'none');
      expect(ring(0)[0]).not.toHaveAttribute('data-clipped', 'none');
      fireEvent.click(last);
      expect(ring(0)[0]).toBe(last);
      expect(last).toHaveFocus();
      expect(last).toHaveAttribute('data-clipped', 'none');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('switching palettes keeps the palette picker leading the ring mounted', () => {
    const view = (palette: string) => (
      <Along shape={ARCS['top, clockwise'][0]}><SwatchStrip palettes={[WARM, COOL]} palette={palette} onSelect={() => {}} /></Along>
    );
    const { rerender } = render(view('warm'));
    const picker = screen.getByRole('button', { name: /Palette/ });
    rerender(view('cool'));
    expect(screen.getByRole('button', { name: /Palette/ })).toBe(picker);
    expect(screen.getByRole('button', { name: 'Blue' })).toBeInTheDocument();
  });
});

describe('ringStep', () => {
  // Two rings of three, ring 1 inside ring 0: on a top arc inside is down the screen, on a bottom arc up it.
  const top = [{ x: 0, y: 0 }, { x: 10, y: -2 }, { x: 20, y: 0 }, { x: 2, y: 10 }, { x: 10, y: 8 }, { x: 18, y: 10 }];
  const bottom = top.map(({ x, y }) => ({ x, y: -y }));
  const right = top.map(({ x, y }) => ({ x: -y, y: x }));
  const step = (key: { x: number; y: number }, i: number, centers: typeof top) => ringStep(key, i, 3, 2, centers);
  const [L, R, U, D] = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }];

  test('on a top arc Down goes in and Right along', () => {
    expect(step(D, 1, top)).toBe(4);
    expect(step(U, 4, top)).toBe(1);
    expect(step(R, 1, top)).toBe(2);
    expect(step(L, 1, top)).toBe(0);
  });

  test('on a bottom arc Down goes out, not in', () => {
    expect(step(D, 4, bottom)).toBe(1);
    expect(step(U, 1, bottom)).toBe(4);
    expect(step(R, 1, bottom)).toBe(2);
  });

  test('down a right-hand arc Left goes in and Down along', () => {
    expect(step(L, 1, right)).toBe(4);
    expect(step(D, 1, right)).toBe(2);
  });

  test('an arrow with no neighbor its way stays put', () => {
    expect(step(U, 1, top)).toBe(-1);
    expect(step(L, 0, top)).toBe(-1);
  });

  test('the swatch on either side of a ring boundary is not a neighbor along the ring', () => {
    // Ring 1's first swatch sits at the arc's left end; ring 0's last lies almost straight to its right.
    const arc = [{ x: 0, y: 0 }, { x: 10, y: 4 }, { x: 20, y: 0 }, { x: 4, y: -2 }, { x: 10, y: 0 }, { x: 16, y: -2 }];
    expect(step(R, 3, arc)).toBe(4);
    expect(step(L, 2, arc)).toBe(1);
  });

  test('from the last ring, longer than columns, an arrow reaches the nearest swatch on the ring before', () => {
    // Three to a ring: the outer ring holds 0 to 2, the last ring 3 to 6, one more than the ring before.
    const rings = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 20, y: 10 }, { x: 30, y: 10 }];
    expect(ringStep(U, 6, 3, 2, rings)).toBe(2);
    expect(ringStep(U, 5, 3, 2, rings)).toBe(2);
    expect(ringStep(D, 2, 3, 2, rings)).toBe(5);
  });

  test('across rings an arrow keeps its column, though another swatch there lies nearer', () => {
    const shifted = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 6, y: 10 }, { x: 16, y: 10 }, { x: 26, y: 10 }];
    expect(ringStep(D, 1, 3, 2, shifted)).toBe(4);
    expect(ringStep(U, 4, 3, 2, shifted)).toBe(1);
  });

  test('a swatch held at its ring\'s end is reached by the ring\'s own way, not where it is drawn', () => {
    // A closed ring too short for two: the second is wholly past its end, drawn at the seam behind the first.
    const held = [{ x: 10, y: 0, ahead: { x: 1, y: 0 } }, { x: 0, y: 0, past: true }];
    expect(ringStep(R, 0, 6, 1, held)).toBe(1);
    expect(ringStep(L, 0, 6, 1, held)).toBe(-1);
  });

  test('the last ring, holding more than columns, steps along itself', () => {
    const line = [0, 1, 2, 3, 4, 5, 6].map((x) => ({ x: x * 10, y: 0 }));
    expect(ringStep(R, 4, 3, 2, line)).toBe(5);
    expect(ringStep(L, 6, 3, 2, line)).toBe(5);
  });
});
