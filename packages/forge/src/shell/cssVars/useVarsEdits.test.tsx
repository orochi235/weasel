import { createMemoryAdapter, Persistence, TrialIdContext } from '@weasel-js/labkit';
import { KitSettingsProvider } from '@weasel-js/react';
import { act, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { THEME_SOURCES } from '@weasel-js/theme';
import { scaleValuesFor } from './themeScales';
import { useVarsEdits, type VarsEdits } from './useVarsEdits';
import type { VarsState } from './varsHistory';

const factors = THEME_SOURCES.weasel?.scales?.['font-size']?.factors as number[];
const fontScale = { tokens: [], base: 20, rule: { kind: 'factors' as const, factors } };
const fontSteps = (scaleValuesFor('font', fontScale) ?? []).map(([name]) => name);

/** Renders `count` panels' edits on one trial and one store, as tabs showing the same trial do. */
async function mount(count: number, settings: { history?: { coalesceMs: number } } = {}) {
  const edits: VarsEdits[] = [];
  function Probe({ at }: { at: number }) {
    edits[at] = useVarsEdits();
    return null;
  }
  const wrap = (children: ReactNode) => (
    <KitSettingsProvider value={settings}>
      <Persistence storageKey="vars-test" storage={createMemoryAdapter()}>
        <TrialIdContext.Provider value="t1">{children}</TrialIdContext.Provider>
      </Persistence>
    </KitSettingsProvider>
  );
  render(wrap(Array.from({ length: count }, (_, at) => <Probe key={at} at={at} />)));
  await waitFor(() => expect(edits.length).toBe(count));
  return edits;
}

/** What a save that wrote `names` takes out of a state. */
const without = (...names: string[]) => (state: VarsState): VarsState => ({
  ...state,
  overrides: Object.fromEntries(Object.entries(state.overrides).filter(([name]) => !names.includes(name))),
});

/** One view of trial `t1`, which `show` mounts and unmounts. */
async function mountHidable() {
  const edits: VarsEdits[] = [];
  function Probe({ at }: { at: number }) {
    edits[at] = useVarsEdits();
    return null;
  }
  const storage = createMemoryAdapter();
  const tree = (at: number | null) => (
    <Persistence storageKey="vars-test" storage={storage}>
      <TrialIdContext.Provider value="t1">{at === null ? null : <Probe key={at} at={at} />}</TrialIdContext.Provider>
    </Persistence>
  );
  const { rerender } = render(tree(0));
  await waitFor(() => expect(edits[0]).toBeDefined());
  return { edits, show: (at: number | null) => rerender(tree(at)) };
}

describe('useVarsEdits', () => {
  it('makes commits in one tick one step with coalescing of separate edits turned off', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => {
      edits[0]!.write([{ name: '--wzl-a', value: 'red' }]);
      edits[0]!.write([{ name: '--wzl-b', value: 'blue' }]);
    });
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': 'red', '--wzl-b': 'blue' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
    expect(edits[0]!.history.canUndo).toBe(false);
  });

  it('keeps separate edits apart with coalescing turned off', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'red' }]));
    await act(async () => {});
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'blue' }]));
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': 'red' });
  });

  it('takes up the steps another view of the trial writes, so its own step does not overwrite them', async () => {
    const edits = await mount(2);
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'red' }]));
    await act(async () => {});
    act(() => edits[1]!.write([{ name: '--wzl-b', value: 'blue' }]));
    await act(async () => {});
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': 'red', '--wzl-b': 'blue' });

    act(() => edits[0]!.history.step('undo'));
    expect(edits[1]!.overrides).toEqual({ '--wzl-a': 'red' });
    act(() => edits[1]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
  });

  it('drops a scale edit once none of its steps is overridden', async () => {
    const edits = await mount(1);
    expect(fontSteps.length).toBeGreaterThan(1);
    act(() => edits[0]!.editScale('font', fontScale));
    expect(Object.keys(edits[0]!.edited)).toEqual(['font']);
    for (const name of fontSteps.slice(1)) act(() => edits[0]!.write([{ name: name, value: null }]));
    expect(Object.keys(edits[0]!.edited)).toEqual(['font']);
    act(() => edits[0]!.write([{ name: fontSteps[0]!, value: null }]));
    expect(edits[0]!.edited).toEqual({});
    expect(edits[0]!.overrides).toEqual({});
  });

  it('reaches the trial’s live view from one that unmounted, as a save that lands after a remount does', async () => {
    const edits: VarsEdits[] = [];
    function Probe({ at }: { at: number }) {
      edits[at] = useVarsEdits();
      return null;
    }
    const storage = createMemoryAdapter();
    const wrap = (children: ReactNode) => (
      <Persistence storageKey="vars-test" storage={storage}>
        <TrialIdContext.Provider value="t1">{children}</TrialIdContext.Provider>
      </Persistence>
    );
    const { rerender } = render(wrap(<Probe key="first" at={0} />));
    await waitFor(() => expect(edits[0]).toBeDefined());
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'red' }]));
    await act(async () => {});
    const gone = edits[0]!.history;
    rerender(wrap(null));
    rerender(wrap(<Probe key="second" at={1} />));
    await waitFor(() => expect(edits[1]).toBeDefined());
    act(() => edits[1]!.write([{ name: '--wzl-b', value: 'blue' }]));
    await act(async () => {});

    const now = gone.current();
    expect(now.overrides).toEqual({ '--wzl-a': 'red', '--wzl-b': 'blue' });
    act(() => gone.settle(now, without('--wzl-a')));
    expect(edits[1]!.overrides).toEqual({ '--wzl-b': 'blue' });
  });
});

