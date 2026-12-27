import '@weasel-js/theme/tokens.css';
import '../../styles.less';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { CANVAS_CONTEXT_ATTRIBUTES } from '@weasel-js/core';
import { SurfaceContext, useTiledSurface } from '@weasel-js/labkit/surface';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import { createPixelSource } from '../sources/pixelSource';
import { LiteLoupe } from './LiteLoupe';
import type { LoupeLens, LoupeOptions } from './types';

// The lens has to open where the pointer already is, however it comes up: the peek key held over a still pointer,
// or the lens turned on under one. Its position and what it draws are layout and pixels, which is why this is a
// browser test.

afterEach(cleanup);

const CSS_W = 100;
const CSS_H = 50;
const DIAMETER = 40;
/** Four vertical bands, each a quarter of the canvas wide. */
const BANDS: Array<[number, number, number]> = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 255],
];

const onFrame = (run: () => void) => {
  requestAnimationFrame(run);
};

/** Outside a lab, as it is; inside one, under `.lk-root`'s resets and portaled into the lab body. */
function Frame({ lab, children }: { lab?: boolean; children: ReactNode }) {
  if (!lab) return <div style={{ width: CSS_W, height: CSS_H }}>{children}</div>;
  return (
    <div className="lk-root">
      <div className="lk-lab__body" style={{ position: 'relative', margin: 13 }}>
        <div style={{ width: CSS_W, height: CSS_H }}>{children}</div>
      </div>
    </div>
  );
}

