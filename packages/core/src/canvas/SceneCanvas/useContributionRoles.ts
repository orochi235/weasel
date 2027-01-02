/**
 * `useContributionRoles` — installs the roles of every entry in the tools
 * registry that a surface owns rather than the dispatcher: its actions into the
 * `<ActionsProvider>`, its deps and `watch` into the dep registry, its menus into
 * the menu host, its `layers`, `attach`, and frame hooks against the mounted
 * canvas. Views are a role too, but `<SceneCanvas>` renders those itself,
 * because a view is a component.
 *
 * Tool hooks run wherever the consumer calls them, which may be outside any
 * registry. Declaring roles on the entry and installing them from in here keeps
 * the tool hook callable from anywhere.
 */
import { useEffect, useRef } from 'react';
import { useActionsRegistry, useMenuHost, useOffhandAction, useOptionalDepRegistry } from '@weasel-js/routing/react';
import type { DepRegistry } from '@weasel-js/routing/react';
import type { DepName } from 'interactions/actions/depTypes/depSchema';
import { useToolOptionTunings } from '@weasel-js/routing/react';
import type { ToolsApi } from '../../tools/overlayBinding';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { SurfaceContribution } from '../extension/surfaceContribution';
import { checkRequirements, type RequirementMismatch } from '../extension/kitRequirements';
import { useContributionFrameHooks } from './contributionFrameHooks';
import { isDev, useStableByContent } from '@weasel-js/react';
import { getOwn, sameList } from '@weasel-js/registry';
import type { RenderLayer } from '../../core/layers/render';

/** How a surface treats an entry whose `requires` the running kit does not
 *  meet: warn in development (the default), throw, or not check. */
export type VersionCheck = 'warn' | 'strict' | 'off';

const NO_DEPS = { get: () => undefined };
const warnedRequirements = new WeakSet<object>();
// By message too, so a `requires` written inline, a new object each render, is still warned about once.
const warnedMessages = new Set<string>();

function describeMismatch(m: RequirementMismatch): string {
  switch (m.reason) {
    case 'unsatisfied': return `${m.package} ${m.range} (running ${m.running})`;
    case 'invalid-version': return `${m.package} ${m.range} (unreadable running version "${m.running}")`;
    case 'invalid-range': return `${m.package} "${m.range}", which is not a range this check reads`;
    case 'unknown-package': return `${m.package} ${m.range}, but ${m.package} reports no version`;
  }
}

function checkEntryRequirements(entries: readonly SurfaceContribution[], mode: VersionCheck): void {
  if (mode === 'off') return;
  for (const entry of entries) {
    const requires = entry.requires;
    if (!requires) continue;
    if (mode === 'warn' && warnedRequirements.has(requires)) continue;
    const mismatches = checkRequirements(requires);
    if (mismatches.length === 0) continue;
    const message = `[weasel] contribution "${entry.id}" requires ${mismatches.map(describeMismatch).join('; ')}.`;
    if (mode === 'strict') throw new Error(message);
    warnedRequirements.add(requires);
    if (warnedMessages.has(message)) continue;
    warnedMessages.add(message);
    console.warn(message);
  }
}

/** Every entry the registry holds, registry and ambient alike. */
export function contributionEntries(tools: Pick<ToolsApi, 'registry' | 'ambient'>): SurfaceContribution[] {
  return [...Object.values(tools.registry), ...tools.ambient] as SurfaceContribution[];
}

/** One role's installation: the hosts it binds to, and how to install it. */
interface KeyedInstall {
  readonly callback: object;
  readonly targets: readonly unknown[];
  readonly install: () => () => void;
}

/**
 * Keep one installation per key alive: install keys that appeared, tear down
 * keys that went, and reinstall a key whose targets changed. The entry id, role, and callback
 * identify an installation even when the host re-wraps the entry.
 */
function useKeyedInstall(items: ReadonlyMap<string, KeyedInstall>): void {
  const live = useRef(new Map<string, Omit<KeyedInstall, 'install'> & { teardown: () => void }>());
  useEffect(() => {
    for (const [key, installed] of live.current) {
      const next = items.get(key);
      if (next && next.callback === installed.callback && sameList(next.targets, installed.targets)) continue;
      installed.teardown();
      live.current.delete(key);
    }
    for (const [key, { callback, targets, install }] of items) {
      if (live.current.has(key)) continue;
      live.current.set(key, { callback, targets, teardown: install() });
    }
  });
  useEffect(() => () => {
    for (const installed of live.current.values()) installed.teardown();
    live.current.clear();
  }, []);
}

const NO_SURFACE: readonly SurfaceContribution[] = [];

/**
 * `surface` is the canvas's own entries installed beside a takeover, which the
 * takeover's `ToolsApi` does not hold: their deps, `watch`, `attach`, menus and
 * frame hooks install here. Their actions are the canvas's standard actions, so
 * they are not registered again, and their overlays draw through the canvas's
 * mode-gated overlay read (`useCanvasTools`).
 */
