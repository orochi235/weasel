import { createEmitter } from '@weasel-js/registry';
import type { EffectPipeline, EffectRun } from '../types';
import { createOwnedPass, type EffectPass, type RunPipelineOptions } from './pass';
import { createPreviewLedger, publishedPreviews } from './previews';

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
  /** Pauses, drops the run, and sets the play time back to zero: under `useEffectRunner` with a clock, to wherever
   *  the clock rests once sent back to its start, with no run started. */
  reset(): void;
  /** Moves the play clock on by `seconds` while playing, and starts a run
   *  unless one is still going. A frame source calls it once a frame. */
  advance(seconds: number): void;
  /** Moves the play clock to `seconds`, playing or not, and starts a run at
   *  it; while one is still going, one more follows it at the target of the latest seek, wherever playing has moved
   *  the clock since. Under `useEffectRunner` with a clock,
   *  the clock moves first and the run is at the time it accepted: clamped to its run, or, for a clock that is not
   *  seekable and cannot go there, the time it holds. */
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
  /** Says `state`, an object this runner's `state` answered, is on screen, and lets go of every run published before
   *  the one it shows, or before the reset it shows. States may be skipped, repeated, or told late. Previews close
   *  when no retained run or active pass holds them. */
  drawn(state: EffectRunnerState): void;
  subscribe(listener: () => void): () => void;
  /** Resets and closes every preview it still holds. The runner stays usable. */
  dispose(): void;
}

/** What `setOptions` sets. */
/** What `setOptions` can change on a running effect runner: every option but its pipeline and sources. */
export type EffectRunnerSettings = Omit<EffectRunnerOptions, 'pipeline' | 'sources'>;

/** What owns play time and play state while it is attached to a runner: `useEffectRunner`'s clock. The runner
 *  routes `play`, `pause`, `seek` and `reset` to it first, then takes back where it went. */
export interface TimeOwner {
  /** Whether it is playing now. */
  readonly playing: boolean;
  play(): void;
  pause(): void;
  /** Moves toward `seconds` and returns the seconds it holds afterwards. */
  seek(seconds: number): number;
  /** Goes back to its start, paused, without telling whoever follows it; returns the seconds it rests at. */
  reset(): number;
}

/** The runner's side of an attached {@link TimeOwner}: not on {@link EffectRunner}, so only the hook reaches it. */
export interface ClockSeam {
  /** Routes play, pause, seek and reset to `owner` from now on; `null` takes them back. */
  attach(owner: TimeOwner | null): void;
  /** Sets the play state or the time without evaluating anything: the owner moved by itself. */
  place(next: Partial<Pick<EffectRunnerState, 'playing' | 'time'>>): void;
  /** Moves the time to `seconds` and evaluates there, as `seek` does, without routing to the owner, which is there. */
  follow(seconds: number): void;
}

const SEAM = Symbol('clockSeam');

/** The seam of a runner `createEffectRunner` made. */
export const clockSeamOf = (runner: EffectRunner): ClockSeam =>
  (runner as EffectRunner & { [SEAM]: ClockSeam })[SEAM];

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
    let at: string | undefined;
    try {
      at = await pass.step();
    } catch (err) {
      // Dropped mid-stage, the pass aborts its evaluator's signal and rejects: go on with a new one.
      if (stepping.pass !== pass) continue;
      throw err;
    }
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

type Task = (signal: AbortSignal) => Promise<void>;

/** The runner's tasks, run one after another, each under the signal current when it was queued and
 *  skipped once that signal has aborted. `seek` starts a task at once when none is waiting; else it queues
 *  one that holds its own target, which later seeks replace while nothing is queued behind it, so a
 *  burst of them evaluates the last once. */
