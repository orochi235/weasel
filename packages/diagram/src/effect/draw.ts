/** What every look shares: how a type is colored, how a stage and a wire are
 *  styled, and the lookups a look does over a pipeline. */
import { getOwn } from '@weasel-js/registry';
import type { Row } from '../body';
import { edgeIdOf, GENERATED_EDGE_ID_PREFIX } from '../edgeId';
import { type DataEdge, type DataNode, type DiagramData, type DiagramSceneOptions, type EdgeStyle, type NodeStyle } from '../dataTypes';
import { DIAGRAM_THEMES } from '../theme/themes';
import { defaultRoleStyle, type DiagramTheme } from '../theme/types';
import type { PortSpec } from '../types';
import { checkPipeline, RESERVED_ID_PREFIX } from './check';
import { formatParam } from './stageTypes';
import type { EffectCluster, EffectPipeline, EffectPort, EffectStage, EffectWire } from './types';
import type { Rect } from '@weasel-js/geom';

/** The color of a value type, for a port or a wire. Answers `undefined`, a
 *  port with no type, with a neutral color. */
export type TypeColor = (type: string | undefined) => string;

/** What a look hands back: `diagramScene`'s two arguments, and its colors. */
export interface EffectLookResult {
  data: DiagramData;
  scene: DiagramSceneOptions;
  color: TypeColor;
  /** Edges standing in for a decision's exits where the look draws no
   *  decision, keyed by edge id: which stage chose, and by which output. A
   *  run reads that stage's `taken` for them. */
  exits?: ReadonlyMap<string, { stage: string; port: string }>;
  /** The stages on the main line, in the order the look draws them, for a
   *  reorder to drag along. Looks that place stages freely leave it out. */
  order?: LookOrder;
  /** The lanes, top down, where the look draws lanes. */
  laneOrder?: LookOrder;
}

/** A sequence a look draws: the scene node ids of its items in order along
 *  `axis`. `reorder`'s `slotsAlong` turns it into slots once the items
 *  have drawn boxes. */
export interface LookOrder {
  axis: 'x' | 'y';
  /** `grip` is where a press picks the item up, in world units; default its drawn box. */
  items: readonly { id: string; grip?: Rect }[];
}

/** One way of drawing a pipeline. Unparameterized, a look whose options are
 *  not known: any look fits it, and it is called with none. */
export type EffectLook<TOptions = never> = (pipeline: EffectPipeline, options?: TOptions) => EffectLookResult;

/** The theme the shipped looks draw in when their options name none. */
export const LOOK_THEME: DiagramTheme = DIAGRAM_THEMES.night!;

/** The option every shipped look takes for its colors. */
export interface LookThemeOptions {
  /** Stages take its default role, bypassed ones its muted role; value types its `series` in
   *  turn; clusters its container; lanes its lane bodies. Default `night`. */
  theme?: DiagramTheme;
}

const UNTYPED = '#8aa2b5';
/** The color `wireStyle` draws a wire in when `checkPipeline` reported it. */
export const PROBLEM_COLOR = '#ff5d5d';

const BYPASSED_DASH = [4, 3];

/** A color per type: the one given, or the next in `series` in the order
 *  types given none first appear on the pipeline's ports; `UNTYPED` when `series` is empty. */
export function typeColors(
  pipeline: EffectPipeline, given: Readonly<Record<string, string>> = {}, series: readonly string[] = LOOK_THEME.series,
): TypeColor {
  const colors = new Map<string, string>();
  let next = 0;
  for (const stage of pipeline.stages) {
    for (const port of [...(stage.inputs ?? []), ...(stage.outputs ?? [])]) {
      if (colors.has(port.type)) continue;
      colors.set(port.type, getOwn(given, port.type) ?? series[next++ % series.length] ?? UNTYPED);
    }
  }
  return (type) => (type === undefined ? UNTYPED : colors.get(type) ?? getOwn(given, type) ?? UNTYPED);
}

