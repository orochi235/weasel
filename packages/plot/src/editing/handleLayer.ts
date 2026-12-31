/**
 * What makes a plot's editable marks grabbable: a hit-only point region at
 * each handle its kind's editor names, composed into a layer whose id is the
 * kind a press reports.
 */
import {
  composeAffordanceLayer, worldPoses, paintsLayer, type Affordance, type AffordanceRegion, type ChromeState,
  type RectPose, type RenderLayer, type AnyScene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { boundsOfCoords, boxFrameOf, invert, transformPoint, type Affine, type View } from '@weasel-js/geom';
import type { PlotBox, PlotPoint } from '../marks/types';
import { plotMarkOf, plotRootOf, plotRootsIn } from '../plotScene';
import { handlesOf, plotEditorOf, type PlotHandle } from './editors';

/** The layer id the handles are composed into. */
export const PLOT_HANDLE_LAYER_ID = 'plot-handles';

/** The affordance kind a press on a handle reports. */
export const PLOT_HANDLE_AFFORDANCE_KIND = `layer:${PLOT_HANDLE_LAYER_ID}` as const;

/** What a press on a handle hands the drag, as the hit's `payload`. */
export interface PlotHandleScratch {
  rootId: string;
  markId: string;
  /** The handle, in world coordinates. */
  at: PlotPoint;
  /** Which of the mark's handles, for a mark with more than one. */
  part?: string;
}

/** A press's scratch, read back off the hit an action was handed. */
export function plotHandleScratchOf(hit: { payload?: unknown } | null | undefined): PlotHandleScratch | null {
  const p = hit?.payload;
  if (typeof p !== 'object' || p === null) return null;
  const { rootId, markId } = p as Partial<PlotHandleScratch>;
  return typeof rootId === 'string' && typeof markId === 'string' ? p as PlotHandleScratch : null;
}

/** Where the plot root `rootId`'s corner stands in the world as shown, scrolled containers' offsets included. */
export function plotOrigin(scene: AnyScene, rootId: string): PlotPoint {
  const pose = worldPoses(scene)(rootId as never) as RectPose;
  return { x: pose.x, y: pose.y };
}

/** Where a plot's own coordinates stand in the world a press arrives in, each way. A host whose plot lies elsewhere (a 3D
 *  host with a chart on a plane) casts its pointer onto that plane in `toPlot` and projects back in `fromPlot`. Either
 *  left out maps through the root's world box frame: its corner, rotation and transform. */
export interface PlotFrame {
  /** From the world to the plot `rootId`'s coordinates. */
  toPlot?: (world: PlotPoint, rootId: string) => PlotPoint;
  /** From the plot `rootId`'s coordinates to the world. */
  fromPlot?: (plot: PlotPoint, rootId: string) => PlotPoint;
}

function through(m: Affine | null, p: PlotPoint): PlotPoint {
  if (m === null) return { x: NaN, y: NaN };
  const [x, y] = transformPoint(m, p.x, p.y);
  return { x, y };
}

/** The root's world box frame in the world as shown, from one read of `scene`'s poses per call of the reader. */
const readBoxFrames = (scene: AnyScene) => {
  const poses = worldPoses(scene);
  return (rootId: string) => boxFrameOf(poses(rootId as never));
};

/** `frame` with each hook it leaves out filled with the root's world box frame in `scene`, which carries its marks. */
export function createPlotFrame(scene: AnyScene, frame: PlotFrame = {}): Required<PlotFrame> {
  return {
    toPlot: frame.toPlot ?? ((w, rootId) => { const m = readBoxFrames(scene)(rootId); return through(m && invert(m), w); }),
    fromPlot: frame.fromPlot ?? ((p, rootId) => through(readBoxFrames(scene)(rootId), p)),
  };
}

/** Per root, `frame.fromPlot` bound to it, or the root's world box frame, read once for the root. */
function plotToWorld(scene: AnyScene, frame: PlotFrame): (rootId: string) => (p: PlotPoint) => PlotPoint {
  const { fromPlot } = frame;
  if (fromPlot !== undefined) return (rootId) => (p) => fromPlot(p, rootId);
  const boxFrame = readBoxFrames(scene);
  return (rootId) => { const m = boxFrame(rootId); return (p) => through(m, p); };
}

/** The world box holding `box`'s corners once `fromPlot` has carried them out of the plot. */
function worldBox(box: PlotBox, fromPlot: (p: PlotPoint) => PlotPoint): PlotBox {
  const corners = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]]
    .flatMap(([x, y]) => { const p = fromPlot({ x: x!, y: y! }); return [p.x, p.y]; });
  const [x0, y0, x1, y1] = boundsOfCoords(corners) ?? [NaN, NaN, NaN, NaN];
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** A handle, and where the editor named it and its box in the plot's own coordinates, where a box is a true rectangle. */
interface PlacedHandle {
  handle: PlotHandleScratch & PlotHandle;
  plotAt: PlotPoint;
  plotBox?: PlotBox;
}

