## Detaching routing can strand a pressed widget and retain its HUD
- where: packages/hud/src/openPresses.ts:85 (createOpenPresses)
- scenario: Hold a HUD button down, then replace or remove the contribution before releasing. Unwatch cancels any pending sweep and removes its listeners, but leaves the open press in the map. The widget survives HUD detachment, so it can remain pressed on reattachment. If the contribution is reused on another window, the map also retains the old window, widget and HUD indefinitely.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts
- size: design
- cause: open presses have no attachment-scoped teardown
- confidence: sure

## Mouse and touch presses on the same widget overwrite each other's pending press
- where: packages/hud/src/openPresses.ts:50 (createOpenPresses)
- scenario: On a touchscreen computer, press a custom widget with a mouse and then a finger. The recognizer sends both downs because its pinch guard counts fingers only. If the mouse press is canceled before it becomes a drag, the sweep cannot see it because the finger's entry replaced it. If the mouse instead clicks, the release action deletes the finger's entry too, so a later cancellation cannot clean it up.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts
- size: design
- cause: press identity keyed by widget
- confidence: sure

## Cached widget commands can ignore changes to the HUD's focus visibility
- where: packages/hud/src/layerDraw.ts:40 (createLayerDraw)
- scenario: A custom widget with constant deps paints a keyboard-mode hint from ctx.focusVisible. Tab to another widget. The layer invalidates and draws again, but the hint widget's focus cache key is still zero, so its paint is reused even though the draw context changed.
- evidence: read
- severity: low
- size: line
- cause: focus cache key omits a draw-context input for unfocused widgets
- confidence: sure

## Theme changes clear HUD focus during a paint update
- where: packages/hud/src/react/useHud.ts:33 (useHud)
- scenario: Tab to a HUD button and switch the theme from a keyboard shortcut or a system color-mode change while the canvas retains DOM focus. The theme context changes attachOptions, so the hook detaches the HUD and attachHud clears its logical focus. The keyboard ring disappears and the next Tab starts over. The contribution hook also replaces its attachment on the same options change.
- evidence: read
- severity: medium
- fix: packages/hud/src/attach.ts
- size: design
- cause: presentation updates reuse full input teardown
- confidence: sure

## A hidden HUD button can still activate on pointer release
- where: packages/hud/src/tool.ts:98 (releaseAction)
- scenario: Press a button and hide it before releasing at the same point, for example when a panel closes from an external state change. Click uses the original affordance, live still accepts the hidden widget, and the button tests only its bounds when handling up. It emits press while hidden. Committing a drag goes through the same liveness check.
- evidence: read
- severity: medium
- size: function
- cause: terminal delivery checks membership and disposal but never visibility
- confidence: sure

## A shared routing contribution sends loupe hover and leave to other canvases
- where: packages/hud/src/tool.ts:245 (createHudContribution)
- scenario: Install one routing-only contribution on two canvases with separately attached HUDs and visible loupes. Move the pointer across the first canvas or off it. loupeAimActions iterates every registered surface for every event, so the second canvas's loupe receives the first canvas's coordinates and leave.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeRoutes.ts
- size: design
- cause: loupe action uses all attached surfaces without the invocation's surface
- confidence: sure

## The hidden editor cannot take focus from a canvas inside a shadow root
- where: packages/hud/src/textInputHost.ts:70 (wireTextInput)
- scenario: Mount the canvas inside a web component with a shadow root and start a focused HUD edit. The document reports the shadow host as its active element, so sync never focuses the hidden input and native composition never reaches it. The check needs the actual focused element inside the shadow tree.
- evidence: read
- severity: medium
- size: function
- cause: DOM focus check stops at the document boundary
- confidence: sure

## Switching between active HUD editors can deliver an old composition to the new editor
- where: packages/hud/src/textInputHost.ts:94 (wireTextInput)
- scenario: Start composing in widget A, then move HUD focus programmatically to widget B, whose textInput.read already returns an active edit. follow swaps the source while retaining DOM focus on the same input. The next composition update or commit goes to B, and A was never told to clear its preedit.
- evidence: read
- severity: medium
- size: function
- cause: composition events resolve the current editor without a composition owner
- confidence: sure

## The input method candidate window stays at the old caret position when the canvas shifts
- where: packages/hud/src/textInputHost.ts:140 (watchLayout)
- scenario: While composing, expand a toolbar above a canvas with a fixed size. Its client top changes without a scroll, window resize or canvas resize. The hidden input stays at its old client position until the widget changes again, so the candidate window can appear away from the caret.
- evidence: read
- severity: medium
- size: design
- cause: layout watcher observes size changes but misses position-only changes
- confidence: sure

## The hidden input drops text supplied by native paste
- where: packages/hud/src/textInputHost.ts:103 (wireTextInput)
- scenario: Paste from the browser's Edit menu while a HUD edit is active. The focused input receives insertFromPaste and gets its value cleared without forwarding anything to HudTextInput.insert. The HUD draft never changes.
- evidence: read
- severity: medium
- size: function
- cause: input handling accepts only insertText
- confidence: sure

## HUD measurement reserves the wrong width for shaped text
- where: packages/hud/src/measureEnv.ts:22 (hudMeasureEnv)
- scenario: Measure a button label using an outline font with shaping enabled, such as Arabic text containing lam-alef. The HUD measures isolated code-point advances with pair kerning, while the painter lays out the shaped cluster with its own advance. A label around the width limit can be truncated even when its shaped text fits, and measured placement can differ from the painted width.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/textWidth.ts
- size: function
- cause: width measurement bypasses the text layout's shaping path
- confidence: sure

## A new down after a missed release can leave the old widget pressed
- where: packages/hud/src/openPresses.ts:56 (createOpenPresses)
- scenario: Press button A without crossing the drag threshold, lose the native release, then press button B with the same mouse. The dispatcher cancels the superseded pointer session on the new down, but its normalized cancel has no HUD drag to end. The window watcher just records the new down, so A stays pressed while B is held. A terminal cancellation should have reached A when the old session was superseded.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: design
- cause: eager HUD presses track native releases independently of dispatcher cancellation
- confidence: sure

## Round widgets with rectangular bounds draw elliptical clips and rings
- where: packages/hud/src/layerDraw.ts:32 (createLayerDraw)
- scenario: A custom widget declares shape round and puts a centered circular hit area inside 100 by 60 bounds, with a contentRect of the same proportions. Its frame paints a 60-pixel circle. The content clip and focus ring stretch almost to the ends of the 100-pixel box because both use ellipsePath on the full rectangle, despite the public Widget contract specifying an inscribed circle.
- evidence: read
- severity: low
- size: function
- cause: circular widget contract implemented with full-bounds ellipses
- confidence: sure

## Replacing the React loupe's source layers does not invalidate its view
- where: packages/hud/src/react/useLoupe.ts:56 (useLoupe)
- scenario: Keep a vector loupe stationary on a demand-rendered canvas, then change a React prop that replaces only its explicit source layer array. The ref-backed shim reads the new array when asked to draw, but the hook requests no frame and causes no lens refresh. The previous source remains visible until unrelated input or invalidation paints the canvas.
- evidence: read
- severity: medium
- size: function
- cause: source changes update the draw closure without scheduling a paint
- confidence: likely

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

<!-- done: 14 findings, files read: 10 -->
