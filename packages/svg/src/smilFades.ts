/**
 * Opacity as clip targets. An import multiplies every enclosing `opacity`, and a shape's own
 * `fill-opacity` and `stroke-opacity`, into each leaf's paints, so one element's opacity is one
 * target spread over every leaf it fades. Each leaf's paints are rebuilt from what they were
 * before any fading, times every factor as it stands, so a factor that starts at 0 can rise and
 * two animated factors over one leaf both show.
 */
import { createTarget, type Target } from '@weasel-js/animator';
import { restDataField, showDataField, type DataLens, type DataTargetScene, type NodeId } from '@weasel-js/core';
import { mapFillPaint } from './fillPaint';
import type { DraftFade } from './draftFades';
import type { SvgKitLeafData } from './fromKit';
import type { Paint, Stroke } from '@weasel-js/core';
import type { StyledRun } from '@weasel-js/text';

/** A leaf a fade reaches: its node, its fades, and the fill and stroke opacity it shows at full strength. */
export interface FadedLeaf {
  readonly node: string;
  readonly fade: DraftFade;
  /** The element its `fill-opacity` and `stroke-opacity` come from where a clip moves them, and
   *  the value it takes there, which is divided out of its unfaded paints. */
  readonly own: { fill?: { id: string; value: number }; stroke?: { id: string; value: number } };
}

type Data = SvgKitLeafData & Record<string, unknown>;

const isPaintHolder = (v: unknown): v is { paint?: Paint } => typeof v === 'object' && v !== null;

const opacityTo = (p: Paint | undefined, base: Paint | undefined, k: number): Paint | undefined =>
  p && { ...p, opacity: (base?.opacity ?? 1) * k };

function strokeTo(stroke: unknown, base: unknown, k: number): unknown {
  if (!isPaintHolder(stroke) || !stroke.paint) return stroke;
  return { ...(stroke as Stroke), paint: opacityTo(stroke.paint, (base as Stroke | undefined)?.paint, k) };
}

/** A fade's strengths: on fill, on stroke, and on the whole element, which a paint opacity does not reach. */
type Strength = [fill: number, stroke: number, whole: number];

/** `runs` with each run's paints at `fill` and `stroke` times the opacity its counterpart in `unfaded` has. */
function fadedRuns(runs: readonly StyledRun[], unfaded: readonly StyledRun[] | undefined, fill: number, stroke: number): StyledRun[] {
  return runs.map((r, i) => {
    const base = unfaded?.[i];
    return {
      ...r,
      ...(r.fill?.paint ? { fill: { ...r.fill, paint: opacityTo(r.fill.paint, base?.fill?.paint, fill) } } : {}),
      ...(r.stroke ? { stroke: strokeTo(r.stroke, base?.stroke, stroke) as Stroke } : {}),
    };
  });
}

/** `data` with its paints at `fill` and `stroke` times what they are unfaded, and an image at `whole`. */
function faded(data: Data, unfaded: Data, [fill, stroke, whole]: Strength): Data {
  const out: Data = { ...data };
  if (isPaintHolder(data.fill) && 'paint' in data.fill) {
    out.fill = { ...data.fill, paint: opacityTo(data.fill.paint, (unfaded.fill as { paint?: Paint } | undefined)?.paint, fill) } as Data['fill'];
  } else if (typeof data.text === 'string' && data.fill && isPaintHolder(unfaded.fill)) {
    out.fill = mapFillPaint(unfaded.fill as never, (p: Paint) => ({ ...p, opacity: (p.opacity ?? 1) * fill })) as Data['fill'];
  }
  if (data.stroke !== undefined) out.stroke = strokeTo(data.stroke, unfaded.stroke, stroke) as Data['stroke'];
  if (Array.isArray(data.runs)) out.runs = fadedRuns(data.runs as StyledRun[], unfaded.runs as StyledRun[] | undefined, fill, stroke);
  if (isPaintHolder(data.image)) out.image = { ...(data.image as object), opacity: whole } as Data['image'];
  return out;
}

