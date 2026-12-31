import { createPart, createLatest } from '@weasel-js/registry';
import { useCommand } from '@weasel-js/routing/react';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { RESET_ROUTE_ACTION_ID } from '@weasel-js/diagram';
import { pref } from '@weasel-js/prefs';
import {
  EDITOR_ACTIONS, downloadBlob, pickFile, menuRun, useNewCommand, useOpenCommand, useSaveCommand, type MenuContributions,
} from '@weasel-js/editor';
import { can } from '../menuBar';
import { ARRANGE_MENU } from './pipelineClusters';
import { LOOK_MENU } from './pipelineLook';
import { PIPELINE_PAGE_MENU } from './pipelinePages';
import { RUN_MENU, SHOW_MENU } from './pipelineRun';
import { PIPELINE_FILE_EXTENSION, emptyPipeline, pipelineFromJson, pipelineToJson, type PipelineDoc } from './usePipelineDoc';
import { reportFailure } from '../reportFailure';

export const PIPELINE_ACTIONS = {
  new: 'pipeline.new', open: 'pipeline.open', save: 'pipeline.save', undo: 'pipeline.undo', redo: 'pipeline.redo',
} as const;

/** Pipeline mode's File, Edit, View, Format, Arrange, Page, and Run menus. Delete and Reset route are kit actions the editor's canvas registers: Delete removes stages and wires alike, and Reset route gives a wire back to its look. */
export const PIPELINE_MENUS: MenuContributions = {
  file: {
    open: menuRun({ new: PIPELINE_ACTIONS.new, open: PIPELINE_ACTIONS.open }),
    save: menuRun({ save: PIPELINE_ACTIONS.save }),
  },
  edit: {
    history: menuRun({ undo: PIPELINE_ACTIONS.undo, redo: PIPELINE_ACTIONS.redo }),
    remove: menuRun({ delete: 'delete' }),
  },
  view: { ...LOOK_MENU, ...SHOW_MENU, prefs: menuRun({ preferences: EDITOR_ACTIONS.preferences }) },
  format: {
    connector: pref.group('', {
      connector: pref.group('Connector', { route: menuRun({ resetRoute: RESET_ROUTE_ACTION_ID }) }, { as: 'menu' }),
    }),
  },
  arrange: ARRANGE_MENU,
  page: PIPELINE_PAGE_MENU,
  run: RUN_MENU,
};

const loadsOf = createPart((_owner: PipelineDoc['change']) => createLatest());

async function openPipeline(pipeline: PipelineDoc, onReplaced: () => void): Promise<void> {
  const current = loadsOf(pipeline.change).take();
  const file = await pickFile(`${PIPELINE_FILE_EXTENSION},application/json`);
  if (file === null || !current()) return;
  const text = await file.text();
  if (!current()) return;
  pipeline.change(pipelineFromJson(text), 'Open pipeline');
  onReplaced();
}

/** Registers New, Open and Save, and Undo and Redo over the pipeline doc's own history. `onReplaced` runs once New
 *  or Open has replaced the pipeline. */
export function usePipelineCommands(pipeline: PipelineDoc, onReplaced: () => void): void {
  useNewCommand(PIPELINE_ACTIONS.new, 'New', () => {
    loadsOf(pipeline.change).drop();
    pipeline.change(emptyPipeline(), 'New pipeline');
    onReplaced();
  });
  useOpenCommand(PIPELINE_ACTIONS.open, 'Open…', () => {
    openPipeline(pipeline, onReplaced).catch(reportFailure('Could not open the file'));
  });
  useSaveCommand(PIPELINE_ACTIONS.save, 'Save', () => {
    downloadBlob(new Blob([pipelineToJson(pipeline.committed)], { type: 'application/json' }), `pipeline${PIPELINE_FILE_EXTENSION}`);
  });
  useCommand(PIPELINE_ACTIONS.undo, 'Undo', () => pipeline.undo(), {
    enabled: () => can(pipeline.canUndo),
    keys: { spec: { kind: 'key', key: 'z', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: `${PIPELINE_ACTIONS.undo}.key` } },
  });
  useCommand(PIPELINE_ACTIONS.redo, 'Redo', () => pipeline.redo(), {
    enabled: () => can(pipeline.canRedo),
    keys: { spec: { kind: 'key', key: 'z', mods: { mod: true, shift: true }, phase: BETWEEN_GESTURES }, opts: { id: `${PIPELINE_ACTIONS.redo}.key` } },
  });
}
