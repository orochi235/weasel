// src/contributions/useContributions.ts
import { useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { activeModeOf, type ModeRegistry } from '@weasel-js/modes';
import { ActiveToolNodeContext, useActiveToolContext } from '../interactions/actions/activeToolContext';
import { useActionsRegistry } from '../interactions/actions/ActionsProvider';
import {
  buildToolOffhandBindings,
  createToolOffhandAction,
  offhandKeyFor,
  type ToolOffhandBindingSpec,
} from '../interactions/actions/toolOffhand';
import { reportRouteConflicts } from '../tools/routing/reflection/conflicts';
import { NO_OVERRIDES } from '../interactions/actions/bindingOverrides';
import type { HotkeyTrigger } from './types';
import { assembleEntries } from './assemble';
import { liveScope, type EligibilityState } from './eligibility';
import { useInnermostKeymap } from '../keymaps/useInnermostKeymap';
import type { Contribution, OverlayPosition } from './types';
import { sameList, useStableByContent } from '@weasel-js/react';
import type { KernelOverlay } from '../index';
import { compositeKey, identityKeyOf, isDev } from '@weasel-js/registry';

const NO_SUBSCRIBE = (): (() => void) => () => {};

/** Options for {@link useContributions}. */
export interface UseContributionsOptions<TOverlay = KernelOverlay> {
  /** Every registry entry, in declaration order. Order decides which of two
   *  same-specificity bindings in one scope tier wins. */
  entries: readonly Contribution<TOverlay>[];
  /** Desired focused entry id, or `null` for none. First-mount-wins against
   *  the shared `ActiveToolContext` — see `useTools` for the full semantics. */
  focused: string | null;
  /** The modes the canvas can be in. The active one decides which tagged
   *  entries draw their overlays, and the dev-time route-conflict check reads
   *  them all to decide whether two gated actions can ever compete; without a
   *  registry nothing is barred and the check uses the kit's `DEFAULT_MODES`. */
  modes?: ModeRegistry;
}

/** The assembled registry {@link useContributions} returns. */
export interface ContributionsApi<TOverlay = KernelOverlay> {
  /** Every entry, as passed in. */
  entries: readonly Contribution<TOverlay>[];
  /** Currently focused entry id, or `null` when nothing is focused. */
  focused: string | null;
  /** Focus an entry, or pass `null` to focus none. Writes through to the
   *  shared `ActiveToolContext`. */
  setFocused: (id: string | null) => void;
  /** The tool input routes to now: the newest hold the active mode allows,
   *  else the focused entry if the mode allows it, else `null`. */
  routed: string | null;
  /** Overlays of every live entry declaring `position`, ordered active, then
   *  hotkey, then ambient. Live is what the dispatcher routes to: an entry the
   *  active mode bars draws nothing. */
  overlays(position?: OverlayPosition): TOverlay[];
}

/**
 * Assembles one registry: every entry's bindings and overlays, each tiered by
 * what the entry declares about its own eligibility rather than by which
 * argument a consumer passed it in.
 *
 * Requires `<ActiveToolContextProvider>` (or `<WeaselProvider>` /
 * `<SceneCanvas>`, which mount one internally): focus and held-key state live
 * in the context so the gesture dispatcher and every sibling caller read the
 * same source of truth.
 */
export function useContributions<TOverlay = KernelOverlay>(
  opts: UseContributionsOptions<TOverlay>,
): ContributionsApi<TOverlay> {
  const ctx = useActiveToolContext();
  const toolNode = useContext(ActiveToolNodeContext);

  // First-mount sync: if the context's slot is still unseeded and the caller
  // wants a tool, push it. Captured at first render; the setState runs in a
  // post-commit effect so it never updates state during render.
  const firstMountRef = useRef<{ sync: boolean } | null>(null);
  const isFirstRender = firstMountRef.current == null;
  if (firstMountRef.current == null) firstMountRef.current = { sync: ctx.active === null && opts.focused !== null };
  useEffect(() => {
    const first = firstMountRef.current;
    if (!first?.sync) return;
    first.sync = false;
    // Another caller mounting in this commit may have seeded it since this one rendered: read the slot as it is now.
    const now = toolNode?.snapshot() ?? ctx;
    if (now.active === null) now.setActive(opts.focused);
    // First-mount sync only — deliberately runs once after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const focused = isFirstRender && ctx.active === null && opts.focused !== null
    ? opts.focused
    : ctx.active;

  // Consumers commonly rebuild the entry list every render; identity follows
  // its contents, so everything keyed on it below changes only when they do.
  const entries = useStableByContent(opts.entries, sameList);
  const engaged = ctx.hotkeyStack;

  const setFocused = useCallback((id: string | null) => { ctx.setActive(id); }, [ctx]);

  // The active mode's capability set gates overlays as it gates bindings. Read
  // as state so `overlays` changes identity when the mode does.
  const modes = opts.modes;
  const readModeVersion = () => modes?.getVersion() ?? 0;
  const modeVersion = useSyncExternalStore(modes ? modes.subscribe : NO_SUBSCRIBE, readModeVersion, readModeVersion);
  const openKeymap = useInnermostKeymap()?.id ?? null;
  const snapshot = useCallback(() => assembleEntries(entries, {
    focusedId: focused,
    hotkeyStack: engaged,
    openKeymap,
    ...(modes ? { allowedCapabilities: activeModeOf(modes.current()).allowedCapabilities } : {}),
    // The version is what changes; `modes` is one object for the registry's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [entries, focused, engaged, openKeymap, modes, modeVersion]);

  const overlays = useCallback((position: OverlayPosition = 'top'): TOverlay[] => {
    const { ordered, state } = snapshot();
    const active: TOverlay[] = [];
    const hotkey: TOverlay[] = [];
    const ambient: TOverlay[] = [];
    for (const entry of ordered) {
      if (!entry.overlay) continue;
      if ((entry.overlayPosition ?? 'top') !== position) continue;
      const layers = Array.isArray(entry.overlay) ? entry.overlay : [entry.overlay];
      const scope = liveScope(entry.id, entry.eligibility ?? {}, state);
      if (scope === 'active') active.push(...layers);
      else if (scope === 'hotkey') hotkey.push(...layers);
      else if (scope === 'ambient') ambient.push(...layers);
    }
    return [...active, ...hotkey, ...ambient];
  }, [snapshot]);

  const routed = useMemo(() => routedTool(snapshot(), focused), [snapshot, focused]);

  useOffhandAction(entries);

  useRouteConflictReport(entries, opts.modes);

  // Memoized so consumers using the result as an effect dep don't see identity
  // churn every render — which loops infinitely when the consumer setStates
  // from inside such an effect.
  return useMemo(
    () => ({ entries, focused, routed, setFocused, overlays }),
    [entries, focused, routed, setFocused, overlays],
  );
}

/** The first held entry the mode leaves live, newest first, else the focused one if live. */
function routedTool(
  { ordered, state }: { ordered: readonly Contribution<unknown>[]; state: EligibilityState },
  focused: string | null,
): string | null {
  for (const entry of ordered) {
    if (state.engagedIds?.has(entry.id) && liveScope(entry.id, entry.eligibility ?? {}, state) === 'hotkey') return entry.id;
  }
  const entry = focused === null ? undefined : ordered.find((e) => e.id === focused);
  return entry && liveScope(entry.id, entry.eligibility ?? {}, state) === 'active' ? entry.id : null;
}

const dropFunctions = (_key: string, v: unknown): unknown => (typeof v === 'function' ? 'ƒ' : v);

/**
 * Route-conflict check. Two entries declaring the same (phase, gesture, arg,
 * target, modifiers) tuple in one scope are resolved by declaration order and
 * almost certainly not as either author intended. This is where the entry set
 * is assembled, so this is where it looks.
 */
function useRouteConflictReport(entries: readonly Contribution<unknown>[], modesRegistry: ModeRegistry | undefined): void {
  const actionsRegistry = useActionsRegistry();
  // Dev-only, and deduped on a signature of what it compares (each entry's
  // eligibility and bindings, the registered actions, and the overrides), since
  // consumers usually rebuild the entry list each render. Actions are read
  // inside the effect, after child effects' registrations have landed, and the
  // registry is watched so a later registration or override is checked too.
  const lastConflictSigRef = useRef<{ sig: string; modes: ModeRegistry | undefined } | null>(null);
  useEffect(() => {
    if (!isDev()) return;
    const entrySig = JSON.stringify(entries.map((e) => [e.id, e.eligibility, e.bindings]), dropFunctions);
    const check = (): void => {
      const overrides = actionsRegistry?.bindingOverrides() ?? NO_OVERRIDES;
      const actions = actionsRegistry?.list() ?? [];
      const sig = `${entrySig}|${compositeKey(actions.map(identityKeyOf))}|${JSON.stringify([...overrides])}`;
      const last = lastConflictSigRef.current;
      if (last?.sig === sig && last.modes === modesRegistry) return;
      lastConflictSigRef.current = { sig, modes: modesRegistry };
      // An entry can be in both buckets and usually is: every tool `defineTool`
      // builds declares `focus: true`, and an ambient one carries `always: true`
      // on top of that. Sorting on "not focus-eligible" put ambient tools in the
      // registry bucket, which is never compared against itself — registry tools
      // take turns in the active slot — so ambient-vs-ambient went unreported.
      const registry: Contribution<unknown>[] = [];
      const ambient: Contribution<unknown>[] = [];
      // A keymap rides in `ambient`, where the check knows to compare it only with itself.
      for (const entry of entries) {
        const e = entry.eligibility;
        if (e?.focus || e?.offhand !== undefined) registry.push(entry);
        if (e?.always || e?.claimed || e?.keymap) ambient.push(entry);
      }
      reportRouteConflicts({
        registry,
        ambient,
        actions,
        overrides,
        ...(modesRegistry ? { modes: modesRegistry.list().map(activeModeOf) } : {}),
      });
    };
    check();
    return actionsRegistry?.subscribe(check);
  }, [entries, actionsRegistry, modesRegistry]);
}

/**
 * Registers the consolidated `tool.offhand` action for every entry declaring
 * an `offhand` trigger, into the nearest `<ActionsProvider>`; its invoker
 * reads `params.toolId` off the matched binding. `useContributions` calls it,
 * and so does any host that assembles its entries above its own provider —
 * `<SceneCanvas>` does — since a null registry here registers nothing.
 */
export function useOffhandAction(entries: readonly Contribution<unknown>[]): void {
  const actionsRegistry = useActionsRegistry();
  const offhandSig = JSON.stringify(entries
    .filter((e) => e.eligibility?.offhand)
    .map((e) => [e.id, e.eligibility.offhand]));
  useEffect(() => {
    const pairs = JSON.parse(offhandSig) as [string, HotkeyTrigger][];
    if (!actionsRegistry || pairs.length === 0) return;
    const specs: ToolOffhandBindingSpec[] = pairs.map(([toolId, trigger]) => (
      { toolId, key: offhandKeyFor(trigger) }
    ));
    return actionsRegistry.register(createToolOffhandAction(buildToolOffhandBindings(specs)));
  }, [actionsRegistry, offhandSig]);
}
