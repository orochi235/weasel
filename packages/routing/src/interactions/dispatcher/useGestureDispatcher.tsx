/**
 * Mounts the gesture dispatcher: composes the input channels (keys, wheel,
 * WebKit gesture events, pointer events, and multi-touch synthesized from
 * them) and routes each event to the dispatcher for the view it landed in.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { isApplePlatform, type ClickMemory } from '@weasel-js/gestures';
import { createEmitter } from '@weasel-js/registry';
import { useElementTracking, useKitSettings, useLatest } from '@weasel-js/react';
import { type ActiveToolContextValue, useActiveToolContext } from '../actions/activeToolContext';
import { actionsNodeOf } from '../actions/ActionsProvider';
import type { ActionsRegistry } from '../actions/registry';
import type { ActionSource } from '../actions/action';
import { useDepRegistry, type DepRegistry } from '../actions/depRegistry';
import type { RuleCtx } from '../../eligibility';
import { withCheckedTags } from '../../contributions/checkTags';
import { useToolLifecycle } from '../../tools/useToolLifecycle';
import {
  createDispatcher, createDispatchTrace, type Dispatcher, type DispatcherContext, type DispatchTrace,
} from './dispatcher';
import { contextForView } from './surface/viewContext';
import { nativeDoubleClicks } from './channels/nativeDoubleClicks';
import { attachInput } from './attachInput';
import { pointerPresence, type PointerPresence } from './surface/pointerPresence';
import { useKeyLease } from './surface/useKeyLease';
import { createFollowingKeymapStack, type FollowingKeymapStack, type InstalledKeymaps } from '../../keymaps/keymapStack';
import type { DispatcherViewTarget, HeldPointerFeed, UseGestureDispatcherOptions } from './contract/gestureDispatcherOptions';

export type {
  DispatcherChannels, DispatcherViewTarget, HeldPointerFeed, UseGestureDispatcherOptions, ViewIdResolver,
} from './contract/gestureDispatcherOptions';

/** Publish `getRuleCtx` as the `ruleCtx` dep, for whatever asks an `eligible` rule outside dispatch. */
function usePublishRuleCtx(depRegistry: DepRegistry, getRuleCtx: (() => RuleCtx | undefined) | undefined): void {
  const getRuleCtxRef = useLatest(getRuleCtx);
  const wired = getRuleCtx !== undefined;
  useEffect(() => {
    if (!wired) return;
    const now = () => getRuleCtxRef.current?.();
    return depRegistry.register('ruleCtx', () => now);
  }, [depRegistry, wired, getRuleCtxRef]);
}

/**
 * Attach the input pipeline to a canvas: DOM pointer, wheel, keyboard, and
 * multitouch listeners in, normalized input events out, routed through the
 * dispatcher to whichever action a binding names.
 *
 * The active tool and the dep registry come from context, so it must be
 * mounted inside an `ActiveToolContextProvider` and a `DepRegistryProvider`
 * (`<SceneCanvas>` provides both; ui's `SegmentSweeper` mounts its own).
 * Returns a resolver for the root surface that lists candidates without invoking actions.
 */
export function useGestureDispatcher(opts: UseGestureDispatcherOptions): LiveBindingResolver {
  return useDispatcherIn(opts, useActiveToolContext(), useDepRegistry());
}

/** Resolve an input in the root surface's live dispatcher context. */
export type LiveBindingResolver = (
  event: Parameters<Dispatcher['resolveAll']>[0],
  options?: Parameters<Dispatcher['resolveAll']>[2],
) => ReturnType<Dispatcher['resolveAll']>;

/** The tool state a dispatcher reads. */
export type DispatcherTools = Pick<ActiveToolContextValue, 'active' | 'hotkeyStack' | 'hotkeyHolds'>;

