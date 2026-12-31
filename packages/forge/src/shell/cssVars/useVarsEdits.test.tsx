import { createMemoryAdapter, Persistence, TrialIdContext } from '@weasel-js/labkit';
import { KitSettingsProvider } from '@weasel-js/react';
import { act, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { THEME_SOURCES } from '@weasel-js/theme';
import { scaleValuesFor } from './themeScales';
import { useCssOverrides } from './useCssOverrides';
import { useVarsEdits, type VarsEdits } from './useVarsEdits';
import type { VarsState } from './varsState';

/** A theme with no definition, whose scales are taken to be weasel's. */
const THEME = { chain: undefined, selection: {} };
const factors = THEME_SOURCES.weasel?.scales?.['font-size']?.factors as number[];
const fontScale = { tokens: [], base: 20, rule: { kind: 'factors' as const, factors } };
const fontSteps = (scaleValuesFor('font', fontScale) ?? []).map(([name]) => name);

/** Renders `count` panels' edits on one trial and one store, as tabs showing the same trial do. */
async function mount(count: number, settings: { history?: { coalesceMs: number } } = {}) {
  const edits: VarsEdits[] = [];
  function Probe({ at }: { at: number }) {
    edits[at] = useVarsEdits(THEME);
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
    edits[at] = useVarsEdits(THEME);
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
  it('hands out the same callbacks after an edit, a preview, and an undo', async () => {
    const edits = await mount(1);
    const callbacks = () => {
      const { write, editScale, previewWrite, previewScale, cancelPreview } = edits[0]!;
      return { write, editScale, previewWrite, previewScale, cancelPreview };
    };
    const first = callbacks();
    const changed = () => Object.entries(callbacks()).flatMap(([name, callback]) => (callback === first[name as keyof typeof first] ? [] : [name]));
    act(() => edits[0]!.write([{ name: '--wzl-a', value: 'red' }]));
    expect(edits[0]!.history.canUndo).toBe(true);
    expect(changed()).toEqual([]);
    act(() => edits[0]!.previewScale('font', fontScale));
    expect(edits[0]!.edited).toHaveProperty('font');
    expect(changed()).toEqual([]);
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.history.canRedo).toBe(true);
    expect(changed()).toEqual([]);
  });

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

  it('ends a batch that changes one variable twice at its last change, a reset too', async () => {
    const edits = await mount(1);
    act(() => edits[0]!.write([{ name: '--wzl-a', value: '8px' }, { name: '--wzl-a', value: null }]));
    expect(edits[0]!.overrides).toEqual({});
    act(() => edits[0]!.write([{ name: '--wzl-a', value: null }, { name: '--wzl-a', value: '8px' }]));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '8px' });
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
      edits[at] = useVarsEdits(THEME);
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

    const now = gone.committed();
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

describe('a commit during another gesture', () => {
  /** `--wzl-a` dragged from 1px to 20px, and `--wzl-b` committed while the drag is held. */
  async function committedMidDrag() {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.write([{ name: '--wzl-a', value: '1px' }]));
    await act(async () => {});
    act(() => edits[0]!.previewWrite([{ name: '--wzl-a', value: '20px' }]));
    await act(async () => {});
    act(() => edits[0]!.write([{ name: '--wzl-b', value: 'red' }]));
    await act(async () => {});
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '20px', '--wzl-b': 'red' });
    return edits;
  }

  it('leaves the drag open, so a cancel puts its token back and keeps the commit', async () => {
    const edits = await committedMidDrag();
    // A slider previews its start again before it cancels.
    act(() => {
      edits[0]!.previewWrite([{ name: '--wzl-a', value: '1px' }]);
      edits[0]!.cancelPreview();
    });
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '1px', '--wzl-b': 'red' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '1px' });
  });

  it('undoes a released drag to where it began, then the commit', async () => {
    const edits = await committedMidDrag();
    act(() => edits[0]!.write([{ name: '--wzl-a', value: '30px' }]));
    await act(async () => {});
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '30px', '--wzl-b': 'red' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '1px', '--wzl-b': 'red' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '1px' });
  });

  it('counts a scale\'s steps as its tokens', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.previewScale('font', fontScale));
    await act(async () => {});
    // A step of the scale being dragged is that drag's own release.
    act(() => edits[0]!.write([{ name: fontSteps[0]!, value: '9px' }]));
    await act(async () => {});
    act(() => edits[0]!.cancelPreview());
    expect(Object.keys(edits[0]!.overrides).sort()).toEqual([...fontSteps].sort());
    expect(edits[0]!.overrides[fontSteps[0]!]).toBe('9px');
  });
});

