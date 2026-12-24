## Capture leaves other listeners on the same target able to act on the captured event
- where: packages/routing/src/keymaps/captureSpec.ts:24 (take)
- scenario: Capture a shortcut on window while the host also listens for shortcuts on window. stopPropagation leaves listeners on that same target eligible to run, so the captured key can still invoke a host shortcut.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: propagation stopped only between targets
- confidence: sure

## Escape can pass through capture and run the host's cancel action
- where: packages/routing/src/keymaps/captureGesture.ts:94 (captureGesture)
- scenario: In default capture, click once and press plain Escape before the double-click timeout. The pending click resolves the recording and the key listener returns without taking Escape, so Escape can also close the host dialog. The capture API says Escape resolves null and the pointer-window documentation explicitly includes Escape.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pending click checked before Escape
- confidence: sure

## Losing pointer capture can leave trailing events blocked indefinitely
- where: packages/routing/src/keymaps/capturePointer.ts:25 (guardRelease)
- scenario: Start recording on an element, press the mouse, let another element take pointer capture, and then settle the recording with a key while the button is held. The release goes to the other element and the guard stays installed on the original element. Keyboard-activated clicks and context menus on that element remain blocked until a pointerdown reaches it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no lost-capture recovery in capture or release guard
- confidence: sure

## A second pointer crossing the drag threshold erases the first drag
- where: packages/routing/src/keymaps/capturePointer.ts:126 (capturePointer)
- scenario: Record a drag on a pen-and-touch display. Move a pressed pen past the threshold, then move a finger past it while the pen stays down. The recognizer can buffer those presses independently. Lift the pen first and the recording ignores its completed drag because the only stored drag press belongs to the finger.
- evidence: read
- severity: low
- fix:
- size: function
- cause: single drag press shared across pointer IDs
- confidence: sure

## Capture cancels browser navigation buttons it does not recognize
- where: packages/routing/src/keymaps/capturePointer.ts:166 (capturePointer)
- scenario: While recording a drag, press a mouse Back or Forward button. The pointerdown is canceled before the dispatcher button policy identifies it as browser-owned, and any trailing auxclick on the target is unconditionally canceled too. The browser-owned press should be passed through.
- evidence: read
- severity: low
- fix:
- size: function
- cause: events taken before button ownership is checked
- confidence: sure

## Mixed Escape and ordinary key aliases can prevent a keymap from installing
- where: packages/routing/src/keymaps/createKeymapContribution.ts:49 (isPlainEscape)
- scenario: Bind a keymap action to either optional Shift+Escape or Shift+Backspace by using the key array and optional modifiers. The factory rejects the complete binding because it includes Escape, even though the dispatcher reserves only plain Escape and can route the shifted inputs. A configuration with optional modifiers cannot keep its valid alternatives.
- evidence: read
- severity: low
- fix:
- size: design
- cause: declaration rejected if any alias can match reserved Escape
- confidence: likely

## Keymap hints omit distinct keys that the shortcut list displays
- where: packages/routing/src/keymaps/describeKeymap.ts:111 (describeKeymap)
- scenario: Bind Delete and Backspace to the same action using a single key array. keymapShortcuts shows both keycaps, but the open keymap hint shows only Delete, even though Backspace runs the same action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first shortcut projection used for a multi-key binding
- confidence: sure

## Keymap chips can name a leader removed by action registration
- where: packages/routing/src/keymaps/describeKeymap.ts:122 (leaderChipOf)
- scenario: Override a keymap leader with a key route that uses the owner channel &, then request its action's keymap shortcuts. Action registration filters out that override because a hotkey action has no owner, while leaderChipOf still displays it as the key that opens the keymap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shortcut projection skips action-side override validation
- confidence: sure

## A queued close can pop a level opened later in the same input
- where: packages/routing/src/keymaps/keymapStack.ts:158 (closeInnermost)
- scenario: With A open, batch a closeInnermost followed by a push of B. At batch end the pending close pops B and leaves A open. The deferred close should apply to the level that was innermost when it was requested.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deferred close resolves its target at execution time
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
