/**
 * A resize under a scene's quantize rule previews the pose the rule stores,
 * holding the side the drag holds, and commits that same pose.
 */
import { describe, expect, it } from 'vitest';
import { alignToGrid, poseFrameOf, snapToPitch, transformPoint, type OutputGrid } from '@weasel-js/geom';
import type { InvocationCtx, ResizeAnchor } from '@weasel-js/routing';
import { createScene, OUTPUT_GRID_KEY, quantizeSize, defaultCommitAdapter } from '@weasel-js/core/engine';
import { asNodeId, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import type { QuantizeRule } from '@weasel-js/core/engine';
import { lastTransform } from '@weasel-js/core';
import { resizeAction } from './action';
import { resizeSelectionOps } from './replay';

type Data = { kind: 'box' };
type S = Scene<Data, 'main', RectPose>;
const GRID: OutputGrid = { pitch: 0.4, origin: { x: 0, y: 0 } };
const dots = (v: number) => v / GRID.pitch;
const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;
const BOX = asNodeId('box');
const RULE: QuantizeRule<Data, RectPose> = {
  stored: ({ pose }, grid, anchor) => ({
    pose: quantizeSize(pose, snapToPitch(pose.width, grid.pitch), snapToPitch(pose.height, grid.pitch), anchor),
  }),
  drawn: ({ pose }, grid) => alignToGrid(pose, grid),
};

function makeScene(): S {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }], quantize: RULE, doc: { [OUTPUT_GRID_KEY]: GRID } });
  scene.add({ id: BOX, kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: { x: 1.13, y: 2.07, width: 10.1, height: 0.1 } });
  return scene;
}

