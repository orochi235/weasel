## Instant parsing ignores the time zone used to display the value
- where: packages/quantity/src/kinds/time.ts:77 (instantKind.parse)
- scenario: On a UTC host, formatting epoch zero with `instant({ iso: 'minute', timeZone: 'America/New_York' })` emits `1969-12-31 19:00`. In V8, parsing treats that string as host-local and returns −18000 seconds instead of 0. Date-only ISO text has the opposite default in Date.parse and is interpreted as UTC even when formatted at midnight in the viewer's local zone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Date.parse has no display-zone context
- confidence: sure

## Localized instant text with numeric dates can fail to parse in the same locale
- where: packages/quantity/src/kinds/time.ts:77 (instantKind.parse)
- scenario: With locale `en-GB`, UTC, and fields for numeric year and two-digit month and day, 26 November 2026 displays as `26/11/2026`. Date.parse does not read this day-first form, so the kind returns NaN for its own text.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: locale-aware output uses a locale-independent parser
- confidence: sure

## Finite offsets outside the Date range throw during instant formatting
- where: packages/quantity/src/kinds/time.ts:71 (instantKind.format)
- scenario: An instant at 8640000000001 seconds from the epoch passes the finite check but exceeds the Date limit of 8640000000000000 milliseconds. Both formatter paths call formatToParts and throw RangeError instead of producing a fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: finiteness check omits the Date range
- confidence: sure

## ISO instant output loses the era and omits year padding
- where: packages/quantity/src/kinds/time.ts:55 (isoParts)
- scenario: A UTC instant in ISO year 0000 (1 BCE) displays the same date as its counterpart in year 0001 (1 CE), with an unpadded year of `1`. ISO output needs to preserve the distinction and write four year digits in this range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw Gregorian year-of-era reused as the ISO year
- confidence: sure

## Relative countdowns can wake after the displayed direction changes
- where: packages/quantity/src/kinds/time.ts:167 (relativeKind.nextChange)
- scenario: With `relative({ smallest: 'minute' })`, a value of exactly zero and rate −1 shows `in 0 min.` and returns a 60-second sleep. Any small step into the past changes the text to `0 min. ago`, so the live display should wake just after zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero treated as receding even when heading into the past
- confidence: sure

## The generic change search skips temporary changes in displayed text
- where: packages/quantity/src/nextChange.ts:24 (searchedChange)
- scenario: A registered formatter displays `on` for 2 ≤ value < 3 and `off` everywhere else. Starting at 0 with rate 1, the search samples 1 and 10 and returns Infinity, missing the change at 2.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: exponential sampling assumes the original text never recurs
- confidence: sure

## Short exact-case unit suffixes hide longer case-insensitive matches
- where: packages/quantity/src/number.ts:306 (unitEndingAt)
- scenario: `parseNumber('2Cm', { cm: 1, m: 100 }, 'en-US')` matches the exact trailing `m` first and fails to parse `2C`. The documented longest match is `cm`, which should yield 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: case priority applied before suffix length
- confidence: sure

## Compound amounts fail when an accepted unit spelling contains digits
- where: packages/quantity/src/number.ts:287 (compoundValue)
- scenario: `parseNumber('2m2 3cm2', { m2: 10000, cm2: 1 }, 'en-US')` successfully identifies both terms by walking backward, but the second pass collects four digit runs, including the two unit-name digits, and returns NaN instead of 20003.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: numeric spans discarded before rescanning unit text
- confidence: sure

## Localized grouped numbers with supplementary-plane digits fail to parse
- where: packages/quantity/src/number.ts:146 (readShape)
- scenario: With `en-US-u-nu-mathbold`, Intl emits three digits per thousands group, each two UTF-16 code units long. The parser measures six, then transliterates to groups of three ASCII digits. The resulting shape check fails and the en-US fallback does not recognize the original digits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: code-unit widths used as digit counts
- confidence: sure

## A missing custom display kind can still make decimal fallback throw
- where: packages/quantity/src/present.ts:97 (partsOf)
- scenario: Open a document containing `{ value: 12, display: { kind: 'labelled', places: 'auto' } }` without its custom kind. Decimal fallback receives the custom option bag and passes `'auto'` to Intl as a fraction digit count. Both partsOf and present throw instead of showing the default decimal.
- evidence: read
- severity: medium
- fix: packages/quantity/src/nextChange.ts
- size: function
- cause: fallback kind receives the missing kind's options
- confidence: sure

## A replacement decimal kind's wake callback is skipped for bare values
- where: packages/quantity/src/nextChange.ts:49 (nextChangeFor)
- scenario: Register a replacement decimal kind that displays `on` for values from 2 through just below 3 and supplies a nextChange callback that returns 2 at value 0 and rate 1. The replacement formats a bare value, but nextChangeFor(0, 1) skips its callback and returns Infinity. Passing an explicit decimal display calls the callback.
- evidence: read
- severity: medium
- fix: packages/quantity/src/present.ts
- size: function
- cause: wake dispatch omits the implicit decimal display
- confidence: sure

## Relative countdown wakes late at fractional unit thresholds
- where: packages/quantity/src/kinds/time.ts:132 (counted)
- scenario: With a second threshold of 1.5, a value of 3 seconds and rate −1, the initial text is `in 0 min.`. It changes just below 2 seconds because the whole-second count falls from 2 to 1. The calculated wake is at 1.499 seconds, about half a second after the text changes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: transition floor uses the raw threshold despite comparing whole counts
- confidence: sure

## A later relative threshold can erase the boundary imposed by an earlier threshold
- where: packages/quantity/src/kinds/time.ts:132 (counted)
- scenario: With thresholds `{ second: 120, minute: 1 }`, a value of 121 seconds shows `in 0 hr.`. Counting down at rate −1, seconds take over just below 120 seconds. The scheduler uses the minute threshold's 60-second floor and sleeps 61.001 seconds.
- evidence: read
- severity: low
- fix:
- size: line
- cause: transition floor overwritten instead of retaining the maximum
- confidence: sure

## The localized parser's API docs promise input forms it deliberately rejects
- where: packages/quantity/src/localized.ts:37 (parseNumber)
- scenario: The documentation says parseNumber accepts anything parseSignedNumber reads, subject to the stated exception for empty text. A caller passing `0x10` gets 16 from parseSignedNumber and NaN from parseNumber because the latter deliberately accepts only finite decimal numbers. The reference needs to state that restriction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation equates different numeric grammars
- confidence: sure

## Retagging a literal quantity preserves its old value in the return type
- where: packages/quantity/src/quantity.ts:57 (retag)
- scenario: TypeScript accepts `const one: 1 = retag(1 as const, 2)`, though the result is 2. A tagged value with a literal `value` type has the same problem. Callers can preserve custom fields and the bare or tagged shape, but the value's type has to allow the replacement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: generic return preserves a type narrowed by the old value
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

<!-- done: 15 findings, files read: 9 -->
