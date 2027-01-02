import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { canvasToClient, clientToCanvas, contentBoxOf } from './clientToCanvas';

// The pixel under a client point is read off a screenshot, so it is the browser's answer and not the mapping's.

const RULES = `
  .frame { position: absolute; left: 20px; top: 30px; transform-origin: 0 0; background: #fff; }
  .scaled { transform: scale(1.5); }
  .surface {
    display: block; width: 200px; height: 100px;
    border: 3px solid #00f; padding: 5px 7px; background: #fff;
  }
`;

const RED = [255, 0, 0];
const GREEN = [0, 160, 0];

afterEach(() => {
  document.body.replaceChildren();
});

/** A bordered, padded canvas of 200 × 100 CSS px with a 400 × 200 buffer, green but for a red 4 × 4 CSS px square at
 *  (60, 40), in a frame an ancestor transform may scale, or `css` may transform otherwise. */
function mount(scaled: boolean, css = ''): { frame: HTMLElement; canvas: HTMLCanvasElement } {
  const style = document.createElement('style');
  style.textContent = RULES;
  const frame = document.createElement('div');
  frame.className = scaled ? 'frame scaled' : 'frame';
  if (css) frame.style.cssText = css;
  const canvas = document.createElement('canvas');
  canvas.className = 'surface';
  canvas.width = 400;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${GREEN.join(',')})`;
  ctx.fillRect(0, 0, 400, 200);
  ctx.fillStyle = `rgb(${RED.join(',')})`;
  ctx.fillRect(120, 80, 8, 8);
  frame.append(canvas);
  document.body.append(style, frame);
  return { frame, canvas };
}

async function shot(el: HTMLElement): Promise<ImageData> {
  const base64 = await page.screenshot({ element: el, save: false });
  const img = new Image();
  img.src = `data:image/png;base64,${base64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** The screenshot's RGB at client point `p`, `img` being a shot of `el`. */
function rgbAt(img: ImageData, el: HTMLElement, p: readonly [number, number]): number[] {
  const r = el.getBoundingClientRect();
  const x = Math.floor((p[0] - r.left) * (img.width / r.width));
  const y = Math.floor((p[1] - r.top) * (img.height / r.height));
  const i = (y * img.width + x) * 4;
  return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!];
}

const near = (a: number[], b: number[]) => a.every((v, k) => Math.abs(v - b[k]!) <= 8);

for (const scaled of [false, true]) {
  const under = scaled ? ' under an ancestor scale' : '';

  it(`measures a bordered, padded canvas's content box${under}`, () => {
    const { canvas } = mount(scaled);
    const k = scaled ? 1.5 : 1;
    const r = canvas.getBoundingClientRect();
    expect(contentBoxOf(canvas)).toEqual({
      left: r.left + 10 * k, top: r.top + 8 * k, width: 200, height: 100, scale: { x: k, y: k },
    });
  });

  it(`maps a point on a bordered, padded canvas onto the pixel under it${under}`, async () => {
    const { frame, canvas } = mount(scaled);
    const client = canvasToClient(canvas, 62, 42);
    const img = await shot(frame);
    expect(rgbAt(img, frame, client)).toSatisfy((rgb: number[]) => near(rgb, RED));
    // A point just outside the square, on the side the border box's corner would have put it, is green.
    expect(rgbAt(img, frame, canvasToClient(canvas, 52, 34))).toSatisfy((rgb: number[]) => near(rgb, GREEN));
    const [x, y] = clientToCanvas(canvas, ...client)!;
    expect(x).toBeCloseTo(62, 6);
    expect(y).toBeCloseTo(42, 6);
  });
}

