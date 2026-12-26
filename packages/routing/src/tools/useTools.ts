// src/tools/useTools.ts
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReadonlyModeRegistry } from '@weasel-js/modes';
import { getOwn, setOwn } from '@weasel-js/registry';
import { dlog } from '../dlog';
import type { AnyTool, Tool } from './types';
import type { HotkeyTrigger } from '../contributions/types';
import { ActiveToolNodeContext, useActiveToolContext, type ActiveToolContextValue } from '../interactions/actions/activeToolContext';
import { useContributions } from '../contributions/useContributions';
import type { Contribution, Eligibility, OverlayPosition } from '../contributions/types';
import type { KernelOverlay } from '../index';
import { sameList, useLatest, useStableByContent } from '@weasel-js/react';
import { modeReturnToolOf, useModeDefaultTool } from './useModeDefaultTool';
import { useActionsRegistry } from '../interactions/actions/ActionsProvider';
import type { ToolShortcuts } from './toolShortcuts';
import { useToolShortcuts } from './useToolShortcuts';
import { liveTool } from './toolOptions';

/** Options for `useTools`: which tools exist, which one starts active, and
 *  which run continuously regardless of the active one. */
export interface UseToolsOptions<TOverlay = KernelOverlay> {
  /** Initial active-slot tool id, which must exist in `registry`. Omit, or
   *  pass `null`, for no active tool: only hotkey and ambient bindings run. */
  active?: string | null;
  /** Tools eligible for the active slot or hotkey slot. The keys are the
   *  tool ids, and a key that differs from its tool's `id` throws; the values
   *  are the tool records. A tool with `hotkey` set
   *  is wired into the hotkey slot whenever the engagement state matches. */
  registry: Record<string, Tool<TOverlay>>;
  /** Always-on entries — tools or other contributions, live regardless of
   *  the active slot. A tool may appear here and in `registry` as the same
   *  object; two different objects with one id throw. */
  ambient?: readonly Contribution<TOverlay>[];
  /** The modes the canvas can be in. A mode's `defaultTool` becomes active
   *  as the mode is entered, and the tool it replaced comes back as the mode
   *  is left. The dev-time route-conflict check reads them too; without a
   *  registry it checks against the kit's `DEFAULT_MODES`. */
  modes?: ReadonlyModeRegistry;
  /** Whether the dispatcher these tools route through has a rule context (`getRuleCtx`); see
   *  `UseContributionsOptions.ruleContext`. Default: true. */
  ruleContext?: boolean;
}

/** The tool registry's runtime surface: which tool is active, which is
 *  temporarily held by a hotkey, and how to change either. */
export interface ToolsApi<TOverlay = KernelOverlay> {
  /** Current active-slot tool id, or `null` when no tool is active. */
  active: string | null;
  /** {@link active} as it is at the call: a `setActive` in the same event shows here before the render that moves
   *  `active`. The same function for the api's life, through active-tool and registry changes, so it can stand for
   *  the api where the api object, rebuilt on each change, cannot. */
  activeNow: () => string | null;
  /** Set the active-slot tool, or `null` to clear it. The gesture dispatcher
   *  watches the active tool and cancels any in-flight handle itself. */
  setActive: (id: string | null) => void;
  /** The tool input routes to now, and whose cursor shows: the newest held
   *  tool the active mode allows, else the active tool if the mode allows it,
   *  else `null`. */
  routed: string | null;
  /** {@link routed} as it is at the call: a `setActive` or a mode change in the same event shows here before the
   *  render that moves `routed`. */
  routedNow: () => string | null;
  /** The newest tool of this registry held on the hotkey stack, or `null`: a hold another canvas's tools make
   *  through a shared provider is not this one's. */
  hotkeyEngaged: string | null;
  /** Every held tool id, oldest first, as the dispatcher walks it: unlike {@link hotkeyEngaged}, not narrowed to this
   *  registry or to the newest hold, since ambient and preset entries can be held too and the dispatcher keeps every
   *  held entry in its hotkey tier. An id this canvas does not mount is one the dispatcher ignores. */
  hotkeyStack: readonly string[];
  /** Engage a hotkey-slot tool by id. */
  engageHotkey: (id: string) => void;
  /** Release the newest hold this api's `engageHotkey` made. With none it
   *  releases nothing, so a tool held on its key is left held. */
  disengageHotkey: () => void;
  /** All always-on entries, in registration order. */
  ambient: readonly Contribution<TOverlay>[];
  /** Full registry — for userland UI (palette buttons, etc.). */
  registry: Readonly<Record<string, Tool<TOverlay>>>;
  /** The keys that activate each tool now, as `tool.activate` binds them in the actions scope `useTools` runs
   *  in: a key rebound by `bindingOverrides` reads as rebound, and one unbound is gone. With no actions scope,
   *  the keys the tools declare. What a palette's chip and tooltip show. */
  shortcuts: ToolShortcuts;
  /** Returns true if a tool with the given id is in the registry or ambient list. */
  has(id: string): boolean;
  /** The tool leaving the open mode would make active again, the one active as it was entered unless that has gone:
   *  undefined when leaving it leaves the active tool as it is, in normal mode among others. A mode is entered
   *  remembering the tool active then, so making a tool active first sets what leaving returns to. */
  modeReturnTool(): string | null | undefined;
  /** Overlay layers from currently-engaged tools that declare `position`.
   *  Order: active, then hotkey (if engaged), then ambient (registration order). */
  getActiveOverlays(position?: OverlayPosition): TOverlay[];
}

