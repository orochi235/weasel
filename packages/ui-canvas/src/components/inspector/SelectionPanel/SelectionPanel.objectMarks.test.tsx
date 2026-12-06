import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf } from '@weasel-js/prefs';
import { SelectionPanel } from './SelectionPanel';

afterEach(cleanup);

const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: () => true }];

describe('SelectionPanel marks on an object leaf\'s paired fields', () => {
  it('marks a pair whose first field draws nothing on the row its second draws', () => {
    const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { o: { a: 1, b: 2 } } });
    const o = { kind: 'object', name: 'O', description: '', default: {}, block: true, children: { a: num('A', { pair: { with: 'data.o.b' } }), b: num('B') } } as PrefLeaf;
    const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'K', members: { 'data.o': o } } }];
    const onMark = vi.fn();
    const view = (marked: readonly string[]) => (
      <SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing}
        renderers={{ 'data.o.a': () => null }} marked={marked} onMark={onMark} />
    );
    const { container, rerender } = render(view(['data.o.b']));
    const selected = () => [...container.querySelectorAll('[data-pref-path][data-selected]')].map((el) => el.getAttribute('data-pref-path'));
    expect(selected()).toEqual(['data.o.a']);
    fireEvent.pointerDown(container.querySelector('[data-pref-path="data.o.a"]')!);
    const [path] = onMark.mock.calls.at(-1)!;
    rerender(view([path as string]));
    expect(selected()).toEqual(['data.o.a']);
  });
});