function runQueue(signalOf: () => AbortSignal) {
  let tail: Promise<void> = Promise.resolve();
  let pending = 0;
  /** The seek last in the queue, until it starts. */
  let waiting: { seconds: number } | null = null;
  const enqueue = (task: Task): Promise<void> => {
    waiting = null;
    const signal = signalOf();
    pending++;
    const done = tail.then(() => (signal.aborted ? undefined : task(signal))).catch((err: unknown) => {
      if (!signal.aborted) throw err;
    }).finally(() => { pending--; });
    tail = done.catch(() => {});
    return done;
  };
  return {
    enqueue,
    idle: () => tail,
    idleNow: () => pending === 0,
    forget: () => { waiting = null; },
    seek(seconds: number, at: (seconds: number) => Task) {
      if (waiting !== null) {
        waiting.seconds = seconds;
        return;
      }
      const target = { seconds };
      const queued = pending > 0;
      void enqueue((signal) => {
        if (waiting === target) waiting = null;
        return at(target.seconds)(signal);
      });
      if (queued) waiting = target;
    },
  };
}

/** A runner over `opts.pipeline`, with nothing run yet. */
export function createEffectRunner(opts: EffectRunnerOptions): EffectRunner {
  let { pipeline, ...options } = opts;
  let state: EffectRunnerState = { run: undefined, playing: false, time: 0 };
  const stepping: Stepping = { pass: null };
  let controller = new AbortController();
  const queue = runQueue(() => controller.signal);
  const { enqueue } = queue;
  const ledger = createPreviewLedger();
  const published = publishedPreviews(ledger);
  const listeners = createEmitter();
  let owner: TimeOwner | null = null;

  const set = (next: Partial<EffectRunnerState>) => {
    state = { ...state, ...next };
    published.note(state);
    listeners.emit();
  };
  const publish = (run: EffectRun) => {
    published.add(run);
    set({ run });
  };
  const passOptions = (time: number): RunPipelineOptions => ({ ...options, time, signal: controller.signal });
  const dropStepping = () => drop(stepping);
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
    controller.abort();
    controller = new AbortController();
    dropStepping();
    queue.forget();
    set({ run: undefined, playing: false, time: owner === null ? 0 : owner.reset() });
  };
  const place: ClockSeam['place'] = (next) => {
    if ((next.playing ?? state.playing) !== state.playing || (next.time ?? state.time) !== state.time) set(next);
  };
  // Queued before it is told, so a listener that seeks lands after this seek and not under it.
  const seekAt = (seconds: number, playing = state.playing) => {
    queue.seek(seconds, wholeRun);
    place({ playing, time: seconds });
  };
  const seam: ClockSeam = { attach: (next) => { owner = next; }, place, follow: (seconds) => { seekAt(seconds); } };

  const runner: EffectRunner = {
    get state() { return state; },
    run: () => enqueue(wholeRun(state.time)),
    step() {
      return enqueue(stepOnce(state.time));
    },
    play() {
      owner?.play();
      place({ playing: owner?.playing ?? true });
    },
    pause() {
      owner?.pause();
      place({ playing: owner?.playing ?? false });
    },
    reset,
    advance(seconds) {
      if (!state.playing) return;
      const time = state.time + seconds;
      if (queue.idleNow()) void enqueue(wholeRun(time));
      place({ time });
    },
    seek(seconds) {
      if (owner === null) {
        seekAt(seconds);
        return;
      }
      const at = owner.seek(seconds);
      seekAt(at, owner.playing);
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
    idle: queue.idle,
    setOptions(next) {
      const merged = { ...options, ...next, evaluators: next.evaluators ?? options.evaluators };
      const keys = Object.keys(next) as Array<keyof EffectRunnerSettings>;
      if (keys.every((key) => merged[key] === options[key])) return;
      for (const key of keys) if (merged[key] === undefined) delete merged[key];
      options = merged;
      dropStepping();
    },
    drawn: published.drawn,
    subscribe: listeners.subscribe,
    dispose() {
      reset();
      published.release();
    },
  };
  Object.defineProperty(runner, SEAM, { value: seam });
  return runner;
}
