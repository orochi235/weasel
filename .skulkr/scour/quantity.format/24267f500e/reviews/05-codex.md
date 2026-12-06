## Instant parsing ignores the display time zone and locale
- where: packages/quantity/src/kinds/time.ts:77 (instantKind.parse)
- scenario: In a Los Angeles browser, format an instant with `iso: 'minute', timeZone: 'UTC'` as `2026-11-26 14:32` and parse that text back with the same display. The zone-free string is interpreted in Los Angeles, moving the instant eight hours. A German medium-date readout or an hour-and-minute-only readout can also fail to parse at all despite the comment promising to read the engine's output.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: host Date.parse receives display text without its formatting context
- confidence: sure

## Instant formatting throws for finite timestamps outside the Date range
- where: packages/quantity/src/kinds/time.ts:70 (instantKind.format)
- scenario: Present 9e12 seconds with `instant({ timeZone: 'UTC' })`. The finite 9e15 millisecond timestamp passes the guard and Intl throws a RangeError. An unrenderable date should use the existing numeric fallback so a large edited value does not break the readout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: finiteness check omits the Date range
- confidence: sure

## ISO instant formatting loses the year width and era
- where: packages/quantity/src/kinds/time.ts:57 (isoParts)
- scenario: Format `0001-01-01T00:00:00Z` as an ISO date in UTC. The year part is `1`, so the text is `1-01-01` instead of `0001-01-01`. January 1 of ISO year 0000 also has Gregorian year-of-era 1 and produces the same text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unpadded year-of-era used as an ISO year
- confidence: sure

## Fractional seconds can format one millisecond before the represented instant
- where: packages/quantity/src/kinds/time.ts:50 (epochMs)
- scenario: With a UTC instant display including three fractional second digits, format 1.001 untagged seconds from the epoch. Multiplication yields 1000.9999999999999 ms, which Intl truncates to 1000 ms. The displayed time loses the millisecond that the same parser returns for an explicitly zoned 1.001-second timestamp.
- evidence: read
- severity: low
- fix:
- size: function
- cause: floating-point conversion immediately before millisecond truncation
- confidence: sure

## Relative timing skips the sign change when starting at zero and counting down
- where: packages/quantity/src/kinds/time.ts:167 (relativeKind.nextChange)
- scenario: Start a default English relative readout at 0 seconds with rate −1. It initially shows future zero and changes to past zero as soon as the value becomes negative, but the helper schedules its first wake after a full second. With `smallest: 'minute'`, it schedules a full minute.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unsigned receding calculation ignores the sign transition at zero
- confidence: sure

## Fractional relative thresholds delay the wake on a unit demotion
- where: packages/quantity/src/kinds/time.ts:168 (relativeKind.nextChange)
- scenario: Set `thresholds: { second: 1.5 }` and count down at rate −1 from 2 seconds. The formatter switches from minutes to seconds just below 2, but the helper waits about 0.501 seconds because it uses 1.5 as the floor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: promotion compares truncated counts but the wake calculation uses raw thresholds
- confidence: sure

## Negative cache capacity hangs the eviction loop
- where: packages/quantity/src/memo.ts:15 (remembered)
- scenario: Call `remembered(new Map(), 'en-US', make, -1)`. After removing the only entry, the loop still sees size 0 greater than −1 and repeatedly deletes a nonexistent key. The helper should terminate for this capacity, whether it rejects it or treats it as zero. Current production callers use the default capacity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: eviction loop accepts a capacity below zero
- confidence: sure

## The fallback wake search skips temporary text changes
- where: packages/quantity/src/nextChange.ts:24 (searchedChange)
- scenario: Register a formatter whose value shows a warning only between 2 and 3, then animate from 0 at rate 1. The exponential probes jump from about 1 to about 10 and miss the entire warning. The search reports Infinity although the readout changes after two seconds.
- evidence: read
- severity: medium
- fix: packages/quantity/src/nextChange.ts, packages/quantity/src/kind.ts
- size: design
- cause: sampling assumes a changed label cannot revert between probes
- confidence: sure

## A scientific live readout starting at zero can hang in the wake search
- where: packages/quantity/src/nextChange.ts:29 (searchedChange)
- scenario: Call `nextChangeFor(0, 1, scientific(), { locale: 'en-US' })`. Zero has its own text and every positive representable probe has a scientific exponent. Bisection reaches `lo = 0` and `hi = Number.MIN_VALUE`. The tolerance underflows to zero and the midpoint rounds to zero, so neither bound changes and the loop never exits.
- evidence: read
- severity: high
- fix:
- size: line
- cause: bisection has no representable-progress guard
- confidence: sure

## The default decimal replacement's wake callback is bypassed for untagged quantities
- where: packages/quantity/src/nextChange.ts:45 (nextChangeFor)
- scenario: Replace the decimal kind with a timer-aware decimal formatter and call `nextChangeFor(0, 1)`. Rendering looks up the registered replacement through the implicit decimal display, but scheduling sees an undefined display and uses the sampling fallback. Supplying `decimal()` explicitly makes the same number use the registered callback.
- evidence: read
- severity: medium
- fix: packages/quantity/src/present.ts
- size: function
- cause: scheduling resolves the default display differently from formatting
- confidence: sure

## Relative scheduling can wake before auto wording changes
- where: packages/quantity/src/kinds/time.ts:168 (relativeKind.nextChange)
- scenario: Starting from 0.25 seconds at rate −1 with `relative({ numeric: 'auto' })` in English, the callback returns 0.251 seconds. At that point both the previous positive zero count and the new negative zero count display `now`. The first text change is approximately 1.25 seconds after the starting point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: countdown uses the signed count boundary without checking the auto label
- confidence: sure

