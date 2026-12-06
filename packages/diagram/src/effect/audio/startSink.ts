/** Which stage's source threw when the graph started it: each built def reports its own start's throw. */
import type { GraphNodeDef } from '@weasel-js/audio';

export const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** The error each stage's source threw on its last start since the map was cleared, by stage id. */
export type StartSink = Map<string, unknown>;

/**
 * `def`, with a `start` that records what it throws under `id` in `sink` before rethrowing. The graph calls it on
 * `start`, on an add or replace while playing, so every source that fails is named, whatever its message says.
 * A def with no `start` is returned as is.
 */
export function withStartSink(id: string, def: GraphNodeDef, sink: StartSink): GraphNodeDef {
  if (def.start === undefined) return def;
  return {
    inputs: def.inputs,
    output: def.output,
    params: def.params,
    start(when, ended) {
      try {
        def.start!(when, ended);
      } catch (err) {
        sink.set(id, err);
        throw err;
      }
    },
    ...(def.stop ? { stop: (when: number) => def.stop!(when) } : {}),
    ...(def.dispose ? { dispose: () => def.dispose!() } : {}),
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