/** {@link useGestureDispatcher} over the tools and deps given, rather than the providers in scope. */
export function useDispatcherIn(opts: UseGestureDispatcherOptions, activeTool: DispatcherTools, depRegistry: DepRegistry): LiveBindingResolver {
  const { canvasRef, keysOf, actions, enabled = true, keyboard = true, affordanceAt, classifyTarget, dispatcher: dispatcherOpt, trace: traceOpt, clientToWorld, clientToLocal, requestRedraw, paintedCursor, cursorSink, getRuleCtx, onClick, onDoubleClick, views, channels, longPress, claimKeys = false, hears = 'scope', yieldKeys = false, controls = 'leave', presses = 'all', wheelFirst } = opts;
  // Read out as booleans, not the object: the attach effect depends on
  // them, and an inline `channels={{...}}` would re-bind every listener on
  // every render.
  const pointerChannel = channels?.pointer !== false;
  const hoverChannel = channels?.hover ?? pointerChannel;
  const wheelChannel = channels?.wheel !== false;
  const pinchChannel = channels?.pinch !== false;
  const contextMenuChannel = channels?.contextMenu !== false;
  const ingestChannel = channels?.ingest !== false;
  const carryChannel = channels?.carry !== false;
  const onClickRef = useLatest(onClick);
  const heldPointer = useHeldPointerRelay(opts.heldPointer);
  const onDoubleClickRef = useLatest(onDoubleClick);
  const [apple] = useState(isApplePlatform);
  const entriesById = useMemo(() => withCheckedTags(opts.entriesById), [opts.entriesById]);

  const { keymaps, trace } = usePublishedDeps(depRegistry, traceOpt, getRuleCtx, entriesById);
  const kitSettings = useKitSettings();

  const dispatcher = useDispatcherOption(dispatcherOpt);

  // No `getRuleCtx` here: eligibility is a per-view answer, so it rides on the
  // dispatch record and the core installs the routed view's.
  const registryRef = useLatest(actions);
  const heard = useActionSource(actions, hears);
  const ctxRef = useLatest<DispatcherContext>({
    actions: heard,
    depRegistry,
    activeToolId: activeTool.active,
    hotkeyStack: activeTool.hotkeyStack,
    hotkeyHolds: activeTool.hotkeyHolds,
    entriesById,
    apple,
    trace,
    bindingOverrides: () => registryRef.current.bindingOverrides(),
    keymaps,
    // A getter, so a setting changed with no render of this host is read as the next input arrives.
    get leaderUnbound() { return kitSettings.get('gestures.keymapUnbound'); },
  });

  // The flat options are view zero.
  const rootTargetRef = useLatest<DispatcherViewTarget>({
    id: null, dispatcher, affordanceAt, classifyTarget, clientToWorld,
    getRuleCtx,
  });
  const viewsRef = useLatest(views);
  const clientToLocalRef = useLatest(clientToLocal);

  /** Every live dispatcher — what a cancel-everything has to reach. */
  const allDispatchers = useCallback((): Dispatcher[] => [
    rootTargetRef.current.dispatcher,
    ...(viewsRef.current?.targets() ?? []).map((t) => t.dispatcher),
  ], [rootTargetRef, viewsRef]);
  const dispatchersChanged = useDispatchersChanged(allDispatchers, views);
  const requestRedrawRef = useLatest(requestRedraw);
  const mountedRef = useMountedRef();
  const cursorRef = useLatest({ painted: paintedCursor, sink: cursorSink });
  const longPressRef = useLatest(longPress);
  const kitSettingsRef = useLatest(kitSettings);
  const controlsRef = useLatest(controls);
  const pressesRef = useLatest(presses);
  const wheelFirstRef = useLatest(wheelFirst);

  const takeClicks = useClickMemory();
  const listenerSetRef = useDispatcherToolSwitch(entriesById, activeTool, allDispatchers, registryRef);

  const [surfaceSwaps, takeSurface] = useElementSwaps(canvasRef, listenerSetRef);
  useKeyLease(actions, canvasRef, surfaceSwaps, { enabled, keyboard, claimKeys });

  const takePresence = usePointerPresence(takeSurface);
  const keysWindow = keysOf?.ownerDocument.defaultView;
  // biome-ignore lint/correctness/useExhaustiveDependencies: surfaceSwaps is the signal that the element moved; `takeSurface` reads it
  useEffect(() => {
    const surface = takeSurface();
    if (!enabled || !surface) takePresence(null);
    const attached = attachInput(surface, {
      root: () => rootTargetRef.current,
      views: () => viewsRef.current,
      clientToLocal: () => clientToLocalRef.current,
      context: () => ctxRef.current,
      actions: () => registryRef.current,
      dispatchers: allDispatchers,
      dispatchersChanged,
      heldPointer: () => heldPointer,
      requestRedraw: () => { if (mountedRef.current) requestRedrawRef.current?.(); },
      paintedCursor: () => cursorRef.current.painted?.(),
      cursorSink: () => cursorRef.current.sink?.(),
      longPress: () => longPressRef.current,
      kitSettings: () => kitSettingsRef.current,
      onClick: () => onClickRef.current,
      onDoubleClick: () => onDoubleClickRef.current,
      takeClicks,
      controls: () => controlsRef.current,
      presses: () => pressesRef.current,
      wheelFirst: () => wheelFirstRef.current?.() === true,
      yieldKeys,
    }, {
      keyboard,
      pointer: pointerChannel,
      hover: hoverChannel,
      wheel: wheelChannel,
      pinch: pinchChannel,
      contextMenu: contextMenuChannel,
      ingest: ingestChannel,
      carry: carryChannel,
    }, keysWindow, takePresence, enabled);
    listenerSetRef.current = attached;
    return () => {
      listenerSetRef.current = null;
      attached.detach();
    };
  }, [enabled, keyboard, keysWindow, yieldKeys, surfaceSwaps, takeSurface, takeClicks, takePresence, pointerChannel, hoverChannel, wheelChannel, pinchChannel, contextMenuChannel, ingestChannel, carryChannel,
    allDispatchers, dispatchersChanged, mountedRef, clientToLocalRef, controlsRef, pressesRef, ctxRef, heldPointer, kitSettingsRef, listenerSetRef, longPressRef, onClickRef, onDoubleClickRef, cursorRef, registryRef, requestRedrawRef, rootTargetRef, viewsRef, wheelFirstRef]);

  return useLiveBindingResolver(canvasRef, clientToLocalRef, ctxRef, rootTargetRef);
}

