## A removed view's held gesture survives listener teardown
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:161 (attachInput)
- scenario: Start a drag in a view, remove that view from the live dispatcher list, then unmount or rebind before release. Pointer disposal cancels the DOM session with dispatch suppressed, and cancelAll only visits the current list. The removed dispatcher never receives cancellation, so a retained dispatcher still holds the drag and its cleanup never runs.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: teardown uses the current view list instead of the gesture owners
- confidence: sure

## Control-chords started in a text field can start canvas gestures on pointer entry
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:78 (onKeyDown)
- scenario: Hold a Ctrl chord in an input with the pointer outside the canvas, then move it onto the canvas. The chord is recorded even if no inFields binding can take it. The synthesized keyHeld press on entry can start an over binding that has no inFields opt-in because the stored key has lost its field reach.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts
- size: function
- cause: replay drops field eligibility
- confidence: sure

## Crossing into a different view never sends hover-off to the old view
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:39 (hover)
- scenario: Move from a highlighted object in split view A directly onto split view B without leaving the canvas. B receives a hover and A's last facts are overwritten. Even leaving the canvas afterward only sends hover-off to B, so an A action that clears its highlight on hover-off leaves it behind.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hover history is replaced across view boundaries without notifying the old view
- confidence: sure

## A stationary drop preview can stay attached to the wrong view
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:47 (show)
- scenario: Drag across two panes with separate preview deps and the same action, params and MIME types. When the first event in the second pane has the same world point as the prior event in the first pane, the preview is deduplicated and remains in the first pane. The second pane should get its own preview.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: preview cache key omits view and action identity
- confidence: sure

## A new pinch starts with geometry measured in the previous pane
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:18 (within)
- scenario: Finish a two-finger drag in pane A without tapping, then start a two-finger gesture in pane B. The recognizer computes the new start geometry before dispatch pins B, so the ended A pin still converts the initial centroid. Subsequent B samples use B-local coordinates and can jump by the pane offset.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: the ended pin is reused for geometry before the new gesture dispatches
- confidence: sure

## Ctrl-wheel can restart zoom during a pinch that blur halted
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:74 (halt)
- scenario: Safari emits both GestureEvents and Ctrl-wheel for a claimed pinch. Blur mid-pinch, then deliver a Ctrl-wheel sample before gestureend. The halted GestureEvent stream is still consumed, but pinchLive is already false and the duplicate wheel runs the wheel binding. Both representations should stay suppressed for the remainder of the halted pinch.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/wheel.ts
- size: line
- cause: wheel suppression observes active dispatch state only
- confidence: sure

## Repeated blur loses a halted pinch's claim
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:74 (halt)
- scenario: Claim a pinch, blur, refocus and blur again before WebKit supplies a gestureend. The second halt overwrites the saved claim with false because pinchLive was cleared by the first. Subsequent change events are no longer prevented and can fall through to an ancestor or the browser.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: halt overwrites its saved claim on repeat
- confidence: sure

## A drop rejected on placeholder data never reaches the action with real data
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:82 (onDrop)
- scenario: Bind image file drops to an action whose enabled check requires a real file below its size limit. A small valid image is rejected on dragover and even if a drop event reaches the handler, onDrop again runs enabled on pending MIME placeholders before calling materialization. The actual file never reaches the action's size check.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: provisional ownership requires passing a content-sensitive gate before content is read
- confidence: sure

## Ctrl+Alt+Space can dispatch a plain Space shortcut
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:25 (typedWithAltGraph)
- scenario: On Firefox for Windows where plain Ctrl+Alt can report AltGraph, press Ctrl+Alt+Space over the canvas. Space has no codeLetter result, so the event is treated as AltGr typing. If no Ctrl+Alt+Space binding takes it, the unmodified fallback can start a Space-held hand gesture. An open keymap skips the actual chord entirely.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: an unknown physical base is treated as proof of AltGr translation
- confidence: sure

## A yielded touch can leave permanent bookkeeping in the pointer channel
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:277 (onMove)
- scenario: A descendant takes a touch drag on move, causing the surface to cancel its own session and record the ID in takenOnMove. The browser then cancels the touch, for example when a system gesture interrupts it. The surface only clears this entry on pointerup, which never arrives. Repeating with new touch IDs grows the set for the life of the listener set.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: yielded press cleanup depends on a surface-local pointerup
- confidence: sure

## One leader key can leave a second keymap held after keyup
- where: packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts:33 (release)
- scenario: One leader action pushes two keymap levels in the same input batch. holdOpened assigns both levels the same heldBy token. Release before using either level and stack.release clears only its first match. The keyboard channel deletes its token, so the upper level stays held after the key is up and later shortcuts can repeatedly run in it.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/keymapStack.ts
- size: function
- cause: keymap opening and release disagree on how many levels a leader can own
- confidence: sure

## Stopping a modifier key at a focused widget leaves hover and drag modifiers stale
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:183 (listenPointer)
- scenario: Hold Shift while dragging or while the pointer rests over a modifier-sensitive target, then release Shift while a focused widget stops keyup propagation. Window capture still hears the keyboard channel's keyup, but the separate bubbling modifier listeners never see it. The action and cursor keep the previously held modifier until another input updates them.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: pointer modifier tracking relies on key events bubbling to window
- confidence: sure

## An unbound right-click still loses the browser's context menu
- where: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:21 (onContextMenu)
- scenario: Right-click an otherwise ordinary surface with the context-menu channel enabled and no matching secondary drag, long-press or context-menu binding. The pointer channel leaves the press to the browser, but the context-menu handler prevents the native menu before dispatch, even when dispatch returns unhandled. The user gets neither the browser menu nor a kit menu.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: native default is canceled before ownership is determined
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts
packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 13 findings, files read: 20 -->
