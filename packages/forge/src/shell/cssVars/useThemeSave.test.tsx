import { act, renderHook } from '@testing-library/react';
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import type { PutResult, ThemeApi } from '@weasel-js/theme/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CssOverrides } from './overrides';
import { forgetSaves } from './saveRecords';
import { chainOf, DEFAULT_THEME, forgetWritten, type ShownTheme, useTrialTheme } from './trialTheme';
import { scaleValuesFor } from './themeScales';
import { editsIn, useThemeSave } from './useThemeSave';
import type { VarsHistory } from './varsHistory';
import type { VarsState } from './varsState';

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const saved = (more: Partial<Extract<PutResult, { status: 'saved' }>> = {}): PutResult => ({
  status: 'saved',
  hash: 'h2',
  issues: [],
  regenerated: true,
  problems: [],
  ...more,
});

/**
 * A theme store holding the built weasel definition, which keeps what a save writes and answers PUT with `answer`.
 * `replace` puts another definition in the file, as something other than this page does.
 */
function store(answer: () => PutResult) {
  let file = weasel;
  let hash = 'h1';
  const puts: ThemeDefinition[] = [];
  const api: ThemeApi = {
    list: async () => [],
    get: async (name) => ({ name, hash, emits: true, definition: file }),
    put: async (_name, definition) => {
      puts.push(definition);
      const result = answer();
      if (result.status === 'saved') [file, hash] = [definition, result.hash];
      return result;
    },
  };
  return { api, puts, replace: (definition: ThemeDefinition) => ([file, hash] = [definition, 'elsewhere']) };
}

function fakeHistory(overrides: CssOverrides): VarsHistory & { settle: ReturnType<typeof vi.fn<VarsHistory['settle']>> } {
  let now: VarsState = { overrides, scales: {} };
  return {
    committed: () => now,
    commit: vi.fn(),
    preview: vi.fn(),
    cancel: vi.fn(),
    step: vi.fn(),
    canUndo: false,
    canRedo: false,
    settle: vi.fn<VarsHistory['settle']>((_before, clean) => {
      now = clean(now);
    }),
  };
}

function mount(api: ThemeApi, overrides: CssOverrides, history = fakeHistory(overrides), theme = DEFAULT_THEME) {
  const { result } = renderHook(() => useThemeSave({ theme: useTrialTheme(theme, {}), themeApi: api, history }));
  const save = () => act(() => result.current.save());
  return { result, history, save };
}

afterEach(() => {
  forgetWritten();
  forgetSaves();
});

