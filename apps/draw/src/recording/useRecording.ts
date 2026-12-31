import { type SurfaceContribution } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { View } from '@weasel-js/geom';
import { toast } from '@weasel-js/ui/components/Toast';
import { useMemo, useReducer } from 'react';
import { downloadBlob, pickFile } from '@weasel-js/editor';
import { baselineOf, countingReplacements, type RecordingTarget } from './baseline';
import { drawPrefs } from '../prefs';
import { createRecordingSession } from '@weasel-js/replay';
import { createRecordingContribution } from '@weasel-js/replay/canvas';

/** The key that starts and stops a recording. */
export const RECORD_KEY = 'F9';

/**
 * Draw's input recorder as a canvas contribution. Record saves a file when it
 * stops; Play asks for one and replays it over the canvas. `target` is read
 * live, so it may be a fresh object each render.
 */
export function useRecording(target: RecordingTarget): SurfaceContribution {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const live = useLatest(target);
  return useMemo(() => createRecordingContribution(createRecordingSession<View>({
    ...baselineOf({
      scene: countingReplacements(() => live.current.scene),
      view: () => live.current.view(),
      setView: (view) => live.current.setView(view),
      tool: () => live.current.tool(),
      setTool: (id) => live.current.setTool(id),
      selection: () => live.current.selection(),
      select: (ids) => live.current.select(ids),
      toolOptions: () => live.current.toolOptions(),
      holdToolOptions: (values) => live.current.holdToolOptions(values),
      mode: () => live.current.mode(),
      leaveMode: () => live.current.leaveMode(),
      enterMode: (mode) => live.current.enterMode(mode),
      modeHoldsEdits: () => live.current.modeHoldsEdits(),
      pairHistory: () => live.current.pairHistory(),
      restoreHistory: (paired, of) => live.current.restoreHistory(paired, of),
      holdSave: () => live.current.holdSave(),
      returnTool: () => live.current.returnTool(),
      enteredGroup: () => live.current.enteredGroup(),
      enterGroup: (id) => live.current.enterGroup(id),
      transformMemory: () => live.current.transformMemory(),
      setTransformMemory: (memory) => live.current.setTransformMemory(memory),
      anchors: () => live.current.anchors(),
      selectAnchors: (indices) => live.current.selectAnchors(indices),
      symmetry: () => live.current.symmetry(),
      holdSymmetry: (id) => live.current.holdSymmetry(id),
      prefs: () => live.current.prefs(),
      holdPrefs: (values) => live.current.holdPrefs(values),
      guides: () => live.current.guides(),
      setGuides: (list) => live.current.setGuides(list),
    }, () => drawPrefs().get('recording.afterPlay')),
    profile: () => drawPrefs().get('recording.profile'),
    save: downloadBlob,
    pick: () => pickFile('.json,.gz,application/json,application/gzip'),
    changed: rerender,
    failed: (message, during) => {
      const title = { record: 'The recording could not start', play: 'The recording could not be played', save: 'The recording could not be saved' }[during];
      toast.danger(title, { description: message });
    },
  }, {
    recordKey: RECORD_KEY,
    filePrefix: 'weaseldraw-recording',
    // "All of it" promises every move, which the recorder's default spacing would thin out.
    throttleMs: (profile) => (profile === 'full' ? 0 : undefined),
  })), [live]);
}
