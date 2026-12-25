import type { PortAnchor, PortSpec } from '../types';
import { assertNoReservedIds, RESERVED_ID_PREFIX } from './check';
import {
  LOOK_THEME, boxNode, drawableWires, exitLabel, isControl, kindOf, portOn, sceneStyles, stageStyle, typeColors,
  uniqueClusters, uniqueStages, wireEdge, wireEdgeId, wireStyle, type EffectLook, type LookThemeOptions, type RunRowOptions,
} from './draw';
import { chainLinks } from './chainEdit';
import { mainChain, skipDecisions, type Skip } from './mainChain';
import { branchNode, type BranchChoice } from './symbols';
import type { EffectPipeline, EffectPort, EffectStage } from './types';

/** Options for the `rack` look. */
export interface RackOptions extends RunRowOptions, LookThemeOptions {
  /** The stage ids on the line, in order. Default the longest path over data wires. */
  chain?: readonly string[];
  /** Which way the main signal runs: `'right'` (default) along a row, or
   *  `'down'` as a column, entering each stage at its top and leaving at its
   *  bottom. */
  direction?: 'right' | 'down';
  /** Where what feeds the chain from the side sits. Default `'below'`. Under
   *  `direction: 'down'`, `'below'` hangs it on the right of the column and
   *  `'above'` on the left. */
  side?: 'below' | 'above';
  nodeGap?: number;
  rankGap?: number;
  /** A color per value type, over the palette's own. */
  colors?: Readonly<Record<string, string>>;
  /** Whether a stage lists its `params`. Default true. A decision's symbol
   *  does not show params either way. */
  showParams?: boolean;
  /** Default `'auto'`. */
  branch?: BranchChoice;
  /** Draw a decision that only skips ahead as an arc over what it skips. Default true. */
  collapseSkips?: boolean;
}

const SKIP_OUT = '~skip-out';
const SKIP_IN = '~skip-in';
const TAP = '~tap:';

/** The port a rack edge's end stands for: a tap on a main output's side edge is that output. */
export const untapped = (port: string): string => (port.startsWith(TAP) ? port.slice(TAP.length) : port);

/** One wire the rack draws: a pipeline wire, or one made by collapsing a decision. */
interface RackWire {
  id: string;
  from: { stage: string; port: string };
  to: { stage: string; port: string };
  type: string | undefined;
  problem: boolean;
  label?: string;
  arc?: boolean;
  /** The exit of a collapsed decision this wire stands in for. */
  exit?: { stage: string; port: string };
}

/** The ports of the chain, and which of them carry the main signal. */
interface Line {
  at: ReadonlyMap<string, number>;
  mainIn: ReadonlyMap<string, string>;
  mainOut: ReadonlyMap<string, string>;
}

/** The least room between two ports on one edge of a stage, and from an end
 *  port to the box's corner. */
export const SIDE_PORT_GAP = 24;

/** A box's axes as the rack reads them: `along` the line, from where the
 *  main signal enters to where it leaves, and `across` it, from 0 to 1. */
interface Frame {
  anchor: (along: number, across: number) => PortAnchor;
  along: (at: PortAnchor) => number;
  across: (at: PortAnchor) => number;
  normal: (across: number) => { x: number; y: number };
}

const ROW: Frame = {
  anchor: (along, across) => ({ u: along, v: across }),
  along: (at) => at.u,
  across: (at) => at.v,
  normal: (across) => ({ x: 0, y: across * 2 - 1 }),
};

const COLUMN: Frame = {
  anchor: (along, across) => ({ u: across, v: along }),
  along: (at) => at.v,
  across: (at) => at.u,
  normal: (across) => ({ x: across * 2 - 1, y: 0 }),
};

/** Ports spread along the edge at `across`, each facing straight out of it
 *  rather than away from the box's center, so a wire leaves square to the edge. */
const spreadAt = (frame: Frame, ports: readonly EffectPort[], across: number): PortSpec[] =>
  ports.map((p, i) => ({ id: p.id, type: p.type, at: frame.anchor((i + 1) / (ports.length + 1), across), normal: frame.normal(across) }));

/** The least extent along the line a box may have so the ports on each edge
 *  parallel to it sit `SIDE_PORT_GAP` apart. */
function roomFor(frame: Frame, ports: readonly PortSpec[]): number {
  const count = (across: number) => ports.filter((p) => {
    const along = frame.along(p.at);
    return frame.across(p.at) === across && along > 0 && along < 1;
  }).length;
  return (Math.max(count(0), count(1)) + 1) * SIDE_PORT_GAP;
}

