/**
 * What Knead works on: the paths and text it may push, by one rule
 * for both — what is selected, or with nothing selected, everything
 * neither locked nor hidden.
 */
import type { ActionDeps } from '@weasel-js/routing';
import { type NodeId, type PathNode, pathNodesOf, type AnyScene } from '@weasel-js/core';
import { leavesOf, scenePathNodes } from '../shared/scenePaths';

/** The paths a stroke pushes and the text it may convert to push. */
export interface KneadTargets {
  paths: PathNode[];
  /** Text node ids; empty in a host that publishes no `createOutlinesAdapter`. */
  texts: NodeId[];
}

function shown(scene: AnyScene | undefined, id: string): boolean {
  return !scene?.isLocked?.(id as NodeId) && !scene?.isHidden?.(id as NodeId);
}

/**
 * The selected paths and text, a selected group standing for its leaves; or,
 * with nothing selected, every path and text node that is neither locked nor
 * hidden. A selection holding neither constrains the stroke to nothing.
 */
export function kneadTargets(deps: ActionDeps | undefined): KneadTargets {
  const scene = deps?.scene as AnyScene | undefined;
  const isText = (id: string) => deps?.createOutlinesAdapter?.getOutline(id as NodeId) !== undefined;
  const operands = deps?.operands?.get() ?? [];
  if (operands.length > 0) {
    const selected = scene ? leavesOf(scene, operands) : [];
    return { paths: scene ? pathNodesOf(scene, selected) : [], texts: selected.filter(isText) };
  }
  const all = scene?.renderOrderNodes?.() ?? [];
  return {
    paths: scenePathNodes(deps),
    texts: all.filter((n) => n.kind === 'mark' && shown(scene, n.id) && isText(n.id)).map((n) => n.id as NodeId),
  };
}
