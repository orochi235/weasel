## Valid CSS shadows fall out of the Depth section
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:140 (isShadow)
- scenario: Infer the type of `0 1pt 2pt #000`, `0 1PX 2PX #000`, or `0 1px 2px inset black`. Each is a valid box-shadow but returns `string` and lands under Other. The shadow parser accepts only lowercase px/rem/em and checks for inset only at the outer ends of the entire layer.
- evidence: read
- severity: medium
- size: function
- cause: incomplete shadow length grammar and inset placement
- confidence: sure

## Invalid shadows get a shadow type
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:148 (isShadow)
- scenario: `1 2` contains two nonzero unitless numbers and `0 1px -2px red` contains a negative blur radius. Both are classified as shadows, although neither is a valid CSS shadow.
- evidence: read
- severity: low
- size: function
- cause: length count replaces positional shadow validation
- confidence: sure

## A gradient prefix is enough to classify incomplete or compound values as gradients
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:160 (inferTokenType)
- scenario: Inferring a token with value `linear-gradient(` while typing, or `linear-gradient(red, blue) center / cover no-repeat` from a background shorthand, returns `gradient`. Neither value is a standalone gradient.
- evidence: read
- severity: low
- size: function
- cause: gradient recognition checks only the opening prefix
- confidence: sure

## Rounding a fitted rule can erase positive steps
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:61 (refitScale)
- scenario: Switch a scale with base 1000 and visible amounts [0.01, 0.02, 0.04], entered as per-step overrides, to factors. The ratios [0.00001, 0.00002, 0.00004] are rounded to zero, so regeneration erases all three values. Switching a two-step scale from factors to ratio with amounts [1, 0.00001] likewise fits a zero ratio and erases its second step.
- evidence: read
- severity: low
- size: function
- cause: fixed absolute precision on dimensionless factors and ratios
- confidence: sure

## Color picker conversion loses supported wide-gamut color syntax
- where: packages/ui/src/components/TokenPanel/color.ts:30 (rgbaOf)
- scenario: A browser accepts a token such as `color(display-p3 1 0 0 / 0.5)` as a fill style and serializes it in its original color space. The direct parser supports only the two sRGB variants of `color()`, and reparsing the canvas serialization cannot convert Display P3 either. The panel shows only a chip and text, with no native picker for this concrete color.
- evidence: read
- severity: medium
- size: function
- cause: canvas serialization preserves unsupported color spaces
- confidence: likely

## Changing a filtered scale's rule refits hidden steps to fabricated values
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:267 (Section)
- scenario: In Forge's CSS Vars panel, filter a generated scale with current steps 10px, 12px, and 18px so only the 12px step remains. Switch to the step rule. The panel passes only the visible tokens to Scale, whose refit substitutes the base for both hidden step values. With base 10 it fits [10, 12, 10], emits a step of zero and regenerates all three at 10px. The rule should fit the full set or be unavailable when the fit lacks those amounts.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: visible rows double as the source of generator amounts
- confidence: sure

## Generated scales disappear when their visible steps use CSS expressions
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:51 (familyKindOf)
- scenario: Pass a group in `scales` with a single declared dimension step set to `calc(1rem + 2px)`, or filter down to that step. The token falls back to a row, taking the generator's base and rule controls out of the panel even though `scales` declares the group and supplies its base and rule.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: generator lookup is gated by numeric parsing of visible steps
- confidence: sure

## A color family's selected label can retain the configured name prefix
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:176 (Family)
- scenario: Put `--acme-red`, `--brand-blue`, and `--brand-green` in a color group named `palette` and set `namePrefix="--acme-"`. Selecting the red swatch displays `palette acme-red` because there is no common leading segment and only the group name passes through prefix removal. The selected label should read `palette red`.
- evidence: read
- severity: low
- size: line
- cause: step labels are derived from unshortened names
- confidence: sure

## Different scale steps can display the same label
- where: packages/ui/src/components/TokenPanel/parts.tsx:10 (stepLabels)
- scenario: Group `--space`, `--space-space`, and `--space-xl` as dimensions. The first two steps both display `space` in the numbers grid and slider readouts. The bare group token falls back to its final segment, which collides with the suffix of another token.
- evidence: read
- severity: low
- size: function
- cause: shared-prefix shortening does not check label uniqueness
- confidence: sure

## The number equality check disagrees with the number field at rounding ties
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:27 (shownAlike)
- scenario: Focus and blur a field holding `0.00015rem` without editing. The number field's four-place Intl formatter shows `0.0002`, while the original number's `toFixed(4)` rounds its binary approximation to `0.0001`. An untouched commit of the displayed value can pass the equality guard and create an override to `0.0002rem`.
- evidence: read
- severity: low
- size: line
- cause: equality uses a different rounding algorithm from display
- confidence: likely

## A contextual color can show as black in the native picker
- where: packages/ui/src/components/TokenPanel/color.ts:9 (serialized)
- scenario: Render a color token valued `currentColor` in a panel whose inherited text color is white. The browser's fill-style fallback resolves the keyword on a detached canvas as black, so the picker shows black despite the white contextual color. The token needs its rendering context to resolve correctly.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/TokenControl.tsx
- size: function
- cause: detached canvas resolves contextual CSS against its own defaults
- confidence: sure

## The Default story drops supplied token and change arguments
- where: packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:57 (Editable)
- scenario: Render the story with `args.tokens` containing a custom palette and a spy in `args.onChange`. It still shows the built-in palette and edits go only to local state, so the supplied palette and callback never reach the panel.
- evidence: read
- severity: low
- size: function
- cause: local props overwrite forwarded story arguments
- confidence: sure

## A trailing decimal point can turn malformed CSS into a numeric control
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:110 (AMOUNT)
- scenario: Enter `1.px` as a token value. Type inference calls it a dimension and `splitUnit` gives the numeric editor 1 and unit `px`. CSS does not tokenize that value as a length, so the numeric editor presents the value as though it were the valid `1px`.
- evidence: read
- severity: low
- size: line
- cause: decimal grammar allows a dot without following digits
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/TokenPanel.stories.module.css
packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx
packages/ui/src/components/TokenPanel/TokenPanel.tsx
packages/ui/src/components/TokenPanel/color.ts
packages/ui/src/components/TokenPanel/index.ts
packages/ui/src/components/TokenPanel/parts.tsx
packages/ui/src/components/TokenPanel/tokenTypes.ts

<!-- done: 13 findings, files read: 7 -->
