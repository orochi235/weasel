import { encodeSnapshot, useLatest, type SurfaceContribution, type View } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';
import { useMemo, useReducer } from 'react';
import { downloadBlob, pickFile } from '@weasel-js/editor';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { drawPrefs } from '../prefs';
import { createRecordingSession, type RecordingHost } from '@weasel-js/replay';
import { createRecordingContribution } from '@weasel-js/replay/canvas';

/** The key that starts and stops a recording. */
export const RECORD_KEY = 'F9';

/** The parts of the editor a recording's baseline covers. */
export interface RecordingTarget {
  scene: { toJSON(): unknown; loadState(json: never, opts?: typeof DRAW_LOAD_OPTIONS): void };
  view(): View;
  setView(view: View): void;
}

/** The baseline half of a {@link RecordingHost}: the scene and the camera. */
export function baselineOf(target: RecordingTarget): Pick<RecordingHost<View>, 'snapshot' | 'restore'> {
  return {
    snapshot: () => ({
      version: 2,
      // Encoded, so typed-array path data survives the recording's own JSON.
      scene: encodeSnapshot(target.scene.toJSON()),
      view: target.view(),
    }),
    restore: (snapshot) => {
      target.scene.loadState(reviveSnapshot(snapshot.scene) as never, DRAW_LOAD_OPTIONS);
      target.setView(snapshot.view);
    },
  };
}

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
      scene: { toJSON: () => live.current.scene.toJSON(), loadState: (json, opts) => live.current.scene.loadState(json, opts) },
      view: () => live.current.view(),
      setView: (view) => live.current.setView(view),
    }),
    profile: () => drawPrefs().get('recording.profile'),
    save: downloadBlob,
    pick: () => pickFile('.json,.gz,application/json,application/gzip'),
    changed: rerender,
    failed: (message, during) => {
      const title = { record: 'The recording could not start', play: 'The recording could not be played', save: 'The recording could not be saved' }[during];
      toast.danger(title, { description: message });
    },
  }, { recordKey: RECORD_KEY, filePrefix: 'weaseldraw-recording' })), [live]);
}
