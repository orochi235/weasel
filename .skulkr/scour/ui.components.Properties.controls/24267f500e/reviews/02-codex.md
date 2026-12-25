## Pressing outside a property dialog leaves it open
- where: packages/ui/src/components/Properties/DialogRow.tsx:109 (DialogRow)
- scenario: Open the Cancelable story, edit the draft, and press the backdrop. The dialog stays open and the draft remains. The documented outside dismissal should close the dialog through onCancel, or through onDone for a live editor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: DialogRow omits Dialog's opt-in dismissable prop
- confidence: sure

## A disabled property dialog still offers an active Done button
- where: packages/ui/src/components/Properties/DialogRow.tsx:125 (DialogRow)
- scenario: Open a draft-editing dialog, change its draft, and have the caller set disabled before pressing Done. The default footer still calls onDone and commits the draft even though the body is held against further edits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the disabled scope surrounds only the body and the commit path is unguarded
- confidence: sure

## A dialog trigger with a formatted row label is named only by its value
- where: packages/ui/src/components/Properties/DialogRow.tsx:72 (DialogRow)
- scenario: Render two rows with labels such as <strong>Include</strong> and <strong>Exclude</strong>, both with summary “None”. The grouped layout does not label either button and both buttons have the accessible name “None”, so the focused controls cannot be distinguished by name.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trigger naming only handles string labels
- confidence: sure

## Enabling opacity turns valid CSS colors black
- where: packages/ui/src/components/Properties/ColorControls.tsx:18 (splitAlpha)
- scenario: Supply value="rgba(255, 0, 0, 0.5)" and alpha={true}. ColorField can display this as translucent red, but ColorControl sends opaque black. The same value works with the opacity control hidden.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: the wrapper only expands hex while the underlying field parses CSS colors
- confidence: sure

## Canceling an opacity drag rounds away the original separate alpha
- where: packages/ui/src/components/Properties/ColorControls.tsx:46 (ColorControl)
- scenario: Use separate alpha of 0.375 and write onAlphaInput back to state. Drag opacity to 60% and press Escape. ColorField restores the starting hex, but the wrapper decodes it to 0.38 and writes that, leaving the setting changed after cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the cancel restore passes through the same percent rounding as live input
- confidence: sure

## Dragging one curve point also changes untouched off-grid points
- where: packages/ui/src/components/Properties/CurveField.tsx:80 (CurveField)
- scenario: Reset to the defaults in the CurveField test, with an endpoint at 0.25 and step 0.3. Drag the other endpoint. The untouched endpoint moves from 0.25 to 0.3 in the emitted curve even though Reset deliberately preserves the exact default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag translation snaps every point in the returned array
- confidence: sure

## An unset enum can still appear to have a selected value
- where: packages/ui/src/components/Properties/EnumControl.tsx:37 (EnumControl)
- scenario: Pass unset with value="left" and a Left option. The enum renders Left as selected in all four styles instead of showing the unset state. The equivalent number and font controls ignore the fallback value while unset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selected-option detection checks mixed and ignores unset
- confidence: sure

## Typing a finite number near an endless stop can store infinity
- where: packages/ui/src/components/Properties/NumberControls.tsx:314 (EditableReadout)
- scenario: Configure a 0–100 slider with step 1, endless="max", and valueRange={{ min: 0 }}. Typing 100.75 commits Infinity, while typing 101.25 commits the finite 101.25. Both typed numbers are inside the declared value range.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text parsing also interprets numeric values as track positions
- confidence: sure

## Readout keys can land on stops that the track omits
- where: packages/ui/src/components/Properties/NumberControls.tsx:375 (EditableReadout)
- scenario: Give a 0–100 slider valueRange={{ min: 0 }}, value 99, step 10, and stops={[105]}. ArrowUp in the readout lands on 105 although the track filters out that stop. The value should advance to 109 because there is no stop on the configured track between the two values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the readout uses the raw stops while the track uses the filtered stops
- confidence: sure

## Editable slider readouts interpret Enter as form submission
- where: packages/ui/src/components/Properties/NumberControls.tsx:363 (EditableReadout)
- scenario: Put a slider property in a form with a submit button. Type a value in the readout and press Enter. The handler blurs the field to commit the edit but leaves the key's default action enabled, so the browser can also submit the form.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing preventDefault on the readout's handled Enter
- confidence: likely

## The gallery's grid overflows its host on narrow screens
- where: packages/ui/src/components/Properties/Properties.gallery.stories.module.css:9 (.gallery)
- scenario: Open the gallery in a story pane with 300 CSS pixels of content width. Even with a single column, its 320px minimum forces the grid contents outside the pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the column minimum cannot shrink to the container width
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

<!-- done: 11 findings, files read: 13 -->