/** The slot a caller passed a tool in, restated as declared eligibility.
 *  A tool that already declares what its slot implies is returned as-is:
 *  `ToolsApi.registry` hands back the objects the caller passed, and
 *  consumers compare identity. A `claimed` entry is already live under any
 *  tool, for its own affordances, so the `always` slot leaves it as declared. */
function declareSlot<T extends Contribution<unknown>>(tool: T, slot: 'focus' | 'always'): T {
  if (tool.eligibility?.keymap) return tool;
  const hotkey = (tool.def as { hotkey?: HotkeyTrigger } | undefined)?.hotkey;
  const keepsClaim = slot === 'always' && tool.eligibility?.claimed;
  const eligibility: Eligibility = {
    ...tool.eligibility,
    ...(keepsClaim ? {} : { [slot]: true }),
    ...(hotkey ? { offhand: hotkey } : {}),
  };
  return sameEligibility(tool.eligibility, eligibility) ? tool : { ...tool, eligibility };
}

/** `entry` declared live under any tool, as `useTools` declares each of its `ambient` entries: what a host
 *  routing an always-on entry outside `useTools` hands the dispatcher. A `claimed` entry stays as declared. */
export function alwaysOn<T extends Contribution<unknown>>(entry: T): T {
  return declareSlot(entry, 'always');
}

const NO_AMBIENT: readonly never[] = [];

/** `registry` and `ambient` as last passed, kept by identity for as long as
 *  every tool in them is the same object under the same id. */
function useStableSources<T extends AnyTool, A extends Contribution<unknown>>(
  registry: Record<string, T>,
  ambient: readonly A[] | undefined,
): { registry: Record<string, T>; ambient: readonly A[] } {
  return useStableByContent(
    { registry, ambient: ambient ?? NO_AMBIENT },
    (a, b) => sameRecord(a.registry, b.registry) && sameList(a.ambient, b.ambient),
  );
}

/** Whether `a` and `b` hold the same tools under the same keys in the same order, which sets registration priority. */
function sameRecord<T>(a: Record<string, T>, b: Record<string, T>): boolean {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  if (ak.length !== bk.length) return false;
  return ak.every((k, i) => bk[i] === k && getOwn(a, k) === getOwn(b, k));
}

function sameEligibility(a: Eligibility | undefined, b: Eligibility): boolean {
  if (!a) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Eligibility>;
  for (const key of keys) if (getOwn<unknown>(a, key) !== getOwn<unknown>(b, key)) return false;
  return true;
}

/** One tool's eligibility as both its registry and its ambient copy declare it: a slot either copy is live in
 *  stays live, so the ambient copy's own `focus: false` cannot undo the registry's. */
function mergedEligibility(a: Eligibility | undefined, b: Eligibility | undefined): Eligibility {
  if (b?.keymap) return { ...b, capabilities: b.capabilities ?? a?.capabilities };
  if (a?.keymap) return { ...a, capabilities: b?.capabilities ?? a.capabilities };
  return { ...a, ...b, ...(a?.focus || b?.focus ? { focus: true } : {}), ...(a?.always || b?.always ? { always: true } : {}) };
}