function usePointerPresence(
  takeSurface: (element: HTMLElement) => void,
): (element: HTMLElement | null) => PointerPresence | undefined {
  const presence = useRef<PointerPresence | undefined>(undefined);
  useEffect(() => () => { presence.current?.dispose(); presence.current = undefined; }, []);
  return useCallback((element) => {
    if (presence.current?.canvas !== element || presence.current?.document !== element?.ownerDocument) {
      presence.current?.dispose();
      presence.current = element === null ? undefined : pointerPresence(element);
      if (element !== null) takeSurface(element);
    }
    return presence.current;
  }, [takeSurface]);
}

function useActionSource(actions: ActionsRegistry, hears: UseGestureDispatcherOptions['hears']): ActionSource {
  return useMemo(() => {
    const node = hears === 'own' ? actionsNodeOf(actions) : null;
    return node ? { list: () => node.ownActions() } : actions;
  }, [actions, hears]);
}

function useLiveBindingResolver(
  canvasRef: RefObject<HTMLElement | null>,
  clientToLocalRef: RefObject<DispatcherContext['toLocal']>,
  ctxRef: RefObject<DispatcherContext>,
  rootTargetRef: RefObject<DispatcherViewTarget>,
): LiveBindingResolver {
  return useCallback<LiveBindingResolver>((event, options) => {
    const target = () => rootTargetRef.current;
    const context = contextForView(() => ctxRef.current, target, canvasRef.current, clientToLocalRef.current);
    return target().dispatcher.resolveAll(event, context, options);
  }, [canvasRef, clientToLocalRef, ctxRef, rootTargetRef]);
}

/** The keymap stack and dispatch trace this dispatcher keeps, each published as a dep beside the rule context; the
 *  stack follows the installed entries. */
function usePublishedDeps(
  depRegistry: DepRegistry,
  given: DispatchTrace | undefined,
  getRuleCtx: (() => RuleCtx | undefined) | undefined,
  entriesById: InstalledKeymaps,
): { keymaps: FollowingKeymapStack; trace: DispatchTrace } {
  const [keymaps] = useState(createFollowingKeymapStack);
  useEffect(() => depRegistry.register('keymaps', () => keymaps), [depRegistry, keymaps]);
  // An open keymap's hint lists what routing runs: its installed entry's bindings, redefined or not.
  useEffect(() => { keymaps.follow(entriesById); }, [keymaps, entriesById]);
  const [ownTrace] = useState(createDispatchTrace);
  const trace = given ?? ownTrace;
  useEffect(() => depRegistry.register('dispatchTrace', () => trace), [depRegistry, trace]);
  usePublishRuleCtx(depRegistry, getRuleCtx);
  return { keymaps, trace };
}

/** Rebind for element or document swaps on host or descendant commits without an extra render on mount. */
function useElementSwaps(
  ref: RefObject<HTMLElement | null>, attached: RefObject<ReturnType<typeof attachInput> | null>,
): readonly [number, (element?: HTMLElement) => HTMLElement | null] {
  const [swaps, setSwaps] = useState(0);
  const takenRef = useRef<{ element: HTMLElement | null; document: Document | undefined } | null>(null);
  const committingRef = useRef(false);
  const check = (): void => {
    const taken = takenRef.current;
    const element = ref.current;
    if (!taken || (element === taken.element && element?.ownerDocument === taken.document)) return;
    takenRef.current = { element, document: element?.ownerDocument };
    if (element === taken.element) attached.current?.rehome();
    else setSwaps((n) => n + 1);
  };
  // A host's callback ref is empty while the layout effects below it run, so its own commit is checked in the passive one.
  useLayoutEffect(() => { committingRef.current = true; });
  useElementTracking(ref, () => { if (!committingRef.current) check(); });
  useEffect(() => {
    committingRef.current = false;
    check();
  });
  const take = useCallback((attached?: HTMLElement) => {
    const element = attached ?? ref.current;
    takenRef.current = { element, document: element?.ownerDocument };
    return element;
  }, [ref]);
  return [swaps, take];
}

