import { asNodeId, pairHistory, restorePairedHistory, type ToolsApi } from '@weasel-js/core';
import type { ModeMachine } from '@weasel-js/modes';
import type { RecordedMode } from '@weasel-js/replay';
import type { DrawScene } from '../drawDocument';
import { drawToolOptionsNow, holdDrawToolOptions } from '../toolOptions';
import { canActivate } from '../useLastTool';
import type { RecordingTarget } from './baseline';

/** The parts of a {@link RecordingTarget} draw's editor answers for besides the camera: the tool, the selection, the
 *  tool options, the mode, the undo stack, and the autosave. */
export type EditorRecordingParts = Omit<RecordingTarget, 'scene' | 'view' | 'setView'>;

/** Whether `machine` can enter `mode` on `scene` from normal: a mode it has, not one only an edit opening enters
 *  (a double-click trigger with no targets, as text-edit's), on a node the scene holds. */
function enterable(machine: Pick<ModeMachine, 'registry'>, scene: DrawScene, mode: RecordedMode): boolean {
  const def = machine.registry.list().find((m) => m.id === mode.id);
  if (!def) return false;
  if (def.entry?.trigger === 'double-click-target' && !def.entry.targets?.length) return false;
  return mode.target === undefined || scene.get(asNodeId(mode.target)) !== undefined;
}

/** What a recording reads and sets aside in draw's editor: `tools` once the canvas has built them, `scene`'s
 *  selection and undo stack, draw's tool options, `machine`'s modes, and the autosave `holdSave` holds. */
export function editorRecordingParts(
  scene: DrawScene,
  machine: Pick<ModeMachine, 'registry' | 'getActiveTargetId' | 'enterMode' | 'leaveMode' | 'holdsEdits'>,
  tools: ToolsApi | null,
  holdSave: () => () => void,
): EditorRecordingParts {
  return {
    tool: () => tools?.active ?? null,
    setTool: (id) => {
      // No tools built yet is already no active tool.
      if (id === null && !tools) return true;
      if (!tools || (id !== null && !canActivate(tools, id))) return false;
      tools.setActive(id);
      return true;
    },
    selection: () => scene.getSelection(),
    select: (ids) => scene.setSelection(ids.map(asNodeId)),
    toolOptions: () => drawToolOptionsNow(),
    holdToolOptions: (values) => holdDrawToolOptions(values),
    mode: () => {
      const id = machine.registry.current().id;
      const target = machine.getActiveTargetId();
      return target === null ? { id } : { id, target };
    },
    leaveMode: () => machine.leaveMode(),
    enterMode: (mode) => {
      if (!enterable(machine, scene, mode)) return false;
      machine.enterMode(mode.id, { targetId: mode.target ?? null });
      return true;
    },
    modeHoldsEdits: () => machine.holdsEdits() || scene.history.activeJournal?.() != null,
    pairHistory: () => pairHistory(scene),
    restoreHistory: (paired) => {
      const outcome = restorePairedHistory(scene, paired);
      if (outcome.status !== 'restored') {
        console.warn(`WeaselDraw: the undo history from before the replay could not be put back (${outcome.status})`);
      }
    },
    holdSave,
  };
}
