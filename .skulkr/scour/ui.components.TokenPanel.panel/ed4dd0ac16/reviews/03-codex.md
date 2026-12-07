## A generated scale loses its rule and base editors when its steps become expressions
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:49 (familyKindOf)
- scenario: Supply a generated spacing scale with steps whose values are `calc(2 * var(--unit))` and `calc(4 * var(--unit))`. Both appear as text rows and the base and rule editors disappear, although the caller still supplies the group's generator and scale change handler.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: design
- cause: grouping requires parsed scalar values before checking for a generator
- confidence: sure

## Valid shadow lengths are rejected and unitless nonzero lengths are accepted
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:118 (LENGTH)
- scenario: `inferTokenType('0 1ch 2ch black')` returns `string` for a valid shadow, while `inferTokenType('1 2 red')` returns `shadow` even though CSS requires units on those nonzero offsets. The supported length units should count as lengths and bare nonzero numbers should not.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shadow length matcher uses a narrow unit list and allows missing units at any magnitude
- confidence: sure

## Canvas-recognized wide-gamut colors can still lose their picker
- where: packages/ui/src/components/TokenPanel/color.ts:30 (rgbaOf)
- scenario: Enter `color(display-p3 1 0 0 / 0.5)` in a browser that accepts and serializes the fill style as a Display P3 color. The second parse still rejects that color space, so the token shows a passive chip and cannot be edited through the native picker. The fallback should yield sRGB channels for the picker while retaining the resolved alpha for a new pick.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas serialization preserves color spaces that the parser cannot read
- confidence: sure

## A ratio refit flattens an exactly geometric negative scale
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:64 (refitScale)
- scenario: Switch a negative offset scale with amounts `[-16, -8, -4]` to the ratio rule. It emits base `-16` and ratio `1`, regenerating `[-16, -16, -16]`, although a positive ratio of `0.5` reproduces all three values exactly.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: positive ratio fit requires positive amounts instead of compatible signs
- confidence: sure

## The number edit guard can discard a change that alters the displayed value
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:25 (shownAlike)
- scenario: A token with amount `2.00005` displays as `2.0001` with the field's Intl rounding. Entering `2` and committing compares two `toFixed(4)` results of `2.0000`, so the panel drops the edit even though the displayed amount should change to `2`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the commit guard and the field use different rounding algorithms
- confidence: sure

## An unrelated token can expose a group's generator in a second section
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:65 (itemsOf)
- scenario: Give group `transition` generated dimensions `--transition-near` and `--transition-far` in Size, plus a duration `--transition-time` in Motion that is absent from the generator's token list. Motion renders a copy of the base and rule editors for the Size scale. Changing the rule there fits against the generator base repeated for both missing steps, so editing from Motion can flatten the Size values. The unrelated duration should not expose those editors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generator attachment uses the group name without checking its members in the section
- confidence: sure

## An overflowing scalar enters the numeric editor as Infinity
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:169 (splitUnit)
- scenario: Load a dimension token containing `1e309px`. The token is accepted as a scalar with amount `Infinity` and routed to the numeric editor. In a group of positive same-unit dimensions it also passes the slider's positivity test and yields an infinite track endpoint. The panel should preserve the raw value in its text editor when it cannot represent the amount as a finite number.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric conversion is unchecked for overflow
- confidence: sure

## Incomplete gradient syntax is inferred as a gradient
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:160 (inferTokenType)
- scenario: A token without an explicit type contains `linear-gradient(` or `linear-gradient(red, blue) extra`. Both are returned as `gradient` and filed under Depth instead of falling back to `string`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gradient detection matches only the opening prefix
- confidence: sure

## The selected swatch label can retain the configured name prefix
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:176 (Family)
- scenario: Set `namePrefix="--wzl-"` and group `--wzl-accent`, `--brand-accent`, and `--neutral-accent` under one palette. Picking the first swatch shows `palette wzl-accent` on the rail. The panel promises to remove the configured prefix from displayed names, but the family step only removes segments shared by the entire set.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/parts.tsx
- size: function
- cause: family step labels are derived from raw token names
- confidence: sure

## Invalid cubic Bézier time coordinates get a curve preview
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:173 (bezierPoints)
- scenario: Enter `cubic-bezier(-0.3, 0, 1.2, 1)` for an easing token. The panel renders a curve and infers this value as `cubicBezier` when no type is supplied, although CSS rejects both time coordinates outside 0–1. Overshooting output coordinates should still be allowed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the Bézier parser checks syntax without validating the time coordinates
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/TokenPanel.stories.module.css
packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx
packages/ui/src/components/TokenPanel/TokenPanel.tsx
packages/ui/src/components/TokenPanel/color.ts
packages/ui/src/components/TokenPanel/index.ts
packages/ui/src/components/TokenPanel/parts.tsx
packages/ui/src/components/TokenPanel/tokenTypes.ts

<!-- done: 10 findings, files read: 7 -->