## A lower unit threshold can override the last promotion floor
- where: packages/quantity/src/kinds/time.ts:133 (counted)
- scenario: Set `thresholds: { second: 120, minute: 1 }` and count down at rate −1 from 120 seconds. The formatter shows hours at 120 and seconds just below 120, but the wake code waits about 60 seconds because it has overwritten the 120-second floor with the 60-second floor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: promotion overwrites the floor instead of retaining the largest one
- confidence: sure

## parseNumber promises Number-compatible syntax that it rejects
- where: packages/quantity/src/localized.ts:37 (parseNumber)
- scenario: `parseSignedNumber('0x10')` returns 16 but `parseNumber('0x10', undefined, 'en-US')` returns NaN. The localized API advertises everything the signed reader accepts, while the parser explicitly restricts typed amounts to decimal notation. The public description should match that restriction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation predates the stricter numeric grammar
- confidence: sure

## Longest unit matching can lose to a shorter exact-case suffix
- where: packages/quantity/src/number.ts:306 (unitEndingAt)
- scenario: Parse `2MM` with `{ mm: 0.1, M: 1000 }`. The case-insensitive longest match is `mm`, but the exact-case scan selects `M` first. The leftover `2M` is then read as two million and scaled again, returning two billion instead of 0.2 as the public longest-match rule indicates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: case precedence is applied across different suffix lengths
- confidence: sure

## Canonical unit names are missing from accepted spellings
- where: packages/quantity/src/number.ts:226 (withSpellings)
- scenario: `parseNumber('2foot', { ft: 12 }, 'en-US')` returns NaN, although `2ft` and `2′` both return 24 and the catalog identifies `foot` as the canonical name for both. Accepting the canonical name as the table key does work in the opposite direction.
- evidence: read
- severity: low
- fix: packages/quantity/src/catalog.ts
- size: function
- cause: spelling expansion omits the catalog entry's name
- confidence: sure

## Compound parsing mistakes digits in unit names for amount digits
- where: packages/quantity/src/number.ts:288 (compoundValue)
- scenario: With `{ m2: 1, cm2: 0.0001 }`, the parser accepts `1m2` and `20cm2` separately but rejects `1m2 20cm2`. The backward walk finds the two valid terms, then the global digit scan counts the two suffix digits as extra quantities. It should use the numeric spans already identified in each term.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: amount extraction rescans unit text for digits
- confidence: sure

## Compound parsing rejects a trailing decimal point accepted on a single term
- where: packages/quantity/src/number.ts:273 (termNumberEndingAt)
- scenario: With feet and inches accepted, `5.ft` reads as 60 inches, but adding ` 3in` makes `5.ft 3in` unreadable. The compound reader requires a digit immediately before each unit, even though the single-value grammar accepts an empty fraction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: single-term and compound decimal grammars disagree
- confidence: sure

## A hyphen outside the amount can turn a positive currency amount negative
- where: packages/quantity/src/number.ts:209 (numberWithin)
- scenario: Parse pasted currency text `US-Dollar 12.50` with `currency('USD')` and `en-US`. The extracted amount starts unsigned, but the hyphen inside the surrounding label makes the parser return −12.5. The label's punctuation should not become the amount's sign.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sign detection scans the entire wrapper
- confidence: sure

## Reciprocal scaling drops representable results for very small unit factors
- where: packages/quantity/src/number.ts:237 (scaled)
- scenario: `parseNumber('1e10 tiny', { tiny: 1e-310 }, 'en-US')` returns zero even though the converted value is about 1e-300 and representable. The precision shortcut divides by a reciprocal that has overflowed to Infinity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reciprocal optimization assumes the reciprocal is finite
- confidence: sure

## An unregistered kind's private options can crash the decimal fallback
- where: packages/quantity/src/present.ts:97 (partsOf)
- scenario: Open a saved tag with display `{ kind: 'custom', places: -1 }` in an app without that kind. Resolution selects decimal, but the formatter receives the custom display's `places` and passes −1 to Intl. Both `partsOf` and `present` throw instead of showing a decimal while preserving the tag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback kind receives the missing kind's private options
- confidence: sure

## The README's hex display cannot read back its own output
- where: packages/quantity/src/present.ts:143 (parseAs)
- scenario: Register the hex kind exactly as shown in the README and format 255. It shows `0xff`, but `parseAs('0xff', { kind: 'hex' })` returns NaN because the example supplies no parser and the fallback reads decimal amounts only.
- evidence: read
- severity: low
- fix: packages/quantity/README.md
- size: line
- cause: the example omits the custom grammar's parser
- confidence: sure

## Retag exposes the original numeric literal type after changing its value
- where: packages/quantity/src/quantity.ts:57 (retag)
- scenario: `const next: 3 = retag(3, 4)` type-checks, but `next` holds 4. Likewise, retagging a const object with `value: 3` preserves the stale literal type, so downstream literal-based checks can be wrong.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the generic result type promises the original value subtype
- confidence: sure

## Compact formatting drops locale sign marks when it switches to a suffix
- where: packages/quantity/src/number.ts:72 (formatCompactIn)
- scenario: In `ar-EG`, display −999 and −2000 with `formatCompact`. The plain branch keeps the Arabic Letter Mark that Intl emits before the minus. The suffix branch formats a positive mantissa and prepends a bare minus, dropping that directional mark when a Latin suffix joins the RTL text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the compact branch adds the sign outside locale formatting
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

<!-- done: 23 findings, files read: 9 -->
