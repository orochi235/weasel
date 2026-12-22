import { createEmitter } from '@weasel-js/registry';
import type { EffectPipeline, EffectRun } from '../types';
import { createOwnedPass, type EffectPass, type RunPipelineOptions } from './pass';
import { createPreviewLedger, previewsOf } from './previews';

/** What `createEffectRunner` is made with. */
export interface EffectRunnerOptions extends Omit<RunPipelineOptions, 'time' | 'signal'> {
  pipeline: EffectPipeline;
}

/** What a runner shows now. A new object whenever any of it changes. */
export interface EffectRunnerState {
  /** The run to draw: the last whole run, or the step run so far. */
  run: EffectRun | undefined;
  playing: boolean;
  /** Seconds of play time. */
  time: number;
}

/** Runs one pipeline over and over: whole, a stage at a time, or every frame
 *  while playing. It owns the values its runs make and the previews in them. */
export interface EffectRunner {
  readonly state: EffectRunnerState;
  /** One whole run at the current play time. */
  run(): Promise<void>;
  /** Evaluates the next stage the run reaches and makes it the run's `at`;
   *  after the last stage, starts over. */
  step(): Promise<void>;
  play(): void;
  pause(): void;
  /** Pauses, drops the run, and sets the clock back to zero. */
  reset(): void;
  /** Moves the play clock on by `seconds` while playing, and starts a run
   *  unless one is still going. A frame source calls it once a frame. */
  advance(seconds: number): void;
  /** Moves the play clock to `seconds`, playing or not, and starts a run at
   *  it; while one is still going, one more follows it at the latest time. A
   *  clock that can be scrubbed calls it on every frame it moves. */
  seek(seconds: number): void;
  /** The next run, step, or played frame follows `pipeline`. A step run under
   *  way starts over. */
  setPipeline(pipeline: EffectPipeline): void;
  /** The next run, step, or played frame reads `sources`; `undefined` hands
   *  none. A step run under way starts over. */
  setSources(sources: Readonly<Record<string, unknown>> | undefined): void;
  /** Settles once every run and step asked for so far has finished, failed or been dropped; then
   *  no run reads the sources it was handed before, so their owner may close them. */
  idle(): Promise<void>;
  /** Sets each option `opts` names; one named as `undefined` goes back to its
   *  default (`evaluators`, which has none, stays), and one left out stays. A step run under way starts over when
   *  any of them changes. */
  setOptions(opts: { [K in keyof EffectRunnerSettings]?: EffectRunnerSettings[K] | undefined }): void;
  /** Acknowledges each displayed state once, in display order. An undefined run acknowledges
   *  the oldest pending reset. Previews close when no retained run or active pass holds them. */
  drawn(run: EffectRun | undefined): void;
  subscribe(listener: () => void): () => void;
  /** Resets and closes every preview it still holds. The runner stays usable. */
  dispose(): void;
}

/** What `setOptions` sets. */
/** What `setOptions` can change on a running effect runner: every option but its pipeline and sources. */
export type EffectRunnerSettings = Omit<EffectRunnerOptions, 'pipeline' | 'sources'>;

/** The pass a runner steps, if one is under way. */
interface Stepping {
  pass: EffectPass | null;
}

function drop(stepping: Stepping): void {
  stepping.pass?.dispose();
  stepping.pass = null;
}

/** Evaluates the next stage of the pass `stepping` holds, made by `make` when none is, and publishes
 *  the run to show: after the last stage it starts over, and a pass dropped while its stage was
 *  under way frees what that stage made and the step goes on with a new one, unless `signal` has
 *  aborted: then there is no run to show. */
async function stepRun(
  stepping: Stepping,
  make: () => EffectPass,
  signal: AbortSignal,
  publish: (run: EffectRun) => void,
): Promise<void> {
  let wrapped = false;
  for (;;) {
    if (signal.aborted) return;
    const pass = stepping.pass ??= make();
    const at = await pass.step();
    if (stepping.pass !== pass) continue;
    if (at === undefined && !wrapped) {
      wrapped = true;
      drop(stepping);
      continue;
    }
    publish(at === undefined ? pass.run : { ...pass.run, at });
    return;
  }
}

