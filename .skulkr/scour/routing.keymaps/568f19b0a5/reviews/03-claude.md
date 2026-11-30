## A secondary-button drag can never be captured on macOS or Linux while `contextMenu` is a kind (the default)
- where: packages/routing/src/keymaps/capturePointer.ts:159 (capturePointer, TRAILING listener)
- scenario: `captureGesture(el)` with default kinds (`drag` and `contextMenu` both listed); on macOS or Linux the user presses the right button and drags. Those platforms fire the DOM `contextmenu` event at the press, not the release, so the TRAILING listener resolves `{ kind: 'contextMenu' }` before the pointer moves; the drag (`{ kind: 'drag', button: 'secondary' }`, which the doc promises) is never reached. On Windows `contextmenu` follows the release, so the same input captures a drag there. The recognizer already dispatches its own `contextmenu` on a secondary release that never crossed the drag threshold (pointerRecognizer.ts:281), so the DOM event is not needed to capture a right-click; it should only be taken, not settled on, while a secondary press is held.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: line
- cause: DOM contextmenu settles regardless of held press
- confidence: likely

## A captured key is written as the raw `KeyboardEvent.key`, not as the dispatcher reads it, so Option chords on a Mac capture `Dead` or `å`
- where: packages/routing/src/keymaps/captureGesture.ts:72 (captureGesture, keydown listener)
- scenario: on a US Mac the user presses Option+E (or Option+U/I/N/`), a dead key: `e.key` is `'Dead'`, so the capture resolves `{ kind: 'key', key: 'Dead', mods: { alt: true } }`. That binding matches every Option dead key alike and its chip reads "Dead". Option+A captures `key: 'å'`, which works only on that layout, and Ctrl+я on a Russian layout captures `'я'`, which no longer matches once the user switches to a Latin layout. The matcher reads a chord's key through `chordKey` (gestures `ui/keyLetter.ts`: Option+Z and a dead key read as `Z`, Ctrl+я as `Z`), so capture and matching answer "what key is this" two different ways. Capture should write `chordKey(k)`.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/captureGesture.ts
- size: line
- cause: capture bypasses chordKey
- confidence: sure

## A keystroke typed into an IME composition is captured as the key `Process`
- where: packages/routing/src/keymaps/captureGesture.ts:66 (captureGesture, keydown listener)
- scenario: a user with a Japanese, Chinese or Korean input method active presses a letter to rebind a key: the keydown arrives with `key: 'Process'` (`isComposing`/keyCode 229), and the capture resolves `{ kind: 'key', key: 'Process' }` and `preventDefault`s it, leaving the composition half-open. Composition keydowns should be waited past as bare modifiers are.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/captureGesture.ts
- size: line
- cause: no isComposing/Process check
- confidence: likely

## `describeKeymap` names a middle- or right-button drag just "Drag"
- where: packages/routing/src/keymaps/describeKeymap.ts:58 (gestureWords)
- scenario: a keymap binds `{ kind: 'drag' }` to one action and `{ kind: 'drag', button: 'middle' }` (the shape `captureGesture` produces for a middle drag) to another: the hint lists two rows both reading "Drag", with nothing telling them apart. `DragSpec.button` is never read.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/describeKeymap.ts
- size: line
- cause: button ignored in gesture words
- confidence: sure

## A held level is not counted as used by the input that opens a level above it, so releasing its leader leaves it open
- where: packages/routing/src/keymaps/keymapStack.ts:118 (settle)
- scenario: keymap H is open, held by its leader; while holding, the user presses a key that opens keymap T (a binding naming T's leader, or T's hotkey leader cascading through H). `settle` returns early because T was opened in this input, so `markUsed` never runs and H's `usedWhileHeld` stays false, though that key was input H was held for. The user lets go of H's leader: `release` turns H into a tapped level that stays open for one more input instead of closing it. The exemption should cover only closing, not the used mark on held levels below the new one.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/keymapStack.ts
- size: line
- cause: early return skips markUsed
- confidence: likely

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

<!-- done: 5 findings, files read: 10 -->
