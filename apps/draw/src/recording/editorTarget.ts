import {
  asNodeId, forgetTransform, pairHistory, readTransformMemory, restorePairedHistory, writeTransformMemory,
  type EnteredGroupApi, type ToolsApi, type TransformMemory,
} from '@weasel-js/core';
import { rebuildGuideOp, type GuideStore } from '@weasel-js/guides';
import type { PathEditStore } from '@weasel-js/path-tools';
import type { ModeMachine } from '@weasel-js/modes';
import type { RecordedMode } from '@weasel-js/replay';
import type { DrawScene } from '../drawDocument';
import { drawReplayPrefsNow, holdDrawReplayPrefs } from '../prefs';
import { drawToolOptionsNow, holdDrawToolOptions } from '../toolOptions';
import { canActivate } from '../useLastTool';
import type { RecordingTarget } from './baseline';

/** The parts of a {@link RecordingTarget} draw's editor answers for besides the scene and the camera. */
export type EditorRecordingParts = Omit<RecordingTarget, 'scene' | 'view' | 'setView'>;

/** Whether `machine` can enter `mode` on `scene` from normal: a mode it has, not one only an edit opening enters
 *  (a double-click trigger with no targets, as text-edit's), on a node the scene holds. */
function enterable(machine: Pick<ModeMachine, 'registry'>, scene: DrawScene, mode: RecordedMode): boolean {
  const def = machine.registry.list().find((m) => m.id === mode.id);
  if (!def) return false;
  if (def.entry?.trigger === 'double-click-target' && !def.entry.targets?.length) return false;
  return mode.target === undefined || scene.get(asNodeId(mode.target)) !== undefined;
}

/** The editor state a recording reads and a replay sets, besides the scene, the camera, and the mode machine. */
export interface EditorRecordingSources {
  /** The canvas's tools, once it has built them. */
  tools: ToolsApi | null;
  /** Holds the drawing's autosave; returns the release. */
  holdSave: () => () => void;
  /** The entered group picks and inserts are scoped to. */
  entered: Pick<EnteredGroupApi, 'get' | 'enter' | 'leaveAll'>;
  /** The path-edit host, holding the open path's selected anchors. */
  pathEdit: Pick<PathEditStore, 'selectedAnchors' | 'setSelectedAnchors'>;
  /** Live symmetry: the group drawn into, and what holds another. */
  symmetry: { held: string | null; hold(id: string | null): void };
  /** Where the ruler guides are kept, which a restored guide step writes to. */
  guides: GuideStore & { clearGuides(): void };
}

/** What a recording reads and sets aside in draw's editor: `tools` once the canvas has built them, `scene`'s
 *  selection and undo stack, draw's tool options and the preferences that change what input does, `machine`'s modes,
 *  the entered group, Transform Again's memory, the path's anchors, live symmetry, the guides, and the autosave `holdSave` holds. */
export function editorRecordingParts(
  scene: DrawScene,
  machine: Pick<ModeMachine, 'registry' | 'getActiveTargetId' | 'enterMode' | 'leaveMode' | 'holdsEdits'>,
  sources: EditorRecordingSources,
): EditorRecordingParts {
  const { tools, holdSave, entered, pathEdit, symmetry, guides } = sources;
  return {
    tool: () => tools?.active ?? null,
    setTool: (id) => {
      // No tools built yet is already no active tool.
      if (id === null && !tools) return true;
      if (!tools || (id !== null && !canActivate(tools, id))) return false;
      tools.setActive(id);
      return true;
    },
    returnTool: () => tools?.modeReturnTool(),
    selection: () => scene.getSelection(),
    select: (ids) => scene.setSelection(ids.map(asNodeId)),
    toolOptions: () => drawToolOptionsNow(),
    holdToolOptions: (values) => holdDrawToolOptions(values),
    prefs: () => drawReplayPrefsNow(),
    holdPrefs: (values) => holdDrawReplayPrefs(values),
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
    modeHoldsEdits: () => machine.holdsEdits() || scene.history.activeJournal?.()?.canUndo() === true,
    // Kept whole, guide steps included: it goes back in this session, beside the guides it was taken with.
    pairHistory: () => pairHistory(scene, { keepSessionOnly: true }),
    restoreHistory: (paired, of) => {
      const outcome = restorePairedHistory(scene, paired, { rebuildOp: (name, args) => rebuildGuideOp(guides, name, args) });
      if (outcome.status === 'restored') return;
      console.warn(of === 'recording'
        ? `WeaselDraw: the recording's undo history does not fit its drawing as loaded here (${outcome.status}); it plays without it, so Undo reaches only its own edits`
        : `WeaselDraw: the undo history from before the replay could not be put back (${outcome.status})`);
    },
    holdSave,
    enteredGroup: () => entered.get(),
    enterGroup: (id) => {
      entered.leaveAll();
      if (id !== null) entered.enter(asNodeId(id));
    },
    transformMemory: () => readTransformMemory(scene) ?? null,
    // A recording's memory is checked only as far as its kinds and ids; the transforms in it are what core wrote.
    setTransformMemory: (memory) => {
      if (memory === null) forgetTransform(scene);
      else writeTransformMemory(scene, memory as TransformMemory);
    },
    anchors: () => [...pathEdit.selectedAnchors()],
    selectAnchors: (indices) => pathEdit.setSelectedAnchors(new Set(indices)),
    symmetry: () => symmetry.held,
    holdSymmetry: (id) => symmetry.hold(id),
    guides: () => guides.getGuides().map((g) => ({ ...g, ...(g.span ? { span: { ...g.span } } : {}) })),
    setGuides: (list) => {
      guides.clearGuides();
      for (const g of list) guides.addGuide(g);
    },
  };
}
