## Captured input still reaches listeners on the capture target
- where: packages/routing/src/keymaps/captureSpec.ts:24 (take)
- scenario: Capture Ctrl+S on window while another window capture listener registered later runs Save. stopPropagation leaves callbacks in the same listener phase on window running, so Save can run along with the capture. The captured chord should be consumed before those later handlers.
- evidence: read
- severity: medium
- size: line
- cause: propagation stopped only between targets
- confidence: sure

## Back and Forward pointer presses are consumed before being rejected
- where: packages/routing/src/keymaps/capturePointer.ts:166 (capturePointer)
- scenario: Press the mouse Back button while recording a drag. The listener prevents default and stops propagation before pressButtonOf rejects the button, blocking page handlers for the press even though the comment reserves Back and Forward for the browser. The rejected press should pass through.
- evidence: read
- severity: low
- size: line
- cause: event consumption precedes button filtering
- confidence: sure

## A release outside an element can leave its trailing-event guard installed indefinitely
- where: packages/routing/src/keymaps/capturePointer.ts:47 (guardRelease)
- scenario: Record on an element, press on it, settle with Escape, then have the editor hide the element while keeping it mounted. Pointer capture can be lost when the element is disconnected or otherwise loses capture, and an outside release then never reaches it. The guard has no lost-capture or bounded cleanup path and can still swallow a keyboard-generated click after the editor restores the element, until a new pointerdown reaches it.
- evidence: read
- severity: low
- size: function
- cause: release guard depends on local pointer events
- confidence: likely

## A replacement press inherits the missing press's secondary-button state
- where: packages/routing/src/keymaps/capturePointer.ts:171 (capturePointer)
- scenario: Lose a right-button release outside the window, then make a macOS Control-click with the same mouse while recording contextMenu. The recognizer replaces the old press on the reused pointer id, but secondary still contains that id. The native contextmenu is suppressed as if the new press were secondary, and the primary release cannot synthesize that menu.
- evidence: read
- severity: low
- size: line
- cause: secondary membership is only added on press
- confidence: sure

## The recorded key can repeat into the page before it is released
- where: packages/routing/src/keymaps/captureGesture.ts:74 (captureGesture)
- scenario: Record a binding by pressing and holding an arrow key. The initial keydown resolves capture and removes the key listener. Subsequent repeat keydowns can scroll or run the newly installed binding while the same physical press is still down. The captured press should remain consumed through release.
- evidence: read
- severity: medium
- size: function
- cause: keyboard capture ends on keydown without a release guard
- confidence: sure

## The keymap hint drops distinct alternative keys
- where: packages/routing/src/keymaps/describeKeymap.ts:111 (describeKeymap)
- scenario: Use the Delete/Backspace binding from describeKeymap.test.ts. The menu helper lists both shortcuts, and dispatch accepts either, but the open hint only lists Delete. The hint should expose both distinct keys. The held and explicit Ctrl/Meta display paths also select only their first key.
- evidence: read
- severity: low
- size: function
- cause: singular shortcut projection truncates key alternatives
- confidence: sure

## Touch gestures that run actions in a keymap are missing from its hint
- where: packages/routing/src/keymaps/describeKeymap.ts:31 (gestureWords)
- scenario: Put a two-finger tap binding in a touch keymap. routeThroughKeymap recognizes the dispatched multitouchtap as a stroke, but the hint omits the binding because the word table has no multiTouchTap entry. The hint should show the gesture and its required finger count.
- evidence: read
- severity: low
- size: function
- cause: missing word projection for touch gesture kinds
- confidence: sure

## Rebinding a keymap row to Escape advertises an action that cannot run
- where: packages/routing/src/keymaps/describeKeymap.ts:109 (describeKeymap)
- scenario: Apply { 'loupe#0': key('Escape') } to the Loupe example. The hint shows both Close and Zoom in on Escape, and the shortcut helpers also advertise Zoom in. Dispatch intercepts Escape before testing any keymap binding. Reject or omit the reserved override consistently with the declaration-time check.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts, packages/routing/src/keymaps/createKeymapContribution.ts
- size: design
- cause: reserved-key validation runs only on original declarations
- confidence: sure

## Queued closes can affect a replacement keymap after closeAll
- where: packages/routing/src/keymaps/keymapStack.ts:194 (drain)
- scenario: Two closes are queued within one batch. A subscriber reacting to the first close calls closeAll and opens a replacement map. closeAll clears pending but the second close lives in drain's already detached array, so it closes the replacement. Clearing the stack should invalidate closes queued against its previous state.
- evidence: read
- severity: low
- size: function
- cause: clearing the pending queue leaves the active drain intact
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

<!-- done: 9 findings, files read: 10 -->