describe('a save landing once its view is gone', () => {
  it('takes what it wrote out of the trial as it stands, keeping an edit made in a view since hidden too', async () => {
    const { edits, show } = await mountHidable();
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'red' }]));
    await act(async () => {});
    const gone = edits[0]!.history;
    const before = gone.committed();
    show(null);
    show(1);
    act(() => edits[1]!.write([{ name: '--wzl-b', value: 'blue' }]));
    await act(async () => {});
    show(null);

    act(() => gone.settle(before, without('--wzl-a')));
    show(2);
    expect(edits[2]!.overrides).toEqual({ '--wzl-b': 'blue' });
    act(() => edits[2]!.history.step('undo'));
    expect(edits[2]!.overrides).toEqual({});
    expect(edits[2]!.history.canUndo).toBe(false);
  });
});

describe('useVarsEdits previews', () => {
  /** Views of one trial with `--wzl-a` saved while `--wzl-b` was being dragged to blue. */
  async function savedMidDrag() {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'red' }]));
    await act(async () => {});
    const before = edits[0]!.history.committed();
    act(() => edits[0]!.previewWrite([{ name: '--wzl-b', value: 'blue' }]));
    await act(async () => {});
    act(() => edits[0]!.history.settle(before, without('--wzl-a')));
    expect(edits[0]!.overrides).toEqual({ '--wzl-b': 'blue' });
    expect(edits[0]!.history.canUndo).toBe(false);
    return edits;
  }

  it('puts back the state a save left when a drag it landed in is canceled', async () => {
    const edits = await savedMidDrag();
    // A slider previews its start again before it cancels.
    act(() => {
      edits[0]!.previewWrite([{ name: '--wzl-b', value: null }]);
      edits[0]!.cancelPreview();
    });
    expect(edits[0]!.overrides).toEqual({});
    expect(edits[0]!.history.canUndo).toBe(false);
  });

  it('makes a drag a save landed in one step from what the save left', async () => {
    const edits = await savedMidDrag();
    act(() => edits[0]!.write([{ name: '--wzl-b', value: 'green' }]));
    expect(edits[0]!.overrides).toEqual({ '--wzl-b': 'green' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
    expect(edits[0]!.history.canUndo).toBe(false);
  });

  it('keeps what a cancel goes back to through a redo with nothing to redo', async () => {
    const edits = await mount(1);
    act(() => edits[0]!.previewWrite([{ name: '--wzl-a', value: 'blue' }]));
    await act(async () => {});
    act(() => edits[0]!.history.step('redo'));
    act(() => {
      edits[0]!.previewWrite([{ name: '--wzl-a', value: 'red' }]);
      edits[0]!.cancelPreview();
    });
    expect(edits[0]!.overrides).toEqual({});
  });


  it('makes the previews before a commit one step back to where they began', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.previewWrite([{ name: '--wzl-a', value: 'red' }]));
    await act(async () => {});
    act(() => edits[0]!.previewWrite([{ name: '--wzl-a', value: 'blue' }]));
    await act(async () => {});
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': 'blue' });
    expect(edits[0]!.history.canUndo).toBe(false);
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'green' }]));
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
    expect(edits[0]!.history.canUndo).toBe(false);
  });

  it('applies the steps a scale preview carries over the steps it regenerates, in that one preview', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    const [first, ...rest] = fontSteps;
    act(() => edits[0]!.previewScale('font', fontScale, [{ name: first!, value: null }]));
    expect(edits[0]!.overrides[first!]).toBeUndefined();
    for (const name of rest) expect(edits[0]!.overrides[name]).toBeDefined();
    expect(edits[0]!.history.canUndo).toBe(false);
  });

  it('leaves no step for previews that are canceled', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'red' }]));
    await act(async () => {});
    act(() => edits[0]!.previewWrite([{ name: '--wzl-a', value: 'blue' }]));
    await act(async () => {});
    act(() => edits[0]!.cancelPreview());
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': 'red' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
  });
});
