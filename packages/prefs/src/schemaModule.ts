// Imports a schema module in Node as the app's client loads it, for the stylesheet plugin.

import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunnableDevEnvironment, resolveConfig, type Plugin, type ResolvedConfig, type RunnableDevEnvironment } from 'vite';
import { ESModulesEvaluator, type EvaluatedModuleNode, type ModuleRunnerContext } from 'vite/module-runner';
import { clientPlugins } from './appPlugins';
import { CommonJsGraph, isCommonJs } from './commonJs';

/** What `config` substitutes in the app's modules: its `define`, and every `import.meta.env` variable. The runner reads
 *  no env files and is always a dev server, so it would work these out differently. */
const appDefines = (config: ResolvedConfig): Record<string, unknown> => {
  const env: Record<string, unknown> = { ...config.env, SSR: false };
  const define = { ...config.define, ...config.environments.client?.define };
  const fields = new Map(Object.entries(env).map(([key, value]) => [key, JSON.stringify(value)]));
  for (const [key, value] of Object.entries(define)) {
    if (key.startsWith('import.meta.env.')) fields.set(key.slice(16), typeof value === 'string' ? value : JSON.stringify(value));
  }
  delete define['import.meta.env.SSR'];
  return {
    ...Object.fromEntries(Object.entries(env).filter(([key]) => key !== 'SSR').map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
    'import.meta.env': `{${[...fields].map(([key, value]) => `${JSON.stringify(key)}:${value}`).join(',')}}`,
    ...define,
  };
};

const trackFiles = (read: Set<string>): Plugin => ({
  name: 'weasel-prefs-css-watch-imports',
  enforce: 'pre',
  load(id) {
    const path = id.split('?', 1)[0]!;
    if (isAbsolute(path)) read.add(path);
  },
});

const captureCommonJs = (commonJs: Map<string, string>): Plugin => ({
  name: 'weasel-prefs-css-commonjs',
  enforce: 'post',
  async transform(code, id) {
    if (!isAbsolute(id) || !(await isCommonJs(id, code))) return;
    commonJs.set(id, code);
    return 'export {};';
  },
});

/** Evaluates each CommonJS file through `graph`, and remembers by error the module whose own code threw it: those
 *  importing it reject after it, with the same error. */
class BlamingEvaluator extends ESModulesEvaluator {
  /** The module each error came from. */
  readonly threw = new Map<unknown, string>();

  constructor(private readonly commonJs: ReadonlyMap<string, string>, private readonly graph: CommonJsGraph) {
    super();
  }

  private blame(error: unknown, module: string): void {
    if (!this.threw.has(error)) this.threw.set(error, module);
  }

  override async runInlinedModule(context: ModuleRunnerContext, code: string, module?: Readonly<EvaluatedModuleNode>): Promise<unknown> {
    try {
      return await super.runInlinedModule(context, code);
    } catch (error) {
      this.blame(error, module?.file ?? context.__vite_ssr_import_meta__.url);
      throw error;
    }
  }

  override async runExternalModule(url: string): Promise<unknown> {
    const file = url.startsWith('file:') ? fileURLToPath(url) : url;
    try {
      return this.commonJs.has(file) ? this.graph.evaluate(file) : await super.runExternalModule(url);
    } catch (error) {
      this.blame(error, file);
      throw error;
    }
  }
}

/** Where the app's plugins of each `enforce` go among those Vite adds. */
const slot = (enforce: Plugin['enforce']): Plugin => ({ name: `weasel-prefs-css-app-${enforce ?? 'normal'}`, enforce });

/**
 * An environment resolving and loading exactly as the app's client does, through the app's plugins, `own` of `config`'s.
 * Vite's `runnerImport` always adds the `node` condition, so a package listing it before `browser` would give its server
 * file. Every package is inlined, since Node would resolve the imports of one left to it under its own conditions.
 */
async function clientLikeEnvironment(config: ResolvedConfig, own: WeakSet<Plugin>, tracker: Plugin, capture: Plugin, evaluator: BlamingEvaluator): Promise<RunnableDevEnvironment> {
  const { preserveSymlinks, builtins: _, ...client } = config.environments.client!.resolve;
  const slots = [slot('pre'), slot(undefined), slot('post')];
  const resolved = await resolveConfig({
    configFile: false,
    envDir: false,
    cacheDir: process.cwd(),
    root: config.root,
    mode: config.mode,
    define: appDefines(config),
    logLevel: 'error',
    plugins: [tracker, ...slots, capture],
    resolve: { alias: config.resolve.alias, preserveSymlinks },
    environments: {
      client: {
        consumer: 'server',
        dev: { moduleRunnerTransform: true, preTransformRequests: false },
        optimizeDeps: { noDiscovery: true, include: [] },
        resolve: { ...client, external: [], noExternal: true },
      },
    },
  }, 'serve');
  // Put in once the config is resolved: passed to `resolveConfig`, each would be configured a second time.
  const app = await clientPlugins(config, own);
  const inline = resolved.environments.client as { plugins: readonly Plugin[] };
  inline.plugins = inline.plugins.flatMap((plugin) =>
    slots.includes(plugin) ? app.filter(({ enforce }) => enforce === plugin.enforce).map((each) => each.plugin) : [plugin]);
  return createRunnableDevEnvironment('client', resolved, { runnerOptions: { evaluator, hmr: { logger: false } }, hot: false });
}

/** The mark of an error Vite threw loading a module, kept by the copy of it the runner throws. */
const UNLOADABLE = 'weaselPrefsUnloadable';

/** What the module at `file` exports, loaded as `config`'s client loads it, through `own` of its plugins. Adds each file
 *  it reads to `read` as it goes. */
export async function importSchemaModule(config: ResolvedConfig, own: WeakSet<Plugin>, file: string, read: Set<string>): Promise<Record<string, unknown>> {
  const commonJs = new Map<string, string>();
  const graph = new CommonJsGraph(read);
  const evaluator = new BlamingEvaluator(commonJs, graph);
  const environment = await clientLikeEnvironment(config, own, trackFiles(read), captureCommonJs(commonJs), evaluator);
  const loadRequired = async (id: string): Promise<string | undefined> => {
    await environment.transformRequest(id);
    return commonJs.get(id);
  };
  const fetchModule = environment.fetchModule.bind(environment);
  environment.fetchModule = async (...args) => {
    try {
      const fetched = await fetchModule(...args);
      if (!('file' in fetched) || !fetched.file) return fetched;
      const code = commonJs.get(fetched.file);
      if (code === undefined) return fetched;
      await graph.prepare(fetched.file, code, loadRequired);
      return { externalize: pathToFileURL(fetched.file).href, type: 'commonjs' };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const issue = new Error(message);
      if (error instanceof Error) {
        issue.name = error.name;
        issue.stack = error.stack;
      }
      throw Object.assign(issue, error, { cause: error, [UNLOADABLE]: true });
    }
  };
  await environment.init();
  const watched = environment.pluginContainer.watchFiles;
  const add = watched.add.bind(watched);
  watched.add = (file) => {
    read.add(resolve(config.root, file));
    return add(file);
  };
  for (const file of watched) read.add(resolve(config.root, file));
  try {
    return await environment.runner.import(file);
  } catch (error) {
    const threw = evaluator.threw.get(error);
    // Vite's own error says where a module it could not load is at fault.
    if (threw === undefined || (error instanceof Error && Object.hasOwn(error, UNLOADABLE))) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`[weasel-prefs] ${file} could not be evaluated in Node to write its stylesheet: ${threw} threw "${reason}"`, { cause: error });
  } finally {
    await environment.close();
  }
}
