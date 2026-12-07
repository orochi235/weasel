## A short lock array prevents the range from resizing
- where: packages/quantity/src/bands.ts:121 (edgeReach)
- scenario: `scaleEdges([0, 5, 10], [true], 'max', 15)` returns the original edges. The scaling loop treats the missing second flag as unlocked, so it should keep the first span at 5 and expand the second span to 10.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: every checks only supplied lock flags
- confidence: sure

## Proportional resizing can overflow or underflow even with finite track endpoints
- where: packages/quantity/src/bands.ts:164 (scaleEdges)
- scenario: `scaleEdges([0, 1e160, 2e160], [false, false], 'max', 4e160)` returns an infinite interior seam past the finite maximum. Both bands have equal lengths, so the seam should land at 2e160. The same multiply-first calculation can zero out interior spans at very small scales.
- evidence: read
- severity: low
- fix:
- size: line
- cause: multiplying lengths before dividing by the free span
- confidence: sure

## Mutating an alias array after registration makes the catalog disagree with itself
- where: packages/quantity/src/catalog.ts:51 (formOf)
- scenario: Register `{ name: 'furlong', symbol: { text: 'fur', aliases } }` with an ordinary mutable array `aliases = ['fl']`, then push `'furl'` into that array. `unitSpellings('fur')` claims `'furl'` is recognized, but `catalogUnit('furl')` returns undefined. The registered spellings and lookup should agree until the unit is re-registered.
- evidence: read
- severity: low
- fix:
- size: line
- cause: registered forms retain the caller's alias array
- confidence: sure

## Custom units can appear in the order their aliases first appeared
- where: packages/quantity/src/catalog.ts:155 (catalogUnits)
- scenario: Register a unit named `alpha` with alias `gamma`, then units named `beta` and `gamma`. The list puts `gamma` before `beta` because the alias inserted that registry key early. The documented order by first registration of each name is alpha, beta, gamma.
- evidence: read
- severity: low
- fix:
- size: design
- cause: canonical name order taken from the spelling registry
- confidence: sure

## CSS length units in the catalog can produce unitless preference values
- where: packages/quantity/src/catalog.ts:66 (BUILTIN)
- scenario: A numeric preference declared with `prefUnit(METRIC_MM, 'cm')` resolves to centimeters, but the catalog's centimeter entry has no `css` value. Preference CSS export writes a bare number such as `2`, so using the custom property as a width fails instead of applying `2cm`. The millimeter and inch entries also omit their CSS units.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing CSS metadata on built-in absolute lengths
- confidence: sure

## Arabic scientific ranges treat a negative exponent as a negative endpoint
- where: packages/quantity/src/composite.ts:47 (showsNegative)
- scenario: Present the positive range 0.01 to 0.02 with `scientific({ form: 'e' })` in `ar-EG`. The mantissas use Arabic-Indic digits, which match JavaScript's ASCII-based `\\D`, so the check reaches the exponent's minus sign and inserts a spaced dash. The same positive range in English uses the unspaced separator.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ASCII digit test fails to stop at a localized mantissa
- confidence: sure

## Literal suffixes can be removed along with a shared range unit
- where: packages/quantity/src/composite.ts:29 (measureTail)
- scenario: A registered display kind emits a number, then a space, a unit, and a closing literal parenthesis, with a separate opening literal before the number. A range of `(2 m)` and `(5 m)` becomes `(2–(5 m)` because the closing delimiter is stripped from the first endpoint along with the shared unit. Both endpoint delimiters should be retained.
- evidence: read
- severity: low
- fix:
- size: function
- cause: trailing literals treated as part of the measure regardless of content
- confidence: sure

## Small slider steps can erase the infinity stop
- where: packages/quantity/src/endless.ts:48 (beside)
- scenario: `endlessTrack(0, 1e-20, 1e-21, 'max')` returns a track maximum of 1e-20, identical to the finite maximum, because the stop is rounded to 20 decimal places. The representable stop at 1.1e-20 should allow a slider to reach infinity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: capped decimal-place rounding applied to track stops
- confidence: sure

## A temporary display registration can persistently change the default number locale
- where: packages/quantity/src/fieldLocale.ts:24 (fieldLocale)
- scenario: Before the first `fieldLocale('de-DE')` call, temporarily register a decimal display whose formatter emits text its parser rejects. The probes call the registered formatter even for locale discovery, then cache `en-US` when the probes fail. Releasing the registration restores decimal support for German, but German fields continue to use English separators until the cache entry is evicted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caching probe results across changes to the display registry
- confidence: sure

## An infinity label with surrounding whitespace fails to read back
- where: packages/quantity/src/infinity.ts:39 (readInfinity)
- scenario: With `withInfinity(decimal(), ' never ')`, the formatted infinity text is `' never '`. Passing that text to `parseAs` returns NaN, since the parser trims the input but compares it against the untrimmed configured label. It should read back as positive infinity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: asymmetric whitespace normalization
- confidence: sure

## Localized negative infinity copied from Intl is rejected
- where: packages/quantity/src/infinity.ts:35 (readInfinity)
- scenario: Paste `(-Infinity).toLocaleString('ar-EG')` into a quantity field. Intl puts an Arabic letter mark before the minus sign. The infinity reader fails to recognize the sign behind that mark and the numeric parser rejects the infinity glyph. The same sign decoration is already accepted on finite numbers.
- evidence: read
- severity: low
- fix: packages/quantity/src/number.ts
- size: function
- cause: infinity parsing skips localized sign normalization
- confidence: sure

## Locale-insensitive fallback can reverse a custom infinity label's sign
- where: packages/quantity/src/infinity.ts:39 (readInfinity)
- scenario: Under `tr-TR`, use a custom infinity display with positive label `'ISI'` and negative label `'isi'`. These have distinct Turkish lowercase forms, but parsing the displayed negative label returns positive infinity because the positive label matches through the English lowercase fallback first.
- evidence: read
- severity: low
- fix:
- size: function
- cause: English case folding applied to custom labels before localized matches are exhausted
- confidence: sure

## An unchanged seam update returns a new array
- where: packages/quantity/src/bands.ts:52 (withSeams)
- scenario: For bands starting at 0 and 10, call `withSeams(bands, [10])`. The result is a fresh array with the same boundaries, so a caller relying on the module's documented identity check treats this as a change and fires a redundant callback. `normalizeBands` also returns a new array when the first start is already normalized.
- evidence: read
- severity: low
- fix:
- size: function
- cause: copying bands before checking whether any start changes
- confidence: sure

## Number parts can retain an ASCII minus sign after a currency prefix
- where: packages/quantity/src/kind.ts:58 (numberPart)
- scenario: Call `numberPart(-12, 'nl-NL', { style: 'currency', currency: 'EUR' })`. Dutch currency formatting puts the euro sign before the minus, so the leading-only substitution leaves an ASCII hyphen in the returned run. The helper promises a real minus sign and should normalize the Intl minus-sign part wherever it appears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacing a leading character instead of the Intl sign part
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

<!-- done: 14 findings, files read: 8 -->
