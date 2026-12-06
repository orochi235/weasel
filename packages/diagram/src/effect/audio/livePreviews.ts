import type { AnalyserTap, AudioGraph } from '@weasel-js/audio';
import { getOwn, setOwn } from '@weasel-js/registry';
import { previewBoxFor, type PreviewSize } from '../draw';
import { closeBitmaps, previewsOf } from '../runner/previews';
import type { EffectRun, EffectStageRun } from '../types';
import { drawScope, drawSpectrum, type AudioPreview } from './scope';

/** The analyser taps behind a live runner's previews, and the runs it has drawn them into. */
export interface LivePreviews {
  mode(): AudioPreview;
  setMode(mode: AudioPreview, graph: AudioGraph, ids: readonly string[]): void;
  /** After an edit: forgets taps of `removed` nodes (the graph disposed them) and taps any planned node without one. */
  follow(graph: AudioGraph, removed: readonly string[], planned: readonly string[]): void;
  /** Forgets every tap: they went with the graph they were on. */
  restart(): void;
  /** The size previews are drawn at from the next `draw`. */
  setSize(size: PreviewSize): void;
  /** A run with the previews drawn from every tap, each under the port `portOf` gives its stage, over `errors`;
   *  undefined when nothing is tapped. */
  draw(errors: Readonly<Record<string, string>>, portOf: (id: string) => string | undefined): EffectRun | undefined;
  /** A run holding `errors` and the preview `from` shows on each stage still tapped, under the port `portOf` now gives
   *  it, so an edit keeps them up between frames. */
  carry(errors: Readonly<Record<string, string>>, from: EffectRun | undefined, portOf: (id: string) => string | undefined): EffectRun;
  /** Notes a run the runner published, so `drawn` can tell which came before it. */
  track(run: EffectRun): void;
  drawn(run: EffectRun | undefined): void;
  /** Disposes the taps and closes every bitmap held but the newest run's, which a render may still show:
   *  `drawn` closes those once one no longer does. */
  dispose(): void;
}

const samePreviews = (a: EffectStageRun['previews'], b: EffectStageRun['previews']): boolean => {
  const keys = Object.keys(a ?? {});
  return keys.length === Object.keys(b ?? {}).length && keys.every((k) => b !== undefined && Object.hasOwn(b, k) && getOwn(a!, k) === getOwn(b, k));
};

/** Whether `a` and `b` show the same errors and the same preview bitmaps, stage by stage. */
export function sameShown(a: EffectRun, b: EffectRun | undefined): boolean {
  const ids = Object.keys(a.stages);
  if (b === undefined || ids.length !== Object.keys(b.stages).length) return false;
  return ids.every((id) => {
    const x = getOwn(a.stages, id)!;
    const y = getOwn(b.stages, id);
    return y !== undefined && x.error === y.error && samePreviews(x.previews, y.previews);
  });
}

/** A run holding only `errors`, by stage id. */
export const errorsRun = (errors: Readonly<Record<string, string>>): EffectRun =>
  ({ stages: Object.fromEntries(Object.entries(errors).map(([id, error]) => [id, { error }])) });

export function createLivePreviews(): LivePreviews {
  let mode: AudioPreview = 'off';
  let size = previewBoxFor();
  let taps = new Map<string, AnalyserTap>();
  // Runs published and not yet known to be off screen, oldest first.
  let published: EffectRun[] = [];

  const tapAll = (graph: AudioGraph, ids: readonly string[]) => {
    for (const id of ids) if (!taps.has(id)) taps.set(id, graph.tap(id));
  };
  const disposeTaps = () => {
    for (const t of taps.values()) t.dispose();
    taps = new Map();
  };

  const drawn = (run: EffectRun | undefined) => {
    const at = run === undefined ? published.length : published.indexOf(run);
    if (at <= 0) return;
    const keep = new Set(run === undefined ? [] : previewsOf(run));
    closeBitmaps(published.slice(0, at).flatMap(previewsOf).filter((b) => !keep.has(b)));
    published = published.slice(at);
  };

  return {
    mode: () => mode,
    setMode(next, graph, ids) {
      mode = next;
      if (next === 'off') disposeTaps();
      else tapAll(graph, ids);
    },
    follow(graph, removed, planned) {
      if (mode === 'off') return;
      for (const id of removed) taps.delete(id);
      const live = new Set(planned);
      for (const id of [...taps.keys()]) if (!live.has(id)) taps.delete(id);
      tapAll(graph, planned);
    },
    restart() {
      taps = new Map();
    },
    setSize(next) {
      size = previewBoxFor(next);
    },
    draw(errors, portOf) {
      if (mode === 'off' || taps.size === 0) return undefined;
      const paint = mode === 'scope' ? drawScope : drawSpectrum;
      const stages: Record<string, EffectStageRun> = { ...errorsRun(errors).stages };
      for (const [id, tap] of taps) {
        const port = portOf(id);
        if (port !== undefined) setOwn(stages, id, { ...getOwn(stages, id), previews: { [port]: paint(tap, size) } });
      }
      return { stages };
    },
    carry(errors, from, portOf) {
      const stages: Record<string, EffectStageRun> = { ...errorsRun(errors).stages };
      for (const id of mode === 'off' ? [] : taps.keys()) {
        const shown = from === undefined ? undefined : getOwn(from.stages, id)?.previews;
        const port = portOf(id);
        // `draw` puts one bitmap per stage, so it is that one whatever port it was under.
        const bitmap = shown === undefined ? undefined : Object.values(shown)[0];
        if (bitmap !== undefined && port !== undefined) setOwn(stages, id, { ...getOwn(stages, id), previews: { [port]: bitmap } });
      }
      return { stages };
    },
    track(run) {
      published.push(run);
    },
    drawn,
    dispose() {
      disposeTaps();
      drawn(published.at(-1));
    },
  };
}
