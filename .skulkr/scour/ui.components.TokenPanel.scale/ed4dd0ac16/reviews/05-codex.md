## Canceling a factor drag leaves generated overrides in place
- where: packages/ui/src/components/TokenPanel/Scale.tsx:181 (ScaleSlider)
- scenario: In Forge, drag a factor thumb on a previously unedited scale and press Escape. Forge's scale callback writes overrides for every generated token. The rollback calls it with the old generator, which writes overrides again, so the scale stays marked edited. Any preexisting manual value that differed from the old generator is also replaced by its generated value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/forge/src/shell/cssVars/useVarsEdits.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: regenerating the old rule cannot restore prior override state
- confidence: sure

## Canceling a drag can leave the track fitted to its canceled preview
- where: packages/ui/src/components/TokenPanel/Scale.tsx:130 (ScaleSlider)
- scenario: Drag the largest thumb outward, press Escape with the button down, then move away and release outside the browser. The slider session ends on Escape, but the scale retains its held range pending a window pointer event. A later smaller set of token values still renders against the old range. Window blur also ends the slider session without releasing this range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: held range has a separate pointer lifecycle
- confidence: sure

## A second touch loses the active drag's rollback snapshot
- where: packages/ui/src/components/TokenPanel/Scale.tsx:186 (ScaleSlider)
- scenario: Drag an unoverridden step in a ratio scale, put another finger on the track, continue dragging with the first finger, then cancel. The Slider rejects the second press, but the Scale capture handler clears the original snapshot first. Cancellation restores the intermediate override or leaves an explicit override of the starting value instead of dropping it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/types.ts
- size: design
- cause: rollback state resets on every pointerdown before drag ownership is checked
- confidence: sure

## Arrow keys can repeatedly write an unchanged factor
- where: packages/ui/src/components/TokenPanel/Scale.tsx:164 (ScaleSlider)
- scenario: With a generated pixel scale of 10000, 20000 and 30000 and base 10000, type a decimal override such as 20000.1 on the middle step, or supply that precision on a separate step in the group. The keyboard increment becomes 0.1. Arrow Right on the 10000 step targets 10000.1, whose factor rounds back to 1. The same key on every repeat targets the same amount and the thumb cannot advance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: factor refits accept positive rounded factors even when they cannot express the move
- confidence: sure

## End thumbs pull away from the pointer during an outward drag
- where: packages/ui/src/components/TokenPanel/Scale.tsx:129 (ScaleSlider)
- scenario: Drag the largest thumb of an 8px, 16px, 32px scale to the track's upper end. The pointer session keeps its original 48px endpoint, but the preview increases the rendered endpoint to 72px. The 48px thumb draws well inside the track while the pointer is still at the end.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rendered range expands from live amounts while pointer mapping stays fixed
- confidence: sure

## Small typed edits silently revert to the previous value
- where: packages/ui/src/components/TokenPanel/Scale.tsx:306 (ScaleStep), packages/ui/src/components/TokenPanel/TokenControl.tsx:42 (TokenControl)
- scenario: Edit a bare numeric token from 0.00001 to 0.00002, either as a standalone row or inside a scale. NumberField parses and commits the distinct number, but the panel discards it because both round to 0.0000. The base and rule editors use the same guard and lose such changes too.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display equality suppresses deliberate full-precision commits
- confidence: sure

## A decrease key can increase a very small step
- where: packages/ui/src/components/TokenPanel/Scale.tsx:196 (ScaleSlider)
- scenario: In a unitless scale with values 0.00004, 0.00008 and 0.00016, focus the first thumb and press Arrow Down. The amount is floored to 0.0001, which is inside the track range, so the decrease key more than doubles the value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyboard minimum exceeds the current amount
- confidence: sure

## Scale rule fields clip ordinary decimal values at rest
- where: packages/ui/src/components/TokenPanel/TokenPanel.module.css:250 (.rule .number)
- scenario: Display a generated scale with ratio 1.25 under the default theme. The field's entire frame is 4.5ch wide, and its input consumes 8px of padding on either side. The remaining text area cannot display the four characters even when the panel has spare width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: character-based width omits internal field padding
- confidence: likely

## Files read
packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css

<!-- done: 8 findings, files read: 4 -->
