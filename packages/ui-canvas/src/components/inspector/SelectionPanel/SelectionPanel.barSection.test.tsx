import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SelectionApi } from '@weasel-js/routing';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { SelectionPanel } from './SelectionPanel';

afterEach(cleanup);

interface Data { kind: string; [field: string]: unknown }
type Extra = Record<string, unknown>;
const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: (d) => (d as Data)?.kind === 'thing' }];
const num = (name: string, extra: Extra = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const toggle = (name: string, extra: Extra = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, control: 'toggle', ...extra }) as PrefLeaf;
const on = { path: 'data.on' };

function setup(members: PrefSection['members'], data: Extra, extra: Extra = {}) {
  const scene = createScene<Data, 'default', Record<string, number>>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
  scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { kind: 'thing', ...data } });
  const { container } = render(
    <SelectionPanel scene={scene} selection={{ current: ['n'] } as unknown as SelectionApi}
      properties={[{ name: 'thing', schema: { name: 'Properties', members } }]} routing={routing} {...extra} />,
  );
  return { container, data: () => scene.get(asNodeId('n'))!.data };
}

describe('SelectionPanel bar sections', () => {
  it('offers the reset of a resettable section drawn as a bar', () => {
    const { data } = setup({ tools: { name: 'Tools', as: 'bar', lead: 'label', resettable: true, members: { 'data.size': num('Size') } } }, { size: 5 });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Tools' }));
    expect(data().size).toBe(0);
  });

  it('leaves focus on the bar’s control when its reset goes disabled holding it', async () => {
    setup({ 'data.before': num('Before'), tools: { name: 'Tools', as: 'bar', lead: 'label', resettable: true, members: { 'data.size': num('Size') } } }, { before: 0, size: 5 });
    const reset = screen.getByRole('button', { name: 'Reset Tools' });
    act(() => reset.focus());
    fireEvent.keyDown(reset, { key: 'Enter' });
    expect(reset).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Size' })).toHaveFocus());
  });

  it('leaves a cell of paired flags undimmed where only its first flag is hidden', () => {
    const { container } = setup({ tools: { name: 'Tools', as: 'bar', members: {
      'data.on': num('On'),
      'data.a': toggle('A', { showIf: on, pair: { with: 'data.b' } }), 'data.b': toggle('B'),
    } } }, { on: 0 }, { markHidden: true });
    const cell = container.querySelector('[data-pref-path="data.a"]')!;
    expect(cell).not.toHaveAttribute('data-pref-hidden');
    expect(within(cell as HTMLElement).queryByText('hidden')).toBeNull();
  });

  it('marks a bar in a section hidden whole only on the heading', () => {
    setup({ outer: { name: 'Outer', showIf: on, members: { tools: { name: 'Tools', as: 'bar', members: { 'data.size': num('Size') } } } } }, { on: false }, { markHidden: true });
    expect(screen.getAllByText('hidden')).toHaveLength(1);
  });
});
