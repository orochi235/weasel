## Relative countdowns skip the change from future zero to past zero
- where: packages/quantity/src/kinds/time.ts:167 (relativeKind.nextChange)
- scenario: An English countdown at exactly 0 seconds with rate −1 shows “in 0 sec.” and switches to “0 sec. ago” as soon as it becomes negative. The function schedules the first wake a full second later.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: zero always classified as receding
- confidence: sure

## Relative countdowns can wake after the current unit has already changed
- where: packages/quantity/src/kinds/time.ts:129 (counted)
- scenario: With `thresholds: { second: 59.5 }`, an offset of 60 seconds moving toward zero switches from minutes to seconds immediately below 60. The computed floor is 59.5, so the readout wakes roughly half a second late. Likewise, with `thresholds: { second: 120, minute: 1 }`, a countdown from 125 seconds switches from hours to seconds below 120, but the computed floor is overwritten with 60.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: floor omits truncation and earlier unit thresholds
- confidence: sure

## Instant parsing ignores the display time zone
- where: packages/quantity/src/kinds/time.ts:77 (instantKind.parse)
- scenario: On a UTC host, an instant shown as `2026-11-26 14:32` with an America/New_York display parses as 14:32 UTC instead of 19:32 UTC. Zone-less text goes straight to Date.parse. The same parser cannot read the display's time-only or many localized outputs at all, despite the comment promising the engine's own forms.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: host Date.parse used for configured wall time
- confidence: sure

## ISO instant formatting drops year padding and the era
- where: packages/quantity/src/kinds/time.ts:55 (isoParts)
- scenario: A UTC date for year 1 displays `1-01-01` instead of `0001-01-01`. The Gregorian era-relative year is also used for BCE dates, so distinct dates can display the same ISO text.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: locale calendar year copied into ISO output
- confidence: sure

## Finite out-of-range timestamps throw during presentation
- where: packages/quantity/src/kinds/time.ts:71 (instantKind.format)
- scenario: Presenting 1700000000000000 with an instant display and no unit treats the number as seconds and passes 1.7e18 ms to Intl. The timestamp is finite but outside the Date range, causing formatToParts to throw.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: finiteness check omits Date range
- confidence: sure

## Searching a text change at zero can hang
- where: packages/quantity/src/nextChange.ts:29 (searchedChange)
- scenario: `searchedChange(String, 0, 1)` finds a difference at every positive step and keeps halving down to Number.MIN_VALUE. There the tolerance product and midpoint both round to zero, so neither bound moves and the loop never finishes.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: bisection assumes representable progress
- confidence: sure

## The search skips text changes that reverse between its probes
- where: packages/quantity/src/nextChange.ts:24 (searchedChange)
- scenario: A custom status formatter shows “warning” only between 2 and 8 and “normal” otherwise. From 0 at rate 1, the search samples near 1 and 10 with the same text and ultimately returns Infinity, so a live display never wakes for the warning.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kind.ts
- size: design
- cause: sparse samples assume differences persist
- confidence: sure

## An exact-case short suffix can hide a longer accepted unit
- where: packages/quantity/src/number.ts:306 (unitEndingAt)
- scenario: `parseNumber('2Mm', { m: 1, mm: 0.001 }, 'en-US')` selects the exact suffix `m` and parses the leftover `2M` as two million. The documented longest accepted suffix is `mm`, which would give 0.002.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: exact matches are searched globally before length is considered
- confidence: sure

## Compound amounts reject unit names that contain digits
- where: packages/quantity/src/number.ts:288 (compoundValue)
- scenario: `parseNumber('1 m2 20 cm2', { m2: 10000, cm2: 1 }, 'en-US')` recognizes both unit names when walking the terms, then counts the digits in those names as extra numeric terms and returns NaN instead of 10020.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: numeric terms are rescanned without their unit boundaries
- confidence: sure

## The English separator fallback discards normalization of local digits
- where: packages/quantity/src/number.ts:86 (parseNumberIn)
- scenario: In `ar-EG`, `parseNumber('١,٢٣٤', undefined, 'ar-EG')` first normalizes the digits, but the Arabic shape leaves the ASCII comma untouched. The en-US retry starts from the original Arabic digits and returns NaN, although the digits and the fallback grouping are both supported independently.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: separator fallback restarts with unnormalized digits
- confidence: sure

