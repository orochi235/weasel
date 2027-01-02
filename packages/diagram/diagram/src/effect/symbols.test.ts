import { describe, expect, it } from 'vitest';
import { polygonFromPoints } from '@weasel-js/core/math';
import { boxForContent, contentBox, outlinePath, registerOutline } from '../outline';
import { outlinePolyline, portsOnOutline } from '../onOutline';
import { estimatedLineHeight, estimatedWidth } from '../rowMeasure';
import { turnedOutline } from '../outlines/table';
import { BRANCH_SYMBOLS, branchNode, symbolNameFor, thrownToSecond } from './symbols';
import type { EffectPipeline, EffectStage } from './types';

const P: EffectPipeline = { stages: [], wires: [], types: { bool: { control: true } } };
const yesNo: EffectStage = {
  id: 'q', title: 'high?', kind: 'decision',
  inputs: [{ id: 'in', type: 'image' }, { id: 'when', type: 'bool' }],
  outputs: [{ id: 'yes', type: 'image' }, { id: 'no', type: 'image' }],
};
const bands: EffectStage = {
  id: 'b', title: 'Band', kind: 'decision',
  inputs: [{ id: 'x', type: 'number' }],
  outputs: [{ id: 'low', type: 'number' }, { id: 'mid', type: 'number' }, { id: 'high', type: 'number' }],
  split: { input: 'x', at: [0.2, 0.8] },
};
const ids = (stage: EffectStage, choice?: Parameters<typeof branchNode>[2]) =>
  (branchNode(stage, P, choice).ports ?? []).map((p) => p.id).sort();
const port = (stage: EffectStage, id: string, choice?: Parameters<typeof branchNode>[2]) =>
  branchNode(stage, P, choice).ports!.find((p) => p.id === id)!;

