## Cached widget frames can keep drawing stale HUD focus visibility
- where: packages/hud/src/layerDraw.ts:59 (cachedCommands)
- scenario: A custom HUD widget with stable deps draws a keyboard-mode cue based on the documented HUD-wide ctx.focusVisible. When Tab focuses another widget, the layer invalidates but the cue's frame stays cached with focus 0 and still shows the old state.
- evidence: read
- severity: medium
- fix: packages/hud/src/layerDraw.ts
- size: function
- cause: cache key tracks focus visibility only for the focused widget
- confidence: sure

## Detaching the contribution leaves open presses retained
- where: packages/hud/src/openPresses.ts:81 (createOpenPresses.watch)
- scenario: Hold a HUD stepper and remove the contribution before pointerup, leaving the HUD and widget alive. The unwatch removes the end listeners and cancels pending sweeps without closing open presses. The stepper never receives cancel and can keep repeating, and a retained contribution keeps references to the widget and HUD.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts, packages/hud/src/openPresses.ts
- size: design
- cause: press ownership is not tied to attachment teardown
- confidence: sure

## Window blur lets an old pointerdown label a later press
- where: packages/hud/src/openPresses.ts:74 (createOpenPresses.watch)
- scenario: A pointerdown outside any HUD is captured by the watcher, then the window blurs before that pointer ends. A later programmatic press with no pointerdown inherits the old window and pointer ID, so a release that would close an unassociated press can leave it open.
- evidence: read
- severity: low
- fix: packages/hud/src/openPresses.ts
- size: line
- cause: blur sweeps open presses without clearing down
- confidence: sure

## A second pointer can overwrite a live press on the same widget
- where: packages/hud/src/openPresses.ts:50 (createOpenPresses.opened)
- scenario: Hold a mouse drag on a HUD widget on a touch-capable device, then touch that same widget with one finger. The recognizer can dispatch both eager presses because it counts touch fingers separately. The touch overwrites the mouse's open record. Ending either gesture can delete the other's record, and a touch release that needs the fallback sweep can cancel the widget while the mouse still drags it.
- evidence: read
- severity: medium
- fix: packages/hud/src/openPresses.ts, packages/hud/src/tool.ts
- size: design
- cause: press lifecycle is keyed only by widget
- confidence: sure

## A throwing widget cancel handler strands other presses in the same sweep
- where: packages/hud/src/openPresses.ts:63 (createOpenPresses.watch)
- scenario: Blur a window with two widgets pressed by different pointers. If the first widget's cancel callback throws, the timer aborts after deleting its own pending ID. The second widget remains pressed indefinitely if no later pointer event arrives.
- evidence: read
- severity: low
- fix: packages/hud/src/openPresses.ts
- size: function
- cause: no per-widget error isolation in the cancellation loop
- confidence: sure

## A HUD focus switch can deliver an IME commit to the next editor
- where: packages/hud/src/textInputHost.ts:94 (wireTextInput)
- scenario: Start composing in one widget, then switch HUD focus programmatically to a second widget that is already editing. The same DOM input keeps focus, follow swaps the subscription, and the eventual compositionend inserts the previous widget's text into the second widget.
- evidence: read
- severity: medium
- fix: packages/hud/src/textInputHost.ts
- size: function
- cause: composition events resolve the current widget instead of the edit that started composition
- confidence: sure

## A HUD editor inside a shadow root cannot take IME focus
- where: packages/hud/src/textInputHost.ts:70 (wireTextInput)
- scenario: Focus a canvas in an open web component shadow root and start editing a HUD field. The document's activeElement is the shadow host. The equality check never sees the focused canvas and the hidden input never receives focus for composition.
- evidence: read
- severity: medium
- fix: packages/hud/src/textInputHost.ts, packages/hud/src/domFocus.ts
- size: function
- cause: focus checks use document activeElement without following the shadow root
- confidence: sure

## The IME candidate anchor stays at the old position after a layout shift
- where: packages/hud/src/textInputHost.ts:140 (watchLayout)
- scenario: With a HUD text edit open, expand a banner above the canvas so the canvas shifts down without resizing or scrolling. The hidden fixed input remains at its previous client position and the IME candidate window is anchored away from the caret until another watched event or edit change.
- evidence: read
- severity: medium
- fix: packages/hud/src/textInputHost.ts
- size: function
- cause: position-only layout changes do not trigger the registered listeners
- confidence: sure

## The loupe keeps the old canvas when a stable ref receives a new canvas
- where: packages/hud/src/react/useLoupe.ts:104 (useLoupe)
- scenario: Keep the component owning the HUD and loupe mounted and replace its SceneCanvas with a differently keyed instance using the same ref. The HUD can reattach on that commit, but the loupe effect has no changed dependency. It keeps reading, redrawing and registering its aim against the old canvas.
- evidence: read
- severity: medium
- fix: packages/hud/src/react/useLoupe.ts
- size: function
- cause: effect tracks the ref object but not the attached API
- confidence: sure

## A replacement loupe source does not schedule a paint
- where: packages/hud/src/react/useLoupe.ts:54 (useLoupe)
- scenario: Give the loupe a vector source used only by the lens, park the aim and replace the source with a layer drawing a different color. The stable shim reads the replacement when it draws, but updating the ref never requests a redraw. On an idle canvas the old picture and reported color remain until some unrelated input or paint.
- evidence: read
- severity: medium
- fix: packages/hud/src/react/useLoupe.ts
- size: function
- cause: source updates only update a ref
- confidence: sure

## Switching themes clears an active HUD edit
- where: packages/hud/src/react/useHud.ts:35 (useHud)
- scenario: While typing in a HUD text row under a ThemeProvider, change the app's theme mode. The changed attach options trigger full detach, which calls hud.focus(null) and causes the text row to leave its edit. The same canvas and HUD then reattach without keyboard focus, though the user only changed the colors.
- evidence: read
- severity: medium
- fix: packages/hud/src/react/useHud.ts, packages/hud/src/attach.ts
- size: design
- cause: theme refresh uses attachment teardown
- confidence: sure

## A stale HUD hit can win a gesture and deliver nothing
- where: packages/hud/src/tool.ts:54 (hudHitClaiming)
- scenario: Press a widget, then remove it while the pointer is held, for example when a transient overlay expires. On the buffered drag or click the routing predicate accepts the press's stale affordance because it checks claims without checking liveness. The action subsequently suppresses delivery to the removed widget, but the HUD binding has already won the gesture.
- evidence: read
- severity: low
- fix: packages/hud/src/tool.ts
- size: line
- cause: routing and delivery use different hit validity checks
- confidence: sure

## Switching a widget back to cached drawing can resurrect an old frame
- where: packages/hud/src/layerDraw.ts:55 (cachedCommands)
- scenario: A custom readout with stable geometry and a deps getter alternates between cached and live drawing. It caches a red frame with deps [0], switches to uncached and draws blue, then re-enables caching with [0]. The cache still holds the red frame even though the previous draw was blue.
- evidence: read
- severity: low
- fix: packages/hud/src/layerDraw.ts
- size: line
- cause: uncached draws leave the old cache entry alive
- confidence: sure

## Files read

packages/hud/src/layerDraw.ts
packages/hud/src/measureEnv.ts
packages/hud/src/openPresses.ts
packages/hud/src/pbt.fixture.ts
packages/hud/src/react/index.ts
packages/hud/src/react/useHud.ts
packages/hud/src/react/useLoupe.ts
packages/hud/src/textInputHost.ts
packages/hud/src/tool.ts
packages/hud/src/widget.ts

<!-- done: 13 findings, files read: 10 -->
