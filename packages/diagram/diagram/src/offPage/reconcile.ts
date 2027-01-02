/**
 * The tags of an off-page pass as one set: which node is which connector's tag at which end, and the ops that bring
 * each in line with its connector.
 */
import { followerHome, pageIdOf, type AnyScene, type PlacedPage } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import * as coreOps from '@weasel-js/core/ops';
import { diagramEdgeOf } from '../edgeTrait';
import { offPageFarText, offPageTagSize, offPageTagSpec, type OffPageTagLook } from './tag';
import { offPageTagId, offPageTagOf, offPageTagOwner, type OffPageSplit } from './trait';

export type SceneNode = ReturnType<AnyScene['renderOrderNodes']>[number];
type Ends = { from?: SceneNode; to?: SceneNode };
type TagData = { text?: unknown; style?: OffPageTagLook['style']; padding?: number; diagram: Record<string, unknown> };

const ENDS = ['from', 'to'] as const;
const LABEL = 'Off-page';

/** Every tag in a scene: those serving a diagram connector, by connector and end, and the rest, which serve none or
 *  repeat an end another tag holds. */
export interface OffPageTagIndex {
  byEdge: Map<string, Ends>;
  stray: SceneNode[];
}

export function indexOffPageTags(scene: AnyScene, nodes: readonly SceneNode[]): OffPageTagIndex {
  const byEdge = new Map<string, Ends>();
  const stray: SceneNode[] = [];
  for (const node of nodes) {
    const owner = offPageTagOwner(node);
    if (owner === null) {
      if (offPageTagOf(node) !== null) stray.push(node);
      continue;
    }
    const edge = scene.get(owner.edge as never);
    const ends = byEdge.get(owner.edge) ?? {};
    if (edge === undefined || diagramEdgeOf(edge) === null || ends[owner.end] !== undefined) {
      stray.push(node);
      continue;
    }
    ends[owner.end] = node;
    byEdge.set(owner.edge, ends);
  }
  return { byEdge, stray };
}

/** Deletes each stray tag the scene lets the pass edit. */
export function strayTagOps(scene: AnyScene, stray: readonly SceneNode[]): Op[] {
  return stray.filter((tag) => !scene.isLocked(tag.id as never)).map((tag) => coreOps.delete({ node: tag as never, label: LABEL }));
}

/** Whether `id` or an ancestor carries `hidden`. A hidden layer is left out: a tag shares its connector's layer. */
function hiddenInTree(scene: AnyScene, id: string): boolean {
  for (let at: SceneNode | undefined = scene.get(id as never); at !== undefined; at = at.parent == null ? undefined : scene.get(at.parent)) {
    if (at.hidden === true) return true;
  }
  return false;
}

/** The first id from `edgeId`'s tag id at `end` on that neither the scene nor this run has taken. */
function freeTagId(scene: AnyScene, edgeId: string, end: 'from' | 'to', claimed: Set<string>): string {
  const base = offPageTagId(edgeId, end);
  let id = base;
  for (let n = 2; scene.get(id as never) !== undefined || claimed.has(id); n++) id = `${base}-${n}`;
  claimed.add(id);
  return id;
}

/** What a tag shows that comes from its connector. */
interface Wanted { edge: SceneNode; end: 'from' | 'to'; text: string; hidden: boolean }

/** The ops that bring an existing tag in line with `want`, leaving the paints, face, and padding it holds as they are. */
function keptTagOps(tag: SceneNode, want: Wanted, look: () => OffPageTagLook): Op[] {
  const { edge, end, text, hidden } = want;
  const data = tag.data as TagData;
  const trait = data.diagram.offPageTag as { edge?: unknown };
  const ops: Op[] = [];
  if (data.text !== text || trait.edge !== edge.id) {
    const to = { ...data, text, diagram: { ...data.diagram, offPageTag: { edge: edge.id, end } } };
    ops.push(coreOps.setData({ id: tag.id, from: tag.data, to, label: LABEL }));
  }
  if (data.text !== text) {
    const own = { ...look(), ...(data.style ? { style: data.style } : {}), ...(data.padding !== undefined ? { padding: data.padding } : {}) };
    const pose = tag.pose as Record<string, unknown>;
    ops.push(coreOps.setPose({ id: tag.id, from: tag.pose, to: { ...pose, ...offPageTagSize(text, own) }, label: LABEL }));
  }
  if (tag.layer !== edge.layer) ops.push(coreOps.setLayer({ id: tag.id, from: tag.layer, to: edge.layer, label: LABEL }));
  if ((tag.hidden === true) !== hidden) ops.push(coreOps.setHidden({ id: tag.id, from: !hidden, to: hidden, label: LABEL }));
  return ops;
}

/** What {@link tagOps} reads beside the connector. */
export interface TagRun {
  pages: readonly PlacedPage[];
  look: () => OffPageTagLook;
  tags: OffPageTagIndex;
  /** Ids inserted so far in this run. */
  claimed: Set<string>;
}

/** The ops that bring connector `edge`'s two tags in line with `split`: none for a whole one, else one at each end
 *  naming the far page. A locked tag is left as it is. */
export function tagOps(scene: AnyScene, edge: SceneNode, split: OffPageSplit | null, run: TagRun): Op[] {
  const ops: Op[] = [];
  const found = run.tags.byEdge.get(edge.id) ?? {};
  const hidden = split !== null && hiddenInTree(scene, edge.id);
  const [from, to] = Array.isArray(edge.dependsOn) ? edge.dependsOn : [];
  const pages = split === null ? null : {
    ref: split.ref,
    from: (from === undefined ? null : pageIdOf(scene, from)) ?? split.from,
    to: (to === undefined ? null : pageIdOf(scene, to)) ?? split.to,
  };
  for (const end of ENDS) {
    const tag = found[end];
    if (tag !== undefined && scene.isLocked(tag.id as never)) continue;
    if (pages === null) {
      if (tag !== undefined) ops.push(coreOps.delete({ node: tag as never, label: LABEL }));
      continue;
    }
    const text = offPageFarText(run.pages, pages, end);
    if (tag !== undefined) {
      ops.push(...keptTagOps(tag, { edge, end, text, hidden }, run.look));
      continue;
    }
    const made = offPageTagSpec(edge.id, end, text, { ...run.look(), layer: edge.layer });
    const spec = { ...made, id: freeTagId(scene, edge.id, end, run.claimed) as never, ...(hidden ? { hidden: true } : {}) };
    ops.push(coreOps.insert({ node: { ...spec, parent: followerHome(scene, spec) } as never, label: LABEL }));
  }
  return ops;
}
