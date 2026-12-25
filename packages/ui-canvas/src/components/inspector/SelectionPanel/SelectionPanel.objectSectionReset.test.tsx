import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf } from '@weasel-js/prefs';
import { SelectionPanel } from './SelectionPanel';
import { renderWithIcons } from '../../../testing/withIcons';

const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: () => true }];
const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf => ({ kind: 'number', name, description: '', default: 1, ...extra }) as PrefLeaf;

/** An object leaf whose resettable `Size` section holds Width, a disabled Height, and a nested section's Depth, with
 *  Gap outside it. */
const BOX = { kind: 'object', name: 'Box', description: '', default: {}, children: {
  gap: num('Gap'),
  size: { name: 'Size', resettable: true, members: {
    w: num('Width'),
    h: num('Height', { enableIf: { path: 'data.free' } }),
    more: { name: 'More', members: { d: num('Depth') } },
  } },
} } as unknown as PrefLeaf;

function panel(nodes: Record<string, Record<string, unknown>>) {
  const scene = createScene<Record<string, unknown>, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
  for (const [id, data] of Object.entries(nodes)) scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', pose: {}, data });
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'Thing', members: { 'data.box': BOX } } }];
  renderWithIcons(<SelectionPanel scene={scene} selection={{ current: Object.keys(nodes).map(asNodeId) }} properties={properties} routing={routing} />);
  const box = (id: string) => (scene.get(asNodeId(id))!.data as { box?: unknown }).box;
  return { scene, box };
}

describe('a resettable section inside an object leaf', () => {
  it('resets the fields under it in each node\'s own object, nested ones included, as one undo step', () => {
    const { scene, box } = panel({
      a: { box: { gap: 5, w: 2, h: 3, d: 4 } },
      b: { box: { gap: 6, w: 7, d: 1 } },
      c: {},
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Size' }));
    // Height is disabled, so the reset leaves it; Gap is outside the section; a node holding no box is left alone.
    expect(box('a')).toEqual({ gap: 5, w: 1, h: 3, d: 1 });
    expect(box('b')).toEqual({ gap: 6, w: 1, d: 1 });
    expect(box('c')).toBeUndefined();
    act(() => scene.undo());
    expect(box('a')).toEqual({ gap: 5, w: 2, h: 3, d: 4 });
    expect(box('b')).toEqual({ gap: 6, w: 7, d: 1 });
  });

  it('is disabled while no field under it would change', () => {
    panel({ a: { box: { gap: 5, w: 1, h: 9, d: 1 } } });
    expect(screen.getByRole('button', { name: 'Reset Size' })).toHaveAttribute('aria-disabled', 'true');
  });
});
