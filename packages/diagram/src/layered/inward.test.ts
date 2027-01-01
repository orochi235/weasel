import { describe, expect, it } from 'vitest';
import type { GraphNode } from '../graph';
import { axesFor } from '../layout';
import { turnOutward } from './inward';
import { PLACEHOLDER } from './types';

const node = (id: string, x: number, width: number, cluster?: string): GraphNode => ({ id, bounds: { x, y: 0, width, height: 30 }, pinned: false, ...(cluster !== undefined ? { cluster } : {}) });

describe('turnOutward', () => {
  const k = node('k', 0, 80, 'K');
  const u = node('u', 0, 80);
  const hop = node(`${PLACEHOLDER}e:1`, 120, 10);
  const turn = (minWidth?: number) =>
    turnOutward({
      graph: { clusters: [{ id: 'K', members: ['k'], inset: { top: 12, right: 12, bottom: 12, left: 12 }, ...(minWidth !== undefined ? { minWidth } : {}) }] },
      rows: [[k], [u, hop]],
      crossAt: new Map([[k.id, 0], [u.id, 0], [hop.id, 120]]),
      axes: axesFor('down'),
      pinned: new Set(),
      hops: [],
    });

  it('turns a node past placeholders reaching beyond every cluster box', () => {
    expect(turn()?.[1]!.map((n) => n.id)).toEqual([hop.id, 'u']);
  });

  it('leaves placeholders inside the box a cluster’s minWidth widens', () => {
    // K's box is 300 wide, centered on k: -110 to 190.
    expect(turn(300)).toBeUndefined();
  });
});

it('keeps the rank order when a wide label extends past the drawing but its wire stays inside', () => {
  const body = node('body', 0, 200);
  const neighbor = node('neighbor', 0, 80);
  const label = node(`${PLACEHOLDER}e:1`, 170, 110);
  expect(turnOutward({
    graph: {},
    rows: [[body], [neighbor, label]],
    crossAt: new Map([[body.id, 0], [neighbor.id, 0], [label.id, 170]]),
    axes: axesFor('down'),
    pinned: new Set(),
    hops: [],
    wires: new Map([[label.id, 10]]),
  })).toBeUndefined();
});

it('keeps a wire inside a cluster box extended by an internal label', () => {
  const body = node('body', 0, 80, 'C');
  const label = node(`${PLACEHOLDER}internal:1`, 0, 240, 'C');
  const neighbor = node('neighbor', 0, 80);
  const wire = node(`${PLACEHOLDER}outside:2`, 200, 10);
  expect(turnOutward({
    graph: { clusters: [{ id: 'C', members: ['body'], inset: { top: 12, right: 12, bottom: 12, left: 12 } }] },
    rows: [[body], [label], [neighbor, wire]],
    crossAt: new Map([[body.id, 0], [label.id, 0], [neighbor.id, 0], [wire.id, 200]]),
    axes: axesFor('down'),
    pinned: new Set(),
    hops: [],
    labelSpans: new Map([[label.id, [50, 230]]]),
  })).toBeUndefined();
});
