## Collapsing unlocked bands can reverse the order of edges
- where: packages/quantity/src/bands.ts:160 (scaleEdges)
- scenario: Resize the max of [0.2, 0.5, 0.8] inward with locks [false, true]. The clamp sets the max to 0.5, but subtracting the held min yields 0.3 while the locked span is 0.30000000000000004. The free band gets negative length and its seam falls below the held min instead of collapsing onto it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: negative free span from cancellation at the reach boundary
- confidence: sure

## Omitted lock entries can make unlocked bands unresizable
- where: packages/quantity/src/bands.ts:121 (edgeReach)
- scenario: Calling scaleEdges([0, 10, 20], [true], 'max', 30) leaves the range fixed at 20. The length calculation treats the missing second lock as false, so the unlocked second band should be able to grow to 30.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: every tests only supplied lock entries
- confidence: sure

## Normalizing an already normalized partition changes its array identity
- where: packages/quantity/src/bands.ts:23 (normalizeBands)
- scenario: A caller normalizes [{ from: 0, data: 'a' }] to min 0 and compares the result by identity to skip its change callback, as the module documents. The function clones the array and reports a change on every call.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional copy before testing for a change
- confidence: sure

## Applying identical seams changes the partition identity
- where: packages/quantity/src/bands.ts:52 (withSeams)
- scenario: For bands starting at 0 and 5, applying seams [5] returns a newly allocated array. A caller using the documented identity check emits a change callback even when a drag leaves every seam in place.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional seam mapping
- confidence: sure

## Fractional scales can make an infinity stop decode as a finite endpoint
- where: packages/quantity/src/endless.ts:31 (endlessTrack)
- scenario: endlessTrack(0, 1, 1e-17, 'max') returns a track whose max is 1 because adding the step rounds back to 1. toTrack(Infinity) and toTrack(1) then give the same position, which fromTrack decodes as 1, making infinity unreachable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no representable-step fallback
- confidence: sure

## An earlier alias changes the order of later canonical unit registrations
- where: packages/quantity/src/catalog.ts:151 (catalogUnits)
- scenario: Register a unit with alias 'cubit', then register 'furlong', then register the canonical unit 'cubit'. The catalog lists cubit before furlong even though furlong's name was registered first. The alias reserved the position used to list cubit.
- evidence: read
- severity: low
- fix:
- size: design
- cause: canonical listing uses shared name-and-alias insertion order
- confidence: sure

## Editing a registration's input aliases makes catalog lookup disagree with its advertised spellings
- where: packages/quantity/src/catalog.ts:51 (formOf)
- scenario: Register a custom unit with aliases from a mutable array ['fur'], then replace that array's contents with ['furl']. unitSpellings reports 'furl', but catalogUnit still recognizes 'fur' and cannot find 'furl'. Registering the unit should keep a consistent set of aliases until it is released.
- evidence: read
- severity: low
- fix:
- size: line
- cause: registered forms retain the caller's alias array
- confidence: sure

## A range can drop a unit that only looks like the other endpoint's unit
- where: packages/quantity/src/composite.ts:42 (rangeEnds)
- scenario: Use a meter display for 2 and a duration in units for 300 seconds. The endpoints show '2m' and '5m' separately, but the range shows '2–5m', implying that both endpoints use the same measure even though the second is five minutes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measures are compared by rendered suffix alone
- confidence: sure

## A hyphen in a custom infinity word makes a positive range use negative spacing
- where: packages/quantity/src/composite.ts:47 (showsNegative)
- scenario: Format a range from 1 to positive infinity with the custom infinity text 'no-limit'. The separator becomes ' – ' even though neither end shows a minus sign. The hyphen inside the word is treated as a sign.
- evidence: read
- severity: low
- fix:
- size: line
- cause: non-digit prefix search matches hyphens inside words
- confidence: sure

## Decimal positions at an infinity-stop midpoint can snap toward the finite end
- where: packages/quantity/src/endless.ts:40 (endlessTrack)
- scenario: endlessTrack(0, 0.4, 0.1, 'max') places infinity at 0.5. fromTrack(0.45) returns 0.4 even though the two stops are equidistant and the same midpoint test chooses infinity for integer stops. Subtracting 0.4 from 0.45 produces a distance just below half of the requested gap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: midpoint comparison uses the requested step instead of actual stop distances
- confidence: sure

## Locale probe results survive changes to the display kinds they probe
- where: packages/quantity/src/fieldLocale.ts:24 (fieldLocale)
- scenario: A plugin temporarily replaces the decimal parser with one that returns NaN for non-English locales. Resolve de-DE while the plugin is registered, then release it. fieldLocale('de-DE') still returns en-US from the cache even though German formatting and parsing have been restored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: locale cache omits the display registry state
- confidence: sure

## Padded infinity labels fail to parse back as displayed
- where: packages/quantity/src/infinity.ts:39 (readInfinity)
- scenario: A display configured with withInfinity(decimal(), ' never ') shows that exact text for Infinity. Passing it back through parseAs returns NaN because the input is trimmed to 'never' and compared to the untrimmed label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: input and configured spellings are normalized differently
- confidence: sure

## A prefixed currency separates the minus sign into its own number part
- where: packages/quantity/src/kind.ts:82 (intlParts)
- scenario: Present -12 with currency('USD') in en-US. The HTML has a number part for '−', a currency part for '$', and a second number part for '12.00'. A renderer following the documented single number-part contract can pick up a standalone sign in place of the value digits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sign parts are labeled as numbers even when separated from digits
- confidence: sure

## Proportional scaling can overflow even when every output edge is finite
- where: packages/quantity/src/bands.ts:164 (scaleEdges)
- scenario: Resize [0, 1e155, 2e155] with both bands unlocked and the max moved to 4e155. The first scaled length multiplies 1e155 by 4e155 before dividing by 2e155, so the interior edge is Infinity instead of 2e155.
- evidence: read
- severity: low
- fix:
- size: line
- cause: multiplication precedes proportional division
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
