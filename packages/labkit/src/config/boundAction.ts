import type { PrefAction, PrefLeaf } from '@weasel-js/prefs';
import type { ConfigActionContext } from './types';

/** What a panel tells an action it draws: its config, its writer, its reader, and the config path it sits at. */
export interface ActionBinding {
  config: Record<string, unknown>;
  setConfig: (path: string, value: unknown) => void;
  /** The value at a path as the panel shows it: an auto setting's value in effect, a default where nothing is held. */
  read: (path: string) => unknown;
  /** The config path the run is told it sits at, where a form drawing it names it by a path of its own. */
  path?: string;
}

/** `leaf`, where it is an action with a `run`, with that run told the panel's config, writer and reader too. */
export function boundAction<L extends PrefLeaf>(leaf: L, bound: ActionBinding): L {
  if (leaf.kind !== 'action') return leaf;
  const run = (leaf as unknown as PrefAction).run as
    | ((ctx: ConfigActionContext) => void | Promise<void>)
    | undefined;
  if (!run) return leaf;
  const { config, setConfig, read, path } = bound;
  return {
    ...leaf,
    // A method, not an arrow: prefs calls `leaf.run(…)`, so a `run` written as a method reads its leaf as `this`.
    run(this: unknown, ctx: { path: string }) {
      return run.call(this, {
        ...ctx,
        ...(path === undefined ? {} : { path }),
        config,
        setConfig,
        read,
      });
    },
  };
}
