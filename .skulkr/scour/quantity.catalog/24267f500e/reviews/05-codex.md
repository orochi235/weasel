## A short lock list can freeze unlocked bands
- where: packages/quantity/src/bands.ts:121 (edgeReach)
- scenario: With edges [0, 1, 2] and locks [true], the length calculation treats the missing second flag as unlocked, but the all-locked check freezes the maximum at 2. The second band should be able to grow or shrink. An empty lock list similarly freezes all edges.
- evidence: read
- severity: medium
- size: line
- cause: vacuous check over supplied flags
- confidence: sure

## Replacing seams with their existing values creates a new array
- where: packages/quantity/src/bands.ts:52 (withSeams)
- scenario: Passing bands starting at 0 and 5 and seams [5] changes no values, yet returns a new array and new band objects. Callers using the documented reference-equality check will treat it as an edit.
- evidence: read
- severity: low
- size: function
- cause: unconditional copy
- confidence: sure

## Normalizing an already normalized band list creates a new array
- where: packages/quantity/src/bands.ts:23 (normalizeBands)
- scenario: Normalizing a list whose first band already starts at min returns a new array, breaking the module's documented no-op identity guarantee.
- evidence: read
- severity: low
- size: line
- cause: unconditional copy
- confidence: sure

## Catalog enumeration can order a new unit by an older alias
- where: packages/quantity/src/catalog.ts:155 (catalogUnits)
- scenario: Register furlong with symbol fur and then chain with symbol chn, then register a unit named fur. The fur unit appears before chain because the registry key fur was inserted with furlong, although chain's canonical name was registered first. The ordering can even put a custom unit in the middle of built-ins if its name was a built-in symbol such as mm.
- evidence: read
- severity: low
- size: design
- cause: ordering canonical names by shared spelling keys
- confidence: sure

## An endless slider can round a positive stop onto its finite endpoint
- where: packages/quantity/src/endless.ts:48 (beside)
- scenario: A slider with range 0 to 1e-20, step 1e-21, and an endless max has an actual track max of 1e-20 because the added stop rounds to 20 decimal places. Converting Infinity to the track and back returns the finite maximum, so infinity is unreachable even though the intended stop is representable.
- evidence: read
- severity: low
- size: function
- cause: rounding the stop to a fixed decimal-place cap
- confidence: sure

## A localized scientific exponent can trigger negative-end range spacing
- where: packages/quantity/src/composite.ts:47 (showsNegative)
- scenario: Present two positive subunit values with scientific({ form: 'e' }) and locale ar-EG. The mantissa uses Arabic-Indic digits and the exponent uses a minus sign. The ASCII-only digit check crosses the entire mantissa and finds the exponent's minus, so the range uses a spaced separator even though both endpoints are positive.
- evidence: read
- severity: low
- size: function
- cause: scanning through localized digits for a sign
- confidence: sure

## A finite edge move can be discarded when the computed span rounds to the old span
- where: packages/quantity/src/bands.ts:152 (scaleEdges)
- scenario: Moving the maximum of [-1e16, 0] to 1 with one unlocked band leaves the maximum at 0. The two span subtractions round to the same floating-point number, even though the endpoint itself has changed and can be represented exactly.
- evidence: read
- severity: low
- size: line
- cause: testing span equality instead of endpoint equality
- confidence: sure

## Locale negotiation keeps stale results when a display kind changes
- where: packages/quantity/src/fieldLocale.ts:24 (fieldLocale)
- scenario: Resolve de-DE before registering a decimal replacement that uses US number formatting but retains the locale-aware parser. The German field can now display 1.500 for 1.5 at three fixed places and read it as 1500. The locale probes would reject the replacement's mismatched German output on a fresh lookup, but the cached result bypasses them. Conversely, a fallback cached under a temporary replacement persists after that replacement is released.
- evidence: read
- severity: medium
- size: function
- cause: locale cache ignores the display-kind registry version
- confidence: sure

## Infinity labels with surrounding whitespace cannot round-trip
- where: packages/quantity/src/infinity.ts:39 (readInfinity)
- scenario: Use withInfinity(decimal(), 'no limit ') with a trailing space. Presentation emits that configured label, but parsing it trims the input and compares it with the untrimmed definition, so the label falls through to the numeric parser and returns NaN.
- evidence: read
- severity: low
- size: line
- cause: asymmetric whitespace normalization
- confidence: sure

## English case matching can override distinct localized infinity labels
- where: packages/quantity/src/infinity.ts:39 (readInfinity)
- scenario: Set the positive label to 'SINIR' and the negative label to 'sinir' in tr-TR. Turkish lowercases the former with dotless ı and keeps the latter with dotted i. Parsing the displayed negative label still matches the positive label first because the English lowercasing makes both 'sinir'. The built-in English spellings can use English matching independently.
- evidence: read
- severity: low
- size: function
- cause: English case fallback applied to custom labels
- confidence: sure

## Editing a caller-owned alias array makes catalog lookup disagree with its spellings
- where: packages/quantity/src/catalog.ts:51 (formOf)
- scenario: Register a unit with symbol aliases from a mutable array ['foo'], then replace that array's first item with 'bar'. The unit advertises 'bar' through unitSpellings, but catalogUnit('bar') finds nothing and catalogUnit('foo') still resolves the unit. Registration publishes keys once and retains the caller's array by reference.
- evidence: read
- severity: low
- size: line
- cause: mutable alias array shared with the caller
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

<!-- done: 11 findings, files read: 8 -->
