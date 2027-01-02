import { cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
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
import type { DiagramSpec } from '../fromData';
import { EffectEditor } from './EffectEditor';
import { wireEnds } from './lookRoutes';
import { io, SKIP, w } from './skipFixture';
import type { EffectDoc } from './types';

afterEach(() => {
  cleanup();
  seen.length = 0;
});

const DOC: EffectDoc = {
  pipeline: {
    stages: [io('a', { inputs: [] }), io('b'), io('c', { outputs: [] })],
    wires: [{ id: 'w1', ...w(['a', 'out'], ['b', 'in']) }, { id: 'w2', ...w(['b', 'out'], ['c', 'in']) }],
  },
  places: {},
};
const BEND = [{ x: 90, y: 200 }];

function mount(doc: EffectDoc, look: 'rack' | 'lanes' | 'nodeGraph') {
  const onChange = vi.fn();
  render(<EffectEditor doc={doc} onChange={onChange} look={look} width={600} height={400} />);
  return { onChange, view: () => seen[seen.length - 1]! };
}

describe.each(['rack', 'lanes'] as const)('EffectEditor route edits under %s', (look) => {
  it('reports "Edit route" with the wire’s look route, and draws the wire through it', () => {
    const { onChange, view } = mount(DOC, look);
    const ends = wireEnds(view().specs as DiagramSpec[], 'w2');
    view().onEditRoute!({ edge: 'w2', waypoints: BEND });
    expect(onChange).toHaveBeenCalledTimes(1);
    const [next, label] = onChange.mock.calls[0]! as [EffectDoc, string];
    expect(label).toBe('Edit route');
    expect(next.lookRoutes).toEqual({ [look]: { w2: { waypoints: BEND, ends } } });
    expect(next.routes).toBeUndefined();
    const drawn = mount(next, look).view().specs.find((s) => s.id === 'w2')!;
    expect(diagramEdgeOf(drawn)!.waypoints).toEqual(BEND);
  });

  it('gives a routed wire back to the look on a reset, and reports nothing for one it already has', () => {
    const { onChange, view } = mount(DOC, look);
    view().onEditRoute!({ edge: 'w2', waypoints: [] });
    expect(onChange).not.toHaveBeenCalled();
    view().onEditRoute!({ edge: 'w2', waypoints: BEND });
    const routed = mount(onChange.mock.calls[0]![0] as EffectDoc, look);
    routed.view().onEditRoute!({ edge: 'w2', waypoints: [] });
    const [next, label] = routed.onChange.mock.calls[0]! as [EffectDoc, string];
    expect(label).toBe('Edit route');
    expect(next.lookRoutes).toBeUndefined();
  });
});

describe('EffectEditor route edits under nodeGraph', () => {
  it('reports nothing for a reset of a wire with no route, and clears one it has', () => {
    const { onChange, view } = mount(DOC, 'nodeGraph');
    view().onEditRoute!({ edge: 'w2', waypoints: [] });
    expect(onChange).not.toHaveBeenCalled();
    const routed = mount({ ...DOC, routes: { w2: BEND } }, 'nodeGraph');
    routed.view().onEditRoute!({ edge: 'w2', waypoints: [] });
    const [next, label] = routed.onChange.mock.calls[0]! as [EffectDoc, string];
    expect(label).toBe('Edit route');
    expect(next.routes).toBeUndefined();
  });
});

describe('EffectEditor picking edges under rack', () => {
  const edges = (options: { collapseSkips?: boolean }) => {
    render(<EffectEditor doc={{ pipeline: SKIP, places: {} }} onChange={() => {}} look="rack" options={options} width={600} height={400} />);
    const { specs, pickEdges } = seen.at(-1)!;
    const ids = specs.filter((s) => diagramEdgeOf(s) !== null).map((s) => s.id as string);
    return { ids, picked: ids.filter(pickEdges as (edge: string) => boolean) };
  };

  it('picks each wire, and neither edge a collapsed skip draws for several', () => {
    const { ids, picked } = edges({});
    expect(ids.filter((id) => !picked.includes(id)).map((id) => id.split(':')[0]).sort()).toEqual(['~skip', '~through']);
    expect(picked).toHaveLength(SKIP.wires.length - 3);
  });

  it('picks every wire with skips drawn out', () => {
    expect(edges({ collapseSkips: false }).picked).toHaveLength(SKIP.wires.length);
  });
});
