/**
 * Property tests of what the page renders from what Node sends: a scene of random marks, sent and revived as the
 * page revives it, plans the same render as the scene itself, alike every time, and sends as the same bytes again;
 * sending reads the caller's scene and leaves it as it was; and a request is refused in Node exactly when
 * `renderSceneToPixels` would refuse its rect and scale in the page, so a request that cannot render never starts a
 * browser.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  createScene, pixelRenderSize, planPixelRender, loadScene, type RectPose, type SavedScene,
} from '@weasel-js/core';
import { tagTypedArrays, pathFromD } from '@weasel-js/geom';
import { MAX_RESULT_BYTES, readPageRequest, sceneFromWire, sceneToWire } from './protocol';

function runs(n: number): { numRuns: number; seed?: number } {
  const deep = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
  return Number.isSafeInteger(deep) && deep > n ? { numRuns: deep, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: n };
}
const timeoutFor = (n: number, msPerRun: number): number => Math.max(5_000, runs(n).numRuns * msPerRun);

const n = fc.double({ min: -200, max: 200, noNaN: true });
const color = fc.constantFrom('#d03030', '#00a0ff80', 'transparent', 'rgb(1, 2, 3)');
const mark = fc.record({
  x: n, y: n, width: fc.double({ min: 0, max: 100, noNaN: true }), height: fc.double({ min: 0, max: 100, noNaN: true }),
  shape: fc.constantFrom('rect', 'ellipse', 'star', 'path'), fill: fc.option(color, { nil: undefined }),
  stroke: fc.option(fc.tuple(color, fc.double({ min: 0, max: 5, noNaN: true })), { nil: undefined }),
  name: fc.constantFrom('a', '__proto__', 'constructor', 'é😀'),
});

type Mark = typeof mark extends fc.Arbitrary<infer T> ? T : never;

function sceneOf(marks: Mark[]) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const m of marks) {
    const style = {
      ...(m.fill ? { fill: { paint: { color: m.fill } } } : {}),
      ...(m.stroke ? { stroke: { paint: { color: m.stroke[0] }, width: m.stroke[1] } } : {}),
    };
    const data = m.shape === 'path'
      ? { path: pathFromD('M0 20 C10 -10 40 30 50 0'), ...style }
      : { shape: m.shape, points: 5, ...style };
    // Defined, as JSON.parse would, so a `__proto__` key is the data's own.
    Object.defineProperty(data, m.name, { value: m.x, enumerable: true, writable: true, configurable: true });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: m.x, y: m.y, width: m.width, height: m.height }, data });
  }
  return scene;
}

const rect = { sourceRect: { x: -50, y: -50, width: 300, height: 200 }, scale: { x: 0.75, y: 1.25 } };

describe('a scene sent to the page', () => {
  it('plans the render the scene itself plans, alike every time, and sends as the same bytes again', async () => {
    await fc.assert(fc.property(fc.array(mark, { maxLength: 6 }), (marks) => {
      const scene = sceneOf(marks);
      const before = JSON.stringify(sceneToWire(scene));
      const wire = JSON.parse(before) as object;
      const revived = loadScene(sceneFromWire(wire) as SavedScene<unknown, string, unknown>);
      // As JSON, where a pose's `-0`, which a snapshot sends as `0`, plans the same pixels.
      const plan = (s: typeof scene) => JSON.stringify(tagTypedArrays(planPixelRender({ scene: s, ...rect })));
      const own = plan(scene);
      expect(plan(revived as typeof scene)).toBe(own);
      expect(plan(scene)).toBe(own);
      expect(JSON.stringify(sceneToWire(revived))).toBe(before);
      expect(JSON.stringify(sceneToWire(scene))).toBe(before);
    }), runs(100));
  }, timeoutFor(100, 30));

  it('leaves the snapshot it is handed as it was', async () => {
    await fc.assert(fc.property(fc.array(mark, { maxLength: 4 }), (marks) => {
      const snapshot = sceneOf(marks).toJSON();
      const written = JSON.stringify(tagTypedArrays(snapshot));
      sceneToWire(snapshot);
      sceneFromWire(sceneToWire(snapshot));
      expect(JSON.stringify(tagTypedArrays(snapshot))).toBe(written);
    }), runs(100));
  }, timeoutFor(100, 10));
});

describe('a request Node sends', () => {
  const edge = fc.oneof(
    fc.constantFrom(0, -0, -1, 1, 1e-300, -1e-300, Number.MIN_VALUE, 1e300, -1e300),
    fc.double({ min: -50, max: 50, noNaN: true }),
  );
  // Whole sizes, since `fc.double` draws mostly tiny ones: of 400 requests about 157 are drawable (sd 10) and 23 too big
  // for one result (sd 4.4), well clear of the counts asked for below.
  const side = fc.oneof(edge, fc.integer({ min: 1, max: 20_000 }));
  const factor = fc.oneof(edge, fc.integer({ min: -50, max: 50 }));
  it('is refused exactly when the page would refuse its rect and scale', async () => {
    let refused = 0;
    let read = 0;
    let big = 0;
    const empty = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    await fc.assert(fc.property(fc.record({ x: edge, y: edge, width: side, height: side }), fc.record({ x: factor, y: factor }), (sourceRect, scale) => {
      let page: unknown;
      try {
        planPixelRender({ scene: empty, sourceRect, scale });
      } catch (err) {
        page = err;
      }
      const node = (() => {
        try {
          readPageRequest({ scene: {}, sourceRect, scale, format: 'rgba' });
          return undefined;
        } catch (err) {
          return err;
        }
      })();
      // Node also refuses a render whose pixels one result cannot carry, which the page would draw and then fail to send.
      const tooBig = page === undefined && (({ width, height }) => width * height * 4 > MAX_RESULT_BYTES)(pixelRenderSize(sourceRect, scale));
      expect(node !== undefined, `page: ${String(page)}; node: ${String(node)}`).toBe(page !== undefined || tooBig);
      if (page) refused++;
      else read++;
      if (tooBig) big++;
    }), runs(400));
    expect(refused).toBeGreaterThan(50);
    expect(read).toBeGreaterThan(50);
    expect(big).toBeGreaterThan(5);
  }, timeoutFor(400, 1));
});
