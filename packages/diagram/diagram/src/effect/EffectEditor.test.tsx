import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiagramViewProps } from '../DiagramView';

const seen: DiagramViewProps[] = [];
vi.mock('../DiagramView', () => ({
  DiagramView: (props: DiagramViewProps) => {
    seen.push(props);
    return null;
  },
}));

import { diagramEdgeOf } from '../edgeTrait';
import type { Port } from '../types';
import { EffectEditor, type EffectEditorApi } from './EffectEditor';
import { ADJACENT, io, SKIP } from './skipFixture';
import type { EffectStageType } from './stageTypes';
import type { EffectDoc } from './types';

afterEach(() => {
  cleanup();
  seen.length = 0;
});

const blurType: EffectStageType = {
  type: 'blur', title: 'Blur',
  inputs: [{ id: 'image', type: 'image' }], outputs: [{ id: 'out', type: 'image' }],
};
const doc: EffectDoc = {
  pipeline: {
    stages: [
      { id: 'src', title: 'Source', kind: 'source', outputs: [{ id: 'out', type: 'image' }] },
      { id: 'blur', title: 'Blur', type: 'blur', inputs: [{ id: 'image', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] },
      {
        id: 'mix', title: 'Mix',
        inputs: [{ id: 'base', type: 'image' }, { id: 'amount', type: 'number' }], outputs: [{ id: 'out', type: 'image' }],
      },
    ],
    wires: [{ id: 'w1', from: { stage: 'src', port: 'out' }, to: { stage: 'blur', port: 'image' } }],
  },
  places: { src: { x: 0, y: 0 }, blur: { x: 200, y: 0 }, mix: { x: 400, y: 0 } },
};

function mount(d: EffectDoc = doc) {
  const onChange = vi.fn();
  const api = createRef<EffectEditorApi>();
  render(<EffectEditor ref={api} doc={d} onChange={onChange} width={600} height={400} />);
  return { onChange, api, view: () => seen[seen.length - 1]! };
}

const port = (nodeId: string, id: string, type?: string): Port =>
  ({ nodeId, id, point: { x: 0, y: 0 }, normal: null, ...(type ? { type } : {}) });

describe('EffectEditor', () => {
  it('turns a connect between compatible ports into a new wire', () => {
    const { onChange, view } = mount();
    view().onConnect!({ from: 'blur', fromPort: 'out', to: 'mix', toPort: 'base' });
    expect(onChange).toHaveBeenCalledTimes(1);
    const [next, label] = onChange.mock.calls[0]!;
    expect(label).toBe('Connect');
    expect(next.pipeline.wires).toEqual([
      ...doc.pipeline.wires,
      { id: 'w2', from: { stage: 'blur', port: 'out' }, to: { stage: 'mix', port: 'base' } },
    ]);
  });

  it('wires a connect dragged from an input back to an output the right way round', () => {
    const { onChange, view } = mount();
    view().onConnect!({ from: 'mix', fromPort: 'base', to: 'blur', toPort: 'out' });
    expect(onChange.mock.calls[0]![0].pipeline.wires[1]).toMatchObject({ from: { stage: 'blur', port: 'out' }, to: { stage: 'mix', port: 'base' } });
  });

  it('never reports a connect from an image to a number', () => {
    const { onChange, view } = mount();
    view().onConnect!({ from: 'blur', fromPort: 'out', to: 'mix', toPort: 'amount' });
    expect(onChange).not.toHaveBeenCalled();
    expect(view().canConnect!(port('blur', 'out', 'image'), port('mix', 'amount', 'number'))).toBe(false);
    expect(view().canConnect!(port('blur', 'out', 'image'), port('mix', 'base', 'image'))).toBe(true);
  });

  it('refuses a second wire into an input', () => {
    const { onChange, view } = mount();
    expect(view().canConnect!(port('mix', 'out', 'image'), port('blur', 'image', 'image'))).toBe(false);
    view().onConnect!({ from: 'mix', fromPort: 'out', to: 'blur', toPort: 'image' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('takes a second wire into an input that takes many, but not the same wire twice', () => {
    const many: EffectDoc = {
      ...doc,
      pipeline: {
        ...doc.pipeline,
        stages: doc.pipeline.stages.map((s) => (s.id === 'blur' ? { ...s, inputs: [{ id: 'image', type: 'image', many: true }] } : s)),
      },
    };
    const { onChange, view } = mount(many);
    expect(view().canConnect!(port('mix', 'out', 'image'), port('blur', 'image', 'image'))).toBe(true);
    expect(view().canConnect!(port('src', 'out', 'image'), port('blur', 'image', 'image'))).toBe(false);
    view().onConnect!({ from: 'mix', fromPort: 'out', to: 'blur', toPort: 'image' });
    expect(onChange.mock.calls[0]![0].pipeline.wires[1]).toMatchObject({ from: { stage: 'mix', port: 'out' }, to: { stage: 'blur', port: 'image' } });
  });

  it('deletes a stage with its wires and place', () => {
    const { onChange, view } = mount();
    view().onDelete!({ nodes: ['blur'], edges: ['w1'] });
    const [next, label] = onChange.mock.calls[0]!;
    expect(label).toBe('Delete');
    expect(next.pipeline.stages.map((s: { id: string }) => s.id)).toEqual(['src', 'mix']);
    expect(next.pipeline.wires).toEqual([]);
    expect(next.places.blur).toBeUndefined();
  });

  it('deletes a wire picked alone, minting ids for id-less wires first', () => {
    const bare = { ...doc, pipeline: { ...doc.pipeline, wires: [{ from: { stage: 'src', port: 'out' }, to: { stage: 'blur', port: 'image' } }] } };
    const { onChange, view } = mount(bare);
    const edge = view().specs.find((s) => typeof s.id === 'string' && s.id.startsWith('~wire:'))!.id as string;
    view().onDelete!({ nodes: [], edges: [edge] });
    expect(onChange.mock.calls[0]![0].pipeline.wires).toEqual([]);
  });

  it('stores a move as the stage place', () => {
    const { onChange, view } = mount();
    view().onEdit!({ moves: [{ id: 'blur', x: 210, y: 30 }], routes: [], containers: [] });
    const [next, label] = onChange.mock.calls[0]!;
    expect(label).toBe('Move');
    expect(next.places.blur).toEqual({ x: 210, y: 30 });
    expect(next.places.src).toEqual({ x: 0, y: 0 });
  });

  it('pins every stage where it shows on a move, as adding a stage does', () => {
    const { onChange, view } = mount({ ...doc, places: {} });
    view().onEdit!({ moves: [{ id: 'blur', x: 210, y: 30 }], routes: [], containers: [] });
    const next = onChange.mock.calls[0]![0] as EffectDoc;
    expect(Object.keys(next.places).sort()).toEqual(['blur', 'mix', 'src']);
    expect(next.places.blur).toEqual({ x: 210, y: 30 });
  });

  it('drops a picked wire on delete, so the next wire minted under its id is not picked', () => {
    const onChange = vi.fn();
    const ui = render(<EffectEditor doc={doc} onChange={onChange} selected={null} width={600} height={400} />);
    const edge = seen.at(-1)!.specs.find((s) => diagramEdgeOf(s) !== null)!.id as string;
    act(() => seen.at(-1)!.onSelectionChange!(edge, [edge]));
    expect(seen.at(-1)!.selection).toBe(edge);
    act(() => seen.at(-1)!.onDelete!({ nodes: [], edges: [edge] }));
    ui.rerender(<EffectEditor doc={onChange.mock.calls[0]![0]} onChange={onChange} selected={null} width={600} height={400} />);
    ui.rerender(<EffectEditor doc={doc} onChange={onChange} selected={null} width={600} height={400} />);
    expect(seen.at(-1)!.selection).toBeNull();
  });

  it('lets a wire whose end is moving land back on the input it feeds', () => {
    const { view } = mount();
    const edge = view().specs.find((s) => diagramEdgeOf(s) !== null)!.id as string;
    const out = port('src', 'out', 'image');
    const fedInput = port('blur', 'image', 'image');
    expect(view().canConnect!(out, fedInput)).toBe(false);
    expect(view().canConnect!(out, fedInput, { edge, end: 'from' })).toBe(true);
  });

  it('lets an id-less wire whose end is moving land back on the input it feeds', () => {
    const { id: _id, ...bare } = doc.pipeline.wires[0]!;
    const { view } = mount({ ...doc, pipeline: { ...doc.pipeline, wires: [bare] } });
    const edge = view().specs.find((s) => diagramEdgeOf(s) !== null)!.id as string;
    expect(view().canConnect!(port('mix', 'out', 'image'), port('blur', 'image', 'image'), { edge, end: 'from' })).toBe(true);
  });

  it('takes a rack tap port as the output it stands for, to connect and to reconnect', () => {
    const { onChange, view } = mount();
    expect(view().canConnect!(port('blur', '~tap:out', 'image'), port('mix', 'base', 'image'))).toBe(true);
    view().onConnect!({ from: 'blur', fromPort: '~tap:out', to: 'mix', toPort: 'base' });
    expect(onChange.mock.calls[0]![0].pipeline.wires[1]).toMatchObject({ from: { stage: 'blur', port: 'out' } });
    view().onReconnect!({ edge: 'w1', end: 'from', node: 'mix', port: '~tap:out' });
    expect(onChange.mock.calls[1]![0].pipeline.wires[0]).toMatchObject({ from: { stage: 'mix', port: 'out' } });
  });

  it('moves a wire end onto another input', () => {
    const { onChange, view } = mount();
    view().onReconnect!({ edge: 'w1', end: 'to', node: 'mix', port: 'base' });
    const [next, label] = onChange.mock.calls[0]!;
    expect(label).toBe('Reconnect');
    expect(next.pipeline.wires).toEqual([{ id: 'w1', from: { stage: 'src', port: 'out' }, to: { stage: 'mix', port: 'base' } }]);
    view().onReconnect!({ edge: 'w1', end: 'to', node: 'mix', port: 'amount' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('stores a route edit as the wire\'s route, and draws the wire through it', () => {
    const { onChange, view } = mount();
    view().onEditRoute!({ edge: 'w1', waypoints: [{ x: 150, y: 120 }] });
    const [next, label] = onChange.mock.calls[0]!;
    expect(label).toBe('Edit route');
    expect(next.routes).toEqual({ w1: [{ x: 150, y: 120 }] });
    const routed = mount(next as EffectDoc).view();
    const wire = routed.specs.find((s) => s.id === 'w1')!;
    expect(diagramEdgeOf(wire)!.waypoints).toEqual([{ x: 150, y: 120 }]);
    view().onEditRoute!({ edge: 'nope', waypoints: [] });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('adds a stage of a type under the next free id', () => {
    const { onChange, api } = mount();
    const id = api.current!.addStage(blurType);
    expect(id).toBe('blur-2');
    const [next, label] = onChange.mock.calls[0]!;
    expect(label).toBe('Add stage');
    expect(next.pipeline.stages.at(-1)).toMatchObject({ id: 'blur-2', type: 'blur', title: 'Blur' });
  });

  it('places a stage added without a point clear of the others, and pins every stage where it shows', () => {
    const unplaced: EffectDoc = { ...doc, places: { src: { x: 0, y: 0 } } };
    const { onChange, api } = mount(unplaced);
    const id = api.current!.addStage(blurType);
    const next = onChange.mock.calls[0]![0] as EffectDoc;
    expect(Object.keys(next.places).sort()).toEqual(['blur', id, 'mix', 'src'].sort());
    expect(next.places.src).toEqual({ x: 0, y: 0 });
    const others = ['src', 'blur', 'mix'].map((s) => next.places[s]!.x);
    expect(next.places[id]!.x).toBeGreaterThan(Math.max(...others));
  });

  it('places a stage added without a point clear of a group\'s box, not in its empty room', () => {
    const grouped: EffectDoc = {
      ...doc,
      pipeline: { ...doc.pipeline, clusters: [{ id: 'g', members: ['src'] }] },
      places: { src: { x: 0, y: 0 }, blur: { x: 0, y: 200 }, mix: { x: 0, y: 400 } },
      clusterBoxes: { g: { x: -20, y: -20, width: 3000, height: 160 } },
    };
    const { onChange, api } = mount(grouped);
    const id = api.current!.addStage(blurType);
    const next = onChange.mock.calls[0]![0] as EffectDoc;
    expect(next.places[id]!.x).toBeGreaterThan(2980);
  });

  it('reports a pick of a stage, and of a wire as none', () => {
    const onSelect = vi.fn();
    render(<EffectEditor doc={doc} onChange={() => {}} onSelect={onSelect} width={600} height={400} />);
    const v = seen[seen.length - 1]!;
    act(() => v.onSelectionChange!('blur', ['blur']));
    act(() => v.onSelectionChange!('w1', ['w1']));
    expect(onSelect.mock.calls.map((c) => c[0])).toEqual(['blur', null]);
  });
});

it('reserves normalized wire ids before adding a stage', () => {
  const { api, onChange } = mount({ ...doc, pipeline: {
    ...doc.pipeline, wires: doc.pipeline.wires.map(({ id: _id, ...wire }) => wire),
  } });
  const id = api.current!.addStage({ ...blurType, type: 'w1' });
  expect(id).not.toBe(onChange.mock.calls[0]![0].pipeline.wires[0].id);
});

it.each([SKIP, ADJACENT])('connects and reconnects mutually exclusive branch rejoins', (pipeline) => {
  const omitted = pipeline.wires[2]!;
  const changed: EffectDoc = {
    places: {},
    pipeline: { ...pipeline, wires: pipeline.wires.filter((wire) => wire !== omitted) },
  };
  const { onChange, view } = mount(changed);
  const from = port(omitted.from.stage, omitted.from.port, 'image');
  const to = port(omitted.to.stage, omitted.to.port, 'image');
  expect(view().canConnect!(from, to)).toBe(true);
  view().onConnect!({ from: from.nodeId, fromPort: from.id, to: to.nodeId, toPort: to.id });
  const next = onChange.mock.calls[0]![0] as EffectDoc;
  expect(next.pipeline.wires).toContainEqual(expect.objectContaining(omitted));
  const open = mount({ ...changed, pipeline: { ...changed.pipeline, stages: [...pipeline.stages, io('aux')],
    wires: [...changed.pipeline.wires, { id: 'moved', from: omitted.from, to: { stage: 'aux', port: 'in' } }] } });
  expect(open.view().canConnect!(from, to, { edge: 'moved', end: 'to' })).toBe(true);
  open.view().onReconnect!({ edge: 'moved', end: 'to', node: to.nodeId, port: to.id });
  expect((open.onChange.mock.calls[0]![0] as EffectDoc).pipeline.wires.at(-1)).toEqual({ id: 'moved', ...omitted });
});

it('refuses reconnect drops for both edges representing a collapsed rack decision', () => {
  const onChange = vi.fn();
  const pipeline = { ...SKIP, stages: [...SKIP.stages, io('aux')] };
  render(<EffectEditor doc={{ pipeline, places: {} }} onChange={onChange} look="rack" width={600} height={400} />);
  const view = seen.at(-1)!;
  const edges = view.specs.flatMap((spec) => typeof spec.id === 'string' && /^(~skip|~through):/.test(spec.id) && diagramEdgeOf(spec) ? [spec.id] : []);
  expect(edges).toHaveLength(2);
  for (const edge of edges) {
    expect(view.canConnect!(port('src', 'out', 'image'), port('aux', 'in', 'image'), { edge, end: 'to' })).toBe(false);
    view.onReconnect!({ edge, end: 'to', node: 'aux', port: 'in' });
  }
  expect(onChange).not.toHaveBeenCalled();
});
