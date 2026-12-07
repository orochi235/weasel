## Rounding a default scale-bar candidate can make it exceed the pixel limit
- where: packages/quantity/src/scaleBar.ts:93 (longestNice)
- scenario: With 1 pixel per base unit, an alternate unit of factor 1.234567890128, and maxPx of 2.469135780256, two alternate units fit exactly. The returned length is rounded up to 2.46913578026, so the resulting bar exceeds the limit even though a round length fits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: candidate rounded after the fit decision
- confidence: sure

## Scoped size resolution adds the frame's origin
- where: packages/quantity/src/scope.ts:64 (resolveScoped)
- scenario: Resolving a width of 5 in a child with scale { factor: 2, offset: 100 } yields a root width of 110. The frame origin should affect positions only, so the width is 10. The scopesOf documentation directs callers to resolveScoped for sizes as well as positions.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/unitScopes.ts
- size: function
- cause: position conversion reused for lengths
- confidence: sure

## A spin step can erase a finite starting value finer than twenty decimal places
- where: packages/quantity/src/spin.ts:94 (finiteSpin)
- scenario: ArrowUp from 1e-22 with step 1e-20 returns 1e-20 instead of approximately 1.01e-20. ArrowDown then returns zero, losing the original value. The precision guard checks the step alone, even though the starting value is an operand too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: starting operand omitted from precision guard
- confidence: sure

## An ordinary normalized tone seam can resolve to the previous band
- where: packages/quantity/src/tones.ts:93 (placeOf)
- scenario: toneAt(rarityTones([0.1, 0.9]), 0.3) returns common even though 0.3 is the first quarter of that range and marks the uncommon stop. Subtracting 0.1 first gives 0.19999999999999998, so the normalized fraction falls below 0.25.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: normalization moves an exact decimal seam below its threshold
- confidence: sure

## A cycle through left operands makes expression resolution run out of memory
- where: packages/quantity/src/unitExpr.ts:202 (resolveNode)
- scenario: A formula editor creates an add node, then accidentally assigns that same node as its left operand in memory. resolveUnitExpr keeps pushing it onto the spine forever. It should reject the cycle with an expression error, as it does for runaway nesting along recursive edges.
- evidence: read
- severity: low
- fix:
- size: function
- cause: iterative left walk has no cycle guard
- confidence: sure

## A fraction can round to zero because the denominator overflows before division
- where: packages/quantity/src/unitExpr.ts:54 (tokenize)
- scenario: With a system carrying in, resolve a fraction written as 1/ followed by 1 and 309 zeros and then in. The denominator becomes Infinity and the parser accepts the fraction as 0in, even though the quotient 1e-309 is representable. It should either preserve the quotient or reject the out-of-range literal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: denominator finiteness is never checked
- confidence: sure

## Formatting a large finite measure can produce literal Infinity
- where: packages/quantity/src/units.ts:140 (formatUnit)
- scenario: formatUnit(1e210, 'mm', METRIC_MM, { places: 100 }) produces Infinitymm. Shifting the decimal temporarily makes the number 1e310, which overflows, although the original finite number already needs no rounding at the requested precision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: intermediate decimal shift overflows
- confidence: sure

## Converting to the same unit can change the stored amount
- where: packages/quantity/src/view.ts:73 (QuantityView.to)
- scenario: qty(tag(0.1, unit('ft'), 'ft')).to('ft', IMPERIAL_INCHES).value is 0.10000000000000002 instead of 0.1. Multiplying by 12 and dividing by 12 still rounds the value even though the offsets cancel and the unit is unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: identical factors are multiplied and divided separately
- confidence: sure

## Converting from a unit alias can make the new text unparseable
- where: packages/quantity/src/view.ts:84 (QuantityView.to)
- scenario: qty(12, unit('″', { accepts: { in: 1 } })).to('ft', IMPERIAL_INCHES) displays 1ft but returns NaN when asked to parse 1ft. Before conversion, the parser accepts the shown inch symbol through the catalog. The conversion should preserve the ability to read the resulting view's own text.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: source acceptance is checked without catalog spellings
- confidence: sure

## Explicit scale-bar lengths can pick up a unit's origin offset
- where: packages/quantity/src/scaleBar.ts:66 (scaleBar)
- scenario: In a custom system with base m and a local station unit { factor: 1, offset: 100 }, a supplied length of 5 station units draws a 105 m bar. The offset locates the station origin and should not add 100 m to a distance. The default candidate path already excludes affine units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: position conversion used for explicit lengths
- confidence: sure

## A normalized ramp loses an infinite value at its own upper end
- where: packages/quantity/src/tones.ts:93 (placeOf)
- scenario: toneAt(rarityTones([0, Infinity]), Infinity) returns undefined because normalization computes Infinity divided by Infinity. The endpoint value should get the final legendary tone, consistent with the ramp's endpoint behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: endpoint normalization produces NaN
- confidence: sure

## Expression resolution can hide an overflow behind later division
- where: packages/quantity/src/unitExpr.ts:261 (resolveUnitExpr)
- scenario: Resolving 1e308 / (1e308 * 10) returns 0 instead of approximately 0.1 or an out-of-range error. The product overflows to Infinity, and division by that overflow produces a finite zero that passes the final finiteness check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only the final arithmetic result is checked for overflow
- confidence: sure

## Files read

packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 12 findings, files read: 7 -->