export function isPlotNodeEditable(scene: AnyScene, id: NodeId): boolean {
  return scene.get(id) !== undefined && !scene.isHidden(id) && !scene.isLocked(id);
}

function paintedIn(state: ChromeState) {
  const drawn = state.drawnNow?.();
  return (node: { id: string; layer: string }) => paintsLayer(state, node.layer) && drawn?.(node.id) !== null;
}

function* placedHandles(scene: AnyScene, frame: PlotFrame, painted?: ReturnType<typeof paintedIn>): Iterable<PlacedHandle> {
  const toWorld = plotToWorld(scene, frame);
  for (const rootId of plotRootsIn(scene)) {
    const root = scene.get(rootId);
    const trait = plotRootOf(root);
    const editor = trait && plotEditorOf(trait.data);
    if (trait === null || editor === null || !isPlotNodeEditable(scene, rootId)) continue;
    const out = toWorld(rootId);
    for (const id of scene.childrenOf(rootId)) {
      const node = scene.get(id);
      const mark = plotMarkOf(node);
      if (node === undefined || mark === null || !isPlotNodeEditable(scene, id) || painted?.(node) === false) continue;
      for (const handle of handlesOf(editor.handle(trait.data, { trait: mark, pose: node.pose as RectPose }))) {
        const { box, part } = handle;
        yield {
          handle: {
            rootId, markId: id, cursor: handle.cursor, at: out(handle.at),
            ...(part !== undefined ? { part } : {}),
            ...(box !== undefined ? { box: worldBox(box, out) } : {}),
          },
          plotAt: handle.at,
          ...(box !== undefined ? { plotBox: box } : {}),
        };
      }
    }
  }
}

/** Every handle in `scene` an edit may take, in world coordinates as `frame` places them, in render order. A box handle's
 *  `box` is the world box holding it, which is larger than the handle itself where the plot is turned. */
export function* plotHandles(scene: AnyScene, frame: PlotFrame = {}): Iterable<PlotHandleScratch & PlotHandle> {
  for (const { handle } of placedHandles(scene, frame)) yield handle;
}

const HIT_RADIUS_PX = 6;

/** Whether a press at `(wx, wy)` in `view` lands in a handle's region, as core's hit test reads the shapes made here. */
const regionHolds = (wx: number, wy: number, view: View) => ({ shape: s }: AffordanceRegion): boolean => s.kind === 'rect'
  ? wx >= s.x && wx <= s.x + s.width && wy >= s.y && wy <= s.y + s.height
  : s.kind === 'point' && Math.abs((wx - s.x) * view.scale.x) <= s.hitRadiusPx && Math.abs((wy - s.y) * view.scale.y) <= s.hitRadiusPx;

const inBox = (b: PlotBox, p: PlotPoint): boolean => p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;

/** The affordance the handle layer composes: a region per handle. A press is handed only the regions it lands in, and
 *  only the point handles among them when there are any, so a point handle wins over another mark's box wherever it
 *  reaches. Where a mark's own point and box handles both take a press, the one whose `at` is nearer it in the plot's
 *  coordinates does, and the box also takes the part of the point's reach nearer its `at`, so both stay reachable on a
 *  mark however narrow it is drawn (a gantt bar zoomed out: its start from its left side, its end from its right). A
 *  box handle takes a press inside the box as the plot draws it, read in the plot's own coordinates, not anywhere in
 *  the world box holding it. */
