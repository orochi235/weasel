## Unfocused widgets can reuse commands with the wrong focus-visible state

- where: packages/hud/src/layerDraw.ts:40 (createLayerDraw)
- scenario: A custom widget draws a keyboard-mode indicator from the documented `ctx.focusVisible` and returns an empty dependency list. Tab focuses a different widget and turns on `hud.focusVisible`. The layer redraws, but the indicator stays stale because its per-widget cache still sees focus key 0. Changes to the supplied draw context should invalidate its commands.
- evidence: read
- severity: low
- size: line
- cause: global draw input missing from per-widget cache key
- confidence: sure

## A canvas inside a shadow root cannot hand focus to the IME input

- where: packages/hud/src/textInputHost.ts:69 (wireTextInput)
- scenario: Mount a scene canvas inside a web component's shadow root, focus the canvas, and open a HUD text edit. The document's active element is the shadow host, so `sync` never focuses the hidden input. The focused canvas is visible as the active element of its own root, and the IME should be able to compose into the edit.
- evidence: read
- severity: medium
- size: function
- cause: document-level focus check for a shadow-tree element
- confidence: sure

## A layout shift can leave the IME candidate window at the old caret position

- where: packages/hud/src/textInputHost.ts:140 (watchLayout)
- scenario: While composing, expand a toolbar above the canvas and move the canvas down without resizing it, scrolling, or resizing the viewport. The widget's caret rect in canvas coordinates stays the same. Neither the canvas's resize observer nor the window listeners call `place`, so the hidden input stays at the old client position instead of following the caret.
- evidence: read
- severity: low
- size: function
- cause: position changes inferred from size and scroll events
- confidence: sure

## HUD text input drops native clipboard paste into a widget that delegates it

- where: packages/hud/src/textInputHost.ts:101 (wireTextInput)
- scenario: A focusable widget declares an active `HudTextInput` and declines Ctrl+V or Cmd+V so the focused native text input handles the paste. The browser inserts the clipboard text and emits an `insertFromPaste` input event. The host clears the backing input and never forwards the pasted text to the widget.
- evidence: read
- severity: medium
- size: function
- cause: keyless insertion handler accepts only insertText
- confidence: sure

## A hidden button can still activate on release

- where: packages/hud/src/tool.ts:95 (releaseAction)
- scenario: Press a HUD button, hide it before releasing, and release at the original point without dragging. The click carries the press affordance. The action's liveness check ignores `hidden`, and the button uses its old bounds for the up event, so it emits `press` while hidden. Canceling the held interaction should clear the press without activating the button.
- evidence: read
- severity: medium
- size: function
- cause: release validates membership but ignores visibility
- confidence: sure

## Two concurrent pointers on one widget overwrite each other's press

- where: packages/hud/src/openPresses.ts:50 (createOpenPresses)
- scenario: On a touchscreen laptop, hold a primary mouse button over a custom widget and then touch the same widget with one finger. The recognizer eagerly dispatches both presses. The touch press replaces the mouse's entry, so the mouse can no longer get a fallback cancel. Conversely, a normal close for the mouse deletes the touch's pending entry. Each pointer must close only the press it opened.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts
- size: design
- cause: press registration and close keyed solely by widget
- confidence: sure

## A recovered missing release can leave a HUD widget held

- where: packages/hud/src/openPresses.ts:56 (createOpenPresses)
- scenario: Press a HUD button, then return a mouse move reporting zero buttons after a lost pointerup that produced neither a window blur nor a pointercancel. The pointer session recovers and ends on the move. With no drag yet, there is no drag end and there need not be a HUD click, for example if the recovered release is spent by a long press. The HUD's fallback sees no release and the button stays held until some future matching sweep.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: design
- cause: fallback watches raw events instead of session termination
- confidence: likely

## Reusing a routing contribution across canvases cross-routes their loupes

- where: packages/hud/src/tool.ts:245 (createHudContribution)
- scenario: Install one routing-only contribution on two canvases, each with an attached HUD and a loupe. Hover or leave canvas A. Its loupe action calls the input on both HUDs in the contribution's shared set, so A's leave can clear B's hover and aim even though the event belongs only to A.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeRoutes.ts
- size: design
- cause: broadcast through a set of all attached surfaces
- confidence: sure

## A theme update blurs the currently focused HUD widget

- where: packages/hud/src/react/useHud.ts:35 (useHud)
- scenario: Tab onto a button or start an edit, then let the provider switch its resolved theme while the same canvas remains mounted. The changed attach options trigger a full detach, which calls `hud.focus(null)`, then the hook reattaches without restoring focus. The contribution hook also replaces the attachment when its options change. The paint update should preserve keyboard focus and the edit on the same canvas.
- evidence: read
- severity: medium
- fix: packages/hud/src/attach.ts
- size: design
- cause: style updates use attachment teardown
- confidence: sure

## Emoji clusters are measured wider than the glyph the HUD draws

- where: packages/hud/src/measureEnv.ts:22 (hudMeasureEnv)
- scenario: Measure a button label containing the family emoji 👨‍👩‍👧 with the HUD bitmap face on a browser that renders it as one color glyph. The measurement adds an advance or a fallback estimate per code point, including the joiners. The renderer can lay out the cluster as a single glyph. A button with room for the rendered label can ellipsize it based on the larger measured width.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/textWidth.ts
- size: function
- cause: measuring code-point advances instead of rendered text layout
- confidence: sure

## Round widgets get an elliptical clip and ring in rectangular bounds

- where: packages/hud/src/layerDraw.ts:31 (createLayerDraw)
- scenario: A custom widget declares `shape: 'round'` and paints a centered circle of diameter 40 inside 100×40 bounds, with an equally rectangular content rect. The content clip and focus ring take independent horizontal and vertical radii, so content shows at points outside the documented inscribed circle and the ring follows the wrong outline.
- evidence: read
- severity: low
- size: function
- cause: ellipse built directly from non-square bounds
- confidence: sure

## A parked vector loupe can display one source and report the color of the previous source

- where: packages/hud/src/react/useLoupe.ts:93 (useLoupe)
- scenario: Supply a custom vector source whose layer draws red at the parked aim. Replace that source with a layer drawing blue at the same point and repaint with the same canvas camera and content version, as on a canvas using the default constant painted version. The shim reads the new source and draws blue, but the loupe's content watch sees no change and does not resample. The color reported through `onColorChange` should follow the picture.
- evidence: read
- severity: medium
- size: function
- cause: explicit source changes absent from the resampling signal
- confidence: sure

## A throwing cancel handler can strand other presses during window blur

- where: packages/hud/src/openPresses.ts:64 (createOpenPresses)
- scenario: Hold two widgets with different pointer types, then switch away from the window. The first widget's custom cancel handler throws. The shared timer callback exits after deleting that press, so the second widget never hears cancel and its held state persists. A failure delivering one cancellation should leave the other presses closed.
- evidence: read
- severity: low
- size: function
- cause: unisolated widget callback in the sweep loop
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