/** The wires the rack draws: each drawable wire a collapsed decision did not
 *  take, and for each collapsed decision a through edge and a skip arc, each
 *  built from the exit it replaces: its type, its own label, and an id in the
 *  `~` namespace from the indices of the wires it stands for. */
function rackWires(pipeline: EffectPipeline, skips: readonly Skip[]): RackWire[] {
  const eaten = new Set<number>(skips.flatMap((s) => [s.into.index, s.through.index, s.skip.index]));
  const wires: RackWire[] = drawableWires(pipeline).filter((d) => !eaten.has(d.index)).map((d) => {
    const label = exitLabel(d);
    return { id: wireEdgeId(d), from: d.wire.from, to: d.wire.to, type: d.type, problem: d.problem, ...(label !== undefined ? { label } : {}) };
  });
  for (const s of skips) {
    const label = s.through.wire.label;
    wires.push({
      id: `${RESERVED_ID_PREFIX}through:${s.into.index}:${s.through.index}`,
      from: s.into.wire.from, to: s.through.wire.to, type: s.through.type, problem: s.into.problem || s.through.problem,
      ...(label !== undefined ? { label } : {}),
      exit: { stage: s.decision.id, port: s.through.wire.from.port },
    });
    wires.push({
      id: `${RESERVED_ID_PREFIX}skip:${s.into.index}:${s.skip.index}`,
      from: { stage: s.into.wire.from.stage, port: SKIP_OUT },
      to: { stage: s.skip.wire.to.stage, port: SKIP_IN },
      type: s.skip.type,
      problem: s.into.problem || s.skip.problem,
      label: `${s.decision.title}: ${exitLabel(s.skip)!}`,
      arc: true,
      exit: { stage: s.decision.id, port: s.skip.wire.from.port },
    });
  }
  return wires;
}

/** Moves the start of a wire from a main output to a side input further down the line, past at least one stage, to
 *  a tap on its stage's side edge, so the wire runs beside the stages between rather than through them. A decision
 *  draws its own ports, so `boxed` keeps its wires where they are. */
function tapped(wires: readonly RackWire[], line: Line, boxed: (stage: string) => boolean): RackWire[] {
  return wires.map((w) => {
    const from = line.at.get(w.from.stage);
    const to = line.at.get(w.to.stage);
    const across = from !== undefined && to !== undefined && to - from > 1 && !w.arc && boxed(w.from.stage)
      && w.from.port === line.mainOut.get(w.from.stage) && w.to.port !== line.mainIn.get(w.to.stage);
    return across ? { ...w, from: { stage: w.from.stage, port: TAP + w.from.port }, exit: w.exit ?? w.from } : w;
  });
}

function lineOf(pipeline: EffectPipeline, ordered: readonly string[], chain: readonly string[]): Line {
  const { mainIn, mainOut } = chainLinks(pipeline, ordered);
  return { at: new Map(chain.map((id, i) => [id, i])), mainIn, mainOut };
}

/** `near` and `far` are where across the box the edge facing the side stages
 *  and the one facing away sit. */
function portsOf(stage: EffectStage, line: Line, wires: readonly RackWire[], frame: Frame, near: number, far: number): PortSpec[] {
  if (!line.at.has(stage.id)) return [...spreadAt(frame, stage.outputs ?? [], far), ...spreadAt(frame, stage.inputs ?? [], near)];
  const typed = (p: EffectPort, anchor: PortAnchor): PortSpec => ({ id: p.id, type: p.type, at: anchor });
  const out: PortSpec[] = [];
  const side: EffectPort[] = [];
  for (const p of stage.inputs ?? []) {
    if (p.id === line.mainIn.get(stage.id)) out.push(typed(p, frame.anchor(0, 0.5)));
    else side.push(p);
  }
  for (const p of stage.outputs ?? []) {
    if (p.id === line.mainOut.get(stage.id)) out.push(typed(p, frame.anchor(1, 0.5)));
    else side.push(p);
  }
  const main = portOn(stage, line.mainOut.get(stage.id) ?? '');
  const taps = new Set(wires.flatMap((w) => (w.from.stage === stage.id && w.from.port.startsWith(TAP) ? [w.from.port] : [])));
  if (main !== undefined) for (const id of taps) side.push({ ...main, id });
  out.push(...spreadAt(frame, side, near));
  // An arc's ends carry what it carries: what the collapsed decision took in,
  // which is the type of the input its skip lands on (`skipDecisions`).
  const arc = (id: string, along: number, w: RackWire | undefined) => {
    if (w !== undefined) out.push({ id, at: frame.anchor(along, far), ...(w.type !== undefined ? { type: w.type } : {}) });
  };
  arc(SKIP_OUT, 0.75, wires.find((w) => w.arc && w.from.stage === stage.id));
  arc(SKIP_IN, 0.25, wires.find((w) => w.arc && w.to.stage === stage.id));
  return out;
}

