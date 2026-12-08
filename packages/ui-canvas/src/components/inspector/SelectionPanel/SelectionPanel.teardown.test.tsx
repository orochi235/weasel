import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { asNodeId } from '@weasel-js/core';
import { KitSettingsProvider } from '@weasel-js/react';
import { SelectionPanel } from './SelectionPanel';
import { makeScene, properties, routing, selectionOf, type Data } from '../../../testing/rectScene';

describe('SelectionPanel closed mid-edit', () => {
  it('puts back what a live-typed draft wrote, with no undo step', () => {
    const scene = makeScene();
    const { unmount } = render(
      <KitSettingsProvider value={{ params: { panel: { settles: { string: false } } } }}>
        <SelectionPanel scene={scene} selection={selectionOf(['a'])} properties={properties} routing={routing} />
      </KitSettingsProvider>,
    );
    const label = (): string | undefined => (scene.get(asNodeId('a')) as { data: Data }).data.label;
    const before = scene.historyEntries().length;
    const field = screen.getByLabelText('Label');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'world' } });
    expect(label()).toBe('world');
    unmount();
    expect(label()).toBe('hello');
    expect(scene.historyEntries()).toHaveLength(before);
  });
});
