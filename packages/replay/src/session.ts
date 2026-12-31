import { matchKeyEvent, matchSpec } from '@weasel-js/gestures';
import { createInputRecorder, type Recording, type RecordingBaseline, type RecordingProfile } from './recorder';
import { deserializeRecording, RECORDING_EXTENSION, serializeRecording } from './recordingIO';
import { replayRecording, type ReplayOptions } from './replay';

/** What a recording session needs from the app around it. */
export interface RecordingHost<TView = unknown> {
  /** The baseline a recording carries, so it replays from the state it began in. */
  snapshot(): RecordingBaseline<TView> | null;
  /** Put a recording's baseline back before its first event replays. May return what puts the app back as it
   *  was before, which the session runs once the replay ends, finished, stopped, or failed. */
  restore(snapshot: RecordingBaseline<TView>): void | (() => void);
  profile(): RecordingProfile;
  save(blob: Blob, filename: string): void;
  /** The recording file to play, or null when the user picks none. May be called again while a pick is pending. */
  pick(): Promise<Blob | null>;
  /** `recording` or `playing` changed. */
  changed(): void;
  /** A recording could not start (its baseline could not be taken), could not be played, or could not be
   *  saved when it stopped. */
  failed(message: string, during: 'record' | 'play' | 'save'): void;
}

/** Options for {@link createRecordingSession}. */
export interface RecordingSessionOptions {
  /** The key that starts and stops a recording with no other modifiers held.
   *  The recorder leaves out that shortcut so replay cannot start another recording. */
  recordKey?: string;
  /** How a saved recording's file name starts; `'recording'` unless given. */
  filePrefix?: string;
  /** Least spacing in ms between a recording's pointer moves, as `InputRecorder.start` takes it: 16 unless given, and
   *  0 for every move. A function is asked at each start with the profile that recording uses, as the profile is
   *  itself read at each start; `undefined` from it is the default. */
  throttleMs?: number | ((profile: RecordingProfile) => number | undefined);
}

/** Records input on an attached element into a file, and replays a picked file over it. */
export interface RecordingSession {
  /** Bind to the element whose input is recorded and replayed. Replacing or tearing down
   *  an attachment drops its recording and stops its replay. A superseded teardown does nothing. */
  attach(surface: () => Element | null): () => void;
  /** The key that starts and stops a recording, when the session has one. */
  readonly recordKey?: string;
  readonly recording: boolean;
  readonly playing: boolean;
  /** Start a recording, or stop the one in flight and save it. */
  toggle(): Promise<void>;
  /** Pick a recording file and replay it; while one replays, stop it. */
  play(mode?: ReplayOptions['mode']): Promise<void>;
}

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

function isRecordShortcut(e: KeyboardEvent, recordKey: string): boolean {
  if (e.type === 'keyup') return matchKeyEvent(e, recordKey);
  return matchSpec({
    kind: 'key',
    key: e.key,
    code: e.code,
    altKey: e.altKey,
    ctrlKey: e.ctrlKey,
    metaKey: e.metaKey,
    shiftKey: e.shiftKey,
  }, { kind: 'key', key: recordKey });
}

async function saveRecording(
  host: Pick<RecordingHost, 'save' | 'failed'>,
  recording: Recording,
  filePrefix: string,
): Promise<void> {
  try {
    const blob = await serializeRecording(recording);
    const stamp = recording.startedAt.replace(/[:.]/g, '-');
    const extension = blob.type === 'application/gzip' ? RECORDING_EXTENSION : 'json';
    host.save(blob, `${filePrefix}-${stamp}.${extension}`);
  } catch (err) {
    host.failed(messageOf(err), 'save');
  }
}

/** A session that records input on the attached element into a file, and replays a picked file over it. */
export function createRecordingSession<TView = unknown>(
  host: RecordingHost<TView>,
  opts: RecordingSessionOptions = {},
): RecordingSession {
  const { recordKey, filePrefix = 'recording', throttleMs } = opts;
  let surface: () => Element | null = () => null;
  /** The attachment in force, by identity: a play picks for one, and plays only while it lasts. */
  let attachment: object | null = null;
  /** Ends the replay in flight; set exactly while one plays. */
  let replay: AbortController | null = null;
  let acceptedPick = 0;
  const recorder = createInputRecorder<TView>({
    canvas: () => surface(),
    surface: () => surface(),
    ...(recordKey === undefined ? {} : { skipKey: (e: KeyboardEvent) => isRecordShortcut(e, recordKey) }),
  });

  function endAttachment(): boolean {
    attachment = null;
    surface = () => null;
    const wasRecording = recorder.isRecording();
    if (wasRecording) recorder.stop();
    replay?.abort();
    return wasRecording;
  }

  return {
    attach(next) {
      const droppedRecording = endAttachment();
      const own = {};
      attachment = own;
      surface = next;
      if (droppedRecording) host.changed();
      return () => {
        if (attachment === own && endAttachment()) host.changed();
      };
    },
    ...(recordKey === undefined ? {} : { recordKey }),
    get recording() { return recorder.isRecording(); },
    get playing() { return replay !== null; },

    async toggle() {
      if (replay) return;
      if (!recorder.isRecording()) {
        if (!surface()) return;
        try {
          const profile = host.profile();
          const throttle = typeof throttleMs === 'function' ? throttleMs(profile) : throttleMs;
          recorder.start({
            snapshotScene: () => host.snapshot(), profile, ...(throttle === undefined ? {} : { throttleMs: throttle }),
          });
        } catch (err) {
          host.failed(messageOf(err), 'record');
          return;
        }
        host.changed();
        return;
      }
      const recording = recorder.stop();
      host.changed();
      await saveRecording(host, recording, filePrefix);
    },

    async play(mode = 'realtime') {
      if (replay) {
        replay.abort();
        return;
      }
      const target = surface();
      const owner = attachment;
      if (recorder.isRecording() || !target) return;
      const ownsTarget = (): boolean => attachment === owner && surface() === target;
      const pick = acceptedPick;
      let blob: Blob | null;
      try {
        blob = await host.pick();
      } catch (err) {
        if (attachment === owner && pick === acceptedPick) host.failed(messageOf(err), 'play');
        return;
      }
      if (!blob || pick !== acceptedPick || replay || recorder.isRecording() || !ownsTarget()) return;
      acceptedPick++;
      const controller = new AbortController();
      let putBack: (() => void) | undefined;
      replay = controller;
      try {
        host.changed();
        const recording = await deserializeRecording(blob);
        if (controller.signal.aborted || !ownsTarget()) return;
        // A file's baseline is the host's own shape only by convention; the host's restore is what checks it.
        const scene = recording.scene as RecordingBaseline<TView> | null;
        await replayRecording(recording, {
          canvas: target,
          mode,
          signal: controller.signal,
          ...(scene ? {
            beforeFirstEvent: () => {
              const back = host.restore(scene);
              if (typeof back === 'function') putBack = back;
            },
          } : {}),
        });
      } catch (err) {
        host.failed(messageOf(err), 'play');
      } finally {
        replay = null;
        try {
          putBack?.();
        } catch (err) {
          host.failed(messageOf(err), 'play');
        }
        host.changed();
      }
    },
  };
}