/** Whether `type` is one the pipeline's `types` mark as `control`. */
export function isControl(pipeline: EffectPipeline, type: string | undefined): boolean {
  return type !== undefined && pipeline.types !== undefined && getOwn(pipeline.types, type)?.control === true;
}

/** The node style the shipped looks give a stage: the theme's default role, or dashed in its
 *  muted role when the stage is bypassed. */
export function stageStyle(stage: EffectStage, theme: DiagramTheme = LOOK_THEME): NodeStyle {
  return stage.bypassed === true ? { ...(theme.roles.muted ?? defaultRoleStyle(theme)), dash: BYPASSED_DASH } : defaultRoleStyle(theme);
}

/** The edge style the shipped looks give a wire: `color`, dashed for a
 *  control wire, and `PROBLEM_COLOR` in place of `color` for a flagged one. */
export function wireStyle(color: string, control: boolean, problem: boolean): EdgeStyle {
  return {
    stroke: problem ? PROBLEM_COLOR : color,
    width: 2,
    markerEnd: null,
    ...(control ? { dash: [5, 4] } : {}),
  };
}

/** Stages with the repeats dropped, first one kept. `diagramScene` throws on
 *  a repeated id, so a look builds its nodes from these. */
export function uniqueStages(pipeline: EffectPipeline): EffectStage[] {
  const seen = new Set<string>();
  return pipeline.stages.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}

/** Clusters with the repeats dropped, first one kept, and none that has the id
 *  of a stage: `diagramScene` throws on an id that names two things. */
export function uniqueClusters(pipeline: EffectPipeline): EffectCluster[] {
  const seen = new Set(pipeline.stages.map((s) => s.id));
  return (pipeline.clusters ?? []).filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)));
}

/** The port called `id` among a stage's inputs and outputs, inputs first. */
export function portOn(stage: EffectStage | undefined, id: string): EffectPort | undefined {
  return [...(stage?.inputs ?? []), ...(stage?.outputs ?? [])].find((p) => p.id === id);
}

/** A stage's `kind` as the shipped looks read it: any value they do not know is `'stage'`. */
export function kindOf(stage: EffectStage): 'stage' | 'decision' | 'source' | 'sink' {
  return stage.kind === 'decision' || stage.kind === 'source' || stage.kind === 'sink' ? stage.kind : 'stage';
}

/** A wire with both ends present, and what a look needs to draw it. */
export interface DrawableWire {
  wire: EffectWire;
  /** Index into `pipeline.wires`. */
  index: number;
  /** The value type of the port the wire leaves. */
  type: string | undefined;
  /** `checkPipeline` reported it. */
  problem: boolean;
  fromStage: EffectStage;
  toStage: EffectStage;
}

/** The wires a look can draw: each one whose two stages and two ports exist,
 *  in the pipeline's order. A wire `checkPipeline` reported and that still has
 *  both ends is kept, with `problem` set; one whose id a stage, a group, or an earlier wire has is
 *  kept without it, as are ids starting with `~` or `edge:`, since `diagramScene` throws on a scene id naming two things. */
export function drawableWires(pipeline: EffectPipeline): DrawableWire[] {
  const stages = new Map(uniqueStages(pipeline).map((s) => [s.id, s]));
  const flagged = new Set(checkPipeline(pipeline).flatMap((p) => (p.wire === undefined ? [] : [p.wire])));
  const ids = new Set([...stages.keys(), ...(pipeline.clusters ?? []).map((g) => g.id)]);
  return pipeline.wires.flatMap((given, index) => {
    const unusable = given.id !== undefined && (ids.has(given.id)
      || given.id.startsWith(RESERVED_ID_PREFIX) || given.id.startsWith(GENERATED_EDGE_ID_PREFIX));
    if (given.id !== undefined) ids.add(given.id);
    const wire = unusable ? (({ id: _id, ...rest }) => rest)(given) : given;
    const fromStage = stages.get(wire.from.stage);
    const toStage = stages.get(wire.to.stage);
    const from = portOn(fromStage, wire.from.port);
    if (fromStage === undefined || toStage === undefined || from === undefined || portOn(toStage, wire.to.port) === undefined) return [];
    return [{ wire, index, type: from.type, problem: flagged.has(index), fromStage, toStage }];
  });
}

