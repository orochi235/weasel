import { resolve } from 'node:path';
import { isWithin, posixResolve } from './posixPath.ts';
import type { EnvironmentModuleNode, Logger, Plugin, ViteDevServer } from 'vite';
import { getOwn } from './ownKeys.ts';
import type { IndexEntry } from '../story/types.ts';
import { hoistPages, writePages } from './build.ts';
import { clientResolver, type ComponentGraphBuilder, type ResolveImport } from './componentGraph.ts';
import { createDepsFeed } from './depsFeed.ts';
import { watchGitRefs } from './gitRefs.ts';
import { createOutsideWatch } from './outsideWatch.ts';
import { ownEntries } from './ownEntries.ts';
import { propControls, type TypedocOptions } from './propControls.ts';
import type { PropControlsOptions } from './propTypes.ts';
import type { CaptureEndpoint } from './capture/endpoint.ts';
import { serveIssues } from './issues/endpoint.ts';
import { servePages } from './servePages.ts';
import { readShellFields } from './shellTitle.ts';
import { createStoryIndex } from './storyIndex.ts';
import { globBases, unescapeGlobDirectory } from './storyGlob.ts';
import { storybookShims } from './storybookShims.ts';
import { invalidateVirtual, MODULES, PREFIX, virtualModules } from './virtualModules.ts';
import { titleStandIn } from './componentOf.ts';
import { WATCH_PROBE, warnWhenWatchIsSilent } from './watchProbe.ts';
import { createFallbackWatchRecovery } from './watchRecovery.ts';
import { settledWatch } from './watchSettle.ts';
import { messageOf } from '../messageOf.ts';

/** Options for the `forge` vite plugin. */
export interface ForgeOptions {
  /** Globs of story files, relative to the vite root. */
  stories: string[];
  /** Path to the frame config module, relative to the vite root. The workshop page and every frame document import it. Optional. */
  frameConfig?: string;
  /** Path to the shell config module, relative to the vite root. Only the workshop page imports it. Optional. */
  shellConfig?: string;
  /** Stylesheets for frame documents alone, relative to the vite root: a page background, a body font. The workshop page never loads them. */
  frameStyles?: string[];
  /** Alias Storybook's runtime modules to forge shims. Default true. */
  storybookShims?: boolean;
  /**
   * Give a CSF story a control for each prop of its meta's `component`, read from the component's TypeScript types;
   * the story's own `args` and `argTypes` refine them. Needs `typescript` installed. Default true; an object narrows
   * which props are read.
   */
  propControls?: boolean | PropControlsOptions;
  /**
   * Show each component's API on its index page: every prop, and what its `ref` exposes, read from the component's
   * TypeScript types. Needs `typescript` installed. Default true; `propControls`' `skip` narrows it the same way.
   */
  api?: boolean;
  /**
   * TypeDoc's JSON, read as the richer source for each component's API where it documents the component: comments
   * with `{@link}` and `@see` resolved, where a prop or member is inherited from, a method's overloads, and a link to
   * the component's page. A component whose files changed after the JSON was written is read from its types alone,
   * as is every component while there is no JSON. Default `{ json: 'dist/typedoc.json' }`; false reads none.
   */
  typedoc?: TypedocOptions | false;
}

const SCRIPT = /\.[cm]?[jt]sx?$/;
/** The virtual modules written from the index, which wait for its first pass over every file's imports. */
const READS_INDEX: ReadonlySet<string> = new Set(['index.js', 'importers.js', 'deps.js']);

interface SourceWatch {
  /** The story files and the glob directories outside the root. */
  paths: readonly string[];
  componentGraph: () => ComponentGraphBuilder;
  reindex: (server: ViteDevServer, file: string, event: 'add' | 'change' | 'unlink') => Promise<boolean>;
  redeps: (server: ViteDevServer) => void;
  logError: (err: unknown) => void;
  /** Aborts when the server closes. */
  closed: AbortSignal;
}

