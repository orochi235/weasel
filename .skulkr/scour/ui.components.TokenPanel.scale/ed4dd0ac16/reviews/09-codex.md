## Home can write a value below the slider's minimum
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:46 (ScaleSlider)
- scenario: In an ordinary dimension group with 5px, 8px, and 12px steps, the slider chooses integer writes and sets its minimum to 5 / 1.5, or about 3.333px. Home on the 5px thumb reaches that minimum, but the edit rounds it to 3px, outside the track's stated range. The lower stop should correspond to the lowest value the slider will write.
- evidence: read
- severity: low
- size: function
- cause: track endpoints calculated before quantization
- confidence: likely

## Steps below the slider's precision floor can get a track with no room to decrease
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:40 (ScaleSlider)
- scenario: A generated scale can include 0.00008rem, for example a base of 0.0001 with a factor of 0.8. The four-place cap sets the minimum writable amount to 0.0001rem and puts the step at the lower endpoint. Left Arrow and a drag toward the lower end cannot make this step smaller even though it is positive and the scale slider normally leaves room to decrease an end step.
- evidence: read
- severity: low
- size: function
- cause: fixed fractional precision cap
- confidence: sure

## Completing the first valid value can unmount the text editor mid-entry
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:73 (TokenControl)
- scenario: A controlled TokenPanel has a unitless number group with values "1", "2", and an unset third token, using the default family size of three. Type "12" into the unset row. As soon as the host echoes "1", itemsOf counts three numeric tokens and replaces the individual rows with Scale. The focused text input is removed before the second digit can be entered. textFocused only protects the editor while its row stays mounted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/items.ts, packages/ui/src/components/TokenPanel/TokenPanel.tsx
- size: design
- cause: regrouping from live text edits
- confidence: sure

## The read-only color picker is exposed as operable
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:95 (ColorInput)
- scenario: Render a read-only TokenPanel with a hex color and tab to its native swatch. The swatch advertises neither disabled nor read-only state, but activation is prevented. The user should be able to tell that the picker cannot be operated before attempting to open it.
- evidence: read
- severity: low
- size: line
- cause: readonlyRole suppressed without marking the picker as an editing control
- confidence: sure

## Files read
packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css
<!-- done: 4 findings, files read: 5 -->
