import type { AnalyserTap, AnalyserTapOptions } from '../analyser';
import { resolveTimers, type Timers } from '../audioTime';
import { checkSpan, initParam } from '../param';
import { createEdits } from './edits';
import { graphError } from './errors';
import { createTransport } from './transport';
import type { AudioGraph, AudioGraphOptions, GraphPatch } from './types';
import { validatePatches } from './validate';
import { runEach, startWrapper, tapWrapper } from './wrapper';

export type { NodeWrapper } from './wrapper';

const teardowns = new WeakMap<AudioGraph, () => void>();

/** Internal: tear `graph` down now, with no fade, as `dispose` would on a silent graph. */
export function disposeNow(graph: AudioGraph): void {
  teardowns.get(graph)?.();
}

/**
 * A patchable graph of node defs feeding `destination`. Every structural edit
 * fades: a connection opens through its own gain and closes through it before
 * the cut, and a removed node leaves once its edges have closed.
 */
export function createAudioGraph(
  ctx: BaseAudioContext,
  destination: AudioNode,
  opts: AudioGraphOptions = {},
): AudioGraph {
  checkSpan('graph fade', opts.fadeMs);
  const fadeMs = opts.fadeMs ?? 15;
  const timers: Timers = resolveTimers(opts);
  const fade = (): number => (ctx.state === 'running' ? fadeMs : 0);

  const output = ctx.createGain();
  initParam(ctx, output.gain, 0);
  output.connect(destination);

  let waiters: (() => void)[] = [];
  let disposed = false;
  let torn = false;
  const onSettle = (): void => {
    if (!torn && (edits.busy() || transport.busy())) return;
    const done = waiters;
    waiters = [];
    for (const w of done) w();
  };

  const edits = createEdits({
    ctx, timers, fade, output, onSettle,
    onAdd: (w) => { if (transport.playing() && edits.isLive(w)) startWrapper(w, ctx.currentTime); },
  });
  const transport = createTransport({
    ctx, timers, fade, output, onSettle, live: edits.liveNodes, all: edits.allNodes, isLive: edits.isLive,
  });
  const guard = <A extends unknown[], R>(f: (...args: A) => R) => (...args: A): R => {
    if (disposed) throw graphError('graph is disposed');
    return f(...args);
  };

  let pending: (() => void)[] | undefined;
  const edit = <A extends unknown[]>(f: (...args: A) => void) => guard((...args: A): void => {
    if (pending) pending.push(() => f(...args));
    else f(...args);
  });
  const patch = (p: GraphPatch): void => {
    switch (p.kind) {
      case 'add': edits.add(p.id, p.def); break;
      case 'remove': edits.remove(p.id); break;
      case 'replace': edits.replace(p.id, p.def); break;
      case 'connect': edits.connect(p.from, p.to); break;
      case 'disconnect': edits.disconnect(p.from, p.to); break;
      case 'set': edits.set(p.id, p.param, p.value, p.rampMs); break;
    }
  };
  const batch = (patches: readonly GraphPatch[]): void => {
    validatePatches(edits.view(), patches);
    runEach(patches, (p) => { if (!disposed) patch(p); });
  };
  const apply = guard((patches: readonly GraphPatch[]): void => {
    if (pending) {
      const queued = [...patches];
      pending.push(() => batch(queued));
      return;
    }
    const queue: (() => void)[] = [];
    pending = queue;
    try {
      runEach([() => batch(patches), () => {
        runEach(queue, (next) => { if (!disposed) next(); });
      }], (step) => step());
    } finally {
      pending = undefined;
    }
  });

  const graph: AudioGraph = {
    add: edit(edits.add),
    remove: edit(edits.remove),
    replace: edit(edits.replace),
    connect: edit(edits.connect),
    disconnect: edit(edits.disconnect),
    set: edit(edits.set),
    apply,
    check: guard((patches: readonly GraphPatch[]): void => validatePatches(edits.view(), patches)),
    start: guard(transport.start),
    stop: guard(transport.stop),
    isPlaying: transport.playing,
    has: edits.has,
    ids: edits.ids,
    tap: guard((id: string, tapOpts?: AnalyserTapOptions): AnalyserTap =>
      tapWrapper(ctx, edits.live(id), tapOpts)),
    settled() {
      return new Promise((resolve) => {
        waiters.push(resolve);
        onSettle();
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (pending) pending.length = 0;
      if (ctx.state === 'running' && transport.audible()) transport.fadeOut(teardown);
      else teardown();
    },
  };
  const teardown = (): void => {
    if (torn) return;
    disposed = true;
    torn = true;
    runEach([transport.dispose, edits.dispose, () => output.disconnect(), onSettle], (step) => step());
  };
  teardowns.set(graph, teardown);
  return graph;
}
