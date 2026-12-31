/**
 * The kind published with the selection (`SelectionContextValue.kinds`) is the
 * routing kind a binding's `kind:` target and `Hit.kind` speak. This pins both
 * answers for the same nodes.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, act } from '@testing-library/react';
import { SelectionContextProvider, useSelectionContext } from '@weasel-js/routing/react';
import { SceneCanvas } from './SceneCanvas';
import { useOptionalViewInputs } from '../subviews/viewInputs';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import { asNodeId, type Node, type Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { NodeRoutingEntry } from 'core/scene/nodeState/NodeRouting';

type D = Record<string, unknown>;
type L = 'main';
type P = Record<string, unknown>;

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
});

const BOX = { x: 0, y: 0, width: 10, height: 10 };
const NODES: Record<string, { kind: 'mark' | 'group'; pose: P; data: D }> = {
  pathData: { kind: 'mark', pose: BOX, data: { path: { kind: 'rect', ...BOX } } },
  pathPose: { kind: 'mark', pose: { kind: 'rect', ...BOX }, data: { kind: 'rect' } },
  rect: { kind: 'mark', pose: BOX, data: { kind: 'rect' } },
  text: { kind: 'mark', pose: BOX, data: { text: 'hi' } },
  image: { kind: 'mark', pose: BOX, data: { image: { src: 'a.png' } } },
  card: { kind: 'mark', pose: BOX, data: { card: true } },
  group: { kind: 'group', pose: BOX, data: {} },
};
const IDS = Object.keys(NODES).map(asNodeId);

function makeScene(): Scene<D, L, P> {
  const s = createScene<D, L, P>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  for (const [id, n] of Object.entries(NODES)) {
    s.add({ id: asNodeId(id), layer: 'main', ...n } as Parameters<typeof s.add>[0]);
  }
  return s;
}

interface Seen {
  label?: readonly (string | undefined)[];
  ids?: readonly NodeId[];
  routing?: (id: string) => string | undefined;
}

function Inside({ seen }: { seen: Seen }) {
  seen.routing = useOptionalViewInputs()!.kindOfNode;
  return null;
}
function Outside({ seen }: { seen: Seen }) {
  const ctx = useSelectionContext();
  seen.label = ctx?.kinds;
  seen.ids = ctx?.selection;
  return null;
}

function answers(props: {
  routing?: readonly NodeRoutingEntry[];
  describeKind?: (node: Node<D, L, P>) => string | undefined;
} = {}) {
  const scene = makeScene();
  const seen: Seen = {};
  render(
    <SelectionContextProvider>
      <SceneCanvas<D, L, P> scene={scene} width={200} height={200} {...props}>
        <Inside seen={seen} />
      </SceneCanvas>
      <Outside seen={seen} />
    </SelectionContextProvider>,
  );
  act(() => scene.setSelection([...IDS]));
  expect(seen.ids).toEqual(IDS);
  const table: Record<string, { label: string | undefined; routing: string | undefined }> = {};
  IDS.forEach((id, i) => {
    table[id] = { label: seen.label?.[i], routing: seen.routing?.(id) };
  });
  return { table, seen, scene };
}

describe('the published selection kinds on one canvas', () => {
  it('are the routing kinds, with an unrouted node (text, on a canvas without textTools.text) left unlabeled', () => {
    expect(answers().table).toEqual({
      pathData: { label: 'path', routing: 'path' },
      pathPose: { label: undefined, routing: 'unknown' },
      rect: { label: undefined, routing: 'unknown' },
      text: { label: undefined, routing: 'unknown' },
      image: { label: 'image', routing: 'image' },
      card: { label: undefined, routing: 'unknown' },
      group: { label: 'group', routing: 'group' },
    });
  });

  it('follow a registered routing table', () => {
    const routing = [{ name: 'card', matches: (d: unknown) => (d as D).card === true }];
    const { table } = answers({ routing });
    expect(table.card).toEqual({ label: 'card', routing: 'card' });
    expect(table.pathData).toEqual({ label: undefined, routing: 'unknown' });
    // A routing table without the group entry leaves a container unrouted.
    expect(table.group).toEqual({ label: undefined, routing: 'unknown' });
  });

  it('are all unlabeled when the canvas opts out of routing', () => {
    const { table } = answers({ routing: [] });
    expect(Object.values(table).every((row) => row.label === undefined)).toBe(true);
  });

  it('give way to describeKind outright, without changing the routing kind', () => {
    const { table } = answers({ describeKind: (n) => (n.kind === 'group' ? undefined : 'thing') });
    expect(table.group).toEqual({ label: undefined, routing: 'group' });
    expect(table.pathData).toEqual({ label: 'thing', routing: 'path' });
    expect(table.rect).toEqual({ label: 'thing', routing: 'unknown' });
  });

  it('publishes no labels for an empty selection, and none for an id the scene lacks, which it never selects', () => {
    const { seen, scene } = answers();
    act(() => scene.setSelection([]));
    expect(seen.label).toBeUndefined();
    act(() => scene.setSelection([asNodeId('gone'), asNodeId('group')]));
    expect(seen.label).toEqual(['group']);
  });

  it('relabels a selected node whose data an edit changes, with the selection unchanged', () => {
    const { seen, scene } = answers();
    const before = seen.label?.[IDS.indexOf(asNodeId('card'))];
    expect(before).toBeUndefined();
    act(() => scene.update(asNodeId('card'), { data: { image: { src: 'b.png' } } }));
    expect(seen.label?.[IDS.indexOf(asNodeId('card'))]).toBe('image');
  });
});