describe('useThemeSave', () => {
  it('keeps the edits, and lets a later save through, when the tokens were not regenerated', async () => {
    let answer = saved({ regenerated: false, problems: ['tsc failed'] });
    const { api, puts } = store(() => answer);
    const { result, history, save } = mount(api, { '--wzl-gray-50': '#123456' });

    await save();
    expect(result.current.notice).toEqual({ outcome: 'error', text: expect.stringContaining('not regenerated: tsc failed') });
    expect(history.settle).not.toHaveBeenCalled();
    expect(result.current.pending).toBe(true);

    answer = saved();
    await save();
    expect(puts).toHaveLength(2);
    expect(result.current.notice).toEqual({ outcome: 'saved', text: 'Saved to the weasel theme.' });
    expect(history.settle).toHaveBeenCalledOnce();
  });

  it('refuses a file put back since to what it held before this page saved into it', async () => {
    const { api, puts, replace } = store(saved);
    await mount(api, { '--wzl-gray-50': '#123456' }).save();
    replace(weasel);
    const { result, save } = mount(api, { '--wzl-gray-100': '#654321' });
    await save();
    expect(puts).toHaveLength(1);
    expect(result.current.notice).toEqual({ outcome: 'error', text: expect.stringContaining('has changed since this page loaded') });
  });

  it('saves into a theme only the theme store has, keeping the edits its ungenerated tokens do not show', async () => {
    const win: ThemeDefinition = { name: 'win', extends: 'weasel', pins: { surface: { by: 'mode', dark: '#2a2a2a', light: '#c0c0c0' } } };
    const { api, puts, replace } = store(() => saved({ regenerated: false }));
    replace(win);
    const listing: ThemeApi = { ...api, list: async () => [{ name: 'win', hash: 'h1', emits: false, definition: win }] };
    const overrides = { '--wzl-surface': '#111111' };
    const history = fakeHistory(overrides);
    const { result } = renderHook(() =>
      useThemeSave({ theme: useTrialTheme('win', {}, listing), themeApi: listing, history }),
    );
    expect(result.current.unsavable).toBe(true);
    await act(async () => {});
    expect(result.current).toMatchObject({ unsavable: false, pending: true });
    await act(() => result.current.save());
    expect(puts).toEqual([{ ...win, pins: { surface: { by: 'mode', dark: '#111111', light: '#c0c0c0' } } }]);
    expect(history.settle).not.toHaveBeenCalled();
    expect(result.current.notice).toEqual({
      outcome: 'saved',
      text: 'Saved to the win theme. The edits stay in the trial, since this theme’s tokens are not generated.',
    });
    expect(result.current.pending).toBe(true);
    await act(() => result.current.save());
    expect(puts).toHaveLength(2);
    expect(result.current.notice?.outcome).toBe('saved');
  });

  it('says the dev server did not answer only when the request never reached it', async () => {
    const { api } = store(saved);
    const { result, save } = mount({ ...api, get: () => Promise.reject(new TypeError('Failed to fetch')) }, { '--wzl-gray-50': '#123456' });
    await save();
    expect(result.current.notice?.text).toBe("Saving needs forge's dev server, which did not answer: Failed to fetch");
  });

  it('reports a store that answered with an error as that error', async () => {
    const { api } = store(saved);
    const { result, save } = mount(
      { ...api, get: () => Promise.reject(new Error('500 Internal Server Error')) },
      { '--wzl-gray-50': '#123456' },
    );
    await save();
    expect(result.current.notice).toEqual({
      outcome: 'error',
      text: "forge's dev server could not read the weasel theme: 500 Internal Server Error",
    });
  });

  it('reports a save that wrote the file but could not clear the trial as saved', async () => {
    const { api, puts } = store(saved);
    const history = fakeHistory({ '--wzl-gray-50': '#123456' });
    history.settle.mockImplementation(() => {
      throw new Error('boom');
    });
    const { result, save } = mount(api, { '--wzl-gray-50': '#123456' }, history);
    await save();
    expect(puts).toHaveLength(1);
    expect(result.current.notice).toEqual({
      outcome: 'error',
      text: 'Saved to the weasel theme, but the trial’s edits could not be cleared: boom',
    });
  });

  it('leaves a token whose field was emptied out of the save', async () => {
    const { api, puts } = store(saved);
    expect(mount(api, { '--wzl-gray-50': '' }).result.current.pending).toBe(false);

    const { save } = mount(api, { '--wzl-gray-50': '', '--wzl-surface-sunken': '#101010' });
    await save();
    expect(puts[0]?.pins?.['gray-50']).toEqual(weasel.pins?.['gray-50']);
  });
});

