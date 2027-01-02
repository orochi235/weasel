/**
 * Knead's drag: the outlines under a round brush follow the pointer,
 * text included once the brush reaches it, as one undo entry per stroke.
 */
import {
  type ActionDeps, ActionDisabledReason, defineAction, type InvocationCtx, type OngoingHandle, resolveParams,
} from '@weasel-js/routing';
import { pref, PX_UNIT } from '@weasel-js/prefs-schema';
import { countPathAnchors, pxExtent, kneadPathTracked, type PolygonPath, type Point, type Rect } from '@weasel-js/geom';
import { brushRing } from '@weasel-js/cursor';
import {
  anchorDataPatch, commitOps, drawnAabbOf, reshapeOps, shownNodeOf, withPath, type PathNode, pathOperationTags,
} from '@weasel-js/core';
import { icon } from '../icons.gen';
import { kneadTargets } from './kneadTargets';
import { outlineSession } from '../shared/outlineSession';
import type {} from '../actionParamSchema';
import { isFiniteNumber } from '@weasel-js/registry';
import * as groups from '@weasel-js/core/groups';

/** The brush's radius in screen px when no param gives one. */
export const DEFAULT_KNEAD_RADIUS_PX = 40;
/** How much of the pointer's motion the outline under the brush's center follows,
 *  when no param gives it. */
export const DEFAULT_KNEAD_STRENGTH = 0.6;

const LABEL = 'Knead';

/** The brush's size and strength as a form: the last-operation panel's after a stroke, and the tool's options
 *  (`KNEAD_TOOL_OPTIONS`), which are one setting. */
export const KNEAD_PARAMS = pref.group(LABEL, {
  radiusPx: pref.number('Size', DEFAULT_KNEAD_RADIUS_PX, {
    description: 'The brush radius, in screen pixels.', min: 2, max: 400, step: 1, control: 'slider', unit: PX_UNIT,
  }),
  strength: pref.number('Strength', DEFAULT_KNEAD_STRENGTH, {
    description: 'How closely the outline under the brush follows the pointer.', min: 0.05, max: 1, step: 0.05, control: 'slider',
  }),
}, { description: 'The size and strength of Knead.' });

/** The params `knead` reads, each on every pointer move. */
export type KneadParams = {
  /** The brush's radius, in screen px. */
  radiusPx?: number;
  /** `1` moves the outline under the brush's center as far as the pointer; less, less. */
  strength?: number;
};

const num = (v: unknown, d: number) => (isFiniteNumber(v) ? v : d);

function radiusOf(params: KneadParams | undefined): number {
  return Math.max(1, num(params?.radiusPx, DEFAULT_KNEAD_RADIUS_PX));
}

function strengthOf(params: KneadParams | undefined): number {
  return Math.min(1, Math.max(0, num(params?.strength, DEFAULT_KNEAD_STRENGTH)));
}

/** Whether the brush at `c`, reaching `r.x` along x and `r.y` along y, meets box `b`. */
function brushMeetsBox(c: Point, r: Point, b: Rect): boolean {
  const dx = (c.x - Math.max(b.x, Math.min(c.x, b.x + b.width))) / r.x;
  const dy = (c.y - Math.max(b.y, Math.min(c.y, b.y + b.height))) / r.y;
  return dx * dx + dy * dy <= 1;
}

/** The brush's reach along each axis in world units: a circle of `radiusPx` on screen at the view's `scale`. */
function worldRadius(scale: { x: number; y: number } | undefined, radiusPx: number): Point {
  return pxExtent(radiusPx, scale ?? { x: 1, y: 1 });
}

/** One dab: where the pointer moved to, the view's scale as it did, and the brush's size and strength then. */
interface Dab {
  to: Point;
  scale: { x: number; y: number } | undefined;
  radiusPx: number;
  strength: number;
}

/** The brush's size and strength as `params` resolve them. */
const brushOf = (params: KneadParams | undefined) => ({ radiusPx: radiusOf(params), strength: strengthOf(params) });

/**
 * `dabs` with the size or strength `replayed` changes from `last`, the stroke's final ones the panel shows, in place
 * of each dab's own; a setting the panel left alone keeps the value each dab had.
 */
