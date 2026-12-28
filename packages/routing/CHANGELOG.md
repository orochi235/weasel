# @weasel-js/routing

## 2.1.0

### Minor Changes

- bc35378: `actionScopeOf(registry)`, from `@weasel-js/routing/react`, gives the deps and `eligible` answer an action gets in the scope the registry runs it from, so chrome listing actions asks them as `trigger` does.
  
  <!-- entry: api -->
- a7e7688: `ActionsRegistry.outer` is the registry of the scope a registry sits in, or `null` at a root.
  
  <!-- entry: api -->
- 3ee2605: A second `begin` of an ongoing action is asked whether the action is available after its first handle commits, and returns `null` when that commit leaves it unavailable. `Dispatcher.beginUiOngoing` takes an optional `admit` callback, asked at that point.
  
  <!-- entry: fix api -->
- 3dc80cc: ActionsRegistry.begin from a nested scope starts the action that scope resolves, even through an outer scope's dispatcher.
  
  `Dispatcher.beginUiOngoing` takes the descriptor to start as an optional fourth argument.
  
  <!-- entry: fix api -->
- 4ca5c5f: `CancelAllOptions`, the options `Dispatcher.cancelAll` takes, is exported by name.
  
  <!-- entry: api -->
- baa213e: `contentBoxOf(el)` measures the box inside an element's border and padding, where a canvas's buffer is stretched and an `<svg>` draws.
  
  It returns a `LayoutBox` like `layoutBoxOf`, which still measures the border box; map points on a canvas through `contentBoxOf`.
  
  <!-- entry: api -->
- bd9aef0: `useGestureDispatcher` takes `presses: 'resolved'`, which leaves a primary press no binding would run to the element it landed on, uncaptured, so its click still reaches it.
  
  <!-- entry: api -->
- 94d162d: `useGestureDispatcher` takes `wheelFirst`, asked per wheel, to take a wheel that lands in a nested dispatcher surface first.
  
  <!-- entry: api -->
- a2e9909: A double-click carries its press point, as a click does: `pressX` and `pressY` on the event, and `press` in an immediate action's params.
  
  <!-- entry: api -->
- 280658c: An Escape that cancels a gesture in flight leaves a tapped keymap open, so a second Escape closes it.
  
  `KeymapStack` gains `spent()`, which the dispatcher calls when a gesture takes a keystroke ahead of the keymaps: the keystroke is spent and no level closes.
  
  <!-- entry: fix api -->
- 8e28a3d: `findScopedConflicts(scopes)` is exported: the route conflicts a canvas's tool scopes can meet, without `reportRouteConflicts`'s warnings.
  
  <!-- entry: api -->
- c576765: The debug overlay draws a hitbox recorded as a path. `HitShape`'s path variant now holds a world-space geom `Path`, `{ kind: 'path', path }`, in place of a `Path2D`, so the overlay can map it to the screen and a hit test can read it with `pathContainsPoint`.
  
  <!-- entry: fix api -->
- d569941: A holdPreview hold asks its action's `enabled` in the view its key was pressed in, and with no point, as the dispatcher does.
  
  `checkEnabled` takes a view id as an optional fifth argument.
  
  <!-- entry: fix api -->
- 8fc6ed9: Releasing a tool held through `ToolsApi.engageHotkey` or on its key removes that hold alone, not a later hold of the same tool.
  
  `ActiveToolContextValue.pushHotkey` now returns a function releasing the hold it made; an object implementing the interface by hand, such as a test double, returns one too.
  
  <!-- entry: fix api -->
- 311eef2: A hover-only dispatcher hears hovers over a nested dispatcher surface with `channels: { pointer: false, hover: 'through' }`.
  
  <!-- entry: new api -->
- 3b20bd6: The HUD, the loupe and its ring take their clicks and drags under any tool, the eyedropper and the hand included.
  
  A layer hit can say it floats over the canvas with `LayerHit.floats` (carried to `AffordanceHit.floats`), and
  `THROUGH_CHROME` no longer reaches through such a hit; the HUD's hits float.
  
  <!-- entry: fix api -->
- 8074684: `bindAction`, `trigger`, `preview`, and `begin` given one of several known action ids require params that every one of those ids takes. `EveryActionParams<Id>` names those params.
  
  <!-- entry: fix api -->
- 13673c3: `keymapActionShortcuts` gives the keys a keymap binds to one action or variant, so a variant's menu row shows only its own key.
  
  `keymapShortcuts` lists every variant's keys under the action's id; a menu row for one variant reads this instead:
  
  ```ts
  keymapActionShortcuts(loupe, flip, { axis: 'x' }); // [Loupe ▸ H]
  ```
  
  <!-- entry: api -->
- 3687f34: `MenuSources.begin` opens an ongoing action for a menu, as the actions registry's `begin` does. A change in its settings submenu opens it there and commits at once. Without it, the change goes to `trigger`, which never runs an ongoing action.
  
  ```ts
  createMenuHost({ ...sources, begin: (id, params) => registry.begin(id, params) });
  ```
  
  <!-- entry: api -->
- a821104: A carry or a `useDragHandle` drag whose release the page never saw drops nothing, and a `startThresholdDrag` press below its threshold no longer reports it as a click; each cancels instead.
  
  `openPointerSession` takes `missedRelease: 'cancel'` (or a function answering at that moment) to make the same choice, reported as the cancel reason `'missedrelease'`; the default, `'end'`, is unchanged.
  
  <!-- entry: fix api behavior -->
- 498a0aa: `OngoingAction.input`, the handle `useOngoingAction` returns, says whether an edit is open after the call: `false` when no action is reachable or the action refused to open.
  
  ```ts
  const edit = useOngoingAction('stroke.width');
  if (edit.input({ width })) drawDraft(width);
  ```
  
  <!-- entry: api -->
- a2a53ee: A drag from `useHandleDrag`, `startThresholdDrag` or `openPointerSession` cancels when the window loses focus, as a carry and the dispatcher's drags already did, instead of committing wherever the pointer comes back.
  
  The session reports it as the new cancel reason `'blur'`; `openPointerSession(…, { blur: false })` keeps a session open across a blur.
  
  <!-- entry: fix api behavior -->
- 2de1f8c: `openPointerSession` and `useHandleDrag` now cancel a drag on Escape by default, reported as `'escape'`.
  
  Pass `escape: false` for a drag whose owner reads Escape itself:
  
  ```ts
  openPointerSession(el, down, callbacks, { escape: false });
  useHandleDrag({ onMove, escape: false });
  ```
  
  <!-- entry: rank=10 behavior -->
- 6e1ed1e: A press on a control inside an open shadow root is left to the control, not taken by the row or canvas around it.
  
  The canvas, tree and list rows, reorder lists, floating panels and the pref schema preview read the press through `pressedElementOf(e)`, since `e.target` names the shadow host, and `isInControlWithin` walks across open shadow roots.
  
  <!-- entry: rank=-5 fix -->
- 985a9d3: `browserReservedChord` reports the tab and app switcher chords (Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+PageUp and PageDown, Cmd+Tab and Cmd+Alt+arrows on macOS, Alt+Tab elsewhere) and the Ctrl+Cmd chords macOS takes.
  
  A `ReservedChord` can now name the Ctrl key itself with `ctrl`, and `platform: 'apple'` marks a chord taken only on Apple platforms.
  
  <!-- entry: fix api -->
- dd17172: `Dispatcher.resolveOnly` names the binding that would fire, as `binding`, beside its action.
  
  <!-- entry: api -->
- 47cccb4: A route-conflict warning prints the phase its bindings were written with, so `[pen:engaged]` and `[*:engaged]` no longer read as `[engaged]`. `Conflict.phaseAtoms` carries that phase.
  
  <!-- entry: fix api -->
- f46b9a1: `startCarry` takes a `slop`: until the pointer moves that far from the press, the carry comes over no surface, and a release within it drops nothing.
  
  <!-- entry: api -->
- 882a157: `createWheelSteps` counts wheel turns as whole steps, one per mouse-wheel notch and one per 60 px of a trackpad's travel, as tool option sizes step.
  
  ```ts
  const wheelSteps = createWheelSteps<object>();
  const steps = wheelSteps(session, event.deltaY); // signed as the delta is
  ```
  
  <!-- entry: api -->
- 73dc93e: `describeGesture(spec)` words a gesture as a keymap hint does, as in `Shift-click` and `Scroll up`. Use it to list bindings outside a hint.
  
  <!-- entry: api -->
- 99b792a: `fieldChord(e)` says whether a keystroke typed in a text field is one the gesture dispatcher still offers to `inFields` bindings: a Ctrl or Cmd chord, or a function key. gestures exports it beside `typedWithAltGraph`, which moves there from routing, and routing re-exports `fieldChord`.
  
  <!-- entry: api -->
- 897383e: A last-operation panel change to a tool's run is kept in that tool's options, even after a later run of the same action by another tool or a refresh of the tool definitions.
  
  `ActionTuning` takes `bindKeep()`, called as the panel takes a run: the `keep` that run's later changes go to, or `null` to keep nothing of it.
  
  <!-- entry: fix api -->
- 967f70e: An immediate action run by a key's autorepeat gets `repeat: true` in its params (`ImmediateParams.repeat`). A toggle reads it to run once per press.
  
  <!-- entry: api -->
- 3e18794: `modeDefaultToReturnTo(deps)` names the tool `returnToModeDefault` would switch to.
  
  It makes no change, and is null when `returnToModeDefault` would do nothing, for an action's `enabled` to ask.
  
  <!-- entry: api -->
- c78ef51: `createModeMachineShortcuts(machine, { target })` binds a mode machine's declared mode keys as a contribution.
  
  It binds every key that leaves a mode, and each entry key on the target `target(id)` names: a node id, `null` to enter with no target, or `undefined` to let the key fall through. Entry keys work from normal mode only. Core re-exports it beside `createModeShortcutsContribution`.
  
  <!-- entry: api -->
- 9cda601: Editing one nested field of an action's settings in a menu keeps the rest of what the variant supplies at that key: changing `stroke.width` on a variant carrying `{ stroke: { cap: 'round', width: 2 } }` runs it with `{ stroke: { cap: 'round', width: 3 } }`.
  
  `actionSettingsParams` takes the params the entry already carries as an optional fourth argument and merges the change into them.
  
  <!-- entry: fix api -->
- f23162a: The shortcut sheet shows a tool's keys, such as a brush's grow and shrink, as `bindingOverrides` rebinds or unbinds them.
  
  `describeShortcuts` takes the overrides in force as `overrides`.
  
  <!-- entry: fix api -->
- 35d7c1c: `startThresholdDrag` takes `missedRelease: 'click'` to report a press below its threshold whose release the page never saw as a click; `useReorderDragList` passes it, so such a press still reports its row.
  
  <!-- entry: api fix -->
- 32918d6: A tool held on its key in a mode that leaves it out no longer takes over the options panel, the `[` and `]` size steps, or the tuning of the active tool's action: options follow the tool input routes to.
  
  `tuneToolOptions` and `useToolOptionTunings` take that tool as a new optional last argument (`ToolsApi.routed`).
  
  <!-- entry: fix api -->
- a44ebc0: `ctx.screen` on a wheel or a trackpad pinch is the pointer in client pixels, as on every other input, rather than its canvas-local point.
  
  `WheelEvent` and `PinchEvent` take an optional `screen`, the client point; the dispatcher fills it, and `clientX`/`clientY` stay canvas-local.
  
  <!-- entry: fix api -->

### Patch Changes

- 8397c59: Unmounting an `<ActionsProvider>` ends the last operation run under it, which stops watching a history that outlives the provider.
  
  <!-- entry: fix -->
- 046ad24: Adjusting a command in the last-operation panel reruns it at the params its first run resolved, not at what a tuning gives now.
  
  <!-- entry: fix -->
- 88c228a: An adjustment kept by a tool's tuning no longer also becomes the action's session params, which surfaced once that tuning left.
  
  <!-- entry: fix -->
- 811538f: A character typed with AltGr in a text field reaches the field, not a Ctrl+Alt binding declaring `inFields`. On a German layout this is `@`, for one.
  
  <!-- entry: fix -->
- c485cfe: A Ctrl+Alt `over` shortcut hears an AltGr character typed over its canvas while another canvas holds the keys. That holds though a keymap is open on the first canvas.
  
  <!-- entry: fix -->
- 86209b8: `typedWithAltGraph` reads Ctrl+Alt on a number key that reports its own letter, such as French AZERTY's é on the 2 key, as a shortcut rather than typed text.
  
  <!-- entry: fix -->
- 9115654: A binding override that is not a route warns once in development, rather than again on every change to the actions tree.
  
  <!-- entry: fix -->
- 6b596e9: The hover cursor reads every modifier as released once the window loses focus, so a cursor for Shift or Alt no longer sticks after the key is let go in another window.
  
  <!-- entry: fix -->
- 6b596e9: A hover-only surface shows its idle cursor again when a window blur lets go of a button held over it, without waiting for the pointer to move.
  
  <!-- entry: fix -->
- baa213e: A pointer on a canvas with a border or padding lands on the pixel under it, in every client-to-canvas mapping and readback.
  
  `clientToCanvas`, `canvasToClient`, `dragPointOf`, `<SceneCanvas>`'s `clientToWorld`, `useHandleDrag` and `useElementSize` now measure an element's content box, inside its border and padding, where they measured its border box. Code that offset these results by a border or padding of its own should drop that offset.
  
  <!-- entry: rank=5 fix behavior -->
- ba8d7c3: A cancel-all ends each gesture in flight once, even when a gesture's unsubscribe cancels everything again.
  
  <!-- entry: fix -->
- d5cb06c: A canceled drag hands its `onEnd` the point it last reached, with its `drag` start, delta and trail.
  
  <!-- entry: fix -->
- 5fd2d09: `<SceneCanvas toolOptionValues>` stays the store a canvas's tools read after a child publishing its own with `useToolOptionValues` remounts.
  
  The child's store is used only when the canvas is given none.
  
  <!-- entry: fix -->
- 93eccb6: A canvas in an iframe or a popout window hears keys, keyups, pastes, and focus loss on that window, so a held key ends on its release.
  
  <!-- entry: fix -->
- 4624ff8: A canvas dispatcher leaves a press to an item's own drag when that item sits in a shadow root inside the canvas, as it already did for an item in the canvas's own tree.
  
  <!-- entry: fix -->
- f79f779: Removing the last canvas on a registry hands its keys back even while an app-wide dispatcher with no canvas stays mounted on that registry, so a `yieldKeys` dispatcher hears keys again.
  
  <!-- entry: fix -->
- f858800: `captureKey` records a character typed with AltGr, such as `@` on a German layout, without AltGr's Ctrl and Alt. The binding then matches inside an open keymap.
  
  <!-- entry: rank=0 fix -->
- b0c456e: `captureGesture` keeps a click waiting for a double click when Escape comes in the window. It resolves to that click, as for any other key, rather than `null`.
  
  <!-- entry: rank=-5 fix -->
- 6233580: `captureGesture` resolves to a click when a drag or a context menu follows it inside the double-click window, as it already did for a key.
  
  <!-- entry: fix -->
- 2325859: `captureGesture` settles a drag on the release of the pointer that made it, not when another pointer comes up or is canceled.
  
  <!-- entry: fix -->
- bb7f5c5: `captureGesture` resolves to the first of two clicks made too far apart to count as a double click, rather than the second.
  
  <!-- entry: fix -->
- 95f36a7: `captureKey` waits past the autorepeat of a key held before capture began. Holding Enter on a Record button no longer records Enter.
  
  <!-- entry: rank=0 fix -->
- 26174dc: `captureKey` records a chord by the key bindings match it on. Option+E on a Mac records Alt+E rather than `Dead`, and Ctrl+я on a Russian layout records Ctrl+Z.
  
  <!-- entry: rank=0 fix -->
- bf7a63d: `captureGesture` records a right-button drag on macOS and Linux, where the browser opens its menu at the press, instead of settling on a context menu.
  
  <!-- entry: fix -->
- dab0c2f: `captureKey` waits past a dead key and a keystroke an IME is composing. It no longer records a binding for the key `Dead` or `Process`.
  
  <!-- entry: rank=0 fix -->
- 5a9f38a: A pointer dragged out of a canvas that captured it leaves the canvas as it crosses the edge. Its hover-leave runs then, and no held hover binding, hover cursor, or painted cursor follows it outside until it comes back.
  
  <!-- entry: fix -->
- 168b9ca: A pointer a surface captured stops counting as over it once it moves outside, so `over` key bindings stop hearing keys and let go.
  
  <!-- entry: fix -->
- d8a8c4c: A carry canceled by a surface during a move tells its source of no move after the cancel, and enters no surface after it.
  
  <!-- entry: fix -->
- 4624ff8: A carry over a surface inside a shadow root that sits within another surface goes to the inner surface, whichever of the two registered first.
  
  <!-- entry: fix -->
- 40de5b4: A carry reaches a dispatcher's surface inside a shadow root, which hears it come over and can take the drop.
  
  <!-- entry: fix -->
- e3725d2: A carry released outside the browser window drops on nothing, even over a surface whose element runs past the edge of the viewport.
  
  <!-- entry: fix -->
- 3ee731c: A carry over a child that overflows its surface's box reaches the surface, as a pointer event over that child would.
  
  <!-- entry: fix -->
- abfb703: A carry over light-DOM content slotted into a surface's shadow root reaches that surface, so it hears the carry and a release there drops on it.
  
  <!-- entry: fix -->
- da33fbb: A carry no longer enters a surface that the surface it just left removed, such as a panel closed by that surface's leave.
  
  <!-- entry: fix -->
- b26dcba: A carry skips surfaces in another document, such as a same-origin iframe, whose coordinates are not the page's.
  
  <!-- entry: fix -->
- 3b3f702: A carry's source hears its cancel or release even when the surface under it throws on its leave or drop, so it can take down its drag ghost.
  
  <!-- entry: fix -->
- df11d3a: A dispatcher mounted with `claimKeys` and `keyboard: false` no longer takes the page's keys from the canvas that holds them.
  
  <!-- entry: fix -->
- 59e4f64: An ongoing action started by a click, double click or right-click reads the handle it hit in `ctx.drag.affordance`.
  
  <!-- entry: fix -->
- a3f33dd: A sweep, a carry, or a pointer session on a surface inside a closed shadow root counts light-DOM content slotted into that surface as inside it.
  
  <!-- entry: fix -->
- 2c35445: A key held before Cmd went down, such as Space for the hand tool, is released when Cmd comes up. On macOS, a key released while Cmd is down sends no keyup.
  
  <!-- entry: fix -->
- e9d6d17: A keymap opened by holding its leader key closes when Cmd comes up if the leader was released while Cmd was down, instead of staying open.
  
  <!-- entry: fix -->
- 0201499: In development, `useContributions` no longer throws on a binding whose `params` hold a cyclic object or a bigint.
  
  <!-- entry: fix -->
- 0201499: The development route-conflict warning reports a binding that is updated to share another binding's predicate target.
  
  <!-- entry: fix -->
- f31c2f6: The route-conflict check reports a binding naming a physical key `code` against one naming the letter or digit that key types, such as `code: 'KeyZ'` against `key: 'z'`, which one press of Z fires both of.
  
  <!-- entry: fix -->
- ede6285: The route-conflict check flags a binding declared twice with `mod`, as it already did one declared twice with `ctrl`.
  
  <!-- entry: fix -->
- 6476bac: The route-conflict check warns when a hotkey-tier action shadows an ambient tool or action, as it did a registry tool.
  
  <!-- entry: fix -->
- 3c8bd0a: `findConflicts` reports two bindings whose phases name 29 or more channels between them, and checks them without slowing down.
  
  <!-- entry: fix -->
- c1c5b39: The route-conflict check flags two `drop`, `carry`, or `paste` bindings whose MIME globs overlap, such as `image/*` and `image/png`.
  
  <!-- entry: fix -->
- 6568d5f: `findConflicts` and `findScopedConflicts` name only bindings that all tie with each other in one conflict: a binding tying with two others that never tie with each other yields two conflicts, one for each pair.
  
  <!-- entry: fix -->
- ff1e0a6: `findConflicts` reports two bindings whose `{ kindOf }` targets wrap the same predicate function, as it does for a shared wrapper.
  
  <!-- entry: fix -->
- c3d6d7a: The route-conflict check reports a tool's own tie once when another binding joins it, naming every binding in it.
  
  <!-- entry: fix -->
- eedb0a1: The route-conflict check reports separate ties on one key as separate conflicts, such as two bindings in one view and two in another, instead of one conflict naming all four.
  
  <!-- entry: fix -->
- 87895ba: The route-conflict check warns when a hotkey-tier action takes any press a lower binding matches, not only an exact match.
  
  <!-- entry: fix -->
- ecd2f96: The route-conflict check reports every tie among bindings that share one gesture spec object, rather than only the first.
  
  <!-- entry: fix -->
- e4e6b02: The route-conflict check reads a tool sharing a gated action's id as always eligible, so its ties are reported.
  
  <!-- entry: fix -->
- 72f85e3: A drag whose pressed element was unmounted inside a detached link no longer throws when a surface asks whether the drag is held within it.
  
  <!-- entry: fix -->
- ff26c2b: When two `useContributions` callers mount together, the first one's `focused` becomes the active tool, as documented.
  
  <!-- entry: fix -->
- 691626e: A Ctrl+Alt chord on a letter reaches an `inFields` key binding on every layout, where AZERTY on Firefox for Windows read it as AltGr typing.
  
  <!-- entry: fix -->
- f0236d6: Ctrl+Alt+Space, and Ctrl+Alt on a number-pad key, dispatch as that chord where the browser reports AltGraph with a plain Ctrl+Alt (Firefox on Windows), rather than as the bare key.
  
  <!-- entry: fix -->
- 5e5440a: The hover cursor updates at the release of a press that an item inside the surface took for its own drag or click.
  
  <!-- entry: fix -->
- 47813e7: When an action's `enabled` declines one binding's params, a later binding of the same action with other params on the same input is asked and can run.
  
  <!-- entry: fix -->
- 7677c3d: A `<DepRank>` around an `<InputScope>` or a `<Yoke>` ranks the dep sources registered inside it too.
  
  <!-- entry: fix -->
- 8109259: `describeRule` joins an `{ in: [...] }` list with `|`, as in `capability:in(edits-page|edits-anchors)`, apart from an all-of array's `+`.
  
  <!-- entry: fix -->
- dbd2a72: In development, an action's deps can be logged, serialized, and compared in tests without the undeclared-dep error.
  
  <!-- entry: fix -->
- e1bf87d: `ToolsApi.disengageHotkey()` releases only holds its own `engageHotkey` made, so a tool held on its key stays held.
  
  <!-- entry: fix -->
- 3bcef0c: In a canvas with several views, an input keeps the deps and rules of the view it was routed to even when an action it reaches dispatches into another view.
  
  <!-- entry: fix -->
- faa0284: A dispatch record's `matched` lists every binding that matched in matcher order, with a binding an exclusive claim barred in its own place and before the ranking's view and context preferences, as documented.
  
  <!-- entry: fix -->
- 2de1f8c: Escape cancels a pointer drag on any gesture dispatcher, including one with no `dispatch.cancelAll` binding, and wherever focus is.
  
  <!-- entry: rank=10 fix -->
- 3a4da7f: `useGestureDispatcher` follows a `dispatcher` option that changes after mount, and cancels the old one's gestures.
  
  <!-- entry: fix -->
- 660a027: A gesture dispatcher torn down under the pointer stops painting its cursor and withdraws its trace's live prediction.
  
  <!-- entry: fix visual -->
- 2664f99: Debug logging stays off, rather than throwing, in a frame whose browser denies access to `localStorage`.
  
  <!-- entry: fix -->
- dd90579: The dispatcher asks an action whether it is enabled for a double-click at the double-click's press, where its target was classified, so a release drifting off that body no longer declines it.
  
  <!-- entry: fix -->
- 42d6f6c: A drag still ends, its action's `onEnd` called, when the host's client-to-surface mapping throws on the release; that end carries no `screenDelta`, and the error is logged.
  
  <!-- entry: fix -->
- 12715e0: A drag held by its drag threshold and canceled while its started handle subscribes no longer hears the move that crossed the threshold after its end.
  
  <!-- entry: fix -->
- 2f47363: An action's `dragThresholdPx` is measured in client pixels on a surface whose `clientToLocal` scales, so a canvas inside a CSS scale starts the drag after the distance it names.
  
  <!-- entry: fix -->
- 12715e0: A drag whose release first crosses its drag threshold still ends its action when the action throws on the move that release is heard as.
  
  <!-- entry: fix -->
- 12715e0: A drag whose release first crosses its drag threshold has the release point on the `drag.points` trail its action's move and end are handed.
  
  <!-- entry: fix -->
- 12715e0: A drag held by its drag threshold starts its action once, even when the action's `start` dispatches another move for the same pointer.
  
  <!-- entry: fix -->
- 12715e0: A drag held by its drag threshold ends, with its action canceled, when the started handle throws on `subscribe`, as a drag without a threshold does.
  
  <!-- entry: fix -->
- 5855bcb: A drag carrying text offers drop bindings the files the browser lists only in `dataTransfer.files`, so their drop preview shows.
  
  <!-- entry: fix -->
- f64af0e: A drop whose view closes while its items are still being read runs nowhere, rather than on the root view at the closed view's point.
  
  <!-- entry: fix -->
- 5855bcb: A drop carrying text keeps the files the browser lists only in `dataTransfer.files`, rather than dropping them.
  
  <!-- entry: fix -->
- fc36f80: A dropped file the browser lists with a blank type goes to the nested surface that accepts its real type, so an inner surface that takes only images no longer swallows a PDF its outer surface accepts.
  
  <!-- entry: fix -->
- ea4a417: A drop preview is asked again whenever anything its action would run with changes. It follows a drag's screen position while the view pans under it, and a modifier role a newly winning binding gives another key.
  
  <!-- entry: fix -->
- 116dc39: An OS drag's drop preview moves to the view it is over, even when that view resolves the same action and params at the same point as the one it left.
  
  <!-- entry: fix -->
- 89c2a72: An OS drag held still over the canvas redraws its drop preview when a setting its binding's params read changes, so the preview matches what the drop will do.
  
  <!-- entry: fix -->
- dd17172: An action's drop preview gets the `viewId` and modifier `roles` its drop runs with.
  
  <!-- entry: fix -->
- 5a6ed70: An OS drag crossing onto a child of the canvas keeps its drop preview and the `weasel-dropover` class, in browsers that send the leave with no related target.
  
  <!-- entry: fix -->
- 3a7a107: A drop whose files fail to read, or whose action throws while it runs, is logged as a `weasel dispatcher` error instead of surfacing as an unhandled promise rejection.
  
  <!-- entry: fix -->
- 150c07a: `useElementSize` keeps its size when `beforePaint` or the ref object changes, rather than returning 0 × 0 until it measures again.
  
  <!-- entry: fix -->
- 150c07a: `useElementSize` measures a newly mounted element before the browser paints it, so a canvas sized from it never draws a frame at 0 × 0.
  
  <!-- entry: fix -->
- 9eeda8b: Chrome at the root reads from the newest mounted canvas once a yoke's last canvas unmounts. It no longer reads from the empty yoke.
  
  <!-- entry: fix -->
- 1f12425: A drag action whose `start` cancels every gesture and returns an empty handle now spends the press, rather than the next matching action starting a drag on it.
  
  <!-- entry: fix -->
- a356a62: One Escape press cancels one drag, the one started last: with two pointer sessions or threshold drags live at once, the other keeps going.
  
  <!-- entry: fix -->
- 8cdf53b: A tuning or the last-operation panel can wrap a frozen ongoing handle without throwing a TypeError.
  
  <!-- entry: fix -->
- 0caef9f: A gesture whose start edits the history leaves one undo entry and stays in the last-operation panel.
  
  <!-- entry: fix -->
- 1c7c242: After a window blur ends a Safari trackpad pinch mid-gesture, the ctrl-wheel copies Safari still sends while that gesture runs no longer run a ctrl-wheel binding; once its gesture events stop, ctrl-wheel zooms again even if no `gestureend` arrives.
  
  <!-- entry: fix -->
- 36e6a79: A drag handed off while a keymap is open goes only to candidates its press could have gone to, never to one of the keymap's bindings that the press had passed over.
  
  <!-- entry: fix -->
- eca0ef3: `useHandleDrag` ignores a scroll between a `position: absolute` rect and its containing block, which does not move the rect, so its reported points no longer jump by that scroll.
  
  <!-- entry: fix -->
- 32db8cc: `useHandleDrag` no longer shifts a still handle's coordinates when a panel scrolls between it and its real containing block past a positioned `display: contents` wrapper.
  
  <!-- entry: fix -->
- eca0ef3: `useHandleDrag` follows a scroll of the transformed box that holds a `position: fixed` rect, so points reported during that scroll stay under the pointer.
  
  <!-- entry: fix -->
- 6ed87e1: A `useHandleDrag` handle in a fixed or sticky box reports the right point when the page scrolls mid-drag.
  
  <!-- entry: fix -->
- 4ca3c1d: `useHandleDrag` reports points that follow a scroll during the drag, so scrolling the page or a container mid-drag no longer shifts every point by the distance scrolled.
  
  <!-- entry: fix -->
- a848396: `useHandleDrag` keeps a handle inside a stuck toolbar steady under a scroll when a sticky wrapper with no inset sits between them, and counts every sticky ancestor in one scroller.
  
  <!-- entry: fix -->
- 7aa7bf3: `useHandleDrag` follows a scroll of a panel holding a fixed handle through `will-change`, `backdrop-filter`, or `container-type`. The same goes for `content-visibility`, `translate`, `rotate`, and `scale`.
  
  <!-- entry: fix -->
- 5f4f934: `useHandleDrag` reports `moved: true` when the drag ends away from the press, even if no move was seen before the release.
  
  <!-- entry: fix -->
- 31fc236: `useHandleDrag` follows a scroll mid-drag for a fixed rect held by an ancestor with `transform-style: preserve-3d` or an `offset-path`.
  
  <!-- entry: fix -->
- 00556e4: `useHandleDrag` follows a page scroll in quirks mode, where the body rather than the root element scrolls the page.
  
  <!-- entry: fix -->
- 45edc9c: `useHandleDrag` keeps a fixed handle's points steady when the page scrolls under a root element with `filter` or `backdrop-filter`, which holds no fixed box.
  
  <!-- entry: fix -->
- 6ed87e1: A `useHandleDrag` handle in a scroller shown under a CSS scale reports the right point when that scroller scrolls mid-drag.
  
  <!-- entry: fix -->
- 64141b1: `useHandleDrag` keeps a stuck sticky handle with its own `scale()` transform steady under a scroll, rather than drifting by the scale's extra.
  
  <!-- entry: fix -->
- 31ba52e: `useHandleDrag` follows a scroll outside the shadow root its rect element is in, and inside the shadow root a slotted one is shown in.
  
  <!-- entry: fix -->
- da59512: `useHandleDrag` follows the scroll a sticky ancestor sticks in, on axes the box has no inset on and until it sticks.
  
  <!-- entry: fix -->
- 3da3bea: `useHandleDrag` reports the right points for a sticky rect whose parent has `overflow: clip`, sticking it in the scroller beyond.
  
  <!-- entry: fix -->
- 198ebe0: `useHandleDrag` reports the right points for a sticky rect stuck to the page's viewport while the page scrolls mid-drag.
  
  <!-- entry: fix -->
- fe83c8b: A drag handle that passes the drag on and opens a new drag for the same pointer from its `onEnd` keeps that new drag; it is no longer replaced or fed the passed move.
  
  <!-- entry: fix -->
- 3091697: A drag handed off after the tapped keymap that routed its press has closed is offered that keymap's other drag bindings, and no other keymap's.
  
  <!-- entry: fix -->
- 3beaf1a: A drag whose passing handle calls `cancelAll` from its `onEnd` is torn down, and no longer handed on to the next drag action.
  
  <!-- entry: fix -->
- f904ab1: A listener that unsubscribes from a drag-threshold action's handle while that handle's subscription notifies it on start stays unsubscribed.
  
  <!-- entry: fix -->
- be88ae0: A held `hover` binding bound to one view hears the pointer once it moves into that view from one with no such binding.
  
  <!-- entry: fix -->
- 5702f86: A held hover binding that goes live during a press hears the moves after it. This covers a held shortcut switching to a tool that has one.
  
  <!-- entry: fix -->
- 6c51d35: Two held keys dispatched with an empty `code` hold separately, each keyed by its `key`, so releasing one no longer ends the other.
  
  <!-- entry: fix -->
- e691582: A key still held after a tool switch or cancel ended its gesture engages its key-held binding again on its next autorepeat.
  
  <!-- entry: fix -->
- 57edf5b: `heldKeySpec` throws on a key list mixing modifier and other keys, such as `['Shift', 'k']`. Such a list let Cmd+K or Ctrl+K engage the binding and block the browser's own shortcut; `buildToolOffhandBindings` throws on one too.
  
  Bind the modifier and the other keys with a spec each.
  
  <!-- entry: fix behavior -->
- 3d212e7: Holding a key bound inside a keymap held open by its leader repeats, such as an arrow key nudging, instead of acting once.
  
  <!-- entry: fix -->
- f15ef23: A key held for an `over` binding follows the pointer from view to view: it is released in the view the pointer leaves and pressed in the one it enters.
  
  <!-- entry: fix -->
- 4cfe641: Changing `useGestureDispatcher`'s `heldPointer` callback hands the held-pointer feed to the new callback and `null` to the old one, so autoscroll keeps working after the callback is replaced.
  
  <!-- entry: fix -->
- 81851f3: A drag-threshold action whose `start` cancels the dispatcher, opens a fresh drag on the same pointer, and then throws ends only its own drag, leaving the fresh one in flight.
  
  <!-- entry: fix -->
- 2d08c65: A holdPreview hold shows the label of the action now registered under its id, not the one it was made from.
  
  <!-- entry: fix -->
- d472122: A `holdPreview` hold runs nothing on release when its action's `eligible` rule no longer allows it.
  
  <!-- entry: fix -->
- 34d2ed3: Releasing a `holdPreview` key runs nothing once the held action is muted while the key is down, and runs its replacement when one is registered meanwhile.
  
  <!-- entry: fix -->
- fea6083: An action run by releasing a `holdPreview` key receives the view the key was pressed in as `params.viewId`, as a direct shortcut does.
  
  <!-- entry: fix -->
- f06631c: A `holdPreview` hold whose binding passes params as a function runs with what it returns at the release, not at the press.
  
  <!-- entry: fix -->
- 8d803e8: On a surface with views, the hover cursor shows a gesture in flight on any view, not just the one under the pointer, and updates when it ends.
  
  <!-- entry: fix -->
- eb77a8e: The canvas drops a gesture's cursor as soon as the gesture ends without a pointer release or keyup, as on a window blur or a tool switch, instead of keeping it until the pointer moves.
  
  <!-- entry: fix visual -->
- aebfad7: A hover cursor shown before the surface's `cursorSink` arrives no longer stays on the canvas once the sink takes over.
  
  <!-- entry: fix -->
- 8d803e8: After a drag no hover binding listened to, the hover-off and the next hover's `from` name where the pointer was, not where it was pressed.
  
  <!-- entry: fix -->
- aacc0b5: With two pointers over a surface, one leaving keeps the hover and cursor of the pointer still over it.
  
  <!-- entry: fix -->
- 8d803e8: The hover-off sent when the pointer leaves a surface with views goes to the view the pointer last hovered in.
  
  <!-- entry: fix -->
- 34a3d4f: A hover-leave during a press no hover binding follows names what the last hover found as its `from`. A binding for leaving that target still runs.
  
  <!-- entry: fix -->
- 8d803e8: A pointer held down and moved or released after leaving the canvas no longer brings back the hover cursor or the painted pointer outside it.
  
  <!-- entry: fix visual -->
- 1d070db: Moving the pointer from one view straight into another on the same canvas sends the first view its hover-leave, and the second view's first hover names nothing it came from.
  
  <!-- entry: fix -->
- 919ef35: A view whose hover binding last heard the pointer hears its hover-leave when a press no hover binding follows is released in another view.
  
  <!-- entry: fix -->
- 998efdf: A hover-only dispatcher shows its hover cursor again as soon as a held button is released, not at the next move. This is `channels: { pointer: false, hover: true }`.
  
  <!-- entry: fix -->
- 68701aa: A drag released in another view than it started in shows the cursor for what lies under the pointer there. The press prediction follows that view too.
  
  <!-- entry: fix -->
- f3369ab: A binding's own `viewId` or `roles` param reaches its immediate action and drop preview instead of being replaced by the dispatcher's.
  
  <!-- entry: fix -->
- 8d7f1f8: An immediate action run by a click, double-click, press, long press, or hover gets the client point, `bodyTarget`, and `bodyKind` in its params, as one run by a context menu or a carry already did.
  
  <!-- entry: fix -->
- 3452541: An immediate action runs with the params its `enabled` gate passed, and `resolveOnly` reports those same params, reading a params thunk once per input.
  
  <!-- entry: fix -->
- f3369ab: An immediate wheel or pinch action's params carry `bodyTarget` and `bodyKind`, as a click's do.
  
  <!-- entry: fix -->
- a741c01: A drag shows the cursor its action's `cursor` function gives for the params of the binding that started it, the same cursor the hover showed.
  
  <!-- entry: fix -->
- ec933af: A page-level Enter shortcut fires on a focused checkbox, radio, or switch, and a Space shortcut on a focused link.
  
  A native checkbox or radio inside a form still keeps Enter, which submits the form.
  
  <!-- entry: fix behavior -->
- b65b4ac: A page-level Space or Enter binding leaves the key to a focused file, color, or image input, which opens its picker or submits.
  
  <!-- entry: fix -->
- 91016ed: Pressing a surface two dispatchers share gives the keys to the one with its keyboard on, even when one with `keyboard: false` attached first.
  
  <!-- entry: fix -->
- 32f8ebb: On a dispatcher with its pointer and hover channels off, a key's `over` binding resolves in the view the pointer has moved into.
  
  <!-- entry: fix -->
- b51140d: A key that a cascading keymap passes on no longer runs the same action a second time through an ambient binding with the same params.
  
  <!-- entry: fix -->
- 67e79b1: A keymap close that a `KeymapStack` subscriber asks for while an input's closes apply now applies with them. It no longer waits for the next input.
  
  <!-- entry: rank=-5 fix -->
- f99789c: An open keymap closes once its entry is replaced by one that is no keymap, so ordinary keys reach their bindings again.
  
  <!-- entry: fix -->
- 1ddac59: A cascading keymap whose held binding for a key is disabled lets that key's plain press reach the bindings outside the keymap.
  
  <!-- entry: fix -->
- ec6e979: A keymap whose id is the empty string routes its bindings while it is open.
  
  <!-- entry: fix -->
- 37e0fec: A keymap held open by its leader closes when the leader comes up after a key pressed meanwhile opened another keymap above it.
  
  <!-- entry: rank=0 fix -->
- b0115cb: A keymap hint names a drag's button and a scroll's or pinch's direction: "Middle-drag", "Scroll up", "Pinch out".
  
  <!-- entry: rank=-5 fix -->
- d4a7cf3: A keymap hint names a binding by its variant when a tuning supplies the params that pick it, as a menu's chip does.
  
  <!-- entry: rank=-5 fix -->
- 13cd957: A key pressed with Cmd to close a keymap autorepeats normally the next time it is held, even when macOS sent no keyup for it.
  
  <!-- entry: fix -->
- 0c0ed8e: An open keymap keeps a press from a tool's drag only for a binding whose action is registered and eligible, so a click binding that could never run no longer blocks the drag.
  
  <!-- entry: fix -->
- fb843a6: A Ctrl or Cmd chord typed in a text field runs the page's field-enabled binding even while a keymap is open, and leaves the keymap open.
  
  <!-- entry: fix -->
- 77d3208: A dispatch record of a key routed through a cascading keymap lists the keymap's own candidates and why each did not fire, ahead of the bindings that took the key after it.
  
  <!-- entry: fix -->
- 7d1e130: A change to `gestures.keymapUnbound` applies to the next key in an open keymap, with no re-render of the canvas.
  
  <!-- entry: fix -->
- 583ef61: A held-key gesture or a keymap held open by its leader ends when the key comes up in a widget that stops its keyup.
  
  <!-- entry: fix -->
- 68bfe52: Adjusting the last operation in a branching history replaces its entry in place, rather than leaving each superseded value behind as an alternate future.
  
  <!-- entry: fix -->
- 0e44845: An ongoing action with a `params` form hands its drag to the next candidate when its handle's `onMove` returns `'pass'`.
  
  <!-- entry: fix -->
- 9d663b9: The last operation ends when the `<InputScope>` it ran in unmounts. Closing a document no longer leaves its operation in the panel to adjust against another one.
  
  <!-- entry: fix -->
- 26f8259: Adjusting a kept drag does nothing once its action is unregistered, muted, or refused. A custom `LastOperationHost` answers this through its new `admits(id, params)`.
  
  <!-- entry: fix -->
- 68efa74: A drag that commits no edit of its own is not held as the last operation when a command pushed an entry while it was down, so adjusting it can no longer undo that command.
  
  <!-- entry: fix -->
- f7e1f23: A drag whose action is enabled only at some points or in some views can be adjusted from the last-operation panel: its rerun asks `enabled` at the point, view, and carried payload the drag was pressed with.
  
  <!-- entry: fix -->
- 6286a4b: The last operation panel shows and changes a `params` form's grouped leaves where the action reads them, in its nested params.
  
  <!-- entry: fix -->
- e96fec8: A drag whose action declares `params` works when its handle is a class instance or keeps state on `this`. Adjusting it from the panel replays what the drag did.
  
  <!-- entry: fix -->
- c1ae300: Adjusting the last operation after its scope is handed a different history dismisses it, rather than undoing the old history's entry and running the action again against the new scene.
  
  <!-- entry: fix -->
- b9108ff: The last-operation panel closes when the journal its operation ran in is suspended, rather than staying up until an adjustment fails.
  
  <!-- entry: fix -->
- ee8b84b: The last-operation panel shows an adjusted value once the edit lands, even when a tuning's `keep` throws while storing it; the error is logged.
  
  <!-- entry: fix -->
- d0d0d60: A nested param a gesture's handle reports replaces only that leaf in the last-operation panel, keeping the rest of the group the binding passed.
  
  <!-- entry: fix -->
- a54d1a2: Adjusting the last operation to a value that makes no edit leaves nothing to redo, so Redo no longer brings back the value the panel just replaced.
  
  <!-- entry: fix -->
- 4d7bb30: An action's run that nothing adjusted no longer fixes its params for the session, so tool options changed after a run reach the next run.
  
  <!-- entry: fix -->
- d0d0d60: The last-operation panel holds a UI control's edit at the params its last update ran with, rather than filling what that update left out from the params the edit began with.
  
  <!-- entry: fix -->
- d0d0d60: Choosing another tool no longer dismisses the last-operation panel for an edit a sidebar or inspector control made.
  
  <!-- entry: fix -->
- 4e22380: The last-operation panel shows, and an adjust replays, the params of a UI-driven edit's last `update` rather than its first.
  
  <!-- entry: fix -->
- b609d5d: `layoutBoxOf` and `useElementSize` report a transformed element's layout size exactly, fractional pixels included, and keep it while a transform scales the element to zero.
  
  <!-- entry: fix -->
- e4dd209: Releasing a leader key that opened two keymap levels at once lets go of both, so neither stays held after the key is up.
  
  <!-- entry: fix -->
- bb4ac34: A long-press progress store replaced or removed while a press is held hears that press end, rather than keeping it pending after release.
  
  <!-- entry: fix -->
- 82c4a6e: A menu draws an `actions` leaf's actions in its `order`, with the actions it does not name after them.
  
  <!-- entry: fix -->
- ac85b8a: A menu hides or disables an alias row as the leaf it points at is hidden or disabled, by that leaf's own conditions or those of the groups it sits in.
  
  <!-- entry: fix -->
- a54361b: The development warning for a menu row that names both an action and a variant keeps only the latest names it warned about, so dynamically named actions no longer grow it through a long session.
  
  <!-- entry: fix -->
- e76b71b: In a prefs-schema menu, a field of an unset object, list, map, or union reads the defaulted value as its siblings.
  
  <!-- entry: fix -->
- 0a4a1a1: An open menu redraws when a menu of its id is defined or released while it is open, and closes when nothing of it is left.
  
  <!-- entry: fix -->
- 8322259: A list's Add and Remove menu rows check `maxItems` and `minItems` against the list as it stands when clicked, so an edit made while the menu was open can no longer push the list past its bounds.
  
  <!-- entry: fix -->
- d118a8a: A menu disables a list or map entry while its item's `enableIf` fails, keeping enabled the field of the item that condition reads.
  
  <!-- entry: fix -->
- 673a617: A list drawn in a menu reads as its schema does: cut to `maxItems`, or its default when shorter than `minItems`.
  
  <!-- entry: fix -->
- c337e60: Two contributions to one menu that declare the same key now throw when the menus merge, naming both, rather than one row silently moving to a renamed key and reading and writing a different preference.
  
  Give each contribution's rows keys of their own, or declare a shared row in one contribution only.
  
  <!-- entry: fix behavior -->
- 8c917fd: A number readout drawn in a menu writes nothing when its row is set, as every other readout row already does.
  
  <!-- entry: fix -->
- 8466b4a: A menu drawing an object leaf that holds a disabled group's or its own `enableIf` switch keeps that switch editable and the object's other fields disabled.
  
  <!-- entry: fix -->
- 67ef941: Setting a paint's color from a menu keeps the paint's other fields as they are when it is set, not as the menu opened on them.
  
  <!-- entry: fix -->
- c429751: A context menu opened from a right-click closes when the menu definitions that matched that click are unregistered, rather than staying open with rows that no longer match it.
  
  <!-- entry: fix -->
- 2024225: A menu, and an action's settings submenu, honors the `showIf` and `enableIf` on its schema's root group.
  
  <!-- entry: fix -->
- 9df77fc: A menu row for an action leaf is checked while the leaf's `activeIf` holds, falling back to the registered action's pressed state only when the leaf declares none.
  
  <!-- entry: fix -->
- c51f7f7: A menu row for an action leaf shows the leaf's own `icon` over the registered action's, on a settings submenu as well.
  
  <!-- entry: fix visual -->
- 6797283: A menu row for an action leaf shows the leaf's own `shortcut` over the registered action's.
  
  <!-- entry: fix -->
- b44d7f2: Submenus in two different inline sections of a menu get distinct row keys, so a menu renderer no longer confuses them when they share a key.
  
  <!-- entry: fix -->
- 7dfbc56: Editing two fields of an object in an action's settings submenu keeps both edits, rather than the second undoing the first.
  
  <!-- entry: fix -->
- 9324515: A union with no stored value reads in a menu as the union's default, so editing one of its fields keeps the default's other fields rather than the variant's.
  
  <!-- entry: fix -->
- 8ddae34: Choosing the variant a union already holds in a menu leaves its fields as they are.
  
  <!-- entry: fix -->
- 4526714: A menu row finds a variant of an action whose id holds a colon.
  
  A row whose key is both an action's id and another action's variant warns in dev that the action wins.
  
  <!-- entry: fix -->
- 762e90f: A menu merged from several contributions keeps each child at the key its contribution gave it, so a child keyed like a generated separator (`~sep1`) reads and writes its own preference.
  
  <!-- entry: fix -->
- bfa4453: An ongoing action bound to a `hover` or `pointerDown` spec logs its console error once, not on every move or press.
  
  <!-- entry: fix -->
- eff7169: A canvas-less dispatcher, such as `usePageActions`, ignores keys and pastes typed in a dialog that hides the rest of the page. React Aria's modals hide the page this way, with `inert` or `aria-hidden` in place of `aria-modal`.
  
  <!-- entry: fix -->
- 1ca7274: A canvas inside a shadow root whose host a dialog sets `aria-hidden` or `inert` no longer takes keys or pastes typed in that dialog.
  
  <!-- entry: fix -->
- eff7169: A non-modal dialog no longer blocks keys to a canvas only because some wrapper around the canvas is `aria-hidden` or `inert`.
  
  <!-- entry: fix -->
- eccecda: A mode's entry key does nothing inside a strict mode, so Enter in Free Transform commits the transaction rather than entering Path Edit, and C no longer leaves it for Crop.
  
  <!-- entry: fix behavior -->
- 7a2a159: A modifier pressed over a resting pointer runs `hover` bindings on the view under it, after a drag begun in another.
  
  <!-- entry: fix -->
- 7d7a4c0: A drag and the hover cursor follow Shift, Alt, Ctrl, and Cmd even when a focused widget stops the key event from bubbling.
  
  <!-- entry: fix -->
- 2d1d69c: A pinch started in one view right after a pinch in another reports its first centroid in its own view's coordinates, like the rest of its samples.
  
  <!-- entry: fix -->
- 0732adb: A two-finger gesture whose first event carries no angle reports `multiTouch.rotation` from the first angle that arrives, instead of 0 throughout.
  
  <!-- entry: fix -->
- 8c64aa9: A right-click or the menu key during a pen or touch hold, or a held secondary drag, opens its own menu and leaves the hold or drag be.
  
  <!-- entry: fix -->
- d94359d: An action that dispatches another input from inside its own run no longer leaves the actions after it with the inner input's view id, platform, or coordinate mapping.
  
  <!-- entry: fix -->
- d653ba1: A file dropped on a dispatcher surface nested in another goes to the inner surface alone, unless it binds no drop.
  
  <!-- entry: fix -->
- e1ae5cc: A yoke holding only other yokes, with no canvas anywhere beneath it, no longer hides a mounted canvas's actions and deps from chrome at the root.
  
  <!-- entry: fix -->
- 451ae80: A wheel an element inside a nested dispatcher's surface handles with `preventDefault` no longer also runs the enclosing surface's wheel binding.
  
  <!-- entry: fix -->
- 68af064: A pointer over a dispatcher surface nested inside another counts as having left the outer one. The outer surface sends no hover, shows no cursor, and stops hearing `over` key bindings there.
  
  <!-- entry: fix -->
- ca583f3: A tool held on an offhand key rebound to a modifier, such as `tool.offhand.hand` overridden to hold Shift, drags while that modifier is down.
  
  <!-- entry: fix -->
- a2205cb: A key that an open cascading keymap misses and a binding outside it handles leaves one handled record in the dispatch trace, where it left an unhandled record beside the handled one.
  
  <!-- entry: fix -->
- 2869b03: A `useOngoingAction` control that moves to another actions registry commits the edit it held in the old one and opens its next input in the new one.
  
  <!-- entry: fix -->
- 9c7cbf0: `useOngoingAction` opens the new action for input sent in the render that changed its id. The old action's open edit is committed rather than handed the new params.
  
  <!-- entry: fix -->
- 3687f34: An ongoing action carrying settings shows in menus, action bars, and the palette, its form running it as one edit. One change is one undo step.
  
  <!-- entry: fix -->
- efb56ef: When an ongoing action's start declines under one binding, a later binding of it with the same params but other options, such as its modifier roles or behaviors, gets its turn.
  
  <!-- entry: fix -->
- 215a7b5: Two tools held on keys that both have size or strength options no longer draw a dev route-conflict warning for `[`, `]`, `Shift+[`, `Shift+]`, and Shift+wheel, since only the live tool's step runs.
  
  <!-- entry: fix -->
- 2a184a7: A binding outranked by one that already fired no longer has its params thunk called, so a thunk reading state the winner changed cannot throw out of dispatch.
  
  <!-- entry: fix -->
- 2c15b71: With two dispatchers on one surface, the other's `over` bindings hear a keystroke once. A keystroke the one holding the keys declines now makes one trace record, one `enabled` call, and one refusal there.
  
  <!-- entry: fix -->
- 65e2fd0: With two pointers over a surface, a key bound `over` a view resolves where the pointer still over the surface is once the other leaves.
  
  <!-- entry: fix -->
- 02614ac: A key bound `over` a view reaches the view under the pointer, even after a long-press timer or another pointer has routed input to a different view.
  
  <!-- entry: fix -->
- 48a52dd: A key still held after a tool switch or cancel ended its `over` gesture engages that binding again when the pointer next comes over the canvas.
  
  <!-- entry: fix -->
- fba4895: A key held in a text field, on a focused control that owns it, in an open menu, or in a modal dialog no longer engages a canvas's `over` key binding when the pointer arrives.
  
  <!-- entry: fix -->
- f9d1cf2: A key whose keyup a focused widget stops from propagating no longer engages a canvas's `over` key binding each time the pointer comes over it afterward.
  
  <!-- entry: fix -->
- 4d081c6: An action binding on the `'&'` phase channel is refused from a tuning or an override, as from `defaultBinding`. `tune` throws for one; an override substituting one leaves that binding unbound with a warning.
  
  <!-- entry: fix -->
- 0e88d3b: A `keyboard: 'page'` dispatcher sharing an element with a `keyboard: 'first'` one hears a key the first declines only after the focused element's handlers, and not at all if one of them prevented it.
  
  <!-- entry: fix -->
- e7ed81c: A painted cursor a gesture switches to with the pointer still, as when a dwell elapses, is drawn at the pointer at once.
  
  <!-- entry: fix -->
- 9c8b2c8: A drag handle that cancels the dispatcher and opens a fresh drag on the same pointer from its `onMove`, then returns `'pass'`, no longer has its pass cancel the fresh drag.
  
  <!-- entry: fix -->
- cd96528: A paste the dispatcher holding the keys does not bind goes on to the other dispatchers on the same element, as a keystroke already does, so a `paste` binding on any of them fires.
  
  <!-- entry: fix -->
- 300a74a: A paste keeps a string flavor the clipboard offers with empty text, as a drop does.
  
  <!-- entry: fix -->
- 52b5884: A paste reaches another dispatcher on the same surface when the one holding the keys has its `ingest` channel off.
  
  <!-- entry: fix -->
- 300a74a: A paste keeps an admitted string flavor the clipboard offers with parameters (`application/x-widget;version=1`), under its bare name, as a drop does.
  
  <!-- entry: fix -->
- 8224a4a: A pinch whose fingers land in different views runs on the view it opened in, so either finger's moves drive it.
  
  <!-- entry: fix -->
- c9842f1: A Safari pinch that goes on after the window loses focus no longer jumps the zoom or falls through to page zoom.
  
  <!-- entry: fix -->
- 39f28e8: During a Safari trackpad pinch a dispatcher claimed, the ctrl-wheel copy Safari sends of it reaches no other wheel listener on the canvas, so a host camera listening there no longer zooms on top of the pinch action.
  
  <!-- entry: fix -->
- 68af064: A touch or pen leaving the canvas no longer releases an `over` key binding while the mouse is still over it.
  
  <!-- entry: fix -->
- 69ce6a3: A pointer session cancels, reporting `'lostcapture'`, when its handle is moved into another document, such as an iframe, mid-drag.
  
  <!-- entry: fix -->
- 9ce386e: A drag ends when its pressing button is let go while another mouse button is still held. This holds for every drag built on a pointer session.
  
  <!-- entry: fix -->
- 28c0879: The Escape that cancels a `useHandleDrag` drag opened with `escape` no longer also reaches a dialog, menu, or tooltip.
  
  <!-- entry: fix -->
- a6b68f2: `openPointerSession`'s docs say what its `onEnd` and `onCancel` see: a session already inactive, out of `heldWithin`, and with capture released.
  
  <!-- entry: fix -->
- a50281b: A pointer session that a new press on the same element supersedes no longer releases the pointer capture the new session took.
  
  <!-- entry: fix -->
- 5a55c53: A pointer session opened from a window capture-phase `pointerdown` listener stays open, instead of canceling at once as `'superseded'` by the press that opened it.
  
  <!-- entry: fix -->
- b45faba: A pointer store notifies its readers when a publisher moves the position object it published before and sets it again. The store holds a copy of what is set, so a publisher that later checks whether the store still holds its position compares against `get()` read after its `set`.
  
  <!-- entry: fix -->
- b2ac409: Predicting a carry (`resolveOnly`, `resolveAll`, `explain`) picks an ongoing action on the enter and move stages and an immediate one on the drop, as dispatching it does.
  
  <!-- entry: fix -->
- 423212d: `resolveOnly`, `resolveAll`, and `explain` predict no action for a press of a key already held, as a dispatch runs none for it.
  
  <!-- entry: fix -->
- 9907122: With a keymap open, `resolveOnly`, `resolveAll` and `explain` ask each action's `enabled` as many times as the dispatch they predict, rather than once more.
  
  <!-- entry: fix -->
- eba19a9: `resolveOnly`, `resolveAll` and `explain` no longer predict an ongoing action bound to a hover or a `pointerDown` press, which dispatch refuses as misbound; a hover predicts the action after it.
  
  <!-- entry: fix -->
- b5d0371: Releasing the first of two identical tunings or binding overrides no longer reorders the ones registered between them.
  
  <!-- entry: fix -->
- e47d83a: A dep registered inside `<DepRank>` with `{ rank: undefined }` joins at the `DepRank`'s rank, as one passing no rank does.
  
  <!-- entry: fix -->
- a7d6443: A marquee or lasso overlay clears when the dispatcher's listeners turn off or re-bind mid-drag.
  
  <!-- entry: fix -->
- b8a10b7: The dispatcher's `refused` callback no longer reports a refusal for a key that another action took past its `enabled` gate and then passed on.
  
  <!-- entry: fix -->
- 68fc045: A view removed while its gesture is still running asks for a redraw when that gesture ends, so its marquee or lasso overlay clears from the screen.
  
  <!-- entry: fix -->
- a42186a: A character typed with AltGr and still held as the pointer moves onto a canvas reaches a binding for that character, as the keystroke itself did, rather than only a Ctrl+Alt chord.
  
  <!-- entry: fix -->
- 2ff43ac: A key pressed in a text field and still held as the pointer moves onto a canvas reaches only the canvas's bindings that declare `inFields`, as the keystroke itself did.
  
  <!-- entry: fix -->
- 7aacd24: `browserReservedChord` no longer reports Option+letter menu accelerators (F, E, V, S, B, T, H, D) as reserved on a Mac.
  
  <!-- entry: fix -->
- 14ed520: `browserReservedChord` reads a binding's physical `code` exactly as keys match it, so a miscased code such as `keyr` no longer reports a conflict it cannot fire on.
  
  <!-- entry: fix -->
- 2585044: `browserReservedChord` flags Mod+Shift+P, which opens a private window in Firefox.
  
  <!-- entry: fix -->
- d9988e1: `browserReservedChord` reads a punctuation, Space or numpad digit `code` as the key it types, so `{ code: 'BracketLeft', mods: { mod: true } }` is reported as Cmd+[ on macOS.
  
  <!-- entry: fix -->
- 99abd16: `BROWSER_RESERVED_CHORDS` lists the macOS system chords a page never receives: Cmd+Shift+3, 4 and 5 (screenshots), Cmd+Space (Spotlight), Cmd+` (window cycling), and Cmd+Option+Esc (Force Quit).
  
  <!-- entry: fix -->
- dc4bf36: `browserReservedChord` flags Alt+Space, Ctrl+Space, Ctrl+Cmd+Space and Mod+Shift+Q, which the desktop or browser takes first.
  
  <!-- entry: fix -->
- 83dcc78: `browserReservedChord` names the tab-number, back and forward, function-key, and system chords browsers take. Mod+1–9, Alt+Left/Right, Cmd+[ and Cmd+], F5, F11, F12, Alt+F4, Ctrl+Shift+Esc and Ctrl+Shift+Delete are among them.
  
  <!-- entry: fix -->
- d8bbd06: `browserReservedChord` flags chords on the Windows or Super key off a Mac, such as Win+L and Win+Tab, which the desktop takes before a page.
  
  <!-- entry: fix -->
- 3c96ddd: `browserReservedChord` reports Cmd+Shift+3, 4 and 5 as reserved on a Mac when a binding names them by their shifted characters, `#`, `$` and `%`.
  
  <!-- entry: fix -->
- 7bbfee4: `resolveAll` lists the candidates an open keymap declined ahead of the ones outside it that the input goes on to.
  
  <!-- entry: fix -->
- 9907122: `resolveAll` lists the candidates, with their verdicts, of an input an open keymap passes on, such as Tab or a Cmd chord, even when none of them would fire.
  
  <!-- entry: fix -->
- 9f7c1e9: `Dispatcher.resolveAll`'s documentation says it leaves out bindings an exclusive affordance claim bars, and that `explain` lists them among its record's dropped candidates.
  
  <!-- entry: fix -->
- 4cae1e4: The `resolveAll` and `ResolvedCandidate` docs say that, by default, a candidate below the winner reads `shadowed` even when its `eligible` rule fails.
  
  <!-- entry: fix -->
- 68fc045: Dispatchers of views closed under a `views.targets` with no `subscribe` are released once their gestures end, rather than held until the surface unmounts.
  
  <!-- entry: fix perf -->
- 7a49c76: Moving several modifier roles widens a binding the same way whatever order the roles are declared in.
  
  <!-- entry: fix -->
- 2b6af27: A drag binding that admits any one of a modifier role's declared keys lets the role be held on the key a tuning moves it to, as it let the declared key be.
  
  <!-- entry: fix -->
- ef684e9: Moving a keyless modifier role onto a key no longer widens bindings that never admitted that role.
  
  <!-- entry: fix -->
- 2b6af27: Moving a modifier role to `mod` no longer lets Cmd or Ctrl be held on a binding that forbids `mod`.
  
  <!-- entry: fix -->
- a2dc5d1: A route names a literal asterisk key `Asterisk`, as it names the space bar `Space`, so a `key: '*'` binding reads back.
  
  `keyRouteName` gives the name a route writes for a key; reflection, `keySpecRoute`, `describeRoute`, and the devtools action table use it.
  
  <!-- entry: fix api -->
- d5d3e3f: The route-conflict check, given `modes`, reports two tools with `capabilities` only when some mode allows both, since routing drops a tool whose capabilities the active mode does not allow.
  
  <!-- entry: fix -->
- 121acbe: The route-conflict check no longer reports two `claimed` contributions as competing unless they claim an affordance owner in common, since each takes only input that hit its own affordances.
  
  <!-- entry: fix -->
- 4177e96: The route-conflict check reports two of one action's bindings with equal params that compete on the same key on every platform, such as bare K beside K with an optional Mod.
  
  <!-- entry: fix -->
- 8004e60: The route-conflict check reports every binding of a hotkey action that shadows one of a lower entry's, not only the first.
  
  <!-- entry: fix -->
- 5a2097d: The route-conflict check reads a tool held on a modifier key as routing does while it is held: only presses with that key down reach it, and its bindings accept the key. A hotkey action that forbids the key no longer reads as tying with it, and is reported as shadowing the tool's binding when the tool is active.
  
  <!-- entry: fix -->
- 7c7d350: The route-conflict check reports two held tools competing for one binding unless both bindings set `yields`, since either tool can be the one held last and win.
  
  <!-- entry: fix -->
- dd9359b: The route-conflict check reads a hotkey action bound to the `*` key as that key, no longer warning that it shadows every other key.
  
  <!-- entry: fix -->
- 769f807: The route-conflict check reads a binding whose action's modifier role was moved to another key as routing does, so the presses that key now lets it take count toward shadows and ties.
  
  <!-- entry: fix -->
- 2996c33: A route conflict between a binding with several keys and one with one of them names the key they share.
  
  <!-- entry: fix -->
- 8004e60: The route-conflict check reports a hotkey action shadowing a held tool's binding even when another pair of their bindings was already reported as a tie.
  
  <!-- entry: fix -->
- a76a632: The route-conflict check warns once, not twice, of a hotkey action shadowing a binding of an entry that is both focus-eligible and always on.
  
  <!-- entry: fix -->
- 69fd765: The route-conflict check reports a hotkey action shadowing a binding whose target is written in another form but hit by the same press, such as `kind:rect` over `selected-body`.
  
  <!-- entry: fix -->
- 4009610: The route-conflict check no longer says a hotkey action shadows a binding that names the view it is live in, which outranks the action there, nor an action whose `views` is empty.
  
  <!-- entry: fix -->
- a300dc5: The route-conflict check reads a tool's binding of a gated action under that action's `eligible` rule, as dispatch does.
  
  Two such bindings whose rules no mode lets hold together are no longer reported, and one ties only with other gated bindings of its tier.
  
  <!-- entry: fix -->
- dbba793: The route-conflict check reports two `drop`, `paste`, or `carry` bindings of equal rank whatever their MIME filters, as one event can pass both.
  
  <!-- entry: fix -->
- 085fca5: The route-conflict check finishes on self-referring params, and tells apart params holding different dates or other non-plain objects.
  
  <!-- entry: fix -->
- 7ed9659: The route-conflict check reports a binding naming a punctuation key's `code` against one naming the character that key types.
  
  It reads the key as a US layout does, Shift included: Shift with `BracketRight` meets `'}'`, and `BracketRight` alone meets `']'`.
  
  <!-- entry: fix -->
- fe31692: `routesForSpec` writes a binding with an empty `phase` list as `[*:*]`, a route `parseRoute` reads back.
  
  <!-- entry: fix -->
- 7e7be98: `routesForSpec` leaves out a route that would read back as a different binding, such as a click on kind `rating+shift`, which as a route reads as kind `rating` with Shift held.
  
  <!-- entry: fix -->
- c3231e3: In development, the dispatcher's once-per-owner warnings about a dead exclusive claim or a misbound ongoing action remember only the latest few hundred ids, so owners minted per instance no longer grow memory without end.
  
  <!-- entry: fix -->
- f1a31e9: The dev warnings for an action's `enabled`, `active`, or settings read that throws or runs slow remember a bounded number of action ids, so a session that keeps minting action ids no longer grows them without end.
  
  <!-- entry: fix -->
- a725bbc: A dispatcher listener that cancels every gesture while an ongoing handle subscribes no longer leaves that handle's listener attached or its owner engaged.
  
  <!-- entry: fix -->
- ce2eb22: An actions registry treats a hold that holds itself through other holds as absent, with a dev warning, so every other action still lists and runs.
  
  <!-- entry: fix -->
- cee0202: In development, a press on an exclusive affordance with a keymap open no longer warns that the claim matched no binding when a binding outside the keymap takes the press.
  
  <!-- entry: fix -->
- 1a3c3ab: Setting `weasel.debug` to `0`, `false`, `off`, or `no` now turns debug tracing off, and `weaseldraw.debug` is still read after it.
  
  <!-- entry: fix -->
- a4dbbae: A tool that repeats a key in its `keybinding` lists that key once in `declaredToolShortcuts`, as it does inside an actions scope.
  
  <!-- entry: fix -->
- eb6aab2: `useGestureDispatcher` moves its listeners to the new element when a host keeps one `canvasRef` and swaps the element it points to, as a changed `key` does.
  
  <!-- entry: fix -->
- 0bd315e: An immediate action bound to a drop gets the drop's `clientX` and `clientY` in its params, as it does for other positioned input.
  
  <!-- entry: fix -->
- caf119c: A menu row drawn for an enum readout carries the access letter its leaf declares, as boolean and string readouts do.
  
  <!-- entry: fix -->
- 55053f9: `explain` no longer reports a binding as firing when an open keymap settles the input itself, as a plain Escape closing the keymap does.
  
  <!-- entry: fix -->
- 4d8fde3: The active-tool context's `hotkeyStack` is a frozen, `readonly string[]`, so reordering it can no longer make releasing one held tool drop another. Code that changed it in place uses `pushHotkey` and `popHotkey`.
  
  <!-- entry: fix -->
- bf9bc92: A key binding declaring `inFields` also hears a function key (F1–F24) in a text field, not only a Ctrl or Cmd chord.
  
  A binding without `inFields` still leaves every key to the field.
  
  <!-- entry: behavior -->
- 1c68158: `useHandleDrag` ends with `moved: true` when a scroll under a still pointer moved the reported point.
  
  <!-- entry: fix -->
- 886559a: `useHandleDrag` reports steady points for a `position: sticky` handle whose own drag moves it.
  
  <!-- entry: fix -->
- faed744: A drag that hands itself off is given its own copy of the trail at `onEnd`, as every ending drag is, rather than the array its last `onMove` was handed.
  
  <!-- entry: fix -->
- b6a597a: Handle drags and gesture dispatchers work on elements inside a same-origin iframe.
  
  An SVG handle there measures against its owning `<svg>`, a scroll is counted at the scale its scroller is shown at, and nested surfaces and modal dialogs are found.
  
  <!-- entry: fix -->
- 25aa636: Clearing a clearable tool option in the last-operation panel clears it in the tool's option values, so the next run uses it unset, and a clearable option declared with no `default` reaches its actions.
  
  <!-- entry: fix -->
- 4f8e84b: A change in the last-operation panel writes only the setting it changed back to a tool's options, so a newer value of another setting, such as a size stepped since, is no longer put back.
  
  <!-- entry: fix -->
- 2a9686c: A dispatcher with `keyboard: false` no longer keeps its scope in the key order, so the keys go back to another scope once the last canvas listening for keys on it unmounts or turns its keyboard off.
  
  <!-- entry: fix -->
- 3999f17: An open keymap binding a double click on a body the host names only for double clicks stays open through the first click, and keeps the press from a drag, so the double click reaches it.
  
  <!-- entry: fix -->
- c926fcc: Escape with a keymap open and a gesture in flight closes the keymap when it does not cancel the gesture, even if a binding outside the keymap handled the key.
  
  <!-- entry: fix -->
- 7545bdd: A one-shot keymap that binds the context menu but not the long-press stays open through a touch hold until the context menu reaches its binding.
  
  <!-- entry: fix -->
- dfb93af: An open keymap's `over` bindings no longer run on a surface that hears a key only because the pointer is over it while another surface holds the keys.
  
  <!-- entry: fix -->
- 828e4a8: An open keymap that binds a click no longer holds back a middle-button drag, or a right-button one unless it binds the context menu: a press is kept only for what its button can become.
  
  <!-- entry: fix -->
- e5a32c3: A gesture held on a view that has since left the surface's views now requests a redraw and updates the cursor when it ends, so its overlay is cleared.
  
  <!-- entry: fix -->
- 60129bf: A canvas whose tools do not include the outgoing or incoming active tool keeps its gesture running when a shared active slot moves between other canvases' tools.
  
  <!-- entry: fix -->
- 1fd1e33: A dispatch trace's live prediction follows the pointer onto an affordance with its own cursor, and is withdrawn while a gesture is in flight.
  
  <!-- entry: fix -->
- 300a5dd: A mode entered before its default tool is registered activates that tool once it registers.
  
  <!-- entry: fix -->
- 3bec5a3: Entering a mode with a default tool and leaving it within one event restores the tool that was active before.
  
  <!-- entry: fix -->
- bb8349d: Removing `useTools`' `modes` while a mode's default tool is active restores the tool that was active before the mode, as leaving the mode does.
  
  <!-- entry: fix -->
- 4645640: A tool option inside a group of the tool's `options.prefs` reaches its actions nested (`{ tip: { size } }`), and a change to it in the last-operation panel is kept in the tool's option values.
  
  <!-- entry: fix -->
- 6baef1e: A key pressed in a text field and still held when the pointer moves onto a canvas starts only the canvas's `over` bindings that declare `inFields`, as the keydown itself would.
  
  <!-- entry: fix -->
- e587dbb: `prefsToolOptionValues` no longer keeps an entry for every owner it was ever asked about, nor a whole store snapshot per owner, so retired tools' entries can be reclaimed.
  
  <!-- entry: fix -->
- f158d03: A `<DepRank>` or `rankedDepRegistry` over a custom dep registry written as a class answers `get`, `subscribe`, `changed`, and `list` through the class's methods, rather than losing them.
  
  <!-- entry: fix -->
- 3540ff5: Replacing the `views` given to `useGestureDispatcher` redraws for the new views' dispatchers right away, rather than only after the new views next report a change.
  
  <!-- entry: fix -->
- d839555: An action run from a root's or yoke's own action list is kept as the last operation, and rerun, through the active scope's history, selection, and descriptor, as `trigger` runs it.
  
  <!-- entry: fix -->
- 6de0b1b: `useContributions`, `useOpenKeymap` and `useInnermostKeymap` render on the server instead of throwing for a missing server snapshot.
  
  <!-- entry: fix -->
- 7615d58: The gesture dispatcher sees through open shadow roots: a key typed in a menu or modal dialog inside one stays there, and a press or wheel in a surface nested inside one goes to that surface.
  
  <!-- entry: fix -->
- 8e5121b: `toolOptionsPrefs` throws for a host's `shared` default that no tool sharing the option takes as it is, such as 15 for tools taking 1–10 and 20–30, rather than accepting any value inside their combined range.
  
  <!-- entry: fix -->
- 9e36002: A shared enum option is clearable, with no default, in `toolOptionsPrefs` when any tool sharing it declares it clearable, so clearing it in that tool stays cleared.
  
  <!-- entry: fix -->
- 730f8d6: `toolOptionsPrefs` throws for a shared enum option that two tools store differently (one with an `encoding`, the other without or with another), rather than letting the prefs store discard one tool's stored values.
  
  <!-- entry: fix -->
- eb3b256: `toolOptionsPrefs` applies a host's `shared` defaults to a shared option group's leaves (`shared: { tip: { size: 12 } }`), and throws for one its leaves do not take or do not hold.
  
  <!-- entry: fix -->
- 81cc6ec: `toolOptionsPrefs` throws for a shared object option whose tools declare a field named like a presentation key (`name`, `description`, `icon`, and the like) differently, rather than keeping the first tool's field.
  
  <!-- entry: fix -->
- 3ac5327: An action bound to one key under two letter cases, such as `z` and `Z` with the same modifiers, shows one shortcut chip rather than two.
  
  <!-- entry: fix -->
- a725bbc: An ongoing handle whose `subscribe` throws is canceled, as one whose `start` throws is: the throw is logged, the press is spent, and `beginUiOngoing` returns `null`.
  
  <!-- entry: fix -->
- d723079: Turning a multi-view dispatcher off, or re-binding its listeners, while a pointer is held lets that pointer's later hover moves route to the view under it again.
  
  <!-- entry: fix -->
- 90ebe52: `toolOptionsPrefs` throws for a dotted tool id whose options would sit inside another tool's option group (`ink.brush` beside `ink`'s `brush` group) whichever tool is listed first.
  
  <!-- entry: fix -->
- b30de45: A tool option whose `minAt` or `maxAt` reads another of the tool's options reaches its actions, and steps with `[` and `]`, inside that bound.
  
  <!-- entry: fix -->
- 859db6c: `toolIdsOf`, `toolStacksOf`, and `withoutTools` throw an error naming the cycle (`"a" → "b" → "a"`) for a tool set that holds itself through another, rather than overflowing the stack.
  
  <!-- entry: fix -->
- 2083702: A tool passed to `useTools` in both `registry` and `ambient` routes input when active, even if it declares `eligibility.focus: false` itself.
  
  <!-- entry: fix -->
- 42c4272: `useTools` takes a registry passed again with the same tools in a new order, so its `registry` and the routing priority follow the new order.
  
  <!-- entry: fix -->
- 97bb8dc: An action's `enabled` predicate is told the view a registry `trigger`, `preview`, `begin`, or last-operation rerun names in its params' `viewId`, as it is told the view of routed input.
  
  <!-- entry: fix -->
- cfdcc27: The dev error for reading an undeclared dep tells you to add the dep's whole name to `requires`, rather than showing it spread into characters.
  
  <!-- entry: fix -->
- 3a87847: Canceling every gesture ends each one even when an ongoing handle's unsubscribe throws; the throw is logged.
  
  <!-- entry: fix -->
- b51c044: A dragged string item with no type is offered to drop bindings during the drag as `application/octet-stream`, the type the drop gives it, so a binding that takes it previews and shows its drop effect.
  
  <!-- entry: fix -->
- 0dc563f: A variant whose params hold a group, such as `{ paper: { w: 210, h: 297 } }`, shows the shortcut of the binding that passes the same group, compared by its values.
  
  <!-- entry: fix -->
- 9233f02: A palette titles a variant by its action's label and its own whenever the two differ only in combining marks, such as a vowel sign or an accent, and recognizes the action's label in a variant label written in either Unicode normal form.
  
  <!-- entry: fix -->
- 34fdea2: A tool size stepped by `times` moves off 0 and up from a negative value, by the option's `step` or else 1, so `]` grows a brush at size 0. An infinite size stepped back with no bound to land on goes to the largest finite number.
  
  <!-- entry: fix -->
- d0600f9: Activating another canvas under shared providers moves its deps and active tool before the shared actions registry notifies, so a subscriber reading them sees the newly active canvas.
  
  <!-- entry: fix -->
- 91016ed: A press, wheel or right-click in a nested surface with that channel off gives the keys to the canvas around it, which handles it.
  
  <!-- entry: fix behavior -->
- 53a50e8: With both Cmd keys down, releasing one no longer ends a held key binding or a held keymap leader; releasing the last one does.
  
  <!-- entry: fix -->
- 9e33ab3: When the canvas that wrote the ambient selection unmounts, the selection goes to the canvas that published most recently, even when an older canvas holds the same selection the departing one did.
  
  <!-- entry: fix -->
- 435e9be: When the canvas that last published the ambient selection unmounts, the slot shows the selection of the canvas that published before it.
  
  <!-- entry: fix -->
- 635fab5: A selection republished through `publishSelection` stays published when the canvas that first published the same ids unmounts.
  
  <!-- entry: fix -->
- 435e9be: A selection publisher that unmounts in the same render that delivers another publisher's selection leaves that selection in place.
  
  <!-- entry: fix -->
- 890a9ce: A grouped ActionSettings field triggers its action with the value nested at its path, the shape `read` returns.
  
  <!-- entry: fix -->
- 5af3ebd: A canvas two dispatchers share keeps its `weasel-dropover` class while either of them accepts an OS drag over it.
  
  <!-- entry: fix -->
- 2354abf: A dispatcher sharing a cursor sink no longer clears the cursor another one shows when it unmounts or has no cursor of its own to show.
  
  <!-- entry: fix -->
- 6138ebb: When several dispatchers listen on one element, a press runs on the first that takes it, and the others leave it, so one click or drag no longer runs two actions.
  
  <!-- entry: fix -->
- 1691d92: A tool option shared as an enum or a string keeps every value any tool naming it may write in a prefs store from `toolOptionsPrefs`.
  
  The shared enum offers every tool's options and the shared string takes the longest `maxLength`. `toolOptionsPrefs` now throws when two tools declare one shared key as different kinds.
  
  <!-- entry: fix behavior -->
- 2e15f9e: `toolOptionsPrefs` throws when a host's `shared` default is not a value the shared option takes, such as a size past every tool's maximum, instead of building a schema whose default is invalid.
  
  <!-- entry: fix behavior -->
- 4e41816: `toolOptionsPrefs` throws when two tools share an option that is not a number, an enum or a string and declare it differently, as a list with different `maxItems`, rather than cutting one tool's values to the other's bounds.
  
  <!-- entry: fix -->
- 81c3e8c: The shortcut sheet lists the held keys of an ongoing action's variants on one row per variant, each under its own label.
  
  <!-- entry: fix -->
- ecbdeae: `describeShortcuts` throws for a tool set named `other`, the id of its "Other tools" group, instead of listing every tool in no set under that set's heading.
  
  <!-- entry: fix behavior -->
- 81c3e8c: The shortcut sheet lists a key that runs an action with variants but picks none of them on a row for the action itself.
  
  <!-- entry: fix -->
- b786ceb: The shortcut sheet lists keys a tool binds to an action, such as a brush's `[` and `]` size steps, under that action's group.
  
  <!-- entry: fix -->
- a94c7c6: A shortcut sheet lists the keys a tool binds to activate or hold another tool, beside the activation and offhand actions' own.
  
  `toolShortcutsOf` takes such bindings as an optional third argument.
  
  <!-- entry: fix -->
- b16f1ac: Shortcut sheets, `actionShortcuts`, and `keymapShortcuts` list every distinct key a binding names, so `key: ['Delete', 'Backspace']` shows both.
  
  Spellings of one keycap, such as `['[', '{']`, still show once.
  
  <!-- entry: fix -->
- 721708a: Looking up an action's shortcuts no longer runs the params function of its pointer bindings, which could throw.
  
  <!-- entry: fix -->
- 6c45542: A press on light-DOM content slotted into a shadow root counts as inside the element holding the slot, so a drag it opens takes the press from a dispatcher surface there.
  
  <!-- entry: fix -->
- 7b6884b: An ongoing action whose `start` dispatches a drag on its own pointer keeps that drag in flight, and the handle `start` then returns is canceled at once rather than replacing it.
  
  <!-- entry: fix -->
- ebf5c71: A tool's `[`, `]`, and Shift+wheel steps stay live while another canvas sharing the hotkey stack holds one of its own tools on a key.
  
  <!-- entry: fix -->
- 92f7d3a: An ongoing action whose subscription cancels it and then throws is ended once, and its error is logged.
  
  <!-- entry: fix -->
- 63084a6: `swallowClick` and `swallowNextClick` stop the swallowed click reaching any other listener on the target, capture listeners added after the guard included.
  
  <!-- entry: fix -->
- 8a87d65: `swallowNextClick` swallows the click a touch release raises in a later task, holding until that click, the next press or key, or 500 ms.
  
  <!-- entry: fix -->
- 71368f9: A surface element swapped in under the same ref starts with no pending click, so one click on it is never read as the second of a double click begun on the old element.
  
  <!-- entry: fix -->
- b33dbce: A sweep declines a press whose point is not a finite number, and the press goes on to the next binding.
  
  <!-- entry: fix -->
- 86017db: A sweep finds items in its surface's own shadow root. It also finds items slotted into a surface that sits inside a shadow root.
  
  <!-- entry: fix -->
- 7002258: A sweep enters a new item when the element under the pointer is reused for it under another key, as a virtualized grid recycles its cells. An object key built afresh by each `keyOf` call still counts as the same item while its element stays.
  
  <!-- entry: fix -->
- f19d22b: A sweep whose surface sits inside a shadow root finds the items under the pointer and runs.
  
  <!-- entry: fix -->
- cc55030: A sweep reaches items its surface renders in its own shadow root, in a shadow root nested inside an item, or slotted in from light DOM.
  
  <!-- entry: fix -->
- 9af578f: A sweep enters every item between its last move and the point where the pointer is released.
  
  <!-- entry: fix -->
- 9184474: A sweep that leaves an item for a gap and comes back onto it enters that item again, as `SweepRun.enter` promises for an item swept back over.
  
  <!-- entry: fix -->
- a9a2cd3: Disabling, rebinding, or unmounting a dispatcher with the pointer over it runs its `hover(leave)` bindings, so a hover's overlay comes down.
  
  <!-- entry: fix -->
- a4ef8eb: Disabling a dispatcher or rebinding its channels ends a drag or held key still running on a view that already left `views.targets`.
  
  <!-- entry: fix -->
- 17fd22d: A drag-threshold action whose drag first crosses the threshold on the release, with no move past it before, now starts, hears the release as a move, and commits.
  
  <!-- entry: fix -->
- 30f662d: A `startThresholdDrag` whose `onStart` calls `cancel()` reports only the cancel. No `onMove` or `onEnd` follows for the event that crossed the threshold.
  
  <!-- entry: fix -->
- 7a181ff: A press on an action with a drag threshold keeps the cursor it had until the drag crosses the threshold and the action starts, so a plain click no longer flashes the action's `activeCursor`.
  
  <!-- entry: fix -->
- fb239e0: A threshold drag whose `onStart` throws ends as a cancel, calling `onCancel`, and moves or commits nothing after; the error still surfaces.
  
  <!-- entry: fix -->
- 51f9995: A threshold drag's `isDragging()` reads `false` once the drag is released or canceled.
  
  <!-- entry: fix -->
- 207ec06: `startThresholdDrag` ends a drag, not a click, on a release past the threshold that no move crossed. It calls `onStart` then `onEnd` there.
  
  <!-- entry: fix -->
- b89f426: A drag-threshold action driven by input with no `clientX`/`clientY`, such as a programmatic drag, starts at the drag's first move instead of never starting.
  
  <!-- entry: fix -->
- efbbdf7: An ongoing action whose `onMove` or `onWheel` throws has the error logged with its gesture, and the dispatcher goes on: hover and the cursor keep updating, and a wheel it threw on reaches the wheel bindings.
  
  <!-- entry: fix -->
- a65b5de: `toolGaps` no longer reports "no cursor" for a tool built without `defineTool` that sets `Tool.cursor`.
  
  <!-- entry: fix -->
- 1672e93: A route can name a tool whose id holds `:` as a channel, as in `[stencil:box:engaged]`.
  
  `defineTool` throws for an id holding `,`, `[`, `]`, or edge whitespace, which no route can name.
  
  <!-- entry: fix -->
- 3a50c17: `ToolNode.snapshot` returns the same value on each call when no node in its chain holds a tool.
  
  <!-- entry: fix -->
- 8c42317: A tool option set past its bound is kept when the clamped value equals its default, rather than ignored.
  
  <!-- entry: fix -->
- bcfcf1a: A tool reads a shared number option another tool stepped to infinity as its own bound, rather than its default.
  
  <!-- entry: fix -->
- d0474b9: `useToolOptionParams` works with a `ToolOptionValues` store written as a class whose `subscribe` uses `this`.
  
  <!-- entry: fix -->
- ee75f77: A tool hook's starting value for an option is held to the option's bounds, and one the option cannot take is ignored with a warning.
  
  <!-- entry: fix -->
- 7eaeb27: Stepping a tool option past 12 significant digits moves it by the step, rather than rounding it to 12 digits.
  
  <!-- entry: fix -->
- c0e22dc: Stepping a tool option whose value sits between grid points (`]` or `[`) always moves it the way it was asked, to the next grid point at least.
  
  <!-- entry: fix -->
- 20ed1ed: `useToolOptionValues` does nothing in a component with no dep registry above it, as documented, instead of throwing.
  
  <!-- entry: fix -->
- 457fe08: The last-operation panel writes a change into the options of the tool its run was drawn with, and into none for a run no tool was live for.
  
  <!-- entry: fix -->
- 37611c6: `toolOptionsPrefs` names the group of a dotted tool id's parent (`path` for `path.brush`) for its segment, rather than leaving it untitled.
  
  <!-- entry: fix -->
- fec653d: A shared number option in `toolOptionsPrefs` is clearable when any tool's is, and keeps a `step`, `scale` or held bound only where all agree.
  
  It takes every tool's `stops`.
  
  <!-- entry: fix -->
- 9dda4e6: `toolOptionsPrefs` places a tool listed twice, as in a registry and among the ambient tools, once instead of throwing.
  
  Two different tools of one id with different options throw saying so.
  
  <!-- entry: fix -->
- 224b810: `toolOptionsPrefs` throws for a host `shared` default whose key no tool shares, such as a misspelled `fil`, rather than dropping it.
  
  <!-- entry: fix behavior -->
- ba69d7a: A tool redefined while it is live runs its old definition's `onDeactivate`, then its new one's `onActivate`.
  
  <!-- entry: fix -->
- aa23550: A tool removed while active ends its gestures once, not a second time when the active slot later moves on.
  
  <!-- entry: fix -->
- 3879545: `ToolsApi.hotkeyEngaged` names only a held tool of its own registry, never another canvas's tool under a shared provider.
  
  <!-- entry: fix -->
- b7c23ea: Changing a `<ToolsScope>`'s `isolate`, or adding or removing a scope above it, keeps the canvases inside it mounted.
  
  <!-- entry: fix -->
- ceab712: `useScopedTools` stays with the newest canvas in a shared scope when an older canvas switches tools.
  
  <!-- entry: fix -->
- 7f9ec2e: The dispatch trace's live prediction is withdrawn as soon as a gesture starts under a resting pointer, such as a held key's.
  
  <!-- entry: fix -->
- 578bcc3: `createTraceRing` and `createDispatchTrace` throw a `RangeError` for a limit that is not a finite number of zero or more, where `NaN` or `Infinity` let the trace grow without end.
  
  <!-- entry: fix -->
- f9750c5: A dispatch trace now records a drag hand-off: the press ranked again, and the action that took the drag over the others.
  
  <!-- entry: fix -->
- a0073bc: A dispatch trace now records an input an open keymap settles without running any binding, such as Escape closing it, as `explain` already predicts it.
  
  <!-- entry: fix -->
- 05cd613: A trace ring made with a limit of zero no longer tells its subscribers about entries it threw away, and its `recording()` answers `false`.
  
  <!-- entry: fix -->
- 3affb43: An action fired by `trigger`, `begin`, `preview` or a menu row gets the deps its `requires` names, the same as when its key binding fires it.
  
  An action without `requires` used to get selection, scene, history, view, activeTool and booleansAdapter on those paths alone. One that reads any of them now declares it: `requires: ['selection']`.
  
  <!-- entry: fix behavior -->
- 068921e: `ActionsRegistry.trigger` returns `false` when the action's run throws, so a menu or palette no longer reports a failed command as done.
  
  <!-- entry: fix -->
- f8191a3: A tuning's added `form` keeps its name when the action's own `params` form has none. The last-operation panel titles the run with it rather than the action's label, and fields the own form leaves unset keep the added form's values.
  
  <!-- entry: fix -->
- ed60de1: A form a tuning adds keeps the way it is drawn, such as a tab or a fragment; only a tool-options bar is redrawn as a form in the last-operation panel.
  
  <!-- entry: fix -->
- ed60de1: A group that an action's form and a tuning's form both declare shows the fields of both in the last-operation panel, the action's own field winning where both name one.
  
  <!-- entry: fix -->
- 19d0920: Params from a tuning, the last-operation panel and a binding merge a nested group by its leaves.
  
  Passing `{ fill: { color } }` keeps the `fill.opacity` a tuning or the session gave.
  
  <!-- entry: fix behavior -->
- fc85057: A tuned action runs with the params `paramsOf` reports: a scope that reuses an earlier tuning's params object overrides the tuning between them, and a group a tuning sets to `null` stays replaced when the caller passes one, for the invoker, `enabled`, `active`, `preview`, and `cursor` alike.
  
  <!-- entry: fix -->
- 89127ff: A tuning's params reach `ctx.params` of an ongoing action begun from a control with no params, and every update of it.
  
  <!-- entry: fix -->
- df85dec: A tuning's params reach every `update` of a UI-driven edit begun with `begin`, as they reach its start.
  
  <!-- entry: fix -->
- da9ed90: A UI control's ongoing handle that a second `beginUiOngoing` for the same action commits ends with the deps it began with, not the new control's.
  
  <!-- entry: fix -->
- aeb8e1e: A UI control's ongoing handle shows its action's `activeCursor`, or its `cursor` resolved with the params it began with, as a gesture-started one does.
  
  <!-- entry: fix -->
- 1d6ba03: An ongoing action whose `start`, run from `beginUiOngoing`, begins the same action again leaves one UI handle in flight, committing the one the nested call opened.
  
  <!-- entry: fix -->
- c4c15dc: `beginUiOngoing` returns `null` without starting when committing the action's prior UI handle cancels every gesture, rather than leaving a new handle in flight after the cancel.
  
  <!-- entry: fix -->
- 39c59b7: A UI control's ongoing action whose `start` triggers `cancelAll` with `keepUi` keeps its control, as a UI handle already in flight survives that teardown.
  
  <!-- entry: fix -->
- 8a2a494: A drop no binding takes keeps its default, so the page's own drop handler still sees it.
  
  <!-- entry: fix -->
- 5330101: A surface that unmounts during a trackpad pinch it took hands the rest of that pinch to the surface around it.
  
  <!-- entry: fix -->
- ac38920: A binding to an action that was never registered warns once per action id, rather than on every input that reaches it, such as every pointer move for a hover binding.
  
  <!-- entry: fix -->
- 5186e6c: The dispatcher's memory of which unregistered action ids it has warned about is bounded, so a host that mints action ids per document no longer grows it without end.
  
  <!-- entry: fix -->
- afaeb50: A drag that an ending gesture's unsubscribe starts on the same pointer keeps its start point and hand-off history.
  
  <!-- entry: fix -->
- 1d86910: A hover-leave binding with no `target` no longer runs as the pointer moves from one view into another on a canvas. It runs when the pointer leaves the canvas, and a binding with a `target` still runs as the pointer crosses out of what it targets.
  
  <!-- entry: fix -->
- e974e91: `useCommand` accepts key bindings whose params hold an object that refers back to itself, and forwards it to the command, rather than overflowing the stack on render.
  
  <!-- entry: fix -->
- eb8dfc6: `useTools` checks that its `active` tool is in the registry when it mounts only, so a host may later pass a registry without that tool.
  
  <!-- entry: fix -->
- c0555ee: A canvas that unmounts releases the tools its `engageHotkey` held, so the next canvas does not start with one engaged.
  
  <!-- entry: fix -->
- a690072: A drag held in one view of a multi-view surface stays routed to that view, and is unpinned there on release, when the host replaces its view resolver mid-drag.
  
  <!-- entry: fix -->
- f96575a: A control driving an ongoing action on a view's dispatcher, or a swapped-in `dispatcher`, repaints from its first step.
  
  <!-- entry: fix -->
- aefed28: A Safari trackpad pinch over nested dispatcher surfaces runs on one of them from start to end: the surface that claims it keeps it, so a pinch no longer runs the outer surface's action and then the inner one's.
  
  <!-- entry: fix -->
- 94ae1eb: A Safari trackpad pinch runs every step on the view it began over, even when its focal point drifts into another view.
  
  <!-- entry: fix -->
- 94ae1eb: A wheel during a drag goes to the view running it, so its handle can claim it, not to whichever view the pointer crossed into.
  
  <!-- entry: fix -->
- 44c1fb9: An ongoing action's handle that carries only `onWheel`, `cursor`, `subscribe`, `kind`, `previewData` or `previewOpaqueIds` now stays in flight, so a held key that scrubs with the wheel or shows a mode cursor works.
  
  <!-- entry: fix -->
- 94ae1eb: A wheel or trackpad-pinch zoom in a `<CanvasView>` keeps the point under the pointer still, wherever the view sits on the canvas.
  
  The event's `clientX`/`clientY` are now in the routed view's own pixels, the space its camera anchors in; a canvas with no views still reads canvas-local.
  
  <!-- entry: fix -->
- c5e140e: A Shift+wheel resize on one canvas no longer carries into another canvas using the same tool: each set of tool option values keeps its own wheel burst.
  
  <!-- entry: fix -->
- 7adef30: Turning the Shift+wheel the other way mid-burst resizes a tool on its first event, as a fresh burst does.
  
  <!-- entry: fix -->
- dc13755: A gesture that another gesture's `onWheel` ends, through `cancelAll`, is no longer handed that wheel after its `onEnd` has run.
  
  <!-- entry: fix -->
- b50d549: A key a focused widget handled with `preventDefault` stays the widget's: holding it while the pointer moves onto a canvas no longer starts the canvas's hold for that key.
  
  <!-- entry: fix -->
- 6f70a51: A tool set cut down with `withoutTools` keeps its heading on a shortcut sheet, rather than reading "Shapes without".
  
  <!-- entry: fix -->
- b891245: A menu opened from inside a `<Yoke>` lists and runs the yoke's actions, in the member canvas last used, as the yoke's `trigger` does.
  
  <!-- entry: fix -->
- b065d6f: A `zoomAtLeast` rule fails while the host reports a zoom that is not a number, as it does when the host reports none.
  
  <!-- entry: fix -->
- Updated dependencies [ffa1c8f]
- Updated dependencies [72a19a3]
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [b4fe694]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [8d63757]
- Updated dependencies [c548ce2]
- Updated dependencies [0d047f2]
- Updated dependencies [31a3d8b]
- Updated dependencies [290f25d]
- Updated dependencies [6452970]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [a30751b]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [bd76124]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [4409b34]
- Updated dependencies [6db7ed9]
- Updated dependencies [4e3210b]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [9ff3a3e]
- Updated dependencies [fe1bbf6]
- Updated dependencies [5c2ce58]
- Updated dependencies [621d6c9]
- Updated dependencies [b3ee98e]
- Updated dependencies [29dbc06]
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
- Updated dependencies [4908451]
- Updated dependencies [53e2f67]
- Updated dependencies [46c1467]
- Updated dependencies [3c4bc97]
- Updated dependencies [d0c5a1a]
- Updated dependencies [285a0ac]
- Updated dependencies [aa72563]
- Updated dependencies [610ea19]
- Updated dependencies [5c0d3ec]
- Updated dependencies [d8aa140]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [b6bfd02]
- Updated dependencies [7abad11]
- Updated dependencies [8824371]
- Updated dependencies [c6d5510]
- Updated dependencies [bee2a8d]
- Updated dependencies [ac0af96]
- Updated dependencies [e517eed]
- Updated dependencies [833ede6]
- Updated dependencies [2b80b1c]
- Updated dependencies [f3328b8]
- Updated dependencies [abf3eaf]
- Updated dependencies [b346254]
- Updated dependencies [30b40b5]
- Updated dependencies [df82527]
- Updated dependencies [26d9acd]
- Updated dependencies [346835b]
- Updated dependencies [cdda202]
- Updated dependencies [c193288]
- Updated dependencies [f94e33b]
- Updated dependencies [1b087cb]
- Updated dependencies [13e9c2e]
- Updated dependencies [484efdc]
- Updated dependencies [09fbbb4]
- Updated dependencies [9cd7fb4]
- Updated dependencies [373d169]
- Updated dependencies [aba901e]
- Updated dependencies [cca4e1b]
- Updated dependencies [6d46564]
- Updated dependencies [48ec7b7]
- Updated dependencies [04a8af5]
- Updated dependencies [4f3bad3]
- Updated dependencies [36c02f3]
- Updated dependencies [4bfbd4f]
- Updated dependencies [fe8fa63]
- Updated dependencies [f1aa9e1]
- Updated dependencies [39d2790]
- Updated dependencies [76e2c16]
- Updated dependencies [9d0c3b1]
- Updated dependencies [05aaf5b]
- Updated dependencies [49651db]
- Updated dependencies [9f118e3]
- Updated dependencies [1764394]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [f06144c]
- Updated dependencies [ed5a9d9]
- Updated dependencies [e56adaa]
- Updated dependencies [76131cb]
- Updated dependencies [84f7050]
- Updated dependencies [1769baa]
- Updated dependencies [b1929ae]
- Updated dependencies [36b2761]
- Updated dependencies [a2e9909]
- Updated dependencies [ce4abcc]
- Updated dependencies [4e6783a]
- Updated dependencies [35b6e32]
- Updated dependencies [fe7bbd5]
- Updated dependencies [6fa569f]
- Updated dependencies [fac8426]
- Updated dependencies [e5d583a]
- Updated dependencies [e1fec2f]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [e306828]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [2e1bdf4]
- Updated dependencies [34c975f]
- Updated dependencies [20ad0f4]
- Updated dependencies [2e1bdf4]
- Updated dependencies [20ad0f4]
- Updated dependencies [7890516]
- Updated dependencies [2e1bdf4]
- Updated dependencies [b736596]
- Updated dependencies [2e1bdf4]
- Updated dependencies [0bbc3ab]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [093b3c0]
- Updated dependencies [2a8d1e7]
- Updated dependencies [0e5217a]
- Updated dependencies [566c85d]
- Updated dependencies [150089a]
- Updated dependencies [7615d58]
- Updated dependencies [b6a597a]
- Updated dependencies [3999f17]
- Updated dependencies [e883100]
- Updated dependencies [931ff94]
- Updated dependencies [7e019d2]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [290a71a]
- Updated dependencies [76886ea]
- Updated dependencies [db18382]
- Updated dependencies [2f2dfef]
- Updated dependencies [317c5a3]
- Updated dependencies [476c54b]
- Updated dependencies [97b9a4a]
- Updated dependencies [f75e50b]
- Updated dependencies [36d90dc]
- Updated dependencies [401adfc]
- Updated dependencies [d9ec1e1]
- Updated dependencies [9590d4f]
- Updated dependencies [a236133]
- Updated dependencies [91e83b7]
- Updated dependencies [68bfe52]
- Updated dependencies [7eeb8a7]
- Updated dependencies [d00660f]
- Updated dependencies [6b38162]
- Updated dependencies [a2d6162]
- Updated dependencies [700ab8e]
- Updated dependencies [ad00b08]
- Updated dependencies [48b0e97]
- Updated dependencies [4e8f765]
- Updated dependencies [ebe4344]
- Updated dependencies [5181c6a]
- Updated dependencies [0e01499]
- Updated dependencies [ba830cf]
- Updated dependencies [b7e677f]
- Updated dependencies [16fcd20]
- Updated dependencies [c7d2b8b]
- Updated dependencies [d19284b]
- Updated dependencies [639d917]
- Updated dependencies [8fd367a]
- Updated dependencies [9919504]
- Updated dependencies [5944f1c]
- Updated dependencies [dfa7e42]
- Updated dependencies [7b32ec5]
- Updated dependencies [3f14e05]
- Updated dependencies [f02578d]
- Updated dependencies [531347a]
- Updated dependencies [abbefbe]
- Updated dependencies [cc953a6]
- Updated dependencies [6ae8077]
- Updated dependencies [52fadaa]
- Updated dependencies [8069d26]
- Updated dependencies [33500c1]
- Updated dependencies [1304878]
- Updated dependencies [0783b76]
- Updated dependencies [c5b62dd]
- Updated dependencies [044daae]
- Updated dependencies [a246d5f]
- Updated dependencies [e9dfb37]
- Updated dependencies [ae113b2]
- Updated dependencies [1d86910]
- Updated dependencies [91055b6]
- Updated dependencies [26341fa]
- Updated dependencies [cad98c3]
- Updated dependencies [cb7ad80]
- Updated dependencies [801204f]
- Updated dependencies [48ccdb1]
- Updated dependencies [e285ec7]
- Updated dependencies [61f2528]
- Updated dependencies [b7ea457]
- Updated dependencies [8b6bba6]
- Updated dependencies [8e3527b]
- Updated dependencies [a76c483]
- Updated dependencies [704c0c8]
- Updated dependencies [0afaadf]
- Updated dependencies [0ecdd5b]
- Updated dependencies [1cd9e8e]
- Updated dependencies [8b3fb93]
- Updated dependencies [f7416f9]
- Updated dependencies [616974e]
- Updated dependencies [be21bde]
- Updated dependencies [475f423]
- Updated dependencies [4bddb6a]
- Updated dependencies [a2f3c59]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [a54d1a2]
- Updated dependencies [3b0d769]
- Updated dependencies [b940cc7]
- Updated dependencies [3d3edb8]
- Updated dependencies [7744250]
- Updated dependencies [d89a3d1]
- Updated dependencies [f7accd2]
- Updated dependencies [3d3edb8]
- Updated dependencies [a30fffd]
- Updated dependencies [e886470]
- Updated dependencies [e886470]
- Updated dependencies [d12920d]
- Updated dependencies [ec933af]
- Updated dependencies [b65b4ac]
- Updated dependencies [90a0780]
- Updated dependencies [ad5473e]
- Updated dependencies [fb4091b]
- Updated dependencies [fcdb1fd]
- Updated dependencies [86f1d48]
- Updated dependencies [dc3859d]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [b609d5d]
- Updated dependencies [d29661c]
- Updated dependencies [053cdee]
- Updated dependencies [15acb02]
- Updated dependencies [23c8ec1]
- Updated dependencies [9c1e57d]
- Updated dependencies [711a3dd]
- Updated dependencies [29c5220]
- Updated dependencies [c07b4e9]
- Updated dependencies [3f8aed5]
- Updated dependencies [a08986f]
- Updated dependencies [4e1c6f3]
- Updated dependencies [c1d5103]
- Updated dependencies [e089488]
- Updated dependencies [7e81d45]
- Updated dependencies [a70e847]
- Updated dependencies [4437a2d]
- Updated dependencies [5ef9eca]
- Updated dependencies [7b31e09]
- Updated dependencies [ddaddc9]
- Updated dependencies [59b4d0f]
- Updated dependencies [22596db]
- Updated dependencies [9124dc7]
- Updated dependencies [ce62c9f]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [eccecda]
- Updated dependencies [c50caf3]
- Updated dependencies [eefea04]
- Updated dependencies [c78ef51]
- Updated dependencies [c78ef51]
- Updated dependencies [34034be]
- Updated dependencies [7636f69]
- Updated dependencies [fdf9bf0]
- Updated dependencies [6314f2e]
- Updated dependencies [2afbe49]
- Updated dependencies [81a83a1]
- Updated dependencies [6259627]
- Updated dependencies [b2da06e]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [67428c7]
- Updated dependencies [18ad12d]
- Updated dependencies [4531393]
- Updated dependencies [24f2bc1]
- Updated dependencies [884adb4]
- Updated dependencies [7413d5a]
- Updated dependencies [af3ffbc]
- Updated dependencies [eeaebeb]
- Updated dependencies [b841367]
- Updated dependencies [b97f636]
- Updated dependencies [476e28f]
- Updated dependencies [2bdceae]
- Updated dependencies [5ba1220]
- Updated dependencies [595b4b3]
- Updated dependencies [324c853]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [028928e]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [b9b9dfb]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [0750caf]
- Updated dependencies [7a89e7c]
- Updated dependencies [8466b4a]
- Updated dependencies [ec447bb]
- Updated dependencies [c91fc30]
- Updated dependencies [72f5778]
- Updated dependencies [d0e93de]
- Updated dependencies [5cb0c37]
- Updated dependencies [bc2c543]
- Updated dependencies [816f139]
- Updated dependencies [c38fe9f]
- Updated dependencies [b3a99c5]
- Updated dependencies [d8b9fbd]
- Updated dependencies [93e54b8]
- Updated dependencies [31cc3ed]
- Updated dependencies [559832b]
- Updated dependencies [7a89d33]
- Updated dependencies [9a0f9f5]
- Updated dependencies [f00693b]
- Updated dependencies [7032e87]
- Updated dependencies [da7f28d]
- Updated dependencies [5fe275b]
- Updated dependencies [b6f79b9]
- Updated dependencies [448936c]
- Updated dependencies [a7138a3]
- Updated dependencies [9c64ba1]
- Updated dependencies [6a16ff7]
- Updated dependencies [28cf904]
- Updated dependencies [6f60f27]
- Updated dependencies [ceafadf]
- Updated dependencies [b859989]
- Updated dependencies [1d4c591]
- Updated dependencies [22ae261]
- Updated dependencies [e0442f9]
- Updated dependencies [8199441]
- Updated dependencies [7043d95]
- Updated dependencies [dcb8e73]
- Updated dependencies [f7f83ed]
- Updated dependencies [83c813c]
- Updated dependencies [2047256]
- Updated dependencies [e315ad7]
- Updated dependencies [d05fc2e]
- Updated dependencies [6cc9adf]
- Updated dependencies [5b37029]
- Updated dependencies [59d65b8]
- Updated dependencies [6b22a97]
- Updated dependencies [e7c1475]
- Updated dependencies [4020ef0]
- Updated dependencies [98f566f]
- Updated dependencies [e78bc09]
- Updated dependencies [2f41a72]
- Updated dependencies [e245e8c]
- Updated dependencies [d7c9dcd]
- Updated dependencies [88f93fa]
- Updated dependencies [69c09b7]
- Updated dependencies [02a2376]
- Updated dependencies [104d5e9]
- Updated dependencies [5b1f4b4]
- Updated dependencies [dbc4b2e]
- Updated dependencies [80fcc86]
- Updated dependencies [b5c0034]
- Updated dependencies [78f5094]
- Updated dependencies [4767214]
- Updated dependencies [2e40a39]
- Updated dependencies [42781b6]
- Updated dependencies [5fc12ae]
- Updated dependencies [bad773c]
- Updated dependencies [0dbfda2]
- Updated dependencies [1bee2a8]
- Updated dependencies [e74e060]
- Updated dependencies [ebff051]
- Updated dependencies [724529e]
- Updated dependencies [ee76792]
- Updated dependencies [528eb65]
- Updated dependencies [459917e]
- Updated dependencies [fcdd932]
- Updated dependencies [133c8ae]
- Updated dependencies [a6f504a]
- Updated dependencies [f75201f]
- Updated dependencies [b13b028]
- Updated dependencies [4b6cde3]
- Updated dependencies [24c5451]
- Updated dependencies [2ed7a07]
- Updated dependencies [cc51145]
- Updated dependencies [6e1ed1e]
- Updated dependencies [084e5d4]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [6c93143]
- Updated dependencies [b779df7]
- Updated dependencies [1191132]
- Updated dependencies [cc32dcd]
- Updated dependencies [7d31830]
- Updated dependencies [f16d8f5]
- Updated dependencies [cdc4940]
- Updated dependencies [1191132]
- Updated dependencies [910e1df]
- Updated dependencies [1191132]
- Updated dependencies [6c93143]
- Updated dependencies [1191132]
- Updated dependencies [8e20368]
- Updated dependencies [a341702]
- Updated dependencies [4e31b07]
- Updated dependencies [db7d8b3]
- Updated dependencies [e2e1f08]
- Updated dependencies [b3ea49b]
- Updated dependencies [7b1cc95]
- Updated dependencies [da80f9c]
- Updated dependencies [1202cc6]
- Updated dependencies [81cd8a4]
- Updated dependencies [cc40cf2]
- Updated dependencies [6c93143]
- Updated dependencies [e542335]
- Updated dependencies [2bae56a]
- Updated dependencies [f36b246]
- Updated dependencies [6c93143]
- Updated dependencies [9447ff0]
- Updated dependencies [83f84a2]
- Updated dependencies [78abb06]
- Updated dependencies [9917583]
- Updated dependencies [ff28f05]
- Updated dependencies [e337b45]
- Updated dependencies [58028ea]
- Updated dependencies [96829bd]
- Updated dependencies [956f3fa]
- Updated dependencies [d5336a6]
- Updated dependencies [c8e6c24]
- Updated dependencies [4fb88ff]
- Updated dependencies [e744e61]
- Updated dependencies [baeddbd]
- Updated dependencies [f2b7a6a]
- Updated dependencies [4be4131]
- Updated dependencies [3079ea4]
- Updated dependencies [75cb1f5]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [94cee00]
- Updated dependencies [e83a409]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [b488045]
- Updated dependencies [675ad6e]
- Updated dependencies [33cce02]
- Updated dependencies [6ba27c8]
- Updated dependencies [398c296]
- Updated dependencies [4655dce]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [6f778ef]
- Updated dependencies [c92a311]
- Updated dependencies [1d920bc]
- Updated dependencies [de3542d]
- Updated dependencies [ca5c93a]
- Updated dependencies [8c64aa9]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [b09b4ad]
- Updated dependencies [0ae884f]
- Updated dependencies [fedd01b]
- Updated dependencies [5fbb30f]
- Updated dependencies [63de226]
- Updated dependencies [ef91194]
- Updated dependencies [5bafe8a]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [6e41119]
- Updated dependencies [5df1c40]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [7b55df5]
- Updated dependencies [a2dc5d1]
- Updated dependencies [1769baa]
- Updated dependencies [df80a47]
- Updated dependencies [605e816]
- Updated dependencies [242590b]
- Updated dependencies [5eeed64]
- Updated dependencies [2273217]
- Updated dependencies [99b792a]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [8b78157]
- Updated dependencies [ddbbc6c]
- Updated dependencies [5a449cb]
- Updated dependencies [cc9177b]
- Updated dependencies [1496de1]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [69c0d83]
- Updated dependencies [a13b296]
- Updated dependencies [dd8f9a0]
- Updated dependencies [dc5b60e]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [60352f4]
- Updated dependencies [83fa4ca]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [54d4d2c]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [ce4abcc]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [d660274]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [d4df8c5]
- Updated dependencies [210db8e]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [509d1d6]
- Updated dependencies [8d4393f]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [5c8c2d8]
- Updated dependencies [1672e93]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [cb1d041]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [c8a7baf]
- Updated dependencies [3f0054d]
- Updated dependencies [c3f4933]
- Updated dependencies [6fd967f]
- Updated dependencies [dd7e02e]
- Updated dependencies [5b28246]
- Updated dependencies [7ed9659]
- Updated dependencies [77da655]
- Updated dependencies [568f98b]
- Updated dependencies [55e4d4e]
- Updated dependencies [3a64b08]
- Updated dependencies [e0b1fcb]
- Updated dependencies [d892ef9]
- Updated dependencies [bdd0fd3]
- Updated dependencies [1321cd4]
- Updated dependencies [a588ad5]
- Updated dependencies [a44ebc0]
- Updated dependencies [94ae1eb]
- Updated dependencies [ab1df64]
- Updated dependencies [a26a66b]
- Updated dependencies [4555bfc]
  - @weasel-js/prefs-schema@2.1.0
  - @weasel-js/geom@2.1.0
  - @weasel-js/gestures@2.1.0
  - @weasel-js/quantity@2.1.0
  - @weasel-js/react@2.1.0
  - @weasel-js/cursor@2.1.0
  - @weasel-js/registry@2.1.0
  - @weasel-js/modes@2.1.0
  - @weasel-js/ui-input@2.1.0
  - @weasel-js/history@2.1.0
  - @weasel-js/icons@2.1.0
  - @weasel-js/menu@2.1.0
  - @weasel-js/select@2.1.0

## 2.0.0

### Major Changes

- 5099ca3: `ActionDisabledReasonValue` is gone; the type of one reason is `ActionDisabledReason`, the same name as the constant that lists them.
  
  ```ts
  // before
  import type { ActionDisabledReasonValue } from '@weasel-js/core';
  // after
  import type { ActionDisabledReason } from '@weasel-js/core';
  ```
  
  <!-- entry: breaking api -->
- e5f53c6: The action factories that were spelled `make…` are `create…`, like `createResizeAction` and `createDeleteAction`.
  
  `makeViewportZoomAction`, `makeViewportWheelPanAction`, `makePinchZoomAction` and `makeHandleCommand` (core) and `makeToolOffhandAction` (routing) are renamed; their arguments are unchanged.
  
  ```ts
  // before
  const zoom = makeViewportZoomAction({ min: 0.1, max: 8 });
  // after
  const zoom = createViewportZoomAction({ min: 0.1, max: 8 });
  ```
  
  <!-- entry: breaking api -->
- 03c5f2f: Bindings, `trigger`, `begin`, `preview` and `useOngoingAction` check params against the id's `ActionParamSchema` entry, as tunings do.
  
  This is breaking. An id the schema names takes its whole entry, required keys included, as a record or a thunk; passing no params at all is still allowed, as a palette runs an action. An id the schema does not name takes no params, so a binding or a trigger that hands params to one either adds a schema entry for it or passes the id as `dynamicActionId(id)`, the deliberate path for an id held only at runtime. A plain `string` id is one of those.
  
  ```ts
  declare module '@weasel-js/routing' {
    interface ActionParamSchema { 'review.stamp': { size: number } }
  }
  
  registry.trigger('review.stamp', { size: 2 });          // checked
  registry.trigger('review.stamp', { size: 'wrong' });    // now an error
  registry.trigger(dynamicActionId(item.action.id), item.params); // an id read at runtime
  ```
  
  The kit's own actions that read params have entries: `insert`, `place`, `move`, `rotate`, `viewport.dragPan`, `lassoSelect`, `slice`, `measure`, `ingest`, `setFill`, `setStroke`, `setStrokeWidth`, `setVertexColor`, `simplifyPath`, `offsetPath`, `present.step`, `present.go`, `spiro.finish`, `girth.drag` and others. `AlignParams`, `FlipParams` and `SetFilletsParams` make each field optional, since each action defaults it. `holdPreviewId` returns a `DynamicActionId`, and the `actionParams` dep is typed as `ActionsRegistry['paramsOf']`.
  
  <!-- entry: rank=10 breaking api -->
- 840a01b: A `claimed` entry hears only input that hit one of its own affordances; name the layers it hit-tests under other ids with `claimed: [ids]`.
  
  A hit is the entry's own when its `owner` is the entry's id or one of the listed ids. Input that hit another entry's layer, the kit's chrome, or nothing at all, a keystroke among it, no longer reaches a `claimed` entry's bindings. An entry relying on hearing that input declares `always` instead, or beside it. `claimed` no longer takes `false`.
  
  ```ts
  // before: live for every input, like `always`
  { id: 'my-handles', eligibility: { claimed: true }, layers: [handleLayer] }
  // after: live for presses on the layer `handleLayer` registers
  { id: 'my-handles', eligibility: { claimed: [handleLayer.id] }, layers: [handleLayer] }
  ```
  
  <!-- entry: breaking behavior api -->
- ab7f613: The contribution factories that were spelled bare are `create…Contribution`, as the kit's other factories are; their arguments are unchanged.
  
  diagram: `diagramPorts`, `diagramWaypoints`, `diagramEdgeEnds`, `diagramOffPage`, `diagramContainers` and `diagramSequence` are `createDiagramPortsContribution`, `createDiagramWaypointsContribution`, `createDiagramEdgeEndsContribution`, `createDiagramOffPageContribution`, `createDiagramContainersContribution` and `createDiagramSequenceContribution`; `reorderContribution` and `itemDropContribution` are `createReorderContribution` and `createItemDropContribution`. routing's `keymapContribution` (re-exported by core) is `createKeymapContribution`, and measure's `measurementsContribution` is `createMeasurementsContribution`.
  
  ```ts
  // before
  const ambient = [diagramPorts(), measurementsContribution(scene, measurements)];
  // after
  const ambient = [createDiagramPortsContribution(), createMeasurementsContribution(scene, measurements)];
  ```
  
  <!-- entry: breaking api -->
- 2729716: `DispatcherContext.isMac` is `DispatcherContext.apple`, the name every matcher and capture function gives the flag saying `mod` is Command.
  
  ```ts
  // Before
  dispatcher.resolveAll(event, { actions, depRegistry, activeToolId, hotkeyStack, entriesById, isMac: isApplePlatform() });
  
  // After
  dispatcher.resolveAll(event, { actions, depRegistry, activeToolId, hotkeyStack, entriesById, apple: isApplePlatform() });
  ```
  
  <!-- entry: breaking api -->
- 966b087: `Dispatcher.getInFlightHandles()` is gone; walk `dispatcher.inFlight().values()`, the map of handles by gesture id it read from.
  
  ```ts
  // before
  for (const handle of dispatcher.getInFlightHandles()) draw(handle);
  // after
  for (const handle of dispatcher.inFlight().values()) draw(handle);
  ```
  
  <!-- entry: breaking api -->
- c3da9af: The Corner shape tool is now Fillet, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `cornerShapePreset`, `createCornerShapePreset`, preset id `'cornerShape'` | `pathTools.fillet`, `createFilletPreset`, `'fillet'` |
  | action `editCorner`, its binding `editCorner.drag`, `editCornerAction`, `EDIT_CORNER_PARAMS`, `EditCornerParams` | `editFillet`, `editFillet.drag`, `editFilletAction`, `EDIT_FILLET_PARAMS`, `EditFilletParams` |
  | action `setCorners`, `setCornersAction` | `setFillets`, `setFilletsAction` |
  | action `cycleCornerShape`, `cycleCornerShapeAction`, `CYCLE_CORNER_SHAPE_PARAMS`, `CycleCornerShapeParams` | `cycleFillet`, `cycleFilletAction`, `CYCLE_FILLET_PARAMS`, `CycleFilletParams` |
  | `CORNER_SHAPE_OPTIONS`, `DEFAULT_CORNER_SHAPE`, `DEFAULT_CORNER_TRIM_SHARE` | `FILLET_SHAPE_OPTIONS`, `DEFAULT_FILLET_SHAPE`, `DEFAULT_FILLET_TRIM_SHARE` |
  | `CORNER_CONTROLS`, `CORNER_CONTROLS_PROMPT`, `CORNER_K_SLIDER_RANGE`, `cornerControlsParams`, `cornerControlsState`, `CornerControlsState` | `FILLET_CONTROLS`, `FILLET_CONTROLS_PROMPT`, `FILLET_K_SLIDER_RANGE`, `filletControlsParams`, `filletControlsState`, `FilletControlsState` |
  | `useCornerControls`, `CornerControlsScene`, `CornerControlsSelection`, `UseCornerControlsReturn` | `useFilletControls`, `FilletControlsScene`, `FilletControlsSelection`, `UseFilletControlsReturn` |
  | `createCornerWidgetsExtension`, `cornerWidgetCommands`, `cornerWidgetFrames`, `CORNER_WIDGET_STANDOFF_PX`, `CornerWidgetStyle` | `createFilletWidgetsExtension`, `filletWidgetCommands`, `filletWidgetFrames`, `FILLET_WIDGET_STANDOFF_PX`, `FilletWidgetStyle` |
  | chrome id `path-edit.corners`, `PATH_CORNERS_CHROME_ID` | `path-edit.fillets`, `PATH_FILLETS_CHROME_ID` |
  | toggle `pathEdit.show.corners`, `showCornersAction` | `pathEdit.show.fillets`, `showFilletsAction` |
  | widget hit kind `corner:N`, routing's `isCornerWidget` | `fillet:N`, `isFilletWidget` |
  | icon `path-tools:cornerShape` | `path-tools:fillet` |
  
  Core's CSS `corner-shape` model keeps its names: `CornerSpec`, a polygon's `corners`, `resolveCorners`, `CornerShape`, and the keywords, so saved documents load as before.
  
  ```ts
  // before
  <SceneCanvas features={['paths', cornerShapePreset]} tune={{ cycleCornerShape: { bindings: [{ kind: 'key', key: 'k' }] } }} />
  // after
  <SceneCanvas features={['paths', pathTools.fillet]} tune={{ cycleFillet: { bindings: [{ kind: 'key', key: 'k' }] } }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- a947127: A held-key gesture spec's kind is `'keyHeld'`, camelCase like `'doubleClick'` and `'longPress'` and matching the route grammar's `keyHeld`.
  
  Specs built with `held('Space')` need no change. A spec written out by hand, or a binding override saved as a spec object, changes its `kind`:
  
  ```ts
  // before
  { kind: 'key-held', key: ' ' }
  // after
  { kind: 'keyHeld', key: ' ' }
  ```
  
  <!-- entry: breaking api data -->
- 7e5b389: The kit settings area types are read from their packages' schemas, so they are type aliases and can no longer be augmented.
  
  That covers `GestureKitSettings`, `CoreKitTargetSettings`, `ViewKitSettings`, `LoupeKitSettings`, `Orbit3dKitSettings`,
  `RigKitTargetSettings` and `PathToolsKitTargetSettings`. Add a setting by augmenting `@weasel-js/react`'s `KitSettings` or `KitTargetSettings`, as before:
  
  ```ts
  declare module '@weasel-js/react' {
    interface KitTargetSettings { myHandlePx: number }
  }
  ```
  
  <!-- entry: breaking -->
- b9f3a12: A menu row built from an action shows the action's or variant's declared `shortcut` text, as the palette and bars already did.
  
  `MenuItemEntry.shortcut` is `MenuShortcut | string`: a string is printed as written. Code that formats it has to handle both.
  
  ```ts
  // before
  formatShortcut(entry.shortcut);
  // after
  typeof entry.shortcut === 'string' ? entry.shortcut : formatShortcut(entry.shortcut);
  ```
  
  <!-- entry: breaking fix -->
- 1ba9061: The mode contribution factories are `createModeTriggersContribution` and `createModeShortcutsContribution`.
  
  This is a breaking rename: `modeTriggers` (core) and `modeShortcuts` (routing, re-exported by core) are gone, with no alias. Their arguments are unchanged.
  
  ```tsx
  // before
  <SceneCanvas ambient={[modeShortcuts(modes, handlers), modeTriggers(modes, { enter })]} />
  // after
  <SceneCanvas modes={modes} ambient={[createModeShortcutsContribution(modes, handlers), createModeTriggersContribution(modes, { enter })]} />
  ```
  
  <!-- entry: breaking api -->
- b750660: The remaining `*Opts` types are `*Options`: `BindingOptions`, `ZoomClampOptions`, `WheelPanOptions`, `TilePatternOptions`.
  
  `createViewportWheelPanAction`'s options (formerly `makeViewportWheelPanAction`), which were `WheelPanOptions`, are now `ViewportWheelPanOptions`; `WheelPanOptions` is `wheelPan()`'s, which were `WheelPanOpts`. Only type names change.
  
  ```ts
  // before
  import type { BindingOpts, WheelPanOptions, WheelPanOpts } from '@weasel-js/core';
  // after
  import type { BindingOptions, ViewportWheelPanOptions, WheelPanOptions } from '@weasel-js/core';
  ```
  
  <!-- entry: breaking api -->
- e49aa18: Balance handles is now Poise, and every name it carried changes with it; this is breaking, with no aliases. Equalize handles keeps its name.
  
  | Before | After |
  |---|---|
  | `balancePreset`, `createBalancePreset`, preset id `'balance'` | `pathTools.poise`, `createPoisePreset`, `'poise'` |
  | action `balanceHandles`, its binding `balanceHandles.drag`, `balanceHandlesAction` | `poiseHandles`, `poiseHandles.drag`, `poiseHandlesAction` |
  | chrome id `path-edit.balance`, `PATH_BALANCE_CHROME_ID` | `path-edit.poise`, `PATH_POISE_CHROME_ID` |
  | toggle `pathEdit.show.balance`, `showBalanceAction` | `pathEdit.show.poise`, `showPoiseAction` |
  | `createBalanceExtension`, `balanceCommands`, `PathEditBalanceStyle` | `createPoiseExtension`, `poiseCommands`, `PathEditPoiseStyle` |
  | grip hit kind `balance:N`, routing's `isBalanceGrip` | `poise:N`, `isPoiseGrip` |
  | `handleBalances`, `HandleBalance`, `balanceFactorToward` (`@weasel-js/geom`) | `poiseLines`, `PoiseLine`, `poiseFactorToward` |
  | icon `path-tools:balanceHandles` | `path-tools:poise` |
  
  ```ts
  // before
  const balance = createBalancePreset({ color: '#a0f' });
  <SceneCanvas features={['paths', balance]} tune={{ balanceHandles: { bindings: [{ kind: 'key', key: 'b' }] } }} />
  // after
  const poise = createPoisePreset({ color: '#a0f' });
  <SceneCanvas features={['paths', poise]} tune={{ poiseHandles: { bindings: [{ kind: 'key', key: 'b' }] } }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- 17d184b: The helpers that run an action's `enabled` and `active` predicates safely are `checkEnabled` and `checkActive`.
  
  `evaluateEnabled` and `evaluateActive` (routing, re-exported by core) are renamed `checkEnabled` and `checkActive`; their arguments and results are unchanged.
  
  ```ts
  // before
  const enabled = evaluateEnabled(action, deps);
  // after
  const enabled = checkEnabled(action, deps);
  ```
  
  <!-- entry: breaking api -->
- cabffe5: The function that builds the deps bag an action declares is `createActionDeps`.
  
  `buildDepsFromRequires` (routing, re-exported by core) is renamed `createActionDeps`; its arguments are unchanged.
  
  ```ts
  // before
  const deps = buildDepsFromRequires(action, registry);
  // after
  const deps = createActionDeps(action, registry);
  ```
  
  <!-- entry: breaking api -->
- f92300d: The sweep action's factory is `createSweepAction`, like the repo's other action factories.
  
  `sweepAction` (routing, re-exported by core) is renamed `createSweepAction`; its options are unchanged.
  
  ```ts
  // before
  registry.register(sweepAction({ ...opts }));
  // after
  registry.register(createSweepAction({ ...opts }));
  ```
  
  <!-- entry: breaking api -->
- 76ca845: The type a tool declares its options with is `ToolOptionsSpec`, since it is a declaration of the options rather than a bag of their values.
  
  `ToolOptions` (routing, re-exported by core) is renamed `ToolOptionsSpec`; its fields are unchanged.
  
  ```ts
  // before
  export const LASSO_TOOL_OPTIONS: ToolOptions = { actionId: 'lasso', prefs };
  // after
  export const LASSO_TOOL_OPTIONS: ToolOptionsSpec = { actionId: 'lasso', prefs };
  ```
  
  <!-- entry: breaking api -->
- 97cce9d: The many-at-once selection mode is `'multiple'` everywhere, as React Aria spells it, and a mode prop is `selectionMode`.
  
  `SelectionMode` is `'single' | 'multiple'`, so `useSelection`'s `mode`, `selectionOptions` and `<SceneCanvas selectionMode>` take `'multiple'` in place of `'multi'`. `<ItemList>`'s `selection` prop, `ListModeInput.selection` and the HUD list's `selection` option are `selectionMode`.
  
  ```tsx
  // before
  useSelection({ scene, mode: 'multi' });
  <ItemList rows={rows} selection="multi" />
  // after
  useSelection({ scene, mode: 'multiple' });
  <ItemList rows={rows} selectionMode="multiple" />
  ```
  
  <!-- entry: breaking api -->
- 27704ec: `SWEEP_BINDING` is `SWEEP_SPEC`, since it is a gesture spec with no action rather than a binding.
  
  ```ts
  // before
  sweepAction({ binding: { ...SWEEP_BINDING, mods: { shift: true } } });
  // after
  sweepAction({ binding: { ...SWEEP_SPEC, mods: { shift: true } } });
  ```
  
  <!-- entry: breaking api -->
- 02f9570: `startThresholdDrag` names its callbacks for a drag's start and end, as a pointer session does: `onActivate` is `onStart` and `onCommit` is `onEnd`.
  
  ```ts
  // before
  startThresholdDrag(e, { onActivate: begin, onMove: follow, onCommit: finish });
  // after
  startThresholdDrag(e, { onStart: begin, onMove: follow, onEnd: finish });
  ```
  
  <!-- entry: breaking api -->
- ae7d97c: A tool palette shows the key that activates each tool now: a key rebound through `bindingOverrides` shows rebound.
  
  `ToolsApi.shortcuts` holds each tool's live keys, read from the `tool.activate` bindings in the canvas's actions scope, or with no scope the keys the tools declare. `ToolPalette` reads it; its `lookupShortcut` prop and `ToolPresentation.shortcut` are gone. A hand-built `ToolsApi` needs a `shortcuts` field, which `declaredToolShortcuts(registry)` makes, and `toolShortcutsOf(actions, ids)` reads the same keys from an action list.
  
  ```tsx
  // before
  <ToolPalette tools={tools} lookupShortcut={(id) => myLookup(id)} />
  // after
  <ToolPalette tools={tools} />
  ```
  
  <!-- entry: rank=10 breaking api fix -->
- 475c725: `ViewportGestureKind` is `ViewportMoveKind`, since its values `'pan'` and `'zoom'` are actions, not gestures.
  
  ```ts
  // before
  import type { ViewportGestureKind } from '@weasel-js/core';
  // after
  import type { ViewportMoveKind } from '@weasel-js/core';
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 617fd6c: New `actionItemShortcuts(item)`: an `ActionItem`'s declared `shortcut` text, else the bindings `actionShortcuts` finds for it.
  
  It looks bindings up with the item's params.
  
  The command palette, `Prefs` action rows, and the pref schema editor read their hints through it.
  
  <!-- entry: api -->
- 8d7296a: `actionShortcuts(action, params, kind)` can list only an action's pressed keys (`'key'`) or only its held ones (`'keyHeld'`).
  
  <!-- entry: api -->
- 643c699: A move behavior can set the cursor a drag shows, by returning `cursor` from `onMove`.
  
  The latest behavior to name one wins, and the drag falls back to the move action's own cursor when none does. The cursor follows a change a behavior makes with the pointer held still, such as a dwell timer arming, as soon as the gesture's handle says it changed.
  
  <!-- entry: api new -->
- f4d8b83: A key binding can declare `inFields: true` to hear a Ctrl or Cmd chord typed in a text field.
  
  Every other key binding still leaves a key typed in a field to the field.
  
  ```ts
  defaultBinding: [{ spec: { kind: 'key', key: 's', mods: { mod: true } }, opts: { inFields: true } }],
  ```
  
  <!-- entry: new api -->
- 4a642f5: An action's `defaultBinding` entry and a tuning's binding may be written `{ spec }`, with no `opts`, as a `GestureBinding` may.
  
  <!-- entry: api -->
- 03c5f2f: `defineAction` and `useCommand` type an action's invoker, gates and variants by its id's `ActionParamSchema` entry, with no cast.
  
  ```ts
  const stamp = defineAction({
    id: 'review.stamp',
    label: 'Stamp',
    invoker: { timing: 'immediate', run: (deps, params) => stampAt(deps, params?.size ?? 1) },
  });
  ```
  
  Each param may be absent where the action reads it, since a palette passes none and a tuning lays only some. `ImmediateInvoker`, `OngoingInvoker`, `OngoingHandle`, `InvocationCtx`, `BindingOptions` and `UiOngoingControl` take the params type as a parameter, defaulting to an open record. `bindAction(spec, id, opts)` builds a checked binding for an id a literal cannot name alone, such as `` `${kind}.drag` ``, and `bindingOptionsOf(binding)` reads any binding's options as an open record.
  
  <!-- entry: rank=5 new api -->
- 47fa777: Dep sources can be ranked: `register` takes a `rank`, and `<DepRank>` ranks every source beneath it.
  
  A tier of sources stays over a lower one whatever order they mounted in.
  
  ```tsx
  <DepRank rank={1}>
    <PluginDeps />
  </DepRank>
  ```
  
  Sources under one name stack by rank, then by age; the default is 0. `rankedDepRegistry(registry, rank)` is the same without React.
  
  <!-- entry: api -->
- 8d7296a: `describeShortcuts(registry.list(), { tools, toolSets })` gives every bound key as a shortcut sheet lists it.
  
  Tool keys come by tool set, command keys by action group, and held keys apart.
  
  <!-- entry: api -->
- 2f56e64: `useGestureDispatcher` takes `keyboard: 'page'`: keys heard after the focused element's own handlers and before any dispatcher on `window`.
  
  <!-- entry: api -->
- 95ca540: `useElementSize` and `ElementSizeOptions` move from `@weasel-js/core` to `@weasel-js/routing/react`.
  
  This is breaking: import them from `@weasel-js/routing/react`, which also names the size it returns, `ElementSize`. `useCanvasSize` stays in core.
  
  <!-- entry: breaking api -->
- 180ec74: A mode that bars an action bars its menu row, palette entry and bar button too, and `ActionsRegistry.trigger` refuses it.
  
  A dispatcher given `getRuleCtx` publishes it as the new `ruleCtx` dep, and `eligibleNow(action, ruleCtx)` asks an action's `eligible` rule against it outside dispatch.
  
  <!-- entry: fix api -->
- 7e5b389: `gestureKitSettingsSchema` is the `gestures` kit settings area as a prefs group.
  
  `coreKitSettingsSchema` nests it, as before.
  
  <!-- entry: api -->
- 95bd84c: `ANY_MODS`, a `ModSpec` with every modifier optional, is exported from gestures, routing and core.
  
  It is for a binding that answers whatever is held. Every bundled binding that took any modifier now uses it, in place of a copy of its own.
  
  <!-- entry: api -->
- 3a1bfaa: `useHandleDrag` and its types move from `@weasel-js/core` to `@weasel-js/routing/react`.
  
  This is breaking: import `useHandleDrag`, `HandleDragPoint`, `HandleDragEnd`, `UseHandleDragOptions` and `UseHandleDragReturn` from `@weasel-js/routing/react`. The hook is unchanged.
  
  <!-- entry: breaking api -->
- 76c5562: An immediate action that declares modifier roles reads them from `params.roles`, as an ongoing action reads `ctx.roles`.
  
  Tunings and the binding's `opts.roles` apply, and `'mod'` is resolved for the platform.
  
  <!-- entry: api -->
- 7e5b389: A settings page built from the kit settings schemas shows help text on the gesture, target, view, loupe and orbit rows.
  
  <!-- entry: new -->
- e72e26a: A menu's `over` (`MenuSources` in routing, `BarMenuSources` in ui) takes a `PrefSection` as well as a `PrefGroup`.
  
  <!-- entry: api -->
- 3f575e2: The new `OngoingHandle.subscribe` lets a handle say what it shows changed between inputs, and the dispatcher redraws.
  
  <!-- entry: api -->
- 7645aaa: A WebKit trackpad pinch carries the world point under its focal point, as a wheel does.
  
  It is `PinchEvent.x` / `y`, and `world` in an immediate action's params and in its `InvocationCtx`.
  
  <!-- entry: api -->
- 4c8749c: A condition test can read its path from the group its node is declared in, so a settings group mounts anywhere.
  
  ```ts
  axis: pref.enum('Axis', 'x', ['x', 'y'], { enableIf: { from: 'group', path: 'on' } }), // reads <group>.on
  ```
  
  `applyPrefConditions`, `prefStatusAt`, `checkPrefConditions`, settings menus and labkit's `configFromPrefs` resolve these tests themselves. Code that evaluates a schema's conditions any other way resolves them first with `resolvePrefGroupConditions(schema)`, or `prefConditionInGroup(condition, group)` for one condition; one that reaches a reader unresolved warns. `checkPrefCondition` checks one against `site.group`, which the schema editor's marks and `PrefConditionEditor`'s new `group` prop supply (`conditionGroupAt` finds it).
  
  <!-- entry: api -->
- 8602bbc: `subscribeRefusals` hears a keystroke that reached a command only to have its `enabled` refuse it, with the action and its reason.
  
  It is heard a task after the keystroke, and not at all for an autorepeat or for a keystroke something on the page took with `preventDefault` in the meantime. A dispatcher reports one through the new `DispatcherContext.refused`.
  
  <!-- entry: rank=5 new api -->
- 46ec294: `alwaysOn(entry)` marks an entry live under any tool, as `useTools` marks its `ambient` entries.
  
  <!-- entry: api -->
- 19387a6: `clientToCanvasRect` divides out the `scale` of a box that carries one, as `layoutBoxOf` returns.
  
  A box measured once then maps a client point the way `clientToCanvas` does; a bare `DOMRect` maps unscaled, as before.
  
  <!-- entry: api -->
- 07f5db2: `@weasel-js/routing` exports `DEFAULT_KEYMAP_UNBOUND`, the `gestures.keymapUnbound` kit setting's default.
  
  It is what an open keymap does with a key it does not bind when neither the keymap nor the setting says; core's kit settings schema reads its default from it.
  
  <!-- entry: api -->
- 83ad38f: `openPointerSession` takes `escape: true` to end a drag as canceled on Escape, reported as `'escape'`.
  
  <!-- entry: api new -->
- 82e481d: The actions registry and the dep registry each hand out a `reflection` of what is registered at their own scope.
  
  `useActionsRegistry()?.reflection` and `useDepRegistry().reflection` are `@weasel-js/registry` reflections: each id or dep name with its live registrant and the ones it displaced, for a debug overlay or a conflict check. They cover the scope itself, not the ones above or below it. Both members are optional on the interfaces, so a hand-built registry may leave them out.
  
  <!-- entry: api -->
- bfc26b4: Five types routing's signatures already named are exported.
  
  `KeyBindingEvent` (`matchesKeyBinding`), `CaptureThresholds` (`CaptureGestureOptions`), `ActionsNode` (`Yoke`), `ScopeTree` (`ScopeNode`) and `LastOperationHost` (`LastOperationKeeper`).
  
  `ActionsNode`, `ScopeTree` and `LastOperationHost` come from `@weasel-js/routing/react`, beside `ScopeNode` and `DepNode`.
  
  <!-- entry: api -->
- d569abf: `scrolledPlaceOf(el, scroller)` gives where an element sits in a scroller's content, in the scroller's own px.
  
  It divides out any scale an ancestor transform draws the two at, so the answer can be written to `scrollTop` or a style as it is.
  
  <!-- entry: api -->
- 7e90922: `swallowNextClick` moves from `@weasel-js/ui` to `@weasel-js/routing`, beside `swallowClick`, which swallows the next click until disarmed.
  
  ```ts
  // before
  import { swallowNextClick } from '@weasel-js/ui';
  // after
  import { swallowNextClick } from '@weasel-js/routing';
  ```
  
  It now cancels the click's default action as well; pass `{ keepDefault: true }` to only stop it reaching listeners, as before.
  
  <!-- entry: breaking api -->
- f9427e6: `startThresholdDrag` and its `ThresholdDragOptions` and `ThresholdDragHandle` types move from `@weasel-js/core` to `@weasel-js/routing`.
  
  This is breaking: import them from `@weasel-js/routing`. The function itself is unchanged.
  
  ```ts
  import { startThresholdDrag, type ThresholdDragHandle } from '@weasel-js/routing';
  ```
  
  <!-- entry: breaking api -->
- dd7e196: `toolGaps(tool)` lists what a tool's definition leaves out, for a test that every tool a package ships is complete.
  
  It names a missing label, icon, palette group, cursor, hook name, binding or binding id, and, given `registered`, an action a binding names that nothing registers.
  
  ```ts
  expect(toolGaps(tool, (id) => registry.list().some((a) => a.id === id))).toEqual([]);
  ```
  
  <!-- entry: api -->
- 87d7436: A tool's options show on the last-operation panel after it runs: a rectangle's fill, stroke and width, a sticky note's paper and ink.
  
  Changing one there redraws the shape and keeps the value as the tool's option, shared or its own as the tool declares it. Every tool with `ToolDef.options` gets this, in every package. The mechanism is a new `ActionTuning.form`: the params a tuning supplies, as a form the panel draws beside the action's own `params`. An action with no `params` of its own that a tuning gives a form is kept as the last operation too.
  
  ```ts
  registry.tune('widen', { params: () => ({ tint }), form: TINT_FORM, keep: (p) => saveTint(p.tint) });
  ```
  
  <!-- entry: rank=10 new api -->
- 95ca540: `useScopedTools`, the tool-option hooks and `tuneToolOptions` move from `@weasel-js/core` to `@weasel-js/routing`.
  
  This is breaking: import `useScopedTools`, `useToolOptionParams`, `useToolOptionValues` and `useToolOptionTunings` from `@weasel-js/routing/react`, and `tuneToolOptions` from `@weasel-js/routing`. `ToolsScope`, `usePublishTools` and `useCanvasToolOptionValues`, which a canvas uses to publish its tools and options, are exported there too.
  
  <!-- entry: breaking api -->
- 8d7296a: A tool set can carry a `label`, and every set the kit ships has one: `toolSet('make', ids, { label: 'Make' })`.
  
  A shortcut sheet heads a set's tools with it, and `withoutTools` keeps it.
  
  <!-- entry: api -->
- 41f0773: `usePageActions(actions, enabled?)` binds actions' keys on the page with no provider above it
  
  It owns its own actions registry and a dispatcher with no element, hearing keys as `keyboard: 'page'` does: after a focused widget's own handlers, and ahead of every dispatcher on `window`. A disabled action leaves its key to the rest of the page. For a hook or a page that has no actions registry to put its keys on.
  
  <!-- entry: api -->

### Patch Changes

- cd84e27: An action whose `settings.read` throws warns in development, once per action, as a throwing `enabled` or `active` does.
  
  Its settings still show no values.
  
  <!-- entry: fix -->
- 7f25db9: An augmentation of `DepSchema` or `ActionParamSchema` against `'@weasel-js/routing'` merges in every program, kernel3d's own included.
  
  Augment `'@weasel-js/routing'`, which declares both, and list it among your dependencies. An augmentation of core's re-export merges into a separate copy, so lint now rejects one.
  
  ```ts
  // before
  declare module '@weasel-js/core' { interface DepSchema { color: ColorApi } }
  // after
  declare module '@weasel-js/routing' { interface DepSchema { color: ColorApi } }
  ```
  
  <!-- entry: fix -->
- e72e26a: An alias inside a `PrefsBar` menu group resolves against a `PrefSection` given as `over`, so it shows in the menu as it does on the line.
  
  <!-- entry: fix -->
- 0090147: `ActionsRegistry.begin` no longer starts an action whose `eligible` rule or `enabled` refuses it. That reaches `useOngoingAction` too, and matches `trigger`.
  
  <!-- entry: fix -->
- 97f1f86: A two-finger pinch inside a `<CanvasView>` zooms about the point between the fingers, not one offset by the view's position on the canvas.
  
  `InvocationCtx.multiTouch.centroid` is in the CSS pixels of the view the gesture runs in, the space that view's camera anchors in.
  
  <!-- entry: fix -->
- 7199e23: `captureGesture` holds a click back for the whole of a `doubleClickMs` longer than 2³¹ − 1 ms, instead of taking it as a single click at once.
  
  <!-- entry: fix -->
- 88f90f5: `captureGesture` captures a middle or secondary drag, giving the `drag` spec its `button`. It also reads a pen's eraser as the primary button, as the dispatcher does.
  
  <!-- entry: fix -->
- df7ba95: `captureGesture` resolves to a pending click, not the key, when a key comes in its double-click window.
  
  <!-- entry: fix -->
- da5f6da: `captureGesture` keeps a press still held when it settles from the page until the pointer comes up. That covers its moves, its release, and the click after it, whether Escape, an abort, a key, or a right press's menu settled it.
  
  <!-- entry: fix -->
- 5477214: Core and routing depend on `@weasel-js/prefs-schema` instead of `@weasel-js/prefs`, so they no longer install the prefs store or storage
  
  Neither imported the store; they declare action params, tool options and node properties with the schema alone. An app that opens a prefs store still lists `@weasel-js/prefs` itself.
  
  <!-- entry: perf -->
- bfc26b4: Every type a public signature names can now be written down by a consumer.
  
  Types the declarations named through private aliases are written out, or are geom's `Point` and `Rect`.
  
  <!-- entry: internal -->
- 53ba27c: A drag-threshold action's handle is heard when what it shows changes, so the canvas repaints. A move's container-snap dwell elapsing with the pointer held still is one such change.
  
  <!-- entry: fix -->
- de462a6: A drag-threshold action whose `start` ends every gesture has the handle it returns canceled. That covers a `cancelAll`, a tool switch, or an unmount inside `start`, as for an action with no threshold.
  
  <!-- entry: fix -->
- 3833307: A dispatch record whose walk stopped on a misbound action records nothing as fired, as its `unhandled` outcome says.
  
  <!-- entry: fix -->
- 85fd57d: A view dispatcher that unmounts stops being watched, even when another view target shares the root's dispatcher.
  
  <!-- entry: fix -->
- 711be7d: An OS drag's drop preview and `weasel-dropover` class stay up while the drag moves onto a child of the dispatcher's element.
  
  <!-- entry: fix visual -->
- 6416860: A tool held on its hotkey steps its own size and strength with `[`, `]`, and Shift+wheel.
  
  The active tool under it no longer does.
  
  <!-- entry: fix -->
- 0aa5132: A `holdPreview` hold follows the live action for its id. Muting the action mutes its hold, and the hold previews and runs with the action's tunings and whatever replaced it.
  
  <!-- entry: fix -->
- 7ba3e69: A `holdPreview` hold whose action's preview throws logs the error and still runs the action on release, as `ActionsRegistry.preview` does.
  
  <!-- entry: fix -->
- e7561c7: An immediate action gets `params.mods`, `params.roles` and `params.viewId` on every kind of input, not only pointer input. Keys, held keys, wheels, pinches, multitouch taps, drops, and pastes now carry them as clicks do, and `params` is no longer `undefined` when the binding has none.
  
  <!-- entry: fix -->
- daf6f2e: A keymap's hint lists a key bound with Ctrl or Meta, in words like `Control-1`, rather than leaving it out. This holds for `describeKeymap` and `useOpenKeymap`, pressed or held.
  
  <!-- entry: fix -->
- 595b596: `createKeymapContribution` throws on a keymap binding a held Escape, as it does for a pressed one. Escape always closes the keymap first, so the binding could never run.
  
  <!-- entry: fix -->
- 6b7317b: The last-operation panel closes when another tool is picked, if the operation was a tool's drag.
  
  A Cloth Warp, Plane Warp or Knead drag left its settings up after the user moved to another tool, where changing them still replayed that drag. An operation a command made still stays until something else reaches the history. Holding a tool on its hotkey does not count as picking another.
  
  <!-- entry: fix -->
- 181fbb3: The last-operation panel keeps an action param whose path is `toString` or `__proto__`, filling it from its default when the run gave none.
  
  <!-- entry: fix -->
- 24fe665: Adjusting the last operation reruns the action only where `trigger` would run it. An `eligible` rule that bars it now, or a run that returns `'pass'`, leaves the operation as it was.
  
  <!-- entry: fix -->
- 082dd1d: Adjusting the last operation no longer undoes it when the action throws on the rerun. The operation stays as it was, and the panel lets it go.
  
  <!-- entry: fix -->
- 79bd6cc: `LastOperationPanel` and `useLastOperation` work with a `LastOperationStore` written as a class.
  
  <!-- entry: fix -->
- b54ab5f: The long-press store and the press ring's model live in `@weasel-js/gestures`
  
  `createLongPressStore`, `LongPressState`, `LongPressStore` and `PendingLongPress` are now defined in gestures; routing and core still export them. New beside them: `pressRingAt(state, now, opts)` gives the ring a held press shows at a moment, as its center, radius, width and fill, or `null` before the delay or for a press that will fire nothing. `pressRingWaitAt` says how long until it shows, and `ringArcPoints` gives the filled arc as points. Core's `createLongPressFeedbackContribution` draws that ring and keeps only the canvas part: its layer, its color, and reading `prefers-reduced-motion`.
  
  <!-- entry: api -->
- 3c8e227: The gesture dispatcher waits out a long-press `duration` past 2³¹ − 1 ms, and never fires on an infinite one.
  
  <!-- entry: fix -->
- 44148c3: A menu leaves out an object, list, map, union, field or paint leaf when nothing reads its value, as it does a color, instead of throwing.
  
  <!-- entry: fix -->
- dc710e2: A mode whose `defaultTool` names an ambient tool leaves the active tool as it is.
  
  Mounting in or entering that mode no longer throws `setActive: "…" not in registry`.
  
  <!-- entry: fix -->
- fa288ff: A modifier role moved to another key by a tuning or `opts.roles` can be held from the press on its new key.
  
  It applies wherever the binding let the role's declared key be held from the press.
  
  <!-- entry: fix -->
- 02087eb: A multitouch gesture whose action has no `onMove` runs once from touch to lift, instead of committing and starting over on every move.
  
  <!-- entry: fix -->
- 9a3e262: `useOpenKeymap` and `KeymapHint` update while a keymap stays open as its keys are rebound or its actions relabeled.
  
  <!-- entry: fix -->
- fa5c2d9: A binding override named by position (`<action>@<n>`) reaches only the action's own bindings, never a key a tuning added.
  
  A key a tuning adds is overridden by its `opts.id`.
  
  <!-- entry: fix -->
- 4810ef4: A binding override that is not a route warns with what to pass instead, such as `key('Mod+Z')` for a shortcut string.
  
  <!-- entry: fix -->
- 4bda721: Own-key lookups go through registry's `getOwn` and `hasOwnKey` rather than hand-written `Object.hasOwn` checks.
  
  <!-- entry: internal -->
- d7de41f: `ActionsRegistry.paramsOf` answers from the active scope, as `trigger` runs, so chrome above a canvas sees the tunings the canvas's scope set.
  
  <!-- entry: fix -->
- f41f7ed: `resolveOnly`, `resolveAll`, and `explain` follow an open keymap's routing, as a dispatch does. A hover cursor or long-press ring no longer promises a drag or a key the keymap withholds.
  
  <!-- entry: fix -->
- e04e543: `browserReservedChord` reports a key binding whose physical `code` lands on a reserved chord, such as `code: 'KeyR'` with `mod`, which is reload.
  
  <!-- entry: fix -->
- b425d50: Route conflict reports keep two conflicts apart when their owners' ids join alike.
  
  <!-- entry: fix -->
- d962a91: `reportRouteConflicts` no longer reports two `hover` bindings on one input, since every live hover binding runs on each move.
  
  <!-- entry: fix -->
- 16eca51: A `weasel.debug` flag listing `*` among other namespaces, such as `tools,*`, turns on every namespace.
  
  <!-- entry: fix -->
- 08512ea: `useElementSize` watches its element through react's `watchResize`.
  
  <!-- entry: internal -->
- e0bea5a: `@weasel-js/routing`'s main entry loads without React installed, as its optional peer dependency promises.
  
  <!-- entry: fix -->
- 82f3868: A menu row for an encoded boolean or enum kept in a map under a key holding a `.` shows and writes its value from the right entry.
  
  <!-- entry: fix -->
- 6c1ea88: An offhand trigger naming a modifier in any case, such as `'control'`, leaves the tool's bindings working while it is held.
  
  <!-- entry: fix -->
- 87a8b06: The dev-mode route-conflict warning covers actions registered later and bindings that change under the same entry id.
  
  <!-- entry: fix -->
- 36a20d4: When one of two canvases holding the same selection unmounts, readers of the ambient selection keep showing it.
  
  <!-- entry: fix -->
- 410ba5e: A context menu's settings submenu runs its action at the point the menu opened at, as the action's plain row does.
  
  <!-- entry: fix -->
- 4e4ddb5: Tool ids, option keys and pref path segments named `__proto__` or `constructor` are read as their own entries, never as built-ins.
  
  `toolOptionsPrefs`, `toolShortcutsOf`, `declaredToolShortcuts` and `useTools` keep a tool named `__proto__` as an entry, and `heldModifierOf('constructor')` is `null`.
  
  <!-- entry: fix -->
- 9d459cd: `createToolOptionValues` notifies nobody when an option is written the value it already holds.
  
  <!-- entry: fix -->
- 31dd479: A tool palette shared by several canvases shows the newest canvas still mounted when the canvas it showed unmounts, rather than going blank.
  
  <!-- entry: fix -->
- 0177219: Readers of saved shapes take only a plain object where they expect a record, as registry's `isPlainObject` says.
  
  That is scene snapshots and documents, DTCG color values, diagram theme files and compound menu values. A class instance, `Map` or `Date` in their place, which no JSON text can produce, is now refused as a wrong shape instead of read as a record.
  
  <!-- entry: rank=-5 behavior -->
- 6a9b37e: A brush size shared through `toolOptionsPrefs` keeps any value a sharing tool allows, and each tool reads it held to its own bounds.
  
  The shared leaf takes the widest `min`, `max`, and `endless` of every tool naming the key, so a prefs store no longer clamps a large brush's size to a small brush's max.
  
  <!-- entry: fix -->
- 1a9548b: A sweep enters each item once while the pointer stays on it, even when `keyOf` builds a new key object on every call.
  
  <!-- entry: fix -->
- 67cb364: An Escape pressed to close an IME candidate window during a `startThresholdDrag` drag goes to the composition and leaves the drag running.
  
  <!-- entry: fix -->
- 8ec6662: `defineTool` and `toolOptionsPrefs` throw for a tool with options whose id is `shared` or starts with `shared.`.
  
  Its options would mix into the ones every tool shares.
  
  <!-- entry: fix -->
- 7a75fd1: `]` on a brush held at its own max leaves the size it shares with other brushes as it was.
  
  <!-- entry: fix -->
- e063817: A tool option's step holds the value to its leaf's bounds with prefs-schema's `prefClampNumber`, as a prefs form does.
  
  <!-- entry: internal -->
- b2d7ddb: Options of a tool whose id has a dot, such as `path.brush`, read back from a prefs store.
  
  `toolOptionsPrefs` nests the tool's group a level per dot, where `prefsToolOptionValues` reads it.
  
  `toolOptionsPrefs` throws, naming the option, for an option key or shared key with a dot, and for a tool whose options would land inside another tool's option.
  
  <!-- entry: fix -->
- a0d7dfc: A `beginUiOngoing` that commits the action's prior handle tells subscribers it ended, even when the new handle never starts.
  
  <!-- entry: fix -->
- 7d77794: `beginUiOngoing` cancels the handle and returns `null` when the action's `start` ends every gesture itself.
  
  <!-- entry: fix -->
- 0c18df0: `useTools` throws when a `registry` key differs from its tool's `id`, or when two different tool objects share an id.
  
  Calls that used to pass silently now throw: a tool keyed under another name could never become active, and a second tool with a taken id quietly replaced the first. The same tool object in both `registry` and `ambient` still merges.
  
  <!-- entry: fix behavior -->
- abdc064: A Safari trackpad pinch zooms only the nested surface that takes it, such as a minimap over a canvas, rather than both.
  
  <!-- entry: fix -->
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [5f856dc]
- Updated dependencies [2c2ab71]
- Updated dependencies [e6b28fe]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [97f1f86]
- Updated dependencies [ec44e4c]
- Updated dependencies [174d6ef]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [29d293c]
- Updated dependencies [269320b]
- Updated dependencies [c3da788]
- Updated dependencies [ece64a6]
- Updated dependencies [d8007e8]
- Updated dependencies [d917fd4]
- Updated dependencies [b4acc4d]
- Updated dependencies [37c0385]
- Updated dependencies [fcc5602]
- Updated dependencies [bfc26b4]
- Updated dependencies [935346c]
- Updated dependencies [0046729]
- Updated dependencies [fcc5602]
- Updated dependencies [f6ee3ea]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [b6863aa]
- Updated dependencies [36dac61]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [ac8e807]
- Updated dependencies [fb47e9b]
- Updated dependencies [8257aa7]
- Updated dependencies [8c2d558]
- Updated dependencies [65e8ece]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [a947127]
- Updated dependencies [95bd84c]
- Updated dependencies [b7e560b]
- Updated dependencies [174d6ef]
- Updated dependencies [cfbecdb]
- Updated dependencies [9c2b3d6]
- Updated dependencies [03f84f2]
- Updated dependencies [8457029]
- Updated dependencies [22eec46]
- Updated dependencies [8fd3d6d]
- Updated dependencies [5b84825]
- Updated dependencies [516bc59]
- Updated dependencies [2338cee]
- Updated dependencies [57a59be]
- Updated dependencies [8887919]
- Updated dependencies [6943c8d]
- Updated dependencies [0e9f123]
- Updated dependencies [9078cfb]
- Updated dependencies [ff75b6f]
- Updated dependencies [19d0c9f]
- Updated dependencies [a2f20ae]
- Updated dependencies [fb96bd3]
- Updated dependencies [17fa534]
- Updated dependencies [53a1558]
- Updated dependencies [f50c6d9]
- Updated dependencies [4fb24ca]
- Updated dependencies [aedb49f]
- Updated dependencies [10dd276]
- Updated dependencies [c6f965b]
- Updated dependencies [3c7a87a]
- Updated dependencies [1b00300]
- Updated dependencies [22b57c5]
- Updated dependencies [2e12700]
- Updated dependencies [67968c3]
- Updated dependencies [158f868]
- Updated dependencies [ffcde61]
- Updated dependencies [19f8e39]
- Updated dependencies [c57e67c]
- Updated dependencies [201d32f]
- Updated dependencies [8e43f3f]
- Updated dependencies [5ffc43b]
- Updated dependencies [813a306]
- Updated dependencies [e0f4c91]
- Updated dependencies [df2ae04]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [67f9f88]
- Updated dependencies [bc67ae1]
- Updated dependencies [38e795b]
- Updated dependencies [e6871f1]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [7863d23]
- Updated dependencies [de8f61d]
- Updated dependencies [56784d5]
- Updated dependencies [b54ab5f]
- Updated dependencies [ec23b4e]
- Updated dependencies [0ecff6a]
- Updated dependencies [de8f61d]
- Updated dependencies [cbf6ee4]
- Updated dependencies [15e923d]
- Updated dependencies [6a59fd6]
- Updated dependencies [e90dcff]
- Updated dependencies [3a3ea2d]
- Updated dependencies [faf09b2]
- Updated dependencies [7977b94]
- Updated dependencies [b9f3a12]
- Updated dependencies [174d6ef]
- Updated dependencies [577b207]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [10ba95e]
- Updated dependencies [7618831]
- Updated dependencies [c3a9456]
- Updated dependencies [cd290f3]
- Updated dependencies [2907e97]
- Updated dependencies [9b7a29c]
- Updated dependencies [3cdeca9]
- Updated dependencies [d9af6f2]
- Updated dependencies [26aa3d2]
- Updated dependencies [00a0e96]
- Updated dependencies [85f85ba]
- Updated dependencies [adb1290]
- Updated dependencies [4bda721]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [ff4504e]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [7645aaa]
- Updated dependencies [24bca7a]
- Updated dependencies [0f60e3d]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [70076bc]
- Updated dependencies [4b3a525]
- Updated dependencies [15e923d]
- Updated dependencies [4c8749c]
- Updated dependencies [9057ecb]
- Updated dependencies [2823dca]
- Updated dependencies [1c43dbf]
- Updated dependencies [a3b1735]
- Updated dependencies [d01d5a2]
- Updated dependencies [bcc5c05]
- Updated dependencies [e11a52e]
- Updated dependencies [3744131]
- Updated dependencies [5477214]
- Updated dependencies [594d4ce]
- Updated dependencies [7e5b389]
- Updated dependencies [2e7bd80]
- Updated dependencies [6c3e486]
- Updated dependencies [e7bee92]
- Updated dependencies [7affd45]
- Updated dependencies [bef9c67]
- Updated dependencies [470d4be]
- Updated dependencies [2668893]
- Updated dependencies [7e5b389]
- Updated dependencies [6a9a3dc]
- Updated dependencies [e06225e]
- Updated dependencies [e0f4c91]
- Updated dependencies [38095a2]
- Updated dependencies [d30164d]
- Updated dependencies [04d5af6]
- Updated dependencies [04d5af6]
- Updated dependencies [c98a300]
- Updated dependencies [04d5af6]
- Updated dependencies [e7d580b]
- Updated dependencies [cdbafb8]
- Updated dependencies [3005391]
- Updated dependencies [3311dde]
- Updated dependencies [5b11625]
- Updated dependencies [afbe8c3]
- Updated dependencies [8bf1866]
- Updated dependencies [c4bcb94]
- Updated dependencies [7785bd5]
- Updated dependencies [e59f1ae]
- Updated dependencies [a8ff1e9]
- Updated dependencies [25e8f76]
- Updated dependencies [3a07b60]
- Updated dependencies [b73c8ef]
- Updated dependencies [6274bad]
- Updated dependencies [758459f]
- Updated dependencies [70213a5]
- Updated dependencies [b72cf48]
- Updated dependencies [b34f11e]
- Updated dependencies [04d5af6]
- Updated dependencies [5603bef]
- Updated dependencies [126d17f]
- Updated dependencies [d17a134]
- Updated dependencies [4e68cf0]
- Updated dependencies [ff5f066]
- Updated dependencies [f164d0e]
- Updated dependencies [586ca31]
- Updated dependencies [ba8d3a0]
- Updated dependencies [857e1fc]
- Updated dependencies [d868c48]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [4d31cf0]
- Updated dependencies [af132bc]
- Updated dependencies [2d57c94]
- Updated dependencies [f004638]
- Updated dependencies [3c27e36]
- Updated dependencies [3c27e36]
- Updated dependencies [ce5d609]
- Updated dependencies [dd5a540]
- Updated dependencies [4a4d7c9]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [6fcc7aa]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [56fda8d]
- Updated dependencies [f88d616]
- Updated dependencies [1c2c1ac]
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [429e80c]
- Updated dependencies [bd25e62]
- Updated dependencies [002ff57]
- Updated dependencies [7a7ea82]
- Updated dependencies [df1d23c]
- Updated dependencies [ca663c7]
- Updated dependencies [e01f958]
- Updated dependencies [97cce9d]
- Updated dependencies [9521334]
- Updated dependencies [12cfcfc]
- Updated dependencies [415e5b8]
- Updated dependencies [e68cb62]
- Updated dependencies [dc5efa8]
- Updated dependencies [510347b]
- Updated dependencies [8f28726]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [ff8c1f9]
- Updated dependencies [a6e8651]
- Updated dependencies [26cdc89]
- Updated dependencies [c11f37e]
- Updated dependencies [e39dbc5]
- Updated dependencies [98d2f9a]
- Updated dependencies [ad94222]
- Updated dependencies [cf2ad81]
- Updated dependencies [2b0def2]
- Updated dependencies [80b8f57]
- Updated dependencies [60c082d]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [1f05956]
- Updated dependencies [a8efdf5]
- Updated dependencies [774e9cc]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [1fe6cab]
- Updated dependencies [0481f49]
- Updated dependencies [b8bb2d4]
- Updated dependencies [6276cc6]
- Updated dependencies [6276cc6]
- Updated dependencies [677a841]
- Updated dependencies [b8bb2d4]
- Updated dependencies [cafdd8c]
- Updated dependencies [969aab0]
- Updated dependencies [61c9926]
- Updated dependencies [09dcf56]
- Updated dependencies [5024537]
- Updated dependencies [7489853]
- Updated dependencies [8fb09ad]
- Updated dependencies [ba7e062]
- Updated dependencies [0d977b8]
- Updated dependencies [371b695]
- Updated dependencies [d268d21]
- Updated dependencies [5dd240d]
- Updated dependencies [8b01b26]
- Updated dependencies [2c0f2fe]
- Updated dependencies [12816b7]
- Updated dependencies [6803209]
- Updated dependencies [f857c86]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/geom@2.0.0
  - @weasel-js/ui-input@2.0.0
  - @weasel-js/quantity@2.0.0
  - @weasel-js/gestures@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/cursor@2.0.0
  - @weasel-js/react@2.0.0
  - @weasel-js/history@2.0.0
  - @weasel-js/icons@2.0.0
  - @weasel-js/menu@2.0.0
  - @weasel-js/modes@2.0.0
  - @weasel-js/prefs-schema@2.0.0
  - @weasel-js/select@2.0.0

## 1.19.1

### Minor Changes

- d3a8b36: `undoKeyStep`, labkit's reading of an undo chord for a page-level handler, is exported from routing and core too.
  
  It skips a chord typed in a text field or already handled. labkit still exports it.
  
  <!-- entry: api -->
- 8cd600b: A middle-button drag pans the view under every tool on a canvas with the `view` preset. A `drag` binding names its button — `DragSpec.button`, written `drag(middle)` or `drag(secondary)` in a route, `primary` by default and `*` for any — and `middleDragPanContribution` adds the pan to a canvas without the preset. A press with another button only drags; one that no binding would drag is left to the browser. On a canvas that binds a secondary drag, a right-click opens its context menu on the release rather than the press.
  
  <!-- entry: rank=10 api new behavior pick -->
- ce1f1a7: A pen's eraser end presses, drags and draws on a canvas and on kit controls as its tip does; its barrel button is a secondary press.
  
  `isPrimaryPress(e)` and `pressButtonOf(e)` are new, exported from `@weasel-js/gestures` (and `isPrimaryPress` from `@weasel-js/routing` and `@weasel-js/core`): the one answer to which button a pointer press was made with.
  
  <!-- entry: fix api -->
- ca3a89a: A canvas shows the cursor of the tool its input goes to, so a tool the active mode bars no longer shows its cursor.
  
  `ToolsApi.routed` and `ContributionsApi.routed` name that tool: the newest held tool the mode allows, else the active tool if the mode allows it, else `null`.
  
  <!-- entry: fix api -->
- 687501a: `layoutBoxOf`, `clientScaleOf` and `canvasToClient` are exported: an element's CSS-pixel box and the scale it is shown at.
  
  <!-- entry: api -->

### Patch Changes

- 3fdf6ae: An action's `enabled` is handed a drop's world point as `at`, so it can refuse a drop by where it lands, and the drag's preview agrees.
  
  <!-- entry: fix -->
- 770768b: An ongoing action started by a long-press is handed the press's world point in `ctx.world`.
  
  <!-- entry: fix -->
- 25e3464: A throwing `active` predicate gets the dev warning a throwing `enabled` gets, once per action, instead of reading as off in silence.
  
  <!-- entry: fix -->
- 687501a: `clientToCanvas` answers in the element's own CSS pixels when an ancestor transform shows it larger or smaller.
  
  <!-- entry: fix -->
- 4ff8a4b: `ToolsApi.disengageHotkey()` releases the newest hold `engageHotkey` made, and leaves a tool held on its key (Space for the hand) held.
  
  <!-- entry: fix -->
- 2de6b88: A binding whose action's `enabled` throws declines the gesture, which goes to the next candidate, as the palette and menus already read it.
  
  <!-- entry: fix -->
- 9db6c05: Releasing one of two registrations of the same action or dep source leaves the other live where it sat.
  
  <!-- entry: fix -->
- 42f5a79: A tool taken out of the registry while it is active or held on a key hears `onDeactivate`, and a gesture it had in flight is canceled.
  
  A half-drawn pen path is discarded and the measure tool stops measuring, as on a switch to another tool. If the tool comes back while it still holds the slot, it hears `onActivate` again.
  
  <!-- entry: fix -->
- 72e6d28: Undo, redo and every `matchesKeyBinding` shortcut fire on a non-Latin keyboard layout. They read the letter the key bears, as canvas bindings already did.
  
  <!-- entry: fix -->
- 6289e51: Shift+wheel steps a tool's size at once on the first notch after the system clock is set back.
  
  <!-- entry: fix -->
- Updated dependencies [5159b4f]
- Updated dependencies [c9adfef]
- Updated dependencies [97be45c]
- Updated dependencies [71c3f85]
- Updated dependencies [58309aa]
- Updated dependencies [11a14fb]
- Updated dependencies [49caa4b]
- Updated dependencies [c2f8f12]
- Updated dependencies [8763373]
- Updated dependencies [de8f829]
- Updated dependencies [5159b4f]
- Updated dependencies [72e6d28]
- Updated dependencies [0a483ad]
- Updated dependencies [8cd600b]
- Updated dependencies [ce1f1a7]
- Updated dependencies [8ada2a6]
- Updated dependencies [039b7ad]
- Updated dependencies [d254251]
- Updated dependencies [87bf0a8]
- Updated dependencies [8725f6c]
- Updated dependencies [d5593b2]
- Updated dependencies [1da0762]
- Updated dependencies [9f44d6d]
- Updated dependencies [d11f1df]
- Updated dependencies [8562ebe]
- Updated dependencies [d40d869]
- Updated dependencies [250c105]
- Updated dependencies [a09ed24]
- Updated dependencies [8562ebe]
- Updated dependencies [72e6d28]
- Updated dependencies [2c3416d]
  - @weasel-js/ui-input@1.19.1
  - @weasel-js/quantity@1.19.1
  - @weasel-js/geom@1.19.1
  - @weasel-js/gestures@1.19.1
  - @weasel-js/history@1.19.1
  - @weasel-js/menu@1.19.1
  - @weasel-js/prefs@1.19.1
  - @weasel-js/react@1.19.1
  - @weasel-js/registry@1.19.1
  - @weasel-js/cursor@1.19.1
  - @weasel-js/icons@1.19.1
  - @weasel-js/modes@1.19.1
  - @weasel-js/select@1.19.1

## 1.19.0

### Patch Changes

- 6646205: `keySpecShortcut` gives no chip to a key binding that requires Ctrl or Meta beside `mod`, since a chip showing only `mod` names a different chord.
  
  <!-- entry: rank=-5 fix -->
- 976bdf2: The route-conflict check reports `mod+ctrl` and `meta+ctrl` as one chord on a Mac, as the matcher reads them.
  
  <!-- entry: rank=-5 fix -->
- d4c2b70: A tool held on a Ctrl or Meta hotkey lets its `mod` bindings fire with that key down, such as a Cmd binding under a Ctrl hold on a Mac. `mod` still requires its own key, and a `mod: false` binding still refuses the held key.
  
  <!-- entry: fix -->
- 82e3877: After one polygon or star is drawn, changing its sides or points in the options row, or with the arrow keys mid-drag, reaches the next one.
  
  <!-- entry: fix -->
- 020f69a: A key that types a character outside the BMP counts as one typed character for chords, `<select>` type-ahead and AltGr bindings.
  
  <!-- entry: fix -->
- 562c8a2: `browserReservedChord` no longer reports Ctrl+Q, or `{ mod, ctrl }`+Q, on a Mac as the reserved Cmd+Q.
  
  <!-- entry: rank=-5 fix -->
- a1911f5: `findConflicts` and `reportRouteConflicts` catch more pairs of key bindings that fire on the same keystroke.
  
  - Two owners' bindings that fire together only while one owner is engaged and the other idle, such as one owner's `engaged` binding against another's `initial` one on the same key.
  - Key bindings whose `code`s overlap, whatever keys they name.
  - A chord of a letter or digit against a binding naming the physical key that bears it, such as Mod+A against `code: 'KeyA'` under Mod, which both fire on a non-Latin layout.
  
  A pair that meets on several keys or codes is reported once. `@weasel-js/gestures` exports `chordCodesFor` and `CHORD_MODIFIERS`, the matcher's own rule for this, and reads only `KeyA`–`KeyZ` and `Digit0`–`Digit9` as bearing a letter or digit.
  
  <!-- entry: behavior api -->
- c0b44f0: `findConflicts` and `reportRouteConflicts` judge phases as the dispatcher ranks them. Bindings whose phases differ in specificity are no longer reported, since the more specific always wins; a `phase: '*'` binding and an `initial`-only one at the same rank now are, since both fire on one keystroke.
  
  <!-- entry: fix -->
- 7736185: A keymap stack's `open()` shows `usedWhileHeld: true`, and notifies subscribers, as soon as input arrives while a level's leader is held.
  
  <!-- entry: fix -->
- f63f932: A held press's `progress()` reads 0 rather than `NaN` when the clock or start is not a number.
  
  <!-- entry: rank=-5 fix -->
- a933054: `mergeMenuDefs` keeps every child of every merged menu, including one keyed `__proto__` or `~sep1`. The separator between two contributions takes the next free key.
  
  <!-- entry: rank=-5 fix -->
- ae820c2: A modifier role named like an `Object.prototype` member, such as `__proto__` or `toString`, resolves by its own keys.
  
  `roleKeysOf`, `resolveRoles`, `platformRoleKeys`, `rebindRoles` and `roleReader` all read it that way.
  
  <!-- entry: rank=-5 fix -->
- 8710c48: A multitouch gesture's `rotation` skips an angle that is not a finite number, rather than turning to `NaN` for the rest of the gesture.
  
  <!-- entry: rank=-5 fix -->
- 7d5ab0e: The route-conflict check no longer reports bindings gated by more kinds of rules that can never hold together.
  
  `rulesExclusive` now proves a compound rule exclusive of its `not`, the never-rule (`any` of nothing) exclusive of any rule, and an `any` exclusive of an `all` whose parts rule out each of its alternatives.
  
  <!-- entry: fix -->
- ef5634e: `setScratch` stores a slot named `__proto__` as an ordinary slot that `getScratch` reads back.
  
  <!-- entry: rank=-5 fix -->
- 7c02aa8: A tool option's size and strength steps move a value of any magnitude, including one below a millionth. On an option with no endless end, a step stops at the largest double rather than at `Infinity`.
  
  <!-- entry: rank=-5 fix -->
- 08c143e: A sweep skips a move to a point that is not a finite number, and hit-tests at most 4,096 points along any one move. Each move ends with a hit test at the point it went to.
  
  <!-- entry: fix -->
- 11ffe9f: A tool option keyed `__proto__` reaches its action: `toolOptionParams` and `heldToolOptions` read it as an option.
  
  <!-- entry: rank=-5 fix -->
- 81e2cf4: Shift+wheel size stepping takes at most 1,000 steps for one wheel event, so an enormous delta no longer hangs it.
  
  <!-- entry: rank=-5 fix -->
- 744af77: The route-conflict check no longer reports bindings whose rules exclude each other but are written the long way. `rulesExclusive` simplifies both rules first, reading `{ not: { any: [ALWAYS] } }`, a one-member `all`, or `not` of `not` as the constant it is.
  
  <!-- entry: fix -->
- 47a4976: Shift+wheel steps the active tool's `size` option: up grows it, down shrinks it.
  
  It is bound as `<tool>.wheelSize` for any tool whose options name a `size`, and while that tool is active it outranks the viewport's Shift+wheel sideways pan. The first event of a burst steps at once, so one mouse-wheel notch is one step; a trackpad's stream of small deltas steps once per 60 px of travel. It reads `deltaX` when `deltaY` is 0, since macOS sends a mouse's Shift+wheel as a horizontal one.
  
  <!-- entry: rank=10 new api -->
- 6bd1b2b: `specificity(spec, isMac?)` counts modifiers as the matcher resolves them on that platform, so `mod` beside the key it stands for counts once.
  
  `isMac` is new, optional, and defaults to this platform; the dispatcher ranks and records with its own.
  
  <!-- entry: fix api -->
- 45c01e4: A tool option set to ∞ on an `endless` number leaf acts at infinity, not at its default.
  
  The last-operation panel can keep it, and size and strength steps go from that end to infinity and back.
  
  <!-- entry: fix -->
- a7578e7: A tool option's size or strength step moves a value whose `step` is fractional, such as 0.1.
  
  <!-- entry: rank=-5 fix -->
- 0a82772: Tool options hold any prefs leaf, not only numbers, and a shared option is one value that every tool naming it reads and writes.
  
  An option names its shared key with `ToolOptions.share`; `shareToolOptions` lays a use site's share over a tool's own, `null` keeping an option per tool. Every read and write resolves its slot through `toolOptionSlot`, with `setToolOption`, `keepToolOptions` and `heldToolOptions` beside `toolOptionParams`. `ToolOptions.actionId` may name several actions. `toolOptionsPrefs` builds the prefs group a host keeps options in, a group per tool and one `shared` group with host-given defaults, and `prefsToolOptionValues` reads and writes them in a prefs store. `withToolOptionDefault` changes one option's default. A tuning marked `under` lies beneath every other tuning of its action. The size and strength step actions are exported as before.
  
  Breaking: `ToolOptionValues.get` returns `Record<string, unknown>`, and `set` takes any value and an owner, a tool's id or `SHARED_TOOL_OPTIONS`.
  
  <!-- entry: rank=10 breaking api new pick -->
- 3643214: A tool palette no longer draws an empty stack button for a stack that `withoutTools` cut down to nothing.
  
  `toolStacksOf` leaves such a stack out.
  
  <!-- entry: rank=-5 fix -->
- b80eae4: Ungroup, Delete and Cut are disabled while any node they would move, rewrite or remove is locked, and no longer throw from `run` then.
  
  They report the new `ActionDisabledReason.Locked`, labeled "Contains a locked item" in the ui's reason labels.
  
  <!-- entry: fix api -->
- Updated dependencies [aaeec8d]
- Updated dependencies [65ee9a0]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [c0845c1]
- Updated dependencies [cd3e070]
- Updated dependencies [b1309b2]
- Updated dependencies [998e8d4]
- Updated dependencies [c841997]
- Updated dependencies [253abc5]
- Updated dependencies [97e890d]
- Updated dependencies [87c8ed0]
- Updated dependencies [e3481a9]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
- Updated dependencies [0d828ef]
- Updated dependencies [0e15698]
- Updated dependencies [42e088a]
- Updated dependencies [214a57e]
- Updated dependencies [8a41dc2]
- Updated dependencies [433a5ad]
- Updated dependencies [b1309b2]
- Updated dependencies [01e5634]
- Updated dependencies [4ecaf12]
- Updated dependencies [3ed07dc]
- Updated dependencies [25b09cf]
- Updated dependencies [867f10c]
- Updated dependencies [d5a83f9]
- Updated dependencies [799636f]
- Updated dependencies [c09afdf]
- Updated dependencies [e36ca03]
- Updated dependencies [3b3289a]
- Updated dependencies [fbb67d5]
- Updated dependencies [68383ed]
- Updated dependencies [d83feb6]
- Updated dependencies [98a2b04]
- Updated dependencies [84e0536]
- Updated dependencies [994f696]
- Updated dependencies [994f696]
- Updated dependencies [994f696]
- Updated dependencies [7d98f63]
- Updated dependencies [d8ce575]
- Updated dependencies [8c040fd]
- Updated dependencies [020f69a]
- Updated dependencies [55f85bb]
- Updated dependencies [7a7c2ef]
- Updated dependencies [60b297c]
- Updated dependencies [3065fad]
- Updated dependencies [8c7c11a]
- Updated dependencies [8e09cb6]
- Updated dependencies [c6d9ee5]
- Updated dependencies [56a58c9]
- Updated dependencies [b1309b2]
- Updated dependencies [45373d0]
- Updated dependencies [041dbf7]
- Updated dependencies [4ff3e3e]
- Updated dependencies [785627a]
- Updated dependencies [3e4a895]
- Updated dependencies [302c660]
- Updated dependencies [0cff741]
- Updated dependencies [b1309b2]
- Updated dependencies [b62813d]
- Updated dependencies [f718790]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [f0c159d]
- Updated dependencies [886642a]
- Updated dependencies [a1911f5]
- Updated dependencies [b1309b2]
- Updated dependencies [9451076]
- Updated dependencies [365b49d]
- Updated dependencies [eaff448]
- Updated dependencies [6bd1b2b]
- Updated dependencies [b1309b2]
- Updated dependencies [30c0e8e]
- Updated dependencies [592f6ec]
  - @weasel-js/geom@1.19.0
  - @weasel-js/prefs@1.19.0
  - @weasel-js/cursor@1.19.0
  - @weasel-js/gestures@1.19.0
  - @weasel-js/quantity@1.19.0
  - @weasel-js/icons@1.19.0
  - @weasel-js/menu@1.19.0
  - @weasel-js/modes@1.19.0
  - @weasel-js/registry@1.19.0
  - @weasel-js/select@1.19.0
  - @weasel-js/history@1.19.0
  - @weasel-js/react@1.19.0

## 1.18.2

### Patch Changes

- 895ed9b: The eyedropper samples through chrome, and an exclusive claim no longer warns on a press its owner takes later.
  
  - The eyedropper's click consults the hit, so an exclusive chrome claim (a measurement under `measurementsContribution`, a selection handle) leaves it in contention and the active or held tool outranks the chrome's ambient binding. Before, a click on a measurement with the eyedropper active picked the measurement and sampled nothing. The dispatcher no longer reports an exclusive claim as dead at a press's eager `stage: 'press'` dispatch, where a claim owner binding only click and drag matches nothing: the press is dispatched again as the drag or click it settles into. Before, every such press logged `exclusive claim by "…" matched no binding` though the owner went on to take it.
- 3528360: Disabled menu rows say why, and actions inside list entries and objects latch.
  
  - A menu row drawn from a pref that a condition disables carries the pref's `disabledReason`, for boolean, enum, number, color, string and action rows and for every row inside an object, list or map it draws. A field or option with a reason of its own keeps it. Before, these rows were disabled with no reason, and an action row dropped even its action's own.
  - A prefs form and a selection panel draw an action pressed where its `activeIf` holds when the action is a field of a list's or a map's entry, or of an object. Before, only an action at the top of the form latched: the entry's `active` set from `applyPrefEntryConditions` was never read.
- 115c920: Fixes to labkit's chrome, trial keys and settings rail, and to how action and enum prefs report their state.
  
  - A trial may suppress `eyedropper`, `picked-color` and `snapshot-load` before they appear. Before, naming one in `suppress` threw until a lens mounted or a snapshot was saved, as naming a typo does.
  - `sectionTree` answers an action's `activeIf` against the config, as it does `showIf` and `enableIf`. Before, the rail form read the condition against its renested values, where nothing is at the config's paths, so the button never latched.
  - A lab header item's command carries the item's icon, shortcut text and danger grade, so a palette or menu running it shows what the header button does.
  - A held Mod+S saves one snapshot rather than one per key repeat.
  - The palette keeps a group's tools together where the group first appears, as every other region does. Before, it drew them in declaration order, and `TrialTool.group` said ungrouped tools sorted last, which nothing did.
  - `applyPrefConditions` names an action in `active` only where its `activeIf` was answered. Before, an action in a list's item whose condition reads the entry was reported active at `rows.*`, and `applyPrefEntryConditions` reported an entry's action active whenever its condition read anything but the entry.
  - A menu drawn from an enum pref carries each option's icon, description and disabled reason onto its row, as forms and selects already do; forge's Globals menu shows them.
- d416d0c: Fixes to press ownership, menus, tool sets and shortcuts in routing, and to cursor glyph lookup and mark placement.
  
  - A dispatcher leaves a press to an item inside it that opened a pointer session of its own before the dispatcher heard the press (an item listening natively rather than through React). Before, a press released in place on such an item also ran the surface's click binding.
  - `withoutTools` keeps the sets nested in the set it cuts from, so a stack inside one (path-tools' warp stack inside `RESHAPE_TOOLS`) is still a stack. Before, it flattened every nested set into plain ids. A nested set it empties is dropped.
  - A menu row asks `enabled` and `active` with the params its run hands `trigger`: the menu's own params and the point it opened at, as well as the variant's. Before, a row read only the variant's params, so an action judging the menu's params was shown disabled while `trigger` would run it, or the reverse.
  - `useCommand` compares `icon` by value, so an icon with a mark written inline (`{ name, mark }`) no longer replaces the action on every render.
  - `actionShortcuts` finds a variant's key through a binding whose `params` is a thunk.
  - `cursorFor` and `cursorGlyph` throw on a glyph or mark named like an `Object.prototype` member (`constructor`, `toString`) instead of baking it.
  - `placeCursorPath` (and `markedGlyph` through it) reads numbers written without a leading digit (`.5`), run together (`1.5.5`) or with an exponent (`1e-3`), and throws on a command whose numbers do not make whole points. Before, it misread the first three and dropped a trailing number.
- 19c6682: Fixes to shortcut chips, tuned actions, commands, gesture and UI-driven handles, the `key()` sugar and cursor angles.
  
  - `keySpecShortcut` and `actionShortcuts` give a key binding that requires `ctrl` or `meta` (without `mod`) no chip, as their docs say. Before, a Ctrl+Tab binding showed in menus and palettes as a bare `Tab`; an action bound that way now falls back to its next binding's chip, or shows none.
  - An action tuned with `params` (`ActionsRegistry.tune`, or the last-operation panel's session params) now has its `enabled` and `active` asked with those params beneath the call's, as `run`, `preview` and `cursor` already were. A trigger, menu row or palette entry no longer reads a tuned action as disabled, or not pressed, for want of a param the tuning supplies.
  - A handle opened by `beginUiOngoing` is out of flight before its `onEnd` runs, on `end()` and when a second `begin` auto-commits it, as a gesture's is. An `onEnd` reading the dispatcher no longer sees its own handle, and one that begins the same action again no longer has `onEnd` run twice.
  - `key('+')` is the plus key; it threw that the shortcut names no key. `'Mod++'` already read this way.
  - A cursor spec whose `angle` is NaN or infinite draws unrotated. Before, the baked cursor's hotspot read `NaN NaN`, so the browser dropped the cursor, and the painted tier drew nothing.
  - `useCommand` keeps its action across renders whose `keys` hold a new function in the same place, as an inline params thunk or target predicate is on every render, and the binding calls the latest one. Before, such a command was unregistered and registered again on every render.
  - An ongoing action whose `start` throws as a gesture opens it is caught and logged, as an immediate action's `run` is: the press is spent, nothing is left in flight, and the error no longer escapes into the pointer or key listener. A `start` deferred by `dragThresholdPx`, which runs on a later move, is not covered.
- 493a3d2: Fixes to how the gesture dispatcher ends held keys, carries and pointer sessions, and to which surface keeps the keys.
  
  - A key held over one view and released over another, or released by the window losing focus, ends its action with the context of the view that took the keydown (its `viewId` and that view's deps), not the view under the pointer.
  - A carry (`startCarry`) is canceled when the window loses focus, as the dispatcher's own drags are. Before, its next move after focus came back, with no button held, was read as a release and dropped the carry wherever the pointer then was.
  - A pointer session whose origin element leaves the document mid-drag cancels with `'lostcapture'` in Chrome, which sends `lostpointercapture` to the document rather than to the removed element. Before, the drag stayed live and committed on the release.
  - A press, wheel or right-click on a dispatcher mounted with `keyboard: false` (labkit's `FollowDispatch`, a sweeping `ToggleBar` or `OptionsBar`, `TrialOverview`) no longer takes the keys from the canvas that holds them. `ActionsRegistry.activate` takes `{ keys: false }` for this.
- 7457319: Fix route-conflict reports, a keymap hint's modifier names, a tuned variant's shortcut chip, mode keys beating the active tool's, and the tool cursor's painted mark.
  
  - The route-conflict check no longer reports a held tool or an ungated hotkey action against a hotkey action gated by an `eligible` rule, which outranks them whenever its rule holds.
  - `useContributions` now checks a keymap's own bindings, and entries held only on a key, for route conflicts; both went unchecked.
  - A keymap hint names a pointer gesture's modifiers as the platform's keyboard prints them (`Cmd-click` on a Mac, `Ctrl-click` elsewhere) instead of `Mod-click` or `Meta-click`. `describeKeymap` takes an optional `{ platform }`.
  - A tool's painted cursor is written again when only its mark changes.
  - A variant's shortcut chip in a menu, palette or bar shows a key whose binding fires that variant through a tuning's params.
  - Mode keys from `modeShortcuts` ride the ambient tier instead of the hotkey tier, so the active tool's own binding on the same key comes first: Enter finishes a slice cut (or a pen or spiro path) instead of entering Path Edit, and inside Crop instead of committing it. A tool that declines the key still lets the mode take it.
  - The route-conflict check reports a hotkey-tier action (a tool shortcut, a keymap leader, `scope: 'hotkey'`) whose binding matches a tool's, which it outranks whenever that tool is active. `Conflict.shadows` marks such a report.
- b188aea: Fixes to the last operation, tunings, held previews, merged menus, tool options, scratch keys, `freshId`, cursor sizes and the scoping dim.
  
  - Adjusting the last operation after its action was unregistered, or while its `enabled` refuses, leaves the operation, the history and the selection as they were, and `adjust` returns `false`. Before, it undid the operation and put nothing in its place.
  - A tuning's params reach an action that declares a `params` form as the registry lists it, so `invokedParams` names them and a variant's shortcut chip shows for a binding that fires the variant through the tuning.
  - A held tool option that is NaN or infinite reads as its default, so the bracket keys step it again instead of leaving it NaN. An option named like an `Object.prototype` member (`toString`) reads its default.
  - `getScratch` reads a key named like an `Object.prototype` member as unset until it is written, instead of handing back the prototype's function.
  - A cursor glyph whose `size` or `worldRadius` is NaN, infinite, zero or negative draws at the default size, instead of baking `NaN` into its image, which the browser drops.
  - `createScopingDim` holds `dimAlpha` to [0, 1] and reads NaN as `OUT_OF_SCOPE_ALPHA`.
  - An action held through `holdPreview` asks its `enabled` again at the release, and runs nothing when it now refuses; the preview still comes down.
  - `freshId` numbers from 1 when `from` is NaN or infinite. Before, a NaN `from` looped forever when `base-NaN` was taken.
  - Two menu contributions sharing a key no longer overwrite a key already spelled `key~n`: the second takes the next free `~n`.
- 3b10455: Fixes to how an ongoing action's handle is started and ended.
  
  - An ongoing action held back by `dragThresholdPx` whose `start` throws when the drag crosses the threshold now ends the drag: the error is logged once, nothing is left in flight, and no later move of that drag calls `start` again. Before, the error escaped into the pointer listener and every later move of the drag tried `start` again. The next press starts as usual.
  - An ongoing action bound to an input that nothing later continues (a key, a click, a wheel, a Safari pinch) is still started on each firing, and the handle a second firing replaces is now ended with `'commit'`. Before, two presses of its key ran `start` twice and only the second handle's `onEnd` ever ran. The latest handle stays in flight until the next firing or a cancel-all, as before; bind such an action to `key-held` or a drag to give it an end of its own.
  - A handle whose `start` tore the dispatcher down synchronously (a `flushSync` that unmounts the canvas, say) is ended with `'cancel'` as soon as `start` returns, rather than left in flight after the teardown.
- 5d2451b: Cmd-click toggles and Shift-click selects a range, by default. This changes the defaults: anyone relying on Shift-click toggling a node, or on Cmd-click picking past groups, has to move.
  
  - `useSelection`'s `extend` key now defaults to Cmd on Apple platforms and Ctrl elsewhere, and `range` defaults to Shift. Passing `extend: 'shift'` keeps the old behavior: Shift toggles and nothing ranges.
  - On a canvas, a Shift-click selects every node a click there could select whose center lies in the box the last node clicked and the pressed one span, read where each is drawn (turned and framed), of any kind. A group whose center lies in the box comes whole; inside an entered group, the range stays inside it.
  - `select.deep`, which selects the node under the pointer past every group, moves from Cmd-press to Cmd+Alt-press (Ctrl+Alt off macOS). With Shift it ranges among the nodes around the one it picked.
  - `UseSelectToolOptions.between` sets what a range covers; `useSelectTool` defaults it to the box rule above, and `useSelectToolWith` without it walks the selection's order. `SelectionApi.applyClick` takes the range as an optional third argument, and `@weasel-js/select`'s `SelectContext` takes it as `between`, ahead of `order`.
  - `<SceneCanvas>` sources a `selectRange` dep: the range its select tool applies, read by an action that applies a click outside the tool. A diagram's edge-label click uses it, so Shift-click on a label ranges by the same box rule instead of by paint order.
- 8d97dd3: Two 3D views on one surface each look through their own camera.
  
  - `<CanvasView deps>` takes deps of the view's own, which actions dispatched inside it read in front of the surface's. A 3D host passes the `camera3d`, `nodeAtPoint` and `poseDescriptor` it built for that view's camera, so a press, a drag and an orbit in the view all use it. The view's camera, selection, `hitAt` and dispatcher stay its own.
  - `<SceneCanvas geometry={{ pickEvery }}>` receives the view a pick is asked for as a second argument, whose new `viewId` field names it (`null` or absent for the surface). `RegionPickView` (`HitTestView`) carries the same field.
  - An immediate action's params carry `viewId`, as `InvocationCtx` already did, and the select tool hands it to its `pickEvery` and `pickBest`.
  - `Action.enabled` takes the view the event landed in as a fifth argument, `viewId`. `group.enter` picks through it, so a double-click in a view enters the group that view shows, and a hover in a view (`onHover`, `RuleCtx.hover`) names what that view shows.
  - kernel3d's `ViewportSource` takes the view id it is asked for, and `createNodeAtPoint`, `createAreaSelect` and `createPoseDescriptor` take the view they serve, as does `createSnap` through its `viewId` option. The new `createPickEvery(world)` is the `geometry.pickEvery` for a 3D world, casting from the asking view's camera. A `viewport` function that took some other optional argument no longer fits `ViewportSource`.
- Updated dependencies [115c920]
- Updated dependencies [d416d0c]
- Updated dependencies [19c6682]
- Updated dependencies [b57c3e3]
- Updated dependencies [0e5661d]
- Updated dependencies [707636a]
- Updated dependencies [b188aea]
- Updated dependencies [d373a31]
- Updated dependencies [5d2451b]
  - @weasel-js/prefs@1.18.2
  - @weasel-js/cursor@1.18.2
  - @weasel-js/gestures@1.18.2
  - @weasel-js/select@1.18.2
  - @weasel-js/react@1.18.2
  - @weasel-js/history@1.18.2
  - @weasel-js/modes@1.18.2
  - @weasel-js/registry@1.18.2
  - @weasel-js/menu@1.18.2
  - @weasel-js/icons@1.18.2
  - @weasel-js/geom@1.18.2
  - @weasel-js/quantity@1.18.2

## 1.18.1

### Patch Changes

- 7a33153: Describe and grade actions in data, and give each variant its own state
  
  - An action takes a `description`, which a toolbar button reads as its tooltip, and a menu row and a palette row as their hint, and a `grade` (`'danger'` for one that destroys something), which a menu row and a palette row draw in their grade's color and a toolbar button shows while pointed at. A variant may set its own of either, and its own `shortcut` text; each falls back to the action's. `ActionItem` carries all three, resolved.
  - `enabled` is handed the params a run would get as its fourth argument, and `active` as its second, so the variants of one action can each be pressed or unavailable on their own: align left pressed while right is not, Bring Forward unavailable at the top of the stack. Bars, menus and the command palette ask once per variant, and the dispatcher hands the gate a binding's `opts.params`, so a key for one variant runs only when that variant can. An action that ignores the new argument behaves as before.
  - `useCommand` takes `shortcut`, `preview`, `settings`, `description` and `grade`, and hands its `enabled` and `active` the params asked about. `CommandSettings` is an `ActionSettings` whose `read` takes no deps.
  - `@weasel-js/menu`: an item and a submenu row take `description` and `grade` (`MenuGrade`, the theme's `Grade`), and a submenu, number, color and text row take `disabledReason`. ui's menu rows show a reason or a description in their tip and as their accessible description; hud's canvas menus draw a graded row's label in its color and describe a row to assistive tech the same way. `HudAccessibleNode` takes a `description`, mirrored as `aria-description`.
  - `BarActionButton` takes a `grade`, and `useLeafAction` answers a `description` (the leaf's, else the action's) and a `grade`.
- 112f6bb: Name an icon with a mark in data
  
  - Every field that names an icon takes an `IconSpec`: a ref, or `{ name, mark }` for a subject with a mark set in its corner. That covers an action's and a variant's `icon`, a tool's `presentation.icon`, `useCommand`'s, a pref's and a group's, labkit's chrome, tool and builder items, path-tools' stroke-click tools, diagram stencils and types, forge globals, paint kinds, `SelectionPanel` sections, and `Bar`'s and `ActionBar`'s icons. A bare ref still works everywhere one did.
  - `@weasel-js/icons` exports `IconSpec`, `iconParts`, `iconSpecRefs` and `toIconSpec`, which reads a spec from JSON. It also exports `markLayers`, `ICON_SLOTS`, `ICON_FRAME` and `ICON_STROKE`, the slot geometry `<Icon mark>` used to keep in ui, so every renderer sets a mark the same way.
  - `<Icon name>` takes a spec, and its `mark` prop replaces the spec's. `resolveIcon` and `actionIcon` draw a spec's mark.
  - hud's canvas menus draw a row's mark, cutting the subject around it. `iconCommands(icons, spec, at)` is exported beside `glyphCommands`.
  - The schema editor's icon field picks a mark from the `Marks` group and writes `{ name, mark }`.
  - Code reading a field that was `IconRef` and is now `IconSpec` should read its refs with `iconSpecRefs` rather than assume a string. The devtools snapshot writes a spec's icon as `name + mark`.
  - The boolean crop glyph no longer uses a `clipPath`, which hud's canvas renderer skipped, drawing the whole disc filled.
- 860ab3b: Describe tools and stack tool sets in data, and give forge's global options icons, descriptions and disabled states
  
  - `ToolPresentation.description` says what a tool does. `ToolPalette` reads it in a tool's tooltip in place of the label, the shortcut after it, for a lone button and for a stack's face; `ToolButton` takes `description` for the same. `StrokeClickToolSpec`, `DiagramStencil` and `ContainerStencil` carry one into the tools they build.
  - A tool set can be a stack: `toolSet(id, members, { stack: true })`. `ToolPalette` gives each stacked set inside its `include` one button, and its `stacks` takes sets beside id lists; given, `stacks` replaces the stacks `include` would give. `toolStacksOf(entries)` lists them. `withoutTools` keeps a set's `stack`. `WARP_TOOLS` is now a stack, so a palette including it shows the three warps on one button.
  - `Select` options and `SelectItem` take `description`, a line under the label in the list, and `disabledReason`, read in its place while the option is disabled. Both become the row's accessible description.
  - forge's `GlobalDeclaration` options are `GlobalOption`s, which add `icon`, `disabled`, `disabledReason` and `description`; the globals toolbar draws all four. A lab value naming a disabled option falls back to the nearest enabled one, as one `shows` hides does.
- Updated dependencies [7a33153]
- Updated dependencies [7537af5]
- Updated dependencies [112f6bb]
- Updated dependencies [4dd9285]
  - @weasel-js/menu@1.18.1
  - @weasel-js/cursor@1.18.1
  - @weasel-js/icons@1.18.1
  - @weasel-js/prefs@1.18.1
  - @weasel-js/gestures@1.18.1
  - @weasel-js/geom@1.18.1
  - @weasel-js/history@1.18.1
  - @weasel-js/modes@1.18.1
  - @weasel-js/quantity@1.18.1
  - @weasel-js/react@1.18.1
  - @weasel-js/registry@1.18.1
  - @weasel-js/select@1.18.1

## 1.18.0

### Patch Changes

- 4161bcd: Fixes from an audit of core's canvas, tools and input:
  
  - A paste that lands in a container or on a page puts the members of a pasted envelope group where they were drawn; they were stored in world coordinates under the container's frame and landed offset by it.
  - An Alt-drag clone snaps to its own source, which stays where it was. `SnapBegin` takes `exclude`, the nodes that offer no targets, which defaults to `ids`.
  - A Shift-drag on empty canvas marquees and adds what it takes to the selection; the select tool's marquee forbade Shift, so it did nothing.
  - A drag started with a modifier already held now starts: every shape tool (rect, ellipse, line, polygon, star, text, sticky, image, pencil, diagram stencils) with Shift, Alt or Ctrl; move, resize, rotate, clone and measure with Shift or Ctrl; anchor and handle drags, the anchor marquee, balance grips and diagram waypoints with the keys their roles read. Their bindings left those keys out, which the matcher reads as forbidden. `roleMods(roles)` builds a binding's `mods` from an action's modifier roles, and `INSERT_DRAG_MODS` is the insert drag's.
- 26f3d8f: A keystroke the dispatcher holding the keys does not take now goes on to the other dispatchers listening on the same element, so in a labkit 3D lab Shift+F10 and the ContextMenu key open the trial camera's menu after a click in the pane.
  A wheel over a surface nested inside another dispatcher's surface goes to the nested one first, and to the outer one only when the nested one leaves it.
  A press or a right-click on a nested surface no longer also runs the click, drag or menu bindings of the surface around it; a right-click the nested one does not take still reaches the outer one.
  A dispatcher with `claimKeys` takes the keys again when the registry it dispatches on changes.
- 5c6d898: Fixes from a second audit of gesture recognition and input routing:
  
  - A three-finger tap whose fingers lift in the order they landed is a `multiTouchTap` again; it was rejected because the centroid of the last two fingers was compared with that of the first two. A tap also reports its peak finger count when fingers lift and land again during it.
  - A long-press or a canceled press between two clicks ends the double-click sequence, as a drag already did, so the next click is not a double click.
  - A wheel counted in pages scales its horizontal delta by the canvas width, not its height.
  - A held key that went down with Cmd is released when Cmd comes up: macOS sends no keyup for a key released while Cmd is down, so a `key-held` binding on Cmd+key stayed engaged.
- b93c1dd: Fixes from an audit of ui-logic, editor and the icon packages, and one definition each for decisions several packages answered separately:
  
  - The icons plugin reads the namespace of an `icons.gen` compiled to JavaScript, so its `icon()` calls are rewritten as a TypeScript one's are.
  - Releasing an icon table a second time no longer bumps the registry's version and notifies its subscribers.
  - `envPx` reads a token set to a bare `0` as 0px, as CSS does, instead of using its fallback or throwing.
  - New in geom: `trimNumber(n, places = 6)`, which pathToD, svg and the renderer's mesh writer now share. The mesh writer kept four decimal places where its comment said it matched svg's six; it now writes six.
  - New in geom: `rectBetween(ax, ay, bx, by)`, the rect two corners span, used by core's drag rect, marquee, area select, anchor marquee, insert extent, measurement and parallax, and by diagram's segment boxes.
  - New in registry: `freshId(base, taken, opts)`, the first free numbered id, used by core's `nextPageId`, diagram's stage, wire, group and sequence ids, and labkit's snapshot names.
  - paint exports `byteHex` and `lerpHueDeg`. core's `withAlpha01` and p-touch's lbx colors write hex through the first. theme's ramps blend hues through the second, so two anchors exactly opposite now blend the positive way round, as CSS's `shorter` does, where before they went the negative way.
  - gestures' `matchKey` takes a readonly key list, and routing's key bindings match through it.
  - ui-logic's `clampTo` is now geom's `clamp` under another name, and is deprecated.
- bdf1a62: `getAlpha01` reads the alpha of a `#rgba` color too, where it used to answer 1, so `mergeAlphaFromPrev` keeps a short-form color's alpha.
  The debug overlay's `ids` feature labels nodes on its own; before, it drew nothing unless `bounds` was on as well.
  A devtools panel no longer misses a change made while the page was sending it the previous change notice.
  `usePublishPointer` clears the pointer when a press that left the element is canceled outside it, as it already did when one was released there.
  `@weasel-js/core` exports the types its own hooks and defaults are written in: `IconRegistry`, `IconGlyph`, `IconEntry`, `IconVariantState`, `IconVariantLoader`, `Palette` and `PaletteEntry`.
- 9b7e5c7: Fixes from an audit of theme, routing and prefs:
  
  - An axis value, a token name or a tool id that matches the name of an `Object.prototype` member (`toString`, `constructor`) now reads as any other name. Before, `fullSelection` kept `{ mode: 'toString' }` and resolved a function as a token's value, `resolveTokens` resolved a token named `constructor` to `Object`, `flattenTokens` reported such a token as a duplicate, `loadDTCG` filled a mode that lacked the token with `Object`, and `useTools` answered `has('toString')` with true.
  - `useColorModePreference` reads the stored choice again when `storageKey` changes. It kept the old key's choice and wrote it into the new slot on the next `setPreference`.
  - `prefsCss` leaves out a held color whose text could end its declaration or its rule, as it already escapes a string or an enum option.
  - `applyTheme` leaves out a token whose value has `;`, `{` or `}` outside a quoted string, or a quote left open, and warns once in development, as `ThemeProvider` warns of an unknown axis value. Such a value, which a theme built from prefs can carry from storage, ended the theme's rule and wrote rules of its own.
  - `prefDisplayBounds` converts a number leaf's `step` into its display unit without rounding, then rounds it up to the smallest step the unit's `precision` shows, so a step always changes the shown value and never moves less than declared: 1 mm shown in whole centimeters steps by 1 cm. A step that rounded to nothing fell back to the declared step in stored units. `resolvePrefUnit` gives `toDisplayExact`, the unrounded conversion, and `precision`.
- a1f2242: Add `sweepAction`: an action bound to a drag that sets each item of a surface the pointer crosses, and a `sweep` prop on `ToggleBar` (multiple mode) and `OptionsBar`, which sets every segment a drag reaches to what the press set the pressed one to. `sweep` takes `true` or a function that decides per press (`SegmentSweep`).
  
  `useGestureDispatcher` takes `controls: 'take'`, for a surface whose buttons are its items: presses on them are dispatched, and the pointer is captured only once a press becomes a drag, so a click still reaches the button. A dispatcher now gives up a press that an element inside it opened its own pointer session for, so an item's drag beats its surface's gesture. A `PointerSession` gains `capture()`.
- Updated dependencies [b7ef242]
- Updated dependencies [26e836e]
- Updated dependencies [206b78d]
- Updated dependencies [b4163e6]
- Updated dependencies [a78c393]
- Updated dependencies [c02f028]
- Updated dependencies [5c6d898]
- Updated dependencies [cfe8a8a]
- Updated dependencies [b93c1dd]
- Updated dependencies [12c538a]
- Updated dependencies [d83476e]
- Updated dependencies [89b2c65]
- Updated dependencies [9b7e5c7]
- Updated dependencies [56e54c0]
- Updated dependencies [229d0e7]
- Updated dependencies [1e0adbb]
- Updated dependencies [bdb314c]
- Updated dependencies [69988f1]
- Updated dependencies [479c893]
- Updated dependencies [e3ce292]
  - @weasel-js/geom@1.18.0
  - @weasel-js/prefs@1.18.0
  - @weasel-js/quantity@1.18.0
  - @weasel-js/react@1.18.0
  - @weasel-js/history@1.18.0
  - @weasel-js/gestures@1.18.0
  - @weasel-js/icons@1.18.0
  - @weasel-js/registry@1.18.0
  - @weasel-js/menu@1.18.0
  - @weasel-js/select@1.18.0
  - @weasel-js/cursor@1.18.0
  - @weasel-js/modes@1.18.0

## 1.17.3

### Patch Changes

- 5bda052: A command can say why it is disabled in its own words: `useCommand`'s `enabled` may now return a sentence, as an action's `enabled` already could, and the palette and bar buttons show it the way they show an action's. Menus now say why too: a menu item entry carries `disabledReason`, `resolveMenu` fills it from the action's or command's answer, and a DOM menu shows a disabled row's reason in a tooltip once the highlight rests on the row, keeping its shortcut, and gives it to assistive tech as the row's description.
- 778f26d: When the canvas holding the keys unmounts, the keys now go back to the canvas used before it that is still mounted, including one that took them with `claimKeys`, instead of to no canvas. Closing a lightbox canvas that was pressed in no longer leaves the board beside it deaf to Cmd+Z until it is pressed again. Of two canvases on one actions registry, the first to unmount keeps the keys for the other, and a canvas whose listeners are bound again (a channel switched on or off) keeps them. A hand-built `ActionsRegistry`'s `dropKeys()` now means "leave the key order", called once the last canvas on that registry unmounts.
- 778f26d: A key or a paste typed inside an open modal dialog no longer reaches a canvas behind it: a dialog with `aria-modal="true"`, a `<dialog>` opened with `showModal()`, or a dialog that has made the canvas inert or `aria-hidden`, as React Aria's modal dialogs do. Backspace on a button in a dialog no longer deletes the selection behind it. A canvas inside the dialog keeps its keys.
- Updated dependencies [5bda052]
- Updated dependencies [778f26d]
- Updated dependencies [13c6f66]
  - @weasel-js/menu@1.17.3
  - @weasel-js/gestures@1.17.3
  - @weasel-js/geom@1.17.3
  - @weasel-js/cursor@1.17.3
  - @weasel-js/history@1.17.3
  - @weasel-js/icons@1.17.3
  - @weasel-js/modes@1.17.3
  - @weasel-js/prefs@1.17.3
  - @weasel-js/quantity@1.17.3
  - @weasel-js/react@1.17.3
  - @weasel-js/registry@1.17.3
  - @weasel-js/select@1.17.3

## 1.17.2

### Patch Changes

- 25bbbd5: The last operation lets go once an adjustment leaves more than one history entry. It used to stay adjustable with no entry to undo, so the next change in the panel ran the action again on top of the previous result instead of in its place.
- b81f560: The select tool now reads the selection's own keys. `SelectionApi` gains `intentOf(modifiers)`, which says whether a click would replace, toggle or range under the configured `mode`, `extend` and `range`. `select.pick` and `select.deep` ask it instead of assuming Shift extends. Under `useSelection({ mode: 'multi', extend: 'meta', range: 'shift' })`, a Cmd-press on a member of a multi-selection now toggles it on the press, and `extendClickLocked` now holds back the Cmd toggle and the Shift range rather than a Shift press that would only replace.
  
  Breaking for anything that implements `SelectionApi` itself: it must now provide `intentOf`. `intentOf` from `@weasel-js/select` answers it for any policy.
- Updated dependencies [5cb2995]
- Updated dependencies [dd926dc]
- Updated dependencies [c08dc7d]
- Updated dependencies [963e595]
- Updated dependencies [1dda7c2]
- Updated dependencies [4c781a6]
- Updated dependencies [8eed13c]
- Updated dependencies [47679f8]
- Updated dependencies [9298f90]
- Updated dependencies [a08b740]
- Updated dependencies [5f8b357]
- Updated dependencies [29f15a5]
- Updated dependencies [90024bc]
- Updated dependencies [df46c46]
- Updated dependencies [ffacbd8]
  - @weasel-js/quantity@1.17.2
  - @weasel-js/geom@1.17.2
  - @weasel-js/history@1.17.2
  - @weasel-js/menu@1.17.2
  - @weasel-js/modes@1.17.2
  - @weasel-js/prefs@1.17.2
  - @weasel-js/react@1.17.2
  - @weasel-js/gestures@1.17.2
  - @weasel-js/cursor@1.17.2
  - @weasel-js/icons@1.17.2
  - @weasel-js/registry@1.17.2
  - @weasel-js/select@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/cursor@1.17.1
  - @weasel-js/geom@1.17.1
  - @weasel-js/gestures@1.17.1
  - @weasel-js/history@1.17.1
  - @weasel-js/icons@1.17.1
  - @weasel-js/menu@1.17.1
  - @weasel-js/modes@1.17.1
  - @weasel-js/prefs@1.17.1
  - @weasel-js/quantity@1.17.1
  - @weasel-js/react@1.17.1
  - @weasel-js/registry@1.17.1
  - @weasel-js/select@1.17.1

## 1.17.0

### Patch Changes

- b9f95c2: A drag bound to an action with a `dragThresholdPx` goes to the next binding when that action declines once the threshold is crossed. It used to hold the drag to its end doing nothing, so a press another binding would have taken did nothing.
- 3c517d9: Keys that edit the document now wait for an in-flight gesture to end, as Delete and the arrow nudges already did. Pressed mid-drag, Transform Again and Duplicate made copies, Flip turned what was being dragged, Group and Ungroup reparented it, the arrange keys reordered it, Undo and Redo replayed history under it, and the path and anchor joins rewrote it, all before the release committed the drag over the result.
  
  `@weasel-js/routing` exports the phase these bindings carry as `BETWEEN_GESTURES`, the one the offhand tools and mode shortcuts already used.
- c5f7685: A tool held on a modifier hotkey refused its own gestures, because that modifier is down through every one of them and a binding that leaves a modifier out forbids it. The eyedropper, held on Alt by default, never sampled. While a tool holds the hotkey slot on Alt, Shift, Ctrl, or Meta, its bindings that do not name that modifier now take it held; a binding that names it, `false` included, keeps what it says.
- c59a02a: A modifier pressed or released mid-drag reaches the drag at once. A drag used to see a new Shift, Alt, Ctrl or Cmd only on the pointer's next move, so a resize held still while Shift went down kept its free aspect until the pointer moved, and a release right after kept the old modifiers' result.
- e6cf896: An arrow key pressed mid-drag no longer nudges what the drag is moving. The nudge and anchor-nudge keys now wait until no gesture is in flight, as Delete does. And a binding gated to no gesture in flight (`phase: [{ channel: '*', phase: 'initial' }]`, as on Delete and Escape) now sees a drag no entry owns, such as `move`'s own default binding, which it used to miss.
- Updated dependencies [f7dc7c8]
- Updated dependencies [6539d70]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [b37adcc]
- Updated dependencies [8bcf2c8]
- Updated dependencies [5d66b8b]
- Updated dependencies [3a4cc62]
- Updated dependencies [4264abb]
- Updated dependencies [d53bb96]
- Updated dependencies [454e8e1]
- Updated dependencies [9778eee]
  - @weasel-js/react@1.17.0
  - @weasel-js/geom@1.17.0
  - @weasel-js/history@1.17.0
  - @weasel-js/menu@1.17.0
  - @weasel-js/prefs@1.17.0
  - @weasel-js/quantity@1.17.0
  - @weasel-js/modes@1.17.0
  - @weasel-js/gestures@1.17.0
  - @weasel-js/cursor@1.17.0
  - @weasel-js/icons@1.17.0
  - @weasel-js/registry@1.17.0
  - @weasel-js/select@1.17.0

## 1.16.2

### Patch Changes

- 8f2e1e1: Export, as types only, the declarations the public `.d.ts` files already named but no entry exported: core's
  `GestureLifecycleOptions`, renderer's `BatchStage`, and `ScopeNode`, `DepNode`, `ToolNode` and `LastOperationKeeper`
  from `@weasel-js/routing/react`. A consumer whose own declaration emit has to name one of them no longer gets TS2742.
- 0233f80: Keys go where a press or a scroll landed, not to whichever dispatcher heard it last. Of nested surfaces, the
  innermost one the event landed in takes them, though the wheel listens in the capture phase; of two dispatchers on
  one surface, the first attached does. In labkit's 3D lab, whose trial camera listens on the instrument's own pane,
  undo, delete and select all work again.
- 847875c: Keep a scene's marks on an output target's dot grid. The document holds the grid as `kit:outputGrid` (`OUTPUT_GRID_KEY`), so setting it is an undoable edit. A scene's new `quantize` option takes a `QuantizeRule`: its `stored` half answers the pose or data the document holds on the grid, and runs on every committed write, on every node when the grid changes (in the same undo entry), on a document as it is built or loaded, and on resize, move and insert previews; its `drawn` half answers where the scene walk draws a node, while picking keeps the stored pose. core adds `quantizeSize` and `outputGridOf`; geom adds `snapToPitch` (whole dots, never below one) and `alignToGrid`. The `insert` dep gains `peek`, the node `build` would insert with no id minted and the palette not advanced, which core's insert dep and diagram's stencil insert implement; an `insertPreview` overlay's new `lands` fits the preview to where the quantize rule lands the shape.
- Updated dependencies [944faa2]
- Updated dependencies [847875c]
  - @weasel-js/geom@1.16.2
  - @weasel-js/menu@1.16.2
  - @weasel-js/gestures@1.16.2
  - @weasel-js/cursor@1.16.2
  - @weasel-js/history@1.16.2
  - @weasel-js/icons@1.16.2
  - @weasel-js/modes@1.16.2
  - @weasel-js/prefs@1.16.2
  - @weasel-js/quantity@1.16.2
  - @weasel-js/react@1.16.2
  - @weasel-js/registry@1.16.2
  - @weasel-js/select@1.16.2

## 1.16.1

### Patch Changes

- 9533421: A scene canvas can bound its view to its content. `<SceneCanvas viewBounds="content">` keeps the view within what the scene draws plus a 200-pixel margin, and `viewBounds={{ content: { margin, include } }}` sets the margin, in screen pixels, and adds world rects that count as content though nothing draws them, such as a page. The content is every visible root's drawn bounds and whatever a gesture in flight proposes, read at each write to the view, so dragging content outward takes the bounds with it. A write never moves the view further from the content than it already is. A fixed world rect works as before. Exports `ContentViewBounds`, `SceneCameraProps`, and `DEFAULT_CONTENT_MARGIN`.
  
  A drag held near the canvas's edge scrolls the view. It runs for a drag whose `OngoingHandle` sets the new `autoPan` flag, which move, resize, insert, clone, the anchor and segment drags, marquee, and lasso now do. Each frame the view scrolls, faster the closer the pointer is to the edge, and the dispatcher sends the held pointer's move again so the drag follows. `viewport={{ edgePan }}` turns it off with `false`, or takes an `EdgePanOptions` with `zone`, `speed`, and `limit`. `limit` holds the drag's pointer inside a world rect, or `{ past }` world units past the content as it stood when the drag began, so what the drag moves stops there and the scroll stops with it. `useGestureDispatcher` takes a `heldPointer` callback, handed a `HeldPointerFeed` that reports the held pointer and sends its last move again.
  
  `viewport.zoom` has a Fit Content variant, `viewport.zoom:fit`, on Cmd-Alt-0, matched by the physical key so Option's character on a Mac doesn't stop it. It fits the view to the `view` dep's new `contentBounds()`, which `<SceneCanvas>` wires. Cmd-0 is unchanged.
- 017246d: A number leaf whose unit sets `precision` now shows that many places, trailing zeros included: `1.5` at `precision: 2` reads `1.50`, so a column of them lines up. The field, a menu's number row and the unit's `format` (tooltips, dialog summaries) all agree, and a leaf's own `display` still wins. Typing is left alone until the field commits. This changes what existing precision units show: the default node properties' rotation, at `precision: 1`, reads `45.0°` where it read `45°`. `resolvePrefUnit` returns the unit's `display`, and `formatUnit` takes a `pad` option (its options are exported as `FormatUnitOptions`).
- Updated dependencies [3afef45]
- Updated dependencies [5a2e82a]
- Updated dependencies [25a1ff7]
- Updated dependencies
- Updated dependencies [017246d]
  - @weasel-js/geom@1.16.1
  - @weasel-js/history@1.16.1
  - @weasel-js/registry@1.16.1
  - @weasel-js/prefs@1.16.1
  - @weasel-js/quantity@1.16.1
  - @weasel-js/cursor@1.16.1
  - @weasel-js/icons@1.16.1
  - @weasel-js/menu@1.16.1
  - @weasel-js/modes@1.16.1
  - @weasel-js/react@1.16.1
  - @weasel-js/select@1.16.1
  - @weasel-js/gestures@1.16.1

## 1.16.0

### Patch Changes

- 22451fd: Scoped prefs: a pref declares the settings its value is kept separately for, and the store resolves which
  value applies. A **pref** is the declaration; a **value** is one stored value of a pref under a scope, the
  shared `$else` one included; the **current value** is what a read returns under the current selection.
  
  **Breaking: `PrefScope` changed meaning.** It used to be `{ shown, enabled }`, a node's status under its
  parents' conditions. That is now `PrefStatus`, and `PrefScope` is the stored shape of a scoped value,
  `{ $by, $in, $else }`, which was `PrefLocus`. The status family is renamed with no aliases: `PREF_SCOPE` is
  `PREF_STATUS`, `prefScopeAt` is `prefStatusAt`, `prefScopeIn` is `prefStatusIn`, `prefScopeUnder` is
  `prefStatusUnder`, `PrefScopeAtOptions` is `PrefStatusAtOptions`, and `PrefOwner`'s `scope` field is
  `status`. The locus family is renamed the same way: `isPrefLocus` is `isPrefScope`, `prefLocusMember` is
  `prefScopeValue`, `prefLocusSelectors` is `prefScopeSelectors`, a store's `locus(path)` and `loci()` are
  `scope(path)` and `scopes()`, `usePrefsValues`' `loci` and `PrefsForm`'s `loci` prop are `scopes`, and
  `PrefsCssSource.locus` and theme's `ThemePrefsSource.locus` are `scope`, and `themePrefsValues` returns
  `scopes` where it returned `loci`.
  
  **Breaking: `splitBy` is gone, and so is reader-driven splitting.** A pref lists its selectors in
  `scopes: [{ selector, overrides? }]` (`PrefScopeSpec`), outermost first, or with labkit's
  `.per(selector, overrides?)`. Scopes are design-time only (decided 2026-11-01): the store's `split` and
  `join`, `usePrefsValues`' `split` and `join`, and `PrefsForm`'s `onSplit` and `onJoin` with their Split
  and Join buttons are gone. A scoped pref with nothing stored holds one empty scope per selector, so its
  first write keeps the current option's own value, where a `splitBy` pref wrote one value for every
  option until a reader split it.
  
  A stored value whose shape the declaration does not match still reads: a plain value reads as the
  shared value; a value split by a selector the declaration scopes at that level reads as that scope; a
  value split by any other selector reads as it always did. The first write to it rebuilds it in the
  declared shape, with what it reads under the current selection as the shared value, so only the value
  written changes.
  
  **Breaking: `defaultLocus` is `defaultScope`**, read only on a pref that declares scopes.
  
  **Theme token prefs are scoped by what their values differ along.** A token's scopes are the axes its CSS
  differs along anywhere, each open, in axis order; a token that differs along none is one plain value. So
  editing `surface` in dark changes dark only, a control height changes the current density only, and a font
  family changes everywhere. A pin may give `scope: ['mode']` to add an axis its value does not differ along
  yet. A token's default is its CSS folded along those axes, in `defaultScope`. Theme values stored when every
  token was split by every axis read as before under the rule above: a split along an axis the token still
  scopes reads as that scope, a plain value as the shared value, and a split along an axis it no longer
  scopes as before until the first write flattens it.
  
  **Breaking for stored values:** a scoped value's own values are keyed `$in`, not `$of`. A value stored as
  `{ $by, $of }` is read as `$in` by `recordValue`, which every store read and write starts from, so an old
  record reads correctly and the next write to it stores `$in`.
  
  - **Closed and open.** A selector given `overrides` is closed: only the options it names keep a value of
    their own, and every other option shares one, stored under `PREF_ELSE` (`$else`). `overrides`
    (`PrefOverrides`) is option names, or option → proposed value. A named option reads its own value once
    written; before that, its proposed value if it has one, else the shared value (decided 2026-11-01: a
    developer adding a proposed value moves what an unwritten option reads, on purpose). A selector given no
    `overrides` is open: an option reads its own value once one is written for it, and the shared value
    until then. With no option named, a selector reads and writes the shared value; whatever reaches no value
    reads `default`.
  - **Nesting.** Selectors nest in declaration order. An option's own value ends the descent, and a write
    replaces it, unless it is already split by the next selector in (as a nested `defaultScope` holds it);
    only the shared value holds the next selector in otherwise.
  - **Admitted selectors.** A schema's root lists `admits: [...]` (labkit: `f.schema(…).admits(...)`), the
    selectors its prefs may name that are no pref of it, whose option the app names through the same
    `PrefSelection` it already uses. `store.get(path, { at })` is new beside `{ weights }`. A selector that is
    neither a pref nor admitted is a `checkPrefSplits` problem: `selector "docment" is not admitted by this
    schema (it admits: document, layout)`. `prefsCss` writes no attribute blocks for an admitted selector.
  - **Changing a closed list in code** needs nothing done: a stored value of an option no longer named is
    ignored on read and dropped on the pref's next write.
  - New helpers: `prefScopesOf(pref)`, `prefOverridesOf(pref, selector)`, `prefOverrideOptions(overrides)`,
    `prefScopedDefault(pref)` and `prefScopeOptionValue(scope, option, absent, overridesOf?)`.
  - Where a scoped value is stored (with a document, or in the reader's store keyed by document) is not
    decided here; resolution assumes neither.
  
  `PrefsForm` draws a closed selector as one row per option it names and one row for the shared value,
  called `othersLabel` (default `Others`).
  
  <!-- bump-approved: minor: maintainer — 1.16.0 release requested 2026-11-02 -->
- Updated dependencies [22451fd]
- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/prefs@1.16.0
  - @weasel-js/geom@1.16.0
  - @weasel-js/menu@1.16.0
  - @weasel-js/gestures@1.16.0
  - @weasel-js/cursor@1.16.0
  - @weasel-js/history@1.16.0
  - @weasel-js/icons@1.16.0
  - @weasel-js/modes@1.16.0
  - @weasel-js/quantity@1.16.0
  - @weasel-js/react@1.16.0
  - @weasel-js/registry@1.16.0
  - @weasel-js/select@1.16.0

## 1.15.2

### Patch Changes

- f1906a8: The rest of the kit's stores notify through registry's `createEmitter`: the entered group, the snap
  outcome, devtools roots and transports, kit settings, the menu host and menu controller, tool
  options, `RunSlots`, the seam preview, the HUD list, the effect runners, the symmetry controller,
  the devtools client, and forge's loupe and CSS-variable stores. A listener that throws is logged
  and no longer stops the others, and a listener unsubscribed mid-notify is no longer called; the
  menu host, `RunSlots` and the HUD list used to walk their live set. diagram, diagram-formats, menu,
  symmetry and devtools now depend on `@weasel-js/registry`.
  
  Structural comparisons that went through `JSON.stringify` use `deepEqual` instead, so key order no
  longer makes two equal values differ (theme baking, diagram export's style diffs, trial marks, path
  constraints, unit rows, toolbar dock drops). PrefSchemaEditor's three-way merge keeps
  `JSON.stringify`, because there a reordered key is an edit.
  
  New: `sameList(a, b, same?)` in `@weasel-js/registry`, whether two lists hold equal elements in
  order. `@weasel-js/react`'s `sameList` is now this function, and ui's `samePath` is an alias of it.
- e804540: **Behavior change:** `matchesKeyBinding` and `historyKey` now read `mod` the way `@weasel-js/gestures`
  does: Command on an Apple platform, Ctrl elsewhere, and the other key forbidden. Before, either key
  fired a `mod` binding on every platform, so Ctrl+Z undid on a Mac and Cmd+Z undid on Windows; now
  neither does, and neither does Cmd+Ctrl+Z. Both take an optional `isMac` argument, defaulting to
  `isApplePlatform()`. Everything built on them follows: labkit's trial chrome and `useUndoKeys`, and
  the undo keys in `AssetEditor`, `LayeredCurveEditor` and forge's CSS-vars panel. A trial's snapshot
  chord is Mod+S alone; Shift+Mod+S no longer takes a snapshot.
  
  `rowKey` takes a sixth argument, `apple`, and selects all on Mod+A as above; Ctrl+A on a Mac no
  longer selects all in a `Tree` or any list on `useRowNavigation`, which passes `isApplePlatform()`.
  `rowKey` called without it reads `mod` as Ctrl.
  
  `@weasel-js/react` reads the system color scheme: `systemColorScheme()`, `watchColorScheme(fn)` and
  `useSystemColorScheme(follow?)`, with `DEFAULT_COLOR_SCHEME`, dark, wherever `matchMedia` is missing or
  the system states no preference. Dark is the mode the theme's tokens paint at `:root`. theme's
  `useResolvedColorMode`, core's `watchThemeOf` and forge's loupe conditions use it. **Behavior change:**
  forge's loupe read a missing `matchMedia` as light; it now reads it as dark, as the theme always has.
  
  `scene.mintId()`, and the id `add` gives a spec with none, now pass over any id the scene already
  holds. A document reopened in a new session keeps the ids the last one minted, and a `generateId` that
  starts over with the session could mint them again; a generator that gives 1000 taken ids in a row
  throws.
- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [f1906a8]
- Updated dependencies [e804540]
- Updated dependencies [5f6111b]
  - @weasel-js/geom@1.15.2
  - @weasel-js/react@1.15.2
  - @weasel-js/menu@1.15.2
  - @weasel-js/registry@1.15.2
  - @weasel-js/prefs@1.15.2
  - @weasel-js/gestures@1.15.2
  - @weasel-js/cursor@1.15.2
  - @weasel-js/history@1.15.2
  - @weasel-js/icons@1.15.2
  - @weasel-js/modes@1.15.2
  - @weasel-js/select@1.15.2
  - @weasel-js/quantity@1.15.2

## 1.15.1

### Patch Changes

- 424ba52: The Smudge brush, the Simplify brush, a warp's control drag, and Warp Settings can be the last operation, their
  settings changed after the fact in the last-operation panel. A brush stroke replays every dab from its start with the
  new Size, Strength or Tolerance; text the Smudge brush converted is put back and converted again wherever the brush
  at its new size meets it. A warp drag replays with the warp remade under the new Mode, Rows, Columns, Mapping or
  Tolerance, the control moved as it was first, so an envelope's new grid is resampled from the mesh the drag bent.
  Warp Settings shows only the settings a run changed. Each stays one undo entry.
  
  A tool's options and its action's panel are one setting: `ActionTuning.keep` is handed the params a panel change set,
  and the tuning `<SceneCanvas>` makes from `toolOptionValues` writes them back there, so an options row shows the
  values the next stroke uses. `OngoingHandle.params` reports params a gesture took from what it edited rather than
  from its binding, such as a held warp's own grid, which the panel shows and replay receives. A gesture that opens a
  journal as it starts is now kept as the last operation. `SMUDGE_BRUSH_PARAMS` and `SIMPLIFY_BRUSH_PARAMS` are the
  forms the brushes' options use, and `warpDragParams`, `configureWarpParams`, and `WARP_SETTING_FIELDS` the warps'.
- 027c59a: `@weasel-js/editor` adds `<EditorShell>`, the frame of an editor app. It mounts the kit's providers where none is
  in scope, and a dispatcher that runs the keys of the commands registered on its registry with no canvas mounted or
  pressed yet; once a canvas on that registry holds the keys, the canvas runs them, so a key never fires twice. Given
  `prefs` (an open store, or what `openPrefsSync` takes), it registers `editor.preferences` ("Preferences…", Mod+, by
  default; `preferences` changes its label, keys, icon, and group, or `null` drops it) and draws a `PrefsDialog` for it,
  with `prefsDialog` passing the dialog's own props. `menus` gives each menu title's runs, drawn on the shell's own row
  or, with `menuBar="inline"`, handed to a `topbar` function to place; a new `menus` value redraws the bar. The shell
  also mounts the context menu host. `useEditorPrefs`, `useOpenPreferences`, `EDITOR_ACTIONS`, `EDITOR_PREFERENCES_KEY`, and the menu helpers
  `editorMenuBar`, `menu`, `menuRun`, and `EDITOR_MENU_TITLES` come with it. The package now takes `@weasel-js/prefs`
  as a peer.
  
  `useGestureDispatcher` takes `yieldKeys`: a dispatcher with no canvas hears no key while a canvas dispatching on the
  same registry holds the keys. `useCommand` takes `group`.
- 9c051bd: A route conflict names an action once when two of its bindings meet a third only because `mod` and `ctrl` are one key off a Mac — `viewport.zoom`'s Cmd/Ctrl+wheel and ctrl+wheel against another action's ctrl+wheel — and reports it as one conflict rather than one per platform.
- fa1c9a7: A menu item entry takes `radio: true`, and a menu draws it as a `menuitemradio` rather than a `menuitemcheckbox`. `resolveSchemaMenu` sets it on an enum's options, a union's variants and a field reference's choices, so screen readers hear them as one choice among several.
  `CommandPalette` shows an action's own `shortcut` text when it has one, before falling back to its bindings as keycaps.
  A `Dialog` in a contained portal opens from an enclosing `<DialogTrigger>` when it is given no `isOpen`.
  `CurveEditor` takes an `aria-label` and names its plot with it.
  A `Callout` keeps a `style` it is given alongside its stance, grade and tint, rather than losing it to them.
  `Callout`, `LastOperationPanel` and `DragGhost` draw their shadow from `--wzl-bevel-raised` when a theme sets it, as `Dialog` and the menu popovers do.
  `Button`'s busy spinner stops turning under `prefers-reduced-motion: reduce`.
  Breaking: `BarPopover`'s `isDisabled` prop is now `disabled`, as every other Bar part names it.
- Updated dependencies [5e66a10]
- Updated dependencies [2992b55]
- Updated dependencies [3105d13]
- Updated dependencies [b6a97f4]
- Updated dependencies [e982d8a]
- Updated dependencies [fa1c9a7]
  - @weasel-js/quantity@1.15.1
  - @weasel-js/geom@1.15.1
  - @weasel-js/gestures@1.15.1
  - @weasel-js/prefs@1.15.1
  - @weasel-js/select@1.15.1
  - @weasel-js/menu@1.15.1
  - @weasel-js/cursor@1.15.1
  - @weasel-js/history@1.15.1
  - @weasel-js/icons@1.15.1
  - @weasel-js/modes@1.15.1
  - @weasel-js/react@1.15.1
  - @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- 70a64a3: Tools can declare options: `ToolDef.options` names the action they are params of, a prefs group of number leaves
  (their bounds and defaults), and which one is the tool's size and which its strength. `<SceneCanvas>` tunes the
  action from the values the host keeps in the new `toolOptionValues` dep (`ToolOptionValues`, published with
  `useToolOptionValues`; `createToolOptionValues` keeps them in memory). `defineTool` adds step actions for the size
  and strength, bound to `[` `]` and `Shift+[` `Shift+]` while the tool is the active one, so they win over the same keys'
  anchor-selection commands only then.
  
  The Smudge brush (`SMUDGE_BRUSH_OPTIONS`: size, strength) and the Simplify brush (`SIMPLIFY_BRUSH_OPTIONS`: size,
  tolerance) declare theirs. Size steps by ×1.25; the Smudge brush's strength by 0.1, the Simplify brush's tolerance by
  ×1.25.
- 81a1b94: A drag can be the last operation. An ongoing action that declares `params` and whose gesture's handle has the new
  `OngoingHandle.replay(params)` is kept when its commit leaves one history entry, so the last-operation panel can
  change its params afterward: `adjust` undoes the entry, puts back the selection the drag started on, and has the
  handle commit the gesture again with the new params, leaving one undo entry. An action whose gesture cannot be
  recomputed leaves `replay` out and gets no panel. `Action.params` may also be a function answering the form for one
  run from the params it resolved, or `null` for a run with nothing to show, and `LastOperation.label` is the form's
  name where it has one. A run that commits live, coalescing into its own entry, now counts as one entry. A run made
  while a journal is open on the history (path edit's, in an app that journals modes) is kept on that journal, where
  before it was never kept; the journal committing, cancelling, or suspending ends it.
- 48b6c4c: An action can declare its params as a form, `Action.params` (a `@weasel-js/prefs` group of labels, ranges, steps,
  and defaults). An immediate run of such an action that commits one history entry becomes the actions tree's last
  operation, read with `useLastOperation()` / `useLastOperationStore()` (or `lastOperationOf(registry)`). Its
  `adjust(patch)` undoes that entry, puts back the selection the run started from, reruns the action with the patch
  over the values it used, and keeps the new entry in place of the old one, so the history still holds one entry. Any
  other history step, an undo or redo, or `dismiss()` clears it. The values last used become the action's params for
  the rest of the session, under any tuning. Core publishes a `selectionSnapshot` dep that captures the node selection
  and the anchor selection together, which the rerun restores.
  
  `@weasel-js/ui` adds `<LastOperationPanel>`, which draws the last operation as a form titled with the command's label,
  adjusting it on each change and dismissing it from its close button; it renders nothing while there is none.
  
  `bridgePaths` and `bridgeAnchors` declare their Tension (`BRIDGE_PARAMS`), `resamplePath` its count, spacing, corners,
  and tolerance (`RESAMPLE_PARAMS`), and `addExtremeAnchors` a new Turns param (`ADD_EXTREMES_PARAMS`). `resamplePath`
  is now an immediate command committing one entry, where it was an ongoing action previewed through `begin`: code
  driving it with `useOngoingAction` must trigger it instead. `addExtremeAnchors` takes `params.axes` — `'xy'` (the
  default), `'x'`, or `'y'` — and geom's `segmentExtremaTs` and `addExtremaAnchors` take the same choice as a last
  argument (`ExtremaAxes`).
  
  <!-- bump-approved: minor: maintainer — 1.15.0 release requested 2026-10-31 -->
- 2e2f76c: A key held for an `over` binding now follows the pointer: a key already down when the pointer comes over a surface presses that surface's `over` key-held bindings, and leaving releases them. A single-press `key` binding is not repeated on arrival. Holding a loupe's peek key and then moving onto a loupe raises it again, and the peek carries from one loupe to the next.
- c41c917: Path edit's tools are ordinary tools, and a mode can name the tool it starts on.
  
  **Breaking:** the `pathEditTool.*` toggle actions (`pathEditToolAction`, `exitPathEditToolAction`,
  `pathEditToolActive`, `simplifyBrushToolAction`, `lengthenToolAction`, `SIMPLIFY_BRUSH_TOOL`, `LENGTHEN_TOOL`) are
  removed, as are the `editAnchors` dep's `tool` and `setTool`, `PathEditHost`'s `tool` and `setTool`, and
  `AnchorState.tool`. The `simplifyBrush` and `lengthenPath` actions no longer bind a drag themselves: mount
  `useSimplifyBrushTool` and `useLengthenTool` (or `usePathEditTools`, named by `PATH_EDIT_TOOLS`; `usePathToolsTools`
  includes them), each carrying `edits-anchors`. Their bindings sit at the active tier, so they outrank anchor
  editing's ambient drags; a Lengthen drag on an anchor that is no open end falls through to moving it.
  
  `ModeDefinition.defaultTool` names the tool a mode starts on: entering the mode activates it, leaving restores the
  tool active at entry, and Escape with another tool on returns to it before a second Escape leaves: a mode shortcut's
  `exit` and `cancel` and core's `exitPathEdit` each call `returnToModeDefault` first, reading the new `modeDefaultTool`
  dep `<SceneCanvas>` sources. `PATH_EDIT` names core's new `anchors` tool (key A, glyph `core:anchors`), which the
  `pathEdit` preset mounts and `ANCHOR_TOOLS` names; it binds nothing and holds path edit's active slot. The pointer
  cursor over an anchor or handle is now `editAnchors`' own `cursor`, so a path-edit tool's cursor shows there.
  
  A `chromeRules` dep, which `<SceneCanvas>` sources, reads and sets chrome-visibility rules at run time. The toggles
  `pathEdit.show.direction`, `.comb`, `.balance`, and `.corners` (group `pathOverlays`) use it to flip each overlay
  between `always` and `never`, and come with the preset that draws it.
  
  `ToolPalette` takes `ineligible: 'dim' | 'hide'`, default `dim`; `hide` leaves out every tool the current mode does
  not allow. The Girth tool's palette group is now `path`, beside Trim, Extend, and the Smudge brush.
  
  In the dev server and under vitest, `weaselIcons` in app mode stops looking for tables at the nearest workspace root
  above the app, and reads that workspace's packages' source tables. It used to walk on into an enclosing checkout's
  `node_modules` (a git worktree sits inside its main checkout), so a worktree served that checkout's glyphs: a glyph
  added on the branch drew as "?", and one redrawn there drew as before.
- 746fab0: The warp tools (Distort, Envelope, Puppet Warp) now work on a selected group: one set of controls is laid around all
  of its paths, and they warp together. Selected text converts to outlines when a warp begins on it (a drag on the fresh
  controls, or a pin placed), conversion and warp landing as one undo step; canceling the drag puts the text back, and
  text whose face has no outlines is left alone with a notice. While a warp tool is active, the selection's resize and
  rotation handles no longer draw over its controls or take its presses.
  
  New `ToolDef.hides`: chrome ids hidden, in paint and hit-test alike, while that tool is the active one (carried to
  rules as `RuleCtx.hiddenChrome`).
- Updated dependencies [8461e7b]
- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [30bf607]
- Updated dependencies [35f0277]
- Updated dependencies [48b6c4c]
- Updated dependencies [c41c917]
- Updated dependencies [1de1aab]
- Updated dependencies [fce0494]
  - @weasel-js/history@1.15.0
  - @weasel-js/geom@1.15.0
  - @weasel-js/modes@1.15.0
  - @weasel-js/menu@1.15.0
  - @weasel-js/gestures@1.15.0
  - @weasel-js/cursor@1.15.0
  - @weasel-js/icons@1.15.0
  - @weasel-js/prefs@1.15.0
  - @weasel-js/quantity@1.15.0
  - @weasel-js/react@1.15.0
  - @weasel-js/registry@1.15.0
  - @weasel-js/select@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [dc5a786]
- Updated dependencies [4bba14d]
  - @weasel-js/prefs@1.14.2
  - @weasel-js/history@1.14.2
  - @weasel-js/registry@1.14.2
  - @weasel-js/cursor@1.14.2
  - @weasel-js/icons@1.14.2
  - @weasel-js/modes@1.14.2
  - @weasel-js/react@1.14.2
  - @weasel-js/select@1.14.2
  - @weasel-js/geom@1.14.2
  - @weasel-js/gestures@1.14.2
  - @weasel-js/menu@1.14.2
  - @weasel-js/quantity@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/cursor@1.14.1
  - @weasel-js/geom@1.14.1
  - @weasel-js/gestures@1.14.1
  - @weasel-js/history@1.14.1
  - @weasel-js/icons@1.14.1
  - @weasel-js/menu@1.14.1
  - @weasel-js/modes@1.14.1
  - @weasel-js/prefs@1.14.1
  - @weasel-js/quantity@1.14.1
  - @weasel-js/react@1.14.1
  - @weasel-js/registry@1.14.1
  - @weasel-js/select@1.14.1

## 1.14.0

### Patch Changes

- 592b6e5: A container's wheel scroll hands the wheel on at the end of its range. Scrolled as far as it goes in the wheel's direction, `containerScrollAction` passes the wheel to the scrollable container holding it, and past the outermost one to the viewport's wheel pan. Before, a scrollable container kept every wheel over it, even with nowhere left to go.
  
  `scrollRange` now measures in the container's own frame, the axes its scroll offset runs along, so a turned container scrolls by its own length rather than its axis-aligned box's, and `scrollableAt` takes a point only over a turned container's own area. Under a composition without `scroll`, or for a container whose pose is not a frame, `scrollRange` answers `null`, since neither can scroll.
  
  An immediate invoker's `run` may now return `'pass'`: the dispatcher walks on to the next matching binding as though `enabled()` had declined, and `ActionsRegistry.trigger` answers `false`. This adds API; a `run` returning nothing behaves as before.
- 41a013b: The wheel scrolls a layout container whose content runs past its bounds, such as `tileGrid({ overflow: 'scroll' })`. `<SceneCanvas>` registers `containerScrollAction` (`container.scroll`) ahead of the wheel pan: over a container whose strategy's `contentExtent` reaches past its bounds, the wheel moves `scene.scroll`'s offset for it, clamped to that extent, and Shift+wheel scrolls it across; anywhere else it declines and the wheel pans the view. `scrollRange` and `scrollableAt` answer how far a container can scroll and which one is under a point. Hiding the overflow is the container's own `clip`. This adds API.
  
  A wheel event now carries the world point under the pointer: `WheelEvent` gains optional `x`/`y`, `Action.enabled` is handed it, an immediate invoker's params carry it as `worldX`/`worldY`, and `InvocationCtx.world` holds it.
- 8b14236: A "may this land here?" check can now refuse with a reason. `DropVerdict` is `true`, `false` (a
  silent no), or `{ refuse: string }`; over a refusal the canvas outlines the target in the
  `refused` overlay role and shows the reason beside the pointer, and a release there does nothing.
  
  - **Breaking:** `CanConnect` returns a `DropVerdict` rather than a `boolean`, and so does core's
    `CanDropIntoDep`. A function returning a boolean still fits; code that calls one and treats the
    answer as a boolean must test for `true`.
  - `DiagramView` takes `canReparent(ids, container)`, asked before a drag moves nodes into a
    container or lane they are not in.
  - A `DataContainer` takes `reorder: 'x' | 'y'`: `onReorder` drags its members along that axis and
    Alt with an arrow key steps the selected one, as a group's. **Breaking:** `ReorderChange` names
    the group or container as `parent`, in place of `group`.
  - `DiagramView` takes `onDropItem` and `canDropItem` for items carried in from a list outside the
    canvas, made a source with `dragItemProps(item)`. The report gives the item, what it landed on,
    the container that would hold it, and its index among that container's members.
  - `DiagramViewApi.rectOf` and overlays place a container's members in the world rather than in
    the container's frame, and a stencil drawn into a nested container finds it.
  - Core: move behaviors can publish overlays, routing has a `reason` overlay that `SceneCanvas`
    shows beside the pointer, and a `target` overlay role outlines what a drag would drop into.
- a40d519: An ongoing action can hand a pointer drag off mid-gesture: return `'pass'` from its handle's `onMove`, and the dispatcher cancels that handle and offers the drag, as it was pressed, to every other candidate in rank order. The taker starts as if it had won the press and then sees the move it was passed on; with no taker the drag ends. A drag never goes back to an action that passed it. Adds API: `OngoingHandle.onMove` may now return `'pass'`.
- 2993216: A drag's `screenDelta` is now measured in the surface's own pixels, through the host's `clientToLocal` when it supplies one. A drag pan on a canvas under a scaled ancestor used to move the view by the pointer's travel in client pixels, so under `scale(2)` the content ran twice as far as the pointer; it now moves with the pointer. A host with no `clientToLocal` sees no change. An action's `dragThresholdPx` is measured the same way.
- 61e07e5: An ongoing action, or one binding of it, can declare `dragThresholdPx`: the dispatcher holds a pointer drag until it has traveled that far, then calls `start` with the press's context, and a release short of it never starts the action. `insert` declares 8px (`INSERT_DRAG_THRESHOLD_PX`), so a click that wobbles a few pixels with a shape or stencil tool no longer draws a shape a few pixels wide. `move`'s `dragThresholdPx` option now rides the move bindings' `dragThresholdPx` instead of a `params` entry the action read itself, so a move action invoked directly no longer holds a short drag.
- a64647a: Adds API: while an OS drag hovers a canvas, the dispatcher asks the action its drop would run for its `Action.preview`, with the params the drop would bring (the drag's items, `via: 'drop'`, `worldX`/`worldY`), and takes the preview down when the drag moves, leaves, drops or the canvas unmounts. A drag that sits still is asked once.
  
  The items `itemTypesFromDataTransfer` returns now carry `pending: 'file' | 'string'` beside their MIME, read with the new `pendingKindOf`; the type `PendingIngestItem` names that shape.
- 8ef803d: Breaking: `PressFacts` and `ReleaseFacts`, what the pointer recognizer keeps of a press and a release and hands a hold observer, carry the world point as `world: Point` in place of the flat `worldX` and `worldY`. The events they synthesize are unchanged: a click still has `x`, `y`, `pressX` and `pressY`.
- 7cc9da9: A drag handed off with `'pass'` keeps its trail: the taker's `ctx.drag.points` starts at the press and holds every move before the hand-off, rather than restarting at the press. The action that passed keeps its own copy of the trail it had.
- 2232189: `holdPreview` runs its action with the deps it had when the key went down. It used to run it with the release's, which a gesture's end never carries, so an action reading any dep (every Pathfinder operation reads `booleansAdapter`) did nothing on release.
- 6a69c27: `holdPreview(action)` makes an action a hold, under `holdPreviewId(action.id)`: bound to a `held(…)` key, in a keymap or anywhere, the press shows the action's `preview`, the release runs it, and a cancel (Escape, through core's cancel-gesture action) takes the preview down and runs nothing. The binding's params reach both. Nothing binds one yet; a Pathfinder key is the next step.
- 5b7d0ac: Breaking: an immediate action's params carry the event's point as `world`, a `WorldPoint`, in place of `worldX`/`worldY`, and a click's press point as `press` in place of `pressX`/`pressY`. Read `params.world.x` where you read `params.worldX`, and pass `{ world: { x, y } }` where you passed `{ worldX: x, worldY: y }`: to `trigger`, as a menu's params, and to an invoker called directly. The new exported `ImmediateParams` type names every field the dispatcher puts in the bag; cast `params` to it to read them. `trigger` asks `enabled` at `params.world`. A parallax plane now carries `press` into the plane as it already did the release point. The align and flip actions' `'pointer'` reference reads `world` too. The input events themselves are unchanged: a `ClickEvent` still has `x`/`y` and `pressX`/`pressY`, and `useClipboardOps`' `paste(at)` keeps its `{ worldX, worldY }` shape.
- f7c49b7: Escape in an open keymap now cancels a gesture in flight before it closes the keymap. A `holdPreview` hold started from a keymap whose leader is still held used to keep running: Escape closed the keymap, and the key's release then ran the action. Now Escape reaches the canvas's cancel binding (core's `cancelGesture`) while anything is in flight, the hold's preview comes down, its release runs nothing, and the keymap stays open for a second Escape to close. With nothing in flight, or no binding that takes Escape, it closes the keymap as before.
- 4aa138a: A color leaf drawn as a menu is now editable. `MenuColorEntry` gains `set` and `alpha`, and the controller holds a color row's value as it does a text row's (`colorValue`, `setColor`). `resolveSchemaMenu` passes `set` for a color leaf that is not a `readout` when `onChange` is given. In the DOM menu, pressing such a row, or Enter on it, opens the kit's `ColorField` in a popover beside the row; a press inside the popover does not dismiss the menu, and each committed color is written without closing it. A color row without `set` stays read-only. Adds API.
- 81d08f7: `resolveSchemaMenu` now draws the leaves it used to leave out. An `object` is a submenu of its fields, each edit writing the object whole; a `list` is a submenu of its entries (`Cap 1`, `Cap 2`) with rows that add an entry and remove the last within `minItems`/`maxItems`; a `map` is a submenu of its entries named for their keys; a `union` is a submenu of its variants as radio rows, then the fields of the variant it holds; a `field` is a submenu of the schema's value-holding leaves it may name. A `paint` is a color row while it is solid or none, and reads as its kind otherwise. A section among an object's fields adds nothing to their paths. An app-defined leaf is drawn by the new `MenuSources.customRows`, given the row key, the path, and the `values`/`onChange` where the leaf sits (`MenuCustomAt`), and is left out without it. Adds API; a menu over a schema holding these leaves now shows rows it did not before.
- e7d70f5: A `list` drawn as a menu removes any entry, not only the last: its `Remove <item>` row is now a submenu naming each entry (`Cap 1`, `Cap 2`). A `map` drawn as a menu gains an `Add <item>` text row, which adds an entry at the item's default under the key typed into it, and a `Remove <item>` submenu naming each key. A map key holding a `.` is no longer left out: its path segment escapes the `.` (and any `\`) with a `\`, so the row path of `{ 'a.b': 1 }` under `sizes` is `sizes.a\.b`. The list's remove row changes shape, from an item to a submenu.
- b06e2b9: Breaking: `PointerWorldPos`, the pointer store's value, is `{ world: WorldPoint; viewId }` in place of `{ worldX, worldY, viewId }`. Read `p.world.x` where you read `p.worldX`, and publish with `store.set({ world: { x, y }, viewId })`. `useClipboardOps`' own `getDropPoint` option keeps its `{ worldX, worldY }` shape. When that option is left out, the paste point read from the pointer store no longer carries the store's `viewId` along with it.
- 9819d7a: `@weasel-js/routing/testing/registerAction` ships `RegisterAction` and `RegisterActions`, test helpers that register actions with the enclosing `<ActionsProvider>` while mounted.
- 1e54d33: `ToolPalette` now lays its tools out in a natural order by default: the selection tools first, then the hand, then the tools that make things (shapes, pen and pencil, text), and the slice tool last. Core's new `TOOL_GROUP_ORDER` names the group order, and `BUILTIN_TOOL_IDS` (now listed group by group, so the lasso follows select) orders the tools within each group; a palette given `groupOrder`, or the new `toolOrder` prop, follows that instead. Groups and tools neither order names keep their registration order after the named ones. `BUILTIN_TOOL_GROUPS` lists the built-in tool sets in that order. The slice tool's presentation group is now `page`, matching `PAGE_TOOLS`, so it gets a group of its own rather than sitting among the shapes.
- fceb8c5: `WorldPoint` names the space the dispatcher's `clientToWorld` maps the pointer into: the world on a 2D canvas, the pane's screen point under the identity mapping a camera-bearing host passes. `InvocationCtx.world`, `drag.start`, `drag.current`, `DragSample`, the dispatcher's `onClick`, `onDoubleClick`, `affordanceAt`, `classifyTarget` and `clientToWorld`, and the point payloads of the `nodeAtPoint`, `lassoSelect`, `insert` and `snap` deps are typed with it. It is an alias of `Point2`, so nothing that type-checked before stops.
- Updated dependencies [41a013b]
- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [b142892]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [8ef803d]
- Updated dependencies [783756a]
- Updated dependencies [11e2b7d]
- Updated dependencies [b59380e]
- Updated dependencies [a370edb]
- Updated dependencies [e7fca17]
- Updated dependencies [4aa138a]
- Updated dependencies [5e24531]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [9a3626f]
- Updated dependencies [28f476b]
- Updated dependencies [ffdbbcf]
- Updated dependencies [ee97c81]
- Updated dependencies [624cf38]
- Updated dependencies [9ef7751]
- Updated dependencies [34a364e]
- Updated dependencies [2e4943e]
- Updated dependencies [8ddaf05]
- Updated dependencies [8e2c8c8]
- Updated dependencies [4f68c3a]
- Updated dependencies [0fc0e50]
- Updated dependencies [dc6f83a]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [d5c4ee6]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
  - @weasel-js/gestures@1.14.0
  - @weasel-js/geom@1.14.0
  - @weasel-js/menu@1.14.0
  - @weasel-js/quantity@1.14.0
  - @weasel-js/prefs@1.14.0
  - @weasel-js/react@1.14.0
  - @weasel-js/cursor@1.14.0
  - @weasel-js/history@1.14.0
  - @weasel-js/icons@1.14.0
  - @weasel-js/modes@1.14.0
  - @weasel-js/registry@1.14.0
  - @weasel-js/select@1.14.0

## 1.13.0

### Patch Changes

- b1c691a: A contribution can declare `watch(changed)` beside its `deps`. A dep source is a thunk nothing else can watch, so an `ActionBar` button showing an action's `active` or `enabled` state kept whatever it last read when the source changed without the scene or selection changing. A host subscribes `watch` while the entry is installed and tells the dep registry whenever it fires, and the chrome re-reads.
- 7c1134c: A group's, a section's, or a leaf's `enableIf` no longer disables a leaf directly inside it that the condition reads. That leaf is the node's switch, and it stays live so the node can be turned back on. So a panel of settings that can be turned on and off, such as one layer effect, is a group whose `enableIf: { path: '<group>.on' }` reads a boolean marked `heading`: the checkbox sits in the panel's title, and turning it off disables everything else in the panel. This holds in `PrefsForm`, `SelectionPanel`, labkit's `ControlPanel`, and schema menus, and `prefScopeIn` exposes the rule to other walkers.
  
  `MotifFrame`, `PropertyGroup`, and `Subpanel` take `disabled`, which dims the title and leaves the controls beside it alone. A settings form passes it for each group its `enableIf` turns off.
- 7e7549c: A group now selects as one item:
  
  - A press on a group's member selects the group, and so does a right-click, whose menu is the group's own. A drag from a member moves the group.
  - A double-click on a member enters the group, drawn with a dashed frame; a press then selects among its members, and a further double-click goes one level deeper. Escape leaves one level. Both work under any tool. While a group is entered only what is inside it can be pressed, marqueed, lassoed or selected with Select All. Under the select tool a press outside the entered group's box, with or without modifiers, leaves every group that box is outside of and selects nothing; that leave is its own binding, `group.leave.press`, which `bindingOverrides` can rebind or remove. Under a drawing tool the press draws, and what is drawn or pasted lands in the entered group: core now sources the `insertInto` dep from it, under any source registered after it, and `sceneToAdapter`'s new `pasteInto` option says where a paste lands. A double-click on a member that is not a group still reaches text and path editing, and an open mode takes Escape before the group does.
  - Cmd-click (Ctrl on Windows and Linux) selects the node under the pointer past every group. It no longer extends the selection: Shift-click does that, and Cmd-Shift-click adds the node under the pointer past every group.
  - The entered group is session state beside the selection: undo does not move it. `<SceneCanvas>` publishes it as the optional `enteredGroup` dep, and an absent dep means no group is entered. `<SceneCanvas enteredGroup>` takes an `EnteredGroupApi` made with `useEnteredGroup(scene)`, as `selection` is passed, for an app that reads or drives it; without it the canvas keeps its own. `leaveAll()` leaves every level at once.
  - `createEnteredGroupScope({ entered, scene })` returns a `NodeScope` (from `@weasel-js/modes`, which `ScopingDim` now extends) for the entered group, everything outside it dimmed to `OUT_OF_SCOPE_ALPHA`. Compose its `alphaFor` into `<SceneCanvas alphaFor>` and pass it in `redrawOn` to dim what is outside the group.
  - The entered-group frame takes its color from the `--wzl-entered-group` override hook on the canvas or any element above it, and repaints when a theme, mode or class attribute changes there or the system color scheme flips.
  - A contribution's dep source may read the source it displaces: `ContributionDeps` entries take the `below` argument `DepSource` does. The symmetry contribution's `insertInto` falls through to it when no symmetry group is active.
  - `workspaceTintLayer` takes a `fallback` tint, shown when the mode has none.
  
  Breaking: isolation mode is gone. `ISOLATION` is no longer exported from `@weasel-js/modes` and `DEFAULT_MODES` no longer holds it, and `<SceneCanvas isolatedGroup>` is removed: the entered group is the one way of working inside a group. In WeaselDraw a double-click on a group's member now enters the group, dims everything outside it, tints the workspace, and names the group in the breadcrumb. Edits made inside it are each their own undo step, where isolation by default collected them into one entry on leaving, and path and text editing open inside the group without leaving it.
- 1f2a0b3: A menu hung from a button opens on a side of it, not only below or above. `placeMenuUnder`'s last argument is now a `MenuSide` (`'top' | 'bottom' | 'left' | 'right'`, default `'bottom'`) where it was the boolean `above`; beside the button the menu is top-aligned and flips to the other side when it does not fit. `MenuOpenRequest` and `OpenMenu` carry `side` in place of `above`. This is a breaking change for anyone passing `above`: pass `side: 'top'` instead. A curved `Bar`'s menus now open on the side their item faces, where `'left'` and `'right'` used to open below.
- bbee4df: `startThresholdDrag` takes `captureAt: 'threshold'`, which leaves the pointer uncaptured until the press is a drag, so a press released short of the threshold still clicks what it was on; the capture it takes is released when the drag ends or is canceled. `modifierStateOf`, which reads an event's modifier keys as a `ModifierState`, is exported from routing and core, for `keysHeld` to read a press.
- Updated dependencies [7c1134c]
- Updated dependencies [f1c1528]
- Updated dependencies [7e5f9e3]
- Updated dependencies [04b862d]
- Updated dependencies [7e7549c]
- Updated dependencies [c7516cd]
- Updated dependencies [1f2a0b3]
- Updated dependencies [8c39126]
- Updated dependencies [3eaceb1]
- Updated dependencies [86f67ad]
- Updated dependencies [769eef8]
- Updated dependencies [aba2016]
- Updated dependencies [4c113da]
  - @weasel-js/prefs@1.13.0
  - @weasel-js/geom@1.13.0
  - @weasel-js/quantity@1.13.0
  - @weasel-js/modes@1.13.0
  - @weasel-js/menu@1.13.0
  - @weasel-js/gestures@1.13.0
  - @weasel-js/cursor@1.13.0
  - @weasel-js/history@1.13.0
  - @weasel-js/icons@1.13.0
  - @weasel-js/react@1.13.0
  - @weasel-js/registry@1.13.0
  - @weasel-js/select@1.13.0

## 1.13.0-rc.0

### Patch Changes

- 7e7549c: A group now selects as one item:
  
  - A press on a group's member selects the group, and so does a right-click, whose menu is the group's own. A drag from a member moves the group.
  - A double-click on a member enters the group, drawn with a dashed frame; a press then selects among its members, and a further double-click goes one level deeper. Escape leaves one level. Both work under any tool. While a group is entered only what is inside it can be pressed, marqueed, lassoed or selected with Select All. Under the select tool a press outside the entered group's box, with or without modifiers, leaves every group that box is outside of and selects nothing; that leave is its own binding, `group.leave.press`, which `bindingOverrides` can rebind or remove. Under a drawing tool the press draws, and what is drawn or pasted lands in the entered group: core now sources the `insertInto` dep from it, under any source registered after it, and `sceneToAdapter`'s new `pasteInto` option says where a paste lands. A double-click on a member that is not a group still reaches text and path editing, and an open mode takes Escape before the group does.
  - Cmd-click (Ctrl on Windows and Linux) selects the node under the pointer past every group. It no longer extends the selection: Shift-click does that, and Cmd-Shift-click adds the node under the pointer past every group.
  - The entered group is session state beside the selection: undo does not move it. `<SceneCanvas>` publishes it as the optional `enteredGroup` dep, and an absent dep means no group is entered. `<SceneCanvas enteredGroup>` takes an `EnteredGroupApi` made with `useEnteredGroup(scene)`, as `selection` is passed, for an app that reads or drives it; without it the canvas keeps its own. `leaveAll()` leaves every level at once.
  - `createEnteredGroupScope({ entered, scene })` returns a `NodeScope` (from `@weasel-js/modes`, which `ScopingDim` now extends) for the entered group, everything outside it dimmed to `OUT_OF_SCOPE_ALPHA`. Compose its `alphaFor` into `<SceneCanvas alphaFor>` and pass it in `redrawOn` to dim what is outside the group.
  - The entered-group frame takes its color from the `--wzl-entered-group` override hook on the canvas or any element above it, and repaints when a theme, mode or class attribute changes there or the system color scheme flips.
  - A contribution's dep source may read the source it displaces: `ContributionDeps` entries take the `below` argument `DepSource` does. The symmetry contribution's `insertInto` falls through to it when no symmetry group is active.
  - `workspaceTintLayer` takes a `fallback` tint, shown when the mode has none.
  
  Breaking: isolation mode is gone. `ISOLATION` is no longer exported from `@weasel-js/modes` and `DEFAULT_MODES` no longer holds it, and `<SceneCanvas isolatedGroup>` is removed: the entered group is the one way of working inside a group. In WeaselDraw a double-click on a group's member now enters the group, dims everything outside it, tints the workspace, and names the group in the breadcrumb. Edits made inside it are each their own undo step, where isolation by default collected them into one entry on leaving, and path and text editing open inside the group without leaving it.
- 1f2a0b3: A menu hung from a button opens on a side of it, not only below or above. `placeMenuUnder`'s last argument is now a `MenuSide` (`'top' | 'bottom' | 'left' | 'right'`, default `'bottom'`) where it was the boolean `above`; beside the button the menu is top-aligned and flips to the other side when it does not fit. `MenuOpenRequest` and `OpenMenu` carry `side` in place of `above`. This is a breaking change for anyone passing `above`: pass `side: 'top'` instead. A curved `Bar`'s menus now open on the side their item faces, where `'left'` and `'right'` used to open below.
- bbee4df: `startThresholdDrag` takes `captureAt: 'threshold'`, which leaves the pointer uncaptured until the press is a drag, so a press released short of the threshold still clicks what it was on; the capture it takes is released when the drag ends or is canceled. `modifierStateOf`, which reads an event's modifier keys as a `ModifierState`, is exported from routing and core, for `keysHeld` to read a press.
- Updated dependencies [7e5f9e3]
- Updated dependencies [04b862d]
- Updated dependencies [7e7549c]
- Updated dependencies [c7516cd]
- Updated dependencies [1f2a0b3]
- Updated dependencies [8c39126]
- Updated dependencies [3eaceb1]
- Updated dependencies [86f67ad]
- Updated dependencies [769eef8]
- Updated dependencies [aba2016]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0-rc.0
  - @weasel-js/quantity@1.13.0-rc.0
  - @weasel-js/modes@1.13.0-rc.0
  - @weasel-js/menu@1.13.0-rc.0
  - @weasel-js/prefs@1.13.0-rc.0
  - @weasel-js/gestures@1.13.0-rc.0
  - @weasel-js/cursor@1.13.0-rc.0
  - @weasel-js/history@1.13.0-rc.0
  - @weasel-js/icons@1.13.0-rc.0
  - @weasel-js/react@1.13.0-rc.0
  - @weasel-js/registry@1.13.0-rc.0
  - @weasel-js/select@1.13.0-rc.0

## 1.12.0

### Patch Changes

- dbd6711: Controls can run along a curve. `@weasel-js/geom` adds track shapes (`lineShape`, `arcShape`), reading runs over them
  (`trackRun`, whose `nearest` can leave the ends open) and their SVG path data (`trackShapeD`). `@weasel-js/ui` adds
  `Along`, which sizes an arc from its box and hands it to the controls inside; `Slider`, `DetentSlider` and `Bar`
  follow it, or a `shape` prop. `TrackCtx` gains a required `shape` field — the value span as a shape — so code that
  builds a `TrackCtx` itself no longer typechecks until it supplies one. `paintGradientTrack` paints straight tracks
  only. A menu opened under a button can ask to open above it (`placeMenuUnder`'s `above`, `MenuOpenRequest.above`).
- f6db995: An action's own binding with no declared id is now `<action>@<n>` for a binding override, where it
  was `<action>#<n>`; a contribution's stays `<entry>#<n>`. An entry and an action sharing an id no
  longer answer to one override.
- 0996ce6: `captureGesture` captures the next click, double click, drag, right click or keystroke as a gesture
  spec, for a binding editor that rebinds pointer input as well as keys. It tells a click from a drag
  with the dispatcher's own recognizer and drag threshold, writes the platform's primary modifier as
  `mod`, and takes every event of what it captures from the page; Escape or an abort resolves `null`.
  `captureKey` is now `captureGesture` limited to a keystroke.
- 3716e73: The dev-time route-conflict check and devtools' registry listing now read contribution bindings under
  their binding overrides, as dispatch does: a binding rebound onto a taken key is reported, and an
  unbound one is no longer listed or reported. The conflict check runs again when the overrides change.
  `overriddenBindings` returns a binding list under the overrides in force, and `findScopedConflicts`
  takes them as `overrides`.
- 78f29de: Lenses in weaselforge. Alt+L opens the Loupe keymap, and `l` adds a lens: a bubble showing the patch
  of a story under its reticle, magnified, or rendered with a comparison such as the opposite mode, an
  arg or a DPR, as Swap, Split or Difference. A lens shows a Live second render or, from the dev
  server, Pixels captured in headless Chromium; Playwright is a new optional peer of
  `@weasel-js/forge`, and without it a lens offers Live only. Token, Contrast and pixel-grid readouts
  sit in the lens chrome, and Alt+Slash opens a panel listing every key binding the workshop
  registers.
  
  Everything below is additive.
  
  forge: the shell config takes `capture.allowOrigins`, naming what a capture page may load besides
  the dev server, and `loupe.modeGlobal`, the global an opposite-mode comparison flips. A global
  declaration may give `opposite(value, globals)`, the value that comparison flips it to.
  `<TrialHost>` takes a `copy` prop, which makes the host a second copy of a trial's story, under
  globals of its own. `@weasel-js/forge/shell` exports `followEdits`, and `@weasel-js/forge/frame`
  exports `mountCapture`, which mounts a capture page.
  
  labkit: the loupe entry gains `<LensOverlay>` (whose `renderReadouts` is handed `LensReadoutProps`),
  `<LensActions>`, the lens scene and its ops, the `LensSource` contract, `createLoupeKeymap`,
  `probeUnderLens` and `LENS_REST_MS`. A lab has an `overlay` chrome region, rendered over the trials
  inside the lab surface, and `useLabEntries` reads the ambient entries installed on the lab, its
  keymaps among them. Each lab surface gains a `'top'` canvas layer for one tenant above `'over'`,
  made only while a tenant asks for it; a surface owner offers it by publishing `top` and `claimTop`
  in its `SurfaceCanvases`. `surface.scope()` takes a list of elements as well as one
  (`SurfaceScope`).
  
  Elsewhere: `@weasel-js/core/json` exports `stableStringify` for Node; paint exports `contrastRatio`
  and `wcagLevels`; svg exports `specificity`, `compareSpecificity` and `splitTopLevel`; an action's
  `enabled` may return a reason as text (`ActionUnavailable` in routing, re-exported by core), which
  the command palette shows as written.
- 2cf7da4: `keymapContribution` takes an `overlay` and `overlayPosition`, drawn while the keymap is open.
- 92a0f2d: A keymap's leader triggered without a key can now hold its keymap open:
  `trigger('keymap.<id>', { hold: true })` keeps it open through any number of
  inputs until Escape, where a plain `trigger` still opens it for one input.
  `KEYMAP_HOLD` is the `heldBy` such a level reports.
- 448065a: A keymap entry's `overlay` now draws while that keymap is the innermost one open, and stops when it
  closes. Before, `useContributions` assembled overlays without the open keymap, so a keymap's overlay
  never drew.
- c697535: Every binding the kit ships now declares an id, so a binding override names it by that id rather
  than by its owner and position: `undo.key`, `rect.drag`, `nudge.left.big`, `selection.rotate.handle`,
  `tool.activate.rect`. The scheme is `<owner>.<role>`, the owner being the action for an action's own
  binding and the tool or entry for a contribution's (`docs/taxonomy.md`, "binding override"). An
  override written against a positional id such as `select#3` no longer reaches its binding.
  
  An action's `defaultBinding` that was a bare spec is now a one-entry `{ spec, opts: { id } }` array;
  code reading `defaultBinding` as a spec reads it through `actionBindings`.
- c2fb65c: Keymaps behind a leader key. `keymapContribution` builds a keymap, whose bindings are live only while
  it is open, and the leader that opens it: tap the leader for one input, or hold it to keep the keymap
  open. Escape always closes it; a key it does not bind is ignored, or passed on under the new
  `gestures.keymapUnbound` kit setting. `<KeymapHint>` lists an open keymap's keys, and `formatShortcut`
  draws a key inside one as `Loupe ▸ 2`.
  
  Bindings can now be rebound or removed by id, on actions and contributions alike:
  `ActionsRegistry.overrideBindings` and `<SceneCanvas bindingOverrides>`, written as route strings or
  with the new `key()`, `held()` and `unbound()` helpers. `captureKey` reads the next keystroke for a
  binding editor.
  
  `modeShortcutSpec` now reads through `key()`, so a mode shortcut written `'Space'` or `'Esc'` names
  the key it says; before, either matched nothing.
  
  Additive: `ActionsRegistry` gains `overrideBindings` and `bindingOverrides`, so a hand-written
  registry must implement them.
- Updated dependencies [dbd6711]
- Updated dependencies [13e597d]
- Updated dependencies [c2fb65c]
- Updated dependencies [94ebd35]
- Updated dependencies [e9304f4]
- Updated dependencies [91a1d84]
  - @weasel-js/geom@1.12.0
  - @weasel-js/menu@1.12.0
  - @weasel-js/gestures@1.12.0
  - @weasel-js/react@1.12.0
  - @weasel-js/prefs@1.12.0
  - @weasel-js/cursor@1.12.0
  - @weasel-js/history@1.12.0
  - @weasel-js/icons@1.12.0
  - @weasel-js/modes@1.12.0
  - @weasel-js/quantity@1.12.0
  - @weasel-js/registry@1.12.0
  - @weasel-js/select@1.12.0

## 1.11.1

### Patch Changes

- 70b12d1: An action can carry a settings form: `Action.settings` holds a prefs schema, a `read` that gives
  the selection's current values (and which fields it disagrees on), and an optional `params` that
  turns one field's change into the params the action is triggered with. Every surface that lists
  actions draws such an action as its form instead of a button that triggers it bare: a bar or a
  panel opens it in a popover under the action's button, a menu shows it as a submenu of its fields,
  and the command palette opens it in a dialog. Each change is one trigger, so one undo step. The
  form is disabled while the action's `enabled` says no. `readActionSettings` and
  `actionSettingsParams` are what the surfaces read it through; `useActionSettings`,
  `ActionSettingsPopover` and `ActionSettingsDialog` are in `@weasel-js/ui/components/ActionSettings`.
  `BarActionButton` takes `expanded` for a button that opens a dialog.
  
  Warp Settings (`configureWarp`) and Edit Path Effect (`editPathEffect`) carry one each, so Warp
  Settings on a bar now opens Mode, Rows, Columns, Mapping and Tolerance for the selected warps
  rather than doing nothing, and both are disabled with nothing they apply to selected.
  `editPathEffect` takes an optional `kind`, limiting an edit to effects of that kind, and now reads
  `selection`. The forms are exported as `warpSettingsForm` and `pathEffectSettingsForm`.
- 411b629: A `carry` spec takes a `target`, matched against what is under the carry the way a click's is: a binding can now say "dropped onto a selected body" or onto an affordance. An immediate action with a target fires only on a release over it; an ongoing one starts on the first step over its target, as the carry comes over or as it moves on. The route grammar reads `carry(lab/*) => selected-body`. A carry's immediate params carry `affordance`, `bodyTarget`, and `bodyKind`.
  
  `Action.enabled`'s `carried` argument is now the exported `Carried` type and sees a carry too: `{ items: [], carry: { type, value } }`, so an action can refuse a payload it would not take.
- 853ce69: A dep source is handed `below`, which reads the source it displaced, in its own scope or one above, so a source can handle part of a dep and pass the rest to the default (`DepSource`, accepted by `useDepSource` and `DepRegistry.register`). A source taking no argument works as before. `useStencilInsert` uses it: a kind no stencil names goes to the `insert` dep beneath it, so core's rect, ellipse and text tools work beside stencils.
- 5cdc3d0: `BROWSER_RESERVED_CHORDS` adds Mod+Shift+I, J, C and K: Chrome's devtools, console and inspector on Windows and Linux, and Firefox's Browser and Web Console. Bridge and Bridge anchors move off Mod+Shift+J to Alt+J, which is a breaking change for anyone relying on the old default.
- 8c1861a: Add a devtools hook. Each mounted `<SceneCanvas>` registers a root on `window.__weaselDevtools__`,
  which serves a panel over a versioned message protocol: the scene tree a level at a time, a node's
  pose and data, selection, view, tools, probes, the dispatch trace and frame stats, plus select,
  highlight, set-tool and debug-overlay commands. A dev build installs the hook itself; a production
  build installs it only when the app imports the new `@weasel-js/core/devtools` subpath, which also
  exports the protocol types and the in-page and `postMessage` transports. See `docs/devtools.md`.
  
  The debug overlay gains a `highlight` feature (`debug={{ highlight: ids }}`), and `<Canvas>` and
  `<SceneCanvas>` take an `aria-label`.
  
  Breaking: the dispatch trace is per canvas now. `window.__weaselDispatchLog__`,
  `window.__weaselDispatchLive__` and `window.__weaselCoordLog__` are gone, and so are routing's
  `recordModeSwitch` and `publishLiveDispatch`. A dispatcher records into `DispatcherContext.trace`
  (`createDispatchTrace`), which `useGestureDispatcher` creates or takes as its `trace` option and
  publishes as the `dispatchTrace` dep; record a mode switch with
  `deps.get('dispatchTrace')?.recordModeSwitch(…)`.
- 2eb0370: The devtools hook serves two more requests, still under protocol 1. `get-registry` describes what a
  canvas has registered: its tools and preset contributions with their bindings, its actions, the dep
  names its registry answers, and its node routing kinds. `get-history` hands back the scene's history
  steps since a cursor — each push, merge, undo, redo or jump, with the ops it carried and where the
  history stood — from a rolling buffer of 200 that records in dev builds and in production while a
  panel is connected. `changed` reports both as the new `registry` and `history` areas. See
  `docs/devtools.md`.
  
  `History` gains `observe(listener)`, which hears what each change to the stacks was, and
  `touchedIdsFromOps` is exported from `@weasel-js/history`. A hand-written `History` implementation
  must add `observe`. `DepRegistry` gains an optional `list()` naming every dep it answers.
- 995eac7: A double click, and a multitouch tap, are now timed by when their inputs happened rather than when
  each was handled, so a long task between a user's two clicks no longer drops the double click.
  `PointerSample` takes an optional `timeStamp` on the recognizer clock's timeline; the dispatcher
  passes each pointer event's own `timeStamp`. A sample without one, or with 0, or with one ahead of
  the clock (jsdom stamps events with `Date.now()`), is timed when it is handled, as before.
- 716561f: A `hover` spec takes `held`: `'optional'` keeps it firing while a button is down, `true` fires it
  only then, read the way `mods` reads a modifier. In a route it is `hover ?held` / `hover +held`.
  The binding still claims nothing, so a drag keeps its moves; a hover's params gain `held`.
  `useGestureDispatcher`'s `channels.hover` attaches hovers without the rest of the pointer channel,
  so no press opens a gesture or captures the pointer.
  
  The loupe now aims through the dispatcher (`loupe.aim`, `loupe.leave`) rather than listeners of its
  own, and still follows the pointer through a drag. `useLoupe` alone no longer aims: mount
  `<LoupeGestures>` with it, as `<TrialLoupe>` does.
- ee4cf85: A drop or paste now keeps string flavors of any exact MIME a registered content handler names in its `match` or `types`, for as long as it stays registered, so a handler can claim a drag from the app's own UI by a type of its own instead of tagged `text/plain`. Globs and `application/octet-stream` admit nothing. `admitIngestMime(mime)` (routing, re-exported from core's ingestion module) does the same for code outside the handler registry and returns a release. The kit weasel-JSON handler's `application/x-weasel-clipboard+json` flavor now reaches it on paste as well.
- 0e24110: A key binding can now carry `opts: { over: true }`: it is live while the pointer is over its canvas, whichever canvas holds the keys, and only then. The loupe's peek key uses it, so with two loupes on a page the key peeks the one under the pointer rather than the one last pressed in, or none before anything was pressed. A `<LoupeGestures>` outside a camera now mounts its own input scope, so two of them under one provider no longer stack their actions on one id.
- c2dfd4e: A menu can hold a line of text edited in place: `MenuTextEntry` (`kind: 'text'`), with the controller's `textValue` and `setText` holding what was typed while the menu stays open. A string leaf in a schema drawn as a menu becomes one when something writes it, and stays a read-only `Name: value` row when it is a `readout` or nothing does. The DOM menu draws a text field that Enter on the row focuses; Enter or blur writes the text and Escape puts it back. The HUD menu has no text entry, so it draws the row's value read-only.
- ac892f8: `EffectEditor` takes `look`: `'nodeGraph'` (default), `'rack'`, or `'lanes'`, with that look's options. Under rack and lanes, connecting, reconnecting, and deleting work as under node graph, and a stage on the main line drags along it to another place, which rewires the pipeline (`'Reorder'`). Under lanes a lane drags by its label (`'Reorder lanes'`). `editorScene(doc, look, options)` replaces the node-graph-only signature, which is breaking for a caller that passed options second.
  
  The effect model gains `chainLinks`, `moveInChain`, and `canMoveInChain`; `EffectDoc.laneOrder` with `setLaneOrder`; `laneTypeOf`; and `order` and `laneOrder` on `EffectLookResult`, which `rack` and `lanes` fill. `@weasel-js/diagram` adds `createSlotReorderAction`, `slotReorderContribution`, and `sequenceSlots`, which drag one item of any drawn sequence along its axis and draw an insertion bar. Core's overlay strokes and routing's `OverlayRole` add the `insert` and `refused` roles that bar draws in.
- 1bb4752: Tool sets: a `ToolSet` names a group of tool ids and other sets as one unit (`toolSet`, `toolIdsOf`, `withoutTools`, `toolSetHas`). `<SceneCanvas defaultTools>`, a preset's `tools`, and `ToolPalette`'s `include` each take sets. Core exports one per family, `SELECT_TOOLS`, `VIEW_TOOLS`, `SHAPE_TOOLS`, `DRAW_TOOLS`, `TYPE_TOOLS`, `PAGE_TOOLS` and `RIG_TOOLS`, with `BUILTIN_TOOLS` over them all; `BUILTIN_TOOL_IDS` is derived from it, and a shape kind's new `family` field says which set names it. `@weasel-js/path-tools` exports `WARP_TOOLS`, `RESHAPE_TOOLS`, `PATH_TOOLS_TOOLS`, and `usePathToolsTools()`, which builds every one of its tools keyed by id.
- e9404d0: A move, resize or rotate keeps its in-flight poses in one place: the scene's pose overrides.
  Their handles no longer answer `previewPose`; `previewIds` still names the nodes in flight, and
  `previewData` still carries what a transform follower previews. The preview ghost
  (`resolvePreviews`) and the selection chrome resolve a previewed id with no `previewPose` through
  `effectivePose`, so they read the same pose picking and derived geometry already did. Code that
  read `previewPose` off one of these handles reads `effectivePose(scene, node)` instead. A
  transform follower that previews a node at a pose other than its own now publishes that pose to
  the overrides too; one answering the node's own pose pins nothing, so a derived node keeps
  deriving.
- Updated dependencies [411b629]
- Updated dependencies [312eb35]
- Updated dependencies [4d99526]
- Updated dependencies [2eb0370]
- Updated dependencies [e30f4df]
- Updated dependencies [13fc67f]
- Updated dependencies [50da815]
- Updated dependencies [995eac7]
- Updated dependencies [716561f]
- Updated dependencies [c497405]
- Updated dependencies [c2dfd4e]
- Updated dependencies [0f455dc]
- Updated dependencies [15efc86]
- Updated dependencies [8cd81e7]
- Updated dependencies [07b686c]
- Updated dependencies [041bc38]
- Updated dependencies [f819e61]
- Updated dependencies [2b267d5]
- Updated dependencies [8f2c044]
- Updated dependencies [71d4416]
- Updated dependencies [cee04b9]
- Updated dependencies [e1eeb08]
- Updated dependencies [433540d]
  - @weasel-js/gestures@1.11.1
  - @weasel-js/history@1.11.1
  - @weasel-js/geom@1.11.1
  - @weasel-js/react@1.11.1
  - @weasel-js/prefs@1.11.1
  - @weasel-js/menu@1.11.1
  - @weasel-js/icons@1.11.1
  - @weasel-js/quantity@1.11.1
  - @weasel-js/cursor@1.11.1
  - @weasel-js/modes@1.11.1
  - @weasel-js/registry@1.11.1
  - @weasel-js/select@1.11.1

## 1.11.0

### Patch Changes

- 304f53a: Actions and prefs carry `tags`: words they are also found by and gathered under. `Action.tags` and `ActionVariant.tags` (a variant carries its action's and its own, as `ActionItem.tags`); `tags` on every pref leaf, `PrefGroup`, and `PrefSection` (a leaf carries every group's above it). One matcher, `matchQuery` in `@weasel-js/registry`, now serves the command palette's search and `filterPrefSubtree`, so a query matches a tag as it matches a label, and `hasTag` is the exact test. Gathering by tag: `actionsTagged`, `taggedActionItems`, and `matchActionItem` (routing, re-exported by core), and `prefLeavesTagged` / `prefLeafTags` (prefs). `<ActionBar tag="…">` draws a bar from a tag in place of a `group`. A `CommandPalette` row found by a tag and not its label names that tag beside the label. The schema editor edits `tags` on leaves, groups, and sections; its structure, settings, unplaced, and action trees find rows by tag through the same matcher; and an `EditorAction` carries its registered action's tags, shown among what the registry says of the action a pref fires. `flip` is tagged `mirror`. Additive.
- 3ffe020: An action can say what it would do before it runs. `Action.preview(deps, params)` shows it and returns what takes it down; `ActionsRegistry.preview(id, params)` asks for it under the same `enabled` check and tuned params `trigger` uses, and returns that function. A bar's action button shows its action's preview while it is hovered or focused, and takes it down on leaving or pressing. `<SceneCanvas>` sources a `previewPaths` dep, `show(paths)` over the canvas (`createPreviewPaths`, `usePreviewPathsDepSource`), and every Pathfinder action previews the outlines of the pieces it would make on it. Additive, except for anything implementing `ActionsRegistry` by hand, which now needs `preview`.
- ed0e096: Path edit can show balance lines: one per curved segment, from the tip of its first handle to the tip of its second, with a grip at the middle. Dragging a grip (`balanceHandles`) scales both handles together, each along its own direction, so the segment fills out or flattens without either end turning; double-clicking it (`equalizeHandles`) gives the two handles the same proportion of the way to the corner their lines meet at. Under a `pathSymmetry` dep the grip drag carries every image of both handles with it, as an anchor or handle drag does. The grip drag keeps every handle's angle, and a length lock in force for handle drags, from `handleLock.length` or Mod, holds it still. The lines and grips show, and the grips hit-test as `balance:N` affordances, while chrome-caps shows the new `path-edit.balance` id (`PATH_BALANCE_CHROME_ID`), which is off by default. Their look comes from the `<SceneCanvas>` layer slot `layers.pathEditingOverlay`'s new `balance` option. Both actions are in the standard actions and the `paths` feature preset. Additive.
  
  `@weasel-js/routing` adds `isBalanceGrip`, and `isPathEditPart` now matches a balance grip too, so `move` turns a press on one down. `@weasel-js/geom` adds the geometry: `handleBalances`, `scaleSegmentHandles`, `balanceFactorToward`, and `equalizeSegmentHandles`.
- 65be8d3: A group or a section can name a glyph: `icon?: IconRef`, as a pref leaf's `icon` already does. A bar with `lead: 'icon'` (new beside `'label'`) starts its line with that glyph, in `Bar`, `PrefsForm`, `SelectionPanel` and labkit's `ControlPanel`. The button a bar opens a `menu`, `page`, `tab` or `panel` group from draws the glyph before its name, and so does that group's submenu row in a menu built by `resolveSchemaMenu`. `BarMenu` takes an `icon` as `BarPopover` does, and `BarLayout` and `Bar` take an `icon` prop. The schema editor offers `icon` for those groups and `icon` as a lead.
- cf7b009: A press that begins on one element and is released over a canvas is a gesture of its own, `carry` (`CarrySpec`), the in-app sibling of an OS drop. `startCarry(origin, pointerdown, { type, value }, callbacks)` opens one from any element; every dispatcher's element is a surface for it unless `channels={{ carry: false }}`, and the surface under the pointer dispatches it through its bindings. An ongoing action bound to `{ kind: 'carry', types }` starts as the carry comes over the surface and reads the payload from `ctx.carry`: moves update it, the release commits it, and leaving the surface or a canceled press cancels it. An immediate action fires on the release, with the payload in `params.carry`. `onEnd` tells the source whether a binding took the drop.
  
  labkit's palette drag-drop is a carry now, and a drop routes through the trial canvas's dispatcher beside its pan, zoom, and tap, as the `labkit.paletteDrop` action. This is breaking for a direct `useDragDrop` caller: it no longer takes `canvasContainerRef`, `view`, or `worldSpec`, and its result carries a `target` to render inside the `<CanvasStack>` the palette drops onto. A drop now lands only where nothing else on the page covers the canvas.
- 1322a03: `<ContextMenuHost>` draws the open context menu in the DOM: rows with menu roles, shortcut chips, submenus that open beside their row, keyboard navigation and typeahead, and placement that keeps every panel on screen. It closes on a choice, Escape, a press or wheel outside, and window blur, and gives focus back to where it was. Core now re-exports `useMenuHost`, `useMenus` and the menu types (`MenuDef`, `MenuHost`, `OpenMenu`, `MenuOpenRequest`, `MenuHit`).
  
  The gesture dispatcher leaves a key pressed inside an element with `role="menu"` to that menu, so menu keys never fire canvas bindings, even from a `keyboard: 'first'` dispatcher.
  
  `<LayerList>` takes `onRowContextMenu(id, event)`, called on a right-click on a row, so an app can open a context menu for a layer.
  
  `PropertyGroup` and `MotifFrame` take an `onContextMenu` prop.
  
  `@weasel-js/ui` exports `actionIcon`, which turns an action's icon name into the node to draw.
- 275714b: A `contextmenu` event makes the canvas it reached the active input scope, as a press or a wheel does. The keyboard ContextMenu key sends one with no press before it, so on a page with several sibling canvases the menu's rows used to resolve and run against whichever scope was newest rather than the canvas the menu opened on.
- 7162a7a: Corner shape: any corner anchor of a path takes a CSS `corner-shape`, and its radius can be changed later. Additive: `PolygonPath` gains `corners`, an optional `CornerSpec` (`{ shape, radius }`) per flat anchor index, where `shape` is one of the six `corner-shape` keywords (`square`, `squircle`, `round`, `bevel`, `scoop`, `notch`) or a finite `superellipse()` parameter, and `radius` is how far along each edge the cut starts. Following CSS Borders 4, every keyword is a point on one parameter, k: `square` is ∞, `squircle` 2, `round` 1, `bevel` 0, `scoop` -1, `notch` -∞. `cornerShapePieces(k, frame)` draws a corner for any k as the quarter superellipse `|u|^n + |v|^n = 1`, `n = 2^|k|`, spanned from the corner's center for k > 0 and from the outer corner for k < 0, fitted with cubics within `CORNER_FIT_TOLERANCE` of the setback and exact at k = 0, ±1, and ±∞. The command stream keeps the bare anchors, and `resolveCorners` expands the specs into plain geometry, each cut clamped so that the two cuts on a segment never overlap; `resolveCornersWithSources` also answers which source anchor each expanded anchor came from, and `remapPerAnchor` carries a per-anchor array across, so the renderer draws `vertexColors` on a cornered path with every point of a cut in its corner's color. Every reader of a path's geometry calls it first: tessellation, `extractPolylines`, the hit tests, `boundsOfPath`, `pathDistanceToPoint`, the booleans, `offsetPath`, the renderer's path draw, and `serializePathD`, which `@weasel-js/svg` now exports. A spec rides on its anchor through `pathToAnchors` / `anchorsToPath` (`PenAnchor.corner`), so anchor inserts and deletes keep it in place, and `transformPath` scales radii with the geometry. Also new: `cornerFrames` and `cornerFrameAt` (where each corner anchor can be cut, and how far), `withCorner`, `cornerAt`, `cornerSpecAt`, `cornerShapeK`, `cornerKeywordOf`, `isCornerShape`, `nextCornerShape`, and `CORNER_KEYWORDS`.
  
  `@weasel-js/path-tools` adds `cornerShapePreset` (and `createCornerShapePreset(style)`), which edits corners in path edit. Each corner anchor shows a widget just inside it, a small tile cut in the corner's shape, drawn and pressed as `corner:N` (matched by routing's new `isCornerWidget`) while chrome-caps shows `path-edit.corners`, which is on by default. A drag on one (`editCornerAction`) sets the corner's radius live and commits one undo step; pressing the widget of a selected anchor sets every selected corner. `cycleCornerShapeAction`, in the `anchors` group, steps the selected corners through the keywords, and `setCornersAction` sets their shape or radius from its `shape` and `radius` params, typed for `<SceneCanvas tune>`. `CORNER_CONTROLS`, `cornerControlsState`, `cornerControlsParams`, and the `useCornerControls` hook are a prefs-form panel over the selected corners: the keywords, a curvature slider from -4 to 4, and the radius, mixed where the corners differ.
  
  A path-edit extension's part (`PathEditPart`) can carry its own `hitRadiusPx` and a `standoff`, a screen-pixel push along a world-space normal, so it keeps its distance from the path at any zoom.
  
  A `PathEditHost` can own the anchor selection too, through optional `selectedAnchors` and `setSelectedAnchors`, so an app seeds which anchors start selected and shows what is selected. Giving a sharp corner a shape, through `setCorners` or `cycleCornerShape`, also gives it a radius: the call's own, or a quarter of the room the corner has.
- 1774dc4: `useGestureDispatcher` takes a `clientToLocal` option: the host's mapping from a client point to CSS pixels from the canvas's corner. The painted cursor, a wheel or pinch zoom's anchor, and a pending long-press's position use it; without it the element's rect is subtracted as before. `<SceneCanvas>` supplies its own, so on a canvas with a `clientToWorld` override — one drawn under a CSS transform, say — the painted cursor sits under the pointer and a zoom holds the point under it still.
- 0a30bde: `useGestureDispatcher` takes `hears: 'own'`, which matches only the actions registered at its registry's own node and not those of the canvases nested under it.
- 8ff3b4b: A double-click on a grouped member names its outermost group, so `modeTriggers` enters isolation on it, and repeated double-clicks drill one group further in each time. `<SceneCanvas isolatedGroup>` says which group isolation is working inside; a double-click names the outermost group below it, or the node hit where no group stands between them. `doubleClickTarget` is the one rule, applied by the canvas's body classification: `BodyClassification.doubleClick` carries the named node, a press carries it as `doubleClickBody` to the double click it completes, whose `kind:` targets match it, and the `hitAt` dep reports it as `doubleClick`. `enterPathEdit` stands aside when a double-click names a group. Single clicks are unchanged. Behavior change: a double-click on a grouped path used to open the path in path-edit.
- d2749ce: A selection now has a resize handle at the middle of each edge as well as each corner. Dragging one resizes along that axis only, with the opposite edge pinned; on a rotated node it moves along the node's own axis, and shift keeps the aspect, growing the other axis about its center. The handles report `handle:top`, `handle:right`, `handle:bottom`, and `handle:left`, carry a resize cursor along their axis turned with the node, are drawn by the selection overlay alongside the corners, and are hit ahead of any node body, so a press just outside a selected node's edge resizes it rather than moving the node behind. A side under six handle radii on screen (48 px at the default size) gets no edge handles, so a small node keeps its corners and a body to grab.
  
  On by default. `<SceneCanvas selectTool={{ resize: { edgeHandles: false } }}>` turns them off; `createCornerResizeAffordance({ edges })` and the selection overlay's `resizeHandles: { edges }` do the same where those are used directly. Whether a node gets edge handles is decided by `resizeHandlesFor` from the handles' hit radius alone, never the painted size: `<SceneCanvas>` resolves one `ResizeHandleLayout` (`selectTool.handleHitRadius`, else the device-scaled default) and its overlay, its own hit-test and every added view's read it, so no setting of `handleHitRadius` or `handles.size` draws a handle that can't be grabbed or takes a press where none is drawn. A `<SceneCanvas>` view added with `views` now also honors `selectTool.handleHitRadius`, which it used to ignore. The handle layout is one table, `RESIZE_HANDLE_ANCHORS` (corners first, then edges), placed by `handlePoint`; `CORNER_ANCHORS` is its corner half and `cornerPoint` is deprecated in favor of `handlePoint`. Behavior change: `fixedCornerOf` now pins the center on a `'free'` anchor axis instead of the bounds origin, which only differs when a constraint resizes that axis.
  
  <!-- bump-approved: minor: maintainer — 1.11.0 release requested 2026-10-18 -->
- 6525caa: An ongoing gesture can take the wheel while it is in flight. `OngoingHandle.onWheel(ctx)` is called with each wheel event before any wheel binding sees it, newest gesture first; returning `true` claims the event, so the viewport neither zooms nor pans, and anything else lets it through to the bindings as before.
  
  `OngoingHandle.overlay()` may now answer a list of overlays as well as one, for a gesture showing several runs at once. This is breaking for code that reads `overlay()` directly and expects a single overlay: read it through the new `overlaysOf(handle)`, exported from routing and core, which always answers a list. Core's overlay painter, gesture bounds and parallax-plane mapping, and kernel3d's `collectOverlayBoxes`, all read it that way.
  
  `OverlayRole` names one more kit role, with a stroke in core's overlay painter: `falloff`, the reach of a soft-selection drag.
- 63b310c: Icons are named, not drawn, by the code that uses them. This is breaking.
  
  `@weasel-js/icons` is new. An icon is a qualified name, `namespace:name` (`core:undo`, `ui:close`, `path-tools:reversePath`), held as an `IconRef`. Each package's `icon()` makes one and qualifies its own bare names: in core, `icon('undo')` is `core:undo`. A registry supplies the glyphs: mount `<IconRegistryProvider icons variants>` from `@weasel-js/core` at the app root, or give `<WeaselProvider>` its new `icons` and `iconVariants` props. Core, ui and path-tools each publish their table at `./icons` (`import { icons } from '@weasel-js/ui/icons'`). A name no registered table holds draws a placeholder and warns in development, and draws nothing in production.
  
  `@weasel-js/icons-plugin` is new too. Its build plugin, `weaselIcons`, ships only the glyphs a build names. In an app's vite, rollup or rolldown build, `weaselIcons.vite({ mode: 'app' })` serves `virtual:weasel-icons`, holding the glyphs named by the app and by the weasel packages it imports, and fails the build on a name no table holds. `virtual:weasel-icons/all`, `/<namespace>` and custom variants each load as their own chunk, asked for with `useIconVariant(name)`. Types for the virtual modules are at `@weasel-js/icons-plugin/virtual`. The plugin is its own package so that installing `@weasel-js/icons` does not install a native parser. Core's and ui's `dist` is no longer minified, so the `@icon` annotations the plugin reads survive; a consumer's bundler minifies.
  
  What breaks:
  
  - routing: `Action.icon`, `ActionVariant.icon`, `ActionItem.icon` and `ToolPresentation.icon` take an `IconRef` from `icon()`, not a React node. So does `useCommand`'s `icon` option, which no longer takes a function read each time the command shows.
  - prefs: `PrefBase.icon` and an enum option's `icon` take an `IconRef`, not a free string. A schema saved with bare names, such as `"icon": "close"`, now draws nothing for them and warns in development; write `"ui:close"`.
  - core, ui and path-tools: the `…Icon` components are removed; draw `<Icon name={icon('core:rect')} />` instead. `NudgeAnchorsIcon` and its `dir` prop become four glyphs, `core:nudgeAnchors` (pointing right), `core:nudgeAnchorsUp`, `core:nudgeAnchorsDown` and `core:nudgeAnchorsLeft`. Core's `PaintKindEntry.icon` and `PaintKindFamily.icon` take an `IconRef`. Core's `ACTION_GLYPHS`, `IconProps` and `ActionGlyphProps` are gone, and so are ui's `ICON_PATHS`, `ICON_FILLS`, `ICON_GROUPS`, `MARK_ICONS`, `IconName`, `MarkIconName`, `FillableIconName` and `ActionIconSource`.
  - ui: `<Icon name>` and `mark`, `actionIcon` and `ActionBar`'s `icons` take `IconRef`s, and `isFillable` takes a glyph. `resolveIcon` draws a ref, or a qualified string read from data. `iconFromData(value)` reads a name from data as a ref, warning once in development about a bare one.
  - labkit: `CommandItem`, `ToolItem`, `ViewportControl` and `TrialTool` take an `IconRef` as `icon`, and so does `ConfigOption.icon`. `IconComponent`, the nine ui icon components labkit re-exported, and its `ICON_PATHS` and `IconName` are gone.
  - forge: `GlobalDeclaration.icon` takes an `IconRef`. `FrameSetup.icons` registers an app's own tables in every frame. A story's `control.icons` argTypes option takes qualified names (`'ui:statusSuccess'`); a bare `'statusSuccess'` now draws nothing.
  
  `@weasel-js/registry` exports `isDev()`, which `@weasel-js/react` re-exports. It reads `process.env.NODE_ENV`, which a production bundle folds to `false`, and the development diagnostics in core, routing, ui, labkit, renderer and animator all read it.
- c6a0a52: Kit settings for gestures, targets, the camera, orbit and the loupe. Under a `<KitSettingsProvider>` a consumer can now set `gestures.doubleClickMs`, `doubleClickPx`, `longPressMs`, `tapPx` and `dragPx` (read by the dispatcher, the move action and `useDragHandle`; an explicit `longPress` prop or `dragThresholdPx` param still wins); core's `targets` leaves `handlePx`, `anchorHitPx` and `rotationDistancePx` (the base that device scaling multiplies, under an explicit `handleHitRadius`), `segmentHitPx`, `anchorClickPx`, `pickTolerancePx` (under `geometry.pickTolerancePx`), and the pen, bone, weight and slice overlay dot radii; `view.animationMs` (under a move's own `ms`); `orbit3d.orbitRate` and `dollyRate` in kernel3d; and `loupe.wheelRate` in labkit. `coreKitSettingsSchema`, `kernel3dKitSettingsSchema` and `labkitKitSettingsSchema` describe these as prefs groups whose paths are the settings' paths, each default being the existing constant. Underneath: `createPointerRecognizer` takes `doubleClickMs`, `doubleClickPx`, `tapPx` and `dragPx` thunks; `<SceneCanvas>` publishes the provider's store as the `kitSettings` dep; `targetSizesPx` and `mergeLayersWithDefaults` take optional base sizes; `createPenPreviewLayer`, `createBoneOverlay` and `createWeightOverlay` take optional size readers; `@weasel-js/react` declares `KitTargetSettings`, the shared `targets` area. Additive.
- 98870f1: labkit gets a 3D orbit camera as an instrument capability, the sibling of
  `canvas` and `stage`.
  
  **`orbit`.** An instrument declaring `orbit: { initialView, limits, gestures,
  overlay }` gets a trial-owned kernel3d `Camera3d` in the trial's `view`, so the
  camera persists, Clone copies it and Reset restores it. A drag turns it,
  Shift+drag pans its target, the wheel and both pinches dolly, and a double
  click goes home, all through the gesture dispatcher. `useTrialOrbit()` reads and
  moves it from anywhere in the trial, and `as3DView` reads it off a stored view.
  `<Orbit>` is exported for use outside a lab. `orbit` beside `canvas` or `stage`
  throws. labkit now depends on `@weasel-js/kernel3d`.
  
  **One camera surface for 2D and 3D.** The lab's zoom controls drive an orbit as
  they drive a 2D camera, reading its zoom as home distance over distance, and
  `RenderContext.trial.zoom` means the same. `CameraGestures` serves every camera
  and gains `home`, a double click back to where the camera opened — on by
  default for an orbit, opt-in for a 2D camera through `onHome` on `<Stage>`,
  `<CanvasStack>` and `<CameraInput>`.
  
  **Breaking.** `CameraGestures.pan` is renamed `drag`, since on an orbit a drag
  turns rather than pans. `CameraView` gains a required `zoomOf(view)`, so a
  `CameraView` built by hand needs one. `useViewPlacement` returns `{ place, home }`
  rather than the placement function.
  
  **kernel3d.** `orbitBy` and `dollyBy` take an `OrbitLimits`, and `clampCamera`
  applies one; distance limits were fixed at 0.5..500, which is the default now.
  `panBy` and the `camera.pan`, `camera.pinchDolly` and `camera.home` actions are
  new, and `Camera3dDep` takes optional `limits()` and `home()`. `camera.dolly`
  now binds the ctrl+wheel a trackpad pinch arrives as, which used to zoom the
  page, and Safari's pinch. `useOrbitTool` binds Shift+drag to `camera.pan`.
  
  **routing.** A wheel reported in lines or pages — Firefox's mouse wheel — is
  converted to pixels before it reaches an action, so per-pixel rates are no
  longer about a sixteenth as fast there.
  
  **Icons.** labkit draws its glyphs from the app's icon registry, which it does
  not mount: a lab with none draws placeholders and warns. Mount
  `<IconRegistryProvider icons={kitIcons}>` (`@weasel-js/ui/kit-icons`) or the
  trimmed `virtual:weasel-icons` set at the app root; labkit's examples now do.
- 3246831: Declared menus. A `MenuDef` lists action ids in sections; tools and contributions carry them as `menus`, and `useMenus` declares them from any component. `<ActionsProvider>` now creates a `MenuHost` — or, with none above it, a canvas's own input scope does — reachable with `useMenuHost()` and as the `menuHost` dep, that picks the menu for a right-click, resolves its rows from the registry, and holds the open menu for a renderer to draw. Its rows are resolved and run with the deps of the canvas last used, the same ones `trigger` runs an action with.
- 5eda461: A number row in a schema menu now honors the leaf's `minAt` and `maxAt`, read from the menu's values the way a form or a selection panel reads them, so a menu cannot set a value those panels would refuse.
- 90851d1: A schema drawn as a menu keeps its number, color, and string leaves. `resolveSchemaMenu` turns a number leaf into a new `number` menu entry, in the units the leaf shows, and a color leaf into a new `color` entry; a string reads as a disabled `Name: value` row. Both are new `MenuEntry` kinds, so code that switches over every kind needs a case for each.
  
  A number row edits in place and the menu stays open. The DOM menu holds a field in the row: Enter on the highlighted row moves focus into it, the arrow keys step it there, and Enter or Escape hands focus back to the menu. The HUD menu draws a minus and a plus chip either side of the value. In both, `+` and `-` step the highlighted row. The menu controller's new `numberValue`, `setNumber`, and `spin` hold what was set while the menu is open, and `menuNumberText` prints a value as a renderer with no field does.
  
  A color row shows a swatch and the hex and is read-only in both menus.
  
  `clampToBounds`, `snapToStep`, and `spinKey` move from `@weasel-js/ui`'s internals to `@weasel-js/quantity`, where the menu model steps with them too.
- 797bf34: A number row in a menu drawn from a schema now honors the leaf's `endless` and `infinity`. An endless end sits one step past its bound, as it does on an endless slider, so stepping up from the bound reaches infinity, and an infinity stored there shows as the leaf's word for it, with no unit after it. This holds in the DOM menu and the HUD menu alike. The DOM menu's field also reads typed units now, in any unit the leaf's `unit` accepts.
  
  `clampToBounds` and `spinKey` in `@weasel-js/quantity` take an `endless` bound. `endlessAllows`, `endlessAt`, `endlessTrack`, and the `Endless` type have moved there from `@weasel-js/ui`, which still re-exports `Endless`. `UnitField` takes `endless` as well, so a property row's plain number field keeps an infinity typed at an endless end where it used to clamp it to the bound. `prefUnitAccepts` is now exported from `@weasel-js/prefs`, which ui and routing both use. `prefDisplayBounds` returns the leaf's `endless`, with its ends swapped under a unit that runs backward. `MenuNumberEntry` gains `endless`, `infinity`, and `accepts`. `menuNumberText` now takes the entry in place of a suffix and a display.
- e901a2b: `actionShortcuts` now lives in `@weasel-js/routing` (core still exports it). `evaluateEnabled` takes an optional point and passes it to `Action.enabled`, so a menu can ask whether an action applies where it was opened. `ActionsRegistry.trigger` asks `enabled` at `{ x: params.worldX, y: params.worldY }` when both are numbers, so a menu row runs under the same question it was shown enabled for. `ActionShortcut` is now an alias of `@weasel-js/menu`'s `MenuShortcut`.
- da45b33: `MenuShortcut` is now the one shortcut shape, and `@weasel-js/gestures`' `ShortcutInput` is an alias of it rather than a wider copy: a key list naming spellings of one keycap, optional modifiers, and `shift: 'optional'`. A tool's `keybinding` can be a menu row's shortcut as-is. `@weasel-js/gestures` now depends on `@weasel-js/menu`, for that type only; menu still needs no React and no DOM. routing's `ActionShortcut` is the same type under a third name.
- 57725cc: Menus hang under a rect and register commands from callbacks. `placeMenuUnder` in `@weasel-js/menu` is new public API: it places a menu under a rect, flips it above, and right-aligns it at the right edge. `MenuOpenRequest.under` is an additive field, honored by the DOM and WebGL menu renderers, and `BarMenu` passes its button's rect. `BarMenu` takes an additive `defaultOpen` prop: it opens the menu once on mount, without taking focus, retrying as commands register until the menu has rows. `useCommand(id, label, run, options?)` is new public API in `@weasel-js/routing/react` and `@weasel-js/core`; its `icon` option takes an `IconRef`. The asset editor files menu roots under a "Menus" heading and previews them open.
- 2f51085: Menus take access letters and links. `access` on `PrefBase`, `PrefGroup` and `PrefSection` names a menu item's letter; the resolver carries it, and an alias's own letter wins over its target's. `@weasel-js/menu` gains `accessMatch` (finds the item a typed letter selects), `withLinks` (runs a link row's `href` through a navigator the host passes), and `href` and `current` on items. `onEdge` is new on the menu controller, called when Left or Right is pressed at a boundary. Link rows now navigate in the WebGL host. `KeyEffect` gained an `edge` variant, and `keyStep` now returns it for Left and Right at a boundary, which breaks a consumer that switches exhaustively over the effect: add a case for it.
- 86725ed: An ongoing action can name the modifiers it reads mid-gesture as roles: `Action.modifierRoles` declares each role's default keys, a tuning's `roles` or a binding's `opts.roles` moves one to other keys, and the dispatcher resolves them into `InvocationCtx.roles` on the press, every move, and the release. `roleReader` reads them, falling back to the default keys where nothing resolved them.
  
  Path edit's modifiers are roles now. `editAnchors` declares `selection.add` (Shift), `mirror.break` (Alt), `handle.holdAngle` (Shift), and `handle.holdLength` (Cmd or Ctrl); `marqueeAnchors` declares `selection.add`; the pen's handle drag declares `mirror.break`, `snap.constrain` (Shift) and `snap.suspend` (Ctrl); and `balanceHandles` declares the two handle locks. So `<SceneCanvas tune={{ editAnchors: { roles: { 'handle.holdLength': ['alt'] } } }}>` moves the length lock to Alt.
  
  Breaking: `locksInForce` takes the invocation context in place of its `ModifierState`, so it can read the roles.
- d4d28ad: The command palette titles a variant with its action's label and its own ("New: A4"), and a search matches that title. A variant whose label already opens with the action's keeps it ("Zoom In"). `actionItemTitle` gives the title; menus and bars still show the variant's own label. `@weasel-js/core` also exports `ActionDisabledReasonValue`.
- 616a4b2: Path edit's handle drags gain a length lock beside the angle lock. Mod (Cmd or Ctrl) held while dragging a control handle keeps its length and changes only its angle, as Shift keeps its angle and changes only its length; both together freeze it. The lock in force draws what it holds the handle to — the line, or the circle round the anchor — as a `polyline` overlay of the new `lock` role.
  
  Two toggle actions, `handleLock.angle` and `handleLock.length` (group `anchors`, no default binding, in the `paths` preset), hold a lock for every handle drag without a modifier. They set `handleLocks` on the `editAnchors` dep, which `EditAnchorsDep` gains with `setHandleLocks`, so a bar, the command palette, and `<SceneCanvas tune>` reach one value: `editAnchors`'s new `handleLock: 'angle' | 'length'` param (`EditAnchorsParams`) is where the locks start until a toggle is pressed.
  
  `@weasel-js/geom` adds `handleAtItsLength`, the length-holding counterpart of `handleAlongItsAngle`.
- 974682d: Three live path effects: a blend between two shapes, a shape bent along a path, and copies of a shape along a path. Each is one scene node whose `dependsOn` names its sources and whose path and pose both derive from them, so editing a source — moving it, or dragging its anchors — updates the effect, and it saves and loads under the registry key `kit:pathEffect`. A scene holds path effects when it registers them — `createScene({ registry: withPathEffectsRegistry() })` — since reading a source's outline needs the painters; without that the actions are disabled. `pathEffectNode(effect, sources, layer, PATH_EFFECT_DERIVATIONS)` makes one; `data.pathEffect` holds its settings. Dragging an effect drags its sources; resizing or turning it resizes or turns them, as `shapeSources` now reaches through any node whose pose derives from named dependencies, not only a container's children.
  
  The actions are in the standard set and the `paths` preset, in the `pathEffects` group (`PATH_EFFECTS_GROUP`): `blend` (Alt+Shift+B) over the first two selected shapes, `bendAlong` (Alt+Shift+W) and `repeatAlong` (Alt+Shift+R) laying the first selected shape along the second, `editPathEffect` changing an effect's settings as one coalescing undo step, and `expandPathEffect` (Alt+Shift+E, "Expand to Paths") replacing an effect with the ordinary paths it shows. `ActionParamSchema` types their params for `<SceneCanvas tune>`.
  
  A blend matches anchors contour to contour, splitting the shape with fewer at its longest segments until the counts agree, and picks the second shape's start point and direction to keep matched anchors closest; `startOffset` and `reverse` override that. Fill and stroke mix through OKLab, and a turned source turns its neighbors rather than squashing them.
  
  A `derivePath` can now paint in several parts, each in its own fill and stroke: return `pathFromParts(parts)`, and the `kit:derived` painter draws each part as itself while picking and bounds see one path.
  
  `@weasel-js/routing` adds `BROWSER_RESERVED_CHORDS` and `browserReservedChord(spec)`: the key chords a major browser or desktop takes before the page does. The new bindings stay clear of them.
  
  `@weasel-js/geom` adds the geometry: `prepareBlend` and `blendPaths`, `bendAlongPath` (refit to a tolerance, corners kept), `stationsAlongPath` and `repeatAlongPath`, `measurePath` (arc length measured once, with an optional smoothed heading, which `pointAlongPath` now uses), and `pathToCubicContours` / `cubicContoursToPath`. `@weasel-js/paint` adds `lerpPaint`, `lerpFill` and `lerpStroke`.
- dcca70c: Three warp tools bend the selected paths and keep the warp editable until it is expanded. `useDistortTool` drags the four corners of the selection's box on their own, mapped bilinearly (`mode: 'free'`) or projectively (`'perspective'`, which keeps straight lines straight). `useEnvelopeTool` drags the points of a mesh over the box (`rows`, `cols`), interpolated as a bicubic surface or as one Coons patch per cell (`mapping`). `usePuppetTool` pins a path where it is clicked and bends it when a pin is dragged, moving everything else as rigidly as the pins allow; Alt-click takes a pin out. Pass them through `<SceneCanvas tools>`; their keys are F, M, and B, and `keybinding` overrides or (with `null`) omits one. Their drag and pin actions read the same settings as params, so `<SceneCanvas tune>` can set them too, and the controls drawn over a path holding no warp yet are drawn from those tuned settings. `ActionsRegistry.paramsOf(id, given)` answers the params an invocation would start with, tunings included, and `<SceneCanvas>` publishes it as the `actionParams` dep.
  
  A warp is held on each path as `data.warp`, beside the geometry it made, and survives moving, resizing and rotating the node. Two new actions in the `paths` preset work on whatever warp the selection holds: `expandWarp` drops it, leaving plain geometry, and `configureWarp` remakes it with new settings. Editing the path's anchors, or any path command, also drops it. `withPathWarp` builds a node that opens already warped; `heldPathWarpOf` and `resolvePathWarp` read one back.
  
  `@weasel-js/geom` adds the maps underneath — `bilinearQuad`, `projectiveQuad`, `bicubicMesh`, `coonsMesh`, and `rigidPuppetMap` — and `warpPath(path, map, { tolerance })`, which carries any path through any point map and refits each segment as cubics within the tolerance, keeping every anchor. `PathWarp` describes a warp as data, with `applyPathWarp`, `warpControls` and `moveWarpControl` over it.
- cc54285: `ActionVariant` and `ActionDisabledReason` are now public API, no longer tagged `@experimental`. `useCommand`'s `variants` option takes `ActionVariant`s, so a command's variants can carry `tags`; the unreleased `CommandVariant` type is gone.
- 36eca7a: Breaking: `useAnimator` moved to `@weasel-js/animator/react`; the root entry has no React. `@weasel-js/core/math` no longer reaches routing or animator in its types. geom exports `FramedBox`. New `@weasel-js/font/metrics` entry carries `parseBmFont`, the face-metric readers and `cssFamilyName` with no DOM in its types, and `@weasel-js/diagram/layout` measures through it, so neither it nor `@weasel-js/diagram-elk` needs a browser. `faceMetricsOf` takes any value with `entry` and `outlineFace`, a `ResolveResult` included.
- 1be2ea9: New `deepEqual(a, b, { undefinedAsAbsent? })` in `@weasel-js/registry`: structural equality over arrays and plain objects from any realm, with every other value — a function, a class instance, a `Date` — equal only to itself. `undefinedAsAbsent` reads a key holding `undefined` as missing. `useCommand`, the schema editor's attribute aggregation, the selection panel's shared value, and text's range styles now all compare with it, in place of four private copies. Two of those copies compared a class instance field by field, and now compare it by identity: `useCommand`'s options and the schema editor's attribute values.
- f3398d4: The `@experimental` designation is retired. Everything that carried it is now ordinary public API: the actions registry and its built-in action descriptors and icons, the ambient pointer and selection contexts, `CanvasView`, the canvas extension API, the view resolver and viewport layer, the affordance helpers, path-tools' commands and icons, and `registerEffect`. No signatures changed.
- 9073669: Path edit has tools: a set of named tools, one active at a time, that each change what a plain drag in path edit does. With none on, a drag edits anchors as before. The `editAnchors` dep carries the active one as `tool` and switches it with `setTool(id | null)`; a `<SceneCanvas pathEdit>` host may own it by also giving `tool()` and `setTool(id)`, as it already owns the open path. A tool belongs to the open path, so leaving path edit puts it down. `pathEditToolAction(tool, label, icon)` makes a bar toggle for one (id `pathEditTool.<tool>`, group `anchors`, pressed while on), and `pathEditTool.exit` puts the tool down on Escape, so a second Escape leaves path edit. While any tool is on, `editAnchors`, `bendSegment`, `marqueeAnchors`, and `selectAnchor` stand aside; Alt-click still inserts an anchor.
  
  The first tool is the Simplify brush, a local version of the Simplify command. Its toggle, `pathEditTool.simplifyBrush`, sits in the `anchors` bar with the icon `core:simplifyBrush`. While it is on, a plain drag gathers every anchor a round brush passes over, and each unbroken stretch of them along a subpath is refitted as one span by Simplify's own fitter, at a tolerance in world units (default 1, as for Simplify). Only the anchors the shape does not need within that tolerance go, corners stay, and anchors outside the brush are left exactly as they were. The path previews the result during the stroke, release commits one undo step, and Escape mid-stroke cancels it. The action is `simplifyBrush`, in the standard actions and the `paths` feature preset; `ActionParamSchema` types its `radiusPx` (screen pixels, default 12) and `tolerance` for `<SceneCanvas tune>`. The cursor over the canvas is the brush ring, as wide as the brush a drag there would start, a tuned radius included.
  
  An action's hover `cursor` may now be a function of the params the winning binding would start it with, tunings included; `actionCursor(action, params)` reads either form, and `resolveOnly` reports the winning binding's `params`.
  
  Path edit draws the open path's outline as a thin accent line over its own paint, so a path stays visible under its markers, and an unselected anchor that sits closer to a neighbor on screen than a marker is wide is drawn as a small dot, so a dense freehand run reads as a line of dots rather than a solid band. `PathEditingOverlayStyle` takes `outlineStroke`, `outlineWidthPx`, and `denseDotRadiusPx`.
  
  `@weasel-js/routing` adds a `brush` overlay variant: `{ kind: 'brush', points, radiusPx }`, the world path a round brush has taken and its radius on screen. `<SceneCanvas>`'s dispatcher overlay paints it as the swept band and a rim at the brush's position, gated by the `action.brush` chrome-caps id.
  
  `@weasel-js/geom` factors Simplify's fitter onto a span: `simplifySpan(sub, closed, from, to, tolerance)` refits one stretch of a subpath and `simplifySubpath` a whole one, both of which `simplifyPath` now runs on. `simplifyAnchorsAt(set, flatIndexes, tolerance)` refits each unbroken run of the named anchors, and `anchorsUnderBrush(set, from, to, { radiusPx, scale })` answers the anchors within `radiusPx` of a segment, measured on screen.
- db8c16e: One snap pipeline for every gesture. Move, resize, rotate, insert (drag and click-place), pen and spiro placement, pen handles, anchor and handle drags in path edit, measure, and the symmetry center all begin a session on the `snap` dep at press and ask it each frame where their point lands. Every kind of target is a snap source, and one resolver ranks all of their candidates together: a point beats a line, a real target beats a fallback such as the grid, then the smaller move on screen wins, then source order. One readout layer draws what the result met. `docs/snapping.md` is the reference.
  
  **Breaking: removed APIs, with their replacements.**
  
  - `SnapDep.point` is gone: the `snap` dep is `begin(req)`, which returns a `SnapSession` (`at`, `angle`, `end`).
  - `<SceneCanvas toolOptions={{ snapPoint }}>` is gone: register a source in `<SceneCanvas snap={{ sources }}>`, `gridSnapSource` for a grid.
  - `selectTool.snap`, `SnapStrategy`, and core's `snap()` behavior adapter are gone: a grid is `gridSnapSource({ spacing, origin?, unitSystem? })`, ruler guides `guideSnapSource(getGuides)`. A pose that is neither a rect nor a `Path` passes its `OriginProjection` as `snap={{ originProjection }}`. Moving from `selectTool.snap: gridSnapStrategy(…)` to `gridSnapSource` also snaps resize corners, inserts and pen clicks to the grid, not only a move's origin.
  - `@weasel-js/guides`: `gridSnapStrategy`, `guideSnapStrategy`, `GuideSnapOptions`, `DEFAULT_GUIDE_TOLERANCE_PX`, and `pointSnapToGrid` are gone, and so are the `@weasel-js/guides/move`, `/resize` and `/insert` subpaths with their `snapToGrid`, `snapToGuides`, `SnapToGuidesMoveArgs`, `SnapToGuidesResizeArgs` and `SnapToGuidesInsertArgs`: use `gridSnapSource` and `guideSnapSource`. An import of `snapToGrid` from `@weasel-js/core/move` (a subpath that no longer had it) becomes `gridSnapSource` from `@weasel-js/guides`.
  - `@weasel-js/guides`: `alignMoveBehavior`, `alignInsertBehavior`, `alignResizeBehavior`, `AlignMoveArgs`, `AlignmentBehaviorBase`, `matchAlignment`, `MOVE_ANCHORS`, `AlignAnchor` and `AlignMatchResult` are gone: `alignmentSnapSource(opts)` snaps to siblings' edges and centers and `spacingSnapSource(opts)` to equal gaps, on move, resize and insert alike. `matchSpacing` and `measureGaps` stay.
  - `PointSnapBehavior`, `PointSnapContext`, `PointSnapResult`, `PointSnapFrame`, `ResizePolicy.pointSnap`, `useResizePolicy`'s `pointSnap`, and the resize option `pointSnapBehaviors` are gone: a resize snaps its dragged corner or edges through the session, so any source snaps it.
  - `lockAspectWithModifier` (with its `{ key }` option) and `DEFAULT_RESIZE_BEHAVIORS` are gone from `@weasel-js/core/resize`: Shift's aspect lock is the resize's `snap.constrain` role.
  - `snapRotationWithModifier`, `DEFAULT_ROTATION_SNAP_STEP` and `DEFAULT_ROTATE_BEHAVIORS` are gone: rotation snaps through `rotationSnapSource`, which every canvas asks, and the `snap.constrain` role (Shift) adds the 15° steps. `rotate: { behaviors: [] }` no longer turns rotation snapping off; `<SceneCanvas snap={{ omit: ['rotation'] }}>` does, and a source with the id `'rotation'` replaces the default.
  - `constrainTo45` is gone from `@weasel-js/core`: the pen's handle Shift is the session's angle step.
  - `usePenTool`'s `snapPoint` and `anchorSnapRadius` options are gone, and `useDragRect`'s and `useDragRadial`'s `snapPoint`: the pen and the drag gestures snap through the `snap` dep (`pathSnapSource` for anchors, `gridSnapSource` for a grid). A pen anchor joins an open end within `targets.penCloseHitPx` of the press before any snap.
  - kernel3d's `createSnap()` took nothing and snapped nothing; `createSnap(world, { sources?, reachPx?, store? })` takes the world and snaps.
  
  **New.**
  
  - `<SceneCanvas snap={{ sources, omit, reachPx, originProjection, readout, readoutStyle }}>` (`SceneCanvasSnap`), a feature preset's `snapSources`, and `useSnapSource(source)`.
  - One reach for every source that sets none, the kit setting `targets.snapPx` (8 screen px; `DEFAULT_SNAP_PX`).
  - The snap source contract: `SnapSource`, `SnapCollect`, `SourceCandidate`, `Locus`, `SnapProbeAt`, `SnapGesture` (with `'handle'`), `SnapEdge`, `SnapEdges`, `AngleCollect`, `AngleCandidate`, `SnapMark` and `SnapMarks`; the session types `SnapBegin` (with `reachRad` and `theta0`), `SnapConstrain`, `SnapMods`, `SnapOutcome`, `SnapResizeBox`, `SnapSession`.
  - Sources: `pathSnapSource` with `PathSnapSourceOptions` (and `only`), `measureEndSource` with `MeasureEndSourceOptions` (`reachPx`), and `rotationSnapSource` in core; `gridSnapSource`, `guideSnapSource`, `alignmentSnapSource` and `spacingSnapSource` in guides; `handleSnapSource` and `HandleSnapOptionsInput` in path-tools (`createHandleSnapPreset` and `createHandleSnapExtension` take options or a thunk of them, and the preset registers the source); `boxSnapSource`, `alignPlaneSource`, `groundGridSource` and `GroundGridSourceOptions` in kernel3d.
  - The modifier roles `snap.suspend` (Ctrl) and `snap.constrain` (Shift), declared by every snapping action: `SNAP_ROLES`, `snapMods`, `SNAP_ANGLE_STEP` (the one 15° step for a line insert, a measurement, a rotate and the symmetry axis), `SNAP_AXIS_STEP`, and `stepAngles`.
  - The readout: `createSnapReadoutLayer`, `SnapReadoutStyle`, `createSnapOutcomeStore`, the `snapReadout` dep (`SnapReadoutDep`), and the drawing helpers `tickedSegment`, `pillCommands` and `measuredSegmentCommands`. The debug overlay's `snap` feature draws every candidate the resolver weighed.
  - Building blocks for a host's own session: `resolveSnap` and its types in `@weasel-js/geom/nd`, with `stepLine` and the flat math under it (`Flat`, `Vec`, `flatDim`, `closestOnFlat`, `closestBetweenFlats`, `intersectFlats`); `gatherSnapCandidates`, `resolvedSnapMarks`, `snapSourcesFor`, `GatherSnapOptions`, `SnapCandidateMark` and `SnapGeometry` in core; `pointSnap`/`PointSnap` for a tool placing points.
  - `@weasel-js/geom/3d` gains `vec3`, `distance`, `lerp`, `pointOnRay`, `aabbOfPoints`, `closestPointOnLine`, `closestPointOnSegment` and `closestPointsRayLine`.
  - `@weasel-js/core/test-seams` gains `createSnapSession2dForTests` (with `SnapSession2dOptions`), a 2D session for tests outside core; it is not public API.
  - kernel3d: `projectSnapMarks` with `ScreenLine` and `ScreenPoint`, `projectPoint`, and `Snap3dOptions`.
  - `InsertDep.commit` and `InsertDep.build` take an optional `ends: InsertEnds` (the drag's start, end and `fromCenter`); click-place passes them too. kernel3d's `createInsert` builds its footprint from the two ends cast onto the ground, so a 3D click-place centers its footprint on the snapped ground point.
  - path edit: `PathEditDragStart.snap`, `PathEditDrag.end`, `SnapMods.hold`.
  
  **Behavior changes.**
  
  - Every `<SceneCanvas>` snaps point gestures to other nodes' anchors — rect and text corners, ellipse quadrants, path anchors — through a default source with `pathSnapSource`'s id, `'path-snap'`: pen placement and handle tips, spiro points, anchor drags, line and box insert, click-place, measure ends and the measurement end drag, and the symmetry center; not move, resize or rotate. `snap={{ omit: ['path-snap'] }}` drops it, and a consumer's own `pathSnapSource()` replaces it rather than doubling. A point target on the gesture's own `origin` is never offered, so a handle tip does not stick to its anchor.
  - A grid gives way to a target in reach on its axis, where alignment used to add its delta on top of the grid's. Guides and alignment reach 8px, not 6.
  - Ties between equally good results break by source order, then by the order a source yields its targets.
  - Ctrl suspends snapping on every snapping gesture, a pen drag and an anchor drag included; a handle drag keeps Ctrl as its length lock.
  - A rotate snaps to quarter turns and to other nodes' angles without Shift (new); near the pivot its reach is capped at 30°.
  - Shift on a move locks it to the horizontal, vertical or 45° line through the press (new), and so does Shift on an anchor drag (new).
  - Shift on a line insert, a measurement or a pen handle puts the end at the pointer's nearest point on the stepped line through the start (it used to keep the drag's length), and that line meets snap targets.
  - An anchor drag meets every point-gesture source, a grid included.
  - A multi-root move snaps each root's origin, the nearest winning, not only the first node's.
  - A move's behaviors run on the snapped delta, and a behavior's translate stands, so a container's slot preview wins over a snap target in reach.
  - A measurement end drag keeps its offset from the press (it used to jump the end to the pointer), and no longer snaps to its own measurement's ends.
  - kernel3d's `translate` puts its plane at `up · position`, the same as before for +y up.
- e287da2: Spacing hints, as one preset. `createSpacingHintsPreset()` is a `<SceneCanvas features>` entry: a move snaps the selection so its gap to a neighbor equals one already between its siblings and marks the equal gaps, and holding Alt over a shape measures its distance from the selection. Options turn off the spacing snap or the readout, add snapping to siblings' edges and centers, and set the snap distance and color. Turning it off is leaving it out of `features`.
  
  A `FeaturePreset` can now carry `moveBehaviors`, folded into every move the presets' ambient bindings run, after the select tool's own.
  
  The pieces are exported too. `measureDistances(from, to)` returns the gaps between two boxes on each axis where they separate, or from an inner box to the edges of the one holding it, as `SpacingGap`s, with leader lines where a gap runs past its target. `distanceReadout()`, which the preset brings, is a surface contribution for `<SceneCanvas ambient>`: while Alt (or the `modifier` given) is held over a shape, it draws the distances from the selection to that shape. `siblingBounds`, `worldBoundsOf`, and `worldUnionOf` read world boxes off a scene; `siblingBounds` is the boxes equal spacing measures while some ids move.
  
  A modifier going down or up over a resting pointer now dispatches a `hover`, with the new modifiers, so a hover binding that needs a key held answers it without waiting for the pointer to move.
  
  Core exports `scenePoseFrame` and `PoseFrame`: world reads and local writes over a scene's own composition.
- c4e499e: A declared menu is now a prefs schema. `MenuDef` holds `menu: PrefGroup` in place of `sections`, and `MenuDefEntry` and the `actionVariants` entry are gone: an action leaf naming a parametric action already lists one row per variant, and one naming `id:variant` lists that variant alone. `resolveSchemaMenu(schema, sources, at?, params?)` draws any schema subtree as menu entries, so a toolbar can open one as a menu; `resolveMenu` calls it, and core re-exports it with the `MenuSources` type. An `actions` leaf lists every action in its registry group, a group drawn `as` a `menu`, `page`, `tab`, or `panel` is a submenu, and any other group sits inline between separators. Booleans become checked items and enums radio rows, read through the new optional `MenuSources.values` and written through `MenuSources.onChange`; a `readout` one is a disabled row showing its state. An `action` leaf naming no registered action is a disabled row that warns in development, since a menu holds no code. A `label` leaf is a disabled row, a `separator` leaf a separator, an `alias` the leaf it points at (in `MenuSources.over`, else the menu's own schema), and `showIf`/`enableIf` hide and disable rows when `values` is given. Leaves a menu cannot edit, such as numbers and colors, are left out. Menus contributed under one id merge as each contribution's children in turn with a separator between, keeping their keys, so value paths do not move. `pref` gains `action`, `actions`, `label`, and `separator` builders. Breaking for any declared menu written with `sections`.
- e40a56f: `useCommand`'s `keys` takes the `{ spec, opts: { params } }` form an action's `defaultBinding` does, alone or in a list, so a variant gets its own key: `{ spec: { kind: 'key', key: '=' }, opts: { params: { dir: 'in' } } }` runs the command with `{ dir: 'in' }`, and that variant's menu row and palette entry show `=`.
- 15fbffb: `useCommand` takes `variants`, and its callback receives the params it was triggered with, so a parametric command — one entry per variant in a bar, menu or palette — needs no hand-built `Action`. Additive.
- Updated dependencies [304f53a]
- Updated dependencies [60d8e39]
- Updated dependencies [ed0e096]
- Updated dependencies [65be8d3]
- Updated dependencies [10b67bb]
- Updated dependencies [95d22f1]
- Updated dependencies [5338358]
- Updated dependencies [cf7b009]
- Updated dependencies [6072e93]
- Updated dependencies [53ba41a]
- Updated dependencies [4da5998]
- Updated dependencies [7162a7a]
- Updated dependencies [765cd31]
- Updated dependencies [8ff3b4b]
- Updated dependencies [8374354]
- Updated dependencies [5adbb76]
- Updated dependencies [681c3f9]
- Updated dependencies [63b310c]
- Updated dependencies [b36ceac]
- Updated dependencies [34f8b09]
- Updated dependencies [ebb8804]
- Updated dependencies [c6a0a52]
- Updated dependencies [628c62d]
- Updated dependencies [ad0b069]
- Updated dependencies [d32cb70]
- Updated dependencies [fb75358]
- Updated dependencies [90851d1]
- Updated dependencies [797bf34]
- Updated dependencies [fe20dc4]
- Updated dependencies [da45b33]
- Updated dependencies [57725cc]
- Updated dependencies [2f51085]
- Updated dependencies [c6d61e0]
- Updated dependencies [3f89d6b]
- Updated dependencies [7cbedd8]
- Updated dependencies [c17c978]
- Updated dependencies [a4c99c1]
- Updated dependencies [c53b0ae]
- Updated dependencies [c4840ed]
- Updated dependencies [616a4b2]
- Updated dependencies [0677769]
- Updated dependencies [974682d]
- Updated dependencies [7afe8cd]
- Updated dependencies [71c079d]
- Updated dependencies [dcca70c]
- Updated dependencies [5f12888]
- Updated dependencies [d18df3e]
- Updated dependencies [46c731d]
- Updated dependencies [36eca7a]
- Updated dependencies [c1680fd]
- Updated dependencies [0430dcc]
- Updated dependencies [1be2ea9]
- Updated dependencies [c2048de]
- Updated dependencies [7947fdf]
- Updated dependencies [9073669]
- Updated dependencies [798e9b0]
- Updated dependencies [f082c83]
- Updated dependencies [db8c16e]
- Updated dependencies [4df0749]
- Updated dependencies
- Updated dependencies [365ab72]
- Updated dependencies [59b5936]
- Updated dependencies [c4e499e]
- Updated dependencies [5ebf7e7]
- Updated dependencies [7a31f9d]
- Updated dependencies [4cec295]
- Updated dependencies [1faab2d]
- Updated dependencies [d705830]
- Updated dependencies [398d71e]
- Updated dependencies [329aa39]
  - @weasel-js/registry@1.11.0
  - @weasel-js/prefs@1.11.0
  - @weasel-js/geom@1.11.0
  - @weasel-js/gestures@1.11.0
  - @weasel-js/history@1.11.0
  - @weasel-js/icons@1.11.0
  - @weasel-js/react@1.11.0
  - @weasel-js/menu@1.11.0
  - @weasel-js/quantity@1.11.0
  - @weasel-js/modes@1.11.0
  - @weasel-js/cursor@1.11.0
  - @weasel-js/select@1.11.0

## 1.10.1

### Patch Changes

- c7b7ed5: In path edit, dragging a segment bends it: the point pressed follows the pointer and the segment's two handles move to carry it, and a straight segment becomes a curve. An end anchor that was smooth stays smooth, its other handle turning at its own length. It is the `bendSegment` action, in the standard actions and the `paths` feature preset. A drag that starts on an anchor or off the path still moves anchors or draws the marquee, and on a canvas with no mode registry a drag that starts on the edge no longer moves the shape.
  
  Path edit now lays a `segment` affordance along the edited path's outline, under its anchors and controls, and `bendSegment` binds to it. Affordance regions take a new shape for it, `{ kind: 'outline', path, hitRadiusPx }`: hit within that many screen pixels of the path's outline. `@weasel-js/routing` adds `isSegment` for that hit and `isPathEditPart` for any anchor, control, or segment hit; `move` turns down a press on any of them.
  
  `bendSegment(set, grip, dx, dy)` (`@weasel-js/geom`) is the edit underneath, taking the `{ sub, segIdx, t }` that `segmentAt` reports.
- 7c5af8a: Filling an empty tool slot no longer counts as a tool switch. A `<SceneCanvas>` with no `initialActive` seeds its first tool after mounting, and that used to cancel every live gesture and every `useOngoingAction` edit opened while the canvas mounted. Tools still hear `onActivate` when the slot is filled; only switching away from a tool ends what was in progress.
- 789e80d: A `hover` binding can ask for the pointer leaving. `HoverSpec` takes `motion: 'leave'`, written `hover(leave)` in a route: the binding then runs when the pointer passes out of what it targets, onto something its `target` does not match or off the surface, in place of on each move. With no `target` it runs only when the pointer leaves the surface. Its params are those of the move that took the pointer out, or of the last move before it left the surface. Additive: `hover` gains a `motion` arg in the route grammar that defaults to `move`, `HoverEvent` gains `from` and `off`, and `HoverWhere` is exported. A binding for a move and one for a leave on the same target no longer read as a conflict.
- 35c4879: One answer to "is a pointer held on this canvas". `heldPointers(element)` is new in `@weasel-js/gestures` (additive): it counts the pointers pressed on an element with any button and not yet released, and every reader of one element shares its listeners. The dispatcher's `hover` gesture and hover cursor, a layer's `onUncapturedMove`, and the `pointer` dep's published position all read it, where each used to track a press its own way.
  
  What changes: a move with a secondary or middle button held is no longer a `hover`; `onUncapturedMove` stays off until the last of several pointers is released, and through a `pointerleave` mid-press; and the `pointer` dep no longer reports a position for a drag that began outside the canvas and passed over the page.
  
  `giveKeys` (`@weasel-js/react/testing/giveKeys`) releases the middle-button press it makes.
- b67b6cd: `useOngoingAction` no longer commits an open edit during StrictMode's rehearsal unmount. The
  commit on unmount now waits a microtask, and a remount with the same action id in that time
  keeps the edit open; a real unmount still commits it, and changing the id still commits the old
  action's edit at once.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- b5267f9: The rotate cursor now turns with the pointer, so the opening of its arc faces the selection's pivot from wherever the pointer is: over the rotation ring, and through the rotate drag, which used to show no rotate cursor at all. It used to be turned to match the target's own rotation.
  
  Two new surfaces carry it. An `AffordanceRegion`'s `cursor` may be a function of the pointer's world point and the view, worked out on each hit and reported on `AffordanceRegionHit.cursor`; read the cursor there rather than off `region.cursor`, which may now be a function. An `OngoingHandle` may declare `cursor()`, read after every move and ahead of its action's `activeCursor`.
- 690ea72: Hold Space while drawing a rectangle, ellipse, line, polygon, or star to move the shape instead of resizing it; let go and the drag resizes again from where the shape now sits. It is the `insert.reposition` action, which each kit shape tool binds through `INSERT_REPOSITION_BINDING` (a Space hold gated to the tool's own engaged phase), so a consumer's own drag-to-draw tool can bind it the same way. A grid-snapped start stays on the grid as it moves.
  
  An offhand tool now engages only between gestures: `buildToolOffhandBindings` gates its key-held specs to `[{ channel: '*', phase: 'initial' }]`. Before, pressing Space mid-drag pushed the hand tool, and the tool switch canceled the drag.
- e962494: New package, `@weasel-js/symmetry`: live symmetry groups. A group's copies (a mirror at any angle, both axes, a point, radial, kaleidoscope, or a repeat with an optional glide) are drawn from its real children. Every edit to a child therefore reaches every copy, a click on a copy selects the child it copies, and `bakeSymmetry` turns the copies into real nodes. `createSymmetry(scene).contribution` draws the guide with draggable center, axis, and step handles, sends every tool's shapes into the active group, and keeps a path that is its own image under its group symmetric while its anchors are dragged or nudged.
  
  Core gains what the package is built on, and each piece is usable on its own:
  
  - `ContainerNode.copiesFromPose`: a container draws its subtree again under each affine it returns. Hit tests reach into the copies, and the clip travels with each one. Additive.
  - The `insertInto` dep: the container the `insert` dep puts new nodes into.
  - The `pathSymmetry` dep: transforms that anchor drags and nudges keep a path symmetric under.
  
  `@weasel-js/geom` adds `anchorSymmetry`, `anchorSymmetries`, `translateAnchorsSymmetric`, and `moveHandleSymmetric`. `@weasel-js/svg` writes a container's copies as transformed groups.
- 92c2e8e: `<SceneCanvas tune>` changes a built-in action on one canvas without restating it. Keyed by action id, an entry sets `params` every invocation starts from (a thunk is read on each call, so a value changed mid-drag reaches an ongoing action) and adds `bindings` beside the action's own. A binding's or a `trigger` call's own params are laid over the tuned ones. The tuning applies to whichever descriptor holds the id, from a preset or a tool, so setting a param no longer means copying the gesture that reaches the action. Additive: `ActionsRegistry.tune(id, tuning)` underneath it, `tuneAction`, the types `ActionTuning`, `ActionTunings`, `ActionParams` and `TunedBinding`, and `ActionParamSchema`, which types params by action id for the kit's parametric actions and takes an app's own entries by declaration merging, as `DepSchema` does. `BoundGesture` is no longer marked experimental.
  
  `SceneCanvasViewport` names the type of `<SceneCanvas viewport>`.
- Updated dependencies [cbd5b4d]
- Updated dependencies [aaa2b4f]
- Updated dependencies [c7b7ed5]
- Updated dependencies [ee59ccd]
- Updated dependencies [789e80d]
- Updated dependencies [b8bfb2d]
- Updated dependencies [35c4879]
- Updated dependencies [9eefcc7]
- Updated dependencies [886380f]
- Updated dependencies [d8b51a4]
- Updated dependencies [62e766c]
- Updated dependencies [ab9ea7a]
- Updated dependencies [e962494]
- Updated dependencies [10c5d41]
  - @weasel-js/geom@1.10.1
  - @weasel-js/gestures@1.10.1
  - @weasel-js/history@1.10.1
  - @weasel-js/select@1.10.1
  - @weasel-js/cursor@1.10.1
  - @weasel-js/react@1.10.1
  - @weasel-js/modes@1.10.1
  - @weasel-js/registry@1.10.1

## 1.10.0

### Minor Changes

- 9f5cdb2: A binding can say it is declared ahead of another on the same input on purpose: `opts: { yields: true }`. The route-conflict check does not report a pair whose earlier binding yields. The dispatcher already fired the next binding when an action declined through `enabled()`; this only tells the check that the order is the design. The slice tool's point drag and the keys `modeShortcuts` binds use it, so a tool set with slice in it, or a mode entered on a key another mode commits on, no longer warns. An entry key shared that way is still reported when `modeShortcuts` is given no `canEnter`, since nothing then keeps it from firing inside the other mode.
  
  <!-- bump-approved: minor: maintainer — 1.10.0 release requested 2026-10-13 -->

### Patch Changes

- cd8cbbd: Fixes: a key typed with AltGr could not match a key binding. A layout that types `[` with AltGr reports Ctrl and Alt held with it, and the strict modifier match read that as a chord. The dispatcher still tries the chord as reported first, so a binding that names Ctrl+Alt keeps it; when nothing takes it and the browser reports AltGraph, it tries again without Ctrl and Alt. A key that reports its own letter or digit is left a chord, because Firefox on Windows reports AltGraph for a plain Ctrl+Alt as well. Checked in jsdom only, not on a Windows browser.
- 1f7548d: routing: the pointer store and the selection context live in `@weasel-js/routing/react` now. That is `PointerContextProvider`, `createPointerStore`, `usePointerContext`, `usePointerPosition`, `SelectionContextProvider`, `SelectionContextProviderIfRoot`, `useSelectionContext`, and `usePublishSelection`, with the `PointerContextValue`, `PointerWorldPos`, and `SelectionContextValue` types. `@weasel-js/core` still exports every one of them.
- de60e10: Adds API: range selection on the canvas. `useSelection({ mode: 'multi', range: 'shift', extend: 'meta' })` selects everything from the last pressed id through the one clicked, and `<SceneCanvas selectionOptions>` takes the same options. The hook now keeps an anchor: a plain or toggling click moves it, a range leaves it where it is, and a selection set by anything else ranges from its last id.
  
  `order` names the sequence a range walks, for a host with one of its own, such as a layer panel's rows. Decided on an agent's judgment: with no `order`, a hook bound to a scene walks the order the scene paints in (`scene.renderOrder()`), and a hook with neither replaces on the range key. Nothing ranges unless `range` is set, so existing callers are unchanged.
- e80de55: Fixes: the selection outline, the corner handles, and the rotate badge were drawn on the unskewed box of a node whose pose carries a `transform`. They are drawn on the shape as `poseFrameOf` draws it.
  
  Adds API: `Bounds` carries an optional `transform` beside its `rotation`, and the bounds a canvas hands its chrome carry the pose's. `rotationHandle` reads it.
- 329f658: Fixes a tool's cursor disappearing after a hover cursor: with a tool that declares a `cursor`, moving over something that shows a cursor of its own and off again left the canvas with no cursor until the tool changed. `SceneCanvas.toolCursor.test.tsx` shows it with a registered layer's hit claim. The tool's cursor and the hover cursor were written to the same inline `cursor` style by two writers, and clearing the second removed the first.
  
  Adds API: `createCursorSink({ element, painted })` in `@weasel-js/cursor`, also exported from `@weasel-js/core`, is one writer for both. It holds a base cursor and an override, writes the element's `cursor` style and the painted-cursor state, and puts the base back when the override clears. A canvas makes one and exposes it as `CanvasExtensionApi.cursorSink`; `useGestureDispatcher` takes it as the `cursorSink` option, and without one behaves as before. A hand-built `CanvasExtensionApi` now needs the `cursorSink` field.
- 7063584: Fixes: a canvas with no binding for a drop was still a drop target. An OS drag over a `<SceneCanvas>` without the `ingest` preset showed the copy cursor and the `weasel-dropover` class, and the drop was swallowed with nothing inserted. `useGestureDispatcher` now asks its bindings on each `dragover` whether one would take a drop of what the drag carries, and only then cancels the event and adds the class. A drag nothing would take is left to the page.
  
  This is a behavior change, decided on an agent's judgment: the question is answered per drag, by the bindings, with no new channel flag. A consumer's own `drop` binding makes the canvas a drop target without the `ingest` preset, and a binding typed `drop(image/*)` refuses a drag of plain text. A file whose type the browser withholds until the drop (Firefox names it `application/x-moz-file`) is accepted while it hovers.
  
  Adds API: `UNKNOWN_MIME` in `@weasel-js/gestures`, the MIME of an item whose type is not known yet, which `matchIngestTypes` lets through every glob; and `itemTypesFromDataTransfer` in `@weasel-js/routing`, what a drag in flight says it carries.
  
  Changes API: `SceneCanvasApi.ingest()` returns a boolean, where it returned nothing. `false` means the canvas had no `ingest` action to run, which was a silent no-op before; it also warns under the `ingest` debug namespace.
- 229ee1c: Breaking: `ToolBounds` is gone from `@weasel-js/routing`. It was an alias of `Bounds` kept for `Tool.previewBounds`, which was removed earlier; import `Bounds` instead.
- c5a7bd3: A subscriber that throws no longer stops the subscribers after it, or throws into whatever caused the notify, in `createPointerStore`, `createLongPressStore`, and a dispatcher's `subscribe`. Each now notifies through `createEmitter`, as do the actions, dep, and active-tool registries, which already kept going; the error goes to `console.error` as `weasel: a subscriber threw`. A subscriber added during a notify now waits for the next one. `@weasel-js/routing` now depends on `@weasel-js/registry`.
- de319ce: Types a public signature names are exported now, so a consumer can write them down and the API reference links to them. All additions; nothing is renamed or removed.
  
  - core: `ViewLike`, `TargetTransform`, `WeightEnv`.
  - diagram: `DiagramRouter`, `DiagramTextStyle`, `DiagramDerivePose`, `Forest`.
  - font: `DynamicFace`.
  - forge: `ArgCondition`, `ComponentHistory`, `StoryGlobals`, `StoryLayout`, `StoryViewport`, `TimelineSpan`; from `/frame`, `Channel`, `ToFrame`, `FromFrame`, `ConfigAnswers`, `FaultPhase`; from `/shell`, `StoryRegistryOptions`, `StoryChanges`, `IndexEntry`, `CssVarReport`, `TrialFrameCalls`, `Libraries`, `SchemaDescription`, `DescribedShape`, `DescribedEntry`, `SectionDescription`.
  - guides: `SnapToGuidesInsertArgs`, `SnapToGuidesMoveArgs`, and `SnapToGuidesResizeArgs`, each from its own subpath.
  - hud: `AttachHudOptions`, `SourceRect`, `LoupeBaseOptions`.
  - labkit: `MarkPose`, `AnnotationStorage`, `PaintedMark`, `ControlPanelProps`, `ControlPack`, `LoupeBindings`; from `/state`, `InstrumentHooks`; from `/config`, `Branching`, `Fields`, `FieldValues`, `Variants`, `VariantValues`.
  - paint: `InCommandUnits`, `WithPatternHandle`.
  - quantity: `FractionOptions`.
  - renderer: `ShaderStage`, `UniformArray`.
  - routing: `ToolScopes`.
  - svg: `SvgDraftPose`.
  - text-dom: `OverlayRunBase`.
  - theme: `DtcgDocument`; from `/engine`, `SemanticCommon`, `DtcgGroup`, `DtcgAxesExtension`, `DtcgLayer`.
  - ui: `ButtonBase`, `ButtonRegular`, `ButtonIconOnly`, `ToggleBarCommonProps`, `ToastFn`, `Fold`, `DistributiveOmit`, `WalkCtx`, `OverlayPoint`, `DocumentCodec`, `OpenedDocument`, `SchemaRoot`, `AnyNode`, `CurveSamplePoint`.
  
  The names for types that had none of their own to export under (`StoryGlobals`, `TimelineSpan`, `CurveSamplePoint`, the `Diagram*` three, `ShaderStage`, `DtcgGroup`, `ToggleBarCommonProps`) were chosen by an agent.
- a275f78: Adds API: a `hover` gesture, the pointer moving with no button pressed. `{ kind: 'hover', target?, mods?, phase? }` (`HoverSpec`) binds an immediate action that runs on every such move with `worldX` / `worldY`, `clientX` / `clientY`, `affordance`, `bodyTarget`, and `mods` in its params; `hover` is a route-grammar gesture name, and `HoverEvent` joins `InputEvent`. A coordinate readout, an eyedropper preview, or a ruler can follow the pointer through the dispatcher, with its modifiers, targets, modes, and views, where each used to attach its own `pointermove` listener.
  
  A hover binding claims nothing, a rule chosen on an agent's judgment: every live `hover` binding that matches a move runs, the move is never canceled, and it still reaches the hover-cursor pump. An ongoing action bound to `hover` is refused with a console error, since there is no press for it to own. A held pointer's moves are its drag's and fire no hover. The gesture reports motion only; it does not say when the pointer leaves.
  
  Adding a member to `GestureSpec`, `InputEvent`, and `GestureName` breaks a consumer's exhaustive `switch` or `Record` over any of them.
- 6bb8035: A canvas refuses a drag no content handler would claim, and leaves a paste none claims to the page. The `ingest` action asks the handler registry before it takes a drop or a paste; `clipboard.pasteEvent` asks its one handler, so on a canvas that edits and does not ingest, pasted text that is no copied node is no longer swallowed.
  
  New API. `Action.enabled` takes a third argument, `carried`: the items of the drop or paste being routed, which the dispatcher passes in prediction and in dispatch. `ContentHandlerEntry.types` lets a handler with a predicate `match` say which MIMEs it could claim; a drag still in flight shows its MIMEs and no contents, so a predicate cannot be asked about it.
  
  Behavior change for a consumer handler: while a registered handler has a predicate `match` and no `types`, no drag with a known MIME is refused, since it might take anything. Declare `types` to let the canvas refuse the rest. The kit's handlers declare theirs.
- 1ce19c9: Fixes: a tool hotkey fired while a `<select>` had focus, under the select's own type-ahead. The dispatcher now leaves a select its printable characters and its arrow, Home, End, and Page keys, and still takes Delete, Escape, and every modifier chord typed on one, so Cmd+Z works with focus resting on a select.
  
  Changes behavior: `BandEditor` and `Timeline` asked their own question about a key's target, which counted a `<select>` as a text field. They now ask the dispatcher's, so Delete on a select inside a band merges the band, and Delete on a select inside a `Timeline` deletes the selected key. `x` and `l` on a select in a band are still the select's. This rule for `<select>` was chosen on an agent's judgment.
  
  Adds API: `focusedControlOwnsKey(e)`, exported from `@weasel-js/gestures`, `@weasel-js/routing`, and `@weasel-js/core`: whether a key belongs to the control it was typed on. `isEditableTarget` and `activatesFocusedControl` now live in `@weasel-js/gestures` and are re-exported where they were.
- 5c7d50f: Fixes: a long-press on a canvas with several views fired on whichever view had last taken input, not the view the press went down in. A touch held in one view while a mouse moved over another ran its `longPress` or `contextMenu` binding against the wrong view's dispatcher and context. The hold now fires on its own view, from its timer and from the `contextmenu` a platform sends for a hold.
- be611ae: Fixes: "is this tool allowed in this mode" had two answers. `ToolPalette` and a tool's activation key allowed a tool when any one of its capability tags was allowed and refused a tool with no tags, while the dispatcher required every tag and let an untagged tool through. A tool tagged `['navigation', 'creates-shapes']` in a mode without `creates-shapes` showed enabled, activated, and then had every binding dropped; an untagged tool was grayed out yet live once active.
  
  Changes behavior, on the dispatcher's rule: a tool or contribution is allowed when the mode allows every one of its tags, and one with no tags is allowed in every mode. So `eligibleForMode`, `eligibleTool`, and `eligibleContribution` now return `true` for an empty tag list and `false` for a list with one disallowed tag, and `ToolPalette` and the activation keys follow. Which rule wins was chosen on an agent's judgment: a tag names something the tool does, so one refused tag refuses the tool.
  
  Adds API: `capabilitiesAllowed(allowed, tags)` in `@weasel-js/modes`, the one predicate the palette, the activation keys, and the dispatcher all ask.
- b3d4383: Additive: `InvocationCtx.multiTouch.rotation` is real. It was always 0; it is now the degrees the two primary fingers have turned since the gesture began, clockwise positive, and it keeps counting past a half turn. `MultiTouchEvent` carries the `angle` it is computed from, and `multiTouchGeometry` returns it beside the centroid and spread. An action that read `rotation` and relied on the 0 now sees the turn.
- 6b11cac: Fixes: a browser that sends its own `contextmenu` on a touch hold could run a `contextMenu` binding twice, once from the native event and once from the long-press `useGestureDispatcher` synthesizes. A `contextmenu` that arrives while a touch or pen hold is in progress now stands for that hold's long-press: it fires the pending long-press at once, `longPress` bindings first and the `contextMenu` fallback after, and is dropped when the long-press has already fired. The press is spent either way, so its release does not also click.
  
  Behavior change, made on an agent's judgment and tested only against a hand-sent event in jsdom: a right-click from a mouse while a finger or pen is resting on the same canvas no longer opens the menu.
- 54b013c: Removes what was left of tools running their own gestures. A tool declares bindings to actions, and nothing called these any more.
  
  Breaking, for code that used them:
  
  - `ToolCtx` is gone from `@weasel-js/routing` and `@weasel-js/core`. An action reads its `InvocationCtx`.
  - A function passed as `Tool.cursor` or `ToolDef.cursor` takes no argument: the type is `CursorSpec | (() => CursorSpec)`. A cursor that depends on the tool's state closes over that state. Before, the function was handed a context whose pointer position was always `0, 0` and whose modifiers were always up.
  - `Tool.previewPose`, `Tool.previewBounds`, and `Tool.previewIds` are gone, and a canvas no longer asks its tools for a preview. An in-flight preview comes from the action's `OngoingHandle` (`previewIds`, `previewPose`, `previewData`), which is where the kit's actions publish theirs. `CanvasHelpers.getPreviewSources()` returns those handles alone.
  - `Tool.initScratch` and `ToolDef.initScratch` are gone, and so is `ToolLifecycleCtx`. `onActivate` and `onDeactivate` take no argument; before, they were handed `{ scratch }`, the value `initScratch()` returned. A tool that keeps state between gestures holds it itself and closes over it, as the pen does.
  - `Tool`, `ToolDef`, and `defineTool` lose their scratch type parameter. In `@weasel-js/core` none of them takes a type argument: `Tool<null>` becomes `Tool`, and `defineTool<null>({ … })` becomes `defineTool({ … })`. In `@weasel-js/routing` the one parameter left is the overlay type: `Tool<TOverlay>`, `ToolDef<TOverlay>`, `defineTool<TOverlay>`.
  - `AnyToolOf<TOverlay>` is gone from `@weasel-js/routing`; `Tool<TOverlay>` is the same type.
  - `ToolPresentation` takes no type parameter, and a function passed as `presentation.icon` takes no argument. The palette only ever called it with `undefined`.
  
  Adds API: `CanvasExtensionApi.clientToWorld(clientX, clientY)` converts a client point to the canvas's world the way the canvas itself does, through the `clientToWorld` prop when one was given. Fixes a `<Canvas>` given that prop disagreeing with itself: hover used the override, and the test for whether a registered layer covers a point inside a `<CanvasView>` did not.
- 1c8c3fc: Pointer gesture recognition moved out of `useGestureDispatcher`'s effect into `createPointerRecognizer` in `@weasel-js/gestures`. It takes pointer samples and a clock, and emits `InputEvent`s to a sink: the press and the drag it becomes past `DRAG_THRESHOLD_PX`, click, double click, long-press with its contextmenu fallback, and multitouch start, move, end, and tap. It has no DOM, so its timings can be tested with a fake clock.
  
  Additive in `@weasel-js/gestures`: `createPointerRecognizer` and its types, `clickEvents`, `longPressEvents`, `multiTouchGeometry`, `stylusOf`, and the thresholds `LONG_PRESS_MS`, `DOUBLE_CLICK_MAX_MS`, `DOUBLE_CLICK_MAX_PX`, and `TAP_THRESHOLD_PX`. `@weasel-js/routing` still exports `LONG_PRESS_MS`, and adds `multiTouchGestureId` beside `pointerGestureId`.
  
  What a consumer of `useGestureDispatcher` can observe:
  
  - `requestRedraw` follows the dispatcher's own notifications. It now also fires when a gesture in flight is ended or stepped by something other than an input event through the hook: the cancel a tool switch makes, `Dispatcher.cancelAll`, a UI-driven ongoing action. A canceled marquee no longer stays painted until the next redraw.
  - A double click is timed on `performance.now()`, as long-press and multitouch tap already were, where it used `Date.now()`.
  - The platform that decides whether `mod` means Command is read when the hook mounts, not when the module loads.
  - The hover cursor's `keydown`/`keyup` listeners on `window` attach only when the pointer channel is on.
  - A click is decided by whether the press crossed the drag threshold. The hook used to also ask whether a `pointer-<id>` handle was in flight; nothing the hook does opens one before the threshold, so only code calling `handleInput` on the hook's dispatcher with its own pointerdown could have seen the difference.
  
  Tool `onActivate` / `onDeactivate` run from their own hook beside the tool registry, in the same order as before: the outgoing tool's `onDeactivate`, the cancel of in-flight gestures, then the incoming tool's `onActivate`.
- 813aea2: Fixes: the route-conflict check never compared `mod` with the key it resolves to, so `mods: { mod: true }` on one binding and `mods: { ctrl: true }` on another went unreported though both match Ctrl off a Mac, and likewise `mod` against `meta` on one. The check now buckets bindings once per platform, reading `mod` as `meta` on a Mac and `ctrl` elsewhere.
  
  Changes behavior: a consumer whose bindings tie this way will see a new `[weasel] route conflict` warning in development. Two bindings of one action with equal `params` that tie on one platform only are not reported, since whichever fires does the same thing; `viewport.zoom` binds its wheel to both `mod` and `ctrl` that way. The same pair tying on both platforms is still reported as a duplicate. That exemption was chosen on an agent's judgment.
  
  Adds API: `RegistryEntry.params`, the binding's `opts.params` as declared.
- b75cc8e: `ActionsRegistry.trigger` asks the action's `enabled` first, and returns `false` without running an action that refuses. It used to run a disabled action, so a caller that did not check `evaluateEnabled` itself fired one the same keystroke would not. This changes behavior: a `trigger` on a disabled action is now a no-op. `enabled` is called with the deps `run` gets and no point.
- Updated dependencies [a86d79f]
- Updated dependencies [1837952]
- Updated dependencies [126116b]
- Updated dependencies [b3f1e4a]
- Updated dependencies [329f658]
- Updated dependencies [7063584]
- Updated dependencies [3bacb3e]
- Updated dependencies [b260415]
- Updated dependencies [a275f78]
- Updated dependencies [1ce19c9]
- Updated dependencies [be611ae]
- Updated dependencies [c0f1190]
- Updated dependencies [b3d4383]
- Updated dependencies [54b013c]
- Updated dependencies [a8ef308]
- Updated dependencies [5996856]
- Updated dependencies [54174b6]
- Updated dependencies [4edad85]
- Updated dependencies [335f192]
- Updated dependencies [7b9de2d]
- Updated dependencies [1c8c3fc]
- Updated dependencies [ea54a64]
- Updated dependencies [955defa]
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
- Updated dependencies [46fcc7e]
- Updated dependencies [90f8ec4]
- Updated dependencies [a297730]
- Updated dependencies [1d34f51]
- Updated dependencies [80b29f6]
  - @weasel-js/geom@1.10.0
  - @weasel-js/history@1.10.0
  - @weasel-js/cursor@1.10.0
  - @weasel-js/gestures@1.10.0
  - @weasel-js/react@1.10.0
  - @weasel-js/modes@1.10.0
  - @weasel-js/registry@1.10.0
  - @weasel-js/select@1.10.0

## 1.9.4

### Patch Changes

- 8e1e212: An action re-registered in the same tick keeps its place in registration order. `useAction` releases and registers whenever its action object changes, which used to move the action to the back, so of two actions tied on a key the winner could flip after a re-render.
- 4c4aa40: An action leaf fires a registered action by key. `PrefAction` gains `action`, the key of an action on the `ActionsRegistry` above the surface: its id, or `id:variant`. A leaf holding one is plain data, so a schema that carries it survives JSON. `run` is now optional and is what a leaf with no `action` calls. The leaf's `name` and `icon` are what the button shows; the registered action supplies the icon and shortcut the leaf lacks. A key the registry does not hold, or no registry, leaves the button dead. `PrefAction` also gains `control`: `'button'` reads the label, `'icon'` is the icon alone.
  
  An action says whether it is held down. `Action` gains `active`, a predicate under the same contract as `enabled`, and `evaluateActive` reads it safely. A button drawn for the action sets `aria-pressed` from it. An action with no `active` has no pressed state.
  
  `useLeafAction` answers for an action leaf on any surface. `BarAction` is the leaf as a toolbar cell, and `BarActionButton` is the button alone. `ActionBar` draws its entries with that button, so it now shows an active action as pressed. `PrefActionButton` draws through the same hook.
- bcf67ba: The route-conflict check (`findScopedConflicts`, `reportRouteConflicts`) compared hotkey-held tools only when the trigger was written as `ToolDef.hotkey`. Two entries declaring `eligibility: { offhand }` directly can be held together and tie on a binding just the same, and are now reported.
- b370885: A dep registry can be listened to: `subscribe(listener)` hears a source registered or released anywhere in its tree and an owner's `changed()`, which says a source's value changed. `<SceneCanvas>` calls `changed()` when its scene or its selection changes. `ActionBar` and an action leaf's button listen, so a button whose `enabled` or `active` state reads the selection now follows it without anything else re-rendering the chrome. A dep source you publish that changes on its own calls `useDepRegistry().changed?.()` when it does. Both methods are optional on `DepRegistry`, so a hand-built registry with only `register` and `get` still fits.
- 43970d9: Internal: `dispatcher.ts` is split by owner. The dev trace, the candidate ranking, the trace-record projection, and the dispatcher's public interfaces each live in a module of their own beside it, and everything it exported is still exported from it. No behavior change.
- c289df7: Every public export now carries a JSDoc block: the ones that had none are documented, among them audio's effect and envelope types, diagram's `DiagramData` family, and `SelectContext`. No behavior changes.
- 259fbd3: On a canvas with several views, a file dropped on one view while the pointer moved to another before the items finished loading ran on the first view's dispatcher with the second view's deps and rule context. The drop now keeps the view it landed in for both.
- 63af505: `Action.enabled`'s documentation says what the dispatcher does with it: a disabled action is skipped on a key as on a pointer. It used to say keystroke dispatch was unaffected.
- 2db1c27: Internal: `useGestureDispatcher`'s keyboard, wheel, WebKit pinch, contextmenu, and drop and paste handling each moved to a module of their own around a shared routing core, and its option types moved beside them. Everything the file exported is still exported from it. No behavior change.
- 875faf7: An ongoing action whose `onEnd` threw stayed in flight for good: the hover cursor stopped updating, its overlay kept drawing, and its tool's `phase: 'initial'` bindings stopped matching. The dispatcher now takes a gesture out of flight before calling its `onEnd`, logs a throw with `console.error` as it does for an immediate action, and `cancelAll` ends every remaining handle after one throws.
- d8ba470: Documentation only. `ModSpec` said only `shift` accepts `'optional'`; every modifier does. `DoubleClickSpec` quoted 500 ms and 5 px; the dispatcher uses 600 ms and 8 px. `TargetPredicate` said `hit` is the DOM target for gestures other than drag; it is the affordance hit for every gesture. `ActionsRegistry.activate` said a dispatcher activates its scope on focus; it does so on pointerdown and wheel.
- b07a91e: On a canvas with a `<CanvasView>` panel, holding a key with the pointer over the panel and releasing it with the pointer anywhere else left the key's action running: Space-for-hand stayed engaged until Space was pressed again over the panel. `useGestureDispatcher` now sends a held key's release, and the release a window blur stands in for, to the view that took the keydown.
- a2e0462: New export `heldKeySpec(key)`, from `@weasel-js/routing` and `@weasel-js/core`: the `key-held` spec for holding a key, with every modifier optional when the key is itself a modifier and forbidden otherwise. It is general surface for any hold-a-key binding; offhand tool triggers and the labkit loupe's peek key both build their spec with it. The loupe changes for a peek key that is not a modifier: a letter no longer starts a peek while another modifier is down, the same as an offhand tool's trigger. The default peek key, Alt, behaves as before.
- 7366d0c: A hold-a-key trigger that is not itself a modifier now engages while Shift or Alt is down: hold Shift, then Space, and the hand tool is pushed. Cmd and Ctrl still bar it, so a letter trigger leaves its browser chord alone. `heldKeySpec` carries the rule, so labkit's loupe peek key follows it too.
- db2818c: Moving the mouse over an idle canvas re-rendered `<SceneCanvas>` once per mouse event, and each keystroke twice: the dispatcher notified its subscribers after every input, whether or not a gesture was in flight. `Dispatcher.subscribe` and `getVersion` now fire only for input that found or left a gesture in flight. A gesture's start, each pump, its end, and a cancel still notify, as does any other input handled while one is in flight.
- 7c2e054: A key binding can name the physical key. `KeySpec` and `KeyHeldSpec` take a `code` (`KeyboardEvent.code`, one or several), tried before `key`, with either one matching; key input events carry the code. Bring to Front and Send to Back on Cmd+Alt+] and Cmd+Alt+[ use it, so they fire on layouts where Option makes those keys type something other than the US glyphs. A held key is now tracked by its code, so with both Shift keys down, releasing one no longer ends a Shift hold.
- c527f50: A key or a paste that reaches the page now goes to the canvas the user last pressed or scrolled in, across every provider on the page, and to no canvas before the first such interaction. A lone canvas used to take every key from the moment it mounted, so a read-only canvas in a side panel took Space from the page around it. This changes behavior for every canvas: its shortcuts do nothing until it is pressed or scrolled in. An app whose canvas is the page passes the new `<SceneCanvas claimKeys>` (`claimKeys` on `useGestureDispatcher`) to take the keys on mount. A press gives a canvas the keys with any button and whichever channels are on; a dispatcher with no canvas element still follows the active input scope. `ActionsRegistry` gains `holdsKeys()` and `dropKeys()`, which a hand-built registry must now supply. For tests, `@weasel-js/react/testing/giveKeys` exports `giveKeys(canvas)` and `renderWithKeys`.
- fe6006b: A tool's `onActivate` and `onDeactivate` each received a fresh `initScratch()` result, so anything `onActivate` stored on `scratch` (a subscription to release, say) was gone by `onDeactivate`. The two now receive the same object for one stretch of the tool being live, and a new one the next time it becomes live.
- 40c1ec3: Lifting a finger after a long-press fired also dispatched a `click` at the same point, so whatever click does there ran underneath the menu the long-press had just opened, and moving the finger before lifting started a drag. A press whose long-press (or its `contextMenu` fallback) was handled now produces neither. A hold that fired nothing still clicks on release.
- 5a92802: `mod` is matched and drawn from one platform read. `@weasel-js/gestures` exports `isApplePlatform()`; the gesture dispatcher uses it for the `isMac` it matches with, and ui's `detectPlatform` uses it to pick key legends. `formatShortcut` and `formatShortcutParts` now follow the platform, taking an optional `{ platform }`: off macOS a `mod` shortcut reads `Ctrl+Z`, not `⌘Z`. Behavior changes: on iPhone and iPad the dispatcher now matches `mod` on Command where it matched Ctrl, and `detectPlatform` reads an unrecognized browser as Linux where it read macOS. ui gains a dependency on `@weasel-js/gestures`.
- 7536ff8: Lifting one finger of a pinch committed every gesture in flight, so a drag started by another finger ended mid-drag and a held Space released its tool. A three-finger gesture whose fingers lifted one at a time was never ended at all, and neither was a pinch one of whose pointers was canceled. `useGestureDispatcher` now ends the multitouch gesture alone, on the first finger to lift (`'commit'`) or be canceled (`'cancel'`). `MultiTouchEvent` gains an optional `end` field, which is how the dispatcher is told.
- 9842451: A `multiTouchTap` binding no longer fires after a long hold. Fingers that rest in place for as long as a long-press takes (500 ms, or the dispatcher's `longPress.duration`) and then lift are not a tap.
- ae7346d: A tool held on a modifier key (`eligibility: { offhand: 'alt' }`, or `'shift'`, `'ctrl'`, `'meta'`) never engaged: the modifier's own keydown reports its flag set, and the binding `buildToolOffhandBindings` wrote forbade every modifier. A modifier trigger now engages on its keydown whichever other modifiers are down. A trigger that is not a modifier (`'space'`, `'o'`) still engages only with no modifier held.
- 1eee4df: The `weasel.debug` flag is read and cached once. `@weasel-js/routing` now exports `isDebugEnabled` and `dwarn` beside `dlog`, and `@weasel-js/core` and `@weasel-js/ui` export those same functions where each used to parse `localStorage` with its own copy of the code. `@weasel-js/ui`'s `isDebugEnabled` now also takes no argument, to ask whether any namespace is on.
- cca79cf: Tool overlays follow the entry assembly the dispatcher routes by. With two tools held by hotkey, their overlays now stack newest hold first, as their bindings do, and under a `modes` registry a tool the active mode bars stops drawing its overlay as well as losing its bindings. `assembleEntries` is the one function behind both and is exported. `ContributionsApi.scopedBindings()` is removed, a breaking change for a caller of it: nothing in the kit called it, and it answered in a different order with no capability gate. `scopeBindings(assembleEntries(...))` gives the bindings the dispatcher sees.
- fc0c5c7: `useOngoingAction`: a control whose edit the dispatcher ended (a tool switch, Escape, or another control committing the same action) opens a new edit on its next `input()`, where it used to drop every input until it committed. `UiOngoingControl` gains a read-only `active` flag, false once its handle has ended by any route, so any driver of `ActionsRegistry.begin` can tell.
- d0588d0: A painted cursor survives the hover-cursor pump. An action whose `activeCursor` is a painted glyph keeps its cursor through the gesture, where it used to show none: `Dispatcher.inFlightCursor()` now returns the declared `CursorSpec` and no longer its CSS form. And a painted tool cursor stops drawing under a CSS cursor a handle shows: `PaintedCursorState.setOverride` takes `'none'` for that, which paints nothing until the override clears.
- 383771a: With two canvases on a page, one Cmd+V pasted into both: each `useGestureDispatcher` hears `paste` on `window` and neither checked whether it was the one to act. A paste now goes to the active input scope only, the canvas that last took a pointerdown or wheel, as a keystroke does, and a paste something else already called `preventDefault` on is left alone.
- 8b3f84a: A pinch whose two fingers moved apart evenly ended with a `multiTouchTap`, because the tap test looked only at how far the midpoint between the fingers had traveled. A binding such as two-finger-tap-to-undo fired after every centered zoom. A tap now also requires that no finger moved more than 8 px from where it landed.
- 62d3561: The route-conflict check compares two kinds of tie it used to miss. A binding with an optional modifier is now compared with one that forbids it, since both take the bare press at equal rank: `ArrowLeft` with `shift: 'optional'` against plain `ArrowLeft` is reported. And `multiTouch` is a route gesture, written `multiTouch(2)`, so two bindings on the same finger count are compared, `routesForSpec` prints one, and `routeToSpec` parses it.
- 9c10943: `DepSchema` declares the `activeTool` dep in `@weasel-js/routing` itself, where its type and the `tool.offhand` action that requires it live, so `ctx.deps.activeTool` is typed without core's augmentation. Nothing changes for a consumer naming `'@weasel-js/core'`.
- 8d56051: A `kindOf` target predicate must now declare whether it reads the affordance hit: `TargetPredicate.readsAffordance` is required, and the exclusive-claim filter reads it and no longer guesses. Build one with the new `hitPredicate((hit, bodyTarget) => …)` or `bodyPredicate((bodyTarget) => …)`, exported from `@weasel-js/gestures` and `@weasel-js/core`. This is a breaking change: a bare function as `kindOf` is a type error, and one passed from untyped code counts as not reading the hit, so an exclusive claim bars its binding.
- 3dff419: A tool's activation key now comes only from the `keybinding` on its definition. The built-in select, rect, ellipse, line, polygon, pencil, text, hand, and pen tools declare theirs there, with the same keys as before. Two things change for a consumer tool that reuses one of those ids: a `keybinding` it declares is honored, where it used to be ignored in favor of the built-in key, and one that declares none no longer gets the built-in key by id.
- 18fe0a0: `ActionsRegistry.trigger` returns `false` for an action it cannot run: one with an ongoing invoker, or none. It used to return `true` after doing nothing.
- 0d82f92: `View`, `ZOOM_FLOOR`, and a pure `normalizeZoom` live in `@weasel-js/geom`; routing and core re-export them under the names they had. `@weasel-js/loupe` depends on geom and no longer peers on core, so its framework-free model installs without core or React. routing gains a dependency on geom. loupe's model no longer logs core's dev warning for an invalid zoom factor; it still clamps it.
- Updated dependencies [41a4b4e]
- Updated dependencies [b48fd2c]
- Updated dependencies [001aaae]
- Updated dependencies [a843f5a]
- Updated dependencies [c289df7]
- Updated dependencies [f66ec41]
- Updated dependencies [1896646]
- Updated dependencies [ccf595e]
- Updated dependencies [546fd8a]
- Updated dependencies [310c9db]
- Updated dependencies [ad0b554]
- Updated dependencies [7da269f]
- Updated dependencies [f21325d]
- Updated dependencies [bb5c5dc]
- Updated dependencies [04caa20]
- Updated dependencies [d8ba470]
- Updated dependencies [a97ba6f]
- Updated dependencies [fb297fb]
- Updated dependencies [f26bf6f]
- Updated dependencies [7c2e054]
- Updated dependencies [c527f50]
- Updated dependencies [9e51015]
- Updated dependencies [5a92802]
- Updated dependencies [cf170b8]
- Updated dependencies [7536ff8]
- Updated dependencies [9842451]
- Updated dependencies [d0588d0]
- Updated dependencies [4d559ca]
- Updated dependencies [62d3561]
- Updated dependencies [d9df523]
- Updated dependencies [cae90d2]
- Updated dependencies [0cf2bf4]
- Updated dependencies [8953d33]
- Updated dependencies [8d56051]
- Updated dependencies [0d82f92]
  - @weasel-js/history@1.9.4
  - @weasel-js/modes@1.9.4
  - @weasel-js/geom@1.9.4
  - @weasel-js/select@1.9.4
  - @weasel-js/gestures@1.9.4
  - @weasel-js/react@1.9.4
  - @weasel-js/cursor@1.9.4

## 1.9.3

### Patch Changes

- c28a3cb: A canvas no longer claims Space or Enter when focus is on a control those keys activate — a button, a link, a checkbox — so a mounted canvas stops canceling a focused button's activation with its held-Space pan. Other shortcuts still reach the canvas from a focused button. The test is exported as `activatesFocusedControl`, beside `isEditableTarget`.
  
  `DiagramView` takes `enableKeybindings`, and a view-only diagram (no `onMove` or `onConnect`) now defaults it off, so it no longer takes held Space from the rest of the page. Pass `enableKeybindings` to keep a view-only diagram's keys on.
- e05c820: `PrefSchemaEditor` now has undo and redo: Undo and Redo buttons over the structure, and Mod+Z, Shift+Mod+Z, and Mod+Y anywhere inside it. A run of edits to one node's attributes undoes as one step, and undo restores the selection. A `schema` the editor did not write itself starts the history over. Add pref and Add group no longer create a node with a made-up key: each opens a dialog asking for a name, an id, and a pref's kind; the id follows the name in camelCase until it is typed into, and a taken or invalid id is refused. The structure tree shows each node as its name with its key beside it, or its key alone when it has no name. Each pane has a header, and the preview's carries a Show hidden switch and Reset values. The exported literal is syntax-highlighted.
  
  `@weasel-js/ui` adds `CodeBlock`, a syntax-highlighted block of source with optional line numbers, built on `prism-react-renderer` and colored from the new `--wzl-code-keyword`, `--wzl-code-string`, `--wzl-code-number`, `--wzl-code-constant`, `--wzl-code-property`, and `--wzl-code-name` theme tokens, which have a value for each mode.
  
  `historyKey(event)` (`@weasel-js/routing`, re-exported from core) says whether a key event asks for undo or redo. labkit's trial chrome and `LayeredCurveEditor` now read their undo keys through it, so Mod+Y redoes in both.
- @weasel-js/cursor@1.9.3
  - @weasel-js/gestures@1.9.3
  - @weasel-js/history@1.9.3
  - @weasel-js/modes@1.9.3
  - @weasel-js/react@1.9.3
  - @weasel-js/select@1.9.3

## 1.9.2

### Patch Changes

- @weasel-js/cursor@1.9.2
  - @weasel-js/gestures@1.9.2
  - @weasel-js/history@1.9.2
  - @weasel-js/modes@1.9.2
  - @weasel-js/react@1.9.2
  - @weasel-js/select@1.9.2

## 1.9.1

### Patch Changes

- @weasel-js/cursor@1.9.1
  - @weasel-js/gestures@1.9.1
  - @weasel-js/history@1.9.1
  - @weasel-js/modes@1.9.1
  - @weasel-js/react@1.9.1
  - @weasel-js/select@1.9.1

## 1.9.0

### Patch Changes

- c06cc26: `ActionDeps` — the `deps` an action's invoker and `enabled` receive — now types each name through `DepSchema`, so once `@weasel-js/core` is in scope `ctx.deps.scene` is a `Scene | undefined`, `ctx.deps.selection` a `SelectionApi | undefined`, and a dep a consumer merges into `DepSchema` reads back as its declared type, all without a cast. A name nothing declares still reads as `unknown`. This is breaking for code that put a value in `deps` that does not match its `DepSchema` entry, such as a partial stub in a test: that is now a type error where the object is built.
- 63d0bf8: `<SceneCanvas onClick>` reports every click with the node under it, after the click's own behavior has run, including a click on a node that is already picked. `DiagramView` uses it, so `onSelect` fires on a re-click, and it now pans on a plain drag as well as the wheel. `diagramScene` throws on a repeated node id and drops a repeated edge with the same ends and label.
- Updated dependencies [dc5bcfc]
  - @weasel-js/react@1.9.0
  - @weasel-js/cursor@1.9.0
  - @weasel-js/gestures@1.9.0
  - @weasel-js/history@1.9.0
  - @weasel-js/modes@1.9.0
  - @weasel-js/select@1.9.0

## 1.8.1

### Patch Changes

- 934f195: The gesture dispatcher no longer takes a press that lands on a control inside its host — a button, field, link or anything with a control role. It used to open a pointer session that captured the pointer, so the browser delivered the click to the host instead, and a button laid over a canvas (labkit's instrument overlay, for one) could not be clicked with a real pointer. `isInControlWithin` and `CONTROL_SELECTOR`, which answer that question, move from weasel-ui's internals to `@weasel-js/gestures`, re-exported by routing and core.
- 2d97065: A `<Workspace>` tile can be shown large: the expand button in its top-right corner fills most of the window with it, over a dimmed page. Escape, a click in the dimmed margin, or the close button puts it back, and focus returns to where it was. The tile is not remounted. Its element is lifted into the browser's top layer, so a WebGL context or scene inside it keeps running and only sees its box grow, and anything sizing itself from a `ResizeObserver` follows.
  
  The button is on every tile. `lightbox={false}` takes it off a workspace, and `lightbox={(id) => …}` decides per tile. A double-click opens a tile only where you ask, with `expandOnDoubleClick={(id) => id === 'output'}` — off by default, since most content has its own use for a double-click. Even then, a double-click on a control, inside `[data-lk-lightbox-ignore]`, or one a handler further in already called `preventDefault()` on does not open it.
  
  The same behavior is available on its own as `<Lightbox>`, with `label`, `disabled`, `expandOnDoubleClick`, and controlled `expanded` / `onExpandedChange`. Content inside reads the state with `useLightbox()`; a component that draws its own expand control calls `useLightboxControl()` instead, and the corner button steps aside while it is mounted.
  
  Every trial in a `<Lab>` has the toggle in its title bar — the built-in contribution `expand` — and `<Lab expandOnDoubleClick>` takes the same opt-in, as a boolean or a function of the trial's record. An expanded trial keeps what the lab's shared surface draws for it: annotation marks stay over it and still take new marks, and a `useSurfaceTile` tenant such as a 3D view keeps painting under it. The lab's two buffers now sit in layers of their own (`.lk-lab__layer--under` and `.lk-lab__layer--over`) rather than as bare canvases in the lab body, and tile rects are measured against the over layer. `<LightboxLayers below above>` declares such layers to every lightbox inside it, which lifts them around itself; a host owning its own surface uses it for its own buffers.
  
  `SurfaceHandle` gains `scope(el)`, `inScope(id)`, and `subscribeScope(listener)`: a scoped surface paints only the tiles inside `el`, so no other tile draws over an expanded one, and `useTileInScope(tileId)` tells a tenant's own chrome when to hide. Code that builds a `SurfaceHandle` by hand, such as a test fake, needs the three new members.
  
  The gesture dispatcher now calls `preventDefault()` on the browser's `dblclick` when it has already acted on that double click — a binding handled its `doubleclick`, or an `onDoubleClick` observer was given — so a double-click that edits a scene does not also open a lightbox around it.
- c49c9e0: New package `@weasel-js/select`: selection as a value. `intentOf(modifiers, policy)` reads a press as `'replace'`, `'toggle'` or `'range'` under a policy naming which keys toggle and which range, and `select(state, id, intent, { order, eligible })` applies it to `{ ids, anchor }`. Ineligible ids — locked or disabled rows — are skipped by a range, dropped when a selection grows, and selected alone when pressed. `createSelectionStore` keeps ids outside a component, behind the `SelectionStore` contract, which core still exports under the same name.
  
  core's `useSelection`, and `Tree` and `LayerList` in `@weasel-js/ui`, now select through it rather than each keeping its own rules. `SelectionMode` and `SelectionExtendKey` are declared in `@weasel-js/select` and still exported from `@weasel-js/routing` and `@weasel-js/core`. Two edges change: `LayerList`'s Shift+arrow with its anchor hidden in a collapsed branch now selects the row it reaches instead of doing nothing, and a Cmd/Ctrl-press in a multi-select `Tree` drops any disabled row from the selection it builds on.
- 2123049: A wheel the gesture dispatcher claims no longer reaches the element's other wheel listeners. It listens in the capture phase and stops the event there, so a labkit loupe over a canvas with its own camera controls — three.js `OrbitControls`, say — zooms the lens alone instead of the lens and the camera together. A wheel no binding claims still reaches them.
- Updated dependencies [934f195]
- Updated dependencies [412e53a]
- Updated dependencies [6d800fb]
- Updated dependencies [f9c137b]
- Updated dependencies [c49c9e0]
  - @weasel-js/gestures@1.8.1
  - @weasel-js/history@1.8.1
  - @weasel-js/select@1.8.1
  - @weasel-js/cursor@1.8.1
  - @weasel-js/modes@1.8.1
  - @weasel-js/react@1.8.1

## 1.8.0

### Patch Changes

- @weasel-js/cursor@1.8.0
  - @weasel-js/gestures@1.8.0
  - @weasel-js/history@1.8.0
  - @weasel-js/modes@1.8.0
  - @weasel-js/react@1.8.0

## 1.7.3

### Patch Changes

- @weasel-js/cursor@1.7.3
  - @weasel-js/gestures@1.7.3
  - @weasel-js/history@1.7.3
  - @weasel-js/modes@1.7.3
  - @weasel-js/react@1.7.3

## 1.7.2

### Patch Changes

- @weasel-js/cursor@1.7.2
  - @weasel-js/gestures@1.7.2
  - @weasel-js/history@1.7.2
  - @weasel-js/modes@1.7.2
  - @weasel-js/react@1.7.2

## 1.7.1

### Patch Changes

- 276bad1: Types that public exports already referenced can now be imported by name from `@weasel-js/core`: `Overlay`, `SHAPE_KINDS`, `ShapeKindDescriptor`, `ShapeKindsWhere`, `KitInsertShape`, `ShaderProgram`, `ToolPrefBase`, `BaseFeature`, `MeshBox`, `PenContinuation`, `SerializedLayer`, `SelectionStore`, `Polyline`, `Scale2`, `WeaselProviderProps`, `HitTestView`, `StyleToggle`, `DEFAULT_INK`, `CURSOR_ANGLE_STEPS`, `CURSOR_MAX_CSS_PX`, and the dispatch-record types `Dispatcher.explain` returns (`DispatchRecord` and its parts, also still on `@weasel-js/core/routing`). A node's `derivePath` / `derivePose` now have named types, `DerivePathFn` and `DerivePoseFn`, which `unionOfChildrenVia` returns.
  
  Breaking for test code: `_resetPaintKindsForTests` and `_resetMarkersForTests` moved off core's barrel to a new `@weasel-js/core/test-seams` entry, and `@weasel-js/routing` no longer exports its internal dispatcher helpers `publishLiveDispatch`, `filterEligible` and `preferContextual`.
- 886fefd: `<SceneCanvas debug>` now reaches the overlay. It had been swallowed, so only the `?debug=` URL flag ever turned the overlay on through `SceneCanvas`; the prop takes `<Canvas debug>`'s `DebugConfig` plus SceneCanvas's own `slops`. `<Canvas>` also keys its debug sink on the config's content, so an inline `debug={{ … }}` no longer throws away what the sink recorded on every render.
  
  New `viewport` debug feature: the last pan or zoom, drawn as the viewport it started from (outlined in the current view), the world point it held fixed, and a readout of the pan delta or zoom factor. `DebugSink` gains `recordViewport(kind, from, to, anchor?)`; a hand-written sink must add it. Actions reach the sink through a new `debug` dep that `<SceneCanvas>` provides, and `viewport.dragPan`, `viewport.wheelPan`, `viewport.zoom` and `viewport.pinchZoom` record into it. `SceneCanvasApi` / `CanvasExtensionApi` gain `getDebug()`, which returns the sink, or null while `debug` is off.
  
  The `fps` panel now shows the frame interval and, per paint, CPU time and GL draw calls in total and per render layer, in decimal-aligned columns. The numbers come from new renderer seams: `WeaselRenderer.render(commands, viewMatrix, { spans })` and `lastFrameStats()`, and a `spans` out-parameter on `drawLayers`. `?debug=` now parses `ids`, `fps` and `viewport`, and `?debug=all` turns them on.
  
  `renderDebugSnapshot({ scene, view, size, pixelRatio, debug, config, … })` rasterizes the scene and the debug overlay into one image, the way the canvas showed them, for a bug report; `rasterToPng(image)` encodes any `RasterImage` as a PNG `Blob`. It is built on `renderSceneToPixels`, which gains an `overlay` option: commands drawn over the scene in output-pixel space. `buildDebugOverlayCommands` exposes the overlay's commands for a snapshot.
- 27bcf57: Every op factory's argument type can now be imported by name from `@weasel-js/core`: `InsertArgs`, `DeleteArgs`, `TransformArgs`, `ReparentArgs`, `SetDataArgs`, `SetLayerArgs`, `SetPathArgs`, `SetTextArgs`, `SetSelectionArgs`, `ReorderArgs` and `MoveToIndexArgs`, with the shapes they reference, `SiblingSlot`, `PlacedNode` and `ReorderRestoreEntry`. Core also exports `KeyBinding` (the parameter of `matchesKeyBinding`), `rangeWeight` and `unboldPatch`. `@weasel-js/diagram` exports `ForceBody`, the element type of `ForceRelaxation.bodies`.
  
  The default align, distribute, boolean and edit icons are now marked `@experimental` on each component; the tag had sat on a file header where it marked nothing.
  
  Breaking: `DispatcherViewTarget` and `ViewIdResolver` are off `@weasel-js/routing/react`. They moved to `@weasel-js/routing/internal`, which is not public API. `rectsEqual` is off `@weasel-js/labkit/surface`.
- ae6e8ac: A touch or pen long-press now shows that it is registering. While a press is
  held and some binding would fire on it — a `longPress` binding, or a
  `contextMenu` one through the fallback — `<SceneCanvas>` draws a ring in the
  theme accent that fills around the press point over the hold. It appears
  after 120ms, so a tap shows nothing, and disappears when the press fires,
  moves past the drag threshold, lifts or is canceled. Under
  `prefers-reduced-motion` it is a static ring. A press nothing is bound to
  shows nothing. When the long-press fires and a binding handles it, touch and
  pen pointers get a short `navigator.vibrate` pulse where the API exists.
  
  Additive. `<SceneCanvas longPress={{ feedback, haptics, duration }}>` controls
  it: `feedback: false` turns the ring off, a `SurfaceContribution` replaces it,
  `haptics: false` turns off the pulse, and `duration` sets the hold time
  (default `LONG_PRESS_MS`, 500ms). Under a `tools` takeover, add
  `createLongPressFeedbackContribution()` to your own ambient entries.
  
  The press being held is observable state: the `longPress` dep is a
  `LongPressState` whose `get()` returns where the press landed (client,
  canvas-local and world), the view it routed to, when it started, its duration
  and whether it is `armed`, and whose `progress()` returns 0→1.
  `useGestureDispatcher` takes the same controls as `longPress: { state,
  haptics, duration }`, with `createLongPressStore()` making the state. New
  exports: `createLongPressStore`, `LONG_PRESS_MS`, `PendingLongPress`,
  `LongPressState`, `LongPressStore`, `LongPressOptions`,
  `createLongPressFeedbackContribution`, `LongPressFeedbackOptions`,
  `LONG_PRESS_FEEDBACK_ID`, `SceneCanvasLongPress`.
- d175c0c: New package `@weasel-js/react`: generic React hooks with no weasel domain in
  them, at the bottom of the package stack so every React-using package can reach
  them. It holds `useLatest` and `useStableByContent` (with its `sameList`
  comparator), which keeps one identity for a value rebuilt equal every render,
  compared only against what last committed.
  
  `@weasel-js/routing/react` no longer exports `useLatest`; import it from
  `@weasel-js/react`, or from `@weasel-js/core` as before. No released version of
  routing carried it, so nothing published breaks. `react` is an optional peer
  of `@weasel-js/react`, as it is of routing and theme, so installing routing for
  its React-free main entry still brings no React.
- 3755e17: Refs that event handlers, timers and message listeners read no longer hold
  what an abandoned concurrent render computed. The gesture dispatcher,
  `useDepSource`, `useOngoingAction`, `ActionsProvider`, `useTools`,
  `useContributions`, the ui components with drag or dismissal handlers
  (`Callout`, `CurveEditor`, `LayerList`, `ResizeHandle`, `Timeline`'s graph
  lane), `useAsyncOptions`, `useReorderDragList`, forge's trial shell and
  `useLiveLayout` now publish their latest props on commit only.
  
  `ContributionsApi` is now rebuilt from each render's entries instead of reading
  them through a ref, so its `entries`, `overlays()` and `scopedBindings()` answer
  correctly when read during render. Its identity is kept while the entry list
  holds the same entries, and changes when an entry is added, removed or
  replaced — a consumer building its entry objects inline every render now gets a
  new API object each render.
  
  Because a dep source now publishes on commit, `ActionBar` re-checks each
  action's `enabled` after it commits and re-renders if a dep changed in the same
  render.
- 63d0ece: Picking and selection chrome now hold their screen-pixel sizes exactly under
  non-uniform zoom, rotated nodes included. Before, both divided by the mean of
  the two axis scales, so at 4:1 a 4px pick slop was 8px on one axis and 2px on
  the other, and on a turned node the selection outline, handles and rotate
  badge were drawn as a rotated screen rectangle beside the parallelogram the
  node actually painted.
  
  - `<SceneCanvas>` picks within `pickTolerancePx` of a node measured on screen.
    `strokeHitTest` takes a `slop: { px, transform }` for this, and
    `shapeCoversPoint`'s `tolerance` accepts `{ px, scale }` alongside a world
    number.
  - The selection outline traces the node's projected corners, handles sit on
    them, and the rotate badge sits its `distance` in pixels off the top edge,
    along that edge's normal as it lands on screen. `rotationHandle` takes the
    view's `scale` to do this and now also returns the badge's screen `angle`;
    `standoff` (exported) is the placement both it and the grab
    region use.
  - A painted rotate badge is grabbable where it is drawn:
    `createRotationAffordance` takes `handle: { distancePx, hitRadiusPx }`, and
    `<SceneCanvas>` / `<CanvasView>` turn it on when the selection overlay
    paints one. An affordance `point` region takes a `standoff` for chrome that
    floats a fixed distance off an edge.
  - The rotate ring's minimum band, and its paint inset, are measured on screen
    for a turned target (`pxExtent` and `annulusSemiAxes` take a rotation).
  - Grid lines stay 1px on screen on both axes.
  - Resize handles on a turned target are grabbable across the turned square
    they are painted as, not a screen-aligned one. A `point` region takes
    `turned: true` for this; `pointRegionFrame` is the one placement the
    hit-test, the region's square paint and the debug hitbox all read, and
    `screenAngleOf` the one angle the overlay turns its handles by.
  - The `debug.slops` overlay draws the regions the hit-test walks — the same
    affordance list, each region's square from `pointRegionFrame` — instead of
    recomputing corner and anchor positions, so it now shows a custom
    `selectTool.handleHitRadius`, turned handles, and anchors on every selected
    path the hit-test offers them on.
  - The hitbox debug overlay draws a world circle as the ellipse it lands as, a
    rotated rect turned, and the new `polygon` `HitShape` a point region now
    records.
- Updated dependencies [d175c0c]
- Updated dependencies [4cef954]
  - @weasel-js/react@1.7.1
  - @weasel-js/cursor@1.7.1
  - @weasel-js/gestures@1.7.1
  - @weasel-js/history@1.7.1
  - @weasel-js/modes@1.7.1

## 1.7.0

### Patch Changes

- 6819653: The route-conflict check now compares actions gated by different `eligible` rules, where it used to assume they never hold together. Two such actions on one route conflict when some mode lets both rules hold and the rules don't exclude each other. The modes are the kit's `DEFAULT_MODES` unless `findScopedConflicts` / `reportRouteConflicts` is given a `modes` list. `ruleCanHoldIn(rule, mode)` answers the per-mode question, and `activeModeOf(definition)` in `@weasel-js/modes` builds the `ActiveMode` it reads — the same shape `getActiveModeFor` returns, which now uses it.
- af5281e: The route-conflict check now reads a binding's `opts.views`. A view-scoped binding and an unscoped one on the same route never tie — outside its views the scoped one is not live, and inside them it outranks the unscoped one — so the check no longer warns about them; two bindings scoped to overlapping views still conflict. This silences the warning `createMinimapContribution`'s drag raised against `viewport.dragPan`. `RegistryEntry` gains an optional `views`.
- 240138b: "Tool" now names only a contribution that can hold focus — one a user picks from a palette or holds on a key — and `isTool(entry)` is the test. What holds every kind of entry takes `Contribution` and says "entry":
  
  - `useGestureDispatcher`'s and `DispatcherContext`'s `toolsById` is `entriesById`, a map of `Contribution`.
  - `ownerToolId` is `ownerId` on `ScopedBinding`, `MatchResult` and a dispatch record's `RecordCandidate`.
  - `RegistryEntry.toolId` is `ownerId`, and `Conflict.toolIds` is `ownerIds`.
  - `<SceneCanvas ambient>` takes `SurfaceContribution[]`, and `useTools`'s `ambient` (and `ToolsApi.ambient`) takes `Contribution[]`, so a contribution no longer needs casting to `AnyTool`.
  - `findConflicts`, `findScopedConflicts` and `buildRouteRegistry` take `Contribution`s.
  - `defineViewportTool` and `ViewportToolDef` are removed; they were `defineTool` and `ToolDef` under another name.
  - `FallthroughDiagram`'s "Tool" column is "Owner".
  
  These are breaking renames for any consumer reading those fields or calling the removed function.
- 32bb3be: New `DispatchRecord`: for one input, every binding that matched, what the claim and eligibility filters dropped, the ranked survivors with the step that placed each one below the last (`view`, `tier`, `specificity`, `context`, `order`), and what the walk did with each. `Dispatcher.explain` returns one without invoking anything. In dev builds the trace buffer on `window.__weaselDispatchLog__` now holds these records. They replace `DispatchLogEntry`, which is removed, so a reader of that buffer must move to the new shape. `handleInput`, `resolveAll` and `resolveOnly` now share one walk, so a prediction ranks candidates exactly as a dispatch does. `matchSortedWithBarred` reports the bindings an exclusive claim kept out. The types are also exported from `@weasel-js/core/routing`.
  
  New `FallthroughDiagram` in `@weasel-js/ui` draws one record: the input, the matched set, one band per filter, and the ranked list with its walk, with the winner marked.
- 9647b3c: `routeToSpec` turns a parsed route into the `GestureSpec` it describes, so a route string can drive `matchSpec` directly. It throws on a route no spec can express: `keyUp`, a key or finger-count wildcard, or a target that is not a target form.
  
  `specificity` now lives in `@weasel-js/gestures` beside the matcher. `@weasel-js/routing` and `@weasel-js/core` still re-export it.
  
  `describeRoute` reads two or more required modifiers as a held chord ("the user holds Mod and Alt and drags anywhere") rather than "the user Mod and Alt-drags anywhere". It also names the modifiers on multi-finger taps, drops and pastes, which it used to leave out; puts the target on wheel routes; and says "long-presses" for `longPress`.
- 0cecdcf: A tool's `hotkey` can be any key. Besides `'space'` and the modifier names, a
  tool may declare an ordinary key such as `hotkey: 'o'` and it engages while
  that key is held, matched case-insensitively as every key spec is and never
  while typing in a text field. A held key now releases even when its keyup
  reports it differently from its keydown — Shift pressed mid-hold makes an `o`
  press come up as `O`, which used to leave the tool stuck on.
  
  Held-key engagement also works in a `<SceneCanvas>` with no `ActionsProvider`
  of the consumer's own. Before, nothing registered `tool.offhand` there and
  Space-for-hand did nothing. The registration is exported as
  `useOffhandAction` for hosts that assemble their tools above their provider.
  
  `Tool.onActivate` now actually fires — it was declared and forwarded by
  `defineTool` but nothing called it. A tool is live while it holds the active
  slot or is held by its `hotkey`: `onActivate` fires as it becomes live in
  either, and `onDeactivate` as it stops being live in both, or when the canvas
  unmounts. `onDeactivate` used to fire only when the active tool changed, never
  when a held tool was released. Both receive `ToolLifecycleCtx` — just
  `{ scratch }`, which is all `onDeactivate` was ever given; the parameter was
  typed as a full `ToolCtx`, so a callback annotated that way no longer
  typechecks and should close over what else it reads.
  
  `ToolPresentation` takes `hide: true` to keep a tool off `ToolPalette` — for a
  tool that is only ever held. It stays registered and selectable by id.
- 722b267: Every canvas now routes its own input. `<SceneCanvas>`, labkit's `<CanvasStack>` and `<Stage>` each mount an `<InputScope>` — an actions registry, dep registry and active tool of their own — under whatever registries are in scope, so two canvases under one provider no longer hand the newest one everyone's gestures. Registries above a canvas read through to the canvas last used: `trigger`, `begin`, `list` and `useActiveToolContext` there answer from the scope that last took a pointerdown or wheel, and keystrokes dispatch only in that scope.
  
  When bindings tie on scope and specificity, an action gated by an `eligible` rule that holds now outranks one with no rule: in path edit Escape exits the edit instead of resetting the tool, and a bare drag no tool binds marquees where selection is on offer and pans where it is not. The route-conflict check follows the same rule. Escape with nothing selected now returns to the default tool, as `tool.resetToDefault` documents; the standard `escape` action used to spend that press clearing an empty selection.
  
  Canvases that should share input join one yoke: `const yoke = useYoke()`, then `yoke={yoke}` on each canvas and `<Yoke value={yoke}>` around a toolbar. A canvas with no yoke keeps its own tool.
  
  Breaking: `ActionsScope`, `ActionsRegistry.setDepRegistry` and labkit's `CameraScopeContext` are removed; `ActionsRegistry` gains `activate()` and `isActive()`, which a hand-built registry must now supply. A registration made inside one canvas is no longer visible from a sibling canvas — a registry above reaches it only through the active scope. A nested `<WeaselProvider>` now hands its children the outer registry itself.
- 52078c5: A keystroke is dispatched once. Every gesture dispatcher listens for keys on
  `window`, and one now skips a keydown that another dispatcher — or anything
  else — has already claimed with `preventDefault`; before, two dispatchers
  binding the same key both ran it. `keyboard: 'first'` makes a dispatcher listen
  in the capture phase, ahead of the rest whatever the mount order. The lab
  header's zoom uses it, so Mod+= over a trial with a camera zooms the trial and
  not also a story's own canvas; over a trial without one, the key passes to the
  story.
- fd178be: A mode's declared shortcuts now reach the dispatcher. `modeShortcuts(registry, handlers)` returns an always-on contribution with one action per `entry` / `exit` / `discard` / `commit` / `cancel` chord, gated on the mode it acts on and riding the hotkey tier, so leaving a mode outranks Escape clearing the selection while a gesture in flight still cancels first. Pass it in `<SceneCanvas ambient>`; a role with no handler binds nothing. `ModeDefinition` gains `discard` (the soft presets declare Meta+Escape), and `ModeRegistry` gains `list()` — a hand-written registry has to add it.
  
  `useTextEdit` / `useSceneTextEdit` take `escape: 'commit'` to keep the text on Escape instead of dropping it.
- ca2f45f: Every click-versus-drag decision in the kit now reads one threshold, `DRAG_THRESHOLD_PX` (4 CSS pixels), through `pastDragThreshold`. Both now live in `@weasel-js/gestures`; `@weasel-js/routing` and `@weasel-js/core` re-export them as before. `useDragHandle` starts a drag at 4px instead of past 5px, labkit's `FloatingPanel` and the hud window's content click at 4px instead of 3px, and `startThresholdDrag`, `useReorderDragList` and `Select` default to the constant rather than their own literal 4.
  
  The move action's `dragThresholdPx` option works again: set as `selectTool.move.dragThresholdPx` on `<SceneCanvas>`, it holds the selection in place until the pointer has travelled that far on screen. It has been ignored since the `useMove` hook was removed. It cannot lower the threshold below the dispatcher's.
- 242e9f7: `routeGestureForSpecKind` and its inverse `specKindForRouteGesture` now live in `@weasel-js/gestures`, read from one table; `routeToSpec` and routing's route registry both use it. `@weasel-js/routing` and `@weasel-js/core/routing` re-export both.
  
  Every routing type with an overlay parameter — `Tool`, `ToolDef`, `ViewportToolDef`, `Contribution`, `ContributionChrome`, `useTools` and `useContributions` with their option and result types — now defaults it to the kernel's overlay type (`KernelOverlay`), as `defineTool` already did. Under core that is `RenderLayer`, so a routing `Tool<S>` fits `<SceneCanvas tools>` without naming the overlay. Functions that read tools without reading overlays (`buildRouteRegistry`, `findConflicts`, `reportRouteConflicts`, the dispatcher's `toolsById`) take any overlay explicitly.
- aad77d3: The route-conflict check no longer reports two bindings whose actions' `eligible` rules can never hold together, so each mode's own Escape exit from `modeShortcuts` stops warning. The new `rulesExclusive(a, b)` is the test it uses: `true` only when no context passes both rules.
  
  `createDepRegistry()` returns the stock dep registry `<DepRegistryProvider>` mounts, from routing's React-free entry and from core, for a dispatcher driven without a provider tree.
  
  `DRAG_THRESHOLD_PX` and `pastDragThreshold(from, to)` expose the distance a press travels before `useGestureDispatcher` treats it as a drag, and the dispatcher reads that same definition.
  
  There is one `defineTool` now. Routing's defaulted its overlay type to `unknown`, so its tools failed core's `tools` prop; routing now defaults it to `KernelOverlay`, which a kernel sets by merging into the new `OverlaySchema` interface, and core merges `RenderLayer` there and re-exports routing's `defineTool` and `defineViewportTool` instead of wrapping them.
- 94cf4cd: **Breaking.** A bare `<SceneCanvas>` now only renders. It keeps a selection that
  no input sets and runs the gesture dispatcher for bindings you add, but it no
  longer picks, moves, transforms or edits, draws no selection chrome, pans and
  zooms nothing, and binds no keys. `features={['draw']}` restores everything it
  used to do, and adds the hand tool (H, or hold Space), which it used to register
  only when `viewport` was passed.
  
  `features` takes presets that compose in any combination: `view` (wheel pan and
  zoom, pinch, zoom keys, the hand tool — passing `viewport` implies it), `pick`
  (the select tool and the selection outline), `move` (drag to move, Alt-drag to
  clone), `transform` (resize and rotation handles), `edit` (undo/redo, delete,
  duplicate, group, nudge, select-all, Escape, clipboard, fill and stroke, with
  their keys), `arrange` (align, distribute, reorder, flip), `paths` (pathfinder
  and anchor editing), `ingest` (dropped and pasted content), and `draw` for all
  of them. `FEATURE_ACTION_IDS` lists which kit action each one registers. A tool
  brings the actions it binds, so `defaultTools={['rect']}` registers `insert`
  under any preset; `defaultTools` now defaults to none.
  
  `toolBundle` and `BUNDLE_TOOLS` are removed. `toolBundle="minimal"` is
  `features={['draw']}`; `"standard"` adds `defaultTools={['rect', 'ellipse',
  'line']}`, and `"exhaustive"` adds `defaultTools={BUILTIN_TOOL_IDS}`.
  
  The select tool only chooses now: pick, marquee, clear. Moving, cloning,
  resizing and rotating the selection are always-live bindings of their own,
  `selectionMoveContribution` and `selectionTransformContribution`, so they work
  under any tool that leaves the drag unclaimed. `useSelectTool` no longer takes
  `move` or `reparentOnDrop`; pass them to `selectionMoveContribution`, or give
  `<SceneCanvas>` a `selectTool.move`. A host mounting `useSelectTool` on its own
  dispatcher has to add those entries itself to keep drag-to-move.
  
  `rotate` and `clone` no longer carry a bare-drag default binding, which made
  any drag no tool claimed rotate a non-empty selection.
  
  A canvas can run with no active tool: `useTools` takes `active` as optional or
  `null`, and `ToolsApi.active` and `ActiveToolContext.active` can be `null`.
  `ActiveToolContextProvider` starts empty rather than at `'select'`, and the
  first `useTools` call seeds it unless the provider was given `initialActive`.
- 38f524c: `<SceneCanvas>` takes the app's mode registry as `modes` in place of `getActiveMode`. This is a breaking change: replace `getActiveMode={getActiveModeFor(registry)}` with `modes={registry}`. The canvas now repaints when the mode switches, and the dev-time route-conflict check reads the app's own modes instead of the kit's `DEFAULT_MODES`, so a clash that only an app-defined mode allows is reported. `useTools` and `useContributions` take the same `modes` option for a consumer assembling its own tools.
- dbc3c3e: A tool redefined under an id that is already registered now replaces the old definition. `useTools` used to rebuild its `ToolsApi` only when the set of tool ids changed, so a new tool object under the same id — a `cursor` whose size changed, say, passed to `<SceneCanvas tools>` — kept the first definition, and the canvas went on showing the old cursor. The `ToolsApi` now changes whenever any tool in `registry` or `ambient` is a different object, and stays the same while every tool is the same object, even when the record holding them is rebuilt each render.
  
  Tools passed to `<SceneCanvas tools>` should therefore keep their identity between renders, as the kit's own tool hooks do: a tool rebuilt every render now rebuilds the `ToolsApi` every render, which loops a canvas whose `onToolsCreated` sets state.
- f8f6041: A binding with no `phase` now prints as `[*:*]` rather than `[*]` in `routesForSpec`, conflict messages and the dispatch record. `[*]` is shorthand for `[&:*]`, which an ambient binding never matches and which ranks higher on phase, so a route copied out of the inspector used to describe a different binding from the one it was printed from. `routeToSpec` now reads `[*:*]` as "no phase" and keeps `[*]` as the `&:*` atom it abbreviates; a route string that relied on `[*]` meaning "no phase" should say `[*:*]`.
- Updated dependencies [6819653]
- Updated dependencies [9647b3c]
- Updated dependencies [7c3cc5d]
- Updated dependencies [fd178be]
- Updated dependencies [5201b8e]
- Updated dependencies [ca2f45f]
- Updated dependencies [242e9f7]
- Updated dependencies [a028cc3]
- Updated dependencies [38f524c]
- Updated dependencies [f8f6041]
  - @weasel-js/modes@1.7.0
  - @weasel-js/gestures@1.7.0
  - @weasel-js/history@1.7.0
  - @weasel-js/cursor@1.7.0

## 1.6.1

### Patch Changes

- b209a8e: A feature installs from one entry. `SurfaceContribution` extends `Contribution` with `views` and `attach(api, deps)`, and `Contribution` gains `deps`; `<SceneCanvas ambient>` installs every role an entry declares and removes them with it. `mergeContributions` throws on a duplicate dep name or view id as well as a duplicate entry id.
  
  Bindings can be scoped to views with `opts.views`; a binding that names the view an input landed in outranks bindings that do not. `InvocationCtx.viewId` and `RuleCtx.viewId` carry that view, layer `data.viewId` names the view a draw is for, and the `rootView` dep answers the surface camera from inside a view.
  
  `createMinimapContribution` puts a minimap inside a canvas, with a linked crosshair, and `createLinkedCursorContribution` draws the crosshair alone. `<MinimapCanvas>` now runs on a dispatcher, publishes its pointer, and takes an `id`.
  
  Breaking: `PointerContextValue` is a store — `get`, `set`, `subscribe`, `getVersion` — in place of `pointerRef`, and `PointerWorldPos` carries `viewId`. `usePointerPosition()` follows it. `useHud`'s ref is optional; `useHudContribution(hud, options)` attaches the HUD as well as routing its input.
- @weasel-js/cursor@1.6.1
  - @weasel-js/gestures@1.6.1
  - @weasel-js/history@1.6.1
  - @weasel-js/modes@1.6.1

## 1.6.0

### Patch Changes

- 16c0da2: Kit actions can now fill a whole editor toolbar from the registry.
  
  - `Action.variants` lists the separate things a parametric action does, each with its own label and params. `flip` declares Flip Horizontal and Flip Vertical; `reorder.forward` and `reorder.backward` declare their one-step and all-the-way forms. `actionItems(action)` expands an action into the entries a bar, menu or palette shows: one per variant, or the action itself. An action without an immediate invoker gets none, because `trigger` cannot start a drag.
  - `actionShortcuts(action, params)` returns only the shortcuts whose binding passes those params, so each variant shows its own key.
  - `ActionBar` renders one button per entry and triggers it with that entry's params. `icons` and `labels` are now keyed by entry key (`flip:y`, `reorder.forward:extreme`), which is still the action id for an action without variants. `enabled` is evaluated with the deps the action declares in `requires`, not a fixed set of six, and a tooltip without a `shortcut` override now shows the binding's key.
  - New groups: `history` (undo, redo), `clipboard` (cut, copy, paste), `edit` (duplicate, delete), `structure` (group, ungroup) and `flip`.
  - New `clipboard.paste` action, which calls the `clipboard` dep's `paste()`. It has no key binding, because Cmd/Ctrl+V already arrives as a paste event.
  - `enabled` now follows the current state: undo and redo follow the history stacks, `delete` and `group` need a selection, `ungroup` needs a selected container, and `clipboard.paste` needs a non-empty clipboard. `delete`, `group` and `ungroup` used to report enabled unconditionally.
  - Align actions now register left, center, right, top, middle, bottom.
  - `buildDepsFromRequires` is re-exported from `@weasel-js/core`.
- 97561f1: Zoom the canvas on Safari's trackpad pinch
  
  Safari reports a trackpad pinch as WebKit `gesturestart` / `gesturechange` /
  `gestureend` events, and nothing listened for them, so the page zoomed instead
  of the canvas. `useGestureDispatcher` now dispatches each `gesturechange` as a
  new `pinch` gesture: `PinchSpec` (`{ kind: 'pinch', direction?: 'in' | 'out' }`),
  `PinchEvent`, route-grammar name `pinch`, and `InvocationCtx.pinch`. Safari's
  cumulative `scale` is turned into a per-sample step, and the focal point is
  canvas-local like a wheel's. A new `pinch` entry in `DispatcherChannels` turns
  the listeners off.
  
  `viewport.zoom` binds it. Its wheel and pinch samples now share one path: each
  becomes a scale factor about a focal point, so a pinch sample of 1.1 lands on
  exactly the view a ctrl+wheel `deltaY` of -100 does.
  
  Safari can send the same pinch as ctrl+wheel too. While a pinch some binding
  has claimed is live, the dispatcher swallows ctrl+wheel (preventing its
  default, dispatching nothing), so one pinch zooms once. When no binding claims
  the pinch, the gesture events are left to the browser and ctrl+wheel reaches
  its bindings as before.
- 62d8d7c: `useOngoingAction(actionId)` lets a UI control — a color picker, a slider, a swatch — drive an ongoing action the way a drag does: `input(params)` opens the action on the first call and moves it on the rest (the live preview), `commit(params?)` ends it as one undo entry, and `cancel()` drops it. A commit with nothing open is a whole edit on its own, which is what a click on a swatch is. An edit still open when the control unmounts or its action id changes is committed. It wraps `ActionsRegistry.begin`, whose begin-or-update-then-end bookkeeping every such control used to hand-roll around a ref; `SceneGradientHandles` now uses it.
- Updated dependencies [c7e9e4c]
- Updated dependencies [97561f1]
  - @weasel-js/modes@1.6.0
  - @weasel-js/gestures@1.6.0
  - @weasel-js/cursor@1.6.0
  - @weasel-js/history@1.6.0

## 1.5.2

### Patch Changes

- 24a2dae: Close the places where two tiers spelled one concept differently.
  
  **A fixed pan bug.** `viewport.dragPan` fell back from `drag.screenDelta` to
  the world `drag.delta` and then divided by the zoom anyway, panning at
  1/scale² for any event source that supplies no `clientX`/`clientY` — which is
  every synthesized `InputEvent`, since those fields are optional. It now
  reconstructs the client delta exactly, by undoing each end of the world delta
  against the view that produced it.
  
  **Breaking, renames.** `ClickEvent`, `DoubleClickEvent` and `ContextMenuEvent`
  carry their world point as `x`/`y`, matching every other kind in `InputEvent`;
  `worldX`/`worldY` are gone, and a consumer who set `x`/`y` no longer silently
  lands at the origin. All three now also carry `clientX`/`clientY`, so a
  context-menu action can finally read `ctx.screen` — the case that surface was
  added for. The renderer's `Mat3` is `GlMat3`, freeing `Mat3` to mean geom's
  affine in a file that imports from both. `translatePolygonInPlace` is
  gone: it was the one sanctioned writer into a committed path's coord buffer,
  documented as overlay-only, and nothing called it. `@weasel-js/font` exports `FontStyle`
  in place of `OutlineFontStyle`. `@weasel-js/labkit` no longer exports
  `useOrbit`, `OrbitView`, `Vec3` or their helpers: `@weasel-js/kernel3d` owns
  the orbit camera and `@weasel-js/geom/3d` owns `Vec3`. `ToolCtx.screenPoint`
  was declared and never written by anything; it is gone.
  
  **Breaking, types narrowed.** geom's `Mat3` and `Box` are readonly tuples,
  matching the reason `geom/3d` already gives for its own. `History.entries()`
  returns `readonly` arrays, which is what its docstring always asked callers to
  assume.
  
  **One type where there were two.** `@weasel-js/svg`'s `Matrix` is geom's
  `Mat3`, and its duplicate `multiply` is geom's; `SvgStroke.width` is
  `ScreenLength` rather than that union written out again. `kernel3d`'s
  `ViewportRect` is `ScreenBox` — one rectangle spelling instead of `w`/`h`
  beside `width`/`height` eight lines apart. The renderer's `View` is routing's.
  Core's `Vec2` is routing's `Point2`, and `Pt` is gone from the barrel.
  
  **Additions.** `oklchDegToHex` / `hexToOklchDeg` / `OklchDeg` in
  `@weasel-js/paint` — the degrees-and-hex form `@weasel-js/ui` and
  `@weasel-js/theme` had each built for themselves. `srgbFloatToOklab`, for
  callers holding 0..1 floats; feeding those to `srgbU8ToOklab` truncated where
  paint's own internal conversion rounds. `mat3.toAffine` / `mat3.fromAffine`
  name the repack between the GL layout and geom's.
  
  **Corrections.** `RECT_POSE_DESCRIPTOR` implements `getRotation`, so a pose it
  rotated no longer reports itself unrotated to `useResize` and to diagram's port
  placement. `ToolDef.capabilities` is documented as reaching
  `Tool.eligibility.capabilities`, which is where it actually goes — following
  the old text gave `undefined`, and `eligibleForMode` turns that into a tool
  that vanishes from every mode. `MultitouchEvent.centroid` is documented as
  canvas-local, which is what the dispatcher hands over. `drag.points` is a
  snapshot on `onEnd` rather than the dispatcher's live accumulator.
  
  `tsconfig.json` now typechecks `packages/routing`, `cursor`, `bidi` and
  `loupe`, which it had never included.
- Updated dependencies [24a2dae]
  - @weasel-js/gestures@1.5.2
  - @weasel-js/history@1.5.2
  - @weasel-js/cursor@1.5.2
  - @weasel-js/modes@1.5.2

## 1.5.1

### Patch Changes

- 4f9fd3b: labkit's loupe routes its peek key and its wheel through the gesture dispatcher, as the `loupe.peek` and `loupe.magnify` actions, instead of attaching `keydown`/`keyup`/`blur` on the window and a capture-phase `wheel` on the host. Taking the wheel from a lab's pan/zoom is now the dispatcher's ordinary rule — `loupe.magnify`'s `enabled` declines while the lens is down, so the event goes unhandled and falls through, and while the lens is up the dispatcher stops propagation before React's root listener runs. Aiming the lens stays a plain `pointermove` listener: the gesture grammar names no hover.
  
  `useGestureDispatcher` takes `channels`, switching off any of the four listener groups it attaches to its element — `pointer`, `wheel`, `contextMenu`, `ingest`. Every one defaults on, so nothing changes for a caller that omits it. A mount that wants one gesture should not also have to take the rest of the pipeline's side effects: `contextMenu` suppresses the native menu unconditionally, and `ingest` makes the element a file-drop target. The loupe mounts with three of the four off, which is what keeps right-click and drops working on a lab that turns a magnifier on.
  
  `<LoupeGestures>`, `createLoupeActions` and `LoupeInputApi` are new on `@weasel-js/labkit/loupe`; `useLoupe`'s returned state carries a new `input` member that `<LoupeGestures>` drives the lens through.
- ed05c54: Withhold the eager `stage: 'press'` dispatch from a pointer that lands while
  another is already down. `pointerDown`-spec bindings fired for a pinch's second
  finger, so starting a two-finger gesture could run `select.pick` and change the
  selection under it. The multi-pointer policy already cleared that pointer's
  buffered drag press for the same reason; the eager copy was left unconditional.
- 2a63f31: Alt+clicking a segment of the path being edited now inserts an anchor where you clicked, and the pen cursor shows while Alt is held over a segment. A straight segment stays straight; a curve is split without changing its shape. The closing edge of a closed path can be split too, the new anchor becomes the selected one, and the click has to land within 8 screen pixels of the path — so the reach no longer changes with zoom. Before this, the split only worked on curves: a straight edge came back as a curve, and the closing edge could not be split at all.
  
  Every anchor edit (drag, nudge, delete, cut, insert) can now be undone. Before, `SceneCanvas` recorded these edits as operations with no inverse, and undoing one threw an error.
  
  Additive: `Action.enabled` gets a second, optional argument — the world point of the click or press being routed. When it returns disabled for that point, the dispatcher tries the next binding, and the hover cursor is not shown there. The hover cursor now also comes from the action a click would run, when the action a drag would run has no cursor. `nearestSegmentT` gets an optional `closed` argument and returns an exact parameter instead of the nearest of 32 samples. `segmentAt` is new. The `SceneCanvas` adapter gains `setData`.
- a7519a1: Remove the `pointer` dep. **Breaking:** `DepSchema` no longer has a `pointer`
  entry, `useStandardActions` no longer takes a `pointer` option, and the fixed
  deps bag handed to an action that declares no `requires` no longer carries it.
  
  Nothing in the kit declared or read it, and `<SceneCanvas>` never supplied a
  value, so an action reading `deps.pointer` was already getting `undefined`. An
  action that wants the pointer reads it from its invocation context
  (`ctx.world`), and code outside an action can still use `usePointerContext()`,
  which is unchanged.
- d963d14: `EligibilityState.heldTriggers` is gone. Nothing populated it: a declared
  `Eligibility.offhand` already reaches the hotkey tier by id, because the
  `tool.offhand` action the declaration registers pushes the tool's id onto the
  active-tool context's hotkey stack, and `engagedIds` is what `liveScope`
  reads. Populating the set instead would have given the same tier a second
  source of truth — raw key state tracked beside the gesture that already owns
  the hold — with release order to reconcile between them.
  
  `offhand` is untouched. Construct `EligibilityState` without the field; a
  consumer reading it has to read `engagedIds` instead.
- Updated dependencies [b6a5eed]
- Updated dependencies [229a16a]
  - @weasel-js/cursor@1.5.1
  - @weasel-js/history@1.5.1
  - @weasel-js/gestures@1.5.1
  - @weasel-js/modes@1.5.1

## 1.5.0

### Patch Changes

- b65f4df: `RuleCtx` carries a zoom, not a `View`.
  
  `zoomAtLeast` is the only selector that ever read the viewport, and one number
  is all it needs. A host whose viewport is a camera had no `View` to hand over,
  so it could not build a rule context at all — and a dispatcher with no
  `getRuleCtx` skips every eligibility rule silently rather than failing.
  
  `RuleCtx.view: View` is now `RuleCtx.zoom?: number`, `BuildRuleCtxArgs` the
  same, and `zoomAtLeast` declines when no zoom is reported. `viewZoom(view)` is
  exported from `@weasel-js/core` for the 2D callers that now pass it; the legacy
  `ChromeCtx` shape still carries a `View` and `resolveVisibility` converts.
- 65806bc: Fix eleven latent routing faults surfaced by the extraction's correctness pass.
  All predate the move into `@weasel-js/routing`.
  
  - Dispatcher and dep-registry ownership are stacks rather than single slots, so
    with two canvases under one `<ActionsProvider>` the one still on screen keeps
    its wiring when the other unmounts. `begin()` no longer returns `null`
    permanently after that.
  - An offhand hotkey hold now releases its own tool instead of whatever is on
    top of the hold stack, so overlapping holds released out of order disengage
    the right tool.
  - `reportDeadClaim` no longer reads `process.env` bare. A consumer loading the
    published ESM in a runtime with no `process` got a `ReferenceError` out of the
    pointerdown listener on any unmatched exclusive claim.
  - `ctx.drag.points` accumulates every pointermove vertex for actions that
    declare no `onMove`. Such an action previously saw only the press point,
    committing a one-vertex path.
  - `ContributionsApi.entries` tracks the entry list rather than the entry list as
    it stood when the focused tool last changed.
  - The dev-only route-conflict reporter compares ambient entries against each
    other (it never did), keeps two collisions on different predicates apart, and
    checks a lone action against itself.
  - `inFlightCursor` reports the most recently started gesture's cursor, agreeing
    with `getActiveAction`; the dispatcher breaks same-specificity hotkey ties in
    favor of the newest hold, agreeing with `ToolsApi.hotkeyEngaged`.
  - **`Eligibility.capabilities` now gates.** It never did: `liveScope`
    short-circuits when no `allows` predicate is supplied, and none was. A tool
    declaring `capabilities` whose action carries no `eligible` rule kept routing
    input in a mode that forbids those tags. The dispatcher builds the predicate
    from the `RuleCtx` it already holds — so this changes behavior only for
    consumers that wired the modes system, which is where the declaration was
    meant to take effect.
  - A multitouch handle is ended when the finger count changes rather than left in
    flight, so a third finger landing mid-pinch no longer commits two gestures on
    the final lift.
  - The route-conflict reporter buckets each key alternative separately, so
    `key: ['h','H']` is reported as colliding with `key: 'H'`. `RegistryEntry`
    gains an optional `argAlternatives` carrying them.
- a614be4: Extract binding-to-action routing into `@weasel-js/routing`.
  
  The gesture dispatcher, the action registry and invoker, tool and contribution
  declaration, the route grammar's reflection surface, and the eligibility rule
  algebra now live in their own package beside `@weasel-js/gestures` and
  `@weasel-js/history`. It ships two entry points: the pure dispatcher on the main
  entry — no React, no DOM — and the React seam that pumps browser events into it
  behind `@weasel-js/routing/react`, with React an optional peer. A kernel that
  drives routing itself can take the first without the second.
  
  `@weasel-js/core` depends on the new package and re-exports every symbol that
  moved, so **no existing import changes**, including `@weasel-js/core/routing`.
  A consumer that adds its own dependency still writes
  `declare module '@weasel-js/core'`; the merge carries through core's re-export.
  
  `createPaintedCursorState` and its types move to `@weasel-js/cursor`, where the
  cursor they hold is declared. `@weasel-js/core` re-exports them unchanged.
- Updated dependencies [a614be4]
- Updated dependencies [ef60ff6]
  - @weasel-js/cursor@1.5.0
  - @weasel-js/gestures@1.5.0
  - @weasel-js/history@1.5.0
  - @weasel-js/modes@1.5.0
