/** The core's built-in outlines answer what the painters do, for every built-in kind: one copy of the geometry. */
import { describe, expect, it } from 'vitest';
import { findShapeSilhouette } from 'canvas/shapeTrait/NodeShape';
import { asNodeId, type Node } from '../types';
import { builtInOutline } from './builtInOutlines';

const rect = (x: number, y: number, width: number, height: number, rotation?: number) =>
  ({ x, y, width, height, ...(rotation === undefined ? {} : { rotation }) });

const CASES: [string, Partial<Node<unknown, string, unknown>>][] = [
  ['rect shape', { pose: rect(0, 0, 40, 20), data: { shape: 'rect' } }],
  ['ellipse', { pose: rect(5, 5, 40, 20, 0.3), data: { shape: 'ellipse' } }],
  ['polygon', { pose: rect(0, 0, -40, 30), data: { shape: 'polygon', sides: 5 } }],
  ['star', { pose: rect(10, 0, 40, 40), data: { shape: 'star', points: 6 } }],
  ['data path', { pose: rect(0, 0, 80, 40, 1), data: { path: { kind: 'rect', x: 0, y: 0, width: 4, height: 2 } } }],
  ['image', { pose: rect(0, 0, -30, 30), data: { image: { src: 'x.png' } } }],
  ['path pose', { pose: { kind: 'rect', x: 1, y: 2, width: 3, height: 4 }, data: {} }],
  ['rect fallback', { pose: rect(0, 0, 10, -10, 0.5), data: {} }],
  ['group with a path', { kind: 'group', pose: rect(0, 0, 10, 10), data: { path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } } }],
  ['plain group', { kind: 'group', pose: rect(0, 0, 10, 10), data: {} }],
];

describe('builtInOutline', () => {
  it.each(CASES)('matches the painter-backed silhouette for a %s', (_name, fields) => {
    const node = { id: asNodeId('n'), kind: 'mark', layer: 'main', ...fields } as Node<unknown, string, unknown>;
    expect(builtInOutline(node, node.pose, null)).toEqual(findShapeSilhouette(node, node.pose));
  });

  it('matches it for a derived node handed its derived path', () => {
    const derivedPath = { kind: 'rect' as const, x: 0, y: 0, width: 7, height: 7 };
    const node = {
      id: asNodeId('d'), kind: 'mark', layer: 'main', pose: rect(0, 0, 0, 0), data: {},
      dependsOn: [asNodeId('a')], derivePath: 'k',
    } as unknown as Node<unknown, string, unknown>;
    expect(builtInOutline(node, node.pose, derivedPath)).toEqual(findShapeSilhouette(node, node.pose, { derivedPath }));
  });
});