## Grouped numbers with supplementary-plane digits fail to read back
- where: packages/quantity/src/number.ts:146 (readShape)
- scenario: In a runtime with Adlam digits, a grouped number for `ff-Adlm-GN` is measured with six UTF-16 code units per three-digit group. Parsing transliterates the digits to single-code-unit Latin digits, then requires six digits in each group, so the displayed text is rejected.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: grouping widths use UTF-16 length before digit normalization
- confidence: sure

## Unknown display options can break the decimal fallback
- where: packages/quantity/src/present.ts:98 (partsOf), packages/quantity/src/present.ts:115 (present)
- scenario: A document contains a custom scale display with `{ kind: 'grid-index', places: 256 }`, where `places` means the grid's slot count. An app without that registration chooses the decimal kind but passes it the custom display, so Intl throws for the invalid decimal precision instead of showing the saved value in decimal.
- evidence: read
- severity: medium
- fix: packages/quantity/src/nextChange.ts
- size: function
- cause: kind fallback leaves the incompatible options in place
- confidence: sure

## A replacement decimal kind's change hook is skipped for bare numbers
- where: packages/quantity/src/nextChange.ts:47 (nextChangeFor)
- scenario: Register a replacement `decimal` whose text changes only in a bounded interval and supply its exact `nextChange` hook. Bare numbers use the replacement to display, but their wake time is searched without the hook and can return Infinity. An explicit decimal tag makes the same hook run.
- evidence: read
- severity: medium
- fix: packages/quantity/src/present.ts
- size: function
- cause: scheduling resolves the implicit display differently from presentation
- confidence: sure

## Millisecond-tagged instants can lose a millisecond in formatting
- where: packages/quantity/src/kinds/time.ts:50 (epochMs)
- scenario: Tag `1073741824001` with `ms` and show it in UTC with three fractional-second digits. Multiplying by 0.001 and then 1000 yields approximately `1073741824000.9999`, which Intl truncates to the preceding millisecond. The shown fraction ends in `000` instead of `001`.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: round trip through fractional seconds
- confidence: sure

## The run-count override accepts an infinite test timeout
- where: packages/quantity/src/pbt.fixture.ts:9 (runs)
- scenario: A deep property test started with `WEASEL_PBT_RUNS=1e309` receives an infinite run count. Its companion `timeoutFor` also returns Infinity, so the helper fails to provide a usable finite run and timeout configuration.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: positive check accepts overflowed run counts
- confidence: sure

## The parseNumber documentation promises input the parser rejects
- where: packages/quantity/src/localized.ts:37 (parseNumber)
- scenario: A caller relying on the documented promise that `parseNumber` reads anything `parseSignedNumber` reads replaces the latter with the former. Input `0x10` used to yield 16 and now yields NaN, as the parser and its tests explicitly require.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: broader Number syntax promised for a decimal parser
- confidence: sure

## Currency parsing treats a trailing exponent sign as the amount's sign
- where: packages/quantity/src/number.ts:209 (numberWithin)
- scenario: Entering `$1e-` in a currency field produces −1. The exponent is incomplete, so the extraction leaves it outside the numeric run, then finds the trailing hyphen and uses it as the leading sign. Incomplete exponent text should be unreadable.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: minus signs anywhere outside the numeric run negate it
- confidence: sure

## Relative change scheduling treats “now” as two different strings
- where: packages/quantity/src/kinds/time.ts:168 (relativeKind.nextChange)
- scenario: An English relative display using `numeric: 'auto'` at +0.5 seconds and rate −1 reads “now” on both sides of zero. The function returns 0.501 seconds even though the first visible change is at 1.5 seconds, when the display reaches one second in the past.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: sign boundary assumed visible under automatic wording
- confidence: sure

## A finite change interval can overflow at the bisection midpoint
- where: packages/quantity/src/nextChange.ts:30 (searchedChange)
- scenario: With value `1.7e308`, rate `-1`, and text that changes below `1e307`, the bracket grows to roughly `[1.7e307, 1.7e308]`. Adding its endpoints yields Infinity, which becomes the upper bound and then the return value, though the change is about `1.6e308` time units away.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: midpoint adds large endpoints before halving
- confidence: sure

## Files read

packages/quantity/src/kinds/time.ts
packages/quantity/src/localized.ts
packages/quantity/src/memo.ts
packages/quantity/src/nextChange.ts
packages/quantity/src/number.ts
packages/quantity/src/pbt.fixture.ts
packages/quantity/src/places.ts
packages/quantity/src/present.ts
packages/quantity/src/quantity.ts

<!-- done: 19 findings, files read: 9 -->
