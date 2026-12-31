import { renderHook } from '@testing-library/react';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import type { EditorLook } from '@weasel-js/diagram/effect';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { PIPELINE_PAGE_ACTIONS, usePipelinePageCommands } from './pipelinePages';
import { RUN_ACTIONS, usePipelineRun } from './pipelineRun';
import { emptyPipeline, type PipelineDoc } from './usePipelineDoc';

const wrapper = ({ children }: { children: ReactNode }) => <ActionsProvider>{children}</ActionsProvider>;
const enabled = (a: Action | undefined) => (a?.enabled === undefined ? true : a.enabled({} as never));

describe('pipeline page commands', () => {
  const doc = { ...emptyPipeline(), pages: [{ id: 'page-1', width: 100, height: 100 }] };
  const pipeline: PipelineDoc = {
    doc, committed: doc, change: () => {}, preview: () => {}, cancel: () => {}, undo: () => {}, redo: () => {}, canUndo: false, canRedo: false,
  };

  it('offers Add Page and Delete Page only under the node graph, the one look that draws pages', () => {
    const { result, rerender } = renderHook(({ look }: { look: EditorLook }) => {
      usePipelinePageCommands(pipeline, look);
      return useActionsRegistry()!;
    }, { wrapper, initialProps: { look: 'nodeGraph' } });
    const find = (id: string) => result.current.list().find((a) => a.id === id);
    expect(enabled(find(PIPELINE_PAGE_ACTIONS.add))).toBe(true);
    expect(enabled(find(PIPELINE_PAGE_ACTIONS.remove))).toBe(true);
    for (const look of ['rack', 'lanes'] as const) {
      rerender({ look });
      expect(enabled(find(PIPELINE_PAGE_ACTIONS.add)), look).not.toBe(true);
      expect(enabled(find(PIPELINE_PAGE_ACTIONS.remove)), look).not.toBe(true);
    }
  });
});

describe('pipeline run commands', () => {
  it('holds Run and Step off for a pipeline with only audio stages, which plays rather than runs', () => {
    const audioOnly = { stages: [{ id: 'gain', title: 'Gain', type: 'audio.gain' }], wires: [] };
    const { result } = renderHook(() => {
      usePipelineRun(audioOnly);
      return useActionsRegistry()!;
    }, { wrapper });
    const find = (id: string) => result.current.list().find((a) => a.id === id);
    expect(enabled(find(RUN_ACTIONS.run))).not.toBe(true);
    expect(enabled(find(RUN_ACTIONS.step))).not.toBe(true);
    expect(enabled(find(RUN_ACTIONS.play))).toBe(true);
  });
});
