## A non-HUD pointerdown leaves stale press attribution across window blur
- where: packages/hud/src/openPresses.ts:74 (createOpenPresses)
- scenario: Press outside HUD chrome, then switch windows before releasing. If the original window does not receive the release, a subsequent programmatic hud.press with no pointerdown inherits the old pointer ID and window. A release from another pointer will skip its cancellation. Blur should clear the outstanding pointerdown attribution.
- evidence: read
- severity: low
- fix:
- size: line
- cause: blur sweeps open presses without clearing the pending pointerdown
- confidence: sure

## Cached widgets can draw with an obsolete focus-visibility value
- where: packages/hud/src/layerDraw.ts:57 (cachedCommands)
- scenario: A custom widget with constant deps draws a keyboard-navigation hint when ctx.focusVisible is true. Tab to a neighboring widget. The layer invalidates, but the hint widget's per-widget focus key is still zero, so it reuses commands drawn with ctx.focusVisible false. Widget.deps explicitly leaves draw context tracking to the HUD.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a widget-local cache key omits a HUD-wide draw input
- confidence: sure

## A theme change clears focused HUD widgets and ends their edits
- where: packages/hud/src/react/useHud.ts:35 (useHud)
- scenario: Open a HUD text edit on a canvas using useHud(ref), then update the provider's mode or tint palette. The new attach options cause detach on the same canvas. bindHud's cleanup calls hud.focus(null), and a menu commits its draft on focus loss. The theme change should repaint the still-focused widget and preserve the active edit.
- evidence: read
- severity: medium
- fix: packages/hud/src/attach.ts, packages/hud/src/tool.ts
- size: design
- cause: theme updates go through full canvas teardown
- confidence: sure

## Native paste into a HUD text edit is discarded
- where: packages/hud/src/textInputHost.ts:104 (wireTextInput)
- scenario: Paste into a HUD menu text row with Cmd+V or Ctrl+V. The text editor has no paste operation for that chord, and the browser's paste into the focused hidden input emits insertFromPaste. The handler handles only insertText and clears the input, losing the pasted text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native insertion types are filtered to insertText
- confidence: sure

## A canvas inside a shadow root cannot hand off focus for IME
- where: packages/hud/src/textInputHost.ts:70 (wireTextInput)
- scenario: Attach a HUD to a focused canvas inside an open shadow root and start editing. document.activeElement is the shadow host and shadowRoot.activeElement is the canvas. The input never takes focus, so native composition and character-picker input cannot reach the edit.
- evidence: read
- severity: medium
- fix: packages/hud/src/domFocus.ts
- size: function
- cause: document-level active-element checks ignore shadow focus
- confidence: sure

## Same-size canvas movement leaves the IME candidate anchor behind
- where: packages/hud/src/textInputHost.ts:140 (watchLayout)
- scenario: While editing in a fixed-size canvas, expand a toolbar above it so the canvas moves down without resizing or scrolling. The caret rect in canvas pixels is unchanged and none of the layout listeners fires. The hidden input and IME candidate anchor stay at their earlier viewport coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: position tracking depends on scroll and resize events
- confidence: sure

## Switching directly between two active HUD editors can redirect composition
- where: packages/hud/src/textInputHost.ts:73 (follow)
- scenario: Start an IME composition in widget A, then move HUD focus programmatically to widget B, whose textInput.read already returns an active edit. The same DOM input retains focus and the old composition, but follow replaces its event target. Confirming the candidate inserts A's composition into B, and A receives no composition clear from the host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the hidden input's composition has no edit ownership across focus changes
- confidence: likely

## HUD measurement gives fallback glyphs different widths from their rendered advances
- where: packages/hud/src/measureEnv.ts:22 (hudMeasureEnv)
- scenario: Measure a HUD button label containing Japanese characters while using a bitmap family without those characters. Measurement assigns each missing glyph 0.55 em, but text layout resolves those characters through the canvas fallback and uses their actual advances. A label can pass the width check yet overflow its allotted space. The mismatch also affects emoji sequences that text layout renders as a single color glyph.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/textWidth.ts
- size: function
- cause: measurement uses primary-face advances and estimates while drawing resolves fallback glyphs and clusters
- confidence: sure

## Replacing a loupe's custom source does not schedule a repaint
- where: packages/hud/src/react/useLoupe.ts:62 (useLoupe)
- scenario: With a visible vector loupe and a stationary pointer, update the custom source array from a React control while the underlying canvas layers remain unchanged. The ref sees the new layers, but no effect requests redraw or refreshes sampling when the source changes. The loupe keeps showing the old picture until an unrelated redraw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the live source reference changes without frame invalidation
- confidence: likely

## Two pointers on one widget overwrite each other's open-press records
- where: packages/hud/src/openPresses.ts:50 (createOpenPresses)
- scenario: Hold a mouse press on a widget, then press it with a pen. The recognizer permits this combination because only touch fingers trigger the multitouch policy. The second down replaces the first press's record. If the first pointer is canceled before a drag begins, its sweep skips the widget because the only record belongs to the pen. A normal release can also delete the other pointer's record because closed takes only a widget.
- evidence: read
- severity: low
- fix: packages/hud/src/tool.ts
- size: design
- cause: one widget-keyed record tracks independent pointer lifetimes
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

<!-- done: 10 findings, files read: 10 -->
