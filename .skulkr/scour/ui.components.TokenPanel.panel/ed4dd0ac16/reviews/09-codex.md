## The story reports drag previews as committed edits
- where: packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:66 (Editable)
- scenario: Supply distinct onInput and onChange callbacks to the story, then drag a spacing thumb and press Escape. Editable replaces onInput with its onChange wrapper, so the supplied onInput never runs and the supplied onChange receives both the preview and its rollback even though the edit was canceled.
- evidence: read
- severity: medium
- size: function
- cause: shared preview and commit forwarding
- confidence: sure

## Focusing a scale does not hold its section in place
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:237 (Section)
- scenario: Categorize spacing entries below 16px as Size and the rest as Other. Drag the 12px thumb of a 4px, 8px, 12px Size scale past 16px with live previews. The Scale branch provides no group marker, so useStillSections cannot capture its arrangement. The preview moves the step into Other and unmounts the Size slider during the drag. Focused scales should participate in the same arrangement hold as focused rows and color families.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: line
- cause: scale root lacks the focus group marker
- confidence: sure

## A scale rule appears in sections containing none of its generated steps
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:242 (Section)
- scenario: Give group motion three generated durations and three independent unitless number tokens. The number tokens form an ordinary Size scale, but it gets the duration generator by group name and offers its base and rule controls. Editing those controls changes Motion while leaving every displayed Size step alone. The generated duration names can also enter the Size reset through this generator.
- evidence: read
- severity: medium
- size: function
- cause: generator assignment ignores section membership
- confidence: sure

## Grid rounding can disagree with the number field at decimal midpoints
- where: packages/ui/src/components/TokenPanel/amountGrid.ts:29 (amountGrid)
- scenario: For a fractional rem scale with amounts 0.15, 0.3 and 0.6, the grid uses two places. A candidate amount of 0.145 rounds to 0.14 with toFixed, while the panel's decimal rounding at that precision gives 0.15. The grid should round the decimal midpoint the same way as the panel's other decimal rounding.
- evidence: read
- severity: low
- size: line
- cause: toFixed rounds the binary value
- confidence: sure

## Changing to an additive rule can perturb an exactly additive scale
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:117 (refitScale)
- scenario: Refit factors giving exact amounts 1, 1.33333, 1.66666 and 1.99999 to a step rule. The endpoint calculation gives 0.33333, but the returned step is rounded to 0.3333 and regenerates the last amount as 1.9999. The original last amount displays as 2. An exactly fitting rule can preserve every displayed value, as the factors branch already attempts to do.
- evidence: read
- severity: low
- size: function
- cause: unconditional rounding of fitted step
- confidence: sure

## Changing to a ratio rule rounds away an exact fit
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:114 (refitScale)
- scenario: Refit a rem scale with amounts 1, 1.11111 and 1.2345654321 to a ratio. The exact ratio reproduces the scale to display precision, but 1.1111 regenerates the final amount as 1.23454321, which displays as 1.2345 instead of 1.2346.
- evidence: read
- severity: low
- size: function
- cause: unconditional rounding of fitted ratio
- confidence: sure

## Shadow inference accepts negative blur radii
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:212 (isShadow)
- scenario: Infer the type of a shadow token with the mistyped value 0 2px -4px #000. The length counter classifies it as a shadow, although CSS rejects a negative third length. A negative fourth length, the spread, remains valid.
- evidence: read
- severity: low
- size: function
- cause: shadow lengths checked for count only
- confidence: sure

## A factor preview can be erased by the preceding literal step preview
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:147 (useScaleEdits preview)
- scenario: Use the coarse factor scale from Scale.test.tsx (base 100000, steps 4px, 20px and 40px), with both callbacks writing into an override map as the Forge host in that file does. Drag 20px to 3px, which previews a literal override because the factor rounds to zero, then to 11px, which fits a positive factor and regenerates 10px. The rule preview writes 10px, then the token preview clears that same override with null to undo the old 3px preview, taking the thumb back to its stock 20px until release. The regenerated 10px should survive the preview transition.
- evidence: read
- severity: medium
- size: function
- cause: literal rollback sent after rule regeneration
- confidence: sure

## A locally drawn factor preview can show a different amount from the committed rule
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:203 (useScaleEdits)
- scenario: With base 13 and factors 1 and 2, drag the 13px step to 10px with onScaleChange but no onScaleInput. The locally drawn preview rounds 13 × 0.7692 to 10 on the whole-pixel grid. Committing the factor regenerates 9.9996px, which the same slider readout displays as 9.9996 once the host echoes the rule. Preview the actual generated amount so release does not change the readout.
- evidence: read
- severity: low
- size: line
- cause: second rounding applied only to the local preview
- confidence: sure

## Switching an all-negative scale to factors collapses distinct steps
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:108 (refitScale)
- scenario: Switch letter-spacing steps of -0.04em, -0.03em and -0.02em from a step rule with base -0.04 to factors. There is no positive step, so the result keeps the negative base and assigns every step factor 1. Every token regenerates to -0.04em even though a positive base and negative factors can represent all three original amounts.
- evidence: read
- severity: medium
- size: function
- cause: fallback assumes a positive step is required for a positive base
- confidence: sure

## A faint wide-gamut tint can become opaque after a color pick
- where: packages/ui/src/components/TokenPanel/color.ts:63 (keepAlpha)
- scenario: In a browser accepting color(display-p3 1 0 0 / 0.001), change the RGB color with the swatch picker. The fallback sRGB pixel stores alpha in 8 bits and rounds it to zero before keepAlpha sees it. keepAlpha treats the tint as fully transparent and returns the opaque pick, even though the same alpha in a directly parsed rgb() value reaches its faint-alpha preservation branch.
- evidence: read
- severity: low
- size: function
- cause: alpha taken from an 8-bit conversion pixel
- confidence: likely

## A focused color family can turn into standalone rows before blur
- where: packages/ui/src/components/TokenPanel/items.ts:41 (itemsOf)
- scenario: With the default familySize, pick one of three color swatches and focus its text editor. While it is focused, remove a different swatch through the host's token list. The remaining tokens still have kept kind family, but the second pass reapplies the threshold and replaces the focused editor with an unfocused standalone row. The kept arrangement should hold for the remaining focused group until blur.
- evidence: read
- severity: medium
- size: line
- cause: family threshold reapplied to kept items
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

<!-- done: 12 findings, files read: 11 -->
