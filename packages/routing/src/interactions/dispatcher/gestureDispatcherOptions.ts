/**
 * What a host hands `useGestureDispatcher`: the canvas, its registries, the
 * hit-test thunks, and, for a surface with several views, how each is routed.
 */
import type { RefObject } from 'react';
import type { BodyClassification } from '@weasel-js/gestures';
import type { CursorSink, PaintedCursorState } from '@weasel-js/cursor';
import type { Contribution } from '../../contributions/types';
import type { DepSchema } from '../../index';
import type { AffordanceHit, WorldPoint } from '../actions/invoker';
import type { ActionsRegistry } from '../actions/registry';
import type { Dispatcher } from './dispatcherApi';
import type { DispatchTrace } from './dispatchTrace';
import type { LongPressOptions } from './longPressState';

/**
 * Everything about handling an input event that depends on *which view* it
 * landed in: the dispatcher that runs it, and the three lookups that resolve
 * a client point against that view's camera.
 *
 * @internal One per view. The hook builds the `id: null` one from its flat
 *   options; `views` supplies the rest, and the hook chooses between them per
 *   event, so that it — and its listener set — still mounts exactly once.
 */
export interface DispatcherViewTarget {
  /** `null` is the root view — the whole canvas. Matches `ViewTarget.id`. */
  id: string | null;
  dispatcher: Dispatcher;
  affordanceAt: UseGestureDispatcherOptions['affordanceAt'];
  classifyTarget: UseGestureDispatcherOptions['classifyTarget'];
  clientToWorld: UseGestureDispatcherOptions['clientToWorld'];
  /**
   * Client point to CSS pixels from this view's own top-left: the screen space
   * its camera (`view`) anchors in, and the one a multitouch centroid is
   * reported in. Absent: the surface's own canvas-local space.
   */
  clientToLocal?: (clientX: number, clientY: number) => { x: number; y: number } | null;
  /**
   * The deps this view answers for itself — its camera, its selection, and
   * whatever else is per-view rather than per-canvas. Read per event; every
   * name it does not carry still resolves through the canvas registry.
   * Without this a gesture inside a panel pans the whole canvas and selects
   * into the canvas's selection.
   *
   * A view gets no `DepRegistryProvider` of its own: a consumer overriding
   * `insert` would have to know how many views exist and override each.
   */
  deps?: () => Partial<DepSchema>;
  /**
   * This view's chrome-caps rule context, for the eligibility filter. The rule
   * table is the surface's, but a rule keyed on selection or the in-flight
   * action answers per view — so an action hidden in one panel must not
   * decline a gesture in another. `undefined` means "nothing gates here".
   */
  getRuleCtx?: () => import('../../eligibility').RuleCtx | undefined;
}


/**
 * The part of `domains/viewports`' `ViewResolver` the dispatcher needs: which
 * view a client point belongs to, pinned to the view a gesture began in.
 *
 * @internal Structural on purpose — a `ViewResolver` satisfies it, and the
 *   dispatcher stays free of the viewport module.
 */
export interface ViewIdResolver {
  begin(pointerId: number, clientX: number, clientY: number): { id: string | null };
  at(pointerId: number | null, clientX: number, clientY: number): { id: string | null };
  end(pointerId: number): void;
}

/** Per-channel switches for the listeners `useGestureDispatcher` attaches to
 *  the canvas element. Omitted or `true` attaches the channel. */
export interface DispatcherChannels {
  /** `pointerdown`, hover `pointermove`, `pointerleave` — press, drag, click,
   *  long-press, multi-touch and the hover-cursor pump. */
  pointer?: boolean;
  /** `hover` gestures and the hover-cursor pump without the rest of
   *  `pointer`: no press opens a gesture or captures the pointer, so the
   *  element's own clicks and drags are left alone. Omitted, it follows
   *  `pointer`, which carries hovers whenever it is on. `'through'`, with
   *  `pointer` off: also hears a hover over a dispatcher surface nested in
   *  this one, which otherwise counts as having left it — for a watcher
   *  that tracks the pointer over everything inside it. */
  hover?: boolean | 'through';
  /** `wheel`. */
  wheel?: boolean;
  /** WebKit's `gesturestart` / `gesturechange` / `gestureend` — Safari's
   *  trackpad pinch, dispatched as `pinch` events. */
  pinch?: boolean;
  /** `contextmenu`. Off leaves the browser's native menu in place. */
  contextMenu?: boolean;
  /** OS drop on the element plus `paste` on the window. Off leaves the
   *  element a non-drop-target and stops `weasel-dropover` being applied. */
  ingest?: boolean;
  /** A carry (`startCarry`) from elsewhere on the page, over the element. Off,
   *  the element is not a surface a carry can be released on. */
  carry?: boolean;
}