/** `sources` with each tool's slot declared, and the one contribution per id the registry routes by.
 *  Throws on a registry key that is not its tool's id, and on two different tools with one id. */
function slotSources<TOverlay>(sources: { registry: Record<string, Tool<TOverlay>>; ambient: readonly Contribution<TOverlay>[] }): {
  registry: Record<string, Tool<TOverlay>>;
  ambient: Contribution<TOverlay>[];
  entries: Contribution<TOverlay>[];
} {
  const declared = new Map<string, Contribution<TOverlay>>();
  const claim = (tool: Contribution<TOverlay>): void => {
    const other = declared.get(tool.id);
    if (other !== undefined && other !== tool) {
      throw new Error(
        `useTools: two different tools share the id "${tool.id}". `
        + `Give each tool its own id, or pass the same tool object in both registry and ambient.`,
      );
    }
    declared.set(tool.id, tool);
  };
  const registry: Record<string, Tool<TOverlay>> = {};
  for (const [id, tool] of Object.entries(sources.registry)) {
    if (id !== tool.id) {
      throw new Error(
        `useTools: registry key "${id}" holds the tool "${tool.id}". `
        + `Key each tool by its own id: { ${JSON.stringify(tool.id)}: tool }.`,
      );
    }
    claim(tool);
    setOwn(registry, id, declareSlot(tool, 'focus'));
  }
  for (const tool of sources.ambient) claim(tool);
  const ambient = sources.ambient.map(alwaysOn);
  const byId = new Map<string, Contribution<TOverlay>>();
  for (const tool of [...Object.values(registry), ...ambient]) {
    const prior = byId.get(tool.id);
    if (prior) byId.set(tool.id, { ...tool, eligibility: mergedEligibility(prior.eligibility, tool.eligibility) });
    else byId.set(tool.id, tool);
  }
  return { registry, ambient, entries: [...byId.values()] };
}

/** `ToolsApi.engageHotkey` and `disengageHotkey` over `ctx`'s stack, for the tools of `registry`. */
function useHotkeyHolds(
  registry: Readonly<Record<string, unknown>>, ctx: ActiveToolContextValue,
): { engageHotkey: (id: string) => void; disengageHotkey: () => void } {
  const registryRef = useLatest(registry);
  // The holds this api made, newest last. A held key (Space for the hand)
  // shares the stack, so releasing ours by its top would release that one.
  const holdsRef = useRef<{ id: string; release: () => void }[]>([]);
  const engageHotkey = useCallback(
    (id: string) => {
      if (!Object.hasOwn(registryRef.current, id)) {
        throw new Error(`engageHotkey: "${id}" not in registry`);
      }
      dlog('tools', 'hotkey engaged:', id);
      holdsRef.current.push({ id, release: ctx.pushHotkey(id) });
    },
    [ctx, registryRef],
  );

  // A hold outlives its tool's place in the registry no more than it does the canvas. It stays among the holds made,
  // releasing nothing, so the `disengageHotkey` answering it does not release an older one.
  useEffect(() => {
    holdsRef.current = holdsRef.current.map((hold) => {
      if (Object.hasOwn(registry, hold.id)) return hold;
      hold.release();
      return { id: hold.id, release: () => {} };
    });
  }, [registry]);

  // Holds outlive no canvas: the stack can sit in a provider above this one.
  useEffect(() => () => {
    const holds = holdsRef.current;
    holdsRef.current = [];
    for (let i = holds.length - 1; i >= 0; i--) holds[i]!.release();
  }, []);

  const disengageHotkey = useCallback(() => {
    const own = holdsRef.current.pop();
    if (own === undefined) return;
    dlog('tools', 'hotkey disengaged:', own.id);
    own.release();
  }, []);

  return { engageHotkey, disengageHotkey };
}

/**
 * Manages the active tool and hotkey slot; a thin shim over
 * {@link useContributions}.
 *
 * Requires `<ActiveToolContextProvider>` (or `<WeaselProvider>` /
 * `<SceneCanvas>`, which mount one internally) in scope: active/hotkey state
 * lives in the context.
 *
 * **First mount wins**: if the context's slot is unseeded on first mount,
 * `useTools` pushes `opts.active` to the context. Subsequent mounts respect
 * whatever the context currently holds.
 */