/** A WebGL2 scene whose buffer is preserved, so the lens reads it with no capture — the shape of astv's 3D stage. */
function SourceScene({
  enabled,
  lab,
  onColorChange,
  shape,
  place,
}: {
  enabled?: boolean;
  lab?: boolean;
  onColorChange?: (hex: string | null) => void;
  shape?: LoupeOptions['shape'];
  place?: LoupeOptions['place'];
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<WebGL2RenderingContext | null>(null);
  const [pixels] = useState(() =>
    createPixelSource<unknown>({ source: () => glRef.current, onFrame }),
  );
  useEffect(() => {
    const ctx = ref.current?.getContext('webgl2', {
      ...CANVAS_CONTEXT_ATTRIBUTES,
      antialias: false,
    });
    if (!ctx) throw new Error('no WebGL2');
    const w = ctx.drawingBufferWidth / BANDS.length;
    ctx.enable(ctx.SCISSOR_TEST);
    BANDS.forEach(([r, g, b], i) => {
      ctx.scissor(i * w, 0, w, ctx.drawingBufferHeight);
      ctx.clearColor(r / 255, g / 255, b / 255, 1);
      ctx.clear(ctx.COLOR_BUFFER_BIT);
    });
    glRef.current = ctx;
  }, []);
  return (
    <Frame lab={lab}>
      <LiteLoupe
        enabled={enabled}
        source={pixels}
        factor={4}
        diameter={DIAMETER}
        shape={shape}
        place={place}
        onColorChange={onColorChange}
      >
        <canvas
          ref={ref}
          width={CSS_W * 2}
          height={CSS_H * 2}
          style={{ display: 'block', width: CSS_W, height: CSS_H }}
        />
      </LiteLoupe>
    </Frame>
  );
}

const frames = (n: number): Promise<void> =>
  new Promise((resolve) => {
    const step = (k: number): void => {
      if (k === 0) resolve();
      else requestAnimationFrame(() => step(k - 1));
    };
    step(n);
  });

function host(container: HTMLElement): HTMLElement {
  const h = container.querySelector<HTMLElement>('.lk-loupe-host');
  if (!h) throw new Error('no host');
  return h;
}

function move(container: HTMLElement, x: number, y: number): void {
  const h = host(container);
  const r = h.getBoundingClientRect();
  fireEvent.pointerMove(h, { clientX: r.left + x, clientY: r.top + y });
}

function peek(down: boolean): void {
  act(() => {
    if (down) fireEvent.keyDown(window, { key: 'Alt' });
    else fireEvent.keyUp(window, { key: 'Alt' });
  });
}

/** The lens, which renders out of its host. */
const lensOf = () => document.querySelector<HTMLElement>('.lk-loupe');

/** The middle of the lens's inner box — inside its ring, where the source puts the aimed point — in the host's CSS
 *  px, read from layout and rounded to the nearest half pixel. */
function lensCenter(container: HTMLElement): { x: number; y: number } | null {
  const lens = lensOf();
  if (!lens) return null;
  const l = lens.getBoundingClientRect();
  const h = host(container).getBoundingClientRect();
  const half = (n: number): number => Math.round(n * 2) / 2;
  return {
    x: half(l.left + lens.clientLeft + lens.clientWidth / 2 - h.left),
    y: half(l.top + lens.clientTop + lens.clientHeight / 2 - h.top),
  };
}

const lensCanvas = () => document.querySelector<HTMLCanvasElement>('.lk-loupe__canvas');

/** The pixel at the lens's own center. */
function lensMiddle(): number[] {
  const lens = lensCanvas();
  if (!lens) throw new Error('no lens canvas');
  const ctx = lens.getContext('2d');
  if (!ctx) throw new Error('no 2d');
  return [...ctx.getImageData(lens.width / 2, lens.height / 2, 1, 1).data];
}

test('a source lens peeked over a still pointer opens under it, with no press first', async () => {
  const colors: (string | null)[] = [];
  const { container } = render(
    <SourceScene enabled={false} onColorChange={(c) => colors.push(c)} />,
  );
  await frames(2);
  // Inside the blue band. The peek key goes to the loupe under the pointer, whichever element holds the keys.
  move(container, 62, 25);
  expect(lensCenter(container)).toBeNull();
  peek(true);
  await waitFor(() => expect(lensCenter(container)).toEqual({ x: 62, y: 25 }));
  await waitFor(() => expect(lensMiddle()).toEqual([0, 0, 255, 255]));
  expect(colors.at(-1)).toBe('#0000ff');
  peek(false);
  expect(lensCenter(container)).toBeNull();
});

test('a source lens turned on under a still pointer opens under it', async () => {
  const { container, rerender } = render(<SourceScene enabled={false} />);
  await frames(2);
  move(container, 30, 25);
  rerender(<SourceScene enabled />);
  await waitFor(() => expect(lensCenter(container)).toEqual({ x: 30, y: 25 }));
  await waitFor(() => expect(lensMiddle()).toEqual([0, 255, 0, 255]));
});

test('a peek begun off the host raises the lens when the pointer comes back', async () => {
  const { container } = render(<SourceScene enabled={false} />);
  await frames(2);
  giveKeys(host(container));
  act(() => {
    fireEvent.pointerLeave(host(container));
  });
  peek(true);
  await frames(2);
  expect(lensCenter(container)).toBeNull();
  move(container, 88, 25);
  await waitFor(() => expect(lensCenter(container)).toEqual({ x: 88, y: 25 }));
  await waitFor(() => expect(lensMiddle()).toEqual([255, 255, 255, 255]));
  peek(false);
  expect(lensCenter(container)).toBeNull();
});

// Where the magnified point lands on the page, against the pointer. The ring is drawn outside the box the source
// fills, so a lens positioned by its outer edge puts the aim a border-width off; and under `.lk-root`, whose resets
// make every box `border-box`, the ring also eats into that box. Both contexts, since they fail differently.
for (const lab of [false, true]) {
  const where = lab ? 'inside a lab' : 'outside a lab';

  test(`a source lens's magnified point sits under the pointer, ${where}`, async () => {
    const { container } = render(<SourceScene enabled lab={lab} />);
    await frames(2);
    move(container, 62, 25);
    await waitFor(() => expect(lensCanvas()).not.toBeNull());
    const c = lensCanvas()?.getBoundingClientRect() as DOMRect;
    const h = host(container).getBoundingClientRect();
    // The canvas is drawn for exactly the diameter, aim in its middle.
    expect(c.width).toBeCloseTo(DIAMETER, 1);
    expect(c.height).toBeCloseTo(DIAMETER, 1);
    expect(Math.abs(c.left + c.width / 2 - (h.left + 62))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(c.top + c.height / 2 - (h.top + 25))).toBeLessThanOrEqual(0.5);
  });
}

test('a placed square lens is drawn at its center, shows the point it names, and reports the aim', async () => {
  const colors: (string | null)[] = [];
  // Drawn in the host's middle, showing the middle of the blue band (50–75) at 2x: 30 page px across, so its edges
  // reach the green and white bands.
  const place = () => ({
    center: { x: 50, y: 25 },
    shows: { x: 62, y: 25 },
    width: 60,
    height: 20,
    factor: 2,
  });
  const { container } = render(
    <SourceScene enabled shape="square" place={place} onColorChange={(c) => colors.push(c)} />,
  );
  await frames(2);
  move(container, 30, 25);
  await waitFor(() => expect(lensCanvas()).not.toBeNull());
  const canvas = lensCanvas() as HTMLCanvasElement;
  const c = canvas.getBoundingClientRect();
  const h = host(container).getBoundingClientRect();
  expect(c.width).toBeCloseTo(60, 1);
  expect(c.height).toBeCloseTo(20, 1);
  expect(Math.abs(c.left + c.width / 2 - (h.left + 50))).toBeLessThanOrEqual(0.5);
  expect(Math.abs(c.top + c.height / 2 - (h.top + 25))).toBeLessThanOrEqual(0.5);

  expect(getComputedStyle(lensOf() as HTMLElement).borderTopLeftRadius).not.toBe('50%');

  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const at = (x: number): number[] => [...ctx.getImageData(x, canvas.height / 2, 1, 1).data];
  await waitFor(() => expect(lensMiddle()).toEqual([0, 0, 255, 255]));
  expect(at(2)).toEqual([0, 255, 0, 255]);
  expect(at(canvas.width - 3)).toEqual([255, 255, 255, 255]);
  // The pointer is over the green band, and that is the color reported.
  await waitFor(() => expect(colors.at(-1)).toBe('#00ff00'));
});

test('a hollow lens draws only its outline, and tells the host where it is', async () => {
  const lenses: unknown[] = [];
  const { container } = render(
    <div style={{ width: CSS_W, height: CSS_H }}>
      <LiteLoupe
        enabled
        hollow
        shape="square"
        factor={4}
        diameter={DIAMETER}
        onLens={(l) => lenses.push(l)}
      >
        <div style={{ width: CSS_W, height: CSS_H }} />
      </LiteLoupe>
    </div>,
  );
  await frames(2);
  move(container, 30, 25);
  await waitFor(() => expect(lensCenter(container)).toEqual({ x: 30, y: 25 }));
  const lens = lensOf() as HTMLElement;
  expect(lens.children).toHaveLength(0);
  expect(getComputedStyle(lens).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(getComputedStyle(lens).borderTopStyle).not.toBe('none');
  expect(lenses.at(-1)).toEqual({
    center: { x: 30, y: 25 },
    shows: { x: 30, y: 25 },
    width: DIAMETER,
    height: DIAMETER,
    factor: 4,
    shape: 'square',
  });
});

/** Four tiles side by side, each a quarter of the host wide, under a hollow lens. */
function TiledHollow({ dirtied }: { dirtied: string[][] }) {
  const surface = useTiledSurface({ onFrame: (f) => dirtied.push([...f.dirty].sort()) });
  return (
    <SurfaceContext.Provider value={surface}>
      <LiteLoupe enabled hollow diameter={20}>
        <div ref={surface.containerRef} style={{ display: 'flex', width: CSS_W, height: CSS_H }}>
          {['t0', 't1', 't2', 't3'].map((id) => (
            <div key={id} ref={(el) => surface.registerTile(id, el)} style={{ width: CSS_W / 4 }} />
          ))}
        </div>
      </LiteLoupe>
    </SurfaceContext.Provider>
  );
}

test('a hollow lens on a surface dirties the tiles it leaves and lands on, and no others', async () => {
  const dirtied: string[][] = [];
  const { container } = render(<TiledHollow dirtied={dirtied} />);
  await frames(3);
  dirtied.length = 0;

  // A 20px lens at x 15 spans 5..25: inside t0 alone.
  move(container, 15, 25);
  await waitFor(() => expect(dirtied).toEqual([['t0']]));
  dirtied.length = 0;

  // At x 40 it spans 30..50: t1, and t0 for the box it left.
  move(container, 40, 25);
  await waitFor(() => expect(dirtied).toEqual([['t0', 't1']]));
  dirtied.length = 0;

  act(() => {
    fireEvent.pointerLeave(host(container));
  });
  await waitFor(() => expect(dirtied).toEqual([['t1']]));
});

test('a still lens stays on the pointer as a toolbar above its host collapses', async () => {
  const lenses: (LoupeLens | null)[] = [];
  const page = (bar: number) => (
    <>
      <div style={{ height: bar }} />
      <div style={{ width: CSS_W, height: 200 }}>
        <LiteLoupe enabled factor={4} diameter={DIAMETER} onLens={(l) => lenses.push(l)}>
          <div style={{ width: CSS_W, height: 200 }} />
        </LiteLoupe>
      </div>
    </>
  );
  const { container, rerender } = render(page(60));
  await frames(2);
  move(container, 30, 50);
  await waitFor(() => expect(lensCenter(container)).toEqual({ x: 30, y: 50 }));
  rerender(page(0));
  await waitFor(() => expect(lensCenter(container)).toEqual({ x: 30, y: 110 }));
  expect(lenses.at(-1)?.center).toEqual({ x: 30, y: 110 });
});

/** A 100×50 host in a compact themed box styled `style`, under a lens placed below the box. */
function Boxed({ style }: { style: CSSProperties }) {
  return (
    <div data-wzl-theme="weasel" data-wzl-density="compact" data-testid="themed" style={style}>
      <div style={{ width: CSS_W, height: CSS_H }}>
        <LiteLoupe
          enabled
          diameter={DIAMETER}
          place={() => ({ center: { x: 50, y: 90 }, width: DIAMETER, height: DIAMETER })}
        >
          <div style={{ width: CSS_W, height: CSS_H }} />
        </LiteLoupe>
      </div>
    </div>
  );
}

const BOX: CSSProperties = { width: CSS_W, height: CSS_H };

/** Whether the lens is painted at its own middle, which takes pointer events for the length of the call. */
function lensIsPainted(): boolean {
  const lens = lensOf();
  if (!lens) return false;
  const r = lens.getBoundingClientRect();
  lens.inert = false;
  lens.style.pointerEvents = 'auto';
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  lens.style.pointerEvents = '';
  lens.inert = true;
  return top === lens;
}

test.each<[string, CSSProperties]>([
  ['a clip-path', { clipPath: 'inset(0)' }],
  ['paint containment', { contain: 'paint' }],
  ['a transform that clips', { transform: 'translate(30px, 20px) scale(1.5)', overflow: 'hidden' }],
  ['zoom', { zoom: 2 }],
])('a lens placed outside a themed box is drawn whole and in place under %s', async (_, style) => {
  const { container } = render(<Boxed style={{ ...BOX, transformOrigin: '0 0', ...style }} />);
  await frames(2);
  move(container, 10, 10);
  await waitFor(() => expect(lensOf()).not.toBeNull());
  const h = host(container).getBoundingClientRect();
  const scale = h.width / CSS_W;
  const l = (lensOf() as HTMLElement).getBoundingClientRect();
  expect(Math.abs(l.left + l.width / 2 - (h.left + 50 * scale))).toBeLessThanOrEqual(0.5);
  expect(Math.abs(l.top + l.height / 2 - (h.top + 90 * scale))).toBeLessThanOrEqual(0.5);
  expect(lensIsPainted()).toBe(true);
});

test('a lens stays drawn when the box around it starts to clip, in the box’s density', async () => {
  const { container, getByTestId } = render(<Boxed style={BOX} />);
  await frames(2);
  move(container, 10, 10);
  await waitFor(() => expect(lensIsPainted()).toBe(true));
  getByTestId('themed').style.contain = 'paint';
  await frames(2);
  expect(lensIsPainted()).toBe(true);
  expect(lensOf()?.closest('[data-wzl-density]')).toBe(getByTestId('themed'));
});