/** The pointers a dispatcher's listeners hold, for a host that scrolls the
 *  view under a drag. */
export interface HeldPointerFeed {
  /** Where the pointer held longest is, in client pixels; `null` with none held. */
  at(): { clientX: number; clientY: number } | null;
  /** Send each held pointer's last move again, so the drag under it sees the
   *  world point the view now puts there. */
  repeat(): void;
}

/** Options for `useGestureDispatcher`: the element to listen on, the actions
 *  and entries in play, and the hooks that turn raw DOM events into the world
 *  coordinates and hit targets bindings match against. */
export interface UseGestureDispatcherOptions {
  /**
   * Take the keyboard when a canvas first gets an element or gets one back,
   * as a press in the canvas would. A host without an element activates its
   * scope without taking the keyboard. Keys that
   * reach the page go to the canvas last pressed or scrolled in and to none
   * before that; an app whose canvas is the page sets this so its shortcuts
   * work before the first click, or after a selection made in the app's
   * own UI. The keys come back to it when a canvas pressed after it
   * unmounts. Default `false`.
   */
  claimKeys?: boolean;
  /** Ref to the canvas element. Pointer/wheel/multitouch listeners attach here. */
  canvasRef: RefObject<HTMLElement | null>;
  /** The element whose window receives keyboard input when there is no canvas. */
  keysOf?: Element | null;
  /** Action registry (ActionsRegistry from actions/registry.ts). */
  actions: ActionsRegistry;
  /**
   * Which actions this dispatcher matches. `'scope'` (default): every action a
   * read from `actions` reaches, down its active scope. `'own'`: only those
   * registered at `actions`' own node — for chrome on a root that canvases
   * nest under.
   */
  hears?: 'scope' | 'own';
  /**
   * With no canvas: hear no key while a canvas dispatching on `actions`
   * itself holds the keys. That canvas hears everything this one does, and
   * runs it with its own views and deps. For an app-wide dispatcher whose
   * canvases share its registry. Whichever canvas holds the keys, a key that
   * a keymap open on it keeps (would act on, closes on, or swallows) is left to it too. Only a canvas in the window this one hears is
   * yielded to: no other can take the key. Default `false`.
   */
  yieldKeys?: boolean;
  /** Every entry in play, keyed by id: tools and any other contribution
   *  whose bindings this dispatcher routes. */
  entriesById: ReadonlyMap<string, Contribution<unknown>>;
  /**
   * What a press on a control inside the element (a button, a checkbox, a
   * field) does. `'leave'` (default) leaves it to the control: nothing here
   * hears it. `'take'` dispatches it like any other press, for a surface
   * whose controls are its items (a row of toggles a drag runs across), and
   * captures the pointer only once the press becomes a drag, so a press
   * released in place still clicks the control.
   */
  controls?: 'leave' | 'take';
  /**
   * Which primary presses open a gesture. `'all'` (default): every one this
   * surface takes, capturing the pointer whether a binding would run or not.
   * `'resolved'`: only those a binding resolves for, as a secondary press
   * already is, so a press nothing here would drag keeps its native click on
   * whatever it landed on: a list's rows under a drag bound to its separators.
   */
  presses?: 'all' | 'resolved';
  /** Default true. Set false to opt out of dispatcher wiring (e.g. demos that disable it). */
  enabled?: boolean;
  /** Handed the held pointers when the listeners attach, and `null` when they detach. */
  heldPointer?: (feed: HeldPointerFeed | null) => void;
  /**
   * Observer fired whenever the dispatcher synthesizes a double click, in
   * world coordinates. Runs BEFORE the event is dispatched and independently
   * of which binding (if any) handles it.
   *
   * Deliberately not an Action: a notification must not compete with behavior
   * for the gesture. As a binding it would lose to `enterPathEdit` on any
   * body hit and silently never fire.
   */
  onDoubleClick?: (world: WorldPoint) => void;
  /**
   * Observer fired on every synthesized click, in world coordinates — an
   * observer for the same reason as `onDoubleClick`. Unlike it, this runs
   * AFTER the click is dispatched, so whatever the click's binding changed
   * (a pick, say) is already readable.
   */
  onClick?: (world: WorldPoint) => void;
  /**
   * Default true. Set false to leave the window `keydown`/`keyup` listeners
   * unattached so keyboard-bound actions never dispatch — pointer, wheel, and
   * contextmenu channels stay live. `<SceneCanvas>` wires this to
   * `enableKeybindings`.
   *
   * Dispatchers normally hear keys on `window`. A keystroke one of them
   * claims — or anything else calls `preventDefault` on — is not dispatched by
   * the rest. `'first'` listens in the capture phase, so this dispatcher gets
   * the keystroke ahead of every dispatcher listening normally, whatever the
   * mount order: the shape for chrome that owns a key only when it can act.
   * `'page'` listens on the document in the bubble phase, after `'first'`
   * dispatchers and the focused element's own handlers, and ahead of
   * dispatchers listening in the window's bubble phase.
   */
  keyboard?: boolean | 'first' | 'page';
  /**
   * Optional affordance classifier. Called with the **world** coordinates of
   * the pointer — this hook applies the routed view's `clientToWorld` before
   * calling it, so a consumer hit-tests in one space. Returns an
   * `AffordanceHit` when the pointer lands on a known affordance (resize
   * handle, rotate handle, etc.) or `null` when the pointer hit open canvas.
   *
   * The hit is packed into `InputEvent.pointerdown.affordance` and flows
   * through into `InvocationCtx.drag.affordance`. When omitted, `affordance`
   * is always `undefined`. `<SceneCanvas>` wires the full chrome→dispatcher
   * bridge.
   */
  affordanceAt?: (worldPoint: WorldPoint) => AffordanceHit | null;