export function useContributionRoles(
  tools: ToolsApi,
  api: CanvasExtensionApi | null,
  versionCheck: VersionCheck = 'warn',
  surface: readonly SurfaceContribution[] = NO_SURFACE,
): void {
  const registry = useActionsRegistry();
  const depRegistry = useOptionalDepRegistry();
  const { registry: toolRegistry, ambient } = tools;

  useEffect(() => {
    if (!registry) return;
    const unregisters: Array<() => void> = [];
    // Ambient entries included: an always-on entry owns actions its own
    // bindings reference exactly as a registry tool does, and leaving them out
    // gives the same silent failure this hook exists to prevent — a binding
    // pointing at an id nothing registered.
    for (const entry of contributionEntries({ registry: toolRegistry, ambient })) {
      for (const action of entry.actions ?? []) {
        unregisters.push(registry.register(action));
      }
    }
    return () => { for (const u of unregisters) u(); };
  }, [registry, toolRegistry, ambient]);
  useToolOptionTunings(registry, toolRegistry, tools.routedNow);

  const menuHost = useMenuHost();
  useEffect(() => {
    if (!menuHost) return;
    const releases: Array<() => void> = [];
    for (const [id, entry] of Object.entries(toolRegistry)) {
      for (const def of (entry as SurfaceContribution).menus ?? []) releases.push(menuHost.define(def, id));
    }
    for (const entry of [...ambient, ...surface]) {
      for (const def of (entry as SurfaceContribution).menus ?? []) releases.push(menuHost.define(def, null));
    }
    return () => { for (const r of releases) r(); };
  }, [menuHost, toolRegistry, ambient, surface]);

  const entries = [...contributionEntries(tools), ...surface];
  // Development only for a warning; a strict surface asked to be stopped, so
  // it throws in every build.
  if (versionCheck === 'strict' || (versionCheck === 'warn' && isDev())) {
    checkEntryRequirements(entries, versionCheck);
  }

  const reader = depRegistry ?? NO_DEPS;
  const installs = new Map<string, KeyedInstall>();
  for (const entry of entries) {
    const watch = entry.watch;
    if (watch && depRegistry) {
      installs.set(`watch:${entry.id}`, { callback: watch, targets: [depRegistry], install: () => watch(() => depRegistry.changed?.()) });
    }
    const attach = entry.attach;
    if (attach && api) installs.set(`attach:${entry.id}`, { callback: attach, targets: [api, depRegistry], install: () => attach(api, reader) });
  }
  useOrderedDeps(entries, depRegistry);
  useKeyedInstall(installs);
  useOrderedLayers(entries, api);
  useContributionFrameHooks(entries, api, reader);

  // Tool assembly runs above the provider too, so its own registration of
  // held-key engagement finds no registry unless the consumer mounted one.
  useOffhandAction(contributionEntries(tools));
}

/** Registers every entry's `layers` in entry order, and all of them again
 *  whenever the list changes, so a rebuilt entry keeps its place in hit order. */
function useOrderedLayers(entries: readonly SurfaceContribution[], api: CanvasExtensionApi | null): void {
  const current = useStableByContent<readonly RenderLayer<unknown>[]>(
    entries.flatMap((entry) => entry.layers ?? []), sameList,
  );
  useEffect(() => {
    if (!api || current.length === 0) return;
    const disposers = current.map((layer) => api.registerLayer(layer));
    return () => { for (const dispose of disposers) dispose(); };
  }, [api, current]);
}

type EntryDeps = NonNullable<SurfaceContribution['deps']>;

function useOrderedDeps(entries: readonly SurfaceContribution[], registry: DepRegistry | null | undefined): void {
  const ordered = entries.flatMap(({ deps }) => deps ? [deps] : []);
  const live = useRef<{ deps: EntryDeps; release: () => void }[]>([]);

  useEffect(() => () => {
    for (const { release } of live.current.splice(0).reverse()) release();
  }, [registry]);

  useEffect(() => {
    if (registry) reconcileDeps(registry, live.current, ordered);
  });
}

function reconcileDeps(
  registry: DepRegistry,
  held: { deps: EntryDeps; release: () => void }[],
  ordered: readonly EntryDeps[],
): void {
  let prefix = 0;
  while (prefix < ordered.length && held[prefix]?.deps === ordered[prefix]) prefix++;
  for (const { release } of held.splice(prefix).reverse()) release();
  for (const deps of ordered.slice(prefix)) held.push({ deps, release: registerDeps(registry, deps) });
}

function registerDeps(
  depRegistry: DepRegistry,
  deps: NonNullable<SurfaceContribution['deps']>,
): () => void {
  const unregisters = (Object.keys(deps) as DepName[]).flatMap((name) => {
    const source = getOwn(deps, name);
    return source === undefined ? [] : [depRegistry.register(name, source as never)];
  });
  return () => { for (const u of unregisters) u(); };
}
