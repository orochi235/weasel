import { describe, it, expect } from 'vitest';
import { boundsOfPath, pathFromD, type Path } from '@weasel-js/geom';
import type { Paint } from '@weasel-js/paint';
import type { PathPaint } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { applyBooleanOp, type BooleansAdapter } from './booleans';
import { rootsTreeForTests as rootsTree } from '@weasel-js/core/test-seams';

const RED: Paint = { color: '#f00' };
const BLUE: Paint = { color: '#00f' };
const rect = (x: number, y: number, width: number, height: number): Path => ({ kind: 'rect', x, y, width, height });

interface Source { id: string; path: Path; paint?: PathPaint }

/** Sources back to front. Records each result's source, paint, and bounds as `x..right`. */
function harness(sources: Source[]) {
  const made: { source: string; paint: PathPaint | undefined; span: string }[] = [];
  const by = new Map(sources.map((s, i) => [s.id, { ...s, z: i }]));
  const adapter: BooleansAdapter = {
    ...rootsTree(),
    getSelection: () => sources.map((s) => s.id as NodeId),
    getWorldPath: (id) => by.get(id)?.path,
    getPaint: (id) => by.get(id)?.paint,
    compareZ: (a, b) => by.get(a)!.z - by.get(b)!.z,
    createPathNode: (path, _op, sourceId, paint) => {
      const b = boundsOfPath(path);
      made.push({ source: sourceId, paint, span: `${b.x}..${b.x + b.width}` });
      return { id: `r${made.length}` };
    },
    applyOps: () => {},
  };
  return { adapter, made };
}

