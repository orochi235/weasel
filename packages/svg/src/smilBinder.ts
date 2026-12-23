/**
 * The clip binder for an imported SVG: what turns `ParseResult.clip`'s track names into targets
 * over the scene nodes `svgNodesToKitDrafts` drafted from the same parse.
 */
import type { ClipBinder, ClipTrack, Target } from '@weasel-js/animator';
import { getOwn } from '@weasel-js/registry';
import { boundsOfPath, type NodeId, type Path } from '@weasel-js/core';
import { poseLinearOf, type Affine } from '@weasel-js/geom';
import type { ParseResult, SvgAnimatedPaint } from './types';
import type { SvgSceneDraft } from './unpack';
import { createFadeTargets, type FadedLeaf } from './smilFades';
import { createGeometryTargets, scaleBetween, type SvgClipScene } from './smilGeometry';
import { lerpPathData } from './smilPathData';
import { createSpreadTarget, paintLensFor, paintOpacityOf } from './smilPaints';
import { createDisplayTarget } from './smilDisplay';
import { createDraftTree } from './smilReach';
import { createTransformTargets } from './smilTransforms';
import { createPlacements } from './smilPlacement';
import { NEUTRAL, transformTypeOf } from './smilValues';
import { isCssTransformType } from './cssTransformTrack';

export type { SvgClipScene } from './smilGeometry';

const OPACITIES = new Set(['opacity', 'fill-opacity', 'stroke-opacity']);
const STROKE_LENGTHS = new Set(['stroke-width', 'stroke-dasharray', 'stroke-dashoffset']);
const TRIM = /^(.+)\.trim\.(start|end)$/;

/** Where a binder finds the target of a stroke's trim edge: an animator's `trimOverrides` is one. */
export interface SvgTrimTargets {
  target(id: string, edge: 'start' | 'end'): Target<number>;
}

/** What `svgClipBinder` takes beside the scene, the parse and the drafts. */
export interface SvgClipBinderOptions {
  /** Resolves a name the binder does not. */
  target?: ClipBinder['target'];
  /** Where `<id>.trim.start` and `<id>.trim.end` move the trim of the stroke drafted from element `id`.
   *  Without one those names are left to `target`. */
  trims?: SvgTrimTargets;
}

/** `<id>.transform.<type>` split where `<type>` is one a transform target takes, or such a type's `<type>.<n>`, as an
 *  id may hold dots, `.transform.` included. */
function transformSplit(name: string): { id: string; type: string } | null {
  for (let at = name.lastIndexOf('.transform.'); at > 0; at = name.lastIndexOf('.transform.', at - 1)) {
    const type = name.slice(at + 11);
    const base = transformTypeOf(type);
    const smil = Object.hasOwn(NEUTRAL, base) && (base === type || Number(type.slice(base.length + 1)) >= 2);
    if (smil || isCssTransformType(type)) return { id: name.slice(0, at), type };
  }
  return null;
}

/** Every key value of the tracks moving `name`, at any depth of `tracks`. */
function keysIn(tracks: readonly ClipTrack[], name: string): unknown[] {
  const out: unknown[] = [];
  for (const t of tracks) {
    if (t.kind === 'timeline') out.push(...keysIn(t.timeline.tracks, name));
    else if (t.kind === 'sampled' && t.target === name) for (const k of t.keys) out.push(k.value);
  }
  return out;
}

/** The longest list a key of a track moving `name` holds, at any depth of `tracks`. */
function longestKeyIn(tracks: readonly ClipTrack[], name: string): number {
  return Math.max(0, ...keysIn(tracks, name).map((v) => (Array.isArray(v) ? v.length : 0)));
}

/** How much a shape's lengths grew on their way into node `id`: `own`, what the parse's matrix scaled them by, then the
 *  placing of its box, `scale` where its box has no size to tell. */
function lengthScale(scene: SvgClipScene, id: string, own: number, scale: () => number): number {
  const n = scene.get(id as NodeId);
  const path = (n?.data as { path?: Path } | undefined)?.path;
  const placed = (n && path ? scaleBetween(boundsOfPath(path), n.pose) : null) ?? scale();
  return own * placed;
}

const uniformScaleOf = (m: Affine): number => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

