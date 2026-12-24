## Capture lets other listeners on the capture target act on the same event
- where: packages/routing/src/keymaps/captureSpec.ts:24 (take)
- scenario: A shortcut editor captures on window and another window capture listener registered after it handles the same shortcut. Capturing prevents default and stops traversal to other targets, but the later listener on window still runs.
- evidence: read
- severity: medium
- size: line
- cause: propagation is stopped only between event targets
- confidence: sure

## Capture suppresses browser Back and Forward presses
- where: packages/routing/src/keymaps/capturePointer.ts:164 (capturePointer)
- scenario: Press the mouse Back button while recording a pointer gesture. The press is canceled and stopped before pressButtonOf rejects it, and the trailing auxclick is also canceled. Browser navigation should retain these buttons as the dispatcher does.
- evidence: read
- severity: medium
- size: function
- cause: events are taken before checking button ownership
- confidence: sure

## A second pointer crossing the drag threshold erases the first pointer's drag
- where: packages/routing/src/keymaps/capturePointer.ts:119 (capturePointer)
- scenario: On a touchscreen laptop, move a held finger beyond the drag threshold, then move a pressed mouse beyond the threshold and lift the finger first. Its completed drag is ignored because the mouse overwrote dragPress. The recognizer tracks both presses independently because the mouse is outside its touch episode.
- evidence: read
- severity: medium
- size: function
- cause: a single drag slot for multiple live pointers
- confidence: sure

## A lost pointer leaves the release guard installed on the target
- where: packages/routing/src/keymaps/capturePointer.ts:25 (guardRelease)
- scenario: Abort a capture while a mouse button is held, then release it outside the browser while another window has focus. If the target misses release, the guard stays installed until a fresh pointerdown and suppresses keyboard-generated clicks in the meantime.
- evidence: read
- severity: medium
- size: function
- cause: guard cleanup depends on another pointer event
- confidence: likely

## Autorepeat of the captured key reaches the page
- where: packages/routing/src/keymaps/captureGesture.ts:75 (done)
- scenario: Record a shortcut and keep its key down long enough to repeat. The first keydown settles capture and removes the listener, so repeats can type into the focused control or run the existing shortcut while the user is still holding the key they recorded.
- evidence: read
- severity: medium
- size: function
- cause: cleanup tracks held pointers only
- confidence: sure

## A fresh press can complete a drag whose release was lost
- where: packages/routing/src/keymaps/capturePointer.ts:175 (capturePointer)
- scenario: Cross the drag threshold with a mouse, lose the release while the browser lacks focus, and return for a stationary click with the same pointer ID. The recognizer cancels its old press when the new one starts, but capture retains the old drag and can return it on the new release.
- evidence: read
- severity: medium
- size: function
- cause: recognizer cancellation leaves capture drag state behind
- confidence: sure

## Escape validation accepts bindings the dispatcher reserves for closing
- where: packages/routing/src/keymaps/createKeymapContribution.ts:49 (isPlainEscape)
- scenario: Declare a keymap binding with a key spec named Esc or escape, or give a key spec code Escape. The matcher recognizes plain Escape for those specs, but contribution creation accepts them because it checks only the exact spelling Escape in key. The keymap closes before the action can run.
- evidence: read
- severity: medium
- size: function
- cause: validation uses literal names instead of matching semantics
- confidence: sure

## The hint omits alternate keycaps for the same binding
- where: packages/routing/src/keymaps/describeKeymap.ts:111 (describeKeymap)
- scenario: Bind Clear to a single spec with key ['Delete', 'Backspace'], as in the keymapShortcuts example. The menu lists both keycaps, but the open hint shows only Delete, hiding the key available on keyboards with Backspace.
- evidence: read
- severity: medium
- size: function
- cause: hint selects only the first shortcut projection
- confidence: sure

## Disabling a keymap's leader leaves its inner keys advertised as direct shortcuts
- where: packages/routing/src/keymaps/describeKeymap.ts:129 (throughLeader)
- scenario: Rebind the only Loupe leader to null through a binding override. The menu shortcut for a Loupe-only action becomes a bare 2, even though pressing 2 with the keymap closed cannot reach that action. The user has removed the shortcut path.
- evidence: read
- severity: medium
- size: function
- cause: missing reachable leader is represented by a direct chip
- confidence: sure

## Pointer-only capture swallows keyboard activation without recording it
- where: packages/routing/src/keymaps/capturePointer.ts:203 (capturePointer)
- scenario: Start drag-only capture and press Enter on a focused button. Keydown is left alone, but the browser-generated click is canceled and stopped by the trailing-event listener even though there was no captured pointer press. The button fails to activate and capture keeps waiting.
- evidence: read
- severity: medium
- size: function
- cause: trailing events are taken without checking for a captured press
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

<!-- done: 10 findings, files read: 10 -->
