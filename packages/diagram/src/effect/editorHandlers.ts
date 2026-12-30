/** `EffectEditor`'s edit callbacks: each turns what `DiagramView` reports
 *  into an edit of the latest doc. */
import { RIGID_POSE_COMPOSITION, worldPosesOf, type PlacedSpec, type RectPose } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import type { CanConnect, MovingEnd } from '../connect';
import { isBodyEnd } from '../connectTargets';
import type { DeleteReport, DiagramEdit, LabelMove, ReconnectChange, RouteChange } from '../DiagramView';
import type { DataEdge, DiagramSpec } from '../dataTypes';
import {
  addWire, canWire, ensureWireIds, inputFed, reconnectWire, removeStages, removeWires, setWireLabel, setWireRoute,
} from './edit';
import type { EditorLook, EditorScene } from './editorMapping';
import { untapped } from './rack';
import { dragEdit, type DragReports } from './clusterHandlers';
import { clusterContents, removeClusters } from './clusterEdit';
import { setLookRoute, wireEnds } from './lookRoutes';
import type { EffectDoc, EffectPipeline, EffectWire } from './types';
import type { Rect } from '@weasel-js/geom';

type Ref = { stage: string; port: string };
type Box = Rect;
type Shown = readonly { id?: unknown; pose?: unknown }[];

/** The wire `a`–`b` describes, output first whichever end the drag began on,
 *  or `null` when `canWire` allows neither way. */
function orient(p: EffectPipeline, a: Ref, b: Ref): EffectWire | null {
  if (canWire(p, a, b)) return { from: a, to: b };
  if (canWire(p, b, a)) return { from: b, to: a };
  return null;
}

const fed = (p: EffectPipeline, from: Ref, to: Ref, except?: string) =>
  inputFed(p, except === undefined ? p.wires : p.wires.filter((w) => w.id !== except), from, to);

/** A wire may join only an output to an input of its type that is free, or takes many. */
function wireFor(p: EffectPipeline, a: Ref, b: Ref): EffectWire | null {
  const wire = orient(p, a, b);
  return wire !== null && !fed(p, wire.from, wire.to) ? wire : null;
}

function reconnectFor(doc: EffectDoc, built: EditorScene, moving: MovingEnd, target: Ref): string | undefined {
  const id = built.wireOf(moving.edge);
  if (id === undefined) return undefined;
  const wire = doc.pipeline.wires.find((w) => w.id === id);
  if (wire === undefined) return undefined;
  const [from, to] = moving.end === 'from' ? [target, wire.to] : [wire.from, target];
  return canWire(doc.pipeline, from, to) && !fed(doc.pipeline, from, to, id) ? id : undefined;
}

/** The doc with every stage layout placed pinned where it shows, so a later
 *  layout pass moves nothing a person has seen. */
export function pinShown(doc: EffectDoc, specs: Shown): EffectDoc {
  const shown = Object.fromEntries([...stageBoxes(doc, specs)].map(([id, b]) => [id, { x: b.x, y: b.y }]));
  return { ...doc, places: { ...shown, ...doc.places } };
}

function boxesIn(specs: Shown, ids: ReadonlySet<string>): Map<string, Box> {
  const world = worldPosesOf(specs as readonly PlacedSpec<RectPose>[], RIGID_POSE_COMPOSITION);
  return new Map(specs.filter((s) => ids.has(s.id as string)).map((s) => [s.id as string, world.get(s.id as string) as Box]));
}

/** Each stage's box as drawn, by stage id. */
export function stageBoxes(doc: EffectDoc, specs: Shown): Map<string, Box> {
  return boxesIn(specs, new Set(doc.pipeline.stages.map((s) => s.id)));
}

/** Each stage's and each group's box as drawn, by id. */
export function drawnBoxes(doc: EffectDoc, specs: Shown): Map<string, Box> {
  return boxesIn(specs, new Set([...doc.pipeline.stages, ...doc.pipeline.clusters ?? []].map((s) => s.id)));
}

/** What the handlers read, as of each report. */
export interface EditorNow {
  doc: EffectDoc;
  built: EditorScene;
  look: EditorLook;
  /** What `DiagramView` was handed. */
  specs: readonly DiagramSpec[];
  /** The look's own drawing, before any route a person drew under it: what a look route's ends are read from. */
  drawn: readonly DiagramSpec[];
  onChange: (next: EffectDoc, label: string) => void;
}

/** DiagramView's edit callbacks, each turning a report into an edit of the
 *  latest doc. Nothing is read back out of the scene. A drag's moves and box
 *  edits come together through `onEdit`, as one edit. A double-click on a cluster's title
 *  goes to `rename`. */