/**
 * A `ClipBinder` for `parsed.clip` over `scene`, holding the nodes `drafts` describe: the drafts
 * as `svgNodesToKitDrafts` made them from `parsed`, ids and all, once they are in the scene.
 * `<id>.opacity` fades every leaf the element reaches, a group's included; `fill-opacity`,
 * `stroke-opacity`, `stroke-width`, `stroke-dasharray`, `stroke-dashoffset` and a shape's
 * geometry (`r`, `cx`, `width`, `points`, `d`, …) move that shape; `fill` and `stroke` set a
 * solid color on the element and every node taking that paint from it; `<id>.transform.<type>`
 * (and `<id>.transform.<type>.<n>`, the element's `n`th of a type) moves the pose of every leaf the element's
 * transform reaches, a text's and an image's included, as `<id>.transform.motion` does by an `<animateMotion>`'s
 * point, in the element's parent's space;
 * `<id>.display` shows the element at 1 and hides it, every leaf under it, at 0, as a timeline
 * track's `shown` does; and with `options.trims`, `<id>.trim.start` and `<id>.trim.end` move the
 * edges of the element's stroke trim, as fractions of its path. It also gives the `svg-path`
 * interpolation an animated `d` names.
 *
 * Any other name is `undefined`, for `options.target` to resolve.
 */
