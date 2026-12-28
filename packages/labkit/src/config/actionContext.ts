import type { PrefActionContext } from '@weasel-js/prefs';
import { configValueAt, setOwn } from './path';
import type { ConfigActionContext } from './types';

/** What a `run` may be told: a lab's context, or a prefs surface's. */
type EitherContext = PrefActionContext | ConfigActionContext;

/**
 * `run`, an action leaf's, told what both contracts name whichever surface calls it: a lab tells a run its config
 * and writer and a prefs surface its reader and writer, and each is given the other's from them. A config read
 * through a prefs surface holds the value at each of `keys`, the schema's own top-level keys. So a schema carried
 * between the two forms (`prefsFromConfig`, `f.prefs`) keeps runs that work on either surface.
 */
export function withBothContexts(
  run: (ctx: never) => void | Promise<void>,
  keys: readonly string[],
): (ctx: EitherContext) => void | Promise<void> {
  // A method, not an arrow: a surface calls `leaf.run(…)`, so a `run` written as a method reads its leaf as `this`.
  return function (this: unknown, ctx: EitherContext) {
    let both: PrefActionContext & ConfigActionContext;
    if ('setConfig' in ctx) {
      // A lab panel tells the run its reader, which answers as the panel shows a value; a bare context, the config.
      const { config } = ctx;
      const read = ctx.read ?? ((at: string) => configValueAt(config, at));
      both = { ...ctx, read, write: ctx.setConfig };
    } else {
      if (ctx.read === undefined)
        throw new TypeError('A config action requires a preference value source');
      const config: Record<string, unknown> = {};
      for (const key of keys) {
        const value = ctx.read(key);
        if (value !== undefined) setOwn(config, key, value);
      }
      both = { ...ctx, config, setConfig: ctx.write };
    }
    return (run as (ctx: PrefActionContext & ConfigActionContext) => void | Promise<void>).call(
      this,
      both,
    );
  };
}