describe('a commit that changes nothing', () => {
  it('records no step and keeps the redo steps', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.write([{ name: '--wzl-a', value: '6px' }]));
    await act(async () => {});
    act(() => edits[0]!.write([{ name: '--wzl-b', value: 'red' }]));
    await act(async () => {});
    act(() => edits[0]!.history.step('undo'));
    act(() => edits[0]!.write([{ name: '--wzl-a', value: '6px' }]));
    expect(edits[0]!.history.canRedo).toBe(true);
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
  });

  /** `--wzl-a` at 12px, a step nothing later merges into, with a coalesce window that stays open. */
  async function atTwelve() {
    const edits = await mount(1, { history: { coalesceMs: 60_000 } });
    const write = (name: string, value: string) => act(async () => edits[0]!.write([{ name, value }]));
    await write('--wzl-a', '12px');
    act(() => edits[0]!.history.step('undo'));
    act(() => edits[0]!.history.step('redo'));
    return { edits, write };
  }

  it('leaves no step for an edit changed back within the coalesce window, and starts a new one after it', async () => {
    const { edits, write } = await atTwelve();
    await write('--wzl-b', 'red');
    await write('--wzl-b', 'blue');
    act(() => edits[0]!.history.step('undo'));
    await write('--wzl-a', '13px');
    await write('--wzl-a', '12px');
    expect(edits[0]!.history.canRedo).toBe(false);
    await write('--wzl-a', '14px');
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '12px' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
    expect(edits[0]!.history.canUndo).toBe(false);
  });

  it('leaves no step for commits in one tick that end where they began', async () => {
    const { edits } = await atTwelve();
    await act(async () => {
      edits[0]!.write([{ name: '--wzl-a', value: '13px' }]);
      edits[0]!.write([{ name: '--wzl-a', value: '12px' }]);
    });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
  });

  it('leaves no step for an edit changed back beside an open drag, which stays open', async () => {
    const { edits, write } = await atTwelve();
    await act(async () => edits[0]!.previewWrite([{ name: '--wzl-c', value: '1px' }]));
    await write('--wzl-b', 'red');
    await act(async () => edits[0]!.write([{ name: '--wzl-b', value: null }]));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '12px', '--wzl-c': '1px' });
    act(() => edits[0]!.cancelPreview());
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '12px' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
  });

  it('lets go of a drag released where it began, with no step', async () => {
    const edits = await mount(1, { history: { coalesceMs: 0 } });
    act(() => edits[0]!.write([{ name: '--wzl-a', value: '6px' }]));
    await act(async () => {});
    act(() => edits[0]!.previewWrite([{ name: '--wzl-a', value: '9px' }]));
    await act(async () => {});
    act(() => edits[0]!.write([{ name: '--wzl-a', value: '6px' }]));
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': '6px' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[0]!.overrides).toEqual({});
    expect(edits[0]!.history.canUndo).toBe(false);
  });
});

