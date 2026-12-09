## CONTROL_SELECTOR misses label and the widget roles that own their own keys and presses (slider, spinbutton, combobox, textbox, searchbox, scrollbar)
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: An ItemList or Tree row holds a custom `role="slider"` thumb (a div with no inner input) or a `role="combobox"`/`role="spinbutton"` widget. `useRowInput` (packages/ui/src/components/ItemList/useRowInput.ts:92) and `treeRowPointer` call `isInControlWithin`, which returns false, so the row takes the press (it selects or activates, or `useTreeDrag` starts a row drag) and the row's arrow-key handling takes the arrows the slider needs. A `<label>` wrapping or naming a checkbox in a row has the same problem: clicking the label toggles the checkbox and also activates the row. The function promises that "a host's press, click and keys never swallow its controls'". The same list drives `rowControls.ts`, so those widgets also keep their tab stop in roving rows.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/controlTarget.ts
- size: line
- cause: incomplete selector list
- confidence: likely

## fixedSeat and nearestPortalHost stop at a shadow root, so they miss a transformed ancestor or themed host outside it
- where: packages/gestures/src/ui/fixedSeat.ts:17 (nearestPortalHost), packages/gestures/src/ui/fixedSeat.ts:70 (fixedSeat)
- scenario: A drag ghost's `from` sits inside a shadow tree whose host is under a `transform: scale(2)` stage or a `[data-wzl-theme]` wrapper in the light DOM. `closest` and the `parentElement` walk both end at the ShadowRoot, so the theme falls back to `doc.body` and the loop finds no containing block. The seat comes back as `{left: 0, top: 0, scale: 1}`, but the ghost is laid out against the transformed ancestor, so it is drawn offset and at the wrong scale. The walk should cross shadow roots, from `getRootNode().host` upward.
- evidence: read
- severity: low
- size: function
- cause: ancestor walk does not cross shadow boundary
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

<!-- done: 2 findings, files read: 14 -->