/** The rack look: the main signal on one straight line with its stages in
 *  order, and whatever feeds a stage from the side hung beside it. */
export const rack: EffectLook<RackOptions> = (pipeline, options = {}) => {
  assertNoReservedIds(pipeline, 'rack');
  const theme = options.theme ?? LOOK_THEME;
  const color = typeColors(pipeline, options.colors, theme.series);
  const down = options.direction === 'down';
  const frame = down ? COLUMN : ROW;
  const below = options.side !== 'above';
  const near = below ? 1 : 0;
  const far = below ? 0 : 1;
  const stages = uniqueStages(pipeline);
  // A stage stands on the line once, where the chain first names it, as the chain layout places it.
  const given = options.chain === undefined ? undefined : [...new Set(options.chain)].filter((id) => stages.some((s) => s.id === id));
  const ordered = given !== undefined && given.length > 0 ? given : mainChain(pipeline);
  const skips = options.collapseSkips === false ? [] : skipDecisions(pipeline, ordered);
  const gone = new Set(skips.map((s) => s.decision.id));
  const chain = ordered.filter((id) => !gone.has(id));
  const line = lineOf(pipeline, ordered, chain);
  const decisions = new Set(stages.filter((st) => kindOf(st) === 'decision').map((st) => st.id));
  const wires = tapped(rackWires(pipeline, skips), line, (id) => !decisions.has(id));

  const kept = stages.filter((s) => !gone.has(s.id));
  const flow = { direction: down ? 'down' : 'right', controlSide: down ? (below ? 'right' : 'left') : (below ? 'bottom' : 'top') } as const;
  const nodes = kept.map((stage) => {
    if (kindOf(stage) === 'decision') return { id: stage.id, ...branchNode(stage, pipeline, options.branch, { ...flow, style: stageStyle(stage, theme) }) };
    const ports = portsOf(stage, line, wires, frame, near, far);
    const node = boxNode(stage, { showParams: options.showParams !== false, rowPorts: false, ports, run: options });
    const room = roomFor(frame, ports);
    // One port per edge fits the box diagramScene sizes anyway; leave that in charge.
    if (room <= 2 * SIDE_PORT_GAP) return node;
    return down ? { ...node, height: Math.max(node.height ?? 0, room) } : { ...node, width: room };
  });

  const byId = new Map(kept.map((s) => [s.id, s]));
  const edges = wires.map((wire) => {
    const to = byId.get(wire.to.stage);
    const sideInput = to !== undefined && kindOf(to) !== 'decision' && !wire.arc
      && wire.to.port !== line.mainIn.get(wire.to.stage) && line.at.has(wire.to.stage);
    const label = wire.label ?? (sideInput ? portOn(to, wire.to.port)?.label ?? wire.to.port : undefined);
    return {
      edge: wireEdge(wire.from, wire.to, label, wire.id),
      style: wireStyle(color(wire.type), wire.arc === true || isControl(pipeline, wire.type), wire.problem),
    };
  });

  return {
    data: {
      nodes,
      edges: edges.map((e) => e.edge),
      clusters: uniqueClusters(pipeline).map((g) => ({ ...g, members: g.members.filter((m) => !gone.has(m)) })),
    },
    scene: {
      layout: 'chain',
      layoutOptions: {
        direction: down ? 'down' : 'right',
        chain,
        chainSide: below ? 'after' : 'before',
        ...(options.nodeGap !== undefined ? { nodeGap: options.nodeGap } : {}),
        ...(options.rankGap !== undefined ? { rankGap: options.rankGap } : {}),
      },
      router: 'bezier',
      ...sceneStyles(kept, edges, theme),
    },
    color,
    order: { axis: down ? 'y' : 'x', items: chain.map((id) => ({ id })) },
    exits: new Map(wires.flatMap((wire) => (wire.exit === undefined ? [] : [[wire.id, wire.exit]]))),
  };
};
