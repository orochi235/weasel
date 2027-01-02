/**
 * A run drawn over a chart already laid out: data edits on the scene a look
 * built, never a new layout. Whatever a run does not touch keeps the spec it
 * had, so a chart fed a run every frame repaints only what changed.
 */
import { RIGID_POSE_COMPOSITION, worldPosesOf, type RectPose } from '@weasel-js/core';
import { bitmapSrc } from '@weasel-js/renderer';
import { minOf } from '@weasel-js/geom';
import { formatNumber, withUnit } from '@weasel-js/quantity';
import { freshId, getOwn } from '@weasel-js/registry';
import type { DiagramSpec } from '../dataTypes';
import { estimatedWidth } from '../rowMeasure';
import {
  NO_VALUE, PROBLEM_COLOR, previewRowId, shownPorts, stageStyle, uniqueStages, valueRowId, type EffectLookResult,
} from './draw';
import { thrownToSecond } from './symbols';
import type { EffectPipeline, EffectRun, EffectStage } from './types';

/** How far a stage or wire the run passed by is faded. */
export const DIM = 0.3;
/** The outline of the stage a run taken a step at a time is `at`. */
export const AT_COLOR = '#ffc94d';
const AT_WIDTH = 3;
/** How far a stage's cost sits above its top-right corner. */
const COST_GAP = 2;
/** Of the stage's title size. */
const COST_SCALE = 0.8;

/**
 * `specs` as `run` leaves them: a stage the run never reached faded, with its
 * wires; a decision's wires to the outputs it did not take faded; each value
 * row a look kept filled in; a `switch` thrown to the output its decision
 * took; each stage's cost, or its error in `PROBLEM_COLOR`, written above
 * its corner; and the stage the run is `at` outlined in `AT_COLOR`.
 * No run, no change.
 */
export function paintRun(
  pipeline: EffectPipeline,
  specs: readonly DiagramSpec[],
  run: EffectRun | undefined,
  exits: EffectLookResult['exits'] = new Map(),
): DiagramSpec[] {
  if (run === undefined) return [...specs];
  const stages = new Map(uniqueStages(pipeline).map((s) => [s.id, s]));
  const unreached = unreachedStages(pipeline, run);
  const owner = ownerOf(stages);

  // A decision's `taken` that names none of its outputs fades every exit.
  const passed = new Set<string>();
  for (const spec of specs) {
    const ends = wireEnds(spec);
    if (ends === null) continue;
    const exit = exits.get(spec.id as string) ?? { stage: ends.from, port: ends.fromPort };
    const taken = getOwn(run.stages, exit.stage)?.taken;
    if (unreached.has(ends.from) || unreached.has(ends.to) || unreached.has(exit.stage)
      || (taken !== undefined && exit.port !== taken)) {
      passed.add(spec.id as string);
    }
  }

  const fills = new Map<string, { stage: string; text?: string; preview?: ImageBitmap }>();
  for (const [id, stage] of stages) {
    const entry = getOwn(run.stages, id);
    for (const p of shownPorts(stage)) {
      const text = `${p.label ?? p.id}: ${(entry?.values && getOwn(entry.values, p.id)) ?? NO_VALUE}`;
      fills.set(`${id}/${valueRowId(p.id)}`, { stage: id, text });
      const preview = entry?.previews && getOwn(entry.previews, p.id);
      if (preview !== undefined) fills.set(`${id}/${previewRowId(p.id)}`, { stage: id, preview });
    }
  }
  /** What fills `spec`, a row of its stage's body: a wire may be given an id that reads as a row's. */
  const fillOf = (spec: DiagramSpec) => {
    const fill = fills.get(spec.id as string);
    const { bodyRow } = spec.data as { bodyRow?: number };
    return fill !== undefined && spec.parent === fill.stage && bodyRow !== undefined ? { ...fill, bodyRow } : undefined;
  };

  const thrownSecond = new Set([...stages.values()].filter((s) => {
    const outs = s.outputs ?? [];
    return outs.length === 2 && getOwn(run.stages, s.id)?.taken === outs[1]!.id;
  }).map((s) => s.id));

  const out = specs.map((spec): DiagramSpec => {
    const id = spec.id as string;
    let next = spec;
    const { text, preview, bodyRow } = fillOf(spec) ?? {};
    if (text !== undefined && (spec.data as { text?: string }).text !== text) next = { ...next, data: { ...next.data, text } };
    if (preview !== undefined) next = { ...next, data: { image: { src: bitmapSrc(preview) }, bodyRow } };
    const stage = owner(spec);
    if (stage !== undefined && thrownSecond.has(stage)) next = thrown(next);
    const dependsOn = spec.dependsOn;
    const onWire = Array.isArray(dependsOn) && dependsOn.length === 1 && passed.has(dependsOn[0] as string);
    if ((stage !== undefined && unreached.has(stage)) || passed.has(id) || onWire) next = { ...next, data: dimmed(next.data) };
    const { stroke } = next.data as { stroke?: object };
    if (id === run.at && stroke !== undefined) {
      next = { ...next, data: { ...next.data, stroke: { ...stroke, paint: { color: AT_COLOR }, width: AT_WIDTH } } as DiagramSpec['data'] };
    }
    return next;
  });
  let world: ReadonlyMap<string, RectPose> | undefined;
  const used = new Set(specs.map((spec) => spec.id as string));
  for (const spec of specs) {
    const id = spec.id as string;
    const entry = stages.has(id) ? getOwn(run.stages, id) : undefined;
    const note = entry?.error ?? (entry?.cost !== undefined ? costText(entry.cost) : undefined);
    if (note === undefined) continue;
    const labelId = freshId(`${id}/cost`, used, { bare: true });
    used.add(labelId);
    world ??= worldPosesOf(specs, RIGID_POSE_COMPOSITION);
    out.push(costSpec(labelId, spec, specs.filter((s) => owner(s) === id), world, stages.get(id)!, note, entry?.error !== undefined));
  }
  return out;
}

