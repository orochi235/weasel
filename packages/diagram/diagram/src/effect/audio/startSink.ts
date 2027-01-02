/** Which stage's source threw when the graph started it: each built def reports its own start's throw. */
import type { GraphNodeDef } from '@weasel-js/audio';

export const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** The error each stage's source threw on its last start since the map was cleared, by stage id. */
export type StartSink = Map<string, unknown>;

/** The stages whose def's stop or dispose hook threw since the set was cleared: a throw from a def on its way out,
 *  which the graph raises once the edit that let it go has landed. */
export type HookSink = Set<string>;

/**
 * `def`, with a `start` that records what it throws under `id` in `sink`, and a `stop` and `dispose` that note `id`
 * in `hooks` when they throw, each before rethrowing. The graph calls `start` on `start`, and on an add or replace
 * while playing, so every source that fails is named, whatever its message says; a hook's throw is told from a
 * wiring one the same way. A def with none of the three is returned as is.
 */
export function withStartSink(id: string, def: GraphNodeDef, sink: StartSink, hooks: HookSink): GraphNodeDef {
  const { start, stop, dispose } = def;
  if (start === undefined && stop === undefined && dispose === undefined) return def;
  const noted = <A extends unknown[]>(hook: (...args: A) => void) => (...args: A): void => {
    try {
      hook(...args);
    } catch (err) {
      hooks.add(id);
      throw err;
    }
  };
  return {
    inputs: def.inputs,
    output: def.output,
    params: def.params,
    ...(start ? {
      start(when: number, ended?: () => void) {
        try {
          start.call(def, when, ended);
        } catch (err) {
          sink.set(id, err);
          throw err;
        }
      },
    } : {}),
    ...(stop ? { stop: noted((when: number) => stop.call(def, when)) } : {}),
    ...(dispose ? { dispose: noted(() => dispose.call(def)) } : {}),
  };
}

/** Each stage in `sink`, with its error's message, in `broken`, and in `failed`; then clears `sink`. */
export function drainStarts(sink: StartSink, broken: Map<string, string>, failed: Set<string>): void {
  for (const [id, err] of sink) {
    broken.set(id, messageOf(err));
    failed.add(id);
  }
  sink.clear();
}
