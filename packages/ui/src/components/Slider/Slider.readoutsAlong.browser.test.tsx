import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import type { CSSProperties, ReactNode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along, type AlongArc } from '@weasel-js/ui/components/Along';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));

/** The readouts' on-screen boxes, once fonts and the restack after layout have settled. */
async function readouts(arc: AlongArc, thumbs: Thumb[], renderReadout: (t: Thumb) => ReactNode) {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60 }}>
      <Along arc={arc}>
        <Slider min={0} max={100} thumbFit="overhang" readoutPlacement="below-thumb" thumbs={thumbs} renderReadout={renderReadout} onInput={() => {}} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  return [...container.querySelectorAll('[data-readout="below"]')].map((el) => el.getBoundingClientRect());
}

const overlap = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test('the readouts at the two ends of a ring, which meet at its seam, do not overlap', async () => {
  const [a, b] = await readouts({ start: 180, end: 180, inset: 16 }, [{ value: 0 }, { value: 100 }], (t) => `${t.value}`);
  expect(overlap(a!, b!)).toBe(false);
});

test('the readouts at the two ends of a nearly closed arc do not overlap', async () => {
  const [a, b] = await readouts({ start: 182.5, end: 177.5, inset: 16 }, [{ value: 0 }, { value: 100 }], () => '20 px wide');
  expect(overlap(a!, b!)).toBe(false);
});

test('two readouts of two lines at one spot do not overlap', async () => {
  const [a, b] = await readouts({ start: 240, end: 120, direction: 'ccw', inset: 16 }, [{ value: 50 }, { value: 50 }], (t) => <>{t.value}<br />units</>);
  expect(overlap(a!, b!)).toBe(false);
});

test('a readout below a dot thumb larger than the band clears the thumb', async () => {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60 }}>
      <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
        <Slider min={0} max={100} thumbSize={64} readoutPlacement="below-thumb" thumbs={[{ value: 50, shape: 'dot' }]} onInput={() => {}} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  // At the bottom of the rim, where the run's normal points straight down.
  const thumb = container.querySelector('[role="slider"]')!.getBoundingClientRect();
  const readout = container.querySelector('[data-readout="below"]')!.getBoundingClientRect();
  expect(readout.top).toBeGreaterThanOrEqual(thumb.bottom - 0.5);
});

test('readouts restack when a track metric set through a custom property shrinks', async () => {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60, '--band': '160px' } as CSSProperties}>
      <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
        <Slider
          min={0}
          max={100}
          trackHeight="var(--band)"
          readoutPlacement="below-thumb"
          thumbs={[{ value: 40, shape: 'dot' }, { value: 60, shape: 'dot' }]}
          renderReadout={() => <span style={{ display: 'inline-block', width: 70, height: 10 }} />}
          onInput={() => {}}
        />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  const [wideA, wideB] = [...container.querySelectorAll('[data-readout="below"]')].map((el) => el.getBoundingClientRect());
  // Far enough apart on the thick band to share a row, and too close for one on the thin band.
  expect(wideA!.top).toBeCloseTo(wideB!.top, 0);
  (container.firstElementChild as HTMLElement).style.setProperty('--band', '4px');
  await frame();
  await frame();
  const [a, b] = [...container.querySelectorAll('[data-readout="below"]')].map((el) => el.getBoundingClientRect());
  // Tipped boxes' bounding rects overlap at any row; a readout stepped down a row sits lower than its partner.
  expect(Math.abs(a!.top - b!.top)).toBeGreaterThan(5);
});

/** Whether two elements' tipped boxes overlap, by a point grid over the first hit-tested in the second's own frame. */
function cover(a: HTMLElement, b: HTMLElement): boolean {
  const frameOf = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, cos: m.a, sin: m.b, w: el.offsetWidth / 2 - 1, h: el.offsetHeight / 2 - 1 };
  };
  const [p, q] = [frameOf(a), frameOf(b)];
  for (let i = -20; i <= 20; i++) {
    for (let j = -20; j <= 20; j++) {
      const [u, v] = [(i / 20) * p.w, (j / 20) * p.h];
      const [dx, dy] = [p.x + u * p.cos - v * p.sin - q.x, p.y + u * p.sin + v * p.cos - q.y];
      if (Math.abs(dx * q.cos + dy * q.sin) < q.w && Math.abs(-dx * q.sin + dy * q.cos) < q.h) return true;
    }
  }
  return false;
}

