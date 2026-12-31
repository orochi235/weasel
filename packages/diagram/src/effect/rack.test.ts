import { describe, expect, it } from 'vitest';
import { diagramEdgeOf } from '../edgeTrait';
import { diagramScene, edgeIdOf } from '../fromData';
import { slotsAlong } from '../reorder';
import { bezier } from '../routers';
import { PROBLEM_COLOR } from './draw';
import { mainChain, skipDecisions } from './mainChain';
import { rack, SIDE_PORT_GAP } from './rack';
import { ADJACENT, io, SKIP, w } from './skipFixture';
import type { EffectPipeline, EffectStage } from './types';

type Data = ReturnType<typeof rack>['data'];

/** Every edge's ends are nodes, and name ports those nodes have. */
function danglingEnds(data: Data): string[] {
  const portIds = new Map(data.nodes.map((n) => [n.id, new Set([
    ...(n.ports ?? []).map((p) => p.id),
    ...(n.rows ?? []).flatMap((r) => (r.kind === 'ports' ? [...(r.left ?? []), ...(r.right ?? [])].map((p) => p.id) : [])),
  ])]));
  return data.edges.flatMap((e) => [
    ...(portIds.get(e.from)?.has(e.fromPort ?? '') ? [] : [`${e.from}.${e.fromPort}`]),
    ...(portIds.get(e.to)?.has(e.toPort ?? '') ? [] : [`${e.to}.${e.toPort}`]),
  ]);
}

describe('rack ends', () => {
  it('draws every edge between nodes and ports that exist, for a collapsed skip', () => {
    expect(danglingEnds(rack(SKIP).data)).toEqual([]);
  });

  it('keeps two adjacent skip-ahead decisions as symbols with every edge attached', () => {
    const { data } = rack(ADJACENT);
    expect(data.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(['q1', 'q2']));
    expect(danglingEnds(data)).toEqual([]);
  });
});

