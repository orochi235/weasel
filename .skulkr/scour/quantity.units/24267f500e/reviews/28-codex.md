## A scale bar can exceed its pixel budget after selecting a fitting length
- where: packages/quantity/src/scaleBar.ts:93 (longestNice)
- scenario: With points as base, a cm factor of 72/2.54, pxPerUnit 1 and maxPx 14173.22834646, 500 cm fits at about 14173.2283464567 points. The selected length is rounded up to 14173.2283465, which exceeds maxPx even though shorter candidates fit.
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts
- size: line
- cause: candidate length rounded after checking fit
- confidence: sure

## Explicit scale-bar lengths apply a unit's point offset
- where: packages/quantity/src/scaleBar.ts:66 (scaleBar)
- scenario: A custom coordinate unit with factor 2 and offset 100 represents distances at twice the base-unit scale. A requested bar length of 5 of that unit spans 110 base units because resolveUnit converts it as a position. A 5-unit span should measure 10 base units, independently of where the unit's origin lies.
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts
- size: function
- cause: affine position conversion used for a length
- confidence: sure

## An arrow can step through an endless bound from a finite out-of-range value
- where: packages/quantity/src/spin.ts:64 (spinKey)
- scenario: ArrowDown from 10.5 with step 1, max 10 and endless 'max' returns 9.5. The documented recovery for an already out-of-range value is to land on 10 first. ArrowUp has the mirrored issue below an endless minimum.
- evidence: read
- severity: medium
- fix: packages/quantity/src/spin.ts
- size: function
- cause: recovery checks the proposed position but misses the starting position
- confidence: sure

## A finite value can lose its tone over an unbounded range
- where: packages/quantity/src/tones.ts:93 (placeOf)
- scenario: rarityTones([-Infinity, 100]) at 50 produces no tone because normalization computes Infinity / Infinity. Despite the infinite start, a finite reading should still get a tone. The same failure at the inclusive top occurs for rarityTones([0, Infinity]) at Infinity, where the ramp should return legendary just as it does for an infinity over a finite range.
- evidence: read
- severity: low
- fix: packages/quantity/src/tones.ts
- size: function
- cause: normalization of infinite endpoints yields NaN
- confidence: sure

## Converting a view loses parsing of its displayed unit when the source was accepted by an alias
- where: packages/quantity/src/view.ts:84 (QuantityView.to)
- scenario: qty(1, unit('in', { accepts: { '″': 1 } })) accepts its own '1in' text because the number parser expands aliases. Converted to ft using IMPERIAL_INCHES, the view displays '0.08ft', but parsing that text yields NaN. The target should be accepted when the source was accepted through any equivalent spelling.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: line
- cause: exact own-key test bypasses catalog alias expansion
- confidence: sure

## Converting a view to an equivalent unit spelling clears custom spoken names
- where: packages/quantity/src/view.ts:82 (QuantityView.to)
- scenario: A unit display for 'in' with custom spoken names ['drawing inch', 'drawing inches'] loses those names when converted to '″' in IMPERIAL_INCHES. Both names resolve to the same inch unit, so changing its spelling should preserve the custom spoken names just as converting to 'in' does.
- evidence: read
- severity: low
- fix: packages/quantity/src/view.ts
- size: function
- cause: literal name equality used for unit identity
- confidence: sure

## A unit conversion can change the tone of the same amount when the target reverses the axis
- where: packages/quantity/src/view.ts:76 (QuantityView.to)
- scenario: Use an affine unit system with base factor 1 and a reversed unit with factor -1. A value of 20 with tone stops at 0 (blue) and 10 (red) is red. Converting to the reversed unit yields -20 and stops at 0 and -10 in the original order. The view becomes blue even though it represents the same amount.
- evidence: read
- severity: low
- fix: packages/quantity/src/view.ts, packages/quantity/src/tones.ts
- size: design
- cause: tone rescaling assumes an increasing conversion
- confidence: sure

## Formatting a finite unit value can produce an Infinity label
- where: packages/quantity/src/units.ts:140 (formatUnit)
- scenario: formatUnit(1e300, 'px', PIXELS, { places: 10 }) returns 'Infinitypx'. The value is finite and already has no fractional digits. Shifting it to round at ten decimal places overflows before the exponent is shifted back.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts
- size: line
- cause: rounding temporarily scales a finite number out of range
- confidence: sure

## A known unit that looks like an exponent can silently disappear
- where: packages/quantity/src/unitExpr.ts:67 (tokenize)
- scenario: With a custom system carrying e2 as a unit with factor 3, '5e2' resolves to 500, while '5 e2' resolves to 15. The parser promises a supplied unit system makes any of its digit-bearing names available as a suffix, but the attached e2 has already been consumed as part of the number when it looks up the unit name.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts
- size: function
- cause: exponent lexing commits before checking for registered suffixes
- confidence: sure

## Compact fractions fail with known units that start with an operator
- where: packages/quantity/src/unitExpr.ts:29 (tokenize)
- scenario: With units { Hz: 1, '/min': 1 / 60 }, '2/min' resolves as two per minute, but '1/2/min' throws a scalar-over-measure error. A fraction attached to the known '/min' suffix should resolve as half per minute.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts
- size: function
- cause: fraction lookahead rejects known suffixes before name lookup
- confidence: sure

## A value exactly at a fractional tone seam can receive the earlier tone
- where: packages/quantity/src/tones.ts:93 (placeOf)
- scenario: A ramp over [0.1, 0.5] with stops at 0 and 0.5 assigns 0.3 to the first band. The inverse normalization produces about 0.49999999999999994. The midpoint belongs to the band starting at 0.5, which can change both the displayed color and the spoken name.
- evidence: read
- severity: medium
- fix: packages/quantity/src/tones.ts
- size: function
- cause: inverse normalization shifts exact decimal seam comparisons
- confidence: sure

## Converting a view to its own unit can change the amount
- where: packages/quantity/src/view.ts:73 (QuantityView.to)
- scenario: qty(tag(0.1, unit(), 'ft')).to('ft', IMPERIAL_INCHES).value gives 0.10000000000000002. A same-unit conversion is documented as exact, but multiplying by 12 and dividing back introduces roundoff.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: line
- cause: same-unit conversion still multiplies and divides by the factor
- confidence: sure

## Snapping a finite input can replace it with infinity
- where: packages/quantity/src/spin.ts:43 (stepsFrom)
- scenario: snapToStep(1e308, 0.1) returns Infinity. At this magnitude, tenths cannot change the representable value, so snapping should leave it finite. The intermediate multiplication by ten overflows.
- evidence: read
- severity: low
- fix: packages/quantity/src/spin.ts
- size: function
- cause: integer scaling has no representable-range check
- confidence: sure

## An explicit scale-bar length can lose significant digits in its label
- where: packages/quantity/src/scaleBar.ts:26 (labelDisplay)
- scenario: In an inches scope, lengths [1.000000000001] with pxPerUnit 100 produces a bar of 1.000000000001 inches labelled '1in'. The explicit-length path promises to use as many places as the specified length, but it derives that count from a value rounded to twelve significant digits.
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts
- size: function
- cause: explicit length precision is inferred after significant-digit rounding
- confidence: sure

## Files read

packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 14 findings, files read: 7 -->
