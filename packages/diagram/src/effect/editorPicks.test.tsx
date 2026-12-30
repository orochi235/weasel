import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { EditorScene } from './editorMapping';
import { useEditorPicks } from './editorPicks';

const built = {
  color: () => '#000',
  scene: {},
  data: { nodes: [], edges: [{ id: 'w1', from: 's1', to: 's2' }] },
  stageOf: (id: string) => (id === 's1' ? id : undefined),
  clusterOf: () => undefined,
  wireOf: (id: string) => (id === 'w1' ? id : undefined),
} satisfies EditorScene;

describe('useEditorPicks', () => {
  it('forgets a picked wire once a controlled selection shows a stage', () => {
    const { result, rerender } = renderHook(
      ({ selected }: { selected: string | null }) => useEditorPicks(built, { selected }),
      { initialProps: { selected: null as string | null } },
    );
    act(() => result.current.pick('w1'));
    rerender({ selected: null });
    expect(result.current.shown).toBe('w1');
    rerender({ selected: 's1' });
    expect(result.current.shown).toBe('s1');
    rerender({ selected: null });
    expect(result.current.shown).toBeNull();
  });
});

it.each([undefined, null])('follows the picked id-less wire after its index changes with selection %s', (selected) => {
  const first = { id: '~wire:0', from: 's1', to: 'a' };
  const picked = { id: '~wire:1', from: 's1', to: 'b' };
  const third = { id: '~wire:2', from: 's1', to: 'c' };
  const scene = (edges: EditorScene['data']['edges']): EditorScene => ({
    ...built, data: { ...built.data, edges }, wireOf: (id) => edges.some((e) => e.id === id) ? id : undefined,
  });
  const { result, rerender } = renderHook(
    (drawing: EditorScene) => useEditorPicks(drawing, { selected }),
    { initialProps: scene([first, picked, third]) },
  );
  act(() => result.current.pick(picked.id));
  rerender(scene([{ ...picked, id: first.id }, { ...third, id: picked.id }]));
  expect(result.current.shown).toEqual(selected === undefined ? [first.id] : first.id);
});