function retuned(dabs: readonly Dab[], last: ReturnType<typeof brushOf>, replayed: KneadParams): Dab[] {
  const next = brushOf(replayed);
  return dabs.map((dab) => ({
    ...dab,
    radiusPx: next.radiusPx === last.radiusPx ? dab.radiusPx : next.radiusPx,
    strength: next.strength === last.strength ? dab.strength : next.strength,
  }));
}

/** A path the stroke has moved: where it is now, and its per-anchor widths and colors carried along with it. */
interface Kneaded {
  node: PathNode;
  path: PolygonPath;
  /** Laid over the node's data: its per-anchor arrays renumbered to `path`'s anchors, or empty with none to carry. */
  anchorData: Record<string, unknown>;
  /** The node holding `path` and `anchorData`, once a preview asks. */
  shown?: { pose: unknown; data: unknown } | null;
}

type AnchorCarrier = {
  vertexColors?: readonly unknown[];
  stroke?: { vertexWidths?: readonly unknown[]; vertexColors?: readonly unknown[] } | string | null;
};

/** `node`'s data where its per-anchor arrays name the anchors of its path, which a dab can carry; null where it has
 *  none, or one of another length, which names no anchor there. */
function carriedData(node: PathNode): AnchorCarrier | null {
  const data = (node.node.data ?? {}) as AnchorCarrier;
  const stroke = data.stroke && typeof data.stroke === 'object' ? data.stroke : undefined;
  const arrays = [[data.vertexColors, 4], [stroke?.vertexWidths, 1], [stroke?.vertexColors, 4]] as const;
  if (!arrays.some(([values]) => values)) return null;
  const n = countPathAnchors(node.path);
  return arrays.every(([values, stride]) => !values || values.length === n * stride) ? data : null;
}

/** A stroke over what `deps` targets now, from `start`, dab by dab: text converts as the brush meets it, and
 *  `shapes` holds every path it has moved. */
function strokeFrom(deps: ActionDeps, start: Point) {
  const targets = kneadTargets(deps);
  const nodes = [...targets.paths];
  const text = outlineSession(deps, targets.texts, LABEL);
  const shapes = new Map<string, Kneaded>();
  const carriers = new Map<string, AnchorCarrier | null>();
  const carrierOf = (node: PathNode) => {
    if (!carriers.has(node.id)) carriers.set(node.id, carriedData(node));
    return carriers.get(node.id)!;
  };
  let at = start;
  return {
    empty: targets.paths.length === 0 && targets.texts.length === 0,
    text,
    shapes,
    dab({ to, scale, radiusPx, strength }: Dab): void {
      // A dab that moves nothing converts no text either.
      if (strength === 0 || (to.x === at.x && to.y === at.y)) {
        at = to;
        return;
      }
      const radius = worldRadius(scale, radiusPx);
      // The brush as drawn now, at `to`, reaches text as well as where it pushes from.
      nodes.push(...text.convert((id, scene) => {
        const box = drawnAabbOf(scene, id, shownNodeOf(scene, id)!.pose, scale ? { scale } : {});
        return brushMeetsBox(at, radius, box) || brushMeetsBox(to, radius, box);
      }));
      for (const node of nodes) {
        const was = shapes.get(node.id);
        const from = was?.path ?? node.path;
        const next = kneadPathTracked(from, {
          center: at, delta: { x: to.x - at.x, y: to.y - at.y }, radius: radius.x, radiusY: radius.y, strength,
        });
        if (next.path === from) continue;
        // Widths and colors go with the anchors they name, the ones the brush adds blended from their neighbors.
        const carrier = carrierOf(node);
        let anchorData: Record<string, unknown> = {};
        if (carrier) {
          const { skin: _skinIsGeometryBound, ...patch } = anchorDataPatch(
            { ...carrier, ...was?.anchorData, skin: undefined }, from, next.path, next.origins,
          );
          anchorData = patch;
        }
        shapes.set(node.id, { node, path: next.path, anchorData });
      }
      at = to;
    },
    /** Land the conversions and every moved path as one undo entry, and report text reached before its face loaded. */
    commit(): void {
      const done = [...shapes.values()];
      shapes.clear();
      text.commit(() => commitOps(deps, done.flatMap(({ node, path, anchorData }) => reshapeOps(node, path, LABEL, anchorData)), LABEL), LABEL);
      text.drop();
    },
  };
}

