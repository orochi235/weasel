import { flushSync } from 'react-dom';
import {
  decodeSceneDocument, encodeSceneDocument, restorePairedHistory,
  type NodeId, type RectPose, type Scene, type SceneCanvasApi, type SceneDocumentEnvelope, type View,
} from '@weasel-js/core';
import { replayRecording, type RecordedEvent, type Recording, type RecordingBaseline, type ReplayOptions } from '@weasel-js/replay';
import type { StoatData } from '../47-diagram/drawBox';
import type { StoatLayer } from '../47-diagram/Stoat';

export type StoatScene = Scene<StoatData, StoatLayer>;
/** How a replay is paced: at the pace it was recorded, or one event a frame. */
export type ReplayMode = NonNullable<ReplayOptions['mode']>;

/** What a recording is made on and replayed at: the document, the canvas showing it, and the canvas's active tool. */
export interface ReplayTarget {
  scene: StoatScene;
  canvas: SceneCanvasApi;
  /** The active tool's id, or `null` for none. */
  tool(): string | null;
  setTool(id: string | null): void;
}

// --8<-- [start:baseline-of]
/** The part of a baseline kept as its `scene`: the document with its undo history, and what was selected in it. */
interface Document {
  document: SceneDocumentEnvelope<StoatData, StoatLayer, RectPose>;
  selection: readonly NodeId[];
}

/** What a recording starts from: everything its input is read against. That is the document and its undo history,
 *  encoded so they survive the recording's JSON, the selection, the camera, and the active tool. */
export function baselineOf({ scene, canvas, tool }: ReplayTarget): RecordingBaseline<View> {
  const held: Document = { document: encodeSceneDocument(scene), selection: [...scene.getSelection()] };
  const active = tool();
  return { version: 2, scene: held, view: canvas.getView(), ...(active === null ? {} : { tool: active }) };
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
/** Puts a baseline back: the document loaded in place, which clears its history, then the history saved with it, the
 *  selection, the camera, and the tool. The first event waits for the paint that shows them, or for `signal`. */
export async function restoreBaseline(
  { scene, canvas, setTool }: ReplayTarget,
  baseline: RecordingBaseline<View>,
  signal?: AbortSignal,
): Promise<void> {
  const { document, selection } = baseline.scene as Document;
  const saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(document);
  scene.loadState(saved.scene);
  restorePairedHistory(scene, saved.history);
  scene.setSelection(selection);
  // Rendered now, so the canvas routes the first event by this tool and this view.
  flushSync(() => {
    canvas.setView(baseline.view);
    setTool(baseline.tool ?? null);
  });
  await nextPaint(canvas, signal);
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
