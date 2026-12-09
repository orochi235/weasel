## CONTROL_SELECTOR omits the widget roles that own their own drag and keys (slider, spinbutton, scrollbar, combobox, textbox, searchbox)
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: the repo's own custom sliders are `<div role="slider" tabIndex=0>` (ui `RangeEdgeHandle.tsx:112`, BandEditor seams, Along's clock thumb), and CommandPalette renders a non-input `role="combobox"`. Put a BandEditor inside a FloatingPanel (`useFloatingPlacement.ts:69` drags the panel unless `isInControlWithin`) or an ItemList/Tree row (`useRowInput.ts:92`, `treeRowPointer.ts:41`): pressing a seam is not "in a control", so the host also takes the press — the panel starts moving, or the row activates/selects — and a row's key handler can take the slider's arrow keys. Should: a `role="slider"` (and the other self-handling widget roles) counts as a control like `role="switch"` does.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/controlTarget.ts
- size: line
- cause: incomplete role list
- confidence: likely

## A `<label>` wrapping a control is not a control, so clicking its text both activates the host and toggles the control
- where: packages/gestures/src/ui/controlTarget.ts:17 (isInControlWithin)
- scenario: a list row holding `<label><input type="checkbox"> Visible</label>`; the user clicks the word "Visible". The pointerdown/click target is the `<label>`, `closest(CONTROL_SELECTOR)` finds nothing inside the row, so the row's press handler selects/activates the row; the browser then forwards the click to the checkbox, which toggles. Clicking the checkbox box itself does only the toggle. Should: a label associated with a control (`label` with a `control`) is treated as part of that control.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/controlTarget.ts
- size: line
- cause: label activation behavior not modeled
- confidence: likely

## `contenteditable` match is case-sensitive, so `contenteditable="TRUE"`/`"True"` editors are not controls
- where: packages/gestures/src/ui/controlTarget.ts:5 (CONTROL_SELECTOR)
- scenario: HTML's contenteditable keywords are ASCII case-insensitive, but `contenteditable` is not on the HTML list of attributes whose selector values match case-insensitively, so `[contenteditable="true"]` misses an element authored `contenteditable="True"` (editable in every browser). Pressing in that editor inside a host lets the host take the press and keys. Should: use `[contenteditable="true" i]` / `[contenteditable="plaintext-only" i]`, or check `isContentEditable`.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive attribute selector
- confidence: sure

## fixedSeat stops looking for the containing block at a shadow root
- where: packages/gestures/src/ui/fixedSeat.ts:70 (fixedSeat)
- scenario: a portal host (`[data-wzl-theme]`) inside a shadow root whose shadow host sits under a `transform: scale(2)` stage. The loop walks `el.parentElement`, which is null at the shadow root's top element, so the transformed light-DOM ancestor (which does contain the fixed ghost, containing blocks follow the flat tree) is never seen; the seat returns `left: 0, top: 0, scale: 1` and the drag ghost is drawn offset and at the wrong size. Should: step from a shadow root to its `host` (`getRootNode().host`) and keep walking.
- evidence: read
- severity: low
- size: line
- cause: DOM-tree walk where the flat tree applies
- confidence: likely

## clientScaleOf reads small scaled elements as unscaled
- where: packages/gestures/src/ui/clientScale.ts:11 (axisScale)
- scenario: the 0.5 px tolerance is absolute, not relative: a 9 px-wide element under a stage zoomed to 1.05 has client width 9.45, the difference 0.45 ≤ 0.5, so the scale reads 1 and every client→layout conversion through it (handleDrag's `clientScaleOf(el)`, `clientToCanvas`) is 5% off. Any element under ~10 px misses scales up to ~5%, one under 50 px up to ~1%. Should: the tolerance covers only `offsetWidth`'s rounding (≤ 0.5 px of layout), e.g. compare `|client/layout − 1|` against `0.5/layout`, or read the scale from a larger ancestor.
- evidence: read
- severity: low
- size: line
- cause: absolute rounding tolerance
- confidence: sure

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

<!-- done: 5 findings, files read: 14 -->
