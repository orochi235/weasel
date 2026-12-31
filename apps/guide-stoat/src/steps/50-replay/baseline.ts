import { flushSync } from 'react-dom';
import {
  asNodeId, decodeSceneDocument, encodeSceneDocument, forgetTransform, readTransformMemory, restorePairedHistory,
  writeTransformMemory, type EnteredGroupApi, type RectPose, type Scene, type SceneCanvasApi,
  type SceneDocumentEnvelope, type TransformMemory,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { replayRecording, type RecordedEvent, type Recording, type RecordingBaseline, type ReplayOptions } from '@weasel-js/replay';
import type { StoatData, StoatLayer } from '../47-diagram/model';

export type StoatScene = Scene<StoatData, StoatLayer>;
/** How a replay is paced: at the pace it was recorded, or one event a frame. */
export type ReplayMode = NonNullable<ReplayOptions['mode']>;

/** What a recording is made on and replayed at: the document, the canvas showing it, the group entered in it, and the
 *  canvas's active tool. */
export interface ReplayTarget {
  scene: StoatScene;
  canvas: SceneCanvasApi;
  /** The canvas's entered group, the store `useEnteredGroup` shares for the scene. */
  entered: EnteredGroupApi;
  /** The active tool's id, or `null` for none. */
  tool(): string | null;
  setTool(id: string | null): void;
}

// --8<-- [start:baseline-of]
type Baseline = RecordingBaseline<View>;
type Key = keyof Baseline;

/** One part of the live state recorded input is read against: how a baseline reads it, and how a replay puts it
 *  back. `render` parts are put back in one commit after the rest, so the canvas routes the first event by them. */
interface Part<K extends Key> {
  key: K;
  render?: boolean;
  capture(target: ReplayTarget): Baseline[K] | undefined;
  apply(target: ReplayTarget, value: NonNullable<Baseline[K]> | (Baseline[K] & null)): void;
}
const part = <K extends Key>(p: Part<K>): Part<K> => p;

/** Every part a recording starts from, in the order a replay puts them back. One table, walked by both sides, so a
 *  part cannot be recorded without being restored. */
const PARTS: readonly Part<Key>[] = [
  // The document with its undo history, encoded so they survive the recording's JSON. Loading it in place clears
  // the history, so the history saved with it goes back after.
  part({
    key: 'scene',
    capture: ({ scene }) => encodeSceneDocument(scene),
    apply: ({ scene }, document) => {
      const saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(document as SceneDocumentEnvelope<StoatData, StoatLayer, RectPose>);
      scene.loadState(saved.scene);
      restorePairedHistory(scene, saved.history);
    },
  }),
  // A press inside an entered group moves the child, where outside it the press takes the group.
  part({
    key: 'enteredGroup',
    capture: ({ entered }) => entered.get(),
    apply: ({ entered }, id) => {
      entered.leaveAll();
      if (id !== null) entered.enter(asNodeId(id));
    },
  }),
  // Kept beside the scene rather than in it, so the load leaves it alone: a recorded Transform Again repeats the
  // transform it repeated, not one made since.
  part({
    key: 'transformAgain',
    capture: ({ scene }) => readTransformMemory(scene) ?? null,
    apply: ({ scene }, memory) => {
      if (memory === null) forgetTransform(scene);
      else writeTransformMemory(scene, memory as TransformMemory);
    },
  }),
  // Last over the scene: what entering a group does to the selection is not what the recording began with.
  part({
    key: 'selection',
    capture: ({ scene }) => [...scene.getSelection()],
    apply: ({ scene }, ids) => scene.setSelection(ids.map(asNodeId)),
  }),
  part({ key: 'view', render: true, capture: ({ canvas }) => canvas.getView(), apply: ({ canvas }, view) => canvas.setView(view) }),
  part({ key: 'tool', render: true, capture: ({ tool }) => tool(), apply: ({ setTool }, id) => setTool(id) }),
];

/** What a recording starts from: every part of {@link PARTS}, read now. */
export function baselineOf(target: ReplayTarget): Baseline {
  const out: Record<string, unknown> = { version: 2 };
  for (const p of PARTS) {
    const value = p.capture(target);
    if (value !== undefined) out[p.key] = value;
  }
  return out as unknown as Baseline;
}
// --8<-- [end:baseline-of]

/** Resolves once the canvas has painted again, or once `signal` aborts: a canvas off the screen never paints. */
function nextPaint(canvas: SceneCanvasApi, signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      stop();
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const stop = canvas.subscribeFrame(done);
    signal?.addEventListener('abort', done);
    canvas.requestRedraw();
  });
}

// --8<-- [start:restore-baseline]
/** Puts a baseline back, part by part. A part an older baseline lacks keeps what the host has. The first event waits
 *  for the paint that shows them, or for `signal`. */
export async function restoreBaseline(target: ReplayTarget, baseline: Baseline, signal?: AbortSignal): Promise<void> {
  const put = (render: boolean) => {
    for (const p of PARTS) {
      const value = baseline[p.key];
      if (value !== undefined && !!p.render === render) p.apply(target, value as never);
    }
  };
  put(false);
  // Rendered now, so the canvas routes the first event by this tool and this view.
  flushSync(() => put(true));
  await nextPaint(target.canvas, signal);
}

/** How a replay runs: its pace, what stops it, and what hears each event as it goes. */
export interface PlayBackOptions {
  mode: ReplayMode;
  signal?: AbortSignal;
  onEvent?: (event: RecordedEvent, index: number) => void;
}

/** Replays `recording` at the target, over its own baseline. Resolves after the last event, or once `signal` aborts. */
export function playBack(recording: Recording<View>, target: ReplayTarget, opts: PlayBackOptions): Promise<void> {
  const element = target.canvas.element;
  if (!element) return Promise.resolve();
  const baseline = recording.scene;
  return replayRecording(recording, {
    ...opts,
    canvas: element,
    ...(baseline ? { beforeFirstEvent: () => restoreBaseline(target, baseline, opts.signal) } : {}),
  });
}
// --8<-- [end:restore-baseline]
