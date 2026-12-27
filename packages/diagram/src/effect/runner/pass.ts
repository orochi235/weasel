import { MINUS_SIGN } from '@weasel-js/quantity';
import { getOwn, setOwn } from '@weasel-js/registry';
import { previewBoxFor, shownPorts, uniqueStages, type PreviewSize } from '../draw';
import type { EffectInputPort, EffectPipeline, EffectRun, EffectStage, EffectStageRun } from '../types';
import { carryingWires, runOrder } from './order';
import { paramValues } from './params';
import { createPreviewLedger } from './previews';
import type { EffectEvaluator, EffectEvaluators, EffectValueKind, EffectValueKinds } from './types';

/** Options for `runPipeline` and `createEffectRunner`. */
export interface RunPipelineOptions {
  /** By stage `type`. A stage whose type has none fails. */
  evaluators: EffectEvaluators;
  /** By value type. A value whose type has none shows as text when it is a
   *  number, string, or boolean, and has no preview. */
  kinds?: EffectValueKinds;
  /** Handed to every evaluator, for source stages. The run never disposes them. */
  sources?: Readonly<Record<string, unknown>>;
  /** Seconds of play time. Default 0. */
  time?: number;
  signal?: AbortSignal;
  /** Make a preview of each output whose kind can. Default true. */
  previews?: boolean;
  /** The size previews are made at: `RunRowOptions.previewSize`. Default `PREVIEW_SIZE`. */
  previewSize?: PreviewSize;
}

/** A run taken a stage at a time. */
export interface EffectPass {
  /** Evaluates the next stage the run reaches, passing over those it does
   *  not, and returns its id; `undefined` once none is left. Rejects once the pass is abandoned. */
  step(): Promise<string | undefined>;
  /** The run so far: a new object after each step. */
  readonly run: EffectRun;
  /** Disposes every value the pass made. Its previews are the caller's. A disposer that throws is
   *  reported as an uncaught error, and the rest still run. A pass with stages left is abandoned: the signal its
   *  evaluators were handed aborts, and a step under way, queued, or asked for later rejects; what the one under way
   *  made is disposed once it settles. */
  dispose(): void;
}

/** A pass over `pipeline` that has evaluated nothing yet. */
export function createPass(pipeline: EffectPipeline, opts: RunPipelineOptions): EffectPass {
  return createOwnedPass(pipeline, opts, createPreviewLedger(), false);
}

export function createOwnedPass(
  pipeline: EffectPipeline, opts: RunPipelineOptions, ledger: ReturnType<typeof createPreviewLedger>, releasePreviews = true,
): EffectPass {
  const held = ledger.hold();
  const stages = new Map(uniqueStages(pipeline).map((s) => [s.id, s]));
  const queue = runOrder(pipeline).order;
  const wires = carryingWires(pipeline).map((w) => w.wire);
  // The outputs of each stage that ran, which feed the stages after it.
  const made = new Map<string, Readonly<Record<string, unknown>>>();
  // Every stage's outputs, shown or not, for `dispose`.
  const owned: Array<[EffectStage, Readonly<Record<string, unknown>>]> = [];
  const sources = opts.sources ?? {};
  const size = previewBoxFor(opts.previewSize);
  const { signal, end, abandon } = abandonment(opts.signal);
  let run: EffectRun = { stages: {} };

  const kindOf = (type: string) => (opts.kinds ? getOwn(opts.kinds, type) : undefined);

  // A stage's outputs are owned (and disposed), and feed the stages after it, from the moment it hands them back; a
  // show or preview that fails marks the stage's entry but takes nothing from what it made.
  const evaluate = async (stage: EffectStage, inputs: Record<string, unknown>) => {
    const start = performance.now();
    try {
      let outputs: Readonly<Record<string, unknown>>;
      let entry: EffectStageRun = {};
      if (stage.bypassed === true) outputs = passThrough(stage, inputs);
      else {
        const evaluator: EffectEvaluator | undefined = stage.type === undefined ? undefined : getOwn(opts.evaluators, stage.type);
        if (evaluator === undefined) throw new Error(`no evaluator for type "${stage.type ?? ''}"`);
        const result = await evaluator({ stage, inputs, params: paramValues(stage), sources, time: opts.time ?? 0, signal });
        outputs = result.outputs;
        entry = { cost: performance.now() - start, ...(result.taken !== undefined ? { taken: result.taken } : {}) };
      }
      owned.push([stage, outputs]);
      signal.throwIfAborted();
      made.set(stage.id, outputs);
      let full: EffectStageRun;
      try {
        full = { ...entry, ...(await shown(stage, inputs, outputs, kindOf, size, opts.previews !== false, held, signal)) };
      } catch (err) {
        signal.throwIfAborted();
        full = { ...entry, cost: entry.cost ?? performance.now() - start, error: messageOf(err) };
      }
      run = { stages: { ...run.stages, [stage.id]: full } };
    } catch (err) {
      signal.throwIfAborted();
      const cost = performance.now() - start;
      run = { stages: { ...run.stages, [stage.id]: { cost, error: messageOf(err) } } };
    }
  };

  // The next stage a value reaches, or that asks for none. Everything that could feed the head of the queue has run or
  // been passed over, so once this finds nothing the pass is at its end.
  const reach = () => {
    while (queue.length > 0) {
      const stage = stages.get(queue.shift()!)!;
      const inputs = inputsOf(stage, wires, made);
      if ((stage.inputs?.length ?? 0) === 0 || Object.keys(inputs).length > 0) return { stage, inputs };
    }
    end();
    return undefined;
  };
  let next: ReturnType<typeof reach>;
  const advance = async (): Promise<string | undefined> => {
    signal.throwIfAborted();
    const at = next ?? reach();
    if (at === undefined) return undefined;
    await evaluate(at.stage, at.inputs);
    signal.throwIfAborted();
    next = reach();
    return at.stage.id;
  };
  let tail = Promise.resolve();
  let active = false;
  let disposed = false;

  const release = () => {
    if (releasePreviews) held.release();
    disposeOutputs(owned, sources, kindOf);
    made.clear();
    owned.length = 0;
  };

  return {
    get run() { return run; },
    step() {
      const stepped = tail.then(async () => {
        active = true;
        try {
          return await advance();
        } finally {
          active = false;
          if (disposed) release();
        }
      });
      tail = stepped.then(() => {}, () => {});
      return stepped;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      abandon();
      if (!active) release();
    },
  };
}

