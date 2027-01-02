---
packages: [routing, core]
---

# 5.7 Ongoing actions

An **ongoing action** is an action whose invoker opens a phase rather than running once: a move, a resize, a
marquee, a pan. Its `start(ctx, opts)` returns an `OngoingHandle`, which the dispatcher keeps in flight, feeds
with each input that continues the gesture, and ends exactly once with `onEnd(ctx, 'commit' | 'cancel')`. While
it is in flight the handle can propose previews of the nodes it displaces, overlays painted beside the scene, a
cursor, and a kind that chrome reads.

The handle and invoker types, `overlaysOf`, `holdPreview`, `holdPreviewId`, and `startThresholdDrag` come from
`@weasel-js/routing`, which needs no React. `useOngoingAction` and `useHandleDrag` come from
`@weasel-js/routing/react`; React is routing's optional peer (`>=18`). `@weasel-js/core` re-exports from its
root the handle types (`OngoingHandle`, `OngoingInvoker`, `InvocationCtx`, `DragSample`, `OngoingOverlay`,
`OverlayRole`, `UiOngoingControl`), `overlaysOf`, `holdPreview`, `holdPreviewId`, `useOngoingAction`, and
`OngoingAction`, and adds what draws and publishes a handle's proposals: `publishPreviews`, `resolvePreviews`,
`flattenPreviews`, `resolveOverlays`, `GestureSource`, `GesturePreviewSource`, and `cancelAllAction`. React is a
required peer of core. `useHandleDrag` and `startThresholdDrag` are not re-exported by core.

