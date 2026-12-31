---
packages: [routing, core]
---

# 5.6 The dispatcher

The **dispatcher** decides which action one input runs. It takes a recognized `InputEvent`, gathers every binding
live for it, matches and ranks them, and walks the ranked list asking each action whether it can run, until one
runs. One input runs at most one action, unless that action hands it on. It also keeps the ongoing actions in
flight, feeding each the input that continues its gesture.

It comes in two halves. `createDispatcher` (`@weasel-js/routing`, no React) builds the pure `Dispatcher`: no DOM,
no listeners, handed a `DispatcherContext` with every input. `useGestureDispatcher` (`@weasel-js/routing/react`;
React is routing's optional peer, `>=18`) attaches DOM listeners to an element, turns its events into
`InputEvent`s, and routes each to the dispatcher for the view it landed in. The dispatch record types, the trace,
and the matcher functions are in routing's root. `@weasel-js/core` re-exports from its root `createDispatcher`,
`specificity`, `useGestureDispatcher`, `usePageActions`, `UseGestureDispatcherOptions`, `DispatcherChannels`, and
the types `Dispatcher`, `DispatcherContext`, `KeyReach`, `InputEvent`, `BindingScope`, `ScopedBinding`,
`MatchResult`, `ResolveOnlyResult`, `ResolvedCandidate`, `ResolveAllOptions`, `CancelAllOptions`, and the
record types; its `/routing` subpath adds `createDispatchTrace`, `createTraceRing`, `DispatchTrace`,
`TraceRing`, `TraceLogEntry`, and `ModeSwitchLogEntry`. `<SceneCanvas>` mounts a dispatcher for you
("Where core mounts it", below).

This page starts from recognized input: the `InputEvent` kinds and the pointer recognizer that makes them are
[§5.2](02-recognizing-and-matching.md), as are `matchSpec` and `specificity`. Gesture specs and phases are
[§5.1](01-gestures.md); actions, `enabled`, `eligible`, and refusals, [§5.3](03-actions.md); deps,
[§5.4](04-deps-dependencies.md); bindings, their tiers, and `views`, [§5.5](05-bindings.md). An ongoing action's
handle and the hand-off of a drag between candidates are [§5.7](07-ongoing-actions.md). Keys,
who holds them, and key repeat are [§5.9](09-keys.md); input scopes, [§5.10](10-input-scopes.md);
keymaps, [§5.11](11-keymaps.md); affordances and chrome claims,
[§5.15](15-affordances-and-chrome.md); hover cursors, [§5.17](17-cursors.md); drops and pastes,
[§5.20](20-content-arriving.md); views, [§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md);
the trace as a devtool, [§14.2](../14-tooling/02-traces.md).

## The pipeline

For each input `handleInput(event, ctx)`:

1. **Continue a gesture in flight.** An input that continues an in-flight gesture (a pointer move, a release, a
   held key's release) goes to that gesture's handle and stops there. A wheel is offered to each handle's
   `onWheel`, newest first, and is routed normally if none takes it.
2. **Gather.** Every live binding is collected with its tier (`ScopedBinding`): the entries' bindings tiered by
   `liveScope`, then each registered action's `defaultBinding`. A binding whose `views` omits the routed view,
   or a key binding its `KeyReach` does not reach, is not live ([§5.5](05-bindings.md#options)).
3. **Match.** Each binding's spec is matched against the event with `matchSpec`
   ([§5.2](02-recognizing-and-matching.md#matching)).
4. **Bar by claim.** An exclusive claim on the event drops every match whose target does not read the
   affordance ("Claims", below).
5. **Rank** the rest ("Precedence", below).
6. **Drop the ineligible**: a match whose action's `eligible` rule is false under the routed view's `RuleCtx`.
   With no `getRuleCtx`, or one answering `undefined`, nothing is dropped.
7. **Walk** the survivors best first, asking each action's `enabled()`; the first that passes runs. An ongoing
   action whose `start` returns an empty handle, or an immediate one whose `run` returns `'pass'`, passes the
   input to the next candidate ("The walk", below).

`handleInput` returns `'handled'` when an action ran and `'unhandled'` when none did. A `hover` event takes no
claim: its walk runs every binding that fires and goes on past each, and is never traced, since one arrives per
mouse move. `handleInput` routes under the `ctx` it is handed and restores the outer input's view, platform, and
mapping afterward, so an action that dispatches from inside another leaves the outer walk its own.

## Precedence

| Step | Rule | `PlacedBy` |
|---|---|---|
| 1 | A binding whose `views` names the routed view outranks every binding that does not, whatever its tier (`preferViewScoped`). | `'view'` |
| 2 | Tier: `'hotkey'` > `'active'` > `'ambient'` (`BindingScope`). | `'tier'` |
| 3 | Within a tier, `specificity(spec)` compared field by field: target, mods, phase, exact. | `'specificity'`, with `part` |
| 4 | Among ties, an action gated by an `eligible` rule that holds now outranks one with no rule (`preferContextual`): Escape while editing a path exits the edit rather than resetting the tool. | `'context'` |
| 5 | Registration order. Within one tier that is entry order: held entries first, newest hold first, then the rest ([§5.5](05-bindings.md#where-bindings-come-from)); an action's own bindings follow every entry's. | `'order'` |

Steps 2, 3, and 5 are `matchSorted`'s order; the dispatcher lays steps 1 and 4 over it. Step 4 only reorders
within a run tied on view, tier, and specificity, so ranking the ineligible alongside the rest leaves the
survivors in the order ranking them alone would.

## Claims

An `AffordanceHit` ([§5.15](15-affordances-and-chrome.md)) on the event can claim the input.

| `AffordanceHit` field | Default | Meaning |
|---|---|---|
| `strength` | `'shared'` | `'exclusive'` bars every binding whose target does not consult the affordance. `'shared'` bars nothing; the hit's bindings compete on tier and specificity as any other. |
| `claimedKinds` | every kind | The `ClaimableGesture`s an exclusive claim bars: `'pointer'`, `'doubleClick'`, `'contextMenu'`, `'longPress'`, `'wheel'`, `'pinch'`. |
| `owner` | none | Whose hit it is. A contribution declaring `eligibility.claimed` is live only for input whose `owner` is its id, or one of the ids it lists. |

Rules that bite:

- **Which events a claim covers.** A primary `pointerdown` and a `click` are `'pointer'`; `doubleclick`,
  `contextmenu`, `longpress`, `wheel`, and `pinch` are their own. A middle or secondary press, a key, a drop, a
  paste, and multitouch are never barred, so a middle drag pans over a handle.
- **A binding consults the affordance** (`targetConsultsAffordance(spec.target)`) when its target is an
  `affordance:<kind>` string or a `{ kindOf }` predicate declaring `readsAffordance: true`. The body forms
  (`'empty'`, `'selected-body'`, `'unselected-body'`) and the `kind:` forms never do, and nor does a predicate
  that declares nothing. Routing's named hit predicates declare it ([§5.5](05-bindings.md#target-predicates)).
- **The claim outranks the tier.** Barring happens before ranking, so a vague active-tool binding cannot beat
  the claim owner's precise ambient one.
- **A claim can be passed on.** When an immediate action the claim admitted returns `'pass'`, the walk goes on
  through the other admitted bindings and then through the ones the claim barred, ranked among themselves; with a
  keymap open, the keymap's first. A refusing `enabled()` or an ongoing action's empty handle leaves the claim
  standing.
- **A dead claim.** An exclusive claim that leaves no binding to receive the input drops it silently. In a dev
  build `reportDeadClaim` warns once per owner. The eager `pointerdown` at the press stage is exempt, since the
  press is dispatched again as the drag or click it becomes.

## The walk

Each ranked candidate gets one `WalkStep`:

| `WalkStep.kind` | When |
|---|---|
| `'fired'` | Its gate passed and it ran. Ends the walk, except a hover's, which runs every binding that matches. |
| `'would-fire'` | Predicted records only: it would run. An ongoing action here may still decline at `start()` for real. |
| `'declined'` | `enabled()` returned a reason, carried as `reason`. |
| `'empty-handle'` | An ongoing `start()` returned an empty handle, or an immediate `run()` returned `'pass'`. The walk goes on ([§5.7](07-ongoing-actions.md)). |
| `'wrong-stage'` | A carry stage the action's timing does not run at ("Carries", below). The walk goes on. |
| `'misbound'` | An ongoing action bound to a hover, which has no press to own. Logged once per action when a real hover reaches it; the walk goes on. |
| `'duplicate'` | A variant already judged higher up ("Variants", below). |
| `'no-such-action'` | The binding names an id no action registers. Warned once per id; the walk goes on. |
| `'not-asked'` | Below the winner and never asked. |
| `'outranked'` | Below the winner, asked anyway (`evaluateShadowed`), and it passed. |

Rules that bite:

- **Deps are built before the gate**, through `createActionDeps`, and the winner's invoker reuses the same bag.
- **Variants.** Each action is asked once per variant, by its binding's resolved params
  ([§5.5](05-bindings.md#options)), across every pass of one input. A second binding of a variant whose gate
  declined, or that fired, is a `'duplicate'`. An action that passed its gate and declined to run may be run again
  under a binding that hands it something else: other `behaviors`, `roles`, `dragThresholdPx`, or `over` for an
  ongoing one, other `roles` for an immediate one. Its gate is not asked again.
- **Thunked params below a winner stay unread** (`'not-asked'`), since they may read state the winner changed.
- **A throw is contained.** A throw from `run`, `start`, `subscribe`, `onMove`, `onWheel`, or `onEnd` is logged
  with `console.error`; the input counts as handled and nothing is left in flight.
- **An action with no `invoker`** counts as fired: the binding consumed the input.
- **Carries** ([§5.20](20-content-arriving.md)): an ongoing action runs on a carry's `'enter'`
  and `'move'` stages, an immediate one on `'drop'`; any other stage passes to the next candidate.
- **Unhandled keys.** When a non-repeat `key` goes unhandled because every action it reached refused, the first
  refusal goes to `ctx.refused` ([§5.3](03-actions.md#refusals-and-notices)).
- **Keymap passes.** While a keymap is open an input may be walked in two passes, the keymap's bindings alone
  (`keymapPass: 'only'`) and then the rest (`'none'`), sharing one memo of variants asked
  ([§5.11](11-keymaps.md)).

## In-flight gestures

A started ongoing handle sits in flight under a **gesture id**, the slot later input finds it by.

| Input | Gesture id |
|---|---|
| `keyHeld` | `key-held-<code>`, or `key-held-<key>` with no code, so the two Shifts hold apart |
| `pointerdown` and the drag after it | `pointer-<pointerId>`, or `pointer-mouse` with none (`pointerGestureId`) |
| `multitouch` | `multitouch-<fingers>` (`multiTouchGestureId`) |
| `carry` | `carry-<pointerId>` |
| A UI control's handle (`beginUiOngoing`) | `ui-<actionId>-<n>` |
| Any other kind | `ongoing-<kind>` |

- A `pointermove` goes to its slot's `onMove`; `pointerup` ends it with `'commit'`, `pointercancel` with
  `'cancel'`. A held key's release ends its gesture with `'commit'`, but only when the release's `KeyReach`
  covers the binding that opened it. A repeat keydown of a held key runs nothing, and is
  taken within that same reach.
- A finger landing mid-gesture names another `multitouch-<n>` slot, so the gesture the hand left is canceled.
- Starting an ongoing action in an occupied slot ends the occupant with `'commit'` first.
- A handle's `onMove` returning `'pass'` hands the drag to the press's next candidate (`handOff`, [§5.7](07-ongoing-actions.md)).
- An ongoing action bound to `pointerDown` opens at the press on the pointer's own id, and the recognizer spends
  that press: no drag, click, or long-press follows ([§5.2](02-recognizing-and-matching.md)).
- `dragThresholdPx` (the binding's, else the invoker's) holds a drag's start until the pointer has
  traveled that many client pixels; a release short of it ends a gesture that never started.
- A gesture an entry opened engages that entry's channel for phase atoms ([§5.1](01-gestures.md#phases)); one no
  entry owns, an ambient action's or a UI control's, engages only the any-channel (`'*'`) atoms.

## `Dispatcher`

`createDispatcher(opts?: { getAction?: (id: string) => Action | undefined }): Dispatcher`. `getAction` resolves
the ids `beginUiOngoing` starts; without it that call warns and returns `null`. Input is matched against each
call's `DispatcherContext`, so the dispatcher holds no state but its gestures in flight.

| Member | Returns | Meaning |
|---|---|---|
| `handleInput(event, ctx)` | `'handled' | 'unhandled'` | Route one input (above). |
| `resolveOnly(event, ctx)` | `ResolveOnlyResult | null` | The candidate a dispatch would run, invoking nothing ("Prediction"). |
| `resolveAll(event, ctx, opts?)` | `ResolvedCandidate[]` | Every unbarred match in precedence order, each with a verdict. |
| `explain(event, ctx, opts?)` | `DispatchRecord` | The full record of a dispatch, `predicted: true`. |
| `cancelAll(reason, opts?)` | `void` | End every handle in flight with `reason`; `{ keepUi: true }` keeps those `beginUiOngoing` began. |
| `inFlight()` | `ReadonlyMap<string, OngoingHandle>` | The handles in flight by gesture id. Live. |
| `inFlightCursor()` | `CursorSpec | null` | The newest gesture's cursor: its handle's, else its action's `activeCursor`, else its `cursor` ([§5.17](17-cursors.md)). |
| `subscribe(fn)` | unsubscribe | Fires after a start, every pump, an end, a cancel, and any input handled while a gesture is in flight. Input that finds and leaves nothing in flight does not fire it. |
| `getVersion()` | `number` | Bumped before `subscribe`'s callbacks run: the snapshot half of `useSyncExternalStore`. A bump does not promise a visible change. |
| `getActiveAction()` | `{ kind, id }` | The newest gesture's `OngoingHandle.kind` and gesture id; `null`s with none. |
| `beginUiOngoing(actionId, deps, params?, action?, admit?)` | `UiOngoingControl | null` | Start an ongoing action from a UI control (a slider) rather than a gesture. |

`beginUiOngoing` returns `null` for an unknown id, an action that is not ongoing, an empty handle, `admit()`
answering `false`, or a begin of the same action from inside this one, which keeps the action. A UI handle already in flight for the same action is committed first, and `admit` is asked
after that commit. The `UiOngoingControl` it returns has `gestureId`, `active`, `update(params?)` (calls
`onMove` with a context rebuilt from the params), and `end(reason)`, which is idempotent; both do nothing once
`active` is false.

### `DispatcherContext`

Rebuilt for every input. `useGestureDispatcher` builds it; a host driving the dispatcher itself (a 3D kernel)
builds its own.

| Field | Default | Meaning |
|---|---|---|
| `actions` | required | `ActionSource`; each action's `defaultBinding` is gathered. |
| `depRegistry` | required | Where deps resolve. |
| `activeToolId` | required | The focused tool, or `null`. |
| `hotkeyStack` | required | Held entries, top last. |
| `entriesById` | required | Every tool and contribution whose bindings route here. |
| `apple` | required | Whether `mod` is Cmd. |
| `getRuleCtx` | no eligibility filter | The routed view's `RuleCtx`; `viewId` is laid over it. |
| `viewId` | the root | The view the input landed in, `null` for the surface's own camera. Reaches `InvocationCtx.viewId` and `RuleCtx.viewId`. |
| `keyReach` | every binding live | `{ held, over, field? }` for a key from the page. |
| `toLocal` | client pixels | Client point to the surface's pixels, for `InvocationCtx.drag.screenDelta` under a CSS transform. |
| `keymaps` | none open | The `KeymapStack` open on this surface. |
| `keymapPass` | both | `'only'` the innermost keymap's bindings, `'none'` all but them. |
| `leaderUnbound` | `'modal'` | What a key no open keymap binds does (`gestures.keymapUnbound`). |
| `bindingOverrides` | none | The overrides in force, for contribution bindings ([§5.5](05-bindings.md#binding-overrides)). |
| `trace` | records nothing | The `DispatchTrace` records go to. |
| `refused` | none | Hears the first refusal of an unhandled key. |

## Prediction

`resolveOnly`, `resolveAll`, and `explain` rank and walk exactly as `handleInput` does, through any open keymap,
with no invoker run, no in-flight change, and no trace entry. Input a gesture in flight takes (a held key pressed again, a
carry's or a multitouch's next step) or that only ends one (a release, a multitouch `end`, a carry's `'leave'`) asks no
binding, so `resolveOnly` answers `null` and `resolveAll` an empty list.

| `ResolvedCandidate.verdict` | Meaning |
|---|---|
| `'would-fire'` | Eligible, `enabled()` passed, nothing above it fired. At most one per call, except for a hover, which runs every binding that matches. |
| `'ineligible'` | Its `eligible` rule is false; `reason` is the rule as text. |
| `'disabled'` | `enabled()` returned `reason`. |
| `'cannot-run'` | Its gate passed, but its invoker does not run on this input; `reason` is `'wrong-stage'` or `'misbound'`, as in the walk. |
| `'shadowed'` | Below the winner, unasked; or a repeat binding of the winner. A repeat of a variant with one of the three verdicts above inherits that verdict instead. |

A `ResolvedCandidate` also carries `actionId`, `action`, `binding`, `scope`, `ownerId`, and the `specificity`
tuple. A `ResolveOnlyResult` is the winner's `actionId`, `action`, `binding`, `scope`, `ownerId`, and resolved
`params`. A barred binding is no candidate: `resolveAll` leaves it out, and `explain` lists it under `dropped`.

`ResolveAllOptions.evaluateShadowed` (default `false`) asks eligibility and `enabled()` below the winner too, so
`'shadowed'` narrows to "would have fired". Off, prediction asks `enabled()` exactly as often as a dispatch.

**Prediction cannot see a runtime decline.** An ongoing action that matches and passes `enabled()` but returns an
empty handle from `start()` is predicted as the winner, though a dispatch would pass it by; keep `enabled()`
accurate on actions a hover cursor predicts. A wheel an in-flight handle's `onWheel` would take is predicted
from the bindings alone.

## The dispatch record and the trace

A `DispatchRecord` is plain data, serializable, describing one input.

| Field | Shape |
|---|---|
| `kind`, `ts` | `'dispatch'`, a timestamp |
| `input` | `DispatchRecordInput`: `eventKind`, `key?`, `modifiers`, `viewId`, `world?`, `mode?` |
| `matched` | Every `RecordCandidate` whose spec matched, in matcher order, the dropped included |
| `dropped` | `DroppedCandidate[]`: `{ candidate, filter: 'claim', owner? }` or `{ candidate, filter: 'ineligible', rule }` |
| `ranked` | `RankedCandidate[]`: `{ candidate, placedBy: PlacedBy, walk: WalkStep }`, best first |
| `predicted` | `true` when nothing was invoked |
| `fired` | The action id that ran (or would), else `null` |
| `outcome` | `'handled' | 'unhandled'` |

A `RecordCandidate` is `{ actionId, routes, scope, ownerId, namesView, specificity, eligible? }`, its spec written
in route grammar, one route per arg alternative ([§5.1](01-gestures.md#routes)). `PlacedBy.step` is `'first'`
for the top candidate, then one of the steps under "Precedence".

| Function | Returns |
|---|---|
| `createTraceRing<T>(limit = 200, dev = isDev())` | A `TraceRing<T>` keeping the last `limit` entries. Throws `RangeError` for a `limit` that is not a finite number of zero or more. |
| `createDispatchTrace(limit?, dev?)` | A `DispatchTrace`: a ring of `TraceLogEntry` (`DispatchRecord | ModeSwitchLogEntry`). |

| `TraceRing` member | Meaning |
|---|---|
| `recording()` | Whether a push now keeps its entry: in a dev build, or in any build while watched. Check it before building an entry. |
| `push(entry)` | Keep `entry` if recording. |
| `since(cursor)` | `{ entries, cursor }`: entries after `cursor`, oldest first. Start from 0; dropped entries are skipped. |
| `watch()` | Record until the returned release runs. |
| `subscribe(listener)` | Hear each kept push. |

`DispatchTrace` adds `recordModeSwitch(mode, from, to, detail?)`, which pushes a `ModeSwitchLogEntry`, and
`setLive(explain)` with `live()`, the record of what a drag starting at the pointer would do (a `pointerdown` with no `stage`, which
matches drag bindings, not click ones), built only when read.

## Mounting it { .react }

`useGestureDispatcher(opts: UseGestureDispatcherOptions): void` reads the active tool and the dep registry from
context, so it needs an `<ActiveToolContextProvider>` and a `<DepRegistryProvider>` above it, and the actions
registry it is handed. It publishes three deps: `keymaps` (its `KeymapStack`), `dispatchTrace`, and, with
`getRuleCtx`, `ruleCtx`.

| Option | Default | Meaning |
|---|---|---|
| `canvasRef` | required | The element whose pointer, wheel, and multitouch listeners attach. Swapping the element under the ref re-attaches. |
| `actions` | required | The `ActionsRegistry`. |
| `entriesById` | required | Every tool and contribution whose bindings route here. |
| `hears` | `'scope'` | `'scope'`: every action down the registry's active scope. `'own'`: only those registered at its own node, for chrome on a root canvases nest under. |
| `enabled` | `true` | `false` attaches nothing. |
| `keyboard` | `true` | `false` leaves the window key listeners off. `'first'` listens in the capture phase, ahead of every other dispatcher. `'page'` listens on the document, after a focused element's handlers, still ahead of dispatchers on `window`. |
| `claimKeys` | `false` | Take the keys on mount ([§5.9](09-keys.md#who-gets-a-key)). |
| `yieldKeys` | `false` | With no canvas: hear no key while a canvas on the same registry holds the keys. |
| `controls` | `'leave'` | A press on a control inside the element: `'leave'` it to the control; `'take'` dispatches it, capturing the pointer only once it drags. |
| `presses` | `'all'` | `'all'`: every primary press opens a gesture and captures the pointer. `'resolved'`: only presses that a drag, or an ongoing action bound to the press, resolves for, so the rest keep their native click. |
| `channels` | all on | `DispatcherChannels`, below. |
| `affordanceAt` | none | World point to `AffordanceHit | null`; packed onto the event as `affordance`. |
| `classifyTarget` | none | World point to `BodyClassification`. Without it every body target form never matches. |
| `clientToWorld` | raw client coords | Client point to world. `null` where it maps nowhere: a hover, move, or wheel there is skipped, and a gesture in progress keeps its last point. |
| `clientToLocal` | element rect subtracted | Client point to canvas-local CSS pixels: painted cursor, zoom anchor, long-press position. `null` as for `clientToWorld`. |
| `dispatcher` | one of its own | A `Dispatcher` to pump; swapping it cancels the old one's gestures. |
| `trace` | one of its own | The `DispatchTrace` every dispatcher it drives records to. |
| `getRuleCtx` | no eligibility filter | The root view's `RuleCtx`. |
| `requestRedraw` | none | Called whenever a dispatcher notifies, so dispatcher-only overlays (marquee, lasso) follow and clear. |
| `paintedCursor`, `cursorSink` | none; writes the element's `cursor` style | Where a hover cursor goes ([§5.17](17-cursors.md)). |
| `longPress` | none | `LongPressOptions` ([§5.2](02-recognizing-and-matching.md#long-press-feedback)). |
| `onClick`, `onDoubleClick` | none | Observers with the world point and the receiving view's ID, or a null ID for the surface. `onDoubleClick` runs before the double click dispatches, `onClick` after the click does. Neither competes for the input. |
| `heldPointer` | none | Handed a `HeldPointerFeed` (`at()`, `repeat()`) while attached, `null` after: what edge panning drives. |
| `wheelFirst` | `false` | Per wheel: whether a wheel landing in a nested surface is this one's first. |
| `views` | one view | `@internal`; core fills it. Several views, each with its own dispatcher. |

- **A tool switch cancels.** When the active tool or hotkey stack changes, each of the hook's dispatchers runs
  `cancelAll('cancel')`, so the incoming tool inherits no live gesture.
- **A window blur** ends a WebKit pinch, cancels every held pointer, releases every held key, and closes every
  open keymap: a window that loses focus never delivers the keyup or the release.
- **Views.** A pointer is pinned to the dispatcher it went down in until released. If that view closes or is
  replaced, its dispatcher finishes the gesture it holds. A pointer with no gesture there falls back to the
  root. Keyboard and paste input run on the view the last input with coordinates
  resolved to; a wheel with no drag of its own goes to the view where a drag is in flight. Each view's
  context carries its own deps over the canvas's and its own `getRuleCtx`.
- **Nested surfaces.** A press, wheel, or context menu activates the input scope of the innermost surface that
  runs its channel ([§5.10](10-input-scopes.md)); a wheel that landed in a nested surface reaches
  this one only after that one leaves it, unless `wheelFirst`, and activates this one's scope if it is handled here.

### Channels

`DispatcherChannels` switches the element's listeners; each defaults to on.

| Channel | DOM events | Dispatches |
|---|---|---|
| `pointer` | `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `pointerleave`, native `dblclick` | Press, drag, click, double click, long-press, and multitouch through the recognizer ([§5.2](02-recognizing-and-matching.md#the-pointer-recognizer)) |
| `hover` | `pointermove` | `hover` gestures and idle hover cursors. Defaults to the value of `pointer` and can be switched independently. `'through'`, with `pointer` off, also hears hovers over a nested surface. |
| `wheel` | `wheel`, capture and bubble | `wheel`, in pixels; a handled wheel is `preventDefault`ed and stopped |
| `pinch` | WebKit `gesturestart`, `gesturechange`, `gestureend` | `pinch`; Safari's ctrl-wheel copies are dropped while a pinch is live |
| `contextMenu` | `contextmenu` | `contextmenu`. Suppresses the native menu unconditionally; a touch or pen hold's native menu stands for the long-press. Secondary drags need it on. |
| `ingest` | OS drop on the element, `paste` on the window | Drops and pastes ([§5.20](20-content-arriving.md)) |
| `carry` | a `startCarry` over the element | `carry` stages |
| keyboard (`keyboard`) | `keydown`, `keyup` on the window | `key` and `keyHeld`, both forms of each keystroke ([§5.9](09-keys.md)) |

A mount that binds only a wheel or a key turns `contextMenu` and `ingest` off, to leave right-click and file
drops to the page.

`usePageActions(actions: readonly Action[], enabled = true)` binds those actions' keys on the page with no
provider above: it mounts a dispatcher with no element, `keyboard: 'page'`, `hears: 'own'`, and `contextMenu` and
`ingest` off. An action that is not enabled leaves its key to the rest. Memoize `actions`: a new array registers
them again.

### `useControlDrags`

`useControlDrags(root: RefObject<HTMLElement | null>, drags: readonly ControlDrag[])` runs a DOM control's pointer
drags on a dispatcher of its own with no provider above. It hears primary presses and nothing else, takes neither
the keys nor the active scope, and is no surface to a dispatcher around it.

| `ControlDrag` | Meaning |
|---|---|
| `id`, `label` | The action it runs as. Two drags of one root sharing an `id` throw at the press. |
| `opens` | `'press'`: its run hears the first move of any size. `'travel'`: the first past `gestures.dragPx`, leaving a click a click. |
| `phase` | `'capture'` hears the press on its way down to the element pressed, ahead of every drag inside the root. One that begins there keeps the press from them and from a dispatcher's surface inside; the element still hears its `pointerdown`. Absent, the press is heard on its way back up, after they have. |
| `begin(press, ctx)` | Asked at the press, whichever way it `opens`. A `ControlDragRun` owns the pointer to the release; `null` leaves the press to the next drag, and past the last to whatever is around the root. |

A `ControlPress` is the `element` pressed, `at` in client pixels, and the `event`. A `ControlDragRun` has
`move(at, ctx)`, `end(how, release, why)`, and an optional `live()`, asked in the layout phase of each render, where
`false` cancels. A commit's `release` is `{ at, moved, ctx }`; `moved` says the pointer has moved since the run last
heard where it was.

| `why` | `how` | The drag ended by |
|---|---|---|
| `'release'` | `'commit'` | a release the page saw |
| `'missed'` | `'commit'`, or `'cancel'` for a `'travel'` drag short of the threshold | a release the page never saw, read off a later move: `release.at` is where the pointer came back |
| `'click'` | `'cancel'` | a release short of a `'travel'` drag's threshold |
| `'escape'` | `'cancel'` | Escape |
| `'lost'` | `'cancel'` | anything else: the browser's cancel, a window blur, an unmount, a new press of the same pointer, `live()` |

A `'press'` drag begun on the root itself captures the pointer at once. One begun on something inside the root never
does, so what is drawn there keeps its own click and cursor. A `'travel'` drag captures it past the threshold.

`useControlDrags` answers a function, `start(press, drags?)`, for a drag begun from a handler the caller places, such as
the `onPointerDown` a list gives each row's grip. It offers the press, React's event or the DOM's, to `drags`, or to the
root's own when absent, wherever on the page it landed, and answers whether one began. The drag is the root's from
there on: it outlives the element pressed, is asked `live()`, and ends with the root. A press a drag inside the root has
taken is left to it. A root given no `drags` listens to nothing.

```tsx
const start = useControlDrags(list, []);
const grip = (id: string) => ({ onPointerDown: (e: React.PointerEvent) => { start(e, [rowDrag(id)]); } });
```

`editRun(edit, place, opts?)` is a run that drives a control's `Edit` (`@weasel-js/ui-input`): it previews what
`place` answers for each move, and places the release point before it commits, only where the pointer moved.
`opts` are `pressed`, what the press itself places; `released` and `restore`, what a release and a cancel mean
where that is not a move and the start; `live`; and `over`, called as the drag ends.

```tsx
useControlDrags(root, [{
  id: 'knob.turn', label: 'Turn', opens: 'press',
  begin: () => {
    const edit = edits.begin();
    return edit && editRun(edit, (at) => valueAt(at.x));
  },
}]);
```

`createSweepDrag(opts)` is `createSweepAction` as a `ControlDrag`.

## Where core mounts it

`<SceneCanvas>` makes one `Dispatcher` for its life (`createDispatcher` with `getAction` reading its registry),
shared by the gesture mounter and the layers that draw in-flight previews, and mounts `useGestureDispatcher` on it
with its tools, ambient entries, and the selection's contributions as `entriesById`. It wires `affordanceAt`
(registered layers first, then view markers, then the selection chrome), `classifyTarget` (the select tool's
topmost hit, its selection state, and its routing kind), `clientToWorld` through the canvas's camera,
`getRuleCtx` from chrome caps, and its views. Its props `enableGestureDispatcher` (default `true`),
`enableKeybindings` (`keyboard`, default `true`), and `claimKeys` reach the hook.

**The dispatcher is not canvas-only.** It mounts on any element, with any registry. `@weasel-js/ui`
runs its controls' drags through `useControlDrags`, from a slider's thumb to a tree's rows, so each is settled by the
gesture system like any other. labkit mounts dispatchers for its camera, its loupe's
lens, its overview, and its lab-level actions; `@weasel-js/ui`'s menu bar keys do too.

## Matcher functions

From `@weasel-js/routing`'s root; none needs React.

| Function | Returns |
|---|---|
| `matchSorted(e, bindings, apple, engagedChannels?, warn?)` | Every match, barred ones left out, ordered by tier, specificity, then registration. Warns on a dead claim. |
| `matchBest(e, bindings, apple, engagedChannels?)` | The first of `matchSorted`, or `null`. |
| `matchSortedWithBarred(e, bindings, apple, engagedChannels?, { collectBarred? })` | `MatchOutcome`: `matches`, `barred` (filled only with `collectBarred`), `matched`, `claimOwner?`, `deadClaim`. |
| `targetConsultsAffordance(target)` | Whether a spec's target reads the affordance hit. |
| `affordanceOwnerOf(e)` | The hit affordance's `owner`, or `null`. |
| `reportDeadClaim(e, warn?)` | Dev only: warn once per owner that an exclusive claim matched nothing. |
| `filterEligible(matches, lookup, ruleCtx)`, `preferContextual(...)` | `@internal`: the eligibility filter and ranking step 4. |
| `pointerGestureId(pointerId)`, `multiTouchGestureId(fingers)` | Gesture ids, for asking `inFlight().has(...)`. |

`matchSpec`, `matchModifiers`, `matchKey`, `matchTarget`, `matchPhase`, and `specificity` are re-exported from
`@weasel-js/gestures` ([§5.2](02-recognizing-and-matching.md#matching)).

## Read from

`packages/routing/package.json`, `src/index.ts`, `src/react.ts`, and `src/internal.ts`;
`packages/routing/src/interactions/dispatcher/`: `dispatcher.ts`, `dispatcherApi.ts`, `ranking.ts`, `walk.ts`,
`matcher.ts`, `predict.ts`, `handOff.ts`, `startGesture.ts`, `gestureRun.ts`, `gestureRecord.ts`, `gestureIds.ts`, `inFlightGestures.ts`,
`invokerFit.ts`, `deferredStart.ts`, `uiOngoing.ts`, `dispatchRecord.ts`, `dispatchTrace.ts`,
`useGestureDispatcher.tsx`, `gestureDispatcherOptions.ts`, `attachInput.ts`, `dispatchCore.ts`,
`trackDispatchers.ts`, `dispatcherWatch.ts`, `underPointer.ts`, `useKeyLease.ts`, `usePageActions.ts`, and
`channels/` (`pointer.ts`, `keyboard.ts`, `wheel.ts`, `contextMenu.ts`, `touchView.ts`, `listeners.ts`, and the
headers of the rest); `packages/routing/src/interactions/actions/invoker.ts` (`AffordanceHit`);
`packages/routing/src/contributions/types.ts` and `eligibility.ts` (`claimed`, `liveScope`);
`packages/gestures/src/grammar/gestures.ts` (`ClaimableGesture`); `packages/core/src/barrel/routing.ts`,
`src/import-shims/routing.ts`, `src/canvas/SceneCanvas/useSceneGestureDispatcher.ts`, `useCanvasDispatcher.ts`,
`useSurfaceRouting.ts`, and `props.ts`; `packages/routing/src/interactions/controlDrag/` and
`packages/ui/src/components/Segmented/segmentSweep.tsx` (2026-12-16).

Not yet covered here, and still to be read from the source: `invocationCtx.ts` and how a pump builds
`InvocationCtx` from gesture facts (`gestureFacts.ts`); `keymapRoute.ts`, how a keymap pass settles an input;
the hover channel's facts and cursor pump (`hoverCursor.ts`, `hoverFacts.ts`); the pointer channel's
`controls: 'take'` and secondary-drag rules in detail; `channels/modal.ts`, `keyPeers.ts`, and `overKeys.ts`;
`nativeMenus.ts` in `@weasel-js/gestures`; `dropPreview.ts`; and how core publishes the `dispatcher` dep's `cancelAll`.