export function editHandlers(now: () => EditorNow, unpick: () => void, rename: (cluster: string) => void = () => {}) {
  const commit = (label: string, edit: (d: EffectDoc, b: EditorScene) => EffectDoc | null) => {
    const { doc, built, onChange } = now();
    const d = ensureWireIds(doc);
    const next = edit(d, built);
    if (next !== null) onChange(next, label);
  };
  // A wire whose end is being moved does not count as feeding its own input.
  const canConnect: CanConnect = (from, to, moving) => {
    if (isBodyEnd(from) || isBodyEnd(to)) return false;
    const { doc, built } = now();
    const wired = ensureWireIds(doc);
    const a = { stage: from.nodeId, port: untapped(from.id) };
    const b = { stage: to.nodeId, port: untapped(to.id) };
    return moving === undefined ? wireFor(wired.pipeline, a, b) !== null
      : reconnectFor(wired, built, moving, moving.end === 'from' ? a : b) !== undefined;
  };
  return {
    canConnect,
    onConnect: (e: DataEdge) => commit('Connect', (d) => {
      if (e.fromPort === undefined || e.toPort === undefined) return null;
      const wire = wireFor(d.pipeline, { stage: e.from, port: untapped(e.fromPort) }, { stage: e.to, port: untapped(e.toPort) });
      return wire === null ? null : addWire(d, wire);
    }),
    onReconnect: (c: ReconnectChange) => commit('Reconnect', (d, b) => {
      if (c.port === undefined) return null;
      const moved = { stage: c.node, port: untapped(c.port) };
      const id = reconnectFor(d, b, c, moved);
      if (id === undefined) return null;
      const next = reconnectWire(d, id, c.end, moved);
      return next === d ? null : next;
    }),
    onEditRoute: (c: RouteChange) => commit('Edit route', (d, b) => {
      const id = b.wireOf(c.edge);
      const { look, drawn } = now();
      if (id === undefined) return null;
      if (look === 'nodeGraph') {
        const next = setWireRoute(d, id, c.waypoints);
        return next === d ? null : next;
      }
      if (c.waypoints.length === 0) {
        const routes = d.lookRoutes?.[look];
        const was = routes && getOwn(routes, id);
        return was === undefined ? null : setLookRoute(d, look, id, [], was.ends);
      }
      const ends = wireEnds(drawn, c.edge);
      return ends === undefined ? null : setLookRoute(d, look, id, c.waypoints, ends);
    }),
    onMoveLabel: (m: LabelMove) => commit('Move label', (d, b) => {
      if (m.end !== undefined) return null;
      const id = b.wireOf(m.edge);
      if (id === undefined || (m.placement === null && (d.labels === undefined || getOwn(d.labels, id) === undefined))) return null;
      return setWireLabel(d, id, m.placement);
    }),
    onDelete: (r: DeleteReport) => commit('Delete', (d, b) => {
      // A freed wire id is minted again for the next wire, which would come back picked.
      unpick();
      // A group goes with everything drawn inside it, as a deleted container does.
      const inside = r.nodes.flatMap((n) => b.clusterOf(n) ?? []).map((g) => clusterContents(d, g));
      const clusters = inside.flatMap((c) => [...c.clusters]);
      const stages = [...r.nodes.flatMap((n) => b.stageOf(n) ?? []), ...inside.flatMap((c) => [...c.stages])];
      const wires = r.edges.flatMap((e) => b.wireOf(e) ?? []);
      if (stages.length === 0 && wires.length === 0 && clusters.length === 0) return null;
      return removeWires(removeClusters(removeStages(d, stages), clusters), wires);
    }),
    onEdit: (edit: DiagramEdit) => {
      for (const e of edit.containers) {
        if (e.kind !== 'title') continue;
        const cluster = now().built.clusterOf(e.id);
        if (cluster !== undefined) rename(cluster);
      }
      const reports: DragReports = { moves: [...edit.moves], boxes: edit.containers.filter((e) => e.kind === 'box') };
      if (reports.moves.length === 0 && reports.boxes.length === 0) return;
      const { doc, built, specs, onChange } = now();
      const boxes = worldPosesOf(specs, RIGID_POSE_COMPOSITION) as Map<string, Box>;
      const out = dragEdit(pinShown(ensureWireIds(doc), specs), built, reports, (id) => boxes.get(id));
      if (out !== null) onChange(out.doc, out.label);
    },
  };
}
