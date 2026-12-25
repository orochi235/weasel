## Focused swatch families can turn back into rows during a prop update
- where: packages/ui/src/components/TokenPanel/items.ts:42 (itemsOf)
- scenario: Focus a swatch in a three-color family, then remove a different swatch through a tokens prop update. The two surviving tokens are recorded as family members, but the threshold check turns them into rows and unmounts the focused swatch. The recorded family should stay mounted while its surviving swatch has focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family threshold overrides the kept arrangement
- confidence: sure

## The story applies slider previews to its committed overrides
- where: packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:66 (Editable)
- scenario: Supply an onChange callback in the story args, then drag a spacing thumb and cancel. Each preview and the restoration already called that callback, although the panel contract reserves onChange for a completed edit. A supplied onInput callback is also shadowed by the wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: story routes previews through the committed edit handler
- confidence: sure

## Scale controls do not keep their section while focused
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:237 (Section)
- scenario: Use the supported categorize callback to file small spacing values under Type and larger ones under Size. Focus and edit a numeric field in a spacing scale so its value crosses that boundary. The scale wrapper has no groupMark, so useStillSections never records the focused group and the edited field can be unmounted and lose focus when it moves to Size.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: line
- cause: scale wrapper lacks the focus retention marker
- confidence: sure

## An unrelated section can display another section's generated scale controls
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:242 (Section)
- scenario: Give a spacing group a generator for its dimension tokens, then use categorize to file three additional numeric tokens of the same group in another section. The additional tokens meet the ordinary scale threshold, but the panel passes their scale the generator anyway. Their row then offers base and rule controls that change the dimensions in the other section. Only sections containing generated steps should offer those controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/items.ts
- size: function
- cause: generator lookup ignores which tokens the section's scale contains
- confidence: sure

## Swatch selections accumulate after their families are removed
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:207 (Section)
- scenario: Keep a Color section mounted while switching among palettes with different group names, and pick a swatch in each palette. Each selection stays in the section's map after the palette leaves, so memory grows with all previously visited group names and every new pick copies them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection map has no pruning for removed families
- confidence: sure

## Factor drag rounds a step to a different amount than the slider requests
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:115 (placed)
- scenario: Give a generated spacing scale a base of 128px and include steps of 8.125px and 16px with their exact factors. At a grid target of 8.126px the edit writes the factor 0.0635, which regenerates 8.128px. A field shows these as different amounts. The refit path already preserves the exact factor when rounding changes the displayed amount.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/tokenTypes.ts
- size: function
- cause: factor placement rounds without checking the resulting step
- confidence: sure

## Unpreviewed factor drags apply a different rounding rule from the commit
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:203 (useScaleEdits)
- scenario: In a generated scale with base 14px and integer steps of 7px and 14px, drag the 7px thumb to 8px with onScaleChange and without onScaleInput. The draft rounds 14 × 0.5714 back to 8px on the slider grid. The committed rule generates 7.9996px and the slider readout jumps to that value when the consumer echoes it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: draft rendering rounds regenerated amounts a second time
- confidence: sure

## Refit to factors collapses a nonpositive scale to its old base
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:108 (refitScale)
- scenario: A letter-spacing scale with base -0.03em and step 0.01em generates -0.03em, -0.02em and -0.01em. Pick the factors rule. With no positive step, the refit retains the old base and assigns every factor 1, so all three become -0.03em. A positive fitting base with signed factors can represent all three amounts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no fitting base for all-nonpositive input
- confidence: sure

## Refit to a constant step erases small differences
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:117 (refitScale)
- scenario: Switch a three-step factors scale standing at 0.0001em, 0.00014em and 0.00018em to the constant step rule. The fitted step 0.00004 rounds to zero and all steps become 0.0001em, even though the last step previously displayed as 0.0002em. Keeping the fitted step preserves the scale's endpoints.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional rounding can erase the fitted increment
- confidence: sure

## Values with negative shadow blur are inferred as shadows
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:212 (isShadow)
- scenario: Enter a seed value of 0 2px -4px black in the theme editor. Type inference counts three lengths and a color and returns shadow, although CSS rejects a negative third length. A negative fourth length for spread is valid and should still infer as shadow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shadow length validation ignores position
- confidence: sure

## Slider rounding and numeric field rounding disagree at decimal ties
- where: packages/ui/src/components/TokenPanel/amountGrid.ts:29 (amountGrid)
- scenario: A scale of small CSS lengths whose grid uses four places can receive a slider amount of 0.00015. The grid rounds that to 0.0001 with toFixed, while the panel's numeric format rounds the same decimal to 0.0002. Slider snapping and field formatting should agree at the tie.
- evidence: read
- severity: low
- fix:
- size: line
- cause: binary rounding used for a decimal grid
- confidence: sure

## A gesture keeps editing through replacement of its scale's unit
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:222 (useScaleEdits)
- scenario: Start dragging a thumb on a 4px, 8px, 16px scale, then switch the panel's controlled values to 0.25rem, 0.5rem, 1rem for the same names before releasing. The slider remains mounted. The edit retains the old grid and applies it to the old track position, then appends the new unit, so releasing can write several rem over the freshly supplied value. Replacing the scale's units needs to end the old gesture or rebase it coherently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture mixes captured amounts and grid with the current unit
- confidence: sure

## The native picker loses very faint alpha for colors converted through canvas
- where: packages/ui/src/components/TokenPanel/color.ts:30 (painted)
- scenario: Edit a color token such as color(display-p3 1 0 0 / 0.001) in a browser whose fillStyle serialization preserves display-p3. The conversion takes alpha from an 8-bit canvas pixel, which rounds this alpha to zero. Replacing it with the native picker therefore writes an opaque color through keepAlpha, even though keepAlpha already has a fractional-alpha output path for these values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: canvas fallback quantizes alpha before the picker can preserve it
- confidence: likely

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

<!-- done: 12 findings, files read: 11 -->
