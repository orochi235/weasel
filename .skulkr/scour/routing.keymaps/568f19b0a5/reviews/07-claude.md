## With the default kinds, a secondary-button drag is captured as a context menu on macOS and Linux
- where: packages/routing/src/keymaps/capturePointer.ts:162 (capturePointer, TRAILING listener)
- scenario: `captureGesture(el)` with default kinds (`drag` and `contextMenu` both listed); the user right-button-drags. On macOS and Linux the browser fires `contextmenu` at mousedown, right after `pointerdown`. The TRAILING listener resolves `{ kind: 'contextMenu' }` before any move, so the drag `{ kind: 'drag', button: 'secondary' }` that the doc promises ("a middle or secondary drag keeps its button") can't be captured. On Windows `contextmenu` follows the release, so the same gesture is captured as a drag there, and the two platforms disagree. A secondary press should settle as `contextMenu` only once it ends without crossing the drag threshold: the recognizer already sends `contextmenu` from `release` for a buffered secondary press. The DOM `contextmenu` should only be taken, not settle on, while a secondary press is held.
- evidence: read (capturePointer.ts:159-164; pointerRecognizer.ts:281 dispatches contextmenu on an unmoved secondary release)
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: function
- cause: DOM contextmenu settles the capture while a press is still undecided
- confidence: likely

## describeKeymap describes a middle or secondary drag the same as a primary drag, and wheel-up the same as wheel-down
- where: packages/routing/src/keymaps/describeKeymap.ts:62 (gestureWords)
- scenario: a keymap binds `{ kind: 'drag' }` to pan and `{ kind: 'drag', button: 'middle' }` to orbit, which is the spec `captureGesture` itself produces for a middle drag. `describeKeymap` gives both rows the gesture word "Drag", so the hint lists two different actions under the same gesture. The same thing happens with `{ kind: 'wheel', direction: 'up' }` and `'down'`, which both read "Scroll". `GESTURE_WORDS` is keyed by kind alone, and the spec's `button` / `direction` is never read.
- evidence: read
- severity: low
- size: function
- cause: words keyed by kind only, distinguishing fields dropped
- confidence: sure

## A second, separate click during the double-click wait replaces the first click instead of settling on it
- where: packages/routing/src/keymaps/capturePointer.ts:95 (capturePointer, `recognized` case 'click')
- scenario: kinds include `click` and `doubleClick`. The user clicks, then clicks again within `doubleClickMs` but farther than `doubleClickPx` away, perhaps holding Shift the second time. The recognizer composes no double click, so the second click means the first was a plain click. Instead, the code cancels the first click's timer, holds the second click as pending, and waits another full window. The capture resolves to the second click's spec (with Shift), not the first gesture the user made. A click that arrives while one is pending and does not compose into a double click should settle on the pending click.
- evidence: read (click.ts composeClick dispatches the click before deciding `follows`)
- severity: low
- size: line
- cause: pending click overwritten rather than flushed
- confidence: likely

## One `dragPress` slot is shared by every pointer, so a second pointer's release or cancel settles or loses the first pointer's drag
- where: packages/routing/src/keymaps/capturePointer.ts:146 (capturePointer, pointerup and pointercancel handlers)
- scenario: pen or touch with two contacts. Pointer A crosses the drag threshold, so `dragPress` = A's press. Pointer B (a resting finger or palm) lifts first. The `pointerup` handler for B takes `dragPress` and resolves a drag spec with A's modifiers while A is still held. If B is canceled instead, `dragPress = null` wipes A's drag, and A's release then captures nothing. The slot should be keyed by pointerId and read only on that pointer's own release or cancel.
- evidence: read
- severity: low
- size: function
- cause: per-gesture state not keyed by pointerId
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