/** A pass's own signal. It follows `outer` until `end`, called once no stage is left to evaluate, or `abandon`, which
 *  aborts it unless the pass had ended: one that ran to its end is not abandoned by its disposal. */
function abandonment(outer: AbortSignal | undefined) {
  const own = new AbortController();
  let ended = false;
  const follow = () => own.abort(outer?.reason);
  if (outer?.aborted === true) follow();
  else outer?.addEventListener('abort', follow, { once: true });
  const unfollow = () => outer?.removeEventListener('abort', follow);
  return {
    signal: own.signal,
    end() {
      ended = true;
      unfollow();
    },
    abandon() {
      unfollow();
      if (!ended) own.abort();
    },
  };
}

async function shown(
  stage: EffectStage, inputs: Readonly<Record<string, unknown>>, outputs: Readonly<Record<string, unknown>>,
  kindOf: (type: string) => EffectValueKind | undefined, size: ReturnType<typeof previewBoxFor>,
  enabled: boolean, held: ReturnType<ReturnType<typeof createPreviewLedger>['hold']>, signal: AbortSignal,
) {
  const values: Record<string, string> = {};
  const previews: Record<string, ImageBitmap> = {};
  const added: ImageBitmap[] = [];
  const given = (stage.outputs?.length ?? 0) === 0;
  try {
    for (const port of shownPorts(stage)) {
      const value = getOwn(given ? inputs : outputs, port.id);
      if (value === undefined) continue;
      const items = given && 'many' in port && port.many === true ? value as readonly unknown[] : [value];
      const kind = kindOf(port.type);
      const texts = items.map((item) => kind?.show !== undefined ? kind.show(item) : plainText(item))
        .filter((text) => text !== undefined);
      if (texts.length > 0) setOwn(values, port.id, texts.join(', '));
      const preview = !enabled || items.length !== 1 ? undefined : await kind?.preview?.(items[0], size);
      if (preview !== undefined) {
        if (held.add(preview)) added.push(preview);
        setOwn(previews, port.id, preview);
      }
      signal.throwIfAborted();
    }
  } catch (err) {
    for (const bitmap of added) held.remove(bitmap);
    throw err;
  }
  return {
    ...(Object.keys(values).length > 0 ? { values } : {}),
    ...(Object.keys(previews).length > 0 ? { previews } : {}),
  };
}

function inputsOf(
  stage: EffectStage,
  wires: EffectPipeline['wires'],
  made: ReadonlyMap<string, Readonly<Record<string, unknown>>>,
): Record<string, unknown> {
  const many = new Set((stage.inputs ?? []).filter((i) => i.many === true).map((i) => i.id));
  const inputs = new Map<string, unknown>();
  for (const w of wires) {
    if (w.to.stage !== stage.id || (inputs.has(w.to.port) && !many.has(w.to.port))) continue;
    const from = made.get(w.from.stage);
    const value = from && getOwn(from, w.from.port);
    if (value === undefined) continue;
    if (!many.has(w.to.port)) inputs.set(w.to.port, value);
    else {
      const list = inputs.get(w.to.port) as unknown[] | undefined;
      if (list === undefined) inputs.set(w.to.port, [value]);
      else list.push(value);
    }
  }
  return Object.fromEntries(inputs);
}

function disposeOutputs(
  owned: ReadonlyArray<[EffectStage, Readonly<Record<string, unknown>>]>,
  sources: Readonly<Record<string, unknown>>,
  kindOf: (type: string) => EffectValueKind | undefined,
): void {
  const given = new Set(Object.values(sources));
  const done = new Set<unknown>();
  for (const [stage, outputs] of owned) {
    for (const port of stage.outputs ?? []) {
      const value = getOwn(outputs, port.id);
      const kind = kindOf(port.type);
      if (value === undefined || given.has(value) || done.has(value) || kind?.dispose === undefined) continue;
      done.add(value);
      try {
        kind.dispose(value);
      } catch (err) {
        // Reported as an uncaught error would be, so one bad disposer neither strands the rest nor the run.
        queueMicrotask(() => { throw err; });
      }
    }
  }
}

/** Each output's value for a bypassed stage: its first input of the same type
 *  that has one, and of a `many` input, the first wire's value. */
function passThrough(stage: EffectStage, inputs: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out = new Map<string, unknown>();
  const inputValue = (input: EffectInputPort): unknown => {
    const value = getOwn(inputs, input.id);
    return input.many === true ? (value as readonly unknown[] | undefined)?.[0] : value;
  };
  for (const port of stage.outputs ?? []) {
    const value = (stage.inputs ?? []).filter((i) => i.type === port.type).map(inputValue).find((v) => v !== undefined);
    if (value !== undefined) out.set(port.id, value);
  }
  return Object.fromEntries(out);
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function plainText(value: unknown): string | undefined {
  if (typeof value === 'number') return String(value).replaceAll('-', MINUS_SIGN);
  return typeof value === 'string' || typeof value === 'boolean' ? String(value) : undefined;
}