/** The ids of the stages `run` never reached: every one it has no entry for. */
export function unreachedStages(pipeline: EffectPipeline, run: EffectRun | undefined): Set<string> {
  if (run === undefined) return new Set();
  return new Set(uniqueStages(pipeline).map((s) => s.id).filter((id) => getOwn(run.stages, id) === undefined));
}

/** The stage a spec belongs to: the stage's own box, a row under it, or a mark
 *  anchored to it. */
function ownerOf(stages: ReadonlyMap<string, EffectStage>): (spec: DiagramSpec) => string | undefined {
  return (spec) => {
    const id = spec.id as string;
    if (stages.has(id)) return id;
    const parent = spec.parent as string | undefined;
    if (parent !== undefined && stages.has(parent)) return parent;
    const deps = spec.dependsOn;
    const anchor = Array.isArray(deps) && deps.length === 1 ? (deps[0] as string) : undefined;
    return anchor !== undefined && stages.has(anchor) ? anchor : undefined;
  };
}

/** An edge spec's two stages and the output it leaves by, or null for any
 *  other spec. */
function wireEnds(spec: DiagramSpec): { from: string; to: string; fromPort: string | undefined } | null {
  const trait = (spec.data as { diagram?: { from?: { port?: string }; to?: unknown } } | undefined)?.diagram;
  const deps = spec.dependsOn;
  if (trait?.from === undefined || trait.to === undefined || !Array.isArray(deps) || deps.length !== 2) return null;
  return { from: deps[0] as string, to: deps[1] as string, fromPort: trait.from.port };
}

/** `spec` with its path data moved to where a `switch` thrown to its second
 *  exit draws it, or as it was for any spec that is not such a mark. */
function thrown(spec: DiagramSpec): DiagramSpec {
  const trait = (spec.data as { diagram?: { mark?: { d: string } } }).diagram;
  const d = trait?.mark === undefined ? undefined : thrownToSecond(trait.mark.d);
  return d === undefined ? spec : { ...spec, data: { ...spec.data, diagram: { ...trait, mark: { d } } } as DiagramSpec['data'] };
}

/** `data` with every paint it carries faded. */
function dimmed(data: DiagramSpec['data']): DiagramSpec['data'] {
  const fade = (part: unknown): unknown => {
    const paint = (part as { paint?: { opacity?: number } } | undefined)?.paint;
    if (paint === undefined) return part;
    return { ...(part as object), paint: { ...paint, opacity: (paint.opacity ?? 1) * DIM } };
  };
  const d = data as { fill?: unknown; stroke?: unknown; background?: unknown };
  return {
    ...data,
    ...(d.fill !== undefined ? { fill: fade(d.fill) } : {}),
    ...(d.stroke !== undefined ? { stroke: fade(d.stroke) } : {}),
    ...(d.background !== undefined ? { background: fade(d.background) } : {}),
  } as DiagramSpec['data'];
}

/** A stage's cost or error as text above its top-right corner, set in its
 *  title's face a size down and its title's color, or `PROBLEM_COLOR` for an
 *  error: its first row, or for a symbol with no rows, the first text
 *  anchored to it. */
function costSpec(id: string, stage: DiagramSpec, own: readonly DiagramSpec[], world: ReadonlyMap<string, RectPose>, of: EffectStage, text: string, problem: boolean): DiagramSpec {
  const title = own.find((s) => s !== stage && (s.data as { text?: string }).text !== undefined);
  const titleData = (title?.data ?? {}) as { style?: { fontFamily: string; fontSize: number }; fill?: unknown };
  const fontSize = Math.round((titleData.style?.fontSize ?? 12) * COST_SCALE);
  const style = { fontFamily: titleData.style?.fontFamily ?? 'sans-serif', fontSize };
  const fill = problem ? { paint: { color: PROBLEM_COLOR } } : titleData.fill ?? { paint: { color: stageStyle(of).text } };
  const width = estimatedWidth(text, style);
  const height = Math.ceil(fontSize * 1.2);
  // In world: the cost sits at the top level, and the stage's own text is stored in its frame.
  const box = world.get(stage.id as string)!;
  // Above the stage's own text standing over the box too, as a symbol's title does with control from below.
  const top = Math.min(box.y, minOf(own.flatMap((s) => {
    const p = world.get(s.id as string);
    return s !== stage && p !== undefined && p.y + p.height <= box.y ? [p.y] : [];
  })));
  return {
    id: id as never,
    kind: 'mark',
    layer: 'main',
    pickable: false,
    pose: { x: box.x + box.width - width, y: top - height - COST_GAP, width, height },
    data: { text, style, fill } as DiagramSpec['data'],
  };
}

/** A cost in milliseconds, to three figures. */
export function costText(ms: number): string {
  const shown = ms >= 100 ? formatNumber(ms, { maximumFractionDigits: 0 }) : formatNumber(ms, { maximumSignificantDigits: 3 });
  return withUnit(shown, 'ms', { space: true });
}
