## Story reports slider previews as committed edits
- where: packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:66 (Editable)
- scenario: Drag the Story's spacing slider with an onChange observer. Each intermediate value reaches the observer, and cancelling can report restoration as another edit. The observer should receive one committed edit on release and none on cancellation.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: preview and commit share the callback that forwards reports
- confidence: sure

## A generator appears in sections containing only ordinary steps
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:242 (Section)
- scenario: Give one group a generator for its font-size steps in Type and three unlisted dimensions categorized into Size. Size forms an ordinary scale by count, then receives the generator anyway and offers base and rule controls that change the other section's tokens. The ordinary scale should only edit its own steps.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/items.ts
- size: function
- cause: generator attachment checks group name alone
- confidence: sure

## Focus in a scale does not keep its category or arrangement
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:236 (Section)
- scenario: Categorize a generated dimension into Size below 16px and Type at 16px or above. Focus its scale field and commit a change from 15px to 16px with Enter. Unlike a row or swatch family, the scale has no group mark, so the token moves sections and the focused field can unmount. The arrangement should stay until focus leaves.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: line
- cause: scale root omitted from group focus tracking
- confidence: sure

## Swatch selections accumulate after groups disappear
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:207 (Section)
- scenario: Keep a palette panel mounted with a persistent accent family and switch between palettes that supply uniquely named additional families. Pick a swatch from each palette. The Color section's map retains an entry for every removed family and can reopen a removed swatch if its names are reused. It should retain selections for current families across folds.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: picked entries are removed only by clicking a selected swatch
- confidence: sure

## Factor rounding can discard a slider move
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:115 (placed)
- scenario: A generated pixel scale has base 100 and a 0.005 factor for its 0.5px step. With another step at 0.725px the grid writes thousandths. Dragging the first thumb to 0.504px rounds its factor to 0.005, so the edit produces no change despite reaching a writable grid stop. The factor should preserve the chosen amount at the displayed precision.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/tokenTypes.ts
- size: function
- cause: factor precision is rounded independently of the amount it regenerates
- confidence: sure

## A rule preview can leave token overrides behind after cancellation
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:154 (preview)
- scenario: Supply onScaleInput to regenerate a factors scale's tokens as overrides and omit the independently optional onInput. Drag a generated step and press Escape. The original rule is sent back, but regenerating it also writes overrides for tokens that started inherited. The reset indicators remain after cancellation, even though the original values are visible again.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx
- size: design
- cause: restoration of rule previews relies on an independently optional callback
- confidence: sure

## Negative blur radii are inferred as shadows
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:212 (isShadow)
- scenario: The theme editor infers the type of a CSS custom property containing `0 1px -2px black` from a mistyped blur. The length-count test labels it a shadow even though CSS rejects a negative third length. The inference should fall back to string, as it does for other invalid shadow forms.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: shadow lengths lose their positions and signs before validation
- confidence: sure

## A faint wide-gamut color becomes opaque when its hue is edited
- where: packages/ui/src/components/TokenPanel/color.ts:64 (keepAlpha)
- scenario: In a browser supporting display-p3 canvas colors, edit the native picker for `color(display-p3 1 0 0 / 0.001)`. The fallback's 8-bit alpha reads as zero, so the picker emits opaque hex as though the original alpha were exactly zero. The pick should preserve the nonzero alpha, as it does for an equally faint directly parsed RGB color.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: alpha preservation uses quantized canvas readback
- confidence: sure

## A generated bare zero blocks factor edits in another section
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:105 (isGenerated)
- scenario: A generated spacing scale has base 8, factors [0, 1, 2], and values 0, 8px and 16px. Categorize zero into Other, leaving the positive steps with a slider in Size. Dragging 8px writes a token override because the zero's empty unit fails the generation check. The same zero written as 0px yields a factor edit. Bare zero should count as generated in either spelling, as it does in standingAmounts.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: strict unit equality for a unit-independent zero
- confidence: sure

## Switching to an equal-step rule can collapse a scale already spaced equally
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:117 (refitScale)
- scenario: Switch a factors scale of 0.02em, 0.02004em, 0.02008em and 0.02012em to Step. Rounding its constant 0.00004em increment to four places gives zero and regenerates all four tokens at 0.02em, although the last two were visibly 0.0201em. Refitting an already equal-step scale should retain the increment when rounding changes the displayed amounts.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: step rounding ignores accumulated error on generated amounts
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/TokenPanel.stories.module.css
packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx
packages/ui/src/components/TokenPanel/TokenPanel.tsx
packages/ui/src/components/TokenPanel/amountGrid.ts
packages/ui/src/components/TokenPanel/color.ts
packages/ui/src/components/TokenPanel/index.ts
packages/ui/src/components/TokenPanel/items.ts
packages/ui/src/components/TokenPanel/parts.tsx
packages/ui/src/components/TokenPanel/tokenTypes.ts
packages/ui/src/components/TokenPanel/useScaleEdits.ts
packages/ui/src/components/TokenPanel/useStillSections.ts

<!-- done: 10 findings, files read: 11 -->
