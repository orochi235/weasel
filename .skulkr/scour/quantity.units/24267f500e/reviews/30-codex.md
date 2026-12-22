## A scale bar skips a round length at an exact decimal fit
- where: packages/quantity/src/scaleBar.ts:103 (longestNice)
- scenario: With meters as base, a decimeter factor of 0.1, pxPerUnit 100 and maxPx 2, two centimeters should fit exactly. Dividing 0.02 by 0.1 gives 0.19999999999999998, so rounding down chooses 0.1 decimeters and returns a one-pixel bar.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: rounds down before checking the candidate in base units
- confidence: sure

## Scoped size resolution applies a position offset
- where: packages/quantity/src/scope.ts:63 (resolveScoped)
- scenario: The scopesOf documentation directs callers to use resolveScoped for positions or sizes. A child scope with factor 1 and offset 100 resolves a width of 10 as 110. Its width in root units is 10, as lengthInRoot and scaleBar calculate it.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: positions and lengths share an affine conversion
- confidence: sure

## Page Down skips the finite endpoint when leaving positive infinity
- where: packages/quantity/src/spin.ts:71 (spinKey)
- scenario: With min 0, max 10, step 1 and endless max, End reaches positive infinity. Page Down then returns 1 from track position 11, bypassing 10 despite the contract that a step back toward the bound lands there first. Page Up from negative infinity has the mirrored behavior.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: infinity bypasses the return-to-bound check
- confidence: sure

## Reversing a stepped tone ramp changes the tone at its seams
- where: packages/quantity/src/tones.ts:51 (rescaledTones)
- scenario: A ramp has a cold stop at 0 and a hot stop at 10. The value 10 is hot. After converting the ramp and value with n => -n, both reversed stops start at -10 and the cold stop wins there, changing the original threshold's tone.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: reversed bands retain forward seam ownership
- confidence: sure

## Reversing a blended tone ramp changes the spoken tone inside a band
- where: packages/quantity/src/tones.ts:49 (rescaledTones)
- scenario: With a blended ramp named cold at 0 and hot at 10, 5 takes the cold name. Under n => -n the same value has the same blended color at -5 but takes the hot name, so the converted quantity speaks a different status.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: blend order and name ownership reverse together
- confidence: sure

## Formatting infinity in a reversed unit keeps the base sign
- where: packages/quantity/src/units.ts:143 (formatUnit)
- scenario: The up/down unit system in tones.test.ts defines down with factor -1. Formatting positive infinity in down returns '∞', even though the conversion gives negative infinity and QuantityView.to('down', AXIS) returns that negative value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: infinity is formatted before applying the conversion
- confidence: sure

## Padding an ordinary decimal to twenty places exposes binary digits
- where: packages/quantity/src/units.ts:149 (formatUnit)
- scenario: formatUnit(0.1, 'in', IMPERIAL_INCHES, { places: 20, pad: true }) writes '0.10000000000000000555in'. The documented padding adds trailing zeros to the rounded decimal, which here should read '0.10000000000000000000in'. Turning padding off leaves the same unintended digits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: toFixed exposes the binary value after decimal rounding falls back
- confidence: sure

## Converting a quantity to its own unit changes its stored value
- where: packages/quantity/src/view.ts:73 (QuantityView.to)
- scenario: With IMPERIAL_INCHES, qty(tag(0.1, unit(), 'ft')).to('ft', IMPERIAL_INCHES).value yields 0.10000000000000002 because multiplying by 12 and dividing by 12 does not cancel exactly. The same-unit conversion is documented in the code as exact.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equal scales are still applied in two arithmetic steps
- confidence: sure

## Converting a unit view drops its original implicit input unit
- where: packages/quantity/src/view.ts:84 (QuantityView.to)
- scenario: qty(12, unit('mm', { accepts: { in: 25.4 } })).parse('20mm') returns 20 because the unit kind includes the shown unit automatically. After .to('cm', METRIC_MM), the same explicitly unit-tagged text returns NaN, although '1in' still parses in converted units. Including mm: 1 explicitly in the original accepts table makes the same conversion retain the input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conversion rescales only explicitly accepted names
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 9 findings, files read: 7 -->
