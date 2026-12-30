## Editing a tagged byte count without a suffix changes its unit
- where: packages/quantity/src/kinds/measure.ts:257 (bytesKind.parse)
- scenario: The converted view in unitConversions.test.ts stores 1.5 in MB and accepts `2 MB` as 2. Entering just `2` through the same view returns 0.000002 because the kind divides the bare number by one million. A bare edit of a quantity stored in MB should be in MB.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional conversion from bytes
- confidence: sure

## A registered byte-unit spelling works as a tag but fails when typed
- where: packages/quantity/src/kinds/measure.ts:257 (bytesKind.parse)
- scenario: Register `{ name: 'megabyte', symbol: 'MByte' }` with `registerUnit`. A byte display formats a value tagged `MByte` as megabytes through `bytesPer`, but entering `2 MByte` returns NaN. The parse table expands the spelling of `MB`, which still finds the original registration and never adds `MByte`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: different catalog lookups for parsing and tag conversion
- confidence: sure

## Speech falls back to the input name instead of the catalog symbol
- where: packages/quantity/src/kinds/measure.ts:19 (speakUnit)
- scenario: Register `{ name: 'furlong', symbol: 'fur' }` with no speech options, then present 2 with `unit('furlong')`. The display shows `2fur` and speaks `2 furlong`. The documented fallback for a catalog entry without spoken names is its symbol, so speech should be `2 fur`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw unit name passed as the speech fallback
- confidence: sure

## A coefficient in exponent notation cannot precede the constant e
- where: packages/quantity/src/kinds/proportion.ts:213 (parseConstantFraction)
- scenario: In `fraction({ of: 'e' })`, enter `1e-3e` to count 0.001 of Euler's number. The parser picks the first e, then rejects the text on both sides. It should read the numeric coefficient and apply the final e, as it does for `1e-3π` with the π display.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first constant match can be inside a numeric exponent
- confidence: sure

## Case folding shifts a custom constant's parse boundary
- where: packages/quantity/src/kinds/proportion.ts:192 (constantIn)
- scenario: Set `of: { symbol: 'İ', value: 2, spoken: 'I' }` and present 1. The display writes `İ/2`. Lowercasing expands `İ` into two code units, so the parser consumes the slash along with the symbol and treats the remaining `2` as a coefficient. The result is 4 instead of 1.
- evidence: read
- severity: low
- fix:
- size: function
- cause: folded string offsets used to slice the original
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 5 findings, files read: 5 -->
