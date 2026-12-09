## isInControlWithin misses a press on a `<label>`, so a host swallows clicks meant for the checkbox or radio it wraps
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: a list row (the host) holds `<label><input type=checkbox class=visually-hidden/><span>Done</span></label>`, as React Aria's Checkbox/Switch renders it. Pressing the visible span gives target = span; `span.closest(CONTROL_SELECTOR)` finds nothing, because the input is a sibling, not an ancestor. So `isInControlWithin` returns false, the host handles the press/click as its own (selecting the row, preventDefault), and the checkbox either toggles along with a row action or never toggles. Expected: a label (at least one with a `control` or that contains an input) counts as a control.
- evidence: read
- severity: medium
- size: line
- cause: selector lists the input but not the label that activates it
- confidence: likely

## CONTROL_SELECTOR leaves out ARIA widgets that own their keys and drags: slider, spinbutton, textbox, searchbox, combobox
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: a custom `<div role="slider" tabindex=0>` (or `role="spinbutton"`, `role="combobox"`, `role="textbox"`) inside a canvas or list host. Arrow keys and drags on it reach the host's handlers, because `closest` finds no control, so the host pans, nudges or reorders instead of the widget adjusting its value. The selector already lists button-like roles (`switch`, `tab`, `option`, `menuitem*`); the value-editing roles that handle their own press and keys are missing.
- evidence: read
- severity: medium
- size: line
- cause: incomplete role list
- confidence: likely

## fixedSeat stops at a shadow root, so a transformed ancestor outside the shadow tree is never found
- where: packages/gestures/src/ui/fixedSeat.ts:70 (fixedSeat)
- scenario: the portal host sits inside a web component's shadow root, and a light-DOM ancestor of that component has `transform: scale(0.8)`. The `el.parentElement` walk returns null at the shadow root, so the transformed ancestor is never checked and the seat comes back as `{left: 0, top: 0, scale: 1}`. A drag ghost placed from it lands offset and at the wrong size. The walk should step from a ShadowRoot to its `host` (`el.parentElement ?? (el.parentNode as ShadowRoot | null)?.host`). `nearestPortalHost`'s `closest` has the same boundary.
- evidence: read
- severity: low
- size: function
- cause: walk uses parentElement only
- confidence: likely

## fixedSeat ignores ancestor CSS `zoom`, reporting scale 1 for a ghost drawn zoomed
- where: packages/gestures/src/ui/fixedSeat.ts:83 (fixedSeat)
- scenario: an ancestor stage uses `zoom: 2`, which is standardized and shipping in Chromium and Firefox, and no ancestor creates a fixed containing block. The loop finds nothing and returns `scale {1,1}`. A fixed descendant of a zoomed element has its `left`/`top` multiplied by the zoom, so a ghost placed at `clientX - left` lands at twice the intended offset. `clientScaleOf` would detect the zoom if it were read on the host, but the fallback path never calls it.
- evidence: read
- severity: low
- size: function
- cause: scale computed only on the containing-block path
- confidence: likely

## clientScaleOf reads scale 1 on an axis whose layout size is 0, even when the other axis shows the element is scaled
- where: packages/gestures/src/ui/clientScale.ts:10 (axisScale)
- fix: packages/gestures/src/ui/clientScale.ts, packages/gestures/src/ui/fixedSeat.ts
- scenario: fixedSeat's containing block is a `transform: scale(2)` wrapper whose only children are absolutely positioned, so its height is 0 (offsetHeight 0, rect height 0) and its width is 400 (rect width 800). `clientScaleOf` returns `{x: 2, y: 1}`, so the drag ghost's vertical placement is divided by 1 instead of 2 and it drifts away from the pointer vertically. For a uniform scale, the known axis should stand in for the unknown one.
- evidence: read
- severity: low
- size: line
- cause: no fallback to the other axis
- confidence: likely

## formatShortcut normalizes `shift: 'optional'` only on the key, not on its leaders' shortcuts
- where: packages/gestures/src/ui/formatShortcut.ts:69 (formatShortcut)
- scenario: this is latent, because formatShortcut writes only each leader's label (see the `leader.map` at line 71), not its keys. formatShortcutParts with `shift: 'optional'` on a leader's shortcut does produce an optional shift chip, and the doc says formatShortcut treats 'optional' as falsy. Only the top-level `b` is rewritten (`shift: b.shift === true`), so the two paths disagree on the leaders if formatShortcut ever draws leader keys. Low until then.
- evidence: read
- severity: low
- size: line
- cause: normalization applied to top level only
- confidence: likely

## Files read
packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts
packages/gestures/src/ui/bodyClassification.ts
packages/gestures/src/ui/clientScale.ts
packages/gestures/src/ui/controlTarget.ts
packages/gestures/src/ui/domNode.ts
packages/gestures/src/ui/dragThreshold.ts
packages/gestures/src/ui/fixedSeat.ts
packages/gestures/src/ui/formatShortcut.ts
packages/gestures/src/ui/heldPointers.ts
packages/gestures/src/ui/historyKey.ts
packages/gestures/src/ui/ingestTypes.ts

<!-- done: 6 findings, files read: 14 -->