/**
 * A drag that pushes the outline of the selected paths and text, or of every
 * unlocked, shown path and text node while none is selected, along with the pointer (`kneadPath` in `@weasel-js/geom`). Each pointer move is one dab from
 * where the last one ended: points under the brush move with it, most at its center
 * and not at all at its rim, and a long segment the brush meets gets anchors added
 * so it can bend there. `params.radiusPx` is the brush's radius on screen, so it
 * covers the same part of the canvas at every zoom, and `params.strength` how closely
 * the outline follows; both are read on every move. The cursor is a ring the size of
 * the brush. A text node is converted to outlines, as Create Outlines does, when the
 * brush first meets it, and its paths are pushed from then on; a face with no outlines
 * leaves its text alone and tells the user through the `notices` dep, as does one still
 * loading when the stroke ends. The stroke,
 * conversions and all, commits as one undo entry; canceling it leaves everything as
 * it was. The last-operation panel changes Size and Strength by replaying every dab
 * from the stroke's start, text put back and met again by the brush at its new size.
 */
export const kneadAction = defineAction({
  id: 'knead',
  label: LABEL,
  icon: icon('knead'),
  tags: pathOperationTags('brush'),
  group: groups.path,
  eligible: { capability: 'shape.create' },
  cursor: (params) => brushRing(radiusOf(params)),
  requires: ['operands', 'scene', 'view', 'applyOps', 'history', 'createOutlinesAdapter', 'notices'],
  params: KNEAD_PARAMS,
  invoker: {
    timing: 'ongoing',
    replays: true,
    start(ctx, opts): OngoingHandle<KneadParams> {
      const { deps } = ctx;
      const start = { x: ctx.drag?.start.x ?? ctx.world.x, y: ctx.drag?.start.y ?? ctx.world.y };
      const live = strokeFrom(deps, start);
      if (live.empty) return {};
      const params = (move: InvocationCtx): KneadParams => ({ ...resolveParams(opts?.params), ...move.params });
      let brush = brushOf(params(ctx));
      // Every dab, since each pushes on from where the one before left the outline.
      const dabs: Dab[] = [];
      // What the commit will write, so the preview shows the widths and colors it keeps.
      const shapeOf = (id: string) => {
        const entry = live.shapes.get(id);
        if (!entry) return null;
        if (entry.shown === undefined) {
          const next = withPath(entry.node, entry.path);
          entry.shown = next && Object.keys(entry.anchorData).length > 0
            ? { pose: next.pose, data: { ...(next.data as object), ...entry.anchorData } }
            : next;
        }
        return entry.shown;
      };
      const step = (move: InvocationCtx): void => {
        brush = brushOf(params(move));
        const dab = { to: { x: move.world.x, y: move.world.y }, scale: deps.view?.get().scale, ...brush };
        dabs.push(dab);
        live.dab(dab);
      };
      return {
        kind: 'knead',
        cursor: () => brushRing(brush.radiusPx),
        onMove: step,
        onEnd(end, reason): void {
          if (reason === 'cancel') { live.shapes.clear(); live.text.cancel(); return; }
          // The release can land past the last move; an end with no drag carries no pointer.
          if (end.drag) step(end);
          live.commit();
        },
        // The panel shows the brush as the stroke ended, and a replay changes only the setting it moved.
        params: () => brush,
        replay(replayed): void {
          const again = strokeFrom(deps, start);
          for (const dab of retuned(dabs, brush, replayed)) again.dab(dab);
          again.commit();
        },
        previewIds: () => (live.shapes.size > 0 ? [...live.shapes.keys()] : null),
        previewPose: (id: string) => shapeOf(id)?.pose ?? null,
        previewData: (id: string) => {
          const shape = shapeOf(id);
          return shape ? { base: live.shapes.get(id)?.node.shown.data, value: shape.data } : undefined;
        },
      };
    },
  },
  enabled: (deps) => {
    const { paths, texts } = kneadTargets(deps);
    return paths.length > 0 || texts.length > 0 ? true : ActionDisabledReason.NotApplicable;
  },
});
