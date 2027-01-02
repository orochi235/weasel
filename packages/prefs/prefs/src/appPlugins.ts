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
  const track: NonNullable<Plugin['applyToEnvironment']> = function (this: Plugin, environment) {
    if (environment.name !== 'client') return apply.call(this, environment);
    return remember(apply.call(this, environment));
  };
  const remember = async (result: ReturnType<typeof apply>): Promise<Plugin[]> => {
    const applied = await result;
    if (applied === true) return [plugin];
    const instances = await flatPlugins(applied);
    for (const instance of instances) origins.set(instance, plugin);
    return instances;
  };
  plugin.applyToEnvironment = track;
}

type LoadingHook = NonNullable<Plugin['resolveId' | 'load' | 'transform']>;
type HookHandler<H> = H extends { handler: infer Handler } ? Handler : H;
type LoadingContext = ThisParameterType<HookHandler<LoadingHook>>;

type LoadingEnvironment = LoadingContext['environment'];

/** `target`, with `own` in place of the properties it names. Every other method runs on `target` itself. */
const withOwn = <T extends object>(target: T, own: Readonly<Record<string, unknown>>): T => new Proxy(target, {
  get(from, key) {
    if (typeof key === 'string' && Object.hasOwn(own, key)) return own[key];
    const value: unknown = Reflect.get(from, key, from);
    return typeof value === 'function' ? value.bind(from) : value;
  },
});

/** Each environment as the client of `config`: one object for each, which a plugin may keep its state by. */
function clientEnvironments(config: ResolvedConfig): (actual: LoadingEnvironment) => LoadingEnvironment {
  const own = { name: 'client', config: { ...config, ...config.environments.client }, getTopLevelConfig: () => config };
  const clients = new WeakMap<LoadingEnvironment, LoadingEnvironment>();
  return (actual) => {
    const client = clients.get(actual) ?? withOwn(actual, own);
    clients.set(actual, client);
    return client;
  };
}

/** `error` as Vite can add to it: a copy where it is frozen, or no error at all. */
function extensibleError(error: unknown): Error {
  if (error instanceof Error && Object.isExtensible(error)) return error;
  const issue = new Error(error instanceof Error ? error.message : String(error), { cause: error });
  if (error instanceof Error) issue.stack = error.stack;
  return issue;
}

/** `hook` run as the client's, its options being the argument at `optionsAt`. */
function clientHook<H extends LoadingHook>(hook: H | undefined, clientOf: (actual: LoadingEnvironment) => LoadingEnvironment, optionsAt: 1 | 2): H | undefined {
  if (hook === undefined) return undefined;
  const handler = typeof hook === 'function' ? hook : hook.handler;
  const wrapped = async function (this: LoadingContext, ...args: unknown[]): Promise<unknown> {
    args[optionsAt] = { ...(args[optionsAt] as object | undefined), ssr: false };
    try {
      return await (Reflect.apply(handler, withOwn(this, { environment: clientOf(this.environment) }), args) as unknown);
    } catch (error) {
      throw extensibleError(error);
    }
  };
  return (typeof hook === 'function' ? wrapped : { ...hook, handler: wrapped }) as H;
}

/** One of the app's plugins, where Vite runs it. */
export interface ClientPlugin {
  enforce: Plugin['enforce'];
  plugin: Plugin;
}

/** The loading hooks of the app's resolved client plugins, in Vite's order. */
export function clientPlugins(config: ResolvedConfig, own: WeakSet<Plugin>): ClientPlugin[] {
  const clientOf = clientEnvironments(config);
  return (config.environments.client?.plugins ?? []).flatMap((instance) => {
    const original = own.has(instance) ? instance : origins.get(instance);
    if (!original || !own.has(original)) return [];
    const { name, resolveId, load, transform } = instance;
    const { enforce } = original;
    return [{
      enforce,
      plugin: {
        name, enforce,
        resolveId: clientHook(resolveId, clientOf, 2),
        load: clientHook(load, clientOf, 1),
        transform: clientHook(transform, clientOf, 2),
      },
    }];
  });
}
