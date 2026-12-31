import { decodeSnapshot } from '@weasel-js/core';
import { isMarkNode } from './markNode';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * The reviver a pane's paste reads copied nodes through: it keeps the marks, each moved onto `target`, and drops
 * anything else, so a shape copied from another canvas never lands in a mark scene, where nothing paints it.
 * A reviver takes over decoding the snapshot, so the kept nodes are decoded here.
 */
export function pastedMarksReviver(target: string): (key: string, value: unknown) => unknown {
  return (key, value) => {
    if (key !== '' || !isRecord(value) || !Array.isArray(value.nodes)) return value;
    const marks = value.nodes.filter(
      (n): n is Record<string, unknown> & { data: Record<string, unknown> } => isMarkNode(n),
    );
    const kept = new Set(marks.map((m) => m.id));
    const nodes = marks.map((m) => ({
      ...m,
      layer: 'marks',
      parent: kept.has(m.parent) ? m.parent : null,
      data: { ...m.data, target },
    }));
    return { ...value, nodes: decodeSnapshot(nodes) };
  };
}