describe('what a save leaves out', () => {
  const selection = { mode: 'dark', density: 'comfortable' };
  const factors = weasel.scales?.['font-size']?.factors as number[];
  const generatedBy = (edit: { base: number; rule: object }) =>
    Object.fromEntries(scaleValuesFor('font', { tokens: [], ...edit } as never) ?? []);

  it('leaves out a value the trial does not take, with its reason, and saves the rest', () => {
    const sorted = editsIn({ overrides: { '--wzl-gray-50': '#ff0000;', '--wzl-danger': 'rgb(1, 2, 3', '--wzl-surface-sunken': '#101010', '--wzl-accent-strong': '{accent}' }, scales: {} }, { chain: chainOf(weasel, () => undefined), selection });
    expect(sorted.tokens).toEqual({ 'surface-sunken': '#101010' });
    expect(sorted.leftOut).toEqual([{ names: ['--wzl-gray-50', '--wzl-danger', '--wzl-accent-strong'], reason: expect.stringContaining('does not take') }]);
  });

  it('names a token the theme has no place for, with the reason the definition gave', () => {
    const sorted = editsIn({ overrides: { '--wzl-bevel-raised': 'none' }, scales: {} }, { chain: chainOf(weasel, () => undefined), selection });
    expect(sorted.tokens).toEqual({});
    expect(sorted.leftOut).toEqual([{ names: ['--wzl-bevel-raised'], reason: 'the theme defines no token "bevel-raised"' }]);
  });

  it('leaves out a scale edit the definition refuses, with its steps, and still saves a token edit', () => {
    const edit = { base: 14, rule: { kind: 'ratio' as const, ratio: 1.2 } };
    const overrides = { ...generatedBy(edit), '--wzl-danger': '#123456' };
    const sorted = editsIn({ overrides, scales: { font: { tokens: Object.keys(generatedBy(edit)), ...edit } } }, { chain: chainOf(weasel, () => undefined), selection });
    expect(sorted.scales).toEqual([]);
    expect(sorted.tokens).toEqual({ danger: '#123456' });
    expect(sorted.leftOut).toHaveLength(1);
    expect(sorted.leftOut[0]!.names[0]).toBe('font-size scale');
    expect(sorted.leftOut[0]!.names.slice(1).sort()).toEqual(Object.keys(generatedBy(edit)).sort());
  });

  it('never pins the generated steps of a scale with a step reset, and says why', () => {
    const edit = { base: 20, rule: { kind: 'factors' as const, factors } };
    const [reset, ...rest] = Object.entries(generatedBy(edit));
    const sorted = editsIn({ overrides: Object.fromEntries(rest), scales: { font: { tokens: Object.keys(generatedBy(edit)), ...edit } } }, { chain: chainOf(weasel, () => undefined), selection });
    expect(sorted.tokens).toEqual({});
    expect(sorted.scales).toEqual([]);
    expect(sorted.leftOut).toEqual([{ names: ['font-size scale', ...rest.map(([name]) => name)], reason: expect.stringContaining('reset or emptied') }]);
    expect(reset).toBeDefined();
  });

  /** weasel's steps for both of its scales, with seeds, pins, and bases of the test's own. */
  const themed = (more: Partial<ThemeDefinition>) =>
    chainOf({ name: 't', axes: weasel.axes, scales: { 'font-size': { steps: weasel.scales!['font-size']!.steps, base: 8, step: 1 }, space: { ...weasel.scales!.space!, base: 2 } }, ...more } as ThemeDefinition, () => undefined);
  /** The state of a trial with each group's scale edited to a base, stepping by 1. */
  const scaledTo = (bases: Record<string, number>, theme: ShownTheme): VarsState => {
    const made = Object.entries(bases).map(([group, base]) => {
      const values = scaleValuesFor(group, { tokens: [], base, rule: { kind: 'step', step: 1 } }, theme)!;
      return { group, values, edit: { tokens: values.map(([name]) => name), base, rule: { kind: 'step' as const, step: 1 } } };
    });
    return { overrides: Object.fromEntries(made.flatMap(({ values }) => values)), scales: Object.fromEntries(made.map(({ group, edit }) => [group, edit])) };
  };

  it('leaves out the second of two scales that would give one seed two values, and saves the first', () => {
    const steps = (of: string) => weasel.scales![of]!.steps;
    const chain = themed({ seeds: { b: 4 }, scales: { 'font-size': { steps: steps('font-size'), base: '{seeds.b}', step: 1 }, space: { steps: steps('space'), base: '{seeds.b}', step: 1 } } });
    const sorted = editsIn(scaledTo({ font: 5, space: 6 }, { chain, selection }), { chain, selection });
    expect(sorted.scales.map(({ name }) => name)).toEqual(['font-size']);
    expect(sorted.leftOut).toEqual([{ names: expect.arrayContaining(['space scale', '--wzl-space-1']), reason: 'seeds.b would need to be both 5 and 6' }]);
    expect(sorted.definition?.seeds).toEqual({ b: 5 });
  });

  it('leaves out a scale with a pinned step it cannot unpin where the mode is not known, and saves a token', () => {
    const chain = themed({ pins: { 'space-2': { by: 'mode', dark: '9px', light: '8px' }, danger: '#ff0000' } });
    const unknown = { chain, selection: { density: 'comfortable' } };
    const { overrides, scales } = scaledTo({ space: 6 }, unknown);
    const sorted = editsIn({ overrides: { ...overrides, '--wzl-danger': '#123456' }, scales }, unknown);
    expect(sorted.scales).toEqual([]);
    expect(sorted.leftOut).toEqual([{ names: expect.arrayContaining(['space scale']), reason: expect.stringContaining('pins.space-2 differs by mode') }]);
    expect(sorted.tokens).toEqual({ danger: '#123456' });
    expect(sorted.definition?.pins).toEqual({ 'space-2': chain.definition.pins!['space-2'], danger: '#123456' });
  });

  it('offers no save for edits with no place, names them, and does not claim them in a saved notice', async () => {
    const { api, puts } = store(saved);
    expect(mount(api, { '--wzl-bevel-raised': 'none' }).result.current).toMatchObject({ pending: false, leftOut: [{ names: ['--wzl-bevel-raised'] }] });
    const { result, save } = mount(api, { '--wzl-bevel-raised': 'none', '--wzl-gray-50': '#123456' });
    await save();
    expect(puts).toHaveLength(1);
    expect(result.current.notice).toEqual({ outcome: 'saved', text: 'Saved to the weasel theme, except the edits listed.' });
  });
});