describe('applyBooleanOp: trim and merge', () => {
  it('trim: each source keeps the part of it left showing', () => {
    const h = harness([
      { id: 'a', path: rect(0, 0, 10, 10), paint: { fill: { paint: RED } } },
      { id: 'b', path: rect(5, 0, 10, 10), paint: { fill: { paint: RED } } },
    ]);
    expect(applyBooleanOp(h.adapter, 'trim').kind).toBe('applied');
    expect(h.made.map((m) => [m.source, m.span])).toEqual([['a', '0..5'], ['b', '5..15']]);
  });

  it('merge: unites the sources that wear one fill, and trims the rest', () => {
    // One fill, written with its fields in another order and its color spelled another way.
    const h = harness([
      { id: 'a', path: rect(0, 0, 10, 10), paint: { fill: { paint: { color: '#f00', opacity: 0.8 } } } },
      { id: 'b', path: rect(20, 0, 10, 10), paint: { fill: { paint: BLUE } } },
      { id: 'c', path: rect(5, 0, 10, 10), paint: { fill: { paint: { opacity: 0.8, color: '#ff0000' } } } },
    ]);
    expect(applyBooleanOp(h.adapter, 'merge').kind).toBe('applied');
    expect(h.made.map((m) => [m.source, m.span])).toEqual([['b', '20..30'], ['c', '0..15']]);
  });

  it('merge: keeps bounds-relative fills on separate boxes', () => {
    const paint: Paint = {
      kind: 'linear-gradient', units: 'bounds', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }],
    };
    const h = harness([
      { id: 'a', path: rect(0, 0, 10, 10), paint: { fill: { paint } } },
      { id: 'b', path: rect(20, 0, 10, 10), paint: { fill: { paint } } },
    ]);
    expect(applyBooleanOp(h.adapter, 'merge').kind).toBe('applied');
    expect(h.made.map((piece) => piece.span)).toEqual(['0..10', '20..30']);
  });

  it('merge: compares the strokes a resulting contour will wear', () => {
    for (const [color, expected] of [['#0000ff', 1], ['red', 2]] as const) {
      const h = harness([
        { id: 'a', path: rect(0, 0, 10, 10), paint: { fill: { paint: RED }, stroke: { paint: BLUE, width: 2 } } },
        { id: 'b', path: rect(20, 0, 10, 10), paint: { fill: { paint: RED }, stroke: { width: 2, paint: { color } } } },
      ]);
      expect(applyBooleanOp(h.adapter, 'merge').kind).toBe('applied');
      expect(h.made).toHaveLength(expected);
    }
  });

  it('trim: leaves the bounds gradient at its original placement', () => {
    const paint: Paint = {
      kind: 'linear-gradient', units: 'bounds', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }],
    };
    const h = harness([
      { id: 'a', path: rect(0, 0, 100, 10), paint: { fill: { paint } } },
      { id: 'b', path: rect(50, 0, 50, 10) },
    ]);
    expect(applyBooleanOp(h.adapter, 'trim').kind).toBe('applied');
    expect(h.made[0]?.span).toBe('0..50');
    expect(h.made[0]?.paint?.fill?.paint).toMatchObject({ units: 'bounds', to: { x: 2, y: 0 } });
  });

  it('trim: keeps the paints of the visible outline parts', () => {
    const first = rect(0, 0, 10, 10), second = rect(20, 0, 10, 10);
    const h = harness([
      { id: 'text', path: rect(0, 0, 30, 10) },
      { id: 'mask', path: rect(25, 0, 10, 10) },
    ]);
    const world = h.adapter.getWorldPath;
    h.adapter.getWorldPath = (id) => id === 'text' ? undefined : world(id);
    h.adapter.getOutline = (id) => id === 'text' ? {
      stroked: false,
      path: () => pathFromD('M0 0H10V10H0Z M20 0H30V10H20Z'),
      parts: () => [{ path: first, fill: { paint: RED } }, { path: second, fill: { paint: BLUE } }],
      load: async () => {},
    } : undefined;
    expect(applyBooleanOp(h.adapter, 'trim').kind).toBe('applied');
    expect(h.made.slice(0, 2).map(({ span, paint }) => [span, paint?.fill?.paint])).toEqual([
      ['0..10', RED], ['20..25', BLUE],
    ]);
  });

  it('crop: keeps the separate paint on a counted marker head', () => {
    const h = harness([
      { id: 'line', path: pathFromD('M0 0 L40 0'), paint: { fill: null, stroke: {
        paint: BLUE, width: 2, markerEnd: { key: 'triangle', size: 4, drawing: { d: 'M0 0 L-2 -1 L-2 1 Z', fill: RED } },
      } } },
      { id: 'mask', path: rect(-10, -10, 60, 20), paint: { fill: { paint: BLUE } } },
    ]);
    expect(applyBooleanOp(h.adapter, 'crop', { strokes: 'unfilled' }).kind).toBe('applied');
    expect(h.made.map(({ paint }) => paint?.fill?.paint)).toEqual([BLUE, RED]);
  });

  it('reports when the adapter refuses the batch', () => {
    const h = harness([
      { id: 'a', path: rect(0, 0, 10, 10) },
      { id: 'b', path: rect(5, 0, 10, 10) },
    ]);
    h.adapter.applyOps = () => false;
    expect(applyBooleanOp(h.adapter, 'union')).toEqual({ kind: 'noop', reason: 'refused' });
  });

  it('merge: an adapter that reports no paint gets a trim', () => {
    const h = harness([
      { id: 'a', path: rect(0, 0, 10, 10) },
      { id: 'b', path: rect(5, 0, 10, 10) },
    ]);
    applyBooleanOp(h.adapter, 'merge');
    expect(h.made.map((m) => m.span)).toEqual(['0..5', '5..15']);
  });

  it('merge: a stroke counted into two lines unites them by the stroke\'s paint', () => {
    const stroke = { paint: RED, width: 10 };
    const h = harness([
      { id: 'h', path: pathFromD('M0 50 L100 50'), paint: { fill: null, stroke } },
      { id: 'v', path: pathFromD('M50 0 L50 100'), paint: { fill: null, stroke } },
    ]);
    applyBooleanOp(h.adapter, 'merge', { strokes: 'unfilled' });
    expect(h.made.map((m) => [m.source, m.paint])).toEqual([['v', { fill: { paint: RED } }]]);
  });
});
