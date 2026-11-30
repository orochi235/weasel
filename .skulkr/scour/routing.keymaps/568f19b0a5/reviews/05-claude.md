## With the default kinds, a secondary (right-button) drag can never be captured on macOS or Linux
- where: packages/routing/src/keymaps/capturePointer.ts:162 (capturePointer, TRAILING listener)
- scenario: `captureGesture(el)` with default kinds (`contextMenu` and `drag` both listed) on macOS or Linux, where the browser fires the DOM `contextmenu` at mousedown. The user right-button drags to bind a secondary drag. The DOM `contextmenu` arrives at the press and the TRAILING listener calls `done(contextMenu)` straight away, so the drag is never seen. The doc promises "a middle or secondary drag keeps its `button`", and it should be captured as `{ kind: 'drag', button: 'secondary' }`. The recognizer already dispatches its own `contextmenu` for a secondary press released without crossing the threshold (pointerRecognizer.ts:281), so the DOM event only needs taking, not settling on. The one case the DOM event still has to settle is a `contextmenu` with no pointer press of ours behind it (the keyboard menu key, a touch long-press the recognizer did not see).
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: line
- cause: DOM contextmenu settles before recognizer decides
- confidence: likely

## A captured Option/Alt shortcut on macOS records the composed character or `Dead`, not the key
- where: packages/routing/src/keymaps/captureGesture.ts:73 (captureGesture keydown)
- scenario: on macOS the user presses Option+A to bind it. `k.key` is `'å'`, so the capture resolves `{ kind: 'key', key: 'å', mods: { alt: true } }` with no `code`. Chips and hints then read "⌥å", and the binding stops matching on another layout. For Option+E/U/I/N/` the key is `'Dead'`, so the binding fires for every dead key, under any modifier set that matches. It should carry `code: k.code`, which `KeySpec.code` exists for ("holds on that key whatever a layout or a held modifier makes it type"), and name the key by its unmodified character where the modifier composed it.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/captureGesture.ts
- size: function
- cause: spec built from `e.key` alone, no `code`
- confidence: likely

## The keymap hint drops a binding's qualifiers, so different bindings show as identical rows
- where: packages/routing/src/keymaps/describeKeymap.ts:58 (gestureWords)
- scenario: a keymap binds `{ kind: 'drag' }` to pan and `{ kind: 'drag', button: 'secondary' }` to zoom, or binds `{ kind: 'wheel', direction: 'up' }` and `direction: 'down'` to two actions. `describeKeymap` renders both as "Drag" (or both as "Scroll") because only `kind` and `mods` are read. Each row should name its button or direction, the way `captureGesture` keeps `button` on a drag it captures.
- evidence: read
- severity: low
- size: function
- cause: words built from kind and mods only
- confidence: sure

## A `keyHeld` override of a keymap leader is not read as its `key` form
- where: packages/routing/src/keymaps/createKeymapContribution.ts:42 (leaderBindings)
- scenario: `leader` is documented as "a `keyHeld` spec is read as its `key` form". `leaderBindings` converts only the def's own specs. A binding override written for the leader binding id (`keymap.<id>.leader`), for example from `captureKey({ held: true })`, replaces the spec after the conversion has already run (ActionsProvider `overrideActionBindings` and `keymapShortcuts`' `overriddenBindings`). The leader then binds a real `keyHeld` and opens only after the hold delay, not on keydown. The conversion should apply after overrides too.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/createKeymapContribution.ts, packages/routing/src/keymaps/describeKeymap.ts
- size: function
- cause: normalization applied before overrides
- confidence: likely

## A drag on one touch pointer is reported on another pointer's release
- where: packages/routing/src/keymaps/capturePointer.ts:145 (capturePointer, pointerup)
- scenario: `dragPress` is one slot shared by every pointer. Finger 1 drags past the threshold (`dragPress` is set from finger 1's press), then finger 2 taps. Finger 2's `pointerup` takes `dragPress` and resolves the drag while finger 1 is still mid-drag, and finger 1's own release then reports nothing. It should be keyed by `pointerId`.
- evidence: read
- severity: low
- size: function
- cause: per-pointer state held in one slot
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
