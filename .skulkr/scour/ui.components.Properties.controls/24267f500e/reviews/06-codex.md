## Pressing outside a property dialog never closes it
- where: packages/ui/src/components/Properties/DialogRow.tsx:107 (DialogRow)
- scenario: Open the cancelable Globs story and press the backdrop. Dialog defaults to nondismissable, so the row stays open and the draft survives, although the row promises to close through onCancel on an outside press.
- evidence: read
- severity: medium
- size: line
- cause: missing dismissable prop
- confidence: sure

## Resetting a curve already at its default emits a commit
- where: packages/ui/src/components/Properties/CurveField.tsx:103 (handleReset)
- scenario: Reset a curve, then press Reset again. The second click sends a new array with exactly the values already displayed, allowing a history consumer to record a second edit even though the edit protocol forbids commits for unchanged values.
- evidence: read
- severity: low
- size: function
- cause: unconditional reset commit
- confidence: sure

## Dragging one curve stop quantizes untouched stops
- where: packages/ui/src/components/Properties/CurveField.tsx:81 (snapped)
- scenario: Reset to [0, 0.15, 0.5, 0.5, 1, 1] on a 0–1 curve with step 0.1, then drag the middle stop. The left endpoint's 0.15 moves to 0.2 even though the user edited only the middle stop and Reset intentionally restored the exact default.
- evidence: read
- severity: medium
- size: function
- cause: quantizing the entire curve on each edit
- confidence: sure

## Canceling a curve drag can leave a rounded value in caller state
- where: packages/ui/src/components/Properties/CurveField.tsx:90 (handleInput)
- scenario: Start with an exact default y of 0.15 and step 0.1, with onInput writing previews into caller state. Drag and press Escape. The editor sends the original points back through handleInput, which rounds 0.15 to 0.2 before the caller receives it. The caller closes the edit through onCancel with a different curve from the one it began with.
- evidence: read
- severity: medium
- size: function
- cause: applying the preview transformation to the cancellation putback
- confidence: sure

## A curve drag within one step can commit the starting value
- where: packages/ui/src/components/Properties/CurveField.tsx:91 (handleSettled)
- scenario: With step 0.1, drag a pinned endpoint from y = 0.5 to y = 0.52 in a commit-only field. The editor sees a changed point and settles it. The field rounds it back to 0.5 and still calls onChange even though the serialized curve is unchanged.
- evidence: read
- severity: low
- size: function
- cause: rounding after the editor decides whether to commit
- confidence: sure

## Typing a finite value into a slider can commit infinity
- where: packages/ui/src/components/Properties/NumberControls.tsx:143 (sliderBounds)
- scenario: Configure min = 0, max = 100, step = 1, endless = "max", and valueRange = { min: 0, max: 200 }. Typing 101 into the readout commits Infinity while typing 102 commits 102. The separate valueRange promises that a typed finite value past the track is kept within the value bounds.
- evidence: read
- severity: medium
- size: function
- cause: applying track sentinel conversion to typed values
- confidence: sure

## A bounded slider readout commits a key step that cannot move
- where: packages/ui/src/components/Properties/NumberControls.tsx:377 (EditableReadout)
- scenario: Set the gallery Opacity slider to 1, focus its numeric readout, and press ArrowUp. The next value clamps to 1 and typing.step sends onChange(1) because there is no typed draft, creating an edit callback each time the key repeats at the limit.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/useReadoutText.ts
- size: line
- cause: no unchanged-value guard for a step without dirty text
- confidence: sure

## A slider readout ignores the requested idle settling policy
- where: packages/ui/src/components/Properties/NumberControls.tsx:225 (SliderReadout)
- scenario: Pass settleWhenIdle={true} to a numeric property and enter a new value in the slider readout. Waiting leaves the draft pending until Enter, blur, or a step, while the same property's plain number control forwards the policy and commits while focus remains.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/useReadoutText.ts
- size: function
- cause: idle policy omitted from editable readout
- confidence: sure

