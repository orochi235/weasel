import { act, renderHook } from '@testing-library/react';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RUN_ACTIONS, usePipelineRun } from './pipelineRun';
import { reportFailure } from '../reportFailure';

const image = { state: { playing: false }, play: vi.fn(() => { image.state.playing = true; }), pause: vi.fn(), reset: vi.fn(), run: vi.fn(), step: vi.fn(), setSources: vi.fn(), idle: vi.fn(async () => {}) };
const audio = { state: { playing: false }, play: vi.fn(() => Promise.reject(new Error('the context cannot start'))), pause: vi.fn(), reset: vi.fn() };
const failed = vi.fn();

vi.mock('@weasel-js/diagram/effect', async (original) => ({
  ...(await original<object>()),
  useEffectRunner: () => ({ runner: image, run: undefined }),
  testCard: () => ({ close: () => {} }),
}));
vi.mock('./pipelineAudio', async (original) => ({
  ...(await original<object>()),
  usePipelineAudio: () => ({ run: undefined, runner: audio, wake: () => audio, chooseSource: async () => {} }),
}));
vi.mock('../reportFailure', () => ({ reportFailure: vi.fn(() => failed) }));

const wrapper = ({ children }: { children: ReactNode }) => <ActionsProvider>{children}</ActionsProvider>;
const enabled = (a: Action | undefined) => (a?.enabled === undefined ? true : a.enabled({} as never));

describe('Play', () => {
  it('stays enabled for the audio half of a mixed pipeline when only its image half started, and reports the failure', async () => {
    const mixed = {
      stages: [{ id: 'blur', title: 'Blur', type: 'image.blur' }, { id: 'gain', title: 'Gain', type: 'audio.gain' }],
      wires: [],
    };
    const { result } = renderHook(() => {
      usePipelineRun(mixed);
      return useActionsRegistry()!;
    }, { wrapper });
    const play = () => result.current.list().find((a) => a.id === RUN_ACTIONS.play);
    await act(async () => { const a = play(); if (a?.invoker?.timing !== 'immediate') throw new Error('Play is not immediate'); a.invoker.run({} as never); await Promise.resolve(); });
    expect(image.play).toHaveBeenCalledTimes(1);
    expect(reportFailure).toHaveBeenCalledWith('Could not play the audio');
    expect(failed).toHaveBeenCalled();
    expect(enabled(play())).toBe(true);
    await act(async () => { const a = play(); if (a?.invoker?.timing !== 'immediate') throw new Error('Play is not immediate'); a.invoker.run({} as never); await Promise.resolve(); });
    expect(image.play).toHaveBeenCalledTimes(1);
    expect(audio.play).toHaveBeenCalledTimes(2);
  });
});
