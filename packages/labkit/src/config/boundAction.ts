import type { PrefAction, PrefLeaf } from '@weasel-js/prefs';
import type { ConfigActionContext } from './types';

/** `leaf`, where it is an action with a `run`, with that run told the panel's config and writer too. `path` is the
 *  config path it is told it sits at, where a form drawing it names it by a path of its own. */
export function boundAction<L extends PrefLeaf>(
  leaf: L,
  config: Record<string, unknown>,
  setConfig: (path: string, value: unknown) => void,
  path?: string,
): L {
  if (leaf.kind !== 'action') return leaf;
  const run = (leaf as unknown as PrefAction).run as
    | ((ctx: ConfigActionContext) => void | Promise<void>)
    | undefined;
  if (!run) return leaf;
  return {
    ...leaf,
    // A method, not an arrow: prefs calls `leaf.run(…)`, so a `run` written as a method reads its leaf as `this`.
    run(this: unknown, ctx: { path: string }) {
      return run.call(this, { ...ctx, ...(path === undefined ? {} : { path }), config, setConfig });
    },
  };
}
