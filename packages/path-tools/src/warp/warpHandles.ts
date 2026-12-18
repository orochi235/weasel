/**
 * The controls of the warp over the operands (the selection, unless a host
 * sources its own), as a hit-tested layer: a plane warp's
 * corners and the quad they make, a cloth warp's mesh points and the grid
 * lines through them, a pin warp's pins. Over operands holding no warp of
 * the kind, the controls of a fresh one are shown where it would start.
 */
import {
  transformPoint, ellipsePath, pathFromD, polylineFromPoints, type Affine, type Point, type PolygonPath,
} from '@weasel-js/geom';
import { pathWarpMap, warpControls, type PathWarp } from '@weasel-js/geom/warp';
import type { DrawCommand } from '@weasel-js/renderer';
import {
  type Affordance, type AffordanceRegion, type ChromeState, CHROME_COLORS, chromeColorFrom, composeAffordanceLayer, PATH_OVERLAY_SIZES,
  type RenderLayer, type View, viewToTransform, worldToScreen, type AnyScene,
} from '@weasel-js/core';
import { type CreateOutlinesAdapter } from '../outlines/createOutlines';
import { warpLeavesOf } from './warpSelection';
import type { WarpHandleScratch, WarpLive } from './warpActions';
import { freshWarp, freshWarpBox, splitByWarp, type WarpKind, type WarpSettings } from './warpTargets';
import type { WarpRect } from '@weasel-js/geom/warp';

/** The id of the layer showing a `kind` warp's controls. A binding reaches
 *  its controls through `affordance:layer:<id>`. */
export const warpLayerId = (kind: WarpKind): string => `warp-${kind}`;

/** What the layer reads, live, on every paint and hit-test. */
export interface WarpHandleLayerSource {
  kind: WarpKind;
  /** Whether to show anything: the tool owning the layer is active. */
  active(): boolean;
  /** What a fresh warp is made with. */
  settings(): WarpSettings;
  scene(): AnyScene | undefined;
  /** The ids the warp actions act on; absent, the selection. */
  operands?(): readonly string[] | undefined;
  /** What tells text from other nodes; absent, text gets no controls. */
  outlines?(): Pick<CreateOutlinesAdapter, 'getOutline'> | undefined;
  live: WarpLive;
}

interface ControlGroup {
  warpId: string | null;
  warp: PathWarp;
  /** The path the warp is laid over, in the warp's frame. */
  source: PolygonPath;
  toWorld: Affine;
}

const HIT_PX = 8;
const SIZE_PX = PATH_OVERLAY_SIZES.anchorSizePx;
const PIN_RADIUS_PX = PATH_OVERLAY_SIZES.handleDotRadiusPx;
const LINE_SAMPLES = 12;
const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

/** A closed polygon around `box`: what a fresh warp over text alone is laid on. */
const boxPath = (b: WarpRect): PolygonPath =>
  pathFromD(`M ${b.x} ${b.y} H ${b.x + b.width} V ${b.y + b.height} H ${b.x} Z`) as PolygonPath;

/** One group per warp the operands share, then one for a fresh warp over
 *  whatever of their paths hold none and their text. */
function groupsOf(src: WarpHandleLayerSource, state: ChromeState): ControlGroup[] {
  const scene = src.scene();
  if (!scene || !src.active()) return [];
  const outlines = src.outlines?.();
  const leaves = warpLeavesOf(scene, src.operands?.() ?? state.selection, outlines, (id) => src.live.get(id));
  const { held, bare } = splitByWarp(leaves.paths, src.kind);
  const box = freshWarpBox(scene, leaves, src.kind);
  const out: ControlGroup[] = [];
  const seen = new Set<string>();
  for (const t of held) {
    if (seen.has(t.held.id)) continue;
    seen.add(t.held.id);
    out.push({ warpId: t.held.id, warp: t.held.warp, source: t.held.source, toWorld: t.toWorld });
  }
  if (box) out.push({ warpId: null, warp: freshWarp(src.kind, box, src.settings()), source: bare[0]?.path ?? boxPath(box), toWorld: IDENTITY });
  return out;
}