describe('branch symbols', () => {
  it('gives every symbol a port for each of the stage\'s ports, carrying its type', () => {
    for (const choice of ['diamond', 'demux', 'switch'] as const) {
      expect(ids(yesNo, choice)).toEqual(['in', 'no', 'when', 'yes']);
      expect(port(yesNo, 'when', choice).type).toBe('bool');
    }
    expect(ids(bands, 'bar')).toEqual(['high', 'low', 'mid', 'x']);
  });

  it('picks the bar for a split and the diamond otherwise', () => {
    expect(symbolNameFor(bands)).toBe('bar');
    expect(symbolNameFor(yesNo)).toBe('diamond');
  });

  it('falls back to the diamond where a symbol cannot draw the stage', () => {
    expect(symbolNameFor(yesNo, 'bar')).toBe('diamond');
    expect(symbolNameFor(bands, 'switch')).toBe('diamond');
    expect(symbolNameFor({ ...bands, split: { input: 'x', at: [0.8, 0.2] } }, 'bar')).toBe('diamond');
    expect(symbolNameFor({ ...bands, split: { input: 'x', at: [0.5] } })).toBe('diamond');
  });

  it('draws a diamond when a symbol is called on a stage it cannot draw', () => {
    expect(BRANCH_SYMBOLS.bar(yesNo, P).outline).toBe('diamond');
    expect(BRANCH_SYMBOLS.bar({ ...bands, split: { input: 'x', at: [0.8, 0.2] } }, P).outline).toBe('diamond');
    expect(BRANCH_SYMBOLS.switch(bands, P)).toEqual(BRANCH_SYMBOLS.diamond(bands, P));
    expect(BRANCH_SYMBOLS.switch(yesNo, P).outline).toBe('rect');
  });

  it('puts a diamond\'s control input on top and its two exits right and bottom', () => {
    expect(port(yesNo, 'in', 'diamond').at).toEqual({ u: 0, v: 0.5 });
    expect(port(yesNo, 'when', 'diamond').at).toEqual({ u: 0.5, v: 0 });
    expect(port(yesNo, 'yes', 'diamond').at).toEqual({ u: 1, v: 0.5 });
    expect(port(yesNo, 'no', 'diamond').at).toEqual({ u: 0.5, v: 1 });
  });

  it('puts control inputs on the bottom when told to', () => {
    const bottom = (stage: EffectStage, id: string, choice: Parameters<typeof branchNode>[2]) =>
      branchNode(stage, P, choice, { controlSide: 'bottom' }).ports!.find((p) => p.id === id)!.at;
    for (const choice of ['demux', 'switch'] as const) expect(bottom(yesNo, 'when', choice).v).toBe(1);
    const steered = { ...bands, inputs: [{ id: 'x', type: 'number' }, { id: 'sig', type: 'number' }] };
    expect(bottom(steered, 'x', 'bar').v).toBe(1);
  });

  it('runs down a column under direction: down, its control input on the side it is told', () => {
    const down = (side: 'left' | 'right') => branchNode(yesNo, P, 'diamond', { direction: 'down', controlSide: side });
    const at = (side: 'left' | 'right', id: string) => down(side).ports!.find((p) => p.id === id)!;
    expect(at('left', 'in').at).toEqual({ u: 0.5, v: 0 });
    expect(at('left', 'when').at).toEqual({ u: 0, v: 0.5 });
    expect(at('left', 'yes').at).toEqual({ u: 0.5, v: 1 });
    expect(at('left', 'no').at).toEqual({ u: 1, v: 0.5 });
    expect(at('right', 'when').at).toEqual({ u: 0.75, v: 0.25 });
    expect(at('right', 'no').sites).toEqual([{ u: 0, v: 0.5 }]);
    const sw = branchNode(yesNo, P, 'switch', { direction: 'down', controlSide: 'right' });
    expect(sw.ports!.find((p) => p.id === 'when')!.at).toEqual({ u: 1, v: 0.5 });
    expect(sw.marks!.find((m) => 'text' in m)).toMatchObject({ at: { u: 0, v: 0.5 }, self: { u: 1, v: 0.5 } });
  });

  it('turns a symbol\'s box and outline with it, a diamond painting the same path', () => {
    const bar = branchNode(bands, P, 'bar', { direction: 'down' });
    const along = branchNode(bands, P, 'bar');
    expect([bar.width, bar.height]).toEqual([along.height, along.width]);
    const bounds = { x: 10, y: 20, width: 40, height: 100 };
    const diamond = branchNode(yesNo, P, 'diamond', { direction: 'down' }).outline!;
    expect(outlinePath(diamond, bounds)).toEqual(outlinePath('diamond', bounds));
    expect(outlinePath(branchNode(yesNo, P, 'switch', { direction: 'down' }).outline!, bounds)).toEqual(outlinePath('rect', bounds));
    expect(branchNode(yesNo, P, 'demux', { direction: 'down' }).outline).toBe(turnedOutline('trapezoid'));
  });

  it('turns an override of a built-in\'s name with the symbol, registered before or after the node is built', () => {
    // A wedge: full height at the left, a point at the right, with its content in the left half.
    const wedge = {
      path: ({ x, y, width: w, height: h }: { x: number; y: number; width: number; height: number }) =>
        polygonFromPoints([{ x, y }, { x: x + w, y: y + h / 2 }, { x, y: y + h }]),
      content: ({ x, y, width: w, height: h }: { x: number; y: number; width: number; height: number }) =>
        ({ x, y, width: w / 2, height: h }),
    };
    const bounds = { x: 0, y: 0, width: 40, height: 100 };
    const before = registerOutline('rect', wedge);
    let node: ReturnType<typeof branchNode>;
    try {
      node = branchNode(yesNo, P, 'switch', { direction: 'down' });
      // Turned: the point now sits at the bottom, and the content box is the top half.
      expect(contentBox(node.outline!, bounds)).toEqual({ x: 0, y: 0, width: 40, height: 50 });
      const flat = outlinePolyline(node.outline!, bounds);
      expect(flat.slice(0, 6)).toEqual([0, 0, 20, 100, 40, 0]);
    } finally {
      before();
    }
    node = branchNode(yesNo, P, 'switch', { direction: 'down' });
    const after = registerOutline('rect', wedge);
    try {
      expect(contentBox(node.outline!, bounds)).toEqual({ x: 0, y: 0, width: 40, height: 50 });
    } finally {
      after();
    }
    expect(contentBox(node.outline!, bounds)).toEqual(bounds);
  });

  it('turns a hexagon\'s content box and its sizing for content with its silhouette', () => {
    const turned = branchNode(yesNo, P, 'hexagon', { direction: 'down' }).outline!;
    const bounds = { x: 10, y: 20, width: 40, height: 100 };
    expect(contentBox(turned, bounds)).toEqual({ x: 10, y: expect.closeTo(40), width: 40, height: expect.closeTo(60) });
    expect(boxForContent(turned, { width: 40, height: 60 })).toEqual({ width: 40, height: expect.closeTo(100) });
    const flat = outlinePolyline(turned, bounds);
    const points = flat.flatMap((x, i) => (i % 2 === 0 ? [`${x},${flat[i + 1]}`] : []));
    expect(points).toEqual(expect.arrayContaining(['30,20', '30,120', '10,40', '50,100']));
  });

  it('sets a turned step\'s title out past its cut labels, which share its side, and leaves the row form alone', () => {
    const fine = { ...bands, split: { input: 'x', at: [0.125, 0.875] } };
    const texts = (node: ReturnType<typeof branchNode>) => node.marks!.flatMap((m) => ('text' in m ? [m] : []));
    const turned = texts(branchNode(fine, P, 'step', { direction: 'down' }));
    const name = turned.find((m) => m.text === 'Band')!;
    expect(name.self).toEqual({ u: 0, v: 0.5 });
    for (const cut of turned.filter((m) => m !== name)) {
      expect(cut.self).toEqual({ u: 0, v: 0.5 });
      // Six pixels a character at the labels' 10px size: wider than a digit in any UI face.
      expect(cut.offset!.x + 6 * cut.text.length).toBeLessThan(name.offset!.x);
    }
    expect(texts(branchNode(fine, P, 'step')).find((m) => m.text === 'Band')!.offset).toEqual({ x: 0, y: 18 });
  });

  it('throws a switch turned down a column to its second exit, as it does along a row', () => {
    const marks = branchNode(yesNo, P, 'switch', { direction: 'down' }).marks!.flatMap((m) => ('d' in m ? [m.d] : []));
    expect(marks.filter((d) => thrownToSecond(d) !== undefined)).toHaveLength(3);
  });

  it('leads every signal inlet of a switch to its lever, wherever the inlets land', () => {
    const wetDry: EffectStage = { ...yesNo, inputs: [{ id: 'wet', type: 'image' }, { id: 'dry', type: 'image' }, { id: 'when', type: 'bool' }] };
    const node = branchNode(wetDry, P, 'switch');
    const lines = node.marks!.flatMap((m) => ('d' in m && m.fill === undefined && m.strokeWidth === undefined ? [m.d] : []));
    for (const id of ['wet', 'dry']) {
      const { v } = node.ports!.find((p) => p.id === id)!.at;
      expect(lines.join(' ')).toContain(`M0 ${v} L0.2 0.5`);
    }
  });

  it('keeps a diamond\'s second exit on the bottom vertex when control comes from below', () => {
    // On the vertex, the exit would have to leave by the top, and its wire to a stage below
    // would cross the diamond.
    const node = branchNode(yesNo, P, 'diamond', { controlSide: 'bottom' });
    const at = (id: string) => node.ports!.find((p) => p.id === id)!;
    expect(at('when').at).toEqual({ u: 0.25, v: 0.75 });
    expect(at('no').at).toEqual({ u: 0.5, v: 1 });
    expect(at('no').sites).toEqual([{ u: 0.5, v: 0 }]);
  });

  it('gives every input of a diamond with control from below its own point on the outline, signals above controls', () => {
    const bounds = { x: 0, y: 0, width: 80, height: 80 };
    for (const direction of ['right', 'down'] as const) {
      for (let signals = 0; signals <= 4; signals++) {
        for (let controls = 1; controls <= 5; controls++) {
          const stage: EffectStage = {
            id: 'd', title: 'd', kind: 'decision',
            inputs: [
              ...Array.from({ length: signals }, (_, i) => ({ id: `s${i}`, type: 'image' })),
              ...Array.from({ length: controls }, (_, i) => ({ id: `c${i}`, type: 'bool' })),
            ],
            outputs: [{ id: 'yes', type: 'image' }, { id: 'no', type: 'image' }],
          };
          const node = branchNode(stage, P, 'diamond', { direction, controlSide: direction === 'down' ? 'right' : 'bottom' });
          for (const input of stage.inputs!) {
            const at = node.ports!.find((p) => p.id === input.id)!.at;
            expect(Math.abs(at.u - 0.5) + Math.abs(at.v - 0.5), `${input.id} on the drawn diamond`).toBeCloseTo(0.5, 9);
          }
          const placed = portsOnOutline(node.ports!.map((p) => ({
            id: p.id, nodeId: 'd', normal: null, point: { x: p.at.u * bounds.width, y: p.at.v * bounds.height },
          })), node.outline!, bounds);
          const keys = placed.map((p) => `${p.point.x.toFixed(3)},${p.point.y.toFixed(3)}`);
          expect(new Set(keys).size).toBe(keys.length);
          // Along the signal's run: down the left for a row, across the top for a column.
          const run = (id: string) => {
            const p = placed.find((q) => q.id === id)!.point;
            return direction === 'right' ? p.y : p.x;
          };
          const order = [...stage.inputs!.map((p) => run(p.id))];
          for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]!);
          expect(order[order.length - 1]).toBeLessThan(80);
        }
      }
    }
  });

  it('moves a symbol\'s title above it when control comes from below, clear of the control port', () => {
    for (const choice of ['demux', 'switch'] as const) {
      const titles = (side: 'top' | 'bottom') => branchNode(yesNo, P, choice, { controlSide: side }).marks!
        .filter((m) => 'text' in m && m.text === yesNo.title);
      expect(titles('top')[0]).toMatchObject({ at: { v: 1 } });
      expect(titles('bottom')[0]).toMatchObject({ at: { v: 0 }, self: { v: 1 } });
    }
  });

  it('draws a symbol\'s marks in its node style\'s text color, and a bypassed one dim', () => {
    const colors = (node: ReturnType<typeof branchNode>) => new Set(node.marks!.flatMap((m) =>
      ('d' in m ? [m.stroke, m.fill] : [m.color]).filter((c): c is string => c !== undefined)));
    const ink = { fill: '#000', stroke: '#111', text: '#123456' };
    expect(colors(branchNode(yesNo, P, 'switch', { style: ink }))).toEqual(new Set(['#123456']));
    const bypassed = colors(branchNode({ ...bands, bypassed: true }, P, 'bar'));
    expect(bypassed.has('#dbe7f2')).toBe(false);
    expect([...colors(branchNode(bands, P, 'bar', { style: ink, tints: ['#abcdef'] }))].sort()).toEqual(['#123456', '#abcdef']);
    expect(colors(branchNode(bands, P, 'bar', { style: ink, tints: [] }))).toEqual(colors(branchNode(bands, P, 'bar', { style: ink })));
  });

  it('stacks a bar\'s bands lowest at the bottom, with a tick and its value at each cut', () => {
    const node = branchNode(bands, P, 'bar');
    expect(port(bands, 'low', 'bar').at.v).toBeCloseTo(5 / 6, 6);
    expect(port(bands, 'high', 'bar').at.v).toBeCloseTo(1 / 6, 6);
    const ticks = node.marks!.filter((m) => 'd' in m && m.stroke !== undefined);
    const heights = ticks.map((m) => Number(('d' in m ? m.d : '').match(/^M-0\.25 (\S+) H1\.25$/)![1]));
    expect(heights).toHaveLength(2);
    expect(heights[0]).toBeCloseTo(2 / 3, 6);
    expect(heights[1]).toBeCloseTo(1 / 3, 6);
    expect(node.marks!.filter((m) => 'text' in m).map((m) => 'text' in m && m.text)).toEqual(['0.2', '0.8', 'Band']);
  });

  it('sets a banded symbol\'s cut value on its cut, clear of a signal wire entering at its height', () => {
    const level: EffectStage = {
      id: 'l', title: 'Level', kind: 'decision', split: { input: 'in', at: [0.5] },
      inputs: [{ id: 'in', type: 'number' }], outputs: [{ id: 'lo', type: 'number' }, { id: 'hi', type: 'number' }],
    };
    for (const choice of ['bar', 'crossover'] as const) {
      const node = branchNode(level, P, choice);
      const inlet = node.ports!.find((p) => p.id === 'in')!.at;
      const cut = node.marks!.find((m) => 'text' in m && m.text === '0.5')!;
      if (!('at' in cut)) throw new Error('no cut label');
      expect(cut.at, choice).toEqual(inlet);
      // Its bottom on the cut and lifted off it: the wire passes beneath.
      expect(cut.self!.v, choice).toBe(1);
      expect(cut.offset!.y, choice).toBeLessThan(0);
    }
  });

  it('lays a banded symbol\'s cut labels clear of every signal inlet and of one another, along a row or down a column', () => {
    const formats: readonly ((k: number) => string)[] = [(k) => (0.1 * (k + 1)).toFixed(1), (k) => `${10000 + 2000 * k}.25`];
    for (const choice of ['bar', 'crossover'] as const) {
      for (const direction of ['right', 'down'] as const) {
        for (let n = 2; n <= 7; n++) {
          for (let signals = 1; signals <= 4; signals++) {
            for (const format of formats) {
              const at = Array.from({ length: n - 1 }, (_, k) => Number(format(k)));
              const steer = signals > 1 ? [{ id: 'x', type: 'number' }] : [];
              const stage: EffectStage = {
                id: 'b', title: 'Band', kind: 'decision',
                inputs: [...steer, ...Array.from({ length: signals }, (_, i) => ({ id: `s${i}`, type: 'number' }))],
                outputs: Array.from({ length: n }, (_, i) => ({ id: `o${i}`, type: 'number' })),
                split: { input: signals > 1 ? 'x' : 's0', at },
              };
              const node = branchNode(stage, P, choice, { direction });
              const down = direction === 'down';
              const length = down ? node.width! : node.height!;
              const along = (a: { u: number; v: number }) => (down ? a.u : a.v);
              const across = (a: { u: number; v: number }) => (down ? a.v : a.u);
              const inlets = node.ports!.filter((p) => p.id.startsWith('s') && across(p.at) === 0).map((p) => along(p.at) * length);
              expect(inlets, `${choice} ${direction} ${n} ${signals}`).toHaveLength(signals);
              const spans = node.marks!.flatMap((m) => {
                if (!('text' in m) || m.text === 'Band') return [];
                const extent = down ? estimatedWidth(m.text, undefined) : estimatedLineHeight(undefined);
                const from = along(m.at) * length + (down ? m.offset!.x : m.offset!.y) - along(m.self!) * extent;
                return [[from, from + extent] as const];
              });
              expect(spans).toHaveLength(n - 1);
              const where = `${choice} ${direction}, ${n} bands, ${signals} inlets, ${at.join(' ')}`;
              for (const [lo, hi] of spans) {
                for (const y of inlets) expect(y <= lo + 1e-9 || y >= hi - 1e-9, `${where}: inlet ${y} in ${lo}..${hi}`).toBe(true);
              }
              const sorted = [...spans].sort((a, b) => a[0] - b[0]);
              for (let i = 1; i < sorted.length; i++) expect(sorted[i]![0], where).toBeGreaterThan(sorted[i - 1]![1]);
            }
          }
        }
      }
    }
  });

  it('moves a cut label clear of every inlet, not only the nearest (two bands, three inlets and a steering input)', () => {
    const stage: EffectStage = {
      id: 'b', title: 'Band', kind: 'decision',
      inputs: [{ id: 'x', type: 'number' }, { id: 'a', type: 'number' }, { id: 'b', type: 'number' }, { id: 'c', type: 'number' }],
      outputs: [{ id: 'lo', type: 'number' }, { id: 'hi', type: 'number' }],
      split: { input: 'x', at: [0.5] },
    };
    const node = branchNode(stage, P, 'bar');
    const cut = node.marks!.find((m) => 'text' in m && m.text === '0.5')!;
    if (!('at' in cut)) throw new Error('no cut label');
    const top = cut.at.v * node.height! + cut.offset!.y - cut.self!.v * estimatedLineHeight(undefined);
    const inlets = ['a', 'b', 'c'].map((id) => node.ports!.find((p) => p.id === id)!.at.v * node.height!);
    for (const y of inlets) expect(y <= top || y >= top + estimatedLineHeight(undefined)).toBe(true);
  });

  it('draws a demux as a trapezoid with its exits down the wide side', () => {
    const node = branchNode(yesNo, P, 'demux');
    expect(node.outline).toBe('trapezoid');
    expect(port(yesNo, 'yes', 'demux').at.u).toBe(1);
    expect(port(yesNo, 'when', 'demux').at.v).toBe(0);
  });
});
