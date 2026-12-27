// src/contributions/useContributions.ts
import { useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { activeModeOf, type ReadonlyModeRegistry } from '@weasel-js/modes';
import { ActiveToolNodeContext, useActiveToolContext, type ActiveToolContextValue } from '../interactions/actions/activeToolContext';
import { useActionsRegistry } from '../interactions/actions/ActionsProvider';
import { conflictInputsOf, reportRouteConflicts } from '../tools/routing/reflection/conflicts';
import { NO_OVERRIDES } from '../interactions/actions/bindingOverrides';
import { assembleEntries } from './assemble';
import { withCheckedTags } from './checkTags';
import { conflictSigOf } from './conflictSig';
import { liveScope, type EligibilityState } from './eligibility';
import { useOffhandAction } from './useOffhandAction';
import { useInnermostKeymap } from '../keymaps/useInnermostKeymap';
import type { Contribution, OverlayPosition } from './types';
import { sameList, useLatest, useStableByContent } from '@weasel-js/react';
import type { KernelOverlay } from '../index';
import { isDev } from '@weasel-js/registry';

const NO_SUBSCRIBE = (): (() => void) => () => {};

/** What a caller's first render saw, for the effect that seeds the active-tool slot once after it mounts. */
interface FirstMount {
  sync: boolean;
  focused: string | null;
  slot: () => ActiveToolContextValue;
}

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
  modes?: ReadonlyModeRegistry;
  /** Whether the dispatcher these entries route through has a rule context (`getRuleCtx`), which the dev-time
   *  route-conflict check reads as `ToolScopes.ruleContext`. Default: true. */
  ruleContext?: boolean;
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
  /** {@link routed} as it is at the call, for a handler running after the slot or the mode moved and before React
   *  has rendered it. */
  routedNow: () => string | null;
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
  const firstMountRef = useRef<FirstMount | null>(null);
  const isFirstRender = firstMountRef.current == null;
  if (firstMountRef.current == null) {
    firstMountRef.current = {
      sync: ctx.active === null && opts.focused !== null,
      focused: opts.focused,
      // Another caller mounting in this commit may have seeded it since this one rendered: read the slot as it is then.
      slot: () => toolNode?.snapshot() ?? ctx,
    };
  }
  useEffect(() => {
    const first = firstMountRef.current;
    if (!first?.sync) return;
    first.sync = false;
    const now = first.slot();
    if (now.active === null) now.setActive(first.focused);
  }, []);

  const focused = isFirstRender && ctx.active === null && opts.focused !== null
    ? opts.focused
    : ctx.active;

  // Consumers commonly rebuild the entry list every render; identity follows
  // its contents, so everything keyed on it below changes only when they do.
  const listed = useStableByContent(opts.entries, sameList);
  const entries = useMemo(() => withCheckedTags(listed), [listed]);
  const engaged = ctx.hotkeyStack;

  const setFocused = useCallback((id: string | null) => { ctx.setActive(id); }, [ctx]);

  // The active mode's capability set gates overlays as it gates bindings. Read
  // as state so `overlays` changes identity when the mode does.
  const modes = opts.modes;
  const readModeVersion = () => modes?.getVersion() ?? 0;
  const modeVersion = useSyncExternalStore(modes ? modes.subscribe : NO_SUBSCRIBE, readModeVersion, readModeVersion);
  const openKeymap = useInnermostKeymap()?.id ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `modeVersion` is what changes, `modes` being one object for the registry's life; the callback reads the mode live.
  const snapshot = useCallback(
    () => assembledFor({ entries, modes, openKeymap }, { active: focused, hotkeyStack: engaged }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, focused, engaged, openKeymap, modes, modeVersion],
  );

  const overlays = useCallback((position: OverlayPosition = 'top'): TOverlay[] => {
    const { ordered, state } = snapshot();
    const active: TOverlay[] = [];
    const hotkey: TOverlay[] = [];
    const ambient: TOverlay[] = [];
    for (const entry of ordered) {
      if (entry.overlay === undefined) continue;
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

  const latest = useLatest({ entries, modes, openKeymap, ctx });
  const routedNow = useCallback((): string | null => {
    const slot = toolNode?.snapshot() ?? latest.current.ctx;
    return routedTool(assembledFor(latest.current, slot), slot.active);
  }, [toolNode, latest]);

  useOffhandAction(entries);

  useRouteConflictReport(entries, opts.modes, opts.ruleContext !== false);

  // Memoized so consumers using the result as an effect dep don't see identity
  // churn every render — which loops infinitely when the consumer setStates
  // from inside such an effect.
  return useMemo(
    () => ({ entries, focused, routed, routedNow, setFocused, overlays }),
    [entries, focused, routed, routedNow, setFocused, overlays],
  );
}

/** `entries` as routing walks them for the tool `slot`, under the mode `modes` is in now. */
function assembledFor<TOverlay>(
  { entries, modes, openKeymap }: { entries: readonly Contribution<TOverlay>[]; modes: ReadonlyModeRegistry | undefined; openKeymap: string | null },
  slot: Pick<ActiveToolContextValue, 'active' | 'hotkeyStack'>,
): { ordered: Contribution<TOverlay>[]; state: EligibilityState } {
  return assembleEntries(entries, {
    focusedId: slot.active,
    hotkeyStack: slot.hotkeyStack,
    openKeymap,
    ...(modes ? { allowedCapabilities: activeModeOf(modes.current()).allowedCapabilities } : {}),
  });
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

/**
 * Route-conflict check. Two entries declaring the same (phase, gesture, arg,
 * target, modifiers) tuple in one scope are resolved by declaration order and
 * almost certainly not as either author intended. This is where the entry set
 * is assembled, so this is where it looks.
 */
function useRouteConflictReport(
  entries: readonly Contribution<unknown>[], modesRegistry: ReadonlyModeRegistry | undefined, ruleContext: boolean,
): void {
  const actionsRegistry = useActionsRegistry();
  // Dev-only, and deduped on a signature of what it compares (each entry's
  // eligibility and bindings, what the check reads of each registered action, and
  // the overrides), since consumers usually rebuild the entry list each render and
  // the registry hands out new action objects on every change. Actions are read
  // inside the effect, after child effects' registrations have landed, and the
  // registry is watched so a later registration or override is checked too.
  const lastConflictSigRef = useRef<{ sig: string; modes: ReadonlyModeRegistry | undefined; ruleContext: boolean } | null>(null);
  useEffect(() => {
    if (!isDev()) return;
    const entrySig = conflictSigOf(entries.map((e) => [e.id, e.eligibility, e.bindings]));
    const check = (): void => {
      const overrides = actionsRegistry?.bindingOverrides() ?? NO_OVERRIDES;
      const actions = actionsRegistry?.list() ?? [];
      const sig = `${entrySig}|${conflictSigOf(actions.map(conflictInputsOf))}|${conflictSigOf([...overrides])}`;
      const last = lastConflictSigRef.current;
      if (last?.sig === sig && last.modes === modesRegistry && last.ruleContext === ruleContext) return;
      lastConflictSigRef.current = { sig, modes: modesRegistry, ruleContext };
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
        ruleContext,
        ...(modesRegistry ? { modes: modesRegistry.list().map(activeModeOf) } : {}),
      });
    };
    check();
    // A remount unregisters and registers its actions one at a time, each a change of its own, and the states between
    // are neither the old set nor the new: check once the burst is over, not at every step of it.
    let queued = false;
    let live = true;
    const unsubscribe = actionsRegistry?.subscribe(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (live) check();
      });
    });
    return () => {
      live = false;
      unsubscribe?.();
    };
  }, [entries, actionsRegistry, modesRegistry, ruleContext]);
}