for (const border of [0, 4]) {
  it(`maps a point on an outermost svg under an ancestor scale(2)${border ? ', bordered' : ''}`, () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'position: absolute; left: 20px; top: 30px; transform-origin: 0 0; transform: scale(2)';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '200');
    svg.setAttribute('height', '100');
    svg.style.cssText = `display: block; border: ${border}px solid #00f`;
    frame.append(svg);
    document.body.append(frame);
    const r = svg.getBoundingClientRect();
    const box = contentBoxOf(svg);
    expect(box.scale.x).toBeCloseTo(2, 6);
    expect(box.scale.y).toBeCloseTo(2, 6);
    expect(box.width).toBeCloseTo(200, 6);
    expect(box.height).toBeCloseTo(100, 6);
    const [x, y] = clientToCanvas(svg, r.left + 2 * border + 100, r.top + 2 * border + 40)!;
    expect(x).toBeCloseTo(50, 6);
    expect(y).toBeCloseTo(20, 6);
  });
}

// A reflection: the scale is negative on the axis it runs backward, and the box's left/top is where the canvas's own
// (0, 0) is drawn, so the same formulas map. The pixel under the mapped point is still the browser's answer.
const MIRRORS: readonly { name: string; css: string; sx: number; sy: number }[] = [
  { name: 'scaleX(-1)', css: 'transform: scaleX(-1)', sx: -1, sy: 1 },
  { name: 'scaleY(-1)', css: 'transform: scaleY(-1)', sx: 1, sy: -1 },
  { name: 'scale: -1 1', css: 'scale: -1 1', sx: -1, sy: 1 },
  { name: 'a mirror and a zoom', css: 'transform: scale(-1.5, 1.5)', sx: -1.5, sy: 1.5 },
];

for (const { name, css, sx, sy } of MIRRORS) {
  it(`maps a point on a bordered, padded canvas onto the pixel under it under ${name}`, async () => {
    // On screen whichever way it runs: a reflected x axis draws it leftward from `left`.
    const left = sx < 0 ? 360 : 20;
    const { frame, canvas } = mount(false, `position: absolute; left: ${left}px; top: 300px; transform-origin: 0 0; ${css}`);
    const box = contentBoxOf(canvas);
    expect(box.scale.x).toBeCloseTo(sx, 6);
    expect(box.scale.y).toBeCloseTo(sy, 6);
    expect(box.width).toBeCloseTo(200, 6);
    expect(box.height).toBeCloseTo(100, 6);
    const client = canvasToClient(canvas, 62, 42);
    const img = await shot(frame);
    expect(rgbAt(img, frame, client)).toSatisfy((rgb: number[]) => near(rgb, RED));
    expect(rgbAt(img, frame, canvasToClient(canvas, 52, 34))).toSatisfy((rgb: number[]) => near(rgb, GREEN));
    const [x, y] = clientToCanvas(canvas, ...client)!;
    expect(x).toBeCloseTo(62, 6);
    expect(y).toBeCloseTo(42, 6);
  });
}

it('maps the corner of a canvas mirrored by scaleX(-1) to its drawn right edge', () => {
  const { canvas } = mount(false, 'position: absolute; left: 360px; top: 300px; transform-origin: 0 0; transform: scaleX(-1)');
  const r = canvas.getBoundingClientRect();
  // Ten client px in from the drawn left edge, inside the 3px border and 7px padding, is 10 px short of the far side.
  const [x] = clientToCanvas(canvas, r.left + 10 + 10, r.top + 20)!;
  expect(x).toBeCloseTo(190, 6);
});

// `left` keeps the whole drawn box inside the 414px viewport: a screenshot clips what runs past it.
it.each([
  ['rotate(90deg)', 160],
  ['skewX(24deg)', 20],
  ['rotate(30deg) scaleX(-1)', 320],
] as const)(
  'maps the raster under %s to and from client coordinates',
  async (transform, left) => {
    const { frame, canvas } = mount(false, `left: ${left}px; top: 140px; transform: ${transform}`);
    const drawn = frame.getBoundingClientRect();
    expect(drawn.left).toBeGreaterThanOrEqual(0);
    expect(drawn.right).toBeLessThanOrEqual(window.innerWidth);
    const client = canvasToClient(canvas, 62, 42);
    const img = await shot(frame);
    expect(rgbAt(img, frame, client)).toSatisfy((rgb: number[]) => near(rgb, RED));
    const [x, y] = clientToCanvas(canvas, ...client)!;
    expect(x).toBeCloseTo(62, 6);
    expect(y).toBeCloseTo(42, 6);
  },
);