/** What a value row shows before a run fills it in. */
export const NO_VALUE = '–';
/** What a value row is measured as, so most values a run writes fit. */
const VALUE_ROOM = '00000.000';

/** The ports a run shows values and previews on: a stage's outputs, or for a
 *  stage with none, such as a sink, its inputs, so the end of a pipeline
 *  shows what reached it. */
export function shownPorts(stage: EffectStage): readonly EffectPort[] {
  return (stage.outputs?.length ?? 0) > 0 ? stage.outputs! : stage.inputs ?? [];
}

/** The row id of the value row for an output, under its stage's body. */
export const valueRowId = (port: string): string => `value:${port}`;
/** The row id of the preview slot for an output, under its stage's body. */
export const previewRowId = (port: string): string => `preview:${port}`;

/** `RunRowOptions.previewSize`'s default: a 48-unit square. */
export const PREVIEW_SIZE = 48;

/** A preview's size: a square's side, or a width and height. */
export type PreviewSize = number | { width: number; height: number };

/** The width and height a preview of `size` is made at. */
export const previewBoxFor = (size: PreviewSize = PREVIEW_SIZE): { width: number; height: number } =>
  (typeof size === 'number' ? { width: size, height: size } : size);

/** Device pixels per preview unit, so a preview stays sharp on a 2× display. */
export const PREVIEW_DENSITY = 2;

/** The rows a look keeps on each stage for what an `EffectRun` shows there.
 *  Kept from the start, so a run fills them in without the chart laying out
 *  again. A decision's symbol keeps neither. */
export interface RunRowOptions {
  /** A row per output for its value. Default false. */
  showValues?: boolean;
  /** A slot per output for its preview, after its value row. Default false. */
  showPreviews?: boolean;
  /** The preview slot's size: a square's side, or a width and height. A
   *  preview is stretched to fill it. Default `PREVIEW_SIZE`. */
  previewSize?: PreviewSize;
}

/** The `RunRowOptions` out of a look's options. */
function runRowsOf(o: RunRowOptions): RunRowOptions {
  return {
    ...(o.showValues !== undefined ? { showValues: o.showValues } : {}),
    ...(o.showPreviews !== undefined ? { showPreviews: o.showPreviews } : {}),
    ...(o.previewSize !== undefined ? { previewSize: o.previewSize } : {}),
  };
}

/** The body rows of an ordinary stage: its title, a row of its ports when
 *  `withPorts` (inputs left, outputs right), then for each of its
 *  `shownPorts` its value row when `showValues` and its preview slot when
 *  `showPreviews`, then its
 *  params when `showParams`. */
export function stageRows(
  stage: EffectStage,
  opts: { showParams: boolean; withPorts: boolean } & RunRowOptions,
): Row[] {
  const rows: Row[] = [{ kind: 'label', text: stage.title, style: { bold: true } }];
  const side = (ports: EffectStage['inputs']) => (ports ?? []).map((p) => ({ id: p.id, label: p.label ?? p.id, type: p.type }));
  if (opts.withPorts && ((stage.inputs?.length ?? 0) > 0 || (stage.outputs?.length ?? 0) > 0)) {
    rows.push({ kind: 'ports', left: side(stage.inputs), right: side(stage.outputs) });
  }
  const preview = previewBoxFor(opts.previewSize);
  // A repeated port id is a problem `checkPipeline` reports; one row for it.
  const seen = new Set<string>();
  for (const p of shownPorts(stage)) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    if (opts.showValues === true) {
      rows.push({ kind: 'field', id: valueRowId(p.id), label: p.label ?? p.id, value: NO_VALUE, room: VALUE_ROOM });
    }
    if (opts.showPreviews === true) rows.push({ kind: 'slot', id: previewRowId(p.id), ...preview });
  }
  if (opts.showParams) for (const p of stage.params ?? []) rows.push({ kind: 'field', label: p.label, value: p.control ? formatParam(p.control) : p.value });
  return rows;
}