  /**
   * Optional body classifier. Called on every pointerdown with the world-space
   * coordinates of the pointer. Its result is packed onto the event as
   * `bodyTarget` + `bodyKind`, which `matchTarget` reads to resolve the
   * string-form `TargetSpec` values in `Tool.bindings`.
   *
   * When omitted, every body-derived target form (`'empty'`,
   * `'selected-body'`, `'unselected-body'`, `kind:<k>`, `kind:<k>:selected`)
   * never matches — bindings using those specs are silently skipped.
   * `<SceneCanvas>` wires this.
   */
  classifyTarget?: (worldPoint: WorldPoint) => BodyClassification;

  /**
   * Optional pre-created `Dispatcher`. When provided, this hook pumps events
   * into the supplied instance instead of creating its own, and follows it
   * when it changes, canceling the old one's gestures. Lets a parent
   * scope (e.g. `<SceneCanvas>`) share one dispatcher between the gesture
   * mounter and other consumers (the preview-ghost layer).
   */
  dispatcher?: Dispatcher;

  /** Where every dispatcher this hook drives records its decisions. Absent,
   *  the hook makes one of its own. Published as the `dispatchTrace` dep. */
  trace?: DispatchTrace;

  /**
   * Converts a client-space pointer position (e.g. `e.clientX`, `e.clientY`)
   * to world-space coordinates. When supplied, every pointer/wheel event's
   * `x`/`y` is converted before the dispatcher builds `InvocationCtx.world`.
   *
   * Without this, `ctx.world` is populated with the raw client coords, which
   * silently breaks any action whose overlay/output uses absolute world
   * positions (marquee, lasso polyline, world-space affordances).
   * `<SceneCanvas>` always wires this via its canvas rect + current view.
   *
   * Null where the point maps to nothing, as `clientToCanvas` answers on a
   * canvas a transform flattens. A press, hover, wheel or drag-over there is
   * not dispatched; a gesture in progress keeps its last point and ends there.
   */
  clientToWorld?: (clientX: number, clientY: number) => WorldPoint | null;