test('a readout clears a wide stop label beside it, again when the label widens, and sits right under its own', async () => {
  const { container } = render(
    <div style={{ position: 'relative', width: 232, height: 232, margin: 100 }}>
      <Along arc={{ start: 0, end: 360, inset: 16 }}>
        <Slider
          min={0}
          max={360}
          thumbFit="overhang"
          readoutPlacement="below-thumb"
          stops={[{ value: 180, label: <span data-wide style={{ display: 'inline-block', width: 20 }}>A</span> }]}
          thumbs={[{ value: 155 }, { value: 180 }]}
          onInput={() => {}}
        />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  const label = container.querySelector<HTMLElement>('[data-slider-stop-label]')!;
  const [near, under] = [...container.querySelectorAll<HTMLElement>('[data-readout="below"]')];
  expect(under!.style.getPropertyValue('--drop')).toBe('0px');
  expect(near!.style.getPropertyValue('--drop')).toBe('0px');
  container.querySelector<HTMLElement>('[data-wide]')!.style.width = '120px';
  await frame();
  await frame();
  expect(near!.style.getPropertyValue('--drop')).not.toBe('0px');
  expect(cover(near!, label)).toBe(false);
  expect(cover(under!, label)).toBe(false);
});

test('readouts with no stop labels restack when the line height they hang past shrinks without a render', async () => {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60, '--wzl-font-size-xs': '12px', '--wzl-leading-tight': '3' } as CSSProperties}>
      <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
        <Slider
          min={0}
          max={100}
          thumbFit="overhang"
          readoutPlacement="below-thumb"
          thumbs={[{ value: 40 }, { value: 60 }]}
          renderReadout={() => <span style={{ display: 'block', width: 58, height: 10 }} />}
          onInput={() => {}}
        />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  const [a, b] = [...container.querySelectorAll<HTMLElement>('[data-readout="below"]')];
  // Far enough out on the wide offset to share the first row.
  expect([a!.style.getPropertyValue('--drop'), b!.style.getPropertyValue('--drop')]).toEqual(['0px', '0px']);
  (container.firstElementChild as HTMLElement).style.setProperty('--wzl-leading-tight', '1');
  await frame();
  await frame();
  expect(cover(a!, b!)).toBe(false);
  expect([a!.style.getPropertyValue('--drop'), b!.style.getPropertyValue('--drop')]).not.toEqual(['0px', '0px']);
});

/** A 15px ring with its seam at the bottom, so its middle stands at the top and what hangs off it faces inward, with dot
 *  thumbs at `values`; `move` moves them, as a drag's renders do. */
async function smallRing(values: number[]) {
  const ui = (vs: number[]) => (
    <div style={{ position: 'relative', width: 30, height: 30, margin: 100 }}>
      <Along arc={{ start: 180, end: 180 }}>
        <Slider min={0} max={100} thumbFit="overhang" thumbShape="dot" readoutPlacement="below-thumb" thumbs={vs.map((value) => ({ value }))} onInput={() => {}} />
      </Along>
    </div>
  );
  const view = render(ui(values));
  await document.fonts.ready;
  await frame();
  await frame();
  const parts = () => ({
    thumbs: [...view.container.querySelectorAll<HTMLElement>('[role="slider"]')],
    readouts: [...view.container.querySelectorAll<HTMLElement>('[data-readout="below"]')],
  });
  return {
    parts,
    move: async (vs: number[]) => {
      view.rerender(ui(vs));
      await frame();
      await frame();
    },
  };
}

test('on a small inward ring a readout clears the thumb across from it and its own', async () => {
  const { parts } = await smallRing([25, 75]);
  const { thumbs, readouts } = parts();
  expect(cover(readouts[0]!, thumbs[1]!)).toBe(false);
  expect(cover(readouts[1]!, thumbs[0]!)).toBe(false);
  expect(cover(readouts[0]!, thumbs[0]!)).toBe(false);
});

test('readouts on an inward ring stay clear when a thumb moves across from them', async () => {
  const ring = await smallRing([25, 50]);
  await ring.move([25, 75]);
  const { thumbs, readouts } = ring.parts();
  expect(cover(readouts[0]!, thumbs[1]!)).toBe(false);
});

test.each([30, 160])('keeps a tall readout clear of the band on a %spx inward ring', async (size) => {
  const radius = size / 2;
  const { container } = render(
    <div style={{ position: 'relative', width: size, height: size, margin: 100 }}>
      <Along arc={{ start: 180, end: 180 }}>
        <Slider min={0} max={100} thumbFit="overhang" readoutPlacement="below-thumb" thumbs={[{ value: 50 }]}
          renderReadout={() => <span style={{ display: 'block', width: 20, height: 20 }} />} onInput={() => {}} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  const ring = container.firstElementChild!.getBoundingClientRect();
  const readout = container.querySelector('[data-readout="below"]')!.getBoundingClientRect();
  if (size === 30) {
    expect(readout.bottom).toBeLessThan(ring.top);
  } else {
    expect(Math.hypot(readout.right - (ring.left + radius), readout.top - (ring.top + radius))).toBeLessThan(radius);
  }
});

test.each([[2.5, false], [5, true]] as const)('clears the visible ring edge with %dpx of radial room (thickens: %s)', async (room, thicken) => {
  const radius = 40;
  const style = { position: 'relative', width: radius * 2, height: radius * 2, margin: 100,
    '--rp-track-height': '4px', '--rp-tick-length': '14px' } as CSSProperties;
  const { container } = render(
    <div style={style}>
      <Along arc={{ start: 180, end: 180 }}>
        <Slider min={0} max={100} thumbFit="overhang" readoutPlacement="below-thumb" thumbs={[{ value: 50 }]}
          renderReadout={() => <span style={{ display: 'block', width: 20, height: 8 }} />} onInput={() => {}} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  const ring = container.firstElementChild as HTMLElement;
  const readout = ring.querySelector<HTMLElement>('[data-readout="below"]')!;
  const content = readout.firstElementChild as HTMLElement;
  expect(readout.hasAttribute('data-outer')).toBe(false);
  const centerY = ring.getBoundingClientRect().top + radius;
  const near = centerY - readout.getBoundingClientRect().top;
  content.style.width = `${2 * Math.sqrt((radius - room) ** 2 - near ** 2)}px`;
  await frame();
  await frame();
  expect(readout.hasAttribute('data-outer')).toBe(!thicken);
  if (thicken) {
    ring.style.setProperty('--rp-track-height', '12px');
    await frame();
    await frame();
    expect(readout.hasAttribute('data-outer')).toBe(true);
  }
});
