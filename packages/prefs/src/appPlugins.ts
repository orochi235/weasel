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

type Hook<Handler> = Handler | { handler: Handler };
type LoadingContext = { environment: AppliesTo };
type LoadingHandler = (...args: never[]) => unknown;

function forClient<Configured extends Hook<LoadingHandler>>(
  hook: Configured | undefined, clientFor: (actual: AppliesTo) => AppliesTo, optionsAt: 1 | 2,
): Configured | undefined {
  if (!hook) return undefined;
  const handler = typeof hook === 'function' ? hook : hook.handler;
  const wrapped = async function (this: LoadingContext, ...args: unknown[]) {
    const client = clientFor(this.environment);
    const context = new Proxy(this, {
      get(target, key) {
        if (key === 'environment') return client;
        const value: unknown = Reflect.get(target, key, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    const options = args.at(optionsAt);
    if (options && typeof options === 'object') args.splice(optionsAt, 1, { ...options, ssr: false });
    try {
      return await (Reflect.apply(handler, context, args) as unknown);
    } catch (error) {
      if (error instanceof Error && Object.isExtensible(error)) throw error;
      const issue = new Error(error instanceof Error ? error.message : String(error), { cause: error });
      if (error instanceof Error) issue.stack = error.stack;
      throw issue;
    }
  };
  return (typeof hook === 'function' ? wrapped : { ...hook, handler: wrapped }) as Configured;
}

function inClient(plugin: Plugin, clientFor: (actual: AppliesTo) => AppliesTo): Plugin {
  return {
    ...plugin,
    resolveId: forClient(plugin.resolveId, clientFor, 2),
    load: forClient(plugin.load, clientFor, 1),
    transform: forClient(plugin.transform, clientFor, 2),
  };
}

/** One of the app's plugins, where Vite runs it. */
export interface ClientPlugin {
  enforce: Plugin['enforce'];
  plugin: Plugin;
}

/** Those of `own`, the plugins the app's config was given, that apply to its client, in the order Vite runs them. */
export async function clientPlugins(config: ResolvedConfig, own: WeakSet<Plugin>): Promise<ClientPlugin[]> {
  const client = clientOf(config);
  const environments = new WeakMap<AppliesTo, AppliesTo>();
  const clientFor = (actual: AppliesTo): AppliesTo => {
    let environment = environments.get(actual);
    if (!environment) {
      environment = Object.create(actual, {
        name: { value: 'client' },
        config: { value: { ...actual.config, ...config.environments.client, consumer: 'client' } },
        getTopLevelConfig: { value: () => config },
      }) as AppliesTo;
      environments.set(actual, environment);
    }
    return environment;
  };
  const running = new Set<Plugin>([...config.plugins, ...(config.environments.client?.plugins ?? [])]);
  const applied = await Promise.all(config.plugins.filter((plugin) => own.has(plugin)).map(async (plugin) => {
    const to = plugin.applyToEnvironment ? await plugin.applyToEnvironment(client) : true;
    const given = to === true ? [plugin] : await flatPlugins(to);
    // One made for this call is this environment's alone, to start and end with it.
    return given.map((each) => ({ enforce: plugin.enforce, plugin: inClient(running.has(each) ? loadingHooksOf(each) : each, clientFor) }));
  }));
  return applied.flat();
}