describe('two views of one trial', () => {
  const twoViews = () => mount(2, { history: { coalesceMs: 0 } });

  for (const [dragging, committing] of [[0, 1], [1, 0]] as const) {
    it(`keeps a commit in view ${committing} when the drag held in view ${dragging} is canceled, and out of its step`, async () => {
      const edits = await twoViews();
      act(() => edits[dragging]!.previewWrite([{ name: '--wzl-a', value: '20px' }]));
      await act(async () => {});
      expect(edits[committing]!.overrides).toEqual({ '--wzl-a': '20px' });
      expect(edits[committing]!.history.committed().overrides).toEqual({});
      act(() => edits[committing]!.write([{ name: '--wzl-b', value: 'red' }]));
      await act(async () => {});
      expect(edits[dragging]!.overrides).toEqual({ '--wzl-a': '20px', '--wzl-b': 'red' });

      act(() => edits[dragging]!.cancelPreview());
      expect(edits[committing]!.overrides).toEqual({ '--wzl-b': 'red' });
      act(() => edits[dragging]!.history.step('undo'));
      expect(edits[committing]!.overrides).toEqual({});
      expect(edits[committing]!.history.canUndo).toBe(false);
    });

    it(`leaves the drag held in view ${dragging} open when view ${committing} cancels, steps, or commits the same variable`, async () => {
      const edits = await twoViews();
      act(() => edits[dragging]!.previewWrite([{ name: '--wzl-a', value: '20px' }]));
      await act(async () => {});
      act(() => edits[committing]!.cancelPreview());
      expect(edits[dragging]!.overrides).toEqual({ '--wzl-a': '20px' });
      act(() => edits[committing]!.write([{ name: '--wzl-a', value: '5px' }]));
      await act(async () => {});
      expect(edits[dragging]!.overrides).toEqual({ '--wzl-a': '20px' });
      act(() => edits[committing]!.history.step('undo'));
      expect(edits[dragging]!.overrides).toEqual({ '--wzl-a': '20px' });
      act(() => edits[committing]!.history.step('redo'));
      act(() => edits[dragging]!.cancelPreview());
      expect(edits[committing]!.overrides).toEqual({ '--wzl-a': '5px' });
    });
  }

  it('keeps edits both make in one tick, and undoes them', async () => {
    const edits = await twoViews();
    act(() => {
      edits[0]!.write([{ name: '--wzl-a', value: 'red' }]);
      edits[1]!.write([{ name: '--wzl-b', value: 'blue' }]);
    });
    expect(edits[0]!.overrides).toEqual({ '--wzl-a': 'red', '--wzl-b': 'blue' });
    act(() => edits[0]!.history.step('undo'));
    expect(edits[1]!.overrides).toEqual({});
    expect(edits[1]!.history.canUndo).toBe(false);
  });
});

describe('a drag nobody ends', () => {
  /** A view of trial `t1` over `storage`, the overrides its trial shows beside it, and what hides or closes them. */
  async function open(storage: ReturnType<typeof createMemoryAdapter>) {
    const seen: { edits?: VarsEdits; shown?: unknown } = {};
    function View() {
      seen.edits = useVarsEdits(THEME);
      return null;
    }
    function Trial() {
      seen.shown = useCssOverrides();
      return null;
    }
    const tree = (view: boolean) => (
      <Persistence storageKey="vars-test" storage={storage}>
        <TrialIdContext.Provider value="t1">
          {view ? <View /> : null}
          <Trial />
        </TrialIdContext.Provider>
      </Persistence>
    );
    const { rerender, unmount } = render(tree(true));
    await waitFor(() => expect(seen.edits).toBeDefined());
    return { seen, hide: () => rerender(tree(false)), close: () => act(async () => unmount()) };
  }

  it('shows in the trial while it is held, and goes with its view', async () => {
    const { seen, hide } = await open(createMemoryAdapter());
    act(() => seen.edits!.write([{ name: '--wzl-a', value: '1px' }]));
    act(() => seen.edits!.previewWrite([{ name: '--wzl-a', value: '20px' }]));
    expect(seen.shown).toEqual({ '--wzl-a': '20px' });
    hide();
    expect(seen.shown).toEqual({ '--wzl-a': '1px' });
  });

  it('is not kept for the next page, which has the edits before it and their steps', async () => {
    const storage = createMemoryAdapter();
    const first = await open(storage);
    act(() => first.seen.edits!.write([{ name: '--wzl-a', value: '1px' }]));
    act(() => first.seen.edits!.previewScale('font', fontScale));
    await first.close();
    const { seen } = await open(storage);
    expect(seen.edits!.overrides).toEqual({ '--wzl-a': '1px' });
    expect(seen.edits!.edited).toEqual({});
    act(() => seen.edits!.history.step('undo'));
    expect(seen.shown).toEqual({});
  });
});
