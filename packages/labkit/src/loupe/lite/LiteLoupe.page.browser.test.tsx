import '@weasel-js/theme/tokens.css';
import '../../styles.less';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import type { LensSource } from '../sources/lensSource';
import { createPixelSource } from '../sources/pixelSource';
import { LiteLoupe } from './LiteLoupe';

// What the page around a lens's host does to it: clips it, scales it, reflects it. Only layout and paint show that.

afterEach(cleanup);

const CSS_W = 100;
const CSS_H = 50;
const DIAMETER = 40;

const frames = (n: number): Promise<void> =>
  new Promise((resolve) => {
    const step = (k: number): void => {
      if (k === 0) resolve();
      else requestAnimationFrame(() => step(k - 1));
    };
    step(n);
  });

const lensOf = () => document.querySelector<HTMLElement>('.lk-loupe');

function host(container: HTMLElement): HTMLElement {
  const h = container.querySelector<HTMLElement>('.lk-loupe-host');
  if (!h) throw new Error('no host');
  return h;
}

/** Moves the pointer to a client offset from the host's top left as drawn. */
function move(container: HTMLElement, x: number, y: number): void {
  const h = host(container);
  const r = h.getBoundingClientRect();
  fireEvent.pointerMove(h, { clientX: r.left + x, clientY: r.top + y });
}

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

const onFrame = (run: () => void) => {
  requestAnimationFrame(run);
};

/** A canvas green left of its middle and blue right of it, under a lens over that middle, in a lab body. */
function TwoTone({
  body,
  own,
  onPick,
}: {
  body: CSSProperties;
  own: CSSProperties;
  onPick: (hex: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [pixels] = useState(() =>
    createPixelSource<unknown>({
      source: () => ref.current?.getContext('2d') ?? null,
      host: () => ref.current,
      onFrame,
    }),
  );
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) throw new Error('no 2d');
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(0, 0, CSS_W / 2, CSS_H);
    ctx.fillStyle = '#0000ff';
    ctx.fillRect(CSS_W / 2, 0, CSS_W / 2, CSS_H);
  }, []);
  return (
    <div className="lk-root">
      <div className="lk-lab__body" style={{ position: 'relative', width: CSS_W, ...body }}>
        <div style={{ width: CSS_W, height: CSS_H, ...own }}>
          <LiteLoupe
            enabled
            dropping
            source={pixels}
            factor={4}
            onPick={onPick}
            place={() => ({ center: { x: 50, y: 25 }, width: DIAMETER, height: DIAMETER })}
          >
            <canvas
              ref={ref}
              width={CSS_W}
              height={CSS_H}
              style={{ display: 'block', width: CSS_W, height: CSS_H }}
            />
          </LiteLoupe>
        </div>
      </div>
    </div>
  );
}

const FLIP: CSSProperties = { transform: 'scaleX(-1)' };

test.each<[string, CSSProperties, CSSProperties, string]>([
  ['nothing reflected', {}, {}, '#0000ff'],
  ['only the host reflected', {}, FLIP, '#00ff00'],
  ['only the lab body reflected', FLIP, FLIP, '#0000ff'],
  ['host and lab body reflected alike', FLIP, {}, '#00ff00'],
])('the lens draws at a point what a pick there reads, with %s', async (_, body, own, right) => {
  const picks: string[] = [];
  const { container } = render(<TwoTone body={body} own={own} onPick={(hex) => picks.push(hex)} />);
  await frames(2);
  move(container, 50, 25);
  await waitFor(() => expect(lensOf()?.querySelector('canvas')).toBeTruthy());
  await frames(2);
  const canvas = lensOf()?.querySelector('canvas') as HTMLCanvasElement;
  // Which way the canvas runs on the page: the body's reflection and the lens's own together.
  const runs = (body === FLIP ? -1 : 1) * (canvas.style.transform === 'scale(-1, 1)' ? -1 : 1);
  const x = canvas.width / 2 + runs * 10 * (canvas.width / DIAMETER);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const drawn = [...ctx.getImageData(Math.round(x), canvas.height / 2, 1, 1).data].slice(0, 3);
  expect(`#${drawn.map((v) => v.toString(16).padStart(2, '0')).join('')}`).toBe(right);

  const h = host(container);
  const r = h.getBoundingClientRect();
  const at = { clientX: r.left + 60, clientY: r.top + 25, button: 0, pointerId: 1 };
  fireEvent.pointerMove(h, at);
  fireEvent.pointerDown(h, { ...at, buttons: 1 });
  fireEvent.pointerUp(h, at);
  fireEvent.click(h, at);
  await waitFor(() => expect(picks.at(-1)).toBe(right));
});

test('a pick at a square lens’s corner goes by the corner drawn, its host at twice the scale of the page', async () => {
  /** Whether each color asked for was asked through the lens. */
  const asked: boolean[] = [];
  const source: LensSource<unknown> = {
    kind: 'live',
    produces: 'dom',
    label: () => 'Red',
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
    sample(_, through) {
      asked.push(through !== undefined);
      return '#ff0000';
    },
  };
  const { container } = render(
    <div style={{ transform: 'scale(2)', transformOrigin: '0 0', width: CSS_W, height: CSS_H }}>
      <LiteLoupe
        enabled
        dropping
        shape="square"
        source={source}
        place={() => ({ center: { x: 50, y: 25 }, width: DIAMETER, height: DIAMETER })}
      >
        <div style={{ width: CSS_W, height: CSS_H }} />
      </LiteLoupe>
    </div>,
  );
  await frames(2);
  move(container, 100, 50);
  await waitFor(() => expect(lensOf()).not.toBeNull());
  const lens = lensOf() as HTMLElement;
  lens.style.borderRadius = '20px';
  const l = lens.getBoundingClientRect();
  const inner = { x: l.left + lens.clientLeft, y: l.top + lens.clientTop };
  const radius = 20 - lens.clientLeft;
  // Along the corner's diagonal, the drawn edge lies this far in on each axis.
  const edge = radius * (1 - Math.SQRT1_2);
  const covered = (d: number): boolean => {
    lens.inert = false;
    lens.style.pointerEvents = 'auto';
    const top = document.elementFromPoint(inner.x + d, inner.y + d);
    lens.style.pointerEvents = '';
    lens.inert = true;
    return !!top && lens.contains(top);
  };
  expect(covered(edge + 1)).toBe(true);
  const through: boolean[] = [];
  for (const d of [edge - 2, edge + 1]) {
    const h = host(container);
    const at = { clientX: inner.x + d, clientY: inner.y + d, button: 0, pointerId: 1 };
    asked.length = 0;
    fireEvent.pointerDown(h, { ...at, buttons: 1 });
    fireEvent.pointerUp(h, at);
    fireEvent.click(h, at);
    through.push(asked.some(Boolean));
  }
  expect(through).toEqual([false, true]);
});