interface SurfaceClicks {
  clicks: ClickMemory<import('./dispatchCore').SavedRoute>;
  doubles: ReturnType<typeof nativeDoubleClicks>;
}

function useClickMemory(): (surface: HTMLElement | null) => SurfaceClicks {
  const heldRef = useRef<(SurfaceClicks & { surface: HTMLElement | null; document: Document | undefined }) | null>(null);
  return useCallback((surface) => {
    const document = surface?.ownerDocument;
    if (heldRef.current?.surface !== surface || heldRef.current?.document !== document) {
      heldRef.current = { surface, document, clicks: { last: null }, doubles: nativeDoubleClicks() };
    }
    return heldRef.current;
  }, []);
}

/** Whether the host is mounted, cleared in the layout phase ahead of the listeners' teardown, so the cancel unmounting makes asks no redraw. */
function useMountedRef(): { readonly current: boolean } {
  const mountedRef = useRef(false);
  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  return mountedRef;
}

/** The `dispatcher` option, else one of the hook's own; a gesture on one swapped out would never hear its release, so it is canceled. */
function useDispatcherOption(given: Dispatcher | undefined): Dispatcher {
  const ownRef = useRef<Dispatcher | null>(null);
  let dispatcher = given;
  if (dispatcher === undefined) {
    ownRef.current ??= createDispatcher();
    dispatcher = ownRef.current;
  }
  const pumpedRef = useRef(dispatcher);
  useEffect(() => {
    const was = pumpedRef.current;
    pumpedRef.current = dispatcher;
    if (was !== dispatcher) was.cancelAll('cancel');
  }, [dispatcher]);
  return dispatcher;
}

/** A subscription to changes in the hook's dispatchers: the `dispatcher` option swapped, or a view's added or gone. */
function useDispatchersChanged(
  dispatchers: () => Dispatcher[],
  views: UseGestureDispatcherOptions['views'],
): (listener: () => void) => () => void {
  const [changed] = useState(() => createEmitter());
  const announced = useRef<Dispatcher[]>([]);
  const reconcile = useCallback(() => {
    const next = dispatchers();
    const previous = announced.current;
    if (next.length === previous.length && next.every((dispatcher, i) => dispatcher === previous.at(i))) return;
    announced.current = next;
    changed.emit();
  }, [dispatchers, changed]);
  useEffect(reconcile);
  useEffect(() => views?.subscribe?.(reconcile), [views, reconcile]);
  return changed.subscribe;
}

function useDispatcherToolSwitch(
  entriesById: UseGestureDispatcherOptions['entriesById'],
  activeTool: DispatcherTools,
  dispatchers: () => Dispatcher[],
  actions: RefObject<ActionsRegistry>,
): RefObject<ReturnType<typeof attachInput> | null> {
  const listenerSetRef = useRef<ReturnType<typeof attachInput> | null>(null);
  useToolLifecycle({
    entriesById,
    active: activeTool.active,
    hotkeyStack: activeTool.hotkeyStack,
    onSwitch: (outgoing) => endOutgoingTool(listenerSetRef.current?.reach() ?? dispatchers(), actions.current, outgoing),
  });
  return listenerSetRef;
}

/** The incoming tool must not inherit a live gesture, nor the last-operation panel of one the outgoing tool finished. */
function endOutgoingTool(dispatchers: Iterable<Dispatcher>, actions: ActionsRegistry, outgoing: string): void {
  for (const d of dispatchers) d.cancelAll('cancel');
  actionsNodeOf(actions)?.lastOperation.toolLeft(outgoing, Array.from(dispatchers, (d) => d.inFlight()));
}

type HeldPointerSink = (feed: HeldPointerFeed | null) => void;

/** A stable sink for the listeners' held-pointer feed, which keeps the feed with whichever callback `heldPointer` is now. */
function useHeldPointerRelay(heldPointer: HeldPointerSink | undefined): HeldPointerSink {
  const [relay] = useState(() => {
    let feed: HeldPointerFeed | null = null;
    let to: HeldPointerSink | undefined;
    return {
      give: (next: HeldPointerFeed | null): void => { feed = next; to?.(next); },
      follow: (next: HeldPointerSink | undefined): void => {
        if (next === to) return;
        if (feed) { to?.(null); next?.(feed); }
        to = next;
      },
    };
  });
  // Before the listeners attach, so the first feed reaches the first callback.
  useEffect(() => { relay.follow(heldPointer); }, [relay, heldPointer]);
  return relay.give;
}