/** What a wire is called: its own label, or for a wire leaving a decision the
 *  exit's label, which defaults to the exit's id. Any other wire has no name. */
export function exitLabel(d: DrawableWire): string | undefined {
  if (d.wire.label !== undefined) return d.wire.label;
  return kindOf(d.fromStage) === 'decision' ? portOn(d.fromStage, d.wire.from.port)?.label ?? d.wire.from.port : undefined;
}

/** The node the shipped looks draw for a stage that is not a decision: a box,
 *  or a stadium for a source or a sink, holding `stageRows`. `ports` are its
 *  perimeter ports; pass none when the rows carry them. */
export function boxNode(
  stage: EffectStage,
  opts: { showParams: boolean; rowPorts: boolean; ports: readonly PortSpec[]; run?: RunRowOptions },
): DataNode {
  return {
    id: stage.id,
    outline: kindOf(stage) === 'stage' ? 'rect' : 'stadium',
    rows: stageRows(stage, { showParams: opts.showParams, withPorts: opts.rowPorts, ...runRowsOf(opts.run ?? {}) }),
    // Always set: left off, a stage port named n, e, s or w would share its id with a compass default.
    ports: opts.ports,
  };
}

/** The scene id of the edge drawing `d`: the wire's own id, or for a wire
 *  without one an id from its place in the pipeline, in the `~` namespace kept
 *  for the ids looks make. So every drawn wire is its own edge, two wires with
 *  the same ends and label included, rather than taking an id built from its
 *  ends that another wire, or an edge a look made, could share. */
export const wireEdgeId = (d: DrawableWire): string => d.wire.id ?? `${RESERVED_ID_PREFIX}wire:${d.index}`;

/** One edge of a look's data, from port to port, with scene id `id`: a
 *  wire's `wireEdgeId`, or a `~` id for an edge a look makes. */
export function wireEdge(
  from: EffectWire['from'],
  to: EffectWire['to'],
  label: string | undefined,
  id: string,
): DataEdge {
  return {
    id,
    from: from.stage, fromPort: from.port, to: to.stage, toPort: to.port,
    ...(label !== undefined ? { label } : {}),
  };
}

/** One edge per drawable wire, from port to port, named by `exitLabel` and
 *  styled by `wireStyle` in its type's color. */
export function wireEdges(pipeline: EffectPipeline, color: TypeColor): { edge: DataEdge; style: EdgeStyle }[] {
  return drawableWires(pipeline).map((d) => ({
    edge: wireEdge(d.wire.from, d.wire.to, exitLabel(d), wireEdgeId(d)),
    style: wireStyle(color(d.type), isControl(pipeline, d.type), d.problem),
  }));
}

/** A look's `nodeStyle`, `edgeStyle`, and `theme`: `stageStyle` for each stage,
 *  and for each edge the style paired with it. */
export function sceneStyles(
  stages: readonly EffectStage[],
  edges: readonly { edge: DataEdge; style: EdgeStyle }[],
  theme: DiagramTheme = LOOK_THEME,
): Required<Pick<DiagramSceneOptions, 'nodeStyle' | 'edgeStyle' | 'theme'>> {
  const nodes = new Map(stages.map((s) => [s.id, stageStyle(s, theme)]));
  const wires = new Map(edges.map((e) => [edgeIdOf(e.edge), e.style]));
  return {
    theme,
    nodeStyle: (n) => nodes.get(n.id) ?? defaultRoleStyle(theme),
    edgeStyle: (e) => wires.get(edgeIdOf(e)) ?? wireStyle(UNTYPED, false, false),
  };
}
