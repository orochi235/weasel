import { useLatest, type SurfaceContribution, type View } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';
import { useMemo, useReducer } from 'react';
import { downloadBlob, pickFile } from '@weasel-js/editor';
import { baselineOf, type RecordingTarget } from './baseline';
import { drawPrefs } from '../prefs';
import { documentReplacements } from '../svgOpenOrder';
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
      scene: {
        toJSON: () => live.current.scene.toJSON(),
        loadState: (json, opts) => {
          documentReplacements(live.current.scene).advance();
          live.current.scene.loadState(json, opts);
        },
      },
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
      journalOpen: () => live.current.journalOpen(),
      pairHistory: () => live.current.pairHistory(),
      restoreHistory: (paired) => live.current.restoreHistory(paired),
      holdSave: () => live.current.holdSave(),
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
