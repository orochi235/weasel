/**
 * Opacity as clip targets. An import multiplies every enclosing `opacity`, and a shape's own
 * `fill-opacity` and `stroke-opacity`, into each leaf's paints, so one element's opacity is one
 * target spread over every leaf it fades. Each leaf's paints are rebuilt from what they were
 * before any fading, times every factor as it stands, so a factor that starts at 0 can rise and
 * two animated factors over one leaf both show.
 */
import { createTarget, type Target } from '@weasel-js/animator';
import { restDataField, showDataField, type DataLens, type DataTargetScene, type NodeId } from '@weasel-js/core';
import { mapFillPaint } from '../paint/fillPaint';
import type { DraftFade } from '../unpack/draftFades';
import type { SvgAnimatedFrom } from '../types';
import type { SvgKitLeafData } from '../export/fromKit';
import type { Paint, Stroke } from '@weasel-js/core';
import type { StyledRun } from '@weasel-js/text';

/** The element a paint's `fill-opacity` or `stroke-opacity` comes from where a clip moves it, and the value it
 *  takes there, which the unfaded paint is without. */
export interface OwnFades {
  readonly fill?: { id: string; value: number };
  readonly stroke?: { id: string; value: number };
}

/** The {@link OwnFades} an `animatedFrom` names. */
export const ownFadesOf = (from: SvgAnimatedFrom | undefined): OwnFades => ({
  ...(from?.['fill-opacity'] ? { fill: from['fill-opacity'] } : {}), ...(from?.['stroke-opacity'] ? { stroke: from['stroke-opacity'] } : {}),
});

/** A leaf a fade reaches: its node, its fades, and the fill and stroke opacity it shows at full strength. */
export interface FadedLeaf {
  readonly node: string;
  readonly fade: DraftFade;
  /** What reaches the node's own fill and stroke. */
  readonly own: OwnFades;
  /** Beside its data's runs, what reaches each run's own paints; a run with none, or none here, takes only the
   *  element opacities. */
  readonly runs?: readonly (OwnFades | null)[];
}

type Data = SvgKitLeafData & Record<string, unknown>;

const isPaintHolder = (v: unknown): v is { paint?: Paint } => typeof v === 'object' && v !== null;

const opacityTo = (p: Paint | undefined, base: Paint | undefined, k: number): Paint | undefined =>
  p && { ...p, opacity: (base?.opacity ?? 1) * k };

function strokeTo(stroke: unknown, base: unknown, k: number): unknown {
  if (!isPaintHolder(stroke) || !stroke.paint) return stroke;
  return { ...(stroke as Stroke), paint: opacityTo(stroke.paint, (base as Stroke | undefined)?.paint, k) };
}

/** A fade's strengths: on the node's fill and stroke, on each run's, and on the whole element, which a paint
 *  opacity does not reach and which is all a paint no animated paint opacity reaches is faded by. */
interface Strength {
  readonly fill: number;
  readonly stroke: number;
  readonly whole: number;
  readonly runs?: readonly (readonly [fill: number, stroke: number])[];
}

/** `runs` with each run's paints at its strengths times the opacity its counterpart in `unfaded` has. */
function fadedRuns(runs: readonly StyledRun[], unfaded: readonly StyledRun[] | undefined, { whole, runs: strengths }: Strength): StyledRun[] {
  return runs.map((r, i) => {
    const base = unfaded?.[i];
    const [fill, stroke] = strengths?.[i] ?? [whole, whole];
    return {
      ...r,
      ...(r.fill?.paint ? { fill: { ...r.fill, paint: opacityTo(r.fill.paint, base?.fill?.paint, fill) } } : {}),
      ...(r.stroke ? { stroke: strokeTo(r.stroke, base?.stroke, stroke) as Stroke } : {}),
    };
  });
}

/** `data` with its paints at their strengths times what they are unfaded, and an image and a background at the whole one. */
function faded(data: Data, unfaded: Data, strength: Strength): Data {
  const { fill, stroke, whole } = strength;
  const out: Data = { ...data };
  if (isPaintHolder(data.fill) && 'paint' in data.fill) {
    out.fill = { ...data.fill, paint: opacityTo(data.fill.paint, (unfaded.fill as { paint?: Paint } | undefined)?.paint, fill) } as Data['fill'];
  } else if (typeof data.text === 'string' && data.fill && isPaintHolder(unfaded.fill)) {
    out.fill = mapFillPaint(unfaded.fill as never, (p: Paint) => ({ ...p, opacity: (p.opacity ?? 1) * fill })) as Data['fill'];
  }
  if (data.stroke !== undefined) out.stroke = strokeTo(data.stroke, unfaded.stroke, stroke) as Data['stroke'];
  if (Array.isArray(data.runs)) out.runs = fadedRuns(data.runs as StyledRun[], unfaded.runs as StyledRun[] | undefined, strength);
  if (isPaintHolder(data.image)) out.image = { ...(data.image as object), opacity: whole } as Data['image'];
  // A text's background is the box its element draws, which the element's opacity fades and its text's fill-opacity does not.
  if (isPaintHolder(data.background) && data.background.paint) {
    const base = (unfaded.background as { paint?: Paint } | undefined)?.paint;
    out.background = { ...data.background, paint: opacityTo(data.background.paint, base, whole) } as Data['background'];
  }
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

  const fillKey = (own: OwnFades | null | undefined): string | undefined => own?.fill && `${own.fill.id}.fill-opacity`;
  const strokeKey = (own: OwnFades | null | undefined): string | undefined => own?.stroke && `${own.stroke.id}.stroke-opacity`;

  /** The keys that fade `leaf`: every element opacity over it, and each paint opacity reaching one of its paints. */
  const keysOf = (leaf: FadedLeaf): string[] => [
    ...Object.keys(leaf.fade.by).map((id) => `${id}.opacity`),
    ...[leaf.own, ...(leaf.runs ?? [])].flatMap((own) => [fillKey(own), strokeKey(own)].filter((k): k is string => k !== undefined)),
  ];

  const lensOf = (leaf: FadedLeaf): DataLens<Data, Strength> => {
    const base = leaf.fade.unfaded as Data;
    return { key: 'svg:fade', get: () => ({ fill: 1, stroke: 1, whole: 1 }), with: (data, strength) => faded(data, base, strength) };
  };
  const lenses = new Map(leaves.map((l) => [l, lensOf(l)]));

  /** `leaf`'s strengths with each factor read by `factor`: committed data never takes a shown one. A paint takes
   *  every element opacity over it, and the one paint opacity its own element's cascade names, if any. */
  const strengthOf = (leaf: FadedLeaf, factor: (key: string) => number): Strength => {
    let whole = leaf.fade.rest;
    for (const id of Object.keys(leaf.fade.by)) whole *= factor(`${id}.opacity`);
    const times = (key: string | undefined): number => (key === undefined ? whole : whole * factor(key));
    return {
      fill: times(fillKey(leaf.own)),
      stroke: times(strokeKey(leaf.own)),
      whole,
      ...(leaf.runs ? { runs: leaf.runs.map((own) => [times(fillKey(own)), times(strokeKey(own))] as const) } : {}),
    };
  };

  return (key) => {
    const held = targets.get(key);
    if (held) return held;
    const reached = leaves.filter((l) => keysOf(l).includes(key) && scene.get(l.node as NodeId));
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
          const live = keysOf(leaf).some((k) => shown.has(k));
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
