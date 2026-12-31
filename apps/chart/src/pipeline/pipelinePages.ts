import { nextPageId } from '@weasel-js/core';
import { useCommand } from '@weasel-js/routing/react';
import type { EditorLook } from '@weasel-js/diagram/effect';
import { CHART_PAGE } from '../chartDocument';
import { menuRun, type MenuRuns } from '@weasel-js/editor';
import { can } from '../menuBar';
import type { PipelineDoc } from './usePipelineDoc';

export const PIPELINE_PAGE_ACTIONS = { add: 'pipeline.page.add', remove: 'pipeline.page.delete' } as const;

/** Pipeline mode's Page menu. */
export const PIPELINE_PAGE_MENU: MenuRuns = {
  edit: menuRun({ add: PIPELINE_PAGE_ACTIONS.add, remove: PIPELINE_PAGE_ACTIONS.remove }),
};

/** Registers Add Page, which appends a page sized like the last, and Delete Page, which drops the last. Stages
 *  stay where they are. Both apply only under the node graph `look`, the one that draws pages. */
export function usePipelinePageCommands(pipeline: PipelineDoc, look: EditorLook): void {
  const { committed: doc, change } = pipeline;
  const pages = doc.pages ?? [];
  const drawn = look === 'nodeGraph';
  useCommand(PIPELINE_PAGE_ACTIONS.add, 'Add Page', () => {
    const like = pages[pages.length - 1] ?? CHART_PAGE;
    change({ ...doc, pages: [...pages, { id: nextPageId(pages), width: like.width, height: like.height }] }, 'Add Page');
  }, { enabled: () => can(drawn) });
  useCommand(PIPELINE_PAGE_ACTIONS.remove, 'Delete Page', () => {
    change({ ...doc, pages: pages.slice(0, -1) }, 'Delete Page');
  }, { enabled: () => can(drawn && pages.length > 0) });
}