describe('a save notice', () => {
  /** A history whose committed state a test can move, as an undo or a further edit does. */
  function movable(overrides: CssOverrides) {
    const history = fakeHistory(overrides);
    let now: VarsState = { overrides, scales: {} };
    history.committed = () => now;
    history.settle.mockImplementation((_before, clean) => {
      now = clean(now);
    });
    return { history, move: (next: CssOverrides) => (now = { overrides: next, scales: {} }) };
  }

  function mountMovable(api: ThemeApi, overrides: CssOverrides) {
    const { history, move } = movable(overrides);
    const hook = renderHook(({ theme, density = 'comfortable' }: { theme: string; density?: string }) =>
      useThemeSave({ theme: useTrialTheme(theme, { density }), themeApi: api, history, trialId: 'n1' }),
      { initialProps: { theme: DEFAULT_THEME } as { theme: string; density?: string } },
    );
    return { ...hook, move, save: () => act(() => hook.result.current.save()) };
  }

  it('goes once the edit a failed save was about is undone', async () => {
    const { api } = store(() => ({ status: 'conflict', hash: 'h9' }));
    const { result, rerender, move, save } = mountMovable(api, { '--wzl-gray-50': '#123456' });
    await save();
    expect(result.current.notice?.outcome).toBe('error');
    move({});
    rerender({ theme: DEFAULT_THEME });
    expect(result.current.notice).toBeNull();
  });

  it('goes with a further edit after a successful save', async () => {
    const { api } = store(saved);
    const { result, rerender, move, save } = mountMovable(api, { '--wzl-gray-50': '#123456' });
    await save();
    expect(result.current.notice).toEqual({ outcome: 'saved', text: 'Saved to the weasel theme.' });
    rerender({ theme: DEFAULT_THEME });
    expect(result.current.notice?.outcome).toBe('saved');
    move({ '--wzl-gray-50': '#654321' });
    rerender({ theme: DEFAULT_THEME });
    expect(result.current.notice).toBeNull();
  });

  it('goes when the trial moves to another theme', async () => {
    const { api } = store(saved);
    const { result, rerender, save } = mountMovable(api, { '--wzl-gray-50': '#123456' });
    await save();
    expect(result.current.notice?.outcome).toBe('saved');
    rerender({ theme: 'unfiled' });
    expect(result.current.notice).toBeNull();
  });

  it('of a failed save goes while the trial shows other axis values, and comes back with the ones it was about', async () => {
    const { api } = store(() => ({ status: 'conflict', hash: 'h9' }));
    const { result, rerender, save } = mountMovable(api, { '--wzl-gray-50': '#123456' });
    await save();
    rerender({ theme: DEFAULT_THEME, density: 'compact' });
    expect(result.current.notice).toBeNull();
    rerender({ theme: DEFAULT_THEME });
    expect(result.current.notice?.outcome).toBe('error');
  });

  it('of a failed save is not about an edit made while it was in flight', async () => {
    const { api } = store(() => ({ status: 'conflict', hash: 'h9' }));
    let release = () => {};
    const held: ThemeApi = {
      ...api,
      put: async (...args) => {
        await new Promise<void>((resolve) => (release = resolve));
        return api.put(...args);
      },
    };
    const { result, rerender, move } = mountMovable(held, { '--wzl-gray-50': '#123456' });
    let saving = Promise.resolve();
    await act(async () => {
      saving = result.current.save();
    });
    move({ '--wzl-gray-50': '#654321' });
    rerender({ theme: DEFAULT_THEME });
    await act(async () => {
      release();
      await saving;
    });
    expect(result.current).toMatchObject({ saving: false, notice: null, pending: true });
  });
});