describe('rack', () => {
  const { data, scene } = rack(SKIP);
  const node = (id: string) => data.nodes.find((n) => n.id === id)!;
  const edge = (from: string, to: string) => data.edges.filter((e) => e.from === from && e.to === to);

  it('lays out with the chain layout, flowing right, naming the chain', () => {
    expect(scene.layout).toBe('chain');
    expect(scene.layoutOptions).toMatchObject({ direction: 'right', chain: ['src', 'blur', 'mix', 'out'], chainSide: 'after' });
  });

  it('collapses a skip-ahead decision into an arc over what it skips', () => {
    expect(data.nodes.map((n) => n.id)).toEqual(['src', 'blur', 'mix', 'out', 'osc']);
    expect(edge('src', 'blur')).toHaveLength(1);
    const [arc] = edge('src', 'mix');
    expect(arc).toMatchObject({ fromPort: expect.stringMatching(/^~bypass:/), toPort: expect.stringMatching(/^~bypass:/), label: 'high quality?: no' });
    expect(scene.edgeStyle!(arc!)!.dash).toEqual([5, 4]);
  });

  it('draws a collapsed skip in the warning color where a wire it replaces was flagged', () => {
    const strokes = (p: EffectPipeline) => {
      expect(skipDecisions(p, mainChain(p)).map((s) => s.decision.id)).toEqual(['q']);
      const { data, scene } = rack(p);
      return ['blur', 'mix'].map((to) => scene.edgeStyle!(data.edges.find((e) => e.from === 'src' && e.to === to)!)!.stroke);
    };
    // A wire whose id is kept for the ones looks make is flagged and still drawn.
    const flagWire = (k: number): EffectPipeline => ({ ...SKIP, wires: SKIP.wires.map((wire, i) => (i === k ? { ...wire, id: '~bad' } : wire)) });
    expect(strokes(flagWire(2)).map((c) => c === PROBLEM_COLOR)).toEqual([false, true]);
    expect(strokes(flagWire(1)).map((c) => c === PROBLEM_COLOR)).toEqual([true, false]);
    expect(strokes(flagWire(0)).map((c) => c === PROBLEM_COLOR)).toEqual([true, true]);
  });

  it('keeps the decision with a flagged input wire', () => {
    const withQ = (q: Partial<EffectStage>) => ({ ...SKIP, stages: SKIP.stages.map((s) => (s.id === 'q' ? { ...s, ...q } : s)) });
    const intoFlagged = withQ({ inputs: [{ id: 'in', type: 'mask' }] });
    const { data, scene } = rack(intoFlagged);
    expect(data.nodes.map((n) => n.id)).toContain('q');
    expect(scene.edgeStyle!(data.edges.find((e) => e.to === 'q')!)!.stroke).toBe(PROBLEM_COLOR);
  });

  it('keeps the decision with an authored label on its incoming wire', () => {
    const { data } = rack({ ...SKIP, wires: SKIP.wires.map((wire) => wire.to.stage === 'q' ? { ...wire, label: 'original image' } : wire) });
    expect(data.edges.find((e) => e.to === 'q')?.label).toBe('original image');
  });

  it('keeps the decision as its symbol when told not to collapse', () => {
    const kept = rack(SKIP, { collapseSkips: false });
    expect(kept.data.nodes.map((n) => n.id)).toContain('q');
    expect(kept.scene.layoutOptions?.chain).toEqual(['src', 'q', 'blur', 'mix', 'out']);
  });

  it('puts the main signal on a stage\'s left and right, and a side input underneath', () => {
    const ports = Object.fromEntries(node('blur').ports!.map((p) => [p.id, p.at]));
    expect(ports.in).toEqual({ u: 0, v: 0.5 });
    expect(ports.out).toEqual({ u: 1, v: 0.5 });
    expect(ports.radius!.v).toBe(1);
    expect(node('blur').ports!.find((p) => p.id === 'radius')!.normal).toEqual({ x: 0, y: 1 });
  });

  it('labels a wire into a side input with the input\'s name', () => {
    expect(edge('osc', 'blur')[0]).toMatchObject({ fromPort: 'value', toPort: 'radius', label: 'radius' });
  });

  it('turns a side stage\'s output toward the line', () => {
    expect(node('osc').ports!.find((p) => p.id === 'value')!.at.v).toBe(0);
  });

  it('flips everything for side: above', () => {
    const above = rack(SKIP, { side: 'above' });
    expect(above.scene.layoutOptions?.chainSide).toBe('before');
    expect(above.data.nodes.find((n) => n.id === 'blur')!.ports!.find((p) => p.id === 'radius')!.at.v).toBe(0);
    expect(above.data.nodes.find((n) => n.id === 'osc')!.ports!.find((p) => p.id === 'value')!.at.v).toBe(1);
  });

  it('uses the chain it is given', () => {
    expect(rack(SKIP, { chain: ['osc', 'blur'], collapseSkips: false }).scene.layoutOptions?.chain).toEqual(['osc', 'blur']);
  });

  it('stands a stage the chain names twice on the line once, where it is first named', () => {
    const p: EffectPipeline = {
      stages: [io('a', { inputs: [] }), io('b'), io('c', { outputs: [] })],
      wires: [w(['a', 'out'], ['b', 'in']), w(['b', 'out'], ['c', 'in'])],
    };
    const drawn = rack(p, { chain: ['a', 'b', 'a', 'c'] });
    expect(drawn.scene.layoutOptions?.chain).toEqual(['a', 'b', 'c']);
    expect(drawn.order!.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    const ports = (id: string) => Object.fromEntries(drawn.data.nodes.find((n) => n.id === id)!.ports!.map((q) => [q.id, q.at]));
    expect(ports('b')).toEqual({ in: { u: 0, v: 0.5 }, out: { u: 1, v: 0.5 } });
  });

  it('drops a collapsed decision from any cluster that named it', () => {
    const clustered = rack({ ...SKIP, clusters: [{ id: 'g', members: ['q', 'blur'] }] });
    expect(clustered.data.clusters).toEqual([{ id: 'g', members: ['blur'] }]);
  });

  it('keeps the first of two clusters sharing an id, and drops a cluster named like a stage', () => {
    const twice = rack({ ...SKIP, clusters: [{ id: 'g', members: ['q', 'blur'] }, { id: 'g', members: ['mix'] }, { id: 'mix', members: ['osc'] }] });
    expect(twice.data.clusters).toEqual([{ id: 'g', members: ['blur'] }]);
    expect(() => diagramScene(twice.data, twice.scene)).not.toThrow();
  });

  it('turns a decision\'s control input toward the side its driver hangs on', () => {
    const gated: EffectPipeline = {
      ...SKIP,
      stages: SKIP.stages.map((s) => (s.id === 'q' ? { ...s, inputs: [...s.inputs!, { id: 'when', type: 'number' }] } : s)),
      wires: [...SKIP.wires, w(['osc', 'value'], ['q', 'when'])],
    };
    const when = (side: 'below' | 'above') => rack(gated, { collapseSkips: false, branch: 'switch', side })
      .data.nodes.find((n) => n.id === 'q')!.ports!.find((p) => p.id === 'when')!.at.v;
    expect(when('below')).toBe(1);
    expect(when('above')).toBe(0);
  });

  it('widens a stage so its side ports sit apart, however many there are', () => {
    const knobs = Array.from({ length: 8 }, (_, i) => `k${i}`);
    const many: EffectPipeline = {
      types: { number: { control: true } },
      stages: [
        io('src', { inputs: [] }),
        io('fx', { inputs: [{ id: 'in', type: 'image' }, ...knobs.map((k) => ({ id: k, type: 'number' }))] }),
        io('out', { outputs: [] }),
        ...knobs.map((k) => ({ id: `osc-${k}`, title: 'o', outputs: [{ id: 'value', type: 'number' }] })),
      ],
      wires: [w(['src', 'out'], ['fx', 'in']), w(['fx', 'out'], ['out', 'in']), ...knobs.map((k) => w([`osc-${k}`, 'value'], ['fx', k]))],
    };
    const drawn = rack(many);
    const specs = diagramScene(drawn.data, drawn.scene);
    const width = (specs.find((s) => s.id === 'fx')!.pose as { width: number }).width;
    const us = drawn.data.nodes.find((n) => n.id === 'fx')!.ports!.filter((p) => knobs.includes(p.id)).map((p) => p.at.u).sort();
    const gaps = us.slice(1).map((u, i) => (u - us[i]!) * width);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(SIDE_PORT_GAP - 1e-9);
    expect(us[0]! * width).toBeGreaterThanOrEqual(SIDE_PORT_GAP - 1e-9);
  });

  it('builds a scene diagramScene accepts, and an empty one for an empty pipeline', () => {
    expect(() => diagramScene(data, scene)).not.toThrow();
    const empty = rack({ stages: [], wires: [] });
    expect(empty.data).toEqual({ nodes: [], edges: [], clusters: [] });
    expect(diagramScene(empty.data, empty.scene)).toEqual([]);
  });
});

/** src feeds blur on the line, and composite's side input past blur; blur feeds composite's main input. */
const TAPPED: EffectPipeline = {
  stages: [
    io('src', { inputs: [] }), io('blur'),
    io('composite', { inputs: [{ id: 'base', type: 'image' }, { id: 'top', type: 'image' }] }),
    io('out', { outputs: [] }),
  ],
  wires: [
    w(['src', 'out'], ['blur', 'in']), w(['blur', 'out'], ['composite', 'base']),
    w(['src', 'out'], ['composite', 'top']), w(['composite', 'out'], ['out', 'in']),
  ],
};

describe('rack taps', () => {
  const ports = (data: Data, id: string) => data.nodes.find((n) => n.id === id)!.ports!;

  it('starts a wire into a side input past a stage at a tap on its source\'s side edge, so it runs beside the line', () => {
    const { data, exits } = rack(TAPPED);
    expect(danglingEnds(data)).toEqual([]);
    const top = data.edges.find((e) => e.toPort === 'top')!;
    expect(top).toMatchObject({ from: 'src', fromPort: '~tap:out', to: 'composite' });
    expect(ports(data, 'src').find((p) => p.id === '~tap:out')).toMatchObject({ at: { v: 1 }, normal: { x: 0, y: 1 } });
    expect([...exits!.values()]).toEqual([{ stage: 'src', port: 'out' }]);
    expect(data.edges.find((e) => e.to === 'blur')!.fromPort).toBe('out');
  });

  it('keeps a wire into the next stage\'s side input on the main output, with nothing between to cross', () => {
    const { data } = rack({ ...TAPPED, wires: [w(['src', 'out'], ['composite', 'base']), w(['src', 'out'], ['composite', 'top'])] });
    expect(data.edges.map((e) => e.fromPort)).toEqual(['out', 'out']);
  });

  it('puts the tap on the side stages\' edge of a column under direction: down', () => {
    const { data } = rack(TAPPED, { direction: 'down' });
    expect(ports(data, 'src').find((p) => p.id === '~tap:out')).toMatchObject({ at: { u: 1 }, normal: { x: 1, y: 0 } });
  });
});

describe('rack order', () => {
  it('names the stages on the line, in order, as the sequence a reorder drags along', () => {
    expect(rack(SKIP).order).toEqual({ axis: 'x', items: ['src', 'blur', 'mix', 'out'].map((id) => ({ id })) });
  });

  it('puts each gap between the drawn boxes of its neighbors', () => {
    const drawn = rack(SKIP);
    const specs = diagramScene(drawn.data, drawn.scene);
    type Box = { x: number; y: number; width: number; height: number };
    const items = drawn.order!.items.map(({ id }) => ({ id, bounds: specs.find((s) => s.id === id)!.pose as Box }));
    const { gaps } = slotsAlong('x', items);
    for (let k = 1; k < items.length; k++) {
      const [a, b] = [items[k - 1]!.bounds, items[k]!.bounds];
      expect(gaps[k]!.a.x).toBeGreaterThan(a.x + a.width);
      expect(gaps[k]!.a.x).toBeLessThan(b.x);
    }
  });
});

describe('rack direction: down', () => {
  const drawn = rack(SKIP, { direction: 'down' });
  const node = (d: typeof drawn, id: string) => d.data.nodes.find((n) => n.id === id)!;
  const port = (d: typeof drawn, id: string, p: string) => node(d, id).ports!.find((q) => q.id === p)!;
  type Box = { x: number; y: number; width: number; height: number };
  const boxes = (d: typeof drawn) => {
    const specs = diagramScene(d.data, d.scene);
    return (id: string) => specs.find((s) => s.id === id)!.pose as Box;
  };

  it('lays out with the chain layout, flowing down', () => {
    expect(drawn.scene.layoutOptions).toMatchObject({ direction: 'down', chain: ['src', 'blur', 'mix', 'out'], chainSide: 'after' });
  });

  it('puts the main signal on a stage\'s top and bottom, and a side input on its right', () => {
    expect(port(drawn, 'blur', 'in').at).toEqual({ u: 0.5, v: 0 });
    expect(port(drawn, 'blur', 'out').at).toEqual({ u: 0.5, v: 1 });
    expect(port(drawn, 'blur', 'radius')).toMatchObject({ at: { u: 1 }, normal: { x: 1, y: 0 } });
    expect(port(drawn, 'osc', 'value')).toMatchObject({ at: { u: 0 }, normal: { x: -1, y: 0 } });
  });

  it('hangs a side stage to the right of the column for side: below, and the left for above', () => {
    const at = boxes(drawn);
    expect(at('osc').x).toBeGreaterThan(at('blur').x + at('blur').width);
    const above = rack(SKIP, { direction: 'down', side: 'above' });
    expect(above.scene.layoutOptions?.chainSide).toBe('before');
    expect(port(above, 'blur', 'radius')).toMatchObject({ at: { u: 0 }, normal: { x: -1, y: 0 } });
    expect(port(above, 'osc', 'value').at.u).toBe(1);
    const atAbove = boxes(above);
    expect(atAbove('osc').x + atAbove('osc').width).toBeLessThan(atAbove('blur').x);
  });

  it('runs a collapsed skip\'s arc down the edge away from the side stages', () => {
    const arc = drawn.data.edges.find((e) => e.from === 'src' && e.to === 'mix')!;
    expect(port(drawn, 'src', arc.fromPort!).at).toEqual({ u: 0, v: 0.5 });
    expect(port(drawn, 'mix', arc.toPort!).at).toEqual({ u: 0, v: 0.5 });
    expect(danglingEnds(drawn.data)).toEqual([]);
    expect(danglingEnds(rack(ADJACENT, { direction: 'down' }).data)).toEqual([]);
  });

  it('turns a decision kept as its symbol to the column: signal in at the top, exits out the bottom, control on the side stages\' side', () => {
    const gated: EffectPipeline = {
      ...SKIP,
      stages: SKIP.stages.map((s) => (s.id === 'q' ? { ...s, inputs: [...s.inputs!, { id: 'when', type: 'number' }] } : s)),
      wires: [...SKIP.wires, w(['osc', 'value'], ['q', 'when'])],
    };
    for (const branch of ['diamond', 'switch', 'demux', 'hexagon', 'comparator', 'fork'] as const) {
      for (const side of ['below', 'above'] as const) {
        const kept = rack(gated, { direction: 'down', collapseSkips: false, branch, side });
        const at = (p: string) => port(kept, 'q', p).at;
        expect(at('in').v, `${branch} ${side}`).toBe(0);
        // A diamond's second exit leaves by a side vertex, as along a row it leaves by the bottom one.
        for (const exit of ['yes', 'no']) expect(at(exit).v, `${branch} ${side} ${exit}`).toBeGreaterThanOrEqual(0.5);
        expect(at('yes').v, `${branch} ${side}`).toBeGreaterThan(0.5);
        const when = at('when');
        if (side === 'below') expect(when.u, `${branch} ${side}`).toBeGreaterThan(0.5);
        else expect(when.u, `${branch} ${side}`).toBeLessThan(0.5);
        expect(when.v, `${branch} ${side}`).toBeGreaterThan(0);
        expect(when.v, `${branch} ${side}`).toBeLessThan(1);
        expect(danglingEnds(kept.data)).toEqual([]);
        expect(() => diagramScene(kept.data, kept.scene)).not.toThrow();
      }
    }
  });

  it('makes a stage tall enough that its side ports sit apart', () => {
    const knobs = Array.from({ length: 8 }, (_, i) => `k${i}`);
    const many: EffectPipeline = {
      types: { number: { control: true } },
      stages: [
        io('src', { inputs: [] }),
        io('fx', { inputs: [{ id: 'in', type: 'image' }, ...knobs.map((k) => ({ id: k, type: 'number' }))] }),
        io('out', { outputs: [] }),
        ...knobs.map((k) => ({ id: `osc-${k}`, title: 'o', outputs: [{ id: 'value', type: 'number' }] })),
      ],
      wires: [w(['src', 'out'], ['fx', 'in']), w(['fx', 'out'], ['out', 'in']), ...knobs.map((k) => w([`osc-${k}`, 'value'], ['fx', k]))],
    };
    const tall = rack(many, { direction: 'down' });
    const { height } = boxes(tall)('fx');
    const vs = node(tall, 'fx').ports!.filter((p) => knobs.includes(p.id)).map((p) => p.at.v).sort();
    expect(Math.min(...vs.slice(1).map((v, i) => (v - vs[i]!) * height))).toBeGreaterThanOrEqual(SIDE_PORT_GAP - 1e-9);
    expect(vs[0]! * height).toBeGreaterThanOrEqual(SIDE_PORT_GAP - 1e-9);
  });

  it('reorders along y, each gap between the drawn boxes of its neighbors', () => {
    expect(drawn.order!.axis).toBe('y');
    const at = boxes(drawn);
    const items = drawn.order!.items.map(({ id }) => ({ id, bounds: at(id) }));
    const { gaps } = slotsAlong('y', items);
    for (let k = 1; k < items.length; k++) {
      const [a, b] = [items[k - 1]!.bounds, items[k]!.bounds];
      expect(gaps[k]!.a.y).toBeGreaterThan(a.y + a.height);
      expect(gaps[k]!.a.y).toBeLessThan(b.y);
    }
  });

  it('throws, naming it, on a port whose id it keeps for a skip or tap port', () => {
    const p = { stages: [{ id: 'a', title: 'a', outputs: [{ id: '~tap:out', type: 'image' }] }], wires: [] };
    expect(() => rack(p)).toThrow('the rack look can\'t draw port "a.~tap:out"');
  });
});

describe('rack collapse', () => {
  const withQ = (q: Partial<EffectStage>, wires = SKIP.wires, more: EffectStage[] = []): EffectPipeline => ({
    ...SKIP,
    stages: [...SKIP.stages.map((s) => (s.id === 'q' ? { ...s, ...q } : s)), ...more],
    wires,
  });
  const collapsed = (p: EffectPipeline) => skipDecisions(p, mainChain(p)).map((s) => s.decision.id);

  it('keeps a decision whose two wires leave from one output, as its symbol', () => {
    const wires = SKIP.wires.map((wire) => (wire.from.stage === 'q' ? { ...wire, from: { stage: 'q', port: 'yes' } } : wire));
    const p = { ...SKIP, wires };
    expect(collapsed(p)).toEqual([]);
    expect(rack(p).data.nodes.map((n) => n.id)).toContain('q');
  });

  it('keeps a decision whose skip carries a control value, as its symbol', () => {
    const p = withQ(
      { outputs: [{ id: 'yes', type: 'image' }, { id: 'no', type: 'number' }] },
      SKIP.wires.map((wire) => (wire.from.port === 'no' ? { ...wire, to: { stage: 'mix', port: 'amount' } } : wire)),
    );
    const mixed = { ...p, stages: p.stages.map((s) => (s.id === 'mix' ? { ...s, inputs: [{ id: 'in', type: 'image' }, { id: 'amount', type: 'number' }] } : s)) };
    expect(collapsed(mixed)).toEqual([]);
  });

  it('keeps a decision whose exits carry another type than came in, as its symbol', () => {
    const p = withQ({ outputs: [{ id: 'yes', type: 'number' }, { id: 'no', type: 'number' }] });
    const numbers = { ...p, types: {}, stages: p.stages.map((s) => (s.id === 'blur' || s.id === 'mix'
      ? { ...s, inputs: [{ id: 'in', type: 'number' }, ...(s.inputs ?? []).slice(1)] } : s)) };
    expect(collapsed(numbers)).toEqual([]);
  });

  it('keeps a decision whose skip lands on an input of another type, as its symbol', () => {
    const p = withQ({}, SKIP.wires.map((wire) => (wire.from.port === 'no' ? { ...wire, to: { stage: 'mix', port: 'mask' } } : wire)));
    const masked = { ...p, stages: p.stages.map((s) => (s.id === 'mix' ? { ...s, inputs: [{ id: 'in', type: 'image' }, { id: 'mask', type: 'mask' }] } : s)) };
    expect(collapsed(masked)).toEqual([]);
  });

  it('types an arc\'s inlet as the input its skip lands on, not the stage\'s main output', () => {
    const p = withQ({}, SKIP.wires.map((wire) => (wire.from.port === 'no' ? { ...wire, to: { stage: 'mix', port: 'base' } } : wire)));
    const mix = { ...p, stages: p.stages.map((s) => (s.id === 'mix'
      ? { ...s, inputs: [{ id: 'in', type: 'image' }, { id: 'base', type: 'image' }], outputs: [{ id: 'out', type: 'mask' }] }
      : s.id === 'out' ? { ...s, inputs: [{ id: 'in', type: 'mask' }] } : s)) };
    expect(collapsed(mix)).toEqual(['q']);
    const inlet = rack(mix).data.nodes.find((n) => n.id === 'mix')!.ports!.find((port) => port.id.startsWith('~bypass:'))!;
    expect(inlet.type).toBe('image');
  });

  it('keeps the label a through wire was given on the edge that replaces it', () => {
    const p = { ...SKIP, wires: SKIP.wires.map((wire) => (wire.from.port === 'yes' ? { ...wire, label: 'high quality' } : wire)) };
    expect(rack(p).data.edges.find((e) => e.from === 'src' && e.to === 'blur')!.label).toBe('high quality');
  });

  it('gives each edge it makes an id of its own, apart from a direct wire with the same ends', () => {
    // src feeds q, whose through exit feeds mix's many input, and src also feeds that input directly.
    const p: EffectPipeline = {
      stages: [
        io('src', { inputs: [] }),
        { id: 'q', title: 'q', kind: 'decision', inputs: [{ id: 'in', type: 'image' }], outputs: [{ id: 'yes', type: 'image' }, { id: 'no', type: 'image' }] },
        io('mix', { inputs: [{ id: 'in', type: 'image', many: true }] }),
        io('blur'), io('out', { outputs: [] }),
      ],
      wires: [
        w(['src', 'out'], ['q', 'in']), w(['q', 'yes'], ['mix', 'in']), w(['q', 'no'], ['out', 'in']),
        w(['mix', 'out'], ['blur', 'in']), w(['blur', 'out'], ['out', 'in']), w(['src', 'out'], ['mix', 'in']),
      ],
    };
    const drawn = rack(p, { chain: ['src', 'q', 'mix', 'blur', 'out'] });
    expect(drawn.data.nodes.map((n) => n.id)).not.toContain('q');
    const ids = drawn.data.edges.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(drawn.data.edges.filter((e) => e.from === 'src' && e.to === 'mix' && e.toPort === 'in')).toHaveLength(2);
    expect(() => diagramScene(drawn.data, drawn.scene)).not.toThrow();
  });
});

it.each([
  ['right', 'above'], ['right', 'below'], ['down', 'above'], ['down', 'below'],
] as const)('routes a main-input shortcut around a stage when flowing %s with side %s', (direction, side) => {
  const stages = [
    io('a'), io('b', { params: Array.from({ length: 8 }, (_, i) => ({ label: `param ${i}`, value: '1' })) }),
    io('c', { inputs: [{ id: 'in', type: 'image', many: true }] }),
  ];
  const pipeline = { stages, wires: [w(['a', 'out'], ['b', 'in']), w(['b', 'out'], ['c', 'in']), w(['a', 'out'], ['c', 'in'])] };
  const { data, scene } = rack(pipeline, { direction, side });
  const shortcut = data.edges.find((e) => e.from === 'a' && e.to === 'c')!;
  const specs = diagramScene(data, scene);
  const box = specs.find((s) => s.id === 'b')!.pose;
  const path = diagramEdgeOf(specs.find((s) => s.id === edgeIdOf(shortcut))!)!.waypoints;
  const start = direction === 'right' ? box.y : box.x;
  const end = start + (direction === 'right' ? box.height : box.width);
  const along = direction === 'right' ? 'x' : 'y';
  const portEnd = (stage: string, port: string) => {
    const { pose } = specs.find((s) => s.id === stage)!;
    const { u, v } = data.nodes.find((n) => n.id === stage)!.ports!.find((p) => p.id === port)!.at as { u: number; v: number };
    const out = side === 'above' ? 1 : -1;
    return {
      id: port, nodeId: stage,
      point: { x: pose.x + u * pose.width, y: pose.y + v * pose.height },
      normal: direction === 'right' ? { x: 0, y: out } : { x: out, y: 0 },
    };
  };
  const [near, past] = direction === 'right' ? [box.x, box.x + box.width] : [box.y, box.y + box.height];
  const passing = bezier({ from: portEnd('a', shortcut.fromPort!), to: portEnd('c', shortcut.toPort!), waypoints: path! })
    .filter((p) => p[along] >= near && p[along] <= past);
  expect(passing).not.toHaveLength(0);
  for (const point of passing) {
    const cross = direction === 'right' ? point.y : point.x;
    if (side === 'above') expect(cross).toBeGreaterThan(end);
    else expect(cross).toBeLessThan(start);
  }

  // It also stays between its two ports along the line, rather than swinging out past either to turn.
  const from = portEnd('a', shortcut.fromPort!);
  const to = portEnd('c', shortcut.toPort!);
  const drawn = bezier({ from, to, waypoints: path! }).map((p) => p[along]);
  expect(Math.min(...drawn)).toBeGreaterThanOrEqual(from.point[along] - 1e-6);
  expect(Math.max(...drawn)).toBeLessThanOrEqual(to.point[along] + 1e-6);
});

it('gives two skip arcs landing at one stage their own typed inputs', () => {
  const mask = { id: 'in', type: 'mask' };
  const output = (type: string) => ({ id: 'out', type });
  const choice = (id: string, type: string) => io(id, {
    kind: 'decision', inputs: [{ id: 'in', type }], outputs: [{ id: 'yes', type }, { id: 'no', type }],
  });
  const stages = [
    io('a'), choice('q1', 'image'), io('b', { outputs: [output('mask')] }), choice('q2', 'mask'),
    io('c', { inputs: [mask], outputs: [output('mask')] }),
    io('d', { inputs: [mask, { id: 'base', type: 'image' }, { id: 'overlay', type: 'mask' }] }),
  ];
  const wires = [
    w(['a', 'out'], ['q1', 'in']), w(['q1', 'yes'], ['b', 'in']), w(['q1', 'no'], ['d', 'base']),
    w(['b', 'out'], ['q2', 'in']), w(['q2', 'yes'], ['c', 'in']), w(['q2', 'no'], ['d', 'overlay']),
    w(['c', 'out'], ['d', 'in']),
  ];
  const { data } = rack({ stages, wires });
  const d = data.nodes.find((node) => node.id === 'd')!;
  const arcs = data.edges.filter((edge) => edge.to === 'd' && edge.from !== 'c');
  const ports = arcs.map((edge) => d.ports?.find((port) => port.id === edge.toPort));
  expect(ports.map((port) => port?.type)).toEqual(['image', 'mask']);
  expect(ports[0]?.at).not.toEqual(ports[1]?.at);
});

it('reserves room from the corners for a single vertical side port', () => {
  const { data, scene } = rack(SKIP, { direction: 'down' });
  const blur = diagramScene(data, scene).find((spec) => spec.id === 'blur')!;
  expect(blur.pose.height).toBeGreaterThanOrEqual(2 * SIDE_PORT_GAP);
});
