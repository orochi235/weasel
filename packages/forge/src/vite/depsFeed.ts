import { readFileSync } from 'node:fs';
import type { ViteDevServer } from 'vite';
import type { ComponentGraph, IndexEntry } from '../story/types.ts';
import { clientResolver, createComponentGraph, type ComponentGraphBuilder, type ResolveImport } from './componentGraph.ts';
import { createHistoryReader, type HistoryReader } from './history.ts';
import { jsonModule } from './jsonModule.ts';
import { getOwn } from './ownKeys.ts';
import { invalidateVirtual } from './virtualModules.ts';

/** `run` for each call, one at a time: calls made while one runs share a single run after it. */
function coalesced<A>(run: (arg: A) => Promise<void>, onError: (err: unknown) => void): (arg: A) => void {
  let running = false;
  let next: { arg: A } | null = null;
  const start = (arg: A): void => {
    running = true;
    run(arg)
      .catch(onError)
      .finally(() => {
        running = false;
        const queued = next;
        next = null;
        if (queued) start(queued.arg);
      });
  };
  return (arg) => {
    if (running) next = { arg };
    else start(arg);
  };
}

/** What the component graph is built from, each read when it is built. */
export interface DepsFeedOptions {
  root(): string;
  index(): IndexEntry[];
  logError(err: unknown): void;
}

/** The component graph the workshop's `deps.js` serves, and the push that keeps an open page's copy current. */
export interface DepsFeed {
  /** The graph builder, made on first use. */
  componentGraph(): ComponentGraphBuilder;
  /** The `deps.js` module's source, remembered as what the page now holds; built again when `reset` lands mid-build. */
  module(resolveImport: ResolveImport): Promise<string>;
  /** After an edit, rebuilds the graph and pushes it when it changed, once a page has asked for it. */
  redeps(server: ViteDevServer): void;
  /** Forgets the graph, its history and what was sent, for a new root. */
  reset(): void;
}

/** Builds the component graph, each component with what git says of its source file, and pushes it as it changes. */
export function createDepsFeed({ root, index, logError }: DepsFeedOptions): DepsFeed {
  let deps: ComponentGraphBuilder | null = null;
  let history: HistoryReader | null = null;
  /** The graph last served or pushed; null until a page first asks for it, so no edit rebuilds it before then. */
  let depsSent: string | null = null;
  /** Bumped by `reset`, so a rebuild running or queued for the old root drops what it built. */
  let generation = 0;
  /** How many builds have started, and which of them `depsSent` came from: a build started earlier never replaces it. */
  let started = 0;
  let sentBuild = 0;
  /** How many `module` builds are running, and the server of an edit landing during one, rebuilt for once all are served. */
  let serving = 0;
  let editedWhileServing: ViteDevServer | null = null;

  const componentGraph = (): ComponentGraphBuilder => (deps ??= createComponentGraph({ root: root(), read: (file) => readFileSync(file, 'utf8') }));

  /** The component graph, each component with what git says of its source file. */
  async function graphOf(resolveImport: ResolveImport): Promise<ComponentGraph> {
    const graph = await componentGraph().build(index(), resolveImport);
    const sources = Object.values(graph).flatMap((entry) => (entry.source === null ? [] : [entry.source]));
    const histories = await (history ??= createHistoryReader(root())).read(sources);
    for (const entry of Object.values(graph)) {
      const found = entry.source === null ? undefined : getOwn(histories, entry.source);
      if (found) entry.history = found;
    }
    return graph;
  }

  /** Rebuilds the graph after an edit and pushes it when it changed. Edits landing while one runs share the next. */
  const rebuild = coalesced(async ({ server, at }: { server: ViteDevServer; at: number }) => {
    if (at !== generation) return;
    const build = ++started;
    const graph = await graphOf(clientResolver(server));
    const json = JSON.stringify(graph);
    if (at !== generation || build < sentBuild || json === depsSent) return;
    depsSent = json;
    sentBuild = build;
    invalidateVirtual(server, ['deps.js']);
    server.ws.send({ type: 'custom', event: 'forge:deps', data: graph });
  }, logError);

  return {
    componentGraph,
    async module(resolveImport) {
      serving++;
      try {
        for (;;) {
          const at = generation;
          const build = ++started;
          const graph = await graphOf(resolveImport);
          if (at !== generation) continue;
          // A build started since and already served or pushed holds the newer graph, which this page gets too.
          if (build > sentBuild || depsSent === null) {
            depsSent = JSON.stringify(graph);
            sentBuild = build;
          }
          return jsonModule(depsSent);
        }
      } finally {
        serving--;
        const edited = editedWhileServing;
        if (serving === 0 && edited) {
          editedWhileServing = null;
          if (depsSent !== null) rebuild({ server: edited, at: generation });
        }
      }
    },
    redeps(server) {
      // While deps.js is served, a rebuild finishing first would be overwritten by the older graph it serves.
      if (serving > 0) editedWhileServing = server;
      else if (depsSent !== null) rebuild({ server, at: generation });
    },
    reset() {
      generation++;
      editedWhileServing = null;
      deps = null;
      history = null;
      depsSent = null;
    },
  };
}