The `Action` descriptor, timing, and every field of `InvocationCtx` are [§5.3](03-actions.md). Gesture ids, the
pipeline that pumps a handle, and `Dispatcher` with `cancelAll`, `inFlight`, and `beginUiOngoing` are
[§5.6](06-the-dispatcher.md). Binding options (`behaviors`, `dragThresholdPx`, `roles`, `over`) are
[§5.5](05-bindings.md#options). Behaviors, the extension point a move or resize folds into each frame (`ActionBehavior`),
are [§5.8](08-behaviors.md). Overrides and holds, which previews publish into, are
[§3.15](../03-the-scene/15-overrides.md); editing sessions, [§3.17](../03-the-scene/17-editing-sessions.md); one
undo entry per batch, [§3.13](../03-the-scene/13-history-on-a-scene.md). The ghost and overlay layers as layers are
[§4.5](../04-drawing/05-render-layers-and-slots.md#preview-and-overlay-layers). Chrome rules are
[§5.15](15-affordances-and-chrome.md); snapping during a drag,
[§5.18](18-snapping.md); the last-operation panel `replay` serves,
[§6.16](../06-editing/16-the-last-operation.md).

## The handle

`OngoingInvoker<P>` is `{ timing: 'ongoing', start(ctx, opts?), dragThresholdPx? }`. `start` gets the press's
`InvocationCtx<P>` and the matched binding's `BindingOptions`, and returns an `OngoingHandle<P>`. Every member of
the handle is optional.

| `OngoingHandle` member | Shape | Meaning |
|---|---|---|
| `kind` | `string` | A stable tag (`'move'`, `'marquee'`, `'resize'`, `'pan'`) that `getActiveAction()` reports. Omitted, the gesture reports `null`. |
| `onMove` | `(ctx) => void | 'pass'` | A move of the gesture. `'pass'` hands a pointer drag on ("Hand-off"). |
| `onEnd` | `(ctx, reason: 'commit' | 'cancel') => void` | Called exactly once. |
| `onWheel` | `(ctx) => boolean | void` | A wheel turned mid-gesture. `true` claims it, so no wheel binding sees it. |
| `cursor` | `() => CursorSpec | undefined` | The cursor now, read after every move. Wins over `Action.activeCursor`; `undefined` defers to the action. |
| `autoPan` | `boolean` | Scroll the view while the drag holds the pointer near the canvas's edge. A canvas without edge panning ignores it. |
| `subscribe` | `(changed) => unsubscribe` | Hear that what the handle shows changed with no input to carry it (a behavior's dwell elapsing). The dispatcher listens while the handle is in flight and notifies its own subscribers. |
| `previewIds` | `() => Iterable<string> | null` | The node ids this gesture displaces. `null` or omitted: no preview. |
| `previewPose` | `(id) => unknown | null` | The interim pose of one of them, in the frame the node is stored in. |
| `previewData` | `(id) => unknown | null` | The interim `node.data`, for a gesture that edits data. |
| `previewAdds` | `() => Iterable<ProposedNode> | null` | The nodes the gesture would add, as it would add them ("Nodes a gesture would add"). |
| `previewOpaqueIds` | `() => Iterable<string> | null` | The subset of `previewIds` painted at full opacity: a sibling reflowing into place rather than one under the pointer. Honored at subtree roots. |
| `previewHidesSource` | `boolean` | Default `true`: the ghost replaces the source. `false` leaves the source at its committed pose, as a clone wants. |
| `overlay` | `() => OngoingOverlay | readonly OngoingOverlay[] | null` | Chrome beside the scene ("Overlays"). |
| `replay` | `(params) => void` | Commit the gesture again with `params` in place of those it read: what lets a drag be the last operation. |
| `params` | `() => Readonly<Partial<P>>` | Params the commit took from what it edited rather than from its binding, read once it has ended. |

Rules that bite:

- **An empty handle declines.** A handle carrying none of `kind`, `cursor`, `onMove`, `onEnd`, `onWheel`,
  `subscribe`, `overlay`, `previewIds`, `previewPose`, `previewData`, `previewAdds`, or `previewOpaqueIds` is empty: the
  dispatcher reads it as "matched but decided at runtime not to handle this" and walks on to the next candidate
  ([§5.6](06-the-dispatcher.md#the-walk)). Return `{}` from `start` for a missing dep, the wrong affordance, or
  the wrong selection. A handle with only `replay`, `params`, `autoPan`, or `previewHidesSource` is empty too.
- **Deps come once.** `start`'s `ctx.deps` is the action's deps, so close over what it was given: every later
  callback from a gesture gets an empty bag. A UI-driven handle's updates and end carry the deps it began with,
  except when a cancel-all ends it, with an empty bag.
- **The handle is out of flight before `onEnd` runs,** so an `onEnd` that reads the dispatcher sees it gone. A
  throw from `start`, `onMove`, `onWheel`, `onEnd`, or `subscribe` is logged with `console.error` and leaves
  nothing in flight.
- **An end's context** is built from the ending event, with `drag.points` a snapshot to keep. An end from
  `cancelAll` carries no event: `world` is `{ x: 0, y: 0 }`, no modifiers are held, and there is no `drag`.
- **`world` is a stand-in without a position.** A key, a multitouch, and a UI-driven call carry none, and get
  `{ x: 0, y: 0 }`. `gatePoint` is the point the action's `enabled` was asked at (a double-click's is its press),
  absent where it was asked with none.
- **`drag.points`** is live and growing during `onMove`: read it there, never retain it. A release adds the point it
  lifted at, where the last move had not reached it.
- **`'pass'` counts only from a pointer drag** opened by a press. From a multitouch, carry, or UI-driven move it is
  ignored and the move counts as handled.

### The drag threshold

`dragThresholdPx` (on the invoker, or the binding's, which wins) is screen travel in CSS pixels a pointer drag
makes before `start` is called. It applies only to a drag and only above 0: an action bound to `pointerDown` starts
at the press. Unset, the action starts once
the press is a drag at all (`gestures.dragPx`, [§5.2](02-recognizing-and-matching.md)).

- Until the threshold is crossed the gesture is held for this action and nothing else takes it. The held handle
  answers only `onMove`, `onEnd`, and `subscribe`, so it reports no `kind` and shows no cursor of its own.
- The move that crosses calls `start`, and every later read goes to the handle it returned, beginning with that
  move. A `start` that returns an empty handle then passes the drag on, as it would have fallen through at the
  press.
- A release short of the threshold ends a gesture whose `start` was never called. A release that first crosses it
  is a move to that point and then a release: it starts the action, which hears the move and then `onEnd('commit')`.
  An action that declines or passes there hands the drag to the next candidate, which commits it.
- A drag whose input carries no client point (a programmatic one) starts at its first move.

## Previews { .react }

A handle that answers `previewIds` has its displaced nodes drawn by `<SceneCanvas>` in two ways.

| Reader | What it does with the handle |
|---|---|
| The preview ghost layer (`preview-ghost`) | Paints each previewed node, with its previewed descendants, as the scene slot would paint it at `previewPose` or else its effective pose, with `previewData` or else the data it is shown with: the same layers, clips, copies, level of detail, and paint over children. A ghost starts at the node dragged, so a clip or a boolean group above it does not cut it or leave it out. Opaque ids paint at full alpha, the rest at the scene slot's `ghostAlpha` (default `0.85`). Repainted on every dispatcher pump. [§4.5](../04-drawing/05-render-layers-and-slots.md#preview-and-overlay-layers). |
| The scene layers | Leave out the committed paint of every previewed id of a handle whose `previewHidesSource` is not `false`, so the original does not show through. |
| `publishPreviews(scene, dispatcher)` | Publishes every in-flight handle's `previewPose`, `previewData`, and `previewAdds` to the scene's overrides through one hold, so what derives from a dragged node (a path effect, text on a path, a second view) follows it. Skips the poses and data of a handle with `previewHidesSource: false`. `<SceneCanvas>` calls it for its dispatcher. [§3.15](../03-the-scene/15-overrides.md#publishing-a-gestures-previews). |
| `GestureSource.ids()` | Every previewed id, `previewHidesSource: false` included: a clone still proposes content at the drag target. Feeds `CanvasHelpers.getGestureBounds()`. |

- **Answer a pose once.** An action that publishes its own poses to the scene's overrides (move, resize, and
  rotate hold `scene.overrides.hold()`) leaves `previewPose` out, and the ghost shows each id at its effective
  pose, where the override put it.
- **Several handles.** Readers take the first non-null `previewPose` or `previewData` across the in-flight
  handles, in dispatch order.
- **An id with no node is skipped.** A node the gesture would add goes in `previewAdds`.
- `resolvePreviews(sources, scene)` returns the previewing subtrees as `PreviewNode` roots (`id`, `node`, `pose`
  in world, `data`, `opaque`, `added`, `children`); a previewed container whose pose is a frame brings every child it
  carries. `flattenPreviews(roots)` lists them depth first. Both take any `GesturePreviewSource`, the preview half
  of a handle.

### Nodes a gesture would add

`previewAdds` answers `ProposedNode`s: a `Scene.add` spec with its `id` and any of its other fields (`hidden`,
`clipFromPose`, `layout`, …), its pose in its parent's frame and of whatever type the scene's poses are. `index` is
its place among the parent's children as `Scene.add` reads it, each proposed node going in in turn; without one it
goes above them all. Its parent may be another proposed node.

- **Where it draws.** In the gesture's own view it is part of the ghost: in its place among its siblings' ghosts,
  above the rest of the scene as every ghost is. Every other view of the scene, a `<SceneViewCanvas>` and a render
  worker's included, draws it in its place in the scene at full strength, as it draws the other nodes the gesture
  changes. A tiled scene layer in another view leaves it out, since a tile outlives the gesture. The preview of a
  gesture in a `<CanvasView>` is not published, so only that view shows it.
- **It is not in the scene.** It is never picked, selected, saved, or recorded, and moves no scene version. Only
  `scene.overrides.proposed()` lists it.
- **At the commit,** a node the scene holds under its id takes over from it, so a commit that reuses the id never
  shows it twice. On a cancel it goes with the handle.
- An `insertPreview` overlay is chrome: the outline of the box being drawn. Use `previewAdds` to show the node itself.

### `GestureSource`

The seam `<Canvas>` reads in-flight gesture state through, so `<Canvas>` needs no dispatcher. `<SceneCanvas>` wires
one from its dispatcher; a bare `<Canvas>` gets the "no gesture" answers.

| Member | Returns |
|---|---|
| `ids()` | Ids the in-flight gestures preview. |
| `bounds()` | World AABBs of `insertPreview` overlays, one more per copy it will be drawn under. A marquee, lasso, or polyline proposes no content and adds none. |
| `subscribe(fn)`, `getVersion()` | The change signal, once per dispatcher pump, and its monotonic counter. |
| `previewSources()` | The in-flight handles' preview surfaces, in dispatch order. |
| `overlays()` | The overlays the in-flight handles publish. |

## Overlays

`overlay()` answers chrome that displaces nothing. Every variant is world geometry only: no `DrawCommand`, no
color, no coordinate space, so a surface rendering the gesture another way can read it. The painter owns every
style decision. `overlaysOf(handle)` answers a list either way, empty with none.

| `OngoingOverlay.kind` | Fields | Visibility id |
|---|---|---|
| `'marquee'` | `start`, `current`, `shiftHeld` | `'action.marquee'` |
| `'lasso'` | `vertices`, `current`, `shiftHeld` | `'action.lasso'` |
| `'polyline'` | `points` (two or more), `role?: OverlayRole` | `'action.polyline'` |
| `'brush'` | `points` (one or more, the last is the brush now), `radiusPx` in screen pixels | `'action.brush'` |
| `'insertPreview'` | `shape`, `bounds`, `extras`, `lands?`, `anchorPoint?`, `copyLevels?` | `'action.insert-preview'` |
| `'reason'` | `at`, `text`: why the gesture cannot land here, shown beside the pointer | `'action.reason'` |

`OverlayRole` names what a polyline means: `'chrome'` (the default), `'cut'`, `'connector'`, `'falloff'`,
`'lock'`, `'target'`, `'insert'`, `'refused'`, or any other string, which a painter draws as plain chrome.

- **`insertPreview`** is the drag-to-insert preview: before the commit there is no node to ghost. `shape` is the
  kind; a kind the kit does not know gets no live preview. `lands` is where a scene's quantize rule will store it,
  and the preview is drawn fitted to it; `copies` are world affines a container will also draw it under.
- `resolveOverlays(overlays)` (core) resolves them to `ResolvedOverlay`s, each with its `visibilityId`, dropping
  every degenerate one: a zero-size marquee, a lasso or polyline under two points, a zero-area insert of anything
  but a pencil. `<SceneCanvas>`'s `dispatcher-overlay` layer paints the rest, skipping each whose visibility id
  the view's chrome caps report hidden ([§4.5](../04-drawing/05-render-layers-and-slots.md#preview-and-overlay-layers)).

## One commit

A drag shows its frames through previews or overrides and writes the document once, on `onEnd('commit')`. The
kit's transform actions follow this rule:

1. **At `start`,** capture the deps and open a hold on the scene's overrides.
2. **Each `onMove`,** publish the frame's poses to the hold. Never write the document per frame: `Scene.setPose`
   records an undo entry per call.
3. **On `'commit'`,** build the ops once and apply them as one batch (`scene.applyBatch(ops, label, adapter)`):
   one undo entry, or none when the binding's params make the run transient.
4. **Then drop the hold,** after the commit has landed, so no frame paints the pre-drag pose between the
   override going and the document catching up.
5. **On `'cancel'`,** drop the hold and write nothing.

**`replay` and the last operation.** A handle with `onEnd` and `replay`, run where there is history, becomes the
last operation when its `onEnd('commit')` leaves exactly one history entry; only an edit made inside its own
`start`, `onMove`, `onWheel`, or `onEnd` counts. The keeper undoes that entry, restores the selection the gesture started on,
and calls `replay(params)`, which may run any number of times. Recompute the commit from what the gesture
recorded (its start state, the pointer as it ended or every move, the modifiers held), never the live pointer, and
commit one entry as `onEnd` did. A gesture that cannot be recomputed faithfully leaves `replay` out, and its action
gets no panel.

## Cancel

A gesture ends with `'cancel'`, and so restores what it showed and writes nothing, in each of these cases.

| Cause | How it arrives |
|---|---|
| Escape during a pointer drag | The pointer session takes the Escape (window capture phase, stopped there; the newest drag first, one drag per press), and the recognizer dispatches `pointercancel`. |
| Escape with a handle no pointer holds | `cancelAllAction` (`dispatch.cancelAll`), bound to `Escape` gated on the `[*:engaged]` phase, runs `deps.dispatcher.cancelAll('cancel')`. It has no `eligible` rule, so it works in every mode. |
| `pointercancel` from the browser | Touch interrupted, palm rejection. |
| Lost capture | Only once the element that took the press has left the document: Chrome releases capture a beat before it delivers `pointerup`, so a capture loss with the element still there keeps tracking. |
| A fresh press on a pointer still believed held | Where the old one was released is unknown. |
| Window blur | Every held pointer is canceled and every held key released ([§5.6](06-the-dispatcher.md#mounting-it)). |
| A tool or hotkey-stack change, or a swapped `dispatcher` | `cancelAll('cancel')` on each of the hook's dispatchers. |
| Unmount of the dispatcher's element | `cancelAll('cancel', { keepUi: true })`: UI-driven handles stay. |
| A finger landing mid-multitouch | The gesture the hand left. |
| A hand-off | The passing handle ("Hand-off"). |

A move reporting no button held reads as the release that never arrived, so it commits. Starting an ongoing action
in a slot already in flight ends the occupant with `'commit'`.

The `dispatcher` dep (`{ cancelAll(reason) }`, sourced by `<SceneCanvas>` and `<CanvasView>`) is how an action
ends every gesture; it exposes nothing else of the dispatcher.

## Hand-off

`onMove` returning `'pass'` from a pointer drag hands the drag on:

1. The passing handle ends with `'cancel'`.
2. The press that opened the drag is ranked again, under the keymap pass it was first routed by, and walked
   skipping every action that has passed this drag. The ranking is traced as a record of its own.
3. The candidate that takes it starts as if it had won the press, is given the trail drawn so far, and then hears
   the move that passed.
4. If that handle passes too, the loop repeats; each pass skips one more action, so it ends. With no taker the
   drag is over. A drag never returns to an action that passed it.

The drag is not passed on when the passing handle's `onEnd` ended every gesture or opened a drag of its own in the
same slot. **The empty handle at `start` is the same decision made at the press,** before anything is in flight:
the walk moves to the next candidate with nothing to cancel. Prefer it when the press alone settles the question,
and `'pass'` when only the drag's direction or distance does.

## `kind` and chrome rules

`Dispatcher.getActiveAction()` returns `{ kind, id }` for the gesture begun last: its handle's `kind` and its
gesture id, `null`s with nothing in flight. Core puts it in each view's `RuleCtx` as `action`, read when a rule is
evaluated, from that view's own dispatcher, so the paint gate and the dispatcher's eligibility filter see the same
answer.

| Selector | Holds when |
|---|---|
| `{ gesturing: true }` (core's `gesturing` condition) | `action.kind` is not `null`. |
| `{ actionIs: kind }` (`actionIs(kind)`) | `action.kind` equals `kind`. |

- **A handle with no `kind` is invisible to chrome**: `gesturing` is false while it runs, so handles hidden "while
  gesturing" stay up. The kit's defaults hide the resize and rotation handles under `{ not: { gesturing: true } }`,
  show snap guides under `{ gesturing: true }`, and show `'action.marquee'`, `'action.lasso'`, and
  `'action.move-ghosts'` under `actionIs` `'marquee'`, `'lasso'`, and `'move'`.
- **Only the newest gesture counts.** With two in flight, the one begun last answers, even when it has no `kind`
  and an older one does.
- A handle held by its drag threshold reports no `kind` until `start` returns.

## Driving one from a control { .react }

`useOngoingAction(actionId)` returns an `OngoingAction<P>`, the handle a color picker, slider, or swatch drives an
ongoing action through, the way a drag drives one through a gesture. It goes through the nearest registry's
`begin` ([§5.3](03-actions.md#the-actions-registry)), which reaches `Dispatcher.beginUiOngoing`
([§5.6](06-the-dispatcher.md#dispatcher)). Its params are typed by `actionId` as `begin`'s are.

| `OngoingAction` member | Does |
|---|---|
| `input(params?): boolean` | Opens the action on the first call and moves it on every later one: the live preview. Returns whether an edit is open after the call, `false` when no action is reachable or it refused to open. |
| `commit(params?)` | Moves to `params`, if given, and ends the edit as one undoable edit. With nothing open, a commit with params is a whole edit on its own (a click on a swatch). |
| `cancel()` | Ends an open edit without keeping it. |

Use `input()` followed by `commit()` for a whole edit without parameters.

- The returned object is stable for the component's life. All three do nothing when no action is reachable, so a
  control renders the same with or without a canvas in scope.
- An edit the dispatcher ended first (a tool switch, Escape, another control committing the same action) counts
  as not open: the next `input` opens a new one.
- An edit left open when the control unmounts, or when `actionId` or the actions registry in scope changes, is
  committed. On unmount that happens a microtask later, so StrictMode's rehearsal unmount does not end an edit opened in an effect.
- A UI-driven start's `ctx.params` is set, even to `{}`: that is what marks it UI-driven. Its params arrive both
  there and in `opts.params`; each update arrives on `onMove`'s `ctx.params`.

## Holds as ongoing actions

`holdPreview(action)` wraps an immediate action as an ongoing one under the id `holdPreviewId(action.id)`
(`<id>.hold`), for a `held(…)` key binding: the press shows the action's `preview`, the release runs it if its
`eligible` rule and `enabled` still allow, and a cancel takes the preview down and runs nothing. It requires,
gates, and labels as `action` does. An action with no `preview` shows nothing and still runs on release; one whose
invoker is not immediate is not run. Registered, the hold follows whatever the registry resolves for `action.id`:
its replacement, tunings, and mute.

## Drags outside the dispatcher

Two routing helpers run a pointer drag on a DOM element with no dispatcher, action, or handle. Both sit on a
pointer session, which owns capture, missed-release and lost-capture recovery, and teardown.

| Helper | Signature | Use |
|---|---|---|
| `useHandleDrag` | `useHandleDrag<T>(opts: UseHandleDragOptions<T>): { onPointerDown }` | An SVG or HTML handle reporting points local to a rect element. React. |
| `startThresholdDrag` | `startThresholdDrag(e: React.PointerEvent, opts: ThresholdDragOptions): ThresholdDragHandle` | A press that stays a click until it travels far enough. |

| `UseHandleDragOptions` | Default | Meaning |
|---|---|---|
| `onMove(p, e)` | required | Every move, local to the rect element. |
| `onStart(p, e)` | none | The press, in the same space. |
| `onEnd({ point, moved, event })` | none | The release only. `moved` is false when the point never left the press point. |
| `onCancel(reason)` | none | An end without a release: `'pointercancel'`, `'lostcapture'`, `'aborted'` (unmount), `'blur'`, `'missedrelease'`, `'superseded'`, or `'escape'`. |
| `escape` | `true` | Escape cancels, reported as `onCancel('escape')`. |
| `getRect(target)` | the target's owning `<svg>`, else the target | Whose content box is the local space. Measured once at the press; a scroll of an ancestor still moves it. |

A secondary press, or a second press while a drag is live, is ignored.

| `ThresholdDragOptions` | Default | Meaning |
|---|---|---|
| `threshold` | `DRAG_THRESHOLD_PX` | CSS pixels that make the press a drag. |
| `origin` | `e.currentTarget` | Element the session opens on. A list passes its container, since a grabbed row unmounting drops capture. |
| `captureAt` | `'press'` | Or `'threshold'`, so a click below it lands on what was pressed. |
| `onStart(e)` | none | The press became a drag. A throw ends it as a cancel and is rethrown. |
| `onMove(e)`, `onEnd(e)` | required | Moves once a drag; the release of a drag. |
| `onClick(e)` | none | Released below the threshold. |
| `onCancel()` | none | Ended without a release, Escape during the drag included. |
| `missedRelease` | `'cancel'` | What a release the document never saw means before the press is a drag; `'click'` reports a click. |

`ThresholdDragHandle` is `{ isDragging(), cancel() }`. Escape before the threshold passes on to whatever else
wants it.

## Read from

`packages/routing/src/interactions/actions/`: `invoker.ts`, `overlay.ts`, `useOngoingAction.ts`, `handleWith.ts`,
`showPreview.ts`, `holdPreview.ts`, `bindingOpts.ts`, `tuning.ts`, and `lastOperation.ts` (the `replay` keeper);
`packages/routing/src/interactions/dispatcher/`: `startGesture.ts`, `gestureRun.ts`, `handOff.ts`, `deferredStart.ts`,
`inFlightGestures.ts`, `uiOngoing.ts`, `invocationCtx.ts` (`uiInvocationCtx`, `endingCtx`),
`dispatcherApi.ts`, `dispatcher.ts`, `attachInput.ts`, and `channels/pointer.ts`;
`packages/routing/src/interactions/pointerSession/pointerSession.ts`; `packages/routing/src/interactions/handleDrag/handleDrag.ts`;
`packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts`; `packages/routing/src/eligibility/rule.ts` and
`ruleCtx.ts`; `packages/routing/src/index.ts` and `react.ts`; `packages/gestures/src/recognizer/pointerRecognizer.ts`
(`cancel`); `packages/core/src/canvas/previews/publishPreviews.ts`, `gestureBounds.ts`, `useViewHelpers.ts`,
`useViewDispatcher.ts`, and `SceneCanvas/`: `usePreviewGhostLayer.ts`, `useDispatcherOverlayLayer.ts`,
`dispatcherGestureBounds.ts`, `useCanvasDispatcher.ts`, `useSceneChrome.ts`, and `useSceneCanvasLayers.ts`;
`packages/core/src/canvas/deps/dispatcher.ts`; `packages/core/src/interactions/actions/`: `defaults/cancelAll.ts`,
`resolvePreviews.ts`, `resolveOverlays.ts`, and `runLifecycle.ts`; `packages/core/src/domains/chrome-caps/useChromeCaps.ts`,
`conditions.ts`, and `defaults.ts`; `packages/core/src/barrel/routing.ts`, `canvas.ts`, `renderer.ts`, and
`editingSeams.ts`; `packages/editing/src/actions/move/action.ts`, for the commit rule only (2026-12-12).

Not yet covered here, and still to be read from the source: the departure ghost layer
(`useDepartureGhostLayer.ts`), which draws nodes `<SceneCanvas poseTransition exit>` removed and belongs with pose
transitions rather than gestures; edge panning's use of `autoPan` (`useEdgePan.ts`); `handleWith`, the routing-private
wrapper tunings and the last-operation keeper put around a handle; and how
`InvocationCtx.drag` is built from gesture facts (`gestureFacts.ts`).