/** The story globs' directories outside `root`: vite watches only its root, and a story added under one must still be reported. */
const globDirsOutside = (root: string, stories: readonly string[]): string[] =>
  stories.flatMap((pattern) => globBases(pattern).map((dir) => posixResolve(root, unescapeGlobDirectory(dir)))).filter((dir) => !isWithin(root, dir));

/** Watches the story files and everything they import, reindexing a changed story and pushing new deps. */
function watchSources(server: ViteDevServer, { paths, componentGraph, reindex, redeps, logError, closed }: SourceWatch): void {
  server.watcher.add(paths);
  if (!server.config.plugins.some((p) => p.name === WATCH_PROBE)) void warnWhenWatchIsSilent(server, closed);
  for (const event of ['add', 'change', 'unlink'] as const) {
    server.watcher.on(event, (path) => {
      const file = posixResolve(path);
      // A file added or deleted can change what an import resolves to, from anywhere.
      const moved = event !== 'change' && SCRIPT.test(file) && !file.split('/').includes('node_modules');
      const read = (event !== 'add' && componentGraph().invalidate(file)) || moved;
      if (moved) componentGraph().reset();
      reindex(server, file, event).then((indexed) => {
        if (indexed || read) redeps(server);
      }, logError);
    });
  }
}

/** The plugins forge serves beside its own, as its options ask. */
function companions(options: ForgeOptions, files: () => Map<string, IndexEntry[]>): Plugin[] {
  const { storybookShims: shims, propControls: controls, api, typedoc } = options;
  const storyFiles = () => [...files().keys()];
  const fallbackOf = (file: string) => {
    const title = files().get(file)?.[0]?.title;
    return title === undefined ? undefined : titleStandIn(title);
  };
  const readings = { controls: controls !== false, api: api !== false };
  const narrowed = typeof controls === 'object' ? controls : undefined;
  return [
    createFallbackWatchRecovery(),
    ...(shims === false ? [] : [storybookShims()]),
    ...(readings.controls || readings.api ? [propControls(storyFiles, fallbackOf, readings, narrowed, typedoc)] : []),
  ];
}

/** The story files an edit to `changed` reaches, climbing the way vite's own update does: through every importer. */
function storiesReaching(changed: readonly EnvironmentModuleNode[], current: ReadonlyMap<string, unknown>): string[] {
  const seen = new Set<EnvironmentModuleNode>();
  const reached = new Set<string>();
  const climb = (mod: EnvironmentModuleNode): void => {
    if (seen.has(mod)) return;
    seen.add(mod);
    if (mod.file && current.has(mod.file)) reached.add(mod.file);
    // A stylesheet takes its own update, so the edit stops there.
    if (mod.isSelfAccepting && !(mod.file && SCRIPT.test(mod.file))) return;
    for (const importer of mod.importers) climb(importer);
  };
  for (const mod of changed) climb(mod);
  return [...reached];
}

/**
 * The vite plugin that serves the workshop: it indexes the story files, serves the workshop at `/` and the frame
 * document at `/frame.html`, pushes a new index to the open page as story files change, and builds both pages.
 */