describe('a resize under a quantize rule', () => {
  function drag(scene: S, anchor: ResizeAnchor, from: { x: number; y: number }, to: { x: number; y: number }) {
    const ctx = (at: { x: number; y: number }) => ({
      world: at,
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [BOX] }, scene },
      drag: {
        start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y },
        affordance: { kind: 'handle:corner', targetIds: [BOX], anchor },
      },
    }) as unknown as InvocationCtx;
    const invoker = resizeAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(ctx(from), undefined);
    handle.onMove!(ctx(to));
    const preview = scene.overrides.read(BOX as NodeId)?.pose as RectPose;
    handle.onEnd!(ctx(to), 'commit');
    return preview;
  }

  for (const [name, anchor, corner] of [
    ['bottom-right', { x: 'min', y: 'min' }, (p: RectPose) => ({ x: p.x + p.width, y: p.y + p.height })],
    ['top-left', { x: 'max', y: 'max' }, (p: RectPose) => ({ x: p.x, y: p.y })],
    ['top-right', { x: 'min', y: 'max' }, (p: RectPose) => ({ x: p.x + p.width, y: p.y })],
    ['bottom-left', { x: 'max', y: 'min' }, (p: RectPose) => ({ x: p.x, y: p.y + p.height })],
  ] as const) {
    it(`from the ${name} handle snaps with the opposite side held, and commits what it previewed`, () => {
      const scene = makeScene();
      const start = scene.get(BOX)!.pose;
      const held = { x: anchor.x === 'max' ? start.x + start.width : start.x, y: anchor.y === 'max' ? start.y + start.height : start.y };
      const from = corner(start);
      const preview = drag(scene, anchor, from, { x: from.x + 1.13, y: from.y + 0.91 });
      const end = scene.get(BOX)!.pose;
      expect(preview).toBeDefined();
      expect(end).toEqual(preview);
      expect(whole(dots(end.width))).toBe(true);
      expect(whole(dots(end.height))).toBe(true);
      expect(anchor.x === 'max' ? end.x + end.width : end.x).toBeCloseTo(held.x, 9);
      expect(anchor.y === 'max' ? end.y + end.height : end.y).toBeCloseTo(held.y, 9);
    });
  }

  it('replayed by command, holds the anchored side as the drag does', () => {
    const scene = makeScene();
    const start = scene.get(BOX)!.pose;
    const anchor = { x: 'max', y: 'max' } as const;
    const ops = resizeSelectionOps(scene as never, [BOX], anchor, { x: -0.11, y: -9.1, width: 1.11, height: 10.1 }, {}, 'Scale');
    scene.applyBatch(ops, 'Scale', defaultCommitAdapter(scene));
    const end = scene.get(BOX)!.pose;
    expect(whole(dots(end.width))).toBe(true);
    expect(whole(dots(end.height))).toBe(true);
    expect(end.x + end.width).toBeCloseTo(start.x + start.width, 9);
    expect(end.y + end.height).toBeCloseTo(start.y + start.height, 9);
  });

  describe('on a unit grid', () => {
    const UNIT: OutputGrid = { pitch: 1, origin: { x: 0, y: 0 } };
    function unitScene(...poses: RectPose[]): S {
      const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }], quantize: RULE, doc: { [OUTPUT_GRID_KEY]: UNIT } });
      poses.forEach((pose, i) => scene.add({ id: asNodeId(`n${i}`), kind: 'mark', layer: 'main', data: { kind: 'box' }, pose }));
      return scene;
    }
    function dragIds(scene: S, ids: NodeId[], from: { x: number; y: number }, to: { x: number; y: number }, constraints: unknown[] = [],
      { anchor = { x: 'min', y: 'free' }, shift = false, onPreview }: { anchor?: ResizeAnchor; shift?: boolean; onPreview?: () => void } = {}) {
      const ctx = (at: { x: number; y: number }) => ({
        world: at,
        screen: { x: 0, y: 0 },
        modifiers: { alt: false, ctrl: false, meta: false, shift },
        deps: { operands: { get: () => ids }, scene, resizePolicy: { constraints, expandIds: (x: string[]) => x } },
        drag: {
          start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y },
          affordance: { kind: 'handle:right', targetIds: ids, anchor },
        },
      }) as unknown as InvocationCtx;
      const invoker = resizeAction.invoker!;
      if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
      const handle = invoker.start(ctx(from), undefined);
      handle.onMove!(ctx(to));
      onPreview?.();
      handle.onEnd!(ctx(to), 'commit');
    }

    /** Whole widths, and the held side on a multiple of 10: idempotent for each anchor, and unlike under another. */
    const EDGE: QuantizeRule<Data, RectPose> = {
      stored: ({ pose }, grid, anchor) => {
        const sized = quantizeSize(pose, snapToPitch(pose.width, grid.pitch), pose.height, anchor);
        const x = anchor?.x === 'max'
          ? Math.round((sized.x + sized.width) / 10) * 10 - sized.width
          : Math.round(sized.x / 10) * 10;
        return { pose: { ...sized, x } };
      },
    };
    const edgeScene = () => {
      const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }], quantize: EDGE, doc: { [OUTPUT_GRID_KEY]: UNIT } });
      scene.add({ id: asNodeId('n0'), kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: { x: 0, y: 0, width: 20, height: 10 } });
      return scene;
    };

    it('commits the pose it previewed under a rule that snaps the held side, dragged and replayed', () => {
      const dragged = edgeScene();
      let preview: RectPose | undefined;
      dragIds(dragged, [asNodeId('n0')], { x: 0, y: 5 }, { x: 14.3, y: 5 }, [], {
        anchor: { x: 'max', y: 'free' },
        onPreview: () => { preview = dragged.overrides.read(asNodeId('n0'))?.pose as RectPose; },
      });
      expect(preview).toMatchObject({ x: 14, width: 6 });
      expect(dragged.get(asNodeId('n0'))!.pose).toMatchObject({ x: 14, width: 6 });

      const replayed = edgeScene();
      const ops = resizeSelectionOps(replayed as never, [asNodeId('n0')], { x: 'max', y: 'free' }, { x: 0.7, y: 0, width: 0.3, height: 1 }, {}, 'Scale');
      replayed.applyBatch(ops, 'Scale', defaultCommitAdapter(replayed));
      expect(replayed.get(asNodeId('n0'))!.pose).toMatchObject({ x: 14, width: 6 });
    });

    it('shows constraints the box the grid leaves', () => {
      const scene = unitScene({ x: 0, y: 0, width: 10, height: 10 });
      let current: { width: number } | undefined;
      const watch = { onEnd: (ctx: { current: Map<string, { width: number }> }) => { current = ctx.current.get('n0'); } };
      dragIds(scene, [asNodeId('n0')], { x: 10, y: 5 }, { x: 10.6, y: 5 }, [watch]);
      expect(scene.get(asNodeId('n0'))!.pose.width).toBe(11);
      expect(current?.width).toBe(11);
    });

    it("rounds a size its minimum stopped up to the next step that meets it", () => {
      const scene = unitScene();
      scene.add({ id: asNodeId('n0'), kind: 'mark', layer: 'main', data: { kind: 'box', minSize: { width: 10.4, height: 0 } } as Data, pose: { x: 0, y: 0, width: 20, height: 10 } });
      dragIds(scene, [asNodeId('n0')], { x: 20, y: 5 }, { x: 5, y: 5 });
      expect(scene.get(asNodeId('n0'))!.pose).toMatchObject({ x: 0, width: 11 });
    });

    describe('holds the fixed corner, as drawn, of', () => {
      const SKEW = [1, 0.5, 0.8, 1] as const;
      const drawn = (p: RectPose, x: number, y: number) => transformPoint(poseFrameOf(p)!, p.x + x * p.width, p.y + y * p.height);
      for (const [name, frame] of [['a quarter-turned box', { rotation: Math.PI / 2 }], ['a turned box', { rotation: 0.6 }], ['a skewed box', { transform: SKEW }]] as const) {
        for (const side of ['min', 'max'] as const) {
          it(`${name}, dragged from its ${side === 'min' ? 'right' : 'left'} edge`, () => {
            const start: RectPose = { x: 0, y: 0, width: 20, height: 20, ...frame };
            const scene = unitScene(start);
            const [held, moving, by] = side === 'min' ? [0, 1, -9.6] : [1, 0, 9.6];
            const [ax, ay] = drawn(start, moving, 0.5);
            const [dx, dy] = 'rotation' in frame ? [Math.cos(frame.rotation), Math.sin(frame.rotation)] : [SKEW[0], SKEW[1]];
            const id = asNodeId('n0');
            const seen: RectPose[] = [];
            dragIds(scene, [id], { x: ax, y: ay }, { x: ax + by * dx, y: ay + by * dy }, [], {
              anchor: { x: side, y: 'free' }, onPreview: () => seen.push(scene.overrides.read(id)!.pose as RectPose),
            });
            const end = scene.get(id)!.pose;
            expect(seen).toEqual([end]);
            expect(end.width).toBeCloseTo(10, 9);
            const [x0, y0] = drawn(start, held, 0.5);
            const [x1, y1] = drawn(end, held, 0.5);
            expect(x1).toBeCloseTo(x0, 9);
            expect(y1).toBeCloseTo(y0, 9);
          });
        }
      }
    });

    describe('stops at the first grid size that meets every minimum', () => {
      type Spec = { pose: RectPose; minSize?: { width?: number; height?: number } };
      function run(specs: Spec[], anchor: ResizeAnchor, from: { x: number; y: number }, to: { x: number; y: number }, shift = false) {
        const scene = unitScene();
        const ids = specs.map((s, i) => {
          const id = asNodeId(`n${i}`);
          scene.add({ id, kind: 'mark', layer: 'main', data: { kind: 'box', minSize: s.minSize } as Data, pose: s.pose });
          return id;
        });
        dragIds(scene, ids, from, to, [], { anchor, shift });
        return ids.map((id) => scene.get(id)!.pose);
      }
      const EDGE: ResizeAnchor = { x: 'min', y: 'free' };

      it('when the minimum is just past a step', () => {
        const box = { pose: { x: 0, y: 0, width: 20, height: 10 }, minSize: { width: 10.1 } };
        expect(run([box], EDGE, { x: 20, y: 5 }, { x: 5, y: 5 })[0]).toMatchObject({ x: 0, width: 11, height: 10 });
        const [left] = run([box], { x: 'max', y: 'free' }, { x: 0, y: 5 }, { x: 15, y: 5 });
        expect(left!.width).toBe(11);
        expect(left!.x).toBeCloseTo(9, 9);
      });

      it('on the axis only an aspect lock drives', () => {
        const [p] = run([{ pose: { x: 0, y: 0, width: 20, height: 20 }, minSize: { height: 10.4 } }], EDGE, { x: 20, y: 10 }, { x: 5, y: 10 }, true);
        expect(p).toMatchObject({ x: 0, width: 11, height: 11 });
      });

      it('for a member whose box already meets its own', () => {
        const [a, b] = run([
          { pose: { x: 0, y: 0, width: 10, height: 10 }, minSize: { width: 5.1 } },
          { pose: { x: 100, y: 0, width: 100, height: 10 } },
        ], EDGE, { x: 200, y: 5 }, { x: 60, y: 5 });
        expect(a).toMatchObject({ x: 0, width: 6 });
        expect(b!.width).toBeLessThan(60);
      });

      it('leaving alone an extent under its minimum that the drag does not change', () => {
        const [p] = run([{ pose: { x: 0, y: 0, width: 20, height: 5 }, minSize: { width: 8, height: 30 } }], EDGE, { x: 20, y: 2 }, { x: 12.4, y: 2 });
        expect(p).toMatchObject({ x: 0, y: 0, width: 12, height: 5 });
      });
    });

    it('records the resize the grid committed for Transform Again', () => {
      for (const ids of [['n0'], ['n0', 'n1']]) {
        const scene = unitScene({ x: 0, y: 0, width: 10, height: 10 }, { x: 0, y: 20, width: 10, height: 10 });
        dragIds(scene, ids.map(asNodeId), { x: 10, y: 5 }, { x: 10.6, y: 5 });
        expect(lastTransform(scene)).toMatchObject({ kind: 'scale', to: { x: expect.closeTo(0, 9), width: expect.closeTo(1.1, 9) } });
      }
    });

    it('reports a derived node by its own box, as the grid changed its source', () => {
      const scene = unitScene();
      const [source, owner] = [asNodeId('source'), asNodeId('owner')];
      scene.add({ id: source, kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: { x: 5, y: 0, width: 10, height: 10 } });
      // An effect drawing twice as wide as its source, about its center.
      scene.add({
        id: owner, kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: { x: 0, y: 0, width: 0, height: 0 }, dependsOn: [source],
        derivePose: (_node, [dep]) => ({ x: dep!.pose.x - dep!.pose.width / 2, y: dep!.pose.y, width: 2 * dep!.pose.width, height: dep!.pose.height }),
      });
      let current: { x: number; width: number } | undefined;
      const watch = { onEnd: (ctx: { current: Map<string, { x: number; width: number }> }) => { current = ctx.current.get('owner'); } };
      dragIds(scene, [owner], { x: 20, y: 5 }, { x: 25.2, y: 5 }, [watch]);
      expect(scene.get(source)!.pose.width).toBe(13);
      expect(current!.width).toBeCloseTo(26, 9);
      const last = lastTransform(scene);
      if (last?.kind !== 'scale') throw new Error('expected a scale');
      expect(last.to.width).toBeCloseTo(1.3, 9);
    });
  });
});
