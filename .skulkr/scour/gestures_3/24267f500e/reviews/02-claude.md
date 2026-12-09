## isInControlWithin misses a `<label>` wrapping a control, so a click on the label's text goes to the host and toggles the control too
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: a list row (host) holding `<label><input type="checkbox"> Visible</label>`; pressing the word "Visible" targets the label, `closest(CONTROL_SELECTOR)` finds nothing (label isn't listed) → `false`, so the row's press/click handler runs (selects/drags the row) while the browser's label activation also toggles the checkbox. It should be treated as being inside the control, like a press on the checkbox itself.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/controlTarget.ts
- size: line
- cause: selector omits `label` (labelable activation)
- confidence: likely

## CONTROL_SELECTOR leaves out ARIA widgets that own their own keys and presses (slider, spinbutton, combobox, textbox, searchbox)
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: a custom `<div role="slider" tabindex="0">` or `role="spinbutton"` inside a canvas or list host; arrow keys or a press on it hit `isInControlWithin` → `false`, so the host's key and press handlers take the arrows or the drag that the slider handles itself. Those roles are in the same "handles its own press and keys" class as `switch`, `tab` and `option`, which are listed.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/controlTarget.ts
- size: line
- cause: incomplete role list
- confidence: likely

## formatShortcut treats `shift: 'optional'` as unset only on the key, not on leader steps
- where: packages/gestures/src/ui/formatShortcut.ts:69 (formatShortcut)
- scenario: `formatShortcut({ key: '2', leader: [{ label: 'Loupe', shortcut: { key: 'l', shift: 'optional' } }] })`. The `shift: b.shift === true` rewrite touches only `b`, so the leader's shortcut reaches `keyLegendsFromShortcut` with `'optional'` and is drawn with an optional-shift chip in the joined string. The doc says `'optional'` is treated as falsy, which holds for the key but not for its leaders.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/formatShortcut.ts
- size: line
- cause: normalization applied to the outer shortcut only
- confidence: sure

## fixedSeat stops walking ancestors at a shadow root, missing a containing block in the light DOM
- where: packages/gestures/src/ui/fixedSeat.ts:70 (fixedSeat)
- scenario: a drag ghost's `from` sits inside a shadow root whose host is under a `transform: scale(0.8)` stage. `el.parentElement` returns null at the shadow root's top element, so the loop never reaches the transformed light-DOM ancestor. `fixedSeat` returns `left: 0, top: 0, scale 1`, and the ghost lands offset and at the wrong size. `nearestPortalHost`'s `closest` doesn't cross the shadow boundary either, so it misses a themed host outside the shadow root.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: parentElement walk does not cross shadow boundaries
- confidence: likely

## clientScaleOf reads a real scale as 1 on small elements
- where: packages/gestures/src/ui/clientScale.ts:11 (axisScale)
- scenario: a 10 px-wide element under `scale(1.04)` has a client width of 10.4. The difference (0.4) is under the fixed 0.5 px rounding tolerance, so the scale reads as 1, a 4% error in any client-to-layout conversion on that element (such as fixedSeat with a small containing block). The tolerance is absolute, so the error it allows grows as elements get smaller.
- evidence: read
- severity: low
- size: line
- cause: absolute px tolerance instead of one relative to the rounding of offsetWidth
- confidence: sure

## mimeMatchesGlob fails an exact glob against a MIME with parameters
- where: packages/gestures/src/ui/ingestTypes.ts:11 (mimeMatchesGlob)
- scenario: a pasted item typed `text/plain;charset=utf-8` against a `paste` spec with `types: ['text/plain']`. `m === g` is false, so the content is rejected. A glob like `text/*` would pass it.
- evidence: read
- severity: low
- size: line
- cause: parameters not stripped before an exact compare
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
