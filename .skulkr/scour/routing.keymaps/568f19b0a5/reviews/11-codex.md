## Captured events still reach listeners on the capture target
- where: packages/routing/src/keymaps/captureSpec.ts:24 (take)
- scenario: Capture a key on window while another keydown listener on window handles app shortcuts. The binding editor receives the key, but stopPropagation allows other listeners on window to run and the shortcut can fire too. The capture promises to keep the taken event from the page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: propagation stopped only between targets
- confidence: sure

## A lost release can turn the next stationary click into a drag
- where: packages/routing/src/keymaps/capturePointer.ts:164 (capturePointer)
- scenario: In drag-only capture, move a mouse past the threshold, release outside the window so the target misses the release, then press and release without moving inside the window. The recognizer cancels the old press on the new down, but capture retains its buffered drag for the reused pointer ID and returns it on the new up. The stationary click should be passed over.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recognizer cancellation leaves the saved drag intact
- confidence: sure

## A second pointer can overwrite a drag before its release
- where: packages/routing/src/keymaps/capturePointer.ts:126 (capturePointer)
- scenario: With drag capture active, move a mouse past the threshold, then independently move a pen or single touch past the threshold and cancel that pointer before releasing the mouse. Canceling the second pointer clears the only stored drag and the mouse release leaves capture pending despite completing a drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one drag slot shared across pointer IDs
- confidence: sure

## A missed release leaves the trailing-event guard installed
- where: packages/routing/src/keymaps/capturePointer.ts:25 (guardRelease)
- scenario: With window as target, settle capture by pressing a key while the mouse is down, then release outside the window without a release event reaching it. Switch to keyboard navigation and activate a button with Enter. The still-installed guard suppresses the button's keyboard-generated click and continues doing so until a new pointerdown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded blanket guard waits for pointer input
- confidence: sure

## Escape aliases bypass the reserved-binding check
- where: packages/routing/src/keymaps/createKeymapContribution.ts:49 (isPlainEscape)
- scenario: Declare an unmodified inner binding with the typed spec `{ kind: 'key', key: 'Esc' }`. The matcher recognizes Esc as Escape, but the contribution accepts the binding and dispatch closes the map before it can run. A spec naming physical code Escape with an alternate key name also bypasses the check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw key literal check diverges from the matcher
- confidence: sure

## The hint advertises Escape overrides that cannot run
- where: packages/routing/src/keymaps/describeKeymap.ts:109 (describeKeymap)
- scenario: Use a binding override to rebind a keymap's inner action to plain Escape. The contribution validates the original binding, the hint shows both Close and the rebound action for Escape, and dispatch always closes the map first.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/bindingOverrides.ts
- size: function
- cause: the reserved key is checked before overrides are applied
- confidence: sure

## The open keymap hint omits alternate keycaps
- where: packages/routing/src/keymaps/describeKeymap.ts:111 (describeKeymap)
- scenario: Bind the same action to `key: ['Delete', 'Backspace']` in one spec. The open hint only shows Delete while the menu shortcut projection shows both and both work. The same truncation affects held bindings and bindings displayed as text for explicit Ctrl or Meta.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the first key or chip is projected
- confidence: sure

## The hint omits touchscreen gestures that can be bound
- where: packages/routing/src/keymaps/describeKeymap.ts:31 (GESTURE_WORDS)
- scenario: Give a keymap a two-finger tap binding. Routing supports that gesture but the open hint omits its action entirely because the gesture has no word. The same omission applies to multi-touch bindings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture word table lacks multi-touch entries
- confidence: sure

## A deferred close can remove a newly opened keymap
- where: packages/routing/src/keymaps/keymapStack.ts:154 (closeInnermost)
- scenario: In one batch, request a close while map A is innermost and then push map B. The queued operation pops B and leaves A open. The close was requested for A, and B was explicitly opened afterward.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred pop reselects the target at execution
- confidence: sure

## A programmatically opened level can be attributed to the previous input
- where: packages/routing/src/keymaps/keymapStack.ts:129 (push)
- scenario: Complete a batch with no opened level, then open a map from a toolbar callback outside a raw input. Calling holdOpened for the last input reports true and attaches that input's held key to the toolbar-opened map. Only levels opened by the last raw input should be eligible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pushes outside batches inherit the last input serial
- confidence: sure

## A right-button press that loses its release can hide later context menus
- where: packages/routing/src/keymaps/capturePointer.ts:171 (capturePointer)
- scenario: During context-menu-only capture, release the right button outside a window target so its pointerup is lost. Bring the same mouse back and click with the left button. This new press replaces the recognizer's previous press but leaves its pointer ID marked secondary until the left release. Even without a new mouse press, a keyboard context-menu request while the stale secondary ID is present is swallowed with no captured spec.
- evidence: read
- severity: low
- fix:
- size: function
- cause: native context-menu filter uses stale secondary press bookkeeping
- confidence: sure

## A Ctrl or Meta leader disappears from the shortcut path
- where: packages/routing/src/keymaps/describeKeymap.ts:122 (leaderChipOf)
- scenario: On macOS, bind the only leader to explicit Control+G and an inner action to A. The leader is a working key binding, yet the action's menu shortcut is shown as bare A. The chip conversion drops required Ctrl and Meta, and the path code interprets that as having no keyboard leader.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/actionShortcuts.ts
- size: design
- cause: leader path requires a chip that cannot represent explicit Ctrl and Meta
- confidence: sure

## Editing one description can change the Escape row in every keymap
- where: packages/routing/src/keymaps/describeKeymap.ts:106 (describeKeymap)
- scenario: A consumer localizes the Close label by setting the first returned row's label, which the public mutable KeymapRow type permits. The next describeKeymap call for a different map returns that same modified label through the shared Escape row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared mutable row in each result
- confidence: sure

## Files read

packages/routing/src/keymaps/captureGesture.ts
packages/routing/src/keymaps/captureKey.ts
packages/routing/src/keymaps/capturePointer.ts
packages/routing/src/keymaps/captureSpec.ts
packages/routing/src/keymaps/createKeymapContribution.ts
packages/routing/src/keymaps/describeKeymap.ts
packages/routing/src/keymaps/index.ts
packages/routing/src/keymaps/keymapStack.ts
packages/routing/src/keymaps/useInnermostKeymap.ts
packages/routing/src/keymaps/useOpenKeymap.ts
<!-- done: 13 findings, files read: 10 -->