export function useTools<TOverlay = KernelOverlay>(
  opts: UseToolsOptions<TOverlay>,
): ToolsApi<TOverlay> {
  const initialActive = opts.active ?? null;
  // `active` seeds the slot on mount only, so a later registry need not hold it.
  useState(() => {
    if (initialActive !== null && !Object.hasOwn(opts.registry, initialActive)) {
      throw new Error(`useTools: active "${initialActive}" not in registry`);
    }
  });

  const ctx = useActiveToolContext();
  const toolNode = useContext(ActiveToolNodeContext);

  // Rebuilt when the tools themselves change, not the objects holding them:
  // callers commonly pass `opts.registry` / `opts.ambient` as literals made
  // every render, while a tool redefined under an existing id must replace it.
  const sources = useStableSources(opts.registry, opts.ambient);
  const slotted = useMemo(() => slotSources(sources), [sources]);

  const contributions = useContributions<TOverlay>({
    entries: slotted.entries,
    focused: initialActive,
    ...(opts.modes ? { modes: opts.modes } : {}),
    ...(opts.ruleContext !== undefined ? { ruleContext: opts.ruleContext } : {}),
  });

  // The stack can sit in a provider shared by several canvases, so only a hold on a tool of this registry counts.
  const hotkeyEngaged = useMemo(
    () => liveTool({ active: null, hotkeyStack: ctx.hotkeyStack }, new Set(Object.keys(slotted.registry))),
    [ctx.hotkeyStack, slotted],
  );

  // Refs so the memoized callbacks below see latest values without
  // re-creating themselves.
  const slottedRef = useLatest(slotted);
  const activeRef = useLatest(contributions.focused);

  const setFocused = contributions.setFocused;
  const setActive = useCallback(
    (id: string | null) => {
      if (id !== null && !Object.hasOwn(slottedRef.current.registry, id)) {
        throw new Error(`setActive: "${id}" not in registry`);
      }
      dlog('tools', 'active:', activeRef.current, '→', id);
      setFocused(id);
    },
    [setFocused, slottedRef, activeRef],
  );

  const { engageHotkey, disengageHotkey } = useHotkeyHolds(slotted.registry, ctx);

  // May be called while rendering, so it reads this render's tools, not a ref.
  const has = useCallback(
    (id: string): boolean =>
      Object.hasOwn(slotted.registry, id)
      || slotted.ambient.some((t) => t.id === id),
    [slotted],
  );

  // Only a registry tool can be made active; an ambient one is always on.
  const activatable = useCallback((id: string): boolean => Object.hasOwn(slotted.registry, id), [slotted]);
  const activeNow = useCallback(() => (toolNode ? toolNode.snapshot().active : activeRef.current), [toolNode, activeRef]);
  const slot = useCallback((): object => toolNode?.owner() ?? activeRef, [toolNode, activeRef]);
  useModeDefaultTool(opts.modes, { current: activeNow, slot, initial: initialActive, setActive, has: activatable });
  const { modes } = opts;
  const modeReturnTool = useCallback(() => (modes ? modeReturnToolOf(slot(), modes) : undefined), [modes, slot]);
  const shortcuts = useToolShortcuts(useActionsRegistry(), slotted.registry);

  // Memoized: a consumer using `tools` as an effect dep loops infinitely on
  // identity churn when it setStates from inside that effect.
  const active = contributions.focused;
  const { routed, routedNow } = contributions;
  const getActiveOverlays = contributions.overlays;
  return useMemo(
    () => ({
      active,
      activeNow,
      setActive,
      routed,
      routedNow,
      hotkeyEngaged,
      hotkeyStack: ctx.hotkeyStack,
      engageHotkey,
      disengageHotkey,
      ambient: slotted.ambient,
      registry: slotted.registry,
      shortcuts,
      has,
      modeReturnTool,
      getActiveOverlays,
    }),
    [active, activeNow, setActive, routed, routedNow, hotkeyEngaged, ctx.hotkeyStack, engageHotkey, disengageHotkey, has, modeReturnTool, getActiveOverlays, slotted, shortcuts],
  );
}