export function forge(options: ForgeOptions): Plugin[] {
  let root = process.cwd();
  let base = '/';
  let serving = false;
  let logger: Logger | undefined;
  const logError = (err: unknown) => logger?.error(`[forge] ${messageOf(err)}`);
  const outsideWatch = createOutsideWatch(() => root);
  const onRead = outsideWatch.read;
  const stories = createStoryIndex({ stories: options.stories, root: () => root, logger: () => logger, logError, onRead });
  const { files, index } = stories;
  const deps = createDepsFeed({ root: () => root, index, logError, onRead });

  /** What the shell config's source names under `at`: its title, undefined and so the default when unread. */
  const shellUnder = (at: string) => readShellFields(options.shellConfig ? resolve(at, options.shellConfig) : undefined, logger);

  const modules = virtualModules(options, { index, files, root: () => root, base: () => base, serving: () => serving });
  /** Each open server's capture endpoint, oldest first: a restart opens the new server's before closing the old. */
  const captures: CaptureEndpoint[] = [];
  /** Each open server's watch outside the root, oldest first. */
  const outsideWatches: (() => void)[] = [];
  /** Each open server's watch on git's refs, which the component history reads, oldest first. */
  const refWatches: (() => void)[] = [];
  /** What tells each open server's watch probe that it closed, oldest first. */
  const closings: AbortController[] = [];

  /** Re-reads a story file after `event` and pushes the index or the importers when either changed; true when one did. */
  async function reindex(server: ViteDevServer, file: string, event: 'add' | 'change' | 'unlink'): Promise<boolean> {
    const update = await stories.update(file, event, clientResolver(server));
    if (!update) return false;
    invalidateVirtual(server, ['index.js', 'importers.js']);
    if (update.indexChanged) server.ws.send({ type: 'custom', event: 'forge:index', data: update.index });
    // Nothing imports a file that was just added, so vite has no update of its own to hand the open page the importer.
    const importers = server.environments.client.moduleGraph.getModuleById(`\0${PREFIX}importers.js`);
    // Logged here, so a failed reload still lets the caller push the deps the new index needs.
    if (importers && update.importablesChanged) await server.environments.client.reloadModule(importers).catch(logError);
    return true;
  }

  return [
    ...companions(options, files),
    {
      name: 'weaselforge',
      config(config, { command }) {
        const at = resolve(config.root ?? process.cwd());
        // The pages are virtual, so vite's scan finds no entry of its own to crawl for dependencies.
        const entries = [
          ...options.stories,
          ...[options.frameConfig, options.shellConfig].flatMap((path) => (path ? [posixResolve(at, path)] : [])),
          ...ownEntries(['shell', 'frame']),
        ];
        const optimizeDeps = { entries };
        if (command !== 'build') return { optimizeDeps, server: { watch: settledWatch(config.server?.watch) } };
        return { optimizeDeps, build: { rolldownOptions: { input: writePages(at, shellUnder(at).title) } } };
      },
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          hoistPages(bundle, (file) => this.emitFile(file));
        },
      },
      configResolved(config) {
        root = config.root;
        base = config.base;
        serving = config.command === 'serve';
        logger = config.logger;
        stories.reset();
        deps.reset();
        outsideWatch.reset();
      },
      resolveId(id) {
        return id.startsWith(PREFIX) && MODULES.has(id.slice(PREFIX.length)) ? `\0${id}` : undefined;
      },
      async load(id) {
        if (!id.startsWith(`\0${PREFIX}`)) return undefined;
        const name = id.slice(PREFIX.length + 1);
        const resolveImport: ResolveImport = async (spec, importer) => (await this.resolve(spec, importer))?.id ?? null;
        if (READS_INDEX.has(name)) await stories.settleAll(resolveImport);
        if (name !== 'deps.js') return getOwn(modules, name)?.();
        return deps.module(resolveImport);
      },
      hotUpdate({ modules, server, timestamp }) {
        if (this.environment.name !== 'client') return;
        for (const capture of captures) capture.revise();
        // The update vite sends for this edit carries the same timestamp.
        for (const file of storiesReaching(modules, files())) {
          server.ws.send({ type: 'custom', event: 'forge:story', data: { file, revision: timestamp } });
        }
      },
      configureServer(server) {
        const dirs = globDirsOutside(root, options.stories);
        // `watch: null` asks for no watching at all.
        outsideWatches.push(server.config.server.watch === null ? () => {} : outsideWatch.follow(server.watcher, dirs));
        const closing = new AbortController();
        closings.push(closing);
        const { componentGraph, redeps } = deps;
        watchSources(server, { paths: [...files().keys(), ...dirs], componentGraph, reindex, redeps, logError, closed: closing.signal });
        captures.push(servePages(server, base, () => shellUnder(root)));
        serveIssues(server, base, () => root);
        refWatches.push(watchGitRefs(root, () => deps.redeps(server), logError));
      },
      closeServer: () => {
        outsideWatches.shift()?.();
        closings.shift()?.abort();
        refWatches.shift()?.();
        return captures.shift()?.close();
      },
    },
  ];
}
