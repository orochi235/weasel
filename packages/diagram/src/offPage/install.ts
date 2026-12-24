import { changedDiagramIds } from '../editSummary';
/**
 * Off-page markers on a live scene: an edit pass that splits a connector
 * whose ends land on different pages, joins one whose ends share a page
 * again, and keeps each split connector's two tags, all in the entry of the
 * edit that caused it.
 */
import {
  pageIdOf,
  placedPagesOf,
  type NodeId,
  type Op,
  type Scene,
  type SceneEditSummary,
  type AnyScene,
} from '@weasel-js/core';
import { diagramEdgeOf, type DiagramEdge } from '../edgeTrait';
import { DIAGRAM_PASS_ORDER } from '../passOrder';
import { diagramThemeOf } from '../theme/resolve';
import type { DiagramTheme } from '../theme/types';
import { offPageSplits, type OffPageEdgeInput } from './split';
import { indexOffPageTags, strayTagOps, tagOps, type SceneNode } from './reconcile';
import { offPageTagLook, type OffPageTagLook } from './tag';
import type { OffPageSplit } from './trait';
import * as coreOps from '@weasel-js/core/ops';

/** Options for {@link installOffPageMarkers} and `useOffPageMarkers`. */
export interface OffPageMarkerOptions {
  /** The look a tag is given as it is made or retexted. Default the scene's
   *  theme (`diagram:theme`), else `theme`. */
  look?: () => OffPageTagLook;
  /** The theme a scene naming none is drawn in. */
  theme?: DiagramTheme;
}

const sameSplit = (a: OffPageSplit | undefined, b: OffPageSplit | null): boolean =>
  (a === undefined ? b === null : b !== null && a.ref === b.ref && a.from === b.from && a.to === b.to);

function withSplit(data: unknown, edge: DiagramEdge, split: OffPageSplit | null): Record<string, unknown> {
  const { offPage: _o, ...rest } = edge;
  return { ...(data as Record<string, unknown>), diagram: split === null ? rest : { ...rest, offPage: split } };
}

/** The connectors an edit's summary reaches: those it added, wrote, or whose
 *  ends it moved, added, or re-parented, themselves or by an ancestor, and
 *  every split one, whose tags name pages that a page edit may have renamed
 *  or renumbered, and follow its layer and visibility. */
function reached(scene: AnyScene, s: SceneEditSummary): Set<string> {
  const ids = changedDiagramIds(s);
  const out = new Set<string>();
  const touched = (id: string): boolean => {
    for (let at: string | null | undefined = id; at != null; at = scene.get(at as never)?.parent) if (ids.has(at)) return true;
    return false;
  };
  for (const node of scene.renderOrderNodes()) {
    const trait = diagramEdgeOf(node);
    if (trait === null) continue;
    const deps = node.dependsOn;
    if (trait.offPage !== undefined || ids.has(node.id) || (Array.isArray(deps) && deps.some(touched))) out.add(node.id);
  }
  return out;
}

/**
 * The ops that split, join, and tag the connectors `edges` names (every one,
 * for `'all'`), so each is split exactly when both its ends are present and
 * sit on different pages, and that delete every tag whose connector is gone
 * or no longer a diagram edge. Empty when nothing changes. The edit pass runs this; a host can run
 * it once over a document saved before it had off-page markers.
 */
export function offPageOps<TPose>(
  scene: Scene<unknown, string, TPose>,
  edges: Iterable<string> | 'all',
  opts: OffPageMarkerOptions = {},
): Op[] {
  const sc = scene as unknown as AnyScene;
  const look = (): OffPageTagLook => {
    const themed = offPageTagLook(diagramThemeOf(sc, opts.theme));
    return opts.look === undefined ? themed : { themeFontSize: themed.themeFontSize, ...opts.look() };
  };
  const wanted = edges === 'all' ? null : new Set(edges);
  const pageOf = (id: string | undefined): string | null | undefined =>
    (id === undefined || sc.get(id as never) === undefined ? undefined : pageIdOf(sc, id as NodeId));
  const nodes = sc.renderOrderNodes();
  const inputs: (OffPageEdgeInput & { node: SceneNode; trait: DiagramEdge })[] = [];
  const used: string[] = [];
  for (const node of nodes) {
    const trait = diagramEdgeOf(node);
    if (trait === null) continue;
    if ((wanted !== null && !wanted.has(node.id)) || sc.isLocked(node.id as never)) {
      if (trait.offPage !== undefined) used.push(trait.offPage.ref);
      continue;
    }
    const deps = Array.isArray(node.dependsOn) ? node.dependsOn : [];
    // A connector missing an end is whole: it has no far page to name.
    inputs.push({ id: node.id, fromPage: pageOf(deps[0]) ?? null, toPage: pageOf(deps[1]) ?? null, offPage: trait.offPage, node, trait });
  }
  const tags = indexOffPageTags(sc, nodes);
  const ops = strayTagOps(sc, tags.stray);
  if (inputs.length === 0) return ops;
  let lookNow: OffPageTagLook | null = null;
  const run = { pages: placedPagesOf(sc), look: () => (lookNow ??= look()), tags, claimed: new Set<string>() };
  const splits = offPageSplits({ edges: inputs, used });
  for (const edge of inputs) {
    const split = splits.get(edge.id) ?? null;
    if (!sameSplit(edge.trait.offPage, split)) {
      ops.push(coreOps.setData({ id: edge.id, from: edge.node.data, to: withSplit(edge.node.data, edge.trait, split), label: 'Off-page' }));
    }
    ops.push(...tagOps(sc, edge.node, split, run));
  }
  return ops;
}

/**
 * Split `scene`'s connectors across pages from now on: every live edit
 * splits or joins the connectors whose ends it moved, and those it added or
 * rewrote, and retags every split connector, since a page edit may have
 * renamed or renumbered the page a tag names, all in that edit's own history
 * entry. Each end's page is its page ancestor. On install nothing is
 * recomputed. Returns the remover. A host without React calls this; a
 * component calls `useOffPageMarkers`.
 */
export function installOffPageMarkers<TPose>(
  scene: Scene<unknown, string, TPose>,
  opts: OffPageMarkerOptions = {},
): () => void {
  const sc = scene as unknown as AnyScene;
  return scene.addEditPass((summary) => {
    const ops = offPageOps(scene, reached(sc, summary), opts);
    return ops.length === 0 ? null : ops;
  }, { order: DIAGRAM_PASS_ORDER.offPage });
}
