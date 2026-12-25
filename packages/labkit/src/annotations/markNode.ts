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

/**
 * Whether a node is a mark: on the `marks` layer, its data naming the target it marks and a kind of mark. Every mark
 * carries all three, from the store and the insert factory alike; a kind alone is a name another app's nodes use too.
 */
export function isMarkNode(
  node: unknown,
): node is {
  layer: 'marks';
  data: Record<string, unknown> & { kind: AnnotationKind; target: string };
} {
  return (
    isRecord(node) &&
    node.layer === 'marks' &&
    isRecord(node.data) &&
    typeof node.data.target === 'string' &&
    typeof node.data.kind === 'string' &&
    getOwn(KINDS, node.data.kind) === true
  );
}