export function svgClipBinder(
  scene: SvgClipScene,
  parsed: Pick<ParseResult, 'clip' | 'animatedShapes' | 'animatedTransforms'>,
  drafts: readonly SvgSceneDraft<unknown>[],
  options: SvgClipBinderOptions = {},
): ClipBinder {
  const shapes = parsed.animatedShapes ?? {};
  const tree = createDraftTree(scene, drafts);
  const clipped = new Set(drafts.filter((d) => d.kind === 'group' && d.clip !== undefined).map((d) => d.id));

  const leaves: FadedLeaf[] = [];
  const statics = new Map<string, number>();
  for (const d of drafts) {
    if (d.kind !== 'mark' || !d.fade) continue;
    const from = d.animatedFrom;
    const own = { ...(from?.['fill-opacity'] ? { fill: from['fill-opacity'] } : {}), ...(from?.['stroke-opacity'] ? { stroke: from['stroke-opacity'] } : {}) };
    leaves.push({ node: d.id, fade: d.fade, own });
    for (const [id, o] of Object.entries(d.fade.by)) statics.set(`${id}.opacity`, o);
    if (own.fill) statics.set(`${own.fill.id}.fill-opacity`, own.fill.value);
    if (own.stroke) statics.set(`${own.stroke.id}.stroke-opacity`, own.stroke.value);
  }
  const fades = createFadeTargets(scene, leaves, statics);
  const placements = createPlacements();
  const geometry = createGeometryTargets(scene, tree.scale, placements);
  const transforms = createTransformTargets(scene, placements);
  const spreads = new Map<string, Target<unknown> | undefined>();

  /** How much the lengths of the shape drafted as `node` grew on their way into it, as the parse recorded for its
   *  `attribute`'s provenance or, failing that, for the shape: not at all for one the import left in a frame of
   *  its own, whose lengths that frame stretches as it draws them. */
  const scaleOf = (node: string, attribute: SvgAnimatedPaint): number => {
    const draft = drafts.find((d) => d.id === node);
    const matrix = draft?.source === undefined || poseLinearOf(draft.pose) ? undefined : getOwn(shapes, draft.source)?.matrix;
    const own = draft?.animatedFrom?.[attribute]?.scale ?? (matrix ? uniformScaleOf(matrix) : 1);
    return lengthScale(scene, node, own, tree.scale);
  };

  const transformOf = (id: string, type: string): Target<unknown> | undefined => {
    const record = getOwn(parsed.animatedTransforms, id);
    const draft = tree.bySource(id);
    if (!record || !draft) return undefined;
    // A clipped group's draft holds its clip's outline and frames what it clips, so it moves in their place.
    const nodes = tree.under(draft.id, (d) => !clipped.has(d.parentId!)).filter((d) => d.kind === 'mark' || clipped.has(d.id)).map((d) => d.id);
    const unbakedOf = (node: string): Path | undefined => {
      const d = drafts.find((x) => x.id === node);
      return d?.kind === 'mark' ? d.unbaked : undefined;
    };
    return transforms(id, type, record, { nodes, depth: tree.depthOf(draft.id), frameOf: tree.frameOf, unbakedOf }) as Target<unknown> | undefined;
  };

  /** A paint property of element `id` (`fill`, `stroke`, or a stroke length): on its own draft and on every draft
   *  taking it from there, each through its own scale. */
  const spreadOf = (name: string, id: string, attribute: SvgAnimatedPaint): Target<unknown> | undefined => {
    if (spreads.has(name)) return spreads.get(name);
    const own = tree.bySource(id);
    const dashScaleOf = (d: SvgSceneDraft<unknown> | undefined): number => d?.animatedFrom?.[attribute]?.dashScale ?? 1;
    // The first is read for the value they share, which one a `pathLength` of 0 keeps solid does not hold.
    const nodes = drafts.filter((d) => d === own || d.animatedFrom?.[attribute]?.id === id)
      .sort((a, b) => Number(dashScaleOf(a) === 0) - Number(dashScaleOf(b) === 0)).map((d) => d.id);
    const dashes = attribute === 'stroke-dasharray' ? longestKeyIn(parsed.clip?.tracks ?? [], name) : 0;
    const opacityOf = (node: string): number => {
      if (attribute !== 'fill' && attribute !== 'stroke') return 1;
      const alpha = drafts.find((d) => d.id === node)?.animatedFrom?.[attribute]?.alpha ?? 1;
      return paintOpacityOf(scene.get(node as NodeId)?.data ?? {}, attribute, alpha);
    };
    const lensOf = (node: string) => {
      const draft = drafts.find((d) => d.id === node);
      return paintLensFor(attribute, {
        scale: scaleOf(node, attribute), dashScale: dashScaleOf(draft), dashes, opacity: opacityOf(node), latent: draft?.animatedFrom?.[attribute]?.latent,
      })!;
    };
    const target = createSpreadTarget(scene, nodes, lensOf) as Target<unknown> | undefined;
    spreads.set(name, target);
    return target;
  };

  const displays = new Map<string, Target<number>>();
  const displayOf = (id: string): Target<unknown> | undefined => {
    const draft = tree.bySource(id);
    if (!draft || !scene.get(draft.id as NodeId)) return undefined;
    let target = displays.get(draft.id);
    if (!target) {
      target = createDisplayTarget(scene, draft.id, tree.under(draft.id).filter((d) => d.kind === 'mark').map((d) => d.id));
      displays.set(draft.id, target);
    }
    return target as Target<unknown>;
  };

  const trimOf = (name: string): Target<unknown> | undefined => {
    const m = TRIM.exec(name);
    const draft = m && options.trims ? tree.bySource(m[1]) : undefined;
    if (!m || !draft || draft.kind !== 'mark' || !scene.get(draft.id as NodeId)) return undefined;
    return options.trims!.target(draft.id, m[2] as 'start' | 'end') as Target<unknown>;
  };

  const own = (name: string): Target<unknown> | undefined => {
    if (TRIM.test(name)) return trimOf(name);
    const turn = transformSplit(name);
    if (turn) return transformOf(turn.id, turn.type);
    const dot = name.lastIndexOf('.');
    if (dot <= 0) return undefined;
    const id = name.slice(0, dot);
    const attribute = name.slice(dot + 1);
    if (OPACITIES.has(attribute)) return fades(name) as Target<unknown> | undefined;
    if (attribute === 'fill' || attribute === 'stroke') return spreadOf(name, id, attribute);
    if (attribute === 'display') return displayOf(id);
    const draft = tree.bySource(id);
    if (!draft || !scene.get(draft.id as NodeId)) return undefined;
    const shape = getOwn(shapes, id);
    if (shape && Object.hasOwn(shape.geometry, attribute)) return geometry(draft.id, shape, attribute, keysIn(parsed.clip?.tracks ?? [], name)) as Target<unknown> | undefined;
    return STROKE_LENGTHS.has(attribute) ? spreadOf(name, id, attribute as SvgAnimatedPaint) : undefined;
  };

  return {
    target: (name) => own(name) ?? options.target?.(name),
    interpolate: { 'svg-path': lerpPathData },
  };
}
