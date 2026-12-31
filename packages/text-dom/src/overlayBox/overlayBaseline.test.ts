import { afterEach, expect, it, vi } from 'vitest';
import { resolveTextStyle } from '@weasel-js/text';
import { baselineDrop } from './overlayBaseline';

vi.mock('@weasel-js/text', async (load) => ({
  ...(await load<typeof import('@weasel-js/text')>()),
  layoutTextPose: () => ({ laid: { lines: [{ baselineY: 18 }] } }),
}));

const LINE = 20;
const BASELINE = 15;
let baseline = BASELINE;

/** Lay the probe out as a browser would, its baseline BASELINE down the line, and report each
 *  point through `m`, the transform on its ancestors. */
function stubLayout(m: (x: number, y: number) => [number, number]): void {
  const point = (x: number, y: number): DOMRect => {
    const [sx, sy] = m(x, y);
    return new DOMRect(sx, sy, 0, 0);
  };
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.style.display === 'inline-block') return point(0, baseline);
    if (this.style.position === 'absolute') return point(parseFloat(this.style.left) || 0, parseFloat(this.style.top) || 0);
    return new DOMRect();
  });
}

function drop(textRendering: string, doc = document): number {
  const parent = doc.createElement('div');
  const el = doc.createElement('div');
  parent.appendChild(el);
  Object.assign(el.style, { fontFamily: 'serif', fontSize: '16px', lineHeight: `${LINE}px`, textRendering });
  const style = resolveTextStyle({ fontSize: 16 });
  return baselineDrop(el, style, { x: 0, y: 0, width: 200, height: 40, fontSize: 16 }, LINE / 16);
}

afterEach(() => {
  vi.restoreAllMocks();
  baseline = BASELINE;
  delete (document as { fonts?: unknown }).fonts;
});

it('reads the CSS baseline under a turned ancestor', () => {
  const turn = Math.PI / 6;
  const [c, s] = [Math.cos(turn) * 2, Math.sin(turn) * 2];
  stubLayout((x, y) => [10 + c * x - s * y, 20 + s * x + c * y]);
  expect(drop('optimizeLegibility')).toBeCloseTo(18 - BASELINE, 6);
});

it('reads it under a skew', () => {
  stubLayout((x, y) => [x + 0.5 * y, y]);
  expect(drop('optimizeSpeed')).toBeCloseTo(18 - BASELINE, 6);
});

it('measures afresh while fonts load and after they finish, so a replaced face is not served its old baseline', () => {
  const fonts = Object.assign(new EventTarget(), { status: 'loaded', [Symbol.iterator]: [][Symbol.iterator].bind([]) });
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
  stubLayout((x, y) => [x, y]);
  expect(drop('auto')).toBeCloseTo(18 - BASELINE, 6);
  baseline = 12;
  fonts.status = 'loading';
  expect(drop('auto')).toBeCloseTo(18 - 12, 6);
  baseline = 11;
  fonts.status = 'loaded';
  fonts.dispatchEvent(new Event('loadingdone'));
  expect(drop('auto')).toBeCloseTo(18 - 11, 6);
});


it('measures separately in documents with the same CSS font', () => {
  stubLayout((x, y) => [x, y]);
  expect(drop('geometricPrecision')).toBeCloseTo(18 - BASELINE, 6);
  baseline = 10;
  const other = document.implementation.createHTMLDocument();
  expect(drop('geometricPrecision', other)).toBeCloseTo(18 - 10, 6);
});

it('measures again when a loaded face is removed without a load event', () => {
  const faces = new Set([{ family: 'serif', status: 'loaded' }]);
  const fonts = Object.assign(new EventTarget(), { status: 'loaded', [Symbol.iterator]: faces.values.bind(faces) });
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
  stubLayout((x, y) => [x, y]);
  expect(drop('auto')).toBeCloseTo(18 - BASELINE, 6);
  faces.clear();
  baseline = 10;
  expect(drop('auto')).toBeCloseTo(18 - 10, 6);
});
