import { decodeSnapshot } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import type { AnnotationKind } from './types';

const KINDS: Record<AnnotationKind, true> = {
  stroke: true,
  line: true,
  arrow: true,
  rect: true,
  ellipse: true,
  text: true,
  point: true,
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Whether a copied node is a mark: its data names a kind of mark. */
const isMark = (
  item: unknown,
): item is Record<string, unknown> & { data: Record<string, unknown> } =>
  isRecord(item) &&
  isRecord(item.data) &&
  typeof item.data.kind === 'string' &&
  getOwn(KINDS, item.data.kind) === true;

/**
 * The reviver a pane's paste reads copied nodes through: it keeps the marks, each moved onto `target`, and drops
 * anything else, so a shape copied from another canvas never lands in a mark scene, where nothing paints it.
 * A reviver takes over decoding the snapshot, so the kept nodes are decoded here.
 */
export function pastedMarksReviver(target: string): (key: string, value: unknown) => unknown {
  return (key, value) => {
    if (key !== '' || !isRecord(value) || !Array.isArray(value.nodes)) return value;
    const marks = value.nodes.filter(isMark);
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