/** A control's face and edge in the view `state` is for. */
const lookIn = (state: ChromeState, width: number) => ({
  fill: { paint: { kind: 'solid' as const, color: chromeColorFrom(state, CHROME_COLORS.anchorFill) } },
  stroke: { paint: { kind: 'solid' as const, color: chromeColorFrom(state, CHROME_COLORS.anchor) }, width },
});

const toWorld = (m: Affine, p: Point): Point => {
  const [x, y] = transformPoint(m, p.x, p.y);
  return { x, y };
};

function pinPaint(view: View, at: { x: number; y: number }, state: ChromeState): DrawCommand[] {
  const [x, y] = worldToScreen(at.x, at.y, viewToTransform(view));
  const r = PIN_RADIUS_PX;
  return [{
    kind: 'path',
    path: ellipsePath({ x: x - r, y: y - r, width: 2 * r, height: 2 * r }),
    ...lookIn(state, 2),
  }];
}

/** The lines a group's controls hang on, in world space: a plane warp's quad,
 *  a cloth warp's grid lines carried through the mesh. */
function guideLines(group: ControlGroup): Point[][] {
  const { warp, toWorld: m } = group;
  if (warp.kind === 'plane') {
    const c = warp.corners.map((p) => toWorld(m, p));
    return [[...c, c[0]]];
  }
  if (warp.kind !== 'cloth') return [];
  const map = pathWarpMap(warp, group.source);
  const { box, mesh } = warp;
  const at = (u: number, v: number) => toWorld(m, map({ x: box.x + u * box.width, y: box.y + v * box.height }));
  const lines: Point[][] = [];
  for (let i = 0; i <= mesh.rows; i++) {
    const n = mesh.cols * LINE_SAMPLES;
    lines.push(Array.from({ length: n + 1 }, (_, k) => at(k / n, i / mesh.rows)));
  }
  for (let j = 0; j <= mesh.cols; j++) {
    const n = mesh.rows * LINE_SAMPLES;
    lines.push(Array.from({ length: n + 1 }, (_, k) => at(j / mesh.cols, k / n)));
  }
  return lines;
}

function warpAffordance(src: WarpHandleLayerSource): Affordance {
  const id = warpLayerId(src.kind);
  return {
    id,
    regions(state): readonly AffordanceRegion[] {
      const out: AffordanceRegion[] = [];
      for (const group of groupsOf(src, state)) {
        warpControls(group.warp).forEach((local, index) => {
          const p = toWorld(group.toWorld, local);
          out.push({
            id: `${group.warpId ?? 'fresh'}:${index}`,
            targetId: null,
            shape: { kind: 'point', x: p.x, y: p.y, hitRadiusPx: HIT_PX },
            paint: group.warp.kind === 'pin'
              ? { kind: 'custom', draw: ({ world, view, state: drawn }) => pinPaint(view, world, drawn) }
              : {
                kind: 'square',
                sizePx: SIZE_PX,
                ...lookIn(state, 1),
              },
            cursor: 'move',
            strength: 'exclusive',
            claimedKinds: ['pointer'],
            bind: () => ({ initialScratch: { warpId: group.warpId, index } satisfies WarpHandleScratch }),
          });
        });
      }
      return out;
    },
    decorate(state, view) {
      const t = viewToTransform(view);
      const { stroke } = lookIn(state, 1);
      const out: DrawCommand[] = [];
      for (const group of groupsOf(src, state)) {
        for (const line of guideLines(group)) {
          const screen = line.map((p) => {
            const [x, y] = worldToScreen(p.x, p.y, t);
            return { x, y };
          });
          out.push({ kind: 'path', path: polylineFromPoints(screen), stroke });
        }
      }
      return out;
    },
  };
}

/**
 * The layer, for `CanvasExtensionApi.registerLayer` — the attach route that
 * is hit-tested. Its guide lines paint before its controls, so a control is
 * never hidden under a line.
 */
export function createWarpHandleLayer(src: WarpHandleLayerSource): RenderLayer<unknown> {
  const lines: Affordance = { id: `${warpLayerId(src.kind)}:lines`, regions: () => [], decorate: warpAffordance(src).decorate };
  const controls: Affordance = { ...warpAffordance(src), decorate: undefined };
  return composeAffordanceLayer(warpLayerId(src.kind), 'Warp controls', [lines, controls]) as unknown as RenderLayer<unknown>;
}
