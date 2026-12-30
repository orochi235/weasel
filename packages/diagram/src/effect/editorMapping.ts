import { getOwn } from '@weasel-js/registry';
import { nestClusters } from '../clusterTree';
import type { DataContainer } from '../dataTypes';
import { edgeIdOf } from '../fromData';
import { drawableWires, wireEdgeId, type EffectLookResult } from './draw';
import { ensureWireIds } from './edit';
import { lanes, type LanesOptions } from './lanes';
import { nodeGraph, type NodeGraphOptions } from './nodeGraph';
import { rack, type RackOptions } from './rack';
import { withEditorPorts } from './symbolParts';
import type { EffectDoc } from './types';

/** The looks an editor draws a doc in. */
export type EditorLook = 'nodeGraph' | 'rack' | 'lanes';

/** Each editor look's options. Rack takes no `chain`: a reorder follows the
 *  wiring, and a chain given here would draw some other order. */
export interface EditorLookOptions {
  nodeGraph: NodeGraphOptions;
  rack: Omit<RackOptions, 'chain'> & { chain?: never };
  lanes: LanesOptions;
}

/** A look's drawing of a doc, and the way back from what the drawing reports
 *  to the doc. A port id needs no mapping: box stages and decision symbols
 *  both give each port its `EffectPort` id. */
export interface EditorScene extends EffectLookResult {
  /** The stage a scene node is, or `undefined` for a cluster box, a lane, or anything else. */
  stageOf(node: string): string | undefined;
  /** The cluster a scene node is: a container under `nodeGraph`, a cluster box under the others. */
  clusterOf(node: string): string | undefined;
  /** The wire a data edge id (`edgeIdOf`) draws, by its id in
   *  `ensureWireIds(doc)`, so an id-less wire is found by the id it will get.
   *  `undefined` for an edge standing in for more than one wire, such as
   *  rack's arc over a skip. */
  wireOf(edge: string): string | undefined;
}

/** The look's drawing of the doc's pipeline. Under `nodeGraph` every placed
 *  stage is pinned at its place, so layered layout places only the stages
 *  that have none, and each cluster is a container, at its `clusterBoxes` box or
 *  fitting its members; the other looks place every stage themselves and draw
 *  clusters as boxes around their members. `lanes` takes the doc's `laneOrder`
 *  over its options' `lanes`. */
export function editorScene<L extends EditorLook = 'nodeGraph'>(
  doc: EffectDoc,
  look: L = 'nodeGraph' as L,
  options?: EditorLookOptions[L],
): EditorScene {
  const drawn = drawLook(doc, look, options);
  const docStages = new Set(doc.pipeline.stages.map((s) => s.id));
  const nodes = new Set(drawn.data.nodes.map((n) => n.id));
  const stages = new Set([...nodes].filter((id) => docStages.has(id)));
  const clusters = new Set(look === 'nodeGraph'
    ? drawn.data.containers?.map((c) => c.id)
    : nestClusters(drawn.data.clusters ?? [], (id) => nodes.has(id)).map((c) => c.id));
  // Every edge a look draws for one wire carries that wire's `wireEdgeId`, and
  // an edge it made in place of several carries an id of its own, so the
  // mapping goes by id and never guesses from an edge's ends.
  const ids = ensureWireIds(doc).pipeline.wires.map((w) => w.id!);
  const drawable = new Map(drawableWires(doc.pipeline).map((d) => [wireEdgeId(d), d]));
  const wires = new Map(drawn.data.edges.flatMap((edge) => {
    const key = edgeIdOf(edge);
    const wire = drawable.get(key);
    return wire === undefined ? [] : [[key, ids[wire.index]!] as const];
  }));
  // Only `nodeGraph` draws hand-set routes; `rack` and `lanes` route their own wires.
  const routes = look === 'nodeGraph' ? doc.routes : undefined;
  const { labels } = doc;
  const edges = routes === undefined && labels === undefined ? drawn.data.edges : drawn.data.edges.map((e) => {
    const id = wires.get(edgeIdOf(e));
    const route = id === undefined || routes === undefined ? undefined : getOwn(routes, id);
    const label = id === undefined || labels === undefined ? undefined : getOwn(labels, id);
    // A look leaves off a label it found no clear place for; one its author placed is drawn where they put it.
    const text = label !== undefined && e.label === undefined ? drawn.withheldLabels?.get(edgeIdOf(e)) : undefined;
    return {
      ...e,
      ...(text !== undefined ? { label: text } : {}),
      ...(route !== undefined ? { waypoints: route } : {}),
      ...(label !== undefined ? { labelPlacement: label } : {}),
    };
  });
  return {
    ...drawn,
    data: { ...drawn.data, edges },
    stageOf: (node) => (stages.has(node) ? node : undefined),
    clusterOf: (node) => (clusters.has(node) && !stages.has(node) ? node : undefined),
    wireOf: (edge) => wires.get(edge),
  };
}

function drawLook(doc: EffectDoc, look: EditorLook, options: EditorLookOptions[EditorLook] | undefined): EffectLookResult {
  if (look === 'rack') return rack(doc.pipeline, withEditorPorts((options as EditorLookOptions['rack'] | undefined) ?? {}));
  if (look === 'lanes') {
    const opts = options as LanesOptions | undefined;
    const order = doc.laneOrder ?? opts?.lanes;
    return lanes(doc.pipeline, withEditorPorts({ ...opts, ...(order !== undefined ? { lanes: order } : {}) }));
  }
  const drawn = nodeGraph(doc.pipeline, withEditorPorts((options as NodeGraphOptions | undefined) ?? {}));
  const nodes = drawn.data.nodes.map((n) => {
    const at = getOwn(doc.places, n.id);
    return at === undefined ? n : { ...n, at: { x: at.x, y: at.y }, pinned: true };
  });
  const { clusters = [], ...rest } = drawn.data;
  const containers = clusters.map((g): DataContainer => {
    const box = doc.clusterBoxes && getOwn(doc.clusterBoxes, g.id);
    return {
      id: g.id, role: 'container', label: g.label ?? '', members: g.members,
      ...(box !== undefined ? { box: { ...box }, pinned: true } : {}),
    };
  });
  return {
    ...drawn,
    data: {
      ...rest, nodes,
      ...(containers.length > 0 ? { containers } : {}),
      ...(doc.pages !== undefined ? { pages: doc.pages } : {}),
    },
  };
}
