// The app's own Vite plugins, for an environment that loads a module as the app's client does.

import type { Plugin, PluginOption, ResolvedConfig } from 'vite';

/** The plugins `option` holds, however nested. */
export async function flatPlugins(option: PluginOption): Promise<Plugin[]> {
  const given = await option;
  if (Array.isArray(given)) return (await Promise.all(given.map(flatPlugins))).flat();
  return given ? [given] : [];
}

const origins = new WeakMap<Plugin, Plugin>();
const tracked = new WeakSet<Plugin>();

/** Remember the client instances Vite creates, including the original plugin's placement. */
export function trackClientPlugin(plugin: Plugin): void {
  const apply = plugin.applyToEnvironment;
  if (!apply || tracked.has(plugin)) return;
  tracked.add(plugin);
  plugin.applyToEnvironment = async function (environment) {
    const result = await apply.call(this, environment);
    if (environment.name !== 'client' || result === true || !result) return result;
    const applied = await flatPlugins(result);
    for (const instance of applied) origins.set(instance, plugin);
    return applied;
  };
}

type LoadingHook = NonNullable<Plugin['resolveId' | 'load' | 'transform']>;

function clientHook<H extends LoadingHook>(hook: H | undefined, config: ResolvedConfig): H | undefined {
  if (hook === undefined) return undefined;
  const handler = typeof hook === 'function' ? hook : hook.handler;
  const wrapped = new Proxy(handler, {
    apply(target, context: NonNullable<ThisParameterType<typeof handler>>, args: unknown[]) {
      const environment = new Proxy(context.environment, {
        get(inline, key) {
          if (key === 'name') return 'client';
          if (key === 'config') return { ...config, ...config.environments.client };
          if (key === 'getTopLevelConfig') return () => config;
          const value: unknown = Reflect.get(inline, key, inline);
          return typeof value === 'function' ? value.bind(inline) : value;
        },
      });
      const client = new Proxy(context, {
        get(inline, key) {
          if (key === 'environment') return environment;
          const value: unknown = Reflect.get(inline, key, inline);
          return typeof value === 'function' ? value.bind(inline) : value;
        },
      });
      const options = args.at(-1) as object | undefined;
      args[args.length - 1] = { ...options, ssr: false };
      return Reflect.apply(target, client, args);
    },
  });
  return (typeof hook === 'function' ? wrapped : { ...hook, handler: wrapped }) as H;
}

/** One of the app's plugins, where Vite runs it. */
export interface ClientPlugin {
  enforce: Plugin['enforce'];
  plugin: Plugin;
}

/** The loading hooks of the app's resolved client plugins, in Vite's order. */
export function clientPlugins(config: ResolvedConfig, own: WeakSet<Plugin>): ClientPlugin[] {
  return (config.environments.client?.plugins ?? []).flatMap((instance) => {
    const original = own.has(instance) ? instance : origins.get(instance);
    if (!original || !own.has(original)) return [];
    const { name, resolveId, load, transform } = instance;
    const { enforce } = original;
    return [{
      enforce,
      plugin: {
        name, enforce,
        resolveId: clientHook(resolveId, config),
        load: clientHook(load, config),
        transform: clientHook(transform, config),
      },
    }];
  });
}
