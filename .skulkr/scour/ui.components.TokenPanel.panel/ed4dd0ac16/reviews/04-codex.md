## Filtering a generated scale can overwrite hidden steps with a refit from fabricated values
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:266 (Section)
- scenario: In Forge, filter a generated scale with steps 8px, 16px, and 32px and base 16 to its middle token. Change from factors to step. Section passes only the visible token to Scale, which substitutes 16 for both missing amounts and emits base 16 and step 0. Forge regenerates all three tokens as 16px. Fitting the full scale would give base 8 and step 12.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx, packages/ui/src/components/TokenPanel/tokenTypes.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/cssVars/themeScales.ts
- size: design
- cause: refit derives generator inputs from filtered display entries
- confidence: sure

## An unrelated token can expose editing controls for a hidden generator
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:65 (itemsOf)
- scenario: Supply a generated font-size scale in group `font` and show only `--font-tracking`, an ordinary numeric token in the same group. The group-name lookup promotes that one ordinary token to a generated scale and exposes controls that change the hidden font-size tokens. A group with no visible generated member should present its ordinary token on its own.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generator lookup ignores token membership
- confidence: sure

## A picked swatch can display a name belonging to a different token
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:216 (Family)
- scenario: Put `--brand-primary`, `--brand-secondary`, and `--brand-accent` in group `palette`. Picking primary draws the editor as “palette primary”, though the edited token is “brand-primary”. The editor should preserve the actual short name when the group does not match its prefix.
- evidence: read
- severity: low
- fix:
- size: line
- cause: display name reconstructed from an independent group label
- confidence: sure

## A base scale token and its suffixed sibling can have identical visible labels
- where: packages/ui/src/components/TokenPanel/parts.tsx:10 (stepLabels)
- scenario: Show `--space-sm`, `--space-sm-sm`, and `--space-sm-md` together in a scale. Their labels are “sm”, “sm”, and “md” because the base token's fallback is the same as the first sibling's suffix. The two editable steps need distinct visible labels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback label can collide with a relative label
- confidence: sure

## Canvas can accept a modern color and still leave its picker unavailable
- where: packages/ui/src/components/TokenPanel/color.ts:30 (rgbaOf)
- scenario: Edit a color token set to `color(display-p3 1 0 0 / 0.5)` in a browser that accepts and serializes Display P3 canvas fill styles. The paint parser rejects both the original and its serialized form, so TokenControl shows a noninteractive chip. The color has an sRGB approximation the picker could edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: assumes canvas fill-style serialization converts color spaces
- confidence: likely

## Recoloring a faint nonzero alpha can make it fully transparent
- where: packages/ui/src/components/TokenPanel/color.ts:44 (keepAlpha)
- scenario: Pick blue for `rgb(255 0 0 / 0.001)`. The function returns `#0000ff00` because the eight-bit alpha rounds down. The token disappears despite the helper's transparency policy and the original nonzero alpha.
- evidence: read
- severity: low
- fix:
- size: line
- cause: alpha tested before quantization
- confidence: sure

## A contextual color can display as black in its picker
- where: packages/ui/src/components/TokenPanel/color.ts:12 (serialized)
- scenario: Set a color token to `currentColor` in a panel with red text. Its CSS swatch uses the inherited color but the picker conversion resolves `currentColor` on an unattached canvas, where it falls back to black. The picker should use the token's color context or leave that contextual value to the text editor.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/TokenControl.tsx
- size: function
- cause: contextual color resolved on a detached element
- confidence: likely

## Focusing and blurring can change a numeric token at a rounding midpoint
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:27 (shownAlike)
- scenario: Open a number field for `0.00015` and blur it untouched. The Intl formatter displays `0.0002`, which the field commits on blur, but the original binary float rounds to `0.0001` under `toFixed(4)`. The guard then emits an override where it should leave the token alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equality guard uses different rounding from the field
- confidence: sure

## Refitting exact factors or steps can erase small nonzero values
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:46 (roundFit)
- scenario: Refit amounts [1, 2, 50000] as factors with base 50000. The exact factors .00002 and .00004 round to zero, so regeneration produces [0, 0, 50000]. Likewise, refitting [0, .00004, .00008] as a step scale produces a zero step even though the original spacing is exactly representable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit precision coupled to display precision
- confidence: sure

## A ratio refit flattens an exactly geometric scale with negative values
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:64 (refitScale)
- scenario: Refit [-8, -4, -2] as a ratio, as a caller could for negative spacing tokens. The helper sets ratio 1 and regeneration gives [-8, -8, -8]. Starting at -8 with positive ratio 0.5 preserves all three values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: endpoint positivity check rejects same-sign negative amounts
- confidence: sure

## Valid shadows with supported CSS length units are filed as text
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:118 (isShadow length matcher)
- scenario: Infer the type of `0 1PX 3px #000` or `0 1ch 2ch #000`. The shadow check rejects the uppercase or font-relative lengths even though the dimension matcher accepts them individually. Both valid shadows show in Other instead of Depth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadow lengths use a narrower case-sensitive unit list
- confidence: sure

## Valid shadows with inset before the final color are filed as text
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:145 (isShadow)
- scenario: Infer the type of `0 1px 3px inset #000`. CSS allows the inset keyword after the length block and before the color, but the parser removes it only at the beginning or end. The extra unrecognized part causes a string result instead of shadow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inset lookup restricted to layer edges
- confidence: sure

## Non-shadow value lists are classified as shadows
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:148 (isShadow)
- scenario: Infer an untyped token containing `1 2 3`, such as an integer triplet. The test counts the three unitless nonzero numbers as lengths and returns shadow, filing the token in Depth. CSS shadow lengths can omit the unit only for zero, so this input should stay text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arbitrary unitless numbers accepted as lengths
- confidence: sure

## An unfinished gradient is classified as a finished gradient
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:160 (inferTokenType)
- scenario: Infer the type of `linear-gradient(red,` from an incomplete custom property. It is classified as a gradient and shown in Depth because the matcher stops at the opening parenthesis. The incomplete value should stay text until it forms a gradient.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gradient recognition checks only the prefix
- confidence: sure

## An invalid cubic Bézier gets an easing preview
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:176 (bezierPoints)
- scenario: Enter `cubic-bezier(-0.4, 0, 1.2, 1)`. The parser provides points for a curve even though CSS rejects both x coordinates. The same input is inferred as cubicBezier. Invalid x coordinates should prevent the easing classification and preview.
- evidence: read
- severity: low
- fix:
- size: function
- cause: control point syntax checked without x bounds
- confidence: sure

## An overflowing numeric token enters the scale editor as Infinity
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:169 (splitUnit)
- scenario: An imported dimension of `1e309px` is parsed with amount Infinity. In a same-unit group with two normal positive steps it passes the slider eligibility check and supplies an infinite thumb position and track maximum. Rejecting the nonfinite parse would keep the token in a text field and the invalid amount off the track.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric conversion lacks a finiteness check
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/TokenPanel.stories.module.css
packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx
packages/ui/src/components/TokenPanel/TokenPanel.tsx
packages/ui/src/components/TokenPanel/color.ts
packages/ui/src/components/TokenPanel/index.ts
packages/ui/src/components/TokenPanel/parts.tsx
packages/ui/src/components/TokenPanel/tokenTypes.ts

<!-- done: 16 findings, files read: 7 -->
