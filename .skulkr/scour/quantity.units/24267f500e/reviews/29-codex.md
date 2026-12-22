## Page Down from positive infinity skips the finite maximum
- where: packages/quantity/src/spin.ts:64 (spinKey)
- scenario: With min 0, max 5, step 1 and both ends endless, Page Down from Infinity jumps from track position 6 to -1. The lower-bound guard returns 0. The inward movement from the infinity stop should first land on 5.
- evidence: read
- severity: medium
- size: function
- cause: coarse movement bypasses the source infinity boundary
- confidence: sure

## Reversing a stepped tone ramp changes the color at its seams
- where: packages/quantity/src/tones.ts:51 (rescaledTones)
- scenario: An absolute ramp with red from 0 and blue from 10 gives blue at 10. Mapping values by n => -n creates two starts at -10, with red after blue. At -10 the last matching start wins and yields red, violating the promise that the same amount keeps its tone.
- evidence: read
- severity: medium
- size: design
- cause: reversed intervals retain ascending seam ownership
- confidence: sure

## Formatting infinity in a reversed unit keeps the base-unit sign
- where: packages/quantity/src/units.ts:143 (formatUnit)
- scenario: In a coordinate system with an upward base axis and a downward display axis whose factor is -1, formatting positive infinity on the downward axis returns `∞`. Finite positive coordinates already become negative on that axis, and converting the same infinity through QuantityView.to yields negative infinity. The formatted value should be `-∞`.
- evidence: read
- severity: low
- size: line
- cause: nonfinite formatting precedes the signed unit conversion
- confidence: sure

## Converting a quantity drops the source unit from accepted input
- where: packages/quantity/src/view.ts:85 (QuantityView.to)
- scenario: A field built with `qty(18, unit('in', { accepts: { ft: 12 } }))` accepts `18in` before switching to feet. After `.to('ft', IMPERIAL_INCHES)`, the parser accepts feet but rejects `18in` instead of returning 1.5. The original display added inches implicitly and the conversion only rescales explicit entries.
- evidence: read
- severity: medium
- size: function
- cause: rescaling omits the implicitly accepted source unit
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts
<!-- done: 4 findings, files read: 7 -->
