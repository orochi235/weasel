## A rule-only preview callback is silently dropped
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:47 (ScaleSlider)
- scenario: A TokenPanel supplies onScaleInput and onScaleChange for an unoverridden factors scale, leaving the independently optional onInput unset. Dragging updates the local display and commits the rule on release, but the host receives no rule preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: line
- cause: the preview handler is registered only when the token preview callback exists
- confidence: sure

## Settling a thumb at the minimum can write an amount below the track
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:46 (ScaleSlider)
- scenario: An ordinary 8px, 16px, 32px scale uses zero fractional places and a lower endpoint of 8 / 1.5, about 5.333px. Home on the first thumb or a drag to the left endpoint writes 5px. During the drag, a host that uses local previews still has the held 5.333px minimum while the drawn thumb represents 5px.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: function
- cause: track endpoints are computed before quantizing writable amounts
- confidence: sure

## Step readouts overlap when two sizes coincide
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:70 (ScaleSlider)
- scenario: Type 16px into the 8px field of an 8px, 16px, 32px scale. The first two thumbs now share one coordinate and the slider places both readouts there, rendering the two step names on top of one another. Equal sizes are also possible directly from a generated scale with a step of zero.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.module.css
- size: function
- cause: every readout is centered at its thumb with no collision handling
- confidence: sure

## Typing a scalar into a text fallback can remove the focused field
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:78 (TokenControl)
- scenario: A controlled panel has two gap dimensions of 8px and 16px and a third dimension with an empty value. In the third row, start typing 12px. The first keystroke sends 1 to the host, and itemsOf now counts three scalar tokens at the default family threshold. It replaces the individual row with Scale, unmounting the text input before the remaining keystrokes can reach it. The local textFocused flag cannot survive that regrouping.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/items.ts, packages/ui/src/components/TokenPanel/TokenPanel.tsx
- size: design
- cause: a live text edit changes the edited row's component identity
- confidence: sure

## Files read
packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css
<!-- done: 4 findings, files read: 5 -->
