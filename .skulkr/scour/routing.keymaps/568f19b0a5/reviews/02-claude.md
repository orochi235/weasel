# routing.keymaps findings

## A secondary-button drag can never be captured on macOS or Linux: the browser's press-time `contextmenu` settles the capture first
- where: packages/routing/src/keymaps/capturePointer.ts:166 (capturePointer, TRAILING listener)
- scenario: `captureGesture(el)` with the default kinds (which include `drag` and `contextMenu`) on macOS or Linux; the user presses the right button to record a right-drag (orbit, pan). On these platforms the browser fires `contextmenu` right after `mousedown`, before any movement, so the TRAILING listener calls `done(specOf('contextMenu', …))` and the capture resolves `{ kind: 'contextMenu' }` while the button is still down. The docstring promises "a middle or secondary drag keeps its `button`", and on Windows (where `contextmenu` follows `mouseup`) it does. The recognizer already dispatches `contextmenu` itself on the release of a secondary press that never crossed the drag threshold (pointerRecognizer.ts:281), so the DOM event is redundant whenever the recognizer holds a secondary press.
- evidence: read (capturePointer.ts:163-168, pointerRecognizer.ts:265-288); press-time contextmenu on macOS/Linux is browser behavior
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: line
- cause: DOM contextmenu taken as the gesture while the recognizer still holds the press
- confidence: likely

## A click held back for a double click is dropped when a drag or right-click follows inside the window
- where: packages/routing/src/keymaps/capturePointer.ts:142 (capturePointer, pointerup handler) and :166 (contextmenu listener)
- scenario: default kinds (`click` and `doubleClick` both on). The user clicks once (the click goes into `pendingClick`, with the double-click timer running), then within `doubleClickMs` presses again and drags, or right-clicks. The pointerup handler calls `done(drag spec)` (or the contextmenu path calls `done(contextMenu)`), so the capture resolves to the second gesture and the click that came first is lost. A keystroke in the same window settles on the pending click instead (`capture?.flush()` in captureGesture.ts:69), so the two paths answer "what came first" differently. The drag/contextmenu paths should flush the pending click first, as the key path does.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: function
- cause: only the key path flushes pendingClick
- confidence: sure

## A dead key is captured as the literal key `'Dead'`
- where: packages/routing/src/keymaps/captureGesture.ts:66 (captureGesture, keydown listener)
- scenario: on a German layout `^` and `´`, and on US-International `` ` `` `'` `"` `~` `^`, are dead keys: keydown reports `key: 'Dead'`. Capture is told apart from a bare modifier only by `MODIFIER_KEYS`, so it resolves `{ kind: 'key', key: 'Dead' }`. That binding then matches every dead key on the layout, and its chip draws "Dead". The same applies to `key: 'Process'` / `isComposing` keydowns while an IME is composing. These should be waited past, like a bare modifier (or read by `code`).
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/captureGesture.ts
- size: line
- cause: non-character key values not filtered
- confidence: likely

## An autorepeat keydown from a key held before the capture started is captured
- where: packages/routing/src/keymaps/captureGesture.ts:66 (captureGesture, keydown listener)
- scenario: a binding editor's "Record" button is activated with Enter (a button fires `click` on Enter's keydown), and that click starts `captureKey`. If Enter is still held past the autorepeat delay, the next keydown (`repeat: true`) is taken as the captured key, so the binding becomes Enter without the user pressing anything new. `k.repeat` is never checked, so a keydown whose press predates the capture counts as the capture's.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/captureGesture.ts
- size: line
- cause: repeat keydown not ignored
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

<!-- done: 4 findings, files read: 10 -->