## Canceling opacity editing rounds the original separate alpha
- where: packages/ui/src/components/Properties/ColorControls.tsx:47 (ColorControl)
- scenario: Use separate alpha 0.505 and let onAlphaInput update caller state. Drag opacity to 70% and cancel. ColorField previews the original encoded color to restore it, but the wrapper rounds its decoded alpha to 0.51, leaving the caller at 0.51 instead of 0.505 after Escape.
- evidence: read
- severity: medium
- size: function
- cause: lossy decoding on the cancellation path without retaining the original channel
- confidence: sure

## A property dialog trigger with a rich label and empty summary has no accessible name
- where: packages/ui/src/components/Properties/DialogRow.tsx:100 (DialogRow)
- scenario: Pass label={<strong>Globs</strong>} and summary="" for an empty list. The row draws Globs, but the trigger gets no aria-label because the label is a React element, its summary is empty, and the ellipsis is hidden from assistive technology.
- evidence: read
- severity: medium
- size: line
- cause: trigger naming accepts only string labels
- confidence: sure

## The property gallery requires horizontal scrolling below 320 pixels
- where: packages/ui/src/components/Properties/Properties.gallery.stories.module.css:9 (gallery)
- scenario: Open the gallery in a 300px-wide preview. The grid still demands a column at least 320px wide, so panel content extends outside the available area instead of collapsing to a single column that fits.
- evidence: read
- severity: low
- size: line
- cause: fixed minimum grid track width
- confidence: sure

## Clearing an enum can still display a selected option
- where: packages/ui/src/components/Properties/EnumControl.tsx:37 (EnumControl)
- scenario: Supply value="both", unset={true}, and the gallery's Mode options while keeping the effective fallback in value. The select, menu, toggle and radio all still show Both selected because the selection test checks mixed but ignores unset. The public unset prop promises no chosen value.
- evidence: read
- severity: medium
- size: line
- cause: selection calculation omits the unset flag
- confidence: sure

## Readout arrow keys can land on a stop the track rejects
- where: packages/ui/src/components/Properties/NumberControls.tsx:375 (EditableReadout)
- scenario: Use a 0–100 slider with valueRange max = 200, step = 10, stops = [105], and value = 100. ArrowUp in the readout writes 105 because it uses the raw stops. The track filters that stop out and draws no mark at 105. An out-of-track landmark should have no snapping effect in either control.
- evidence: read
- severity: low
- size: line
- cause: raw readout stops bypass track stop filtering
- confidence: sure

## Home and End use different bounds in the readout and the track
- where: packages/ui/src/components/Properties/NumberControls.tsx:373 (EditableReadout)
- scenario: Use the documented max=100 and valueRange min=-50 with a value of 20. Home on the track writes 0, whereas Home on the readout writes -50. With an open valueRange max, End on the track writes 100, but End on the readout never changes the value. The readout promises to step as the track would.
- evidence: read
- severity: low
- size: function
- cause: navigation uses value bounds in one control and track bounds in the other
- confidence: sure

## Files read

packages/ui/src/components/Properties/ColorControls.tsx
packages/ui/src/components/Properties/CurveField.module.css
packages/ui/src/components/Properties/CurveField.stories.tsx
packages/ui/src/components/Properties/CurveField.tsx
packages/ui/src/components/Properties/CurveMarks.tsx
packages/ui/src/components/Properties/DialogRow.stories.tsx
packages/ui/src/components/Properties/DialogRow.tsx
packages/ui/src/components/Properties/EnumControl.tsx
packages/ui/src/components/Properties/FontControls.tsx
packages/ui/src/components/Properties/NumberControls.tsx
packages/ui/src/components/Properties/Properties.gallery.stories.module.css
packages/ui/src/components/Properties/Properties.gallery.stories.tsx
packages/ui/src/components/Properties/Properties.metrics.stories.module.css

<!-- done: 14 findings, files read: 13 -->
