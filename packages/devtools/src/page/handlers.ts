/** The answer to each devtools request, for one root. The session owns the override a steering request changes. */
import { DEBUG_FEATURES, type AnyNode, type AnyScene, type DebugFlags } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { setOwn } from '@weasel-js/registry';
import type { DevtoolsRoot } from './root';
import { NO_NODE } from './protocol';
import type {
  DevtoolsNodeDetail, DevtoolsNodeSummary, DevtoolsOverlays, DevtoolsRequest, DevtoolsResult,
  DevtoolsRootState, DevtoolsTraceSlice,
} from './protocol';
import { describeUnknown, serialize } from './serialize';
import { historySlice } from './history';

function requireScene(root: DevtoolsRoot): AnyScene {
  const scene = root.source.scene();
  if (!scene) throw new Error('scene not mounted yet');
  return scene;
}

function summaryOf(scene: AnyScene, node: AnyNode): DevtoolsNodeSummary {
  return {
    id: node.id,
    kind: node.kind,
    layer: node.layer,
    childCount: node.children?.length ?? 0,
    hidden: scene.isHidden(node.id),
    locked: scene.isLocked(node.id),
    pickable: node.pickable !== false,
  };
}

/** A refusal whose reply carries a `code` beside its message. */
export class CodedRefusal extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

function requireNode(scene: AnyScene, id: string): AnyNode {
  const node = scene.get(id as NodeId);
  if (!node) throw new CodedRefusal(NO_NODE, `no node "${id}"`);
  return node;
}

export function childrenOf(root: DevtoolsRoot, nodeId: string | undefined): DevtoolsNodeSummary[] {
  const scene = requireScene(root);
  const ids = nodeId === undefined ? scene.roots : (requireNode(scene, nodeId), scene.childrenOf(nodeId as NodeId));
  return ids.map((id) => summaryOf(scene, requireNode(scene, id)));
}

export function nodeDetail(root: DevtoolsRoot, nodeId: string): DevtoolsNodeDetail {
  const scene = requireScene(root);
  const node = requireNode(scene, nodeId);
  return {
    ...summaryOf(scene, node),
    parent: node.parent ?? null,
    pose: serialize(node.pose),
    data: serialize(node.data),
  };
}

/** The on/off features of a debug config, leaving out its theme and strokes. */
export function overlayFlags(config: DebugFlags | null): DevtoolsOverlays {
  const flags: DevtoolsOverlays = {};
  if (!config) return flags;
  for (const [key, value] of Object.entries(config)) {
    if (typeof value === 'boolean') setOwn(flags, key, value);
  }
  return flags;
}

export function rootState(root: DevtoolsRoot): DevtoolsRootState {
  const { source } = root;
  const probes: DevtoolsRootState['probes'] = {};
  for (const [name, read] of root.probes) {
    try {
      setOwn(probes, name, serialize(read()));
    } catch (err) {
      setOwn(probes, name, `[threw: ${describeUnknown(err)}]`);
    }
  }
  return {
    selection: [...source.selection()],
    view: serialize(source.view()),
    activeTool: source.activeTool(),
    tools: [...source.tools()],
    overlays: overlayFlags(source.overlays()),
    probes,
  };
}

/**
 * Trace records and frame stats are plain data by contract, and nest deeper than a node's data is shown. The views
 * read them as their own types, so nothing in one is cut short.
 */
const RECORD = { depth: 12, items: Infinity, values: Infinity };

export function traceSlice(root: DevtoolsRoot, cursor: number, coordCursor: number | undefined): DevtoolsTraceSlice {
  const { trace, coords } = root.source;
  const slice = trace.since(cursor);
  const out: DevtoolsTraceSlice = {
    entries: slice.entries.map((e) => serialize(e, RECORD)),
    cursor: slice.cursor,
    live: serialize(trace.live(), RECORD),
  };
  if (coordCursor !== undefined) {
    const c = coords.since(coordCursor);
    out.coords = { entries: c.entries.map((e) => serialize(e, RECORD)), cursor: c.cursor };
  }
  return out;
}

/** Answer `req` about `root`. `steer` lays a change over the panel's override. Throws on a bad request. */
export function answer(
  root: DevtoolsRoot,
  req: DevtoolsRequest,
  steer: (change: { overlays?: DevtoolsOverlays; highlight?: readonly string[] }) => void,
): DevtoolsResult {
  switch (req.type) {
    case 'get-children': return childrenOf(root, req.nodeId);
    case 'get-node': return nodeDetail(root, req.nodeId);
    case 'get-state': return rootState(root);
    case 'get-trace': return traceSlice(root, req.cursor, req.coordCursor);
    case 'get-frame': return serialize(root.source.frame(), RECORD);
    case 'get-registry':
      if (!root.source.registry) throw new Error('this root serves no registry');
      return root.source.registry();
    case 'get-history': return historySlice(root, req.cursor, req.historyEntries);
    case 'select':
      root.source.select(req.ids);
      return null;
    case 'set-tool':
      if (req.toolId !== null && !root.source.tools().includes(req.toolId)) throw new Error(`no tool "${req.toolId}"`);
      root.source.setTool(req.toolId);
      return null;
    case 'highlight':
      steer({ highlight: [...req.ids] });
      return null;
    case 'set-overlays': {
      const stray = Object.keys(req.overlays).find((k) => !(DEBUG_FEATURES as readonly string[]).includes(k));
      if (stray !== undefined) throw new Error(`not a debug feature: "${stray}"`);
      steer({ overlays: req.overlays });
      return null;
    }
  }
}