export function createPlotHandleAffordance(scene: AnyScene, frame: PlotFrame = {}): Affordance {
  const regionOf = ({ rootId, markId, at, cursor, part, box }: PlotHandleScratch & PlotHandle): AffordanceRegion => ({
    id: part === undefined ? markId : `${markId}#${part}`,
    targetId: null,
    shape: box !== undefined ? { kind: 'rect', ...box } : { kind: 'point', x: at.x, y: at.y, hitRadiusPx: HIT_RADIUS_PX },
    cursor,
    strength: 'exclusive',
    claimedKinds: ['pointer'],
    bind: () => ({ initialScratch: { rootId, markId, at, ...(part !== undefined ? { part } : {}) } satisfies PlotHandleScratch }),
  });
  const regions = (state: ChromeState): AffordanceRegion[] =>
    [...placedHandles(scene, frame, paintedIn(state))].map(({ handle }) => regionOf(handle));
  const regionsAt = (state: ChromeState, wx: number, wy: number, view: View): AffordanceRegion[] => {
    const { toPlot } = createPlotFrame(scene, frame);
    const pressIn = new Map<string, PlotPoint>();
    const pressInPlot = (rootId: string) => {
      let p = pressIn.get(rootId);
      if (p === undefined) {
        p = toPlot({ x: wx, y: wy }, rootId);
        pressIn.set(rootId, p);
      }
      return p;
    };
    const holds = regionHolds(wx, wy, view);
    const placed = [...placedHandles(scene, frame, paintedIn(state))].map((p) => ({ ...p, region: regionOf(p.handle) }));
    const markOf = (p: PlacedHandle) => `${p.handle.rootId}\u0000${p.handle.markId}`;
    const away = (p: PlacedHandle) => {
      const press = pressInPlot(p.handle.rootId);
      return Math.hypot(press.x - p.plotAt.x, press.y - p.plotAt.y);
    };
    const pointsHeld = placed.filter((p) => p.plotBox === undefined && holds(p.region));
    const under = placed.flatMap((p) => {
      if (p.plotBox === undefined) return holds(p.region) ? [p] : [];
      if (holds(p.region) && inBox(p.plotBox, pressInPlot(p.handle.rootId))) return [p];
      // The part of its own mark's point handle's reach nearer its `at` is the box's too, read there in that reach.
      const reach = pointsHeld.find((q) => markOf(q) === markOf(p) && away(p) < away(q));
      return reach === undefined ? [] : [{ ...p, region: { ...p.region, shape: reach.region.shape } as AffordanceRegion }];
    });
    // A mark whose point and box handles both take the press hands it to the nearer.
    const contested = new Set(under.filter((p) => p.plotBox !== undefined).map(markOf)
      .filter((m) => under.some((p) => p.plotBox === undefined && markOf(p) === m)));
    const nearest = new Map<string, (typeof under)[number]>();
    for (const p of under) {
      const m = markOf(p);
      if (!contested.has(m)) continue;
      const best = nearest.get(m);
      if (best === undefined || away(p) < away(best) || (away(p) === away(best) && p.plotBox === undefined)) nearest.set(m, p);
    }
    const kept = under.filter((p) => !contested.has(markOf(p)) || nearest.get(markOf(p)) === p);
    const points = kept.filter((p) => p.plotBox === undefined);
    return (points.length > 0 ? points : kept).map((p) => p.region);
  };
  return { id: PLOT_HANDLE_LAYER_ID, regions, regionsAt };
}

/** The handle layer, for a contribution's `layers` (as `createPlotEditingContribution` carries it) or `registerLayer`,
 *  its handles placed by `frame`. */
export function createPlotHandleLayer(scene: AnyScene, frame: PlotFrame = {}): RenderLayer<unknown> {
  return composeAffordanceLayer(PLOT_HANDLE_LAYER_ID, 'Plot handles', [createPlotHandleAffordance(scene, frame)]) as unknown as RenderLayer<unknown>;
}