/**
 * A maker of opacity targets over `leaves`: `target(key)` is the target of `<id>.opacity`,
 * `<id>.fill-opacity` or `<id>.stroke-opacity`, spread over each leaf the factor reaches, or
 * undefined where it reaches none. `statics` holds each factor's value in the document.
 */
export function createFadeTargets(
  scene: DataTargetScene<Data>,
  leaves: readonly FadedLeaf[],
  statics: ReadonlyMap<string, number>,
): (key: string) => Target<number> | undefined {
  const committed = new Map(statics);
  const shown = new Map<string, number>();
  const targets = new Map<string, Target<number>>();
  const shownFactor = (key: string): number => shown.get(key) ?? committed.get(key) ?? 1;
  const committedFactor = (key: string): number => committed.get(key) ?? 1;

  /** The keys that fade `leaf`, each with whether it reaches fill, stroke, or both. */
  const keysOf = (leaf: FadedLeaf): [string, 'both' | 'fill' | 'stroke'][] => [
    ...Object.keys(leaf.fade.by).map((id): [string, 'both'] => [`${id}.opacity`, 'both']),
    ...(leaf.own.fill ? [[`${leaf.own.fill.id}.fill-opacity`, 'fill'] as [string, 'fill']] : []),
    ...(leaf.own.stroke ? [[`${leaf.own.stroke.id}.stroke-opacity`, 'stroke'] as [string, 'stroke']] : []),
  ];

  const lensOf = (leaf: FadedLeaf): DataLens<Data, Strength> => {
    const unfaded = leaf.fade.unfaded as Data;
    // A paint opacity a clip moves is taken back out of the unfaded paint, which carries it. Where
    // it is 0, nothing of the color's own alpha survived, and the color is taken as opaque.
    const base: Data = { ...unfaded };
    const without = (holder: unknown, own: number | undefined): unknown =>
      own === undefined || !isPaintHolder(holder) || !holder.paint ? holder
        : { ...holder, paint: { ...holder.paint, opacity: own > 0 ? (holder.paint.opacity ?? 1) / own : 1 } };
    base.fill = without(unfaded.fill, leaf.own.fill?.value) as Data['fill'];
    base.stroke = without(unfaded.stroke, leaf.own.stroke?.value) as Data['stroke'];
    return { key: 'svg:fade', get: () => [1, 1, 1], with: (data, strength) => faded(data, base, strength) };
  };
  const lenses = new Map(leaves.map((l) => [l, lensOf(l)]));

  /** `leaf`'s strengths with each factor read by `factor`: committed data never takes a shown one. */
  const strengthOf = (leaf: FadedLeaf, factor: (key: string) => number): Strength => {
    let fill = leaf.fade.rest;
    let stroke = leaf.fade.rest;
    let whole = leaf.fade.rest;
    for (const [key, reach] of keysOf(leaf)) {
      const k = factor(key);
      if (reach !== 'stroke') fill *= k;
      if (reach !== 'fill') stroke *= k;
      if (reach === 'both') whole *= k;
    }
    return [fill, stroke, whole];
  };

  return (key) => {
    const held = targets.get(key);
    if (held) return held;
    const reached = leaves.filter((l) => keysOf(l).some(([k]) => k === key) && scene.get(l.node as NodeId));
    if (reached.length === 0) return undefined;
    const target: Target<number> = createTarget<number>({
      get: () => committed.get(key) ?? 1,
      set(value) {
        committed.set(key, value);
        for (const leaf of reached) {
          const n = scene.get(leaf.node as NodeId);
          if (n) scene.untracked(() => scene.update(leaf.node as NodeId, { data: lenses.get(leaf)!.with(n.data, strengthOf(leaf, committedFactor)) }));
        }
      },
      show(value) {
        if (target.active) shown.set(key, value);
        else shown.delete(key);
        for (const leaf of reached) {
          const live = keysOf(leaf).some(([k]) => shown.has(k));
          if (live) showDataField(scene, leaf.node, lenses.get(leaf)!, strengthOf(leaf, shownFactor));
          else restDataField(scene, leaf.node, 'svg:fade');
        }
      },
      publish: () => scene.overrides.commit(),
    });
    targets.set(key, target);
    return target;
  };
}