  /**
   * Converts a client point to CSS pixels from the canvas's top-left: where
   * the painted cursor draws, where a wheel or pinch zoom anchors in a view
   * with no mapping of its own, and where a
   * pending long-press is published. Without this, the element's rect is
   * subtracted — wrong for a canvas under a CSS transform, whose host already
   * owns the mapping. `<SceneCanvas>` wires it from its own camera, so a
   * `clientToWorld` override reaches it. Null as for `clientToWorld`.
   */
  clientToLocal?: (clientX: number, clientY: number) => { x: number; y: number } | null;

  /**
   * Called whenever one of this hook's dispatchers notifies its subscribers:
   * once for each input event, cancel, or UI-driven step that found or left a
   * gesture in flight. Lets the host canvas schedule a redraw, so
   * dispatcher-only overlays (marquee, lasso, preview-ghost) follow the
   * gesture and clear when it ends, however it ends. `<SceneCanvas>` wires
   * this to the canvas's `requestRedraw`.
   */
  requestRedraw?: () => void;
  /**
   * The surface's painted-cursor channel, read live because the canvas handle
   * it lives on arrives a render after this hook runs.
   *
   * Given one, a cursor the CSS tier cannot express — sized in world units, or
   * past the size the browser drops the image at — is published here and drawn
   * by the painted-cursor layer instead. Without one, such a cursor resolves to
   * `none` and the pointer shows nothing.
   */
  paintedCursor?: () => PaintedCursorState | undefined;

  /**
   * Where the hover cursor is written, read live like `paintedCursor`. A
   * surface that shows a tool cursor of its own passes the sink that holds
   * it, so a hover cursor that clears puts the tool's back. Without one the
   * dispatcher writes the canvas element's `cursor` style and removes what
   * it wrote.
   */
  cursorSink?: () => CursorSink | undefined;

  /** How touch and pen long-presses are timed, published and felt. */
  longPress?: LongPressOptions;

  /**
   * Thunk returning the live `RuleCtx` for the current frame. When supplied,
   * the dispatcher filters matched candidates by their declared
   * `Action.eligible` rule (omitted => always eligible). `<SceneCanvas>`
   * wires this; tests / harnesses without chrome-caps state can omit it.
   */
  getRuleCtx?: () => import('../../eligibility').RuleCtx | undefined;

  /**
   * Which gesture channels the canvas dispatches. Each defaults to `true`,
   * with `hover` defaulting to the value of `pointer`. Scope activation
   * on pointer presses and pointer presence tracking run independently of
   * these switches.
   *
   * `contextMenu` suppresses the native menu unconditionally, and `ingest`
   * hears every paste on the window and probes the bindings on each
   * `dragover`, so a mount that binds only a wheel or a key turns those off
   * to keep right-click and file drops working.
   *
   * The window keyboard channel is `keyboard` instead of an entry here,
   * because `<SceneCanvas enableKeybindings>` drives it.
   */
  channels?: DispatcherChannels;

  /**
   * Whether a wheel that landed in a dispatcher surface nested inside this one is this one's to take first, asked
   * per wheel. Omitted or false, the nested surface has it first and this one hears it only once that one has left
   * it. A loupe whose lens is up over a nested camera answers true, so its magnify outranks the camera's zoom.
   */
  wheelFirst?: () => boolean;

  /**
   * Routing for a canvas hosting more than one view: the non-root dispatch
   * records to choose between, read fresh per event, and the resolver that
   * chooses. Omit for a single view — then every event runs on the record the
   * flat options above describe, which is what they are: view zero.
   *
   * A pointer stays with the dispatcher it pressed in. A removed view or
   * replaced dispatcher receives the remaining events for any gesture it
   * still holds. A pointer with no gesture there falls back to the root.
   *
   * Keyboard and paste have no coordinates to resolve; they run on the view
   * the last coordinate-bearing event resolved to.
   *
   * @internal
   */
  views?: {
    targets: () => readonly DispatcherViewTarget[];
    resolver: ViewIdResolver;
    /** Hear target changes between renders so redraw subscriptions follow them before the next input. */
    subscribe?: (listener: () => void) => () => void;
  };
}
