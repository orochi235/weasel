import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { SelectionPanel } from './SelectionPanel';
import { renderWithIcons } from '../../../testing/withIcons';

const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: () => true }];
const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 1 }) as PrefLeaf;

/** An unlocked node and a locked one, both holding `data`, under a panel drawing `members`. */
function panel(members: PrefSection['members'], data: Record<string, unknown>) {
  const scene = createScene<Record<string, unknown>, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
  for (const id of ['open', 'shut']) scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', pose: {}, data: { ...data } });
  scene.setLocked(asNodeId('shut'), true);
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'Thing', members } }];
  renderWithIcons(<SelectionPanel scene={scene} selection={{ current: [asNodeId('open'), asNodeId('shut')] }} properties={properties} routing={routing} />);
  return (id: string) => scene.get(asNodeId(id))!.data;
}

describe('SelectionPanel resets over a selection holding a locked node', () => {
  it("stops offering a row's reset once every node an edit reaches is at it", () => {
    const data = panel({ 'data.width': num('Width') }, { width: 5 });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Width' }));
    expect([data('open').width, data('shut').width]).toEqual([1, 5]);
    expect(screen.queryByRole('button', { name: 'Reset Width' })).toBeNull();
  });

  it("disables a resettable section's reset once every node an edit reaches is at it", () => {
    const data = panel({ dims: { name: 'Dims', resettable: true, members: { 'data.width': num('Width') } } }, { width: 5 });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Dims' }));
    expect([data('open').width, data('shut').width]).toEqual([1, 5]);
    expect(screen.getByRole('button', { name: 'Reset Dims' })).toHaveAttribute('aria-disabled', 'true');
  });

  it("disables an object leaf's resettable section's reset once every node an edit reaches is at it", () => {
    const box = { kind: 'object', name: 'Box', description: '', default: {}, children: {
      size: { name: 'Size', resettable: true, members: { w: num('Width') } },
    } } as unknown as PrefLeaf;
    const data = panel({ 'data.box': box }, { box: { w: 5 } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Size' }));
    expect([data('open').box, data('shut').box]).toEqual([{ w: 1 }, { w: 5 }]);
    expect(screen.getByRole('button', { name: 'Reset Size' })).toHaveAttribute('aria-disabled', 'true');
  });
});
