// The app's own Vite plugins, for an environment that loads a module as the app's client does.

import type { Plugin, PluginOption, ResolvedConfig } from 'vite';

/** The plugins `option` holds, however nested. */
export async function flatPlugins(option: PluginOption): Promise<Plugin[]> {
  const given = await option;
  if (Array.isArray(given)) return (await Promise.all(given.map(flatPlugins))).flat();
  return given ? [given] : [];
}

type AppliesTo = Parameters<NonNullable<Plugin['applyToEnvironment']>>[0];

/** The client environment of `config`, as a plugin's `applyToEnvironment` is handed one. */
const clientOf = (config: ResolvedConfig): AppliesTo => {
  const own = { ...config, ...config.environments.client };
  return { name: 'client', config: own, logger: config.logger, getTopLevelConfig: () => config } as unknown as AppliesTo;
};

/** `plugin`'s part in resolving and loading a module alone: the app runs its other hooks, and running them again would
 *  start, end, or configure it twice. */
const loadingHooksOf = ({ name, enforce, resolveId, load, transform }: Plugin): Plugin => ({ name, enforce, resolveId, load, transform });

/** One of the app's plugins, where Vite runs it. */
export interface ClientPlugin {
  enforce: Plugin['enforce'];
  plugin: Plugin;
}

/** Those of `own`, the plugins the app's config was given, that apply to its client, in the order Vite runs them. */
export async function clientPlugins(config: ResolvedConfig, own: WeakSet<Plugin>): Promise<ClientPlugin[]> {
  const client = clientOf(config);
  const running = new Set<Plugin>([...config.plugins, ...(config.environments.client?.plugins ?? [])]);
  const applied = await Promise.all(config.plugins.filter((plugin) => own.has(plugin)).map(async (plugin) => {
    const to = plugin.applyToEnvironment ? await plugin.applyToEnvironment(client) : true;
    const given = to === true ? [plugin] : await flatPlugins(to);
    // One made for this call is this environment's alone, to start and end with it.
    return given.map((each) => ({ enforce: plugin.enforce, plugin: running.has(each) ? loadingHooksOf(each) : each }));
  }));
  return applied.flat();
}
