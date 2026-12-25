import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Along, type AlongArc } from '@weasel-js/ui/components/Along';
import { Slider, type SliderProps } from '@weasel-js/ui/components/Slider';

// A drag follows the pointer from the press, so it never jumps across a ring's seam or an open arc's gap.

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));
const opts = (x: number, y: number, shiftKey = false) => ({ bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: y, isPrimary: true, shiftKey });
const RING: AlongArc = { start: 0, end: 360, direction: 'cw', inset: 16 };
const GAPPED: AlongArc = { start: 240, end: 120, direction: 'ccw', inset: 16 };

const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

async function mount(arc: AlongArc, props: Partial<SliderProps> & Pick<SliderProps, 'thumbs'>) {
  const onInput = vi.fn();
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 40 }}>
      <Along arc={arc}>
        <Slider min={0} max={100} thumbFit="overhang" onInput={onInput} {...props} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  const path = container.querySelector<SVGPathElement>('[data-slider-band]')!;
  const total = path.getTotalLength();
  /** The screen point at shape fraction `s` of the band, past either end too on a ring. */
  const point = (s: number) => path.getPointAtLength(total * (s >= 0 && s <= 1 ? s : ((s % 1) + 1) % 1)).matrixTransform(path.getScreenCTM()!);
  const thumbs = [...container.querySelectorAll<HTMLElement>('[role="slider"]')];
  const place = (v: number) => {
    const r = thumbs.find((t) => Number(t.getAttribute('aria-valuenow')) === v)!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  // Whether values run along the shape from its start or against it, read off the last thumb, which sits off the ends.
  const ref = Number(thumbs.at(-1)!.getAttribute('aria-valuenow')) / 100;
  const forward = near(point(ref), place(ref * 100)) < near(point(1 - ref), place(ref * 100));
  /** The screen point at value fraction `f` along the band, past either end too on a ring. */
  const at = (f: number) => point(forward ? f : 1 - f);
  /** Presses thumb `i` at value fraction `from`, then moves through `moves`; the values onInput saw after each move. */
  const drag = (i: number, from: number, moves: number[], shiftKey = false) => {
    const p = at(from);
    thumbs[i]!.dispatchEvent(new PointerEvent('pointerdown', opts(p.x, p.y, shiftKey)));
    const seen = moves.map((f) => {
      const q = at(f);
      document.dispatchEvent(new PointerEvent('pointermove', opts(q.x, q.y, shiftKey)));
      return (onInput.mock.lastCall?.[0] as { value: number }[] | undefined)?.map((t) => t.value);
    });
    const q = at(moves.at(-1)!);
    document.dispatchEvent(new PointerEvent('pointerup', opts(q.x, q.y, shiftKey)));
    return seen;
  };
  return { drag, at, place, thumbs, onInput, box: container.firstElementChild!.getBoundingClientRect() };
}


test('a thumb at 0 on a ring, grabbed from the far side of the seam, moves from where it sits', async () => {
  const { drag, at, place } = await mount(RING, { thumbs: [{ value: 0 }, { value: 30 }] });
  expect(near(at(0), place(0))).toBeLessThan(1);
  const [moved] = drag(0, -0.006, [0.02]);
  expect(moved![0]).toBeGreaterThan(1.5);
  expect(moved![0]).toBeLessThan(3.5);
});

test('a thumb dragged past the seam of a ring stays at the end it reached', async () => {
  const { drag } = await mount(RING, { thumbs: [{ value: 95 }] });
  const seen = drag(0, 0.95, [0.99, 1.02, 1.05]).map((v) => v![0]!);
  expect(seen[0]).toBeGreaterThan(98);
  expect(seen.slice(1)).toEqual([100, 100]);
});

test('a shift-all drag backward across a ring seam stays pinned at the low end', async () => {
  const { drag } = await mount(RING, { allowShiftAll: true, thumbs: [{ value: 10 }, { value: 20 }] });
  const seen = drag(0, 0.1, [0.02, -0.02, -0.06], true);
  expect(seen.at(-2)).toEqual([0, 10]);
  expect(seen.at(-1)).toEqual([0, 10]);
});

test('a thumb dragged into the gap of an open arc stays at the end it reached', async () => {
  const { at, thumbs, onInput, box } = await mount(GAPPED, { thumbs: [{ value: 95 }] });
  // Into the gap: on round the circle from the end at 100, away from the band.
  const c = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const angle = (p: { x: number; y: number }) => Math.atan2(p.y - c.y, p.x - c.x);
  const end = at(1);
  const r = Math.hypot(end.x - c.x, end.y - c.y);
  const way = Math.sign(Math.sin(angle(end) - angle(at(0.95))));
  const gap = (deg: number) => {
    const a = angle(end) + way * (deg * Math.PI) / 180;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  };
  const start = at(0.95);
  thumbs[0]!.dispatchEvent(new PointerEvent('pointerdown', opts(start.x, start.y)));
  const values: number[] = [];
  for (const deg of [10, 40, 80]) {
    const p = gap(deg);
    document.dispatchEvent(new PointerEvent('pointermove', opts(p.x, p.y)));
    values.push((onInput.mock.lastCall?.[0] as { value: number }[])[0]!.value);
  }
  document.dispatchEvent(new PointerEvent('pointerup', opts(gap(80).x, gap(80).y)));
  expect(values).toEqual([100, 100, 100]);
});