/** A runner over `opts.pipeline`, with nothing run yet. */
export function createEffectRunner(opts: EffectRunnerOptions): EffectRunner {
  let { pipeline, ...options } = opts;
  let state: EffectRunnerState = { run: undefined, playing: false, time: 0 };
  const stepping: Stepping = { pass: null };
  let controller = new AbortController();
  let tail: Promise<void> = Promise.resolve();
  let pending = 0;
  let behind = false;
  // Runs published and not yet known to be off screen, oldest first.
  const ledger = createPreviewLedger();
  const published: Array<{ run: EffectRun; epoch: number; release: () => void }> = [];
  const resets: number[] = [];
  let epoch = 0;
  const releaseBefore = (at: number) => {
    for (const entry of published.splice(0, at)) entry.release();
  };
  const listeners = createEmitter();

  const set = (next: Partial<EffectRunnerState>) => {
    state = { ...state, ...next };
    listeners.emit();
  };
  const publish = (run: EffectRun) => {
    published.push({ run, epoch, release: ledger.hold(previewsOf(run)).release });
    set({ run });
  };
  const passOptions = (time: number): RunPipelineOptions => ({ ...options, time, signal: controller.signal });
  const dropStepping = () => drop(stepping);
  const enqueue = (task: (signal: AbortSignal) => Promise<void>): Promise<void> => {
    const signal = controller.signal;
    pending++;
    const done = tail.then(() => (signal.aborted ? undefined : task(signal))).catch((err: unknown) => {
      if (!signal.aborted) throw err;
    }).finally(() => { pending--; });
    tail = done.catch(() => {});
    return done;
  };
  // Takes the clock as it reads when asked, not when the run before it lets it start.
  const wholeRun = (time: number) => async (signal: AbortSignal) => {
    dropStepping();
    const pass = createOwnedPass(pipeline, passOptions(time), ledger);
    try {
      while ((await pass.step()) !== undefined);
      if (!signal.aborted) publish(pass.run);
    } finally {
      pass.dispose();
    }
  };

  const stepOnce = (time: number) => (signal: AbortSignal) =>
    stepRun(stepping, () => createOwnedPass(pipeline, passOptions(time), ledger), signal, publish);
  const reset = () => {
    if (published.at(-1)?.epoch === epoch) resets.push(++epoch);
    controller.abort();
    controller = new AbortController();
    dropStepping();
    behind = false;
    set({ run: undefined, playing: false, time: 0 });
  };

  return {
    get state() { return state; },
    run: () => enqueue(wholeRun(state.time)),
    step() {
      return enqueue(stepOnce(state.time));
    },
    play: () => { if (!state.playing) set({ playing: true }); },
    pause: () => { if (state.playing) set({ playing: false }); },
    reset,
    advance(seconds) {
      if (!state.playing) return;
      state = { ...state, time: state.time + seconds };
      if (pending === 0) void enqueue(wholeRun(state.time));
    },
    seek(seconds) {
      state = { ...state, time: seconds };
      if (pending === 0) void enqueue(wholeRun(seconds));
      else if (!behind) {
        behind = true;
        void enqueue((signal) => {
          behind = false;
          return wholeRun(state.time)(signal);
        });
      }
    },
    setPipeline(next) {
      if (next === pipeline) return;
      pipeline = next;
      dropStepping();
    },
    setSources(sources) {
      if (sources === options.sources) return;
      options = { ...options, sources };
      if (sources === undefined) delete options.sources;
      dropStepping();
    },
    idle: () => tail,
    setOptions(next) {
      const merged = { ...options, ...next, evaluators: next.evaluators ?? options.evaluators };
      const keys = Object.keys(next) as Array<keyof EffectRunnerSettings>;
      if (keys.every((key) => merged[key] === options[key])) return;
      for (const key of keys) if (merged[key] === undefined) delete merged[key];
      options = merged;
      dropStepping();
    },
    drawn(run) {
      if (run === undefined) {
        const boundary = resets.shift();
        if (boundary === undefined) return;
        const at = published.findIndex((entry) => entry.epoch >= boundary);
        releaseBefore(at < 0 ? published.length : at);
      } else {
        const at = published.findIndex((entry) => entry.run === run);
        if (at < 0) return;
        while (resets[0] !== undefined && resets[0] <= published[at]!.epoch) resets.shift();
        releaseBefore(at);
      }
    },
    subscribe: listeners.subscribe,
    dispose() {
      reset();
      releaseBefore(published.length);
      resets.length = 0;
    },
  };
}
