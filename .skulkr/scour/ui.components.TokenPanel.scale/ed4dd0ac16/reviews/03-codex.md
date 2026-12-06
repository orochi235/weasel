## Switching a filtered scale's rule refits hidden steps to invented values
- where: packages/ui/src/components/TokenPanel/Scale.tsx:253 (Scale)
- scenario: Supply a generated scale with base 8 and steps 8px, 16px, 32px, but filter the panel to show only the middle step. Switching to the step rule fits [8,16,8] and emits step 0, flattening the scale. It should fit the actual endpoints and emit step 12. Forge uses this call pattern by building the generator before filtering and passing only matching entries to TokenPanel.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: missing measurements replaced with the base
- confidence: sure

## A second pointer can erase the first drag's undo snapshot
- where: packages/ui/src/components/TokenPanel/Scale.tsx:186 (ScaleSlider)
- scenario: Drag an unoverridden step, touch the slider with a second finger, then cancel the first drag. The capture handler clears the original snapshot even though Slider refuses the second drag. The next preview or cancel captures the already-edited values, so cancellation can keep the new override or restore an intermediate value instead of restoring the starting state. Lifting the second finger also clears the first drag's held range while its session is still active.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: design
- cause: capture handler runs before drag ownership is checked
- confidence: sure

## A canceled drag can leave the scale stuck at its old range
- where: packages/ui/src/components/TokenPanel/Scale.tsx:130 (ScaleSlider)
- scenario: Start dragging the largest thumb of an 8px, 16px, 64px scale and switch windows before releasing the pointer. Slider cancels its pointer session on blur, but the held range and its listeners wait for a pointerup or pointercancel the page may never receive. If the values later change to 8px, 16px, 24px, the track can still extend to 96px instead of refitting to 36px.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: design
- cause: range hold follows raw pointer events instead of the drag lifecycle
- confidence: sure

## ArrowDown can increase a small positive scale value
- where: packages/ui/src/components/TokenPanel/Scale.tsx:196 (ScaleSlider)
- scenario: Put 0.00005em, 0.001em, and 0.002em on a scale and press ArrowDown on 0.00005em. The four-place cap makes the minimum written value 0.0001em, and the track allows that value. The decrement writes 0.0001em, twice the original amount. It should lower the value or stay put.
- evidence: read
- severity: low
- fix:
- size: function
- cause: write precision floor exceeds the current amount
- confidence: sure

## Scale rule inputs clip ordinary decimal values even in a wide panel
- where: packages/ui/src/components/TokenPanel/TokenPanel.module.css:250 (.rule .number)
- scenario: View a generated scale with ratio 1.25 in a wide panel. The field is fixed at 4.5ch including borders and 8px padding on each side, so its text area cannot show the complete value. The field should have room for the digits and its chrome.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed flex basis budgets characters without field padding
- confidence: sure

## Canceling a generated thumb drag leaves regenerated overrides behind
- where: packages/ui/src/components/TokenPanel/Scale.tsx:181 (ScaleSlider)
- scenario: In Forge, drag a thumb on a factors scale with no existing overrides, then press Escape. The first scale change writes overrides for every generated step. Cancel sends the old generator through the same callback, which writes another set of overrides. The steps can remain marked overridden and the edit remains saveable even though the user canceled. Cancellation should restore the original per-token override state as well as the rule.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: cancellation regenerates values instead of undoing the preview
- confidence: sure

## Dragging one generated thumb overwrites another step's manual edit
- where: packages/ui/src/components/TokenPanel/Scale.tsx:171 (ScaleSlider)
- scenario: In Forge, edit a generated 16px step to 18px using its field, then drag a different thumb on the factors scale. The callback regenerates every step from the factors, including the manually edited one, which snaps back to its generated value even though its thumb never moved. The independent step edit should survive a drag on another step.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: single-thumb refit uses a whole-scale regeneration callback
- confidence: sure

## Fine arrow steps on generated thumbs can repeat forever without moving
- where: packages/ui/src/components/TokenPanel/Scale.tsx:164 (ScaleSlider)
- scenario: Use base 16 and factors [0.0039, 0.0625, 0.125], yielding 0.0624px, 1px, and 2px. ArrowRight on 2px requests 2.0001px, but the rounded factor is still 0.125. Every repeat starts at 2px and emits the same rule. A key press should advance by a representable amount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard amount increment is finer than the factor quantum
- confidence: sure

## A text-edited scalar loses focus as soon as its draft looks numeric
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:30 (TokenControl)
- scenario: Edit an individual dimension with value calc(1rem + 2px). Select all and type 24px. After the first character, the text field reports "2" as the controlled value. splitUnit accepts it, so the render replaces the focused Input with a NumberField before the user can finish typing the value or its unit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor type switches on the live text draft
- confidence: sure

## The rail can shift during a drag when rounding crosses an endpoint

- where: packages/ui/src/components/TokenPanel/Scale.tsx:129 (ScaleSlider)
- scenario: Drag the 8px thumb of an 8px, 16px, 32px scale to the low endpoint. The drag starts with a lower bound of 5.333…px, but the preview rounds to 5px. On rerender the displayed rail expands down to 3.333…px even though the active Slider pointer session still maps positions using 5.333…px as its lower bound. The rail and thumb jump under the pointer. The displayed range and pointer mapping should agree for the whole drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held range still expands to include the live fit
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css

<!-- done: 10 findings, files read: 4 -->
