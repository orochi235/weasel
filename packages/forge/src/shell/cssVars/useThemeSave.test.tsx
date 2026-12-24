import { act, renderHook } from '@testing-library/react';
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import type { PutResult, ThemeApi } from '@weasel-js/theme/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CssOverrides } from './overrides';
import { DEFAULT_THEME, forgetWritten, useTrialTheme } from './trialTheme';
import { useThemeSave } from './useThemeSave';
import type { VarsHistory, VarsState } from './varsHistory';

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const saved = (more: Partial<Extract<PutResult, { status: 'saved' }>> = {}): PutResult => ({
  status: 'saved',
  hash: 'h2',
  issues: [],
  regenerated: true,
  problems: [],
  ...more,
});

/** A theme store holding the built weasel definition, which keeps what a save writes and answers PUT with `answer`. */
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
  return { api, puts };
}

function fakeHistory(overrides: CssOverrides): VarsHistory & { reset: ReturnType<typeof vi.fn> } {
  let now: VarsState = { overrides, scales: {} };
  return {
    current: () => now,
    commit: vi.fn(),
    preview: vi.fn(),
    cancel: vi.fn(),
    step: vi.fn(),
    canUndo: false,
    canRedo: false,
    reset: vi.fn((next: VarsState) => {
      now = next;
    }),
  };
}

function mount(api: ThemeApi, overrides: CssOverrides, history = fakeHistory(overrides), theme = DEFAULT_THEME) {
  const { result } = renderHook(() => useThemeSave({ theme: useTrialTheme(theme, {}), themeApi: api, scales: [], overrides, history }));
  const save = () => act(() => result.current.save());
  return { result, history, save };
}

afterEach(forgetWritten);

describe('useThemeSave', () => {
  it('keeps the edits, and lets a later save through, when the tokens were not regenerated', async () => {
    let answer = saved({ regenerated: false, problems: ['tsc failed'] });
    const { api, puts } = store(() => answer);
    const { result, history, save } = mount(api, { '--wzl-gray-50': '#123456' });

    await save();
    expect(result.current.notice).toEqual({ outcome: 'error', text: expect.stringContaining('not regenerated: tsc failed') });
    expect(history.reset).not.toHaveBeenCalled();
    expect(result.current.pending).toBe(true);

    answer = saved();
    await save();
    expect(puts).toHaveLength(2);
    expect(result.current.notice).toEqual({ outcome: 'saved', text: 'Saved to themes/weasel.json.' });
    expect(history.reset).toHaveBeenCalledOnce();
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
      text: "forge's dev server could not read themes/weasel.json: 500 Internal Server Error",
    });
  });

  it('reports a save that wrote the file but could not clear the trial as saved', async () => {
    const { api, puts } = store(saved);
    const history = fakeHistory({ '--wzl-gray-50': '#123456' });
    history.reset.mockImplementation(() => {
      throw new Error('boom');
    });
    const { result, save } = mount(api, { '--wzl-gray-50': '#123456' }, history);
    await save();
    expect(puts).toHaveLength(1);
    expect(result.current.notice).toEqual({
      outcome: 'error',
      text: 'Saved to themes/weasel.json, but the trial’s edits could not be cleared: boom',
    });
  });

  it('leaves a token whose field was emptied out of the save', async () => {
    const { api, puts } = store(saved);
    expect(mount(api, { '--wzl-gray-50': '' }).result.current.pending).toBe(false);

    const { save } = mount(api, { '--wzl-gray-50': '', '--wzl-surface-sunken': '#101010' });
    await save();
    expect(puts[0]?.pins?.['gray-50']).toEqual(weasel.pins?.['gray-50']);
  });

  it('keeps an edit made while the save was out as one step back to the saved state', async () => {
    let now: VarsState = { overrides: { '--wzl-gray-50': '#123456' }, scales: {} };
    const history = {
      ...fakeHistory({}),
      current: () => now,
      reset: vi.fn((next: VarsState) => {
        now = next;
      }),
    };
    const { api } = store(() => {
      now = { overrides: { ...now.overrides, '--wzl-gray-100': '#abcdef' }, scales: {} };
      return saved();
    });
    const { save } = mount(api, { '--wzl-gray-50': '#123456' }, history);
    await save();
    expect(history.reset).toHaveBeenCalledWith(
      { overrides: { '--wzl-gray-100': '#abcdef' }, scales: {} },
      { overrides: {}, scales: {} },
    );
    expect(now).toEqual({ overrides: { '--wzl-gray-100': '#abcdef' }, scales: {} });
  });
});
