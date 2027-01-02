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
  /** Notes a run the runner published, so `drawn` can tell which came before it; after `drawn(undefined)`, until
   *  the next `drawn(run)`, closes the bitmaps of the runs before it, since no render shows them. */
  track(run: EffectRun): void;
  /** Called after the render that shows `run`, closing the bitmaps of earlier runs; with undefined, once no
   *  render shows any. Until `dispose`, that keeps the newest run's, which a later render may show. */
  drawn(run: EffectRun | undefined): void;
  /** Disposes the taps and closes the bitmaps no render can show: all of them once `drawn(undefined)` said none
   *  does, else every one but the last drawn run's and the newest's, which `drawn` closes once none does. */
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
  let disposed = false;
  // Whether the last `drawn` said no render shows a run.
  let released = false;

  const tapAll = (graph: AudioGraph, ids: readonly string[]) => {
    for (const id of ids) if (!taps.has(id)) taps.set(id, graph.tap(id));
  };
  const disposeTaps = () => {
    for (const t of taps.values()) t.dispose();
    taps = new Map();
  };

  /** Closes the bitmaps of `drop` that no run of `keep` holds, and holds `keep` alone. */
  const holdOnly = (drop: readonly EffectRun[], keep: EffectRun[]) => {
    const kept = new Set(keep.flatMap(previewsOf));
    closeBitmaps(drop.flatMap(previewsOf).filter((b) => !kept.has(b)));
    published = keep;
  };

  const drawn = (run: EffectRun | undefined) => {
    released = run === undefined;
    if (run === undefined) {
      const newest = published.at(-1);
      holdOnly(published, disposed || newest === undefined ? [] : [newest]);
      return;
    }
    const at = published.indexOf(run);
    if (at > 0) holdOnly(published.slice(0, at), published.slice(at));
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
      // While no render shows a run, the newest is the only one a later render can show.
      if (released) holdOnly(published, [run]);
      else published.push(run);
    },
    drawn,
    dispose() {
      disposeTaps();
      disposed = true;
      const ends = released ? [] : [...new Set([published[0], published.at(-1)])].filter((r) => r !== undefined);
      holdOnly(published, ends);
    },
  };
}
