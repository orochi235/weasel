## Omitting trailing lock entries freezes unlocked bands
- where: packages/quantity/src/bands.ts:121 (edgeReach)
- scenario: With edges [0, 5, 10] and locks [true], the sum treats the second band as unlocked but the all-locked check freezes the max at 10. Resizing to 15 should leave the first band at length 5 and expand the second to length 10.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: all-locked check skips missing entries
- confidence: sure

## Rescaling can give a collapsed final band a negative length
- where: packages/quantity/src/bands.ts:171 (scaleEdges)
- scenario: Scale edges [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10] with eleven false locks to max 7. The first ten bands each add 0.7, accumulating to 7.000000000000001. The final edge is forced to 7, so the last band runs backward instead of staying collapsed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cumulative rounding followed by endpoint overwrite
- confidence: sure

## Applying unchanged seams emits a new band list
- where: packages/quantity/src/bands.ts:52 (withSeams)
- scenario: Applying seams [5] to two bands starting at 0 and 5 clones the list and both bands. A caller using the documented identity check emits a change for an unchanged partition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional cloning
- confidence: sure

## A reused alias sets a new canonical unit's list position
- where: packages/quantity/src/catalog.ts:155 (catalogUnits)
- scenario: Register a unit named widget with alias w, then a unit named gizmo, then a unit named w. The list places w before gizmo even though the canonical name w was registered later.
- evidence: read
- severity: low
- fix:
- size: function
- cause: alias and canonical registration share key insertion order
- confidence: sure

## Range formatting drops one of two different measures that share a glyph
- where: packages/quantity/src/composite.ts:42 (rangeEnds)
- scenario: presentRange(tag(2, unit('m')), tag(300, duration({ style: 'units' }))) in en-US writes 2–5m. The first endpoint is two meters and the second is five minutes. The first unit must remain visible because the m glyph represents different measures.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compares rendered text without part identity
- confidence: sure

## A decimal halfway point can snap away from the infinity stop
- where: packages/quantity/src/endless.ts:40 (endlessTrack)
- scenario: For endlessTrack(0, 0.1, 0.1, 'max'), fromTrack(0.15) returns 0.1 because 0.15 minus 0.1 is slightly less than 0.05. The midpoint should select infinity, as the inclusive half-gap test does when the midpoint is exactly representable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation in midpoint comparison
- confidence: sure

## Rounding removes infinity stops on very small ranges
- where: packages/quantity/src/endless.ts:48 (beside)
- scenario: endlessTrack(0, 1e-21, 1e-21, 'max') rounds the intended 2e-21 stop to 0. The returned track max falls below the finite max and the infinity stop cannot be selected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed decimal precision cap for tiny values
- confidence: sure

## Large finite band lengths overflow during proportional resizing
- where: packages/quantity/src/bands.ts:164 (scaleEdges)
- scenario: Scale [0, 1e200, 2e200] with both bands unlocked to max 4e200. Multiplying the first band's length by the free span overflows, yielding an infinite interior seam instead of 2e200.
- evidence: read
- severity: low
- fix:
- size: line
- cause: multiplies before dividing by the old free span
- confidence: sure

## A changed edge can be discarded when the total span rounds unchanged
- where: packages/quantity/src/bands.ts:152 (scaleEdges)
- scenario: With edges [0, 100], one unlocked band, and the min moved to 1e-15, subtracting the new min from the held max still rounds to 100. The original edges are returned even though the requested min is representable and reachable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no-op check compares rounded spans rather than endpoint positions
- confidence: sure

## Changing a registration's input aliases leaves lookup and spelling out of sync
- where: packages/quantity/src/catalog.ts:51 (formOf)
- scenario: Register a unit with a mutable aliases array containing 'widget', then replace that array element with 'widgets'. unitSpellings reports 'widgets', but catalogUnit still finds the registration using 'widget' and cannot find it using 'widgets'.
- evidence: read
- severity: low
- fix:
- size: line
- cause: retained mutable alias array beside a fixed key index
- confidence: sure

## Locale suitability stays cached after the display kinds it probes change
- where: packages/quantity/src/fieldLocale.ts:24 (fieldLocale)
- scenario: Resolve ar-EG while the built-in decimal kind is active. Then install a decimal override that preserves the built-in formatter but accepts only Latin digits when parsing, for example by rejecting Arabic-Indic digits before delegating to the built-in parser. An existing ar-EG cache entry still selects Arabic-Indic output the current parser rejects. A fresh probe would choose the Latin-digit tag. The reverse can happen when the override is released.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache key ignores display kind registry changes
- confidence: sure

## Custom infinity text with edge whitespace cannot be parsed as displayed
- where: packages/quantity/src/infinity.ts:39 (readInfinity)
- scenario: withInfinity(decimal(), 'no limit ') displays 'no limit ' for Infinity. Passing that exact text to parseAs trims the input but leaves the configured word unchanged for comparison, so the value falls through to NaN instead of reading as Infinity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace normalization applies only to user input
- confidence: sure

## A spoken infinity alias can override the displayed word for the other sign
- where: packages/quantity/src/infinity.ts:41 (readInfinity)
- scenario: withInfinity(decimal(), { text: 'uncapped', spoken: 'infinity', negative: 'Infinity' }) displays 'Infinity' for negative infinity. Parsing that displayed text yields positive infinity because the positive spoken alias is tested before the negative display text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sign order takes precedence over displayed spelling
- confidence: sure

## Localized bidi marks prevent signed infinity from parsing
- where: packages/quantity/src/infinity.ts:43 (readInfinity)
- scenario: Paste U+061C followed by '−∞' into an Arabic-locale field. The directional mark used before signs is accepted when reading ordinary numbers, but the infinity parser consumes neither the mark nor the sign and the result is NaN.
- evidence: read
- severity: low
- fix:
- size: function
- cause: infinity parsing bypasses bidi normalization
- confidence: sure

## Plural selection rounds away digits the unit readout keeps
- where: packages/quantity/src/kind.ts:69 (plural)
- scenario: In en-US, present(1.0001, unit('point', { places: 4 })) speaks '1.0001 point'. The numeric readout keeps four decimal places, but Intl.PluralRules rounds to three by default and selects the singular as if the value were 1. It should say '1.0001 points'.
- evidence: read
- severity: low
- fix:
- size: function
- cause: plural rules run at lower precision than the shown amount
- confidence: sure

## Scientific notation escapes number-part styling after the mantissa
- where: packages/quantity/src/kind.ts:82 (intlParts)
- scenario: intlParts(0.001, 'en-US', { notation: 'scientific' }) emits 1 as a number, then E, the exponent minus, and 3 as separate parts. The signed exponent is part of the number and a consumer styling the documented merged number run can only style the mantissa.
- evidence: read
- severity: low
- fix:
- size: line
- cause: digit-run classification omits exponent parts
- confidence: sure

## Files read

packages/quantity/src/bands.ts
packages/quantity/src/catalog.ts
packages/quantity/src/composite.ts
packages/quantity/src/endless.ts
packages/quantity/src/fieldLocale.ts
packages/quantity/src/index.ts
packages/quantity/src/infinity.ts
packages/quantity/src/kind.ts

<!-- done: 16 findings, files read: 8 -->
