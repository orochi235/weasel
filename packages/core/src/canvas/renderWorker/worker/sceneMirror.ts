/**
 * The worker's half of the scene copy: a real `Scene`, brought to each delta the page sends,
 * so the worker walks and paints it exactly as the page would.
 */
import { definesFrame } from '../../../core/scene/posing/effectivePose';
import { loadScene } from '../../../core/scene/scene';
import { reconcileSpecs } from '../../../core/scene/hierarchy/reconcileSpecs';
import { serializeNode, specsFromSerialized } from '../../../core/scene/saving/serialization';
import { createNodeFnFields } from '../../../core/scene/nodeFields/nodeFnFields';
import { adoptScenePickIds } from '../../pixelReads/scenePickIds';
import type { AddNodeSpec, NodeId, SerializedLayer, SerializedScene } from '../../../core/scene/types';
import type { ProposedNode } from '@weasel-js/routing';
import type { SceneDelta, WireNode, WireOverride, WireProposed, WireScroll } from '../wire/protocol';
import type { AnyScene } from 'core/scene/anyScene';

type AnySpec = AddNodeSpec<unknown, string, unknown>;

/** What a worker's scene is built with beyond its saved form: the registry its node
 *  functions resolve against, and how poses compose. Match the page's scene. */
export type SceneMirrorOptions = NonNullable<Parameters<typeof loadScene<unknown, string, unknown>>[1]>;

export interface SceneMirror {
  /** The copy, or `null` before the first reset. */
  readonly scene: AnyScene | null;
  apply(delta: SceneDelta): void;
  /** Replace the page’s overrides and proposals. */
  setOverrides(entries: readonly WireOverride[], proposed?: readonly WireProposed[]): void;
  setScroll(entries: readonly WireScroll[]): void;
}

export function createSceneMirror(options: SceneMirrorOptions = {}): SceneMirror {
  let scene: AnyScene | null = null;
  let layers: readonly SerializedLayer<string>[] = [];
  let nodes = new Map<string, WireNode>();
  let order: string[] = [];
  let specs = new Map<string, AnySpec>();
  let specList: AnySpec[] = [];
  const pageEntries = new Map<NodeId, Parameters<AnyScene['overrides']['set']>[1]>();
  const seen = new Set<NodeId>();
  let pageProposals: ReturnType<AnyScene['overrides']['hold']> | undefined;

  const specsOf = (wire: readonly WireNode[], quiet = false): AnySpec[] =>
    specsFromSerialized({ version: 3, systemLayers: layers, nodes: wire }, scene!.registry, quiet ? { ...options, onSkip: undefined } : options);

  // How a later reset reads a save, as the first load did; `loadState` reads under the scene's own composition.
  const reading = { classifyV1: options.classifyV1, unknownKeys: options.unknownKeys, onSkip: options.onSkip };

  const reset = (json: SerializedScene<unknown, string, unknown>): void => {
    if (scene) scene.loadState(json, reading);
    else scene = loadScene(json, options);
    // After the load, so a reset that throws leaves the bookkeeping matching the scene it kept.
    layers = json.systemLayers;
    nodes = new Map(json.nodes.map((n) => [n.id, n]));
    order = json.nodes.map((n) => n.id);
    // The load just reported each key it skipped.
    specList = specsOf(json.nodes, true);
    specs = new Map(specList.map((s) => [s.id!, s]));
  };

  return {
    get scene() { return scene; },
    apply(delta) {
      if (delta.reset) reset(delta.reset);
      if (delta.pickIds) adoptScenePickIds(scene!, delta.pickIds);
      if (delta.reset) return;
      if (!scene) throw new Error('weasel render worker: a scene delta arrived before the scene');
      for (const id of delta.removed ?? []) {
        nodes.delete(id);
        specs.delete(id);
      }
      const changed = delta.nodes ?? [];
      if (changed.length > 0) {
        const fresh = specsOf(changed);
        changed.forEach((n, i) => {
          nodes.set(n.id, n);
          specs.set(n.id, fresh[i]!);
        });
      }
      if (delta.order) order = delta.order;
      else if (delta.removed) order = order.filter((id) => nodes.has(id));
      const prev = specList;
      specList = order.map((id) => specs.get(id)!);
      reconcileSpecs(scene, prev, specList);
    },
    setScroll(entries) {
      if (!scene) return;
      scene.scroll.clearAll();
      for (const { id, ...offset } of entries) {
        const node = scene.get(id as NodeId);
        if (node === undefined || definesFrame(node)) scene.scroll.set(id as NodeId, offset);
      }
    },
    setOverrides(entries, proposed = []) {
      if (!scene) return;
      const { overrides } = scene;
      if (entries.length === 0 && pageEntries.size === 0 && proposed.length === 0 && !pageProposals) return;
      seen.clear();
      for (const e of entries) {
        const id = e.id as NodeId;
        if (!scene.get(id)) continue;
        seen.add(id);
        let entry = pageEntries.get(id);
        if (!entry) {
          entry = {};
          pageEntries.set(id, entry);
        }
        const shown = e.data;
        entry.pose = e.pose;
        entry.alpha = e.alpha;
        entry.hidden = e.hidden;
        entry.path = e.path as typeof entry.path;
        entry.data = e.shows ? () => shown : undefined;
        if (!overrides.has(id, entry)) overrides.set(id, entry);
      }
      for (const [id, entry] of pageEntries) {
        if (seen.has(id)) continue;
        overrides.clear(id, entry);
        pageEntries.delete(id);
      }
      if (proposed.length > 0) {
        const nodes = specsOf(proposed).map((spec, i) => ({ ...spec, index: proposed[i]!.index }));
        (pageProposals ??= overrides.hold()).show([], nodes as ProposedNode[]);
      } else {
        pageProposals?.drop();
        pageProposals = undefined;
        overrides.commit();
      }
    },
  };
}

/** The scroll offsets a scene shows now, in the form they cross in. */
export function wireScroll(scene: AnyScene): WireScroll[] {
  const out: WireScroll[] = [];
  for (const id of scene.scroll.ids()) {
    const offset = scene.scroll.get(id);
    if (offset) out.push({ id, ...offset });
  }
  return out;
}

/** The nodes a scene's overrides propose now, in the form they cross in. */
export function wireProposed(scene: AnyScene): WireProposed[] {
  const proposed = scene.overrides.proposed();
  if (proposed.length === 0) return [];
  const fields = createNodeFnFields(scene.registry);
  return proposed.map(({ index, ...node }) => ({
    ...serializeNode(node as Parameters<typeof serializeNode<unknown, string, unknown>>[0], fields),
    ...(index !== undefined ? { index } : {}),
  }));
}

/** The pose overrides a scene shows now, in the form they cross in. */
export function wireOverrides(scene: AnyScene): WireOverride[] {
  const out: WireOverride[] = [];
  for (const id of scene.overrides.ids()) {
    const e = scene.overrides.read(id);
    const node = scene.get(id);
    if (!e || !node) continue;
    out.push({
      id,
      ...(e.pose !== undefined ? { pose: e.pose } : {}),
      ...(e.alpha !== undefined ? { alpha: e.alpha } : {}),
      ...(e.hidden !== undefined ? { hidden: e.hidden } : {}),
      ...(e.path !== undefined ? { path: e.path } : {}),
      ...(e.data ? { shows: true, data: e.data(node.data) } : {}),
    });
  }
  return out;
}
