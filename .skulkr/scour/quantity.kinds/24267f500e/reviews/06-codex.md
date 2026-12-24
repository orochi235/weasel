## Fractional seconds can turn into whole seconds after a minute alias
- where: packages/quantity/src/kinds/measure.ts:220 (secondsTyped)
- scenario: In de-DE, `parseAs('1m 0.005s', duration(), { locale: 'de-DE' })` reads 60.005 seconds. Typing the equivalent `1min 0.005s` reads 65 seconds because the fractional-seconds path accepts only `m`, then the general parser treats the dot as a thousands separator. Both minute spellings are in the duration unit table.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fractional-duration grammar omits the minute alias
- confidence: sure

## Byte amounts below one kilobyte ignore the requested precision
- where: packages/quantity/src/kinds/measure.ts:246 (byteScale)
- scenario: A profiler showing an average of 12.5 bytes per event with `bytes({ places: 1 })` displays and speaks 13 bytes. The requested precision applies after promotion to kilobytes, while the base-unit path unconditionally rounds to a whole byte.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hard-coded precision for the base unit
- confidence: sure

## Ordinal parsing accepts a suffix that belongs to a different number
- where: packages/quantity/src/kinds/numeral.ts:93 (ordinalKind.parse)
- scenario: An English ordinal field accepts the typo `21th` and commits 21. The formatter uses the English ordinal rule and renders `21st`, while the parser strips any English suffix without checking the rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suffix stripping without ordinal validation
- confidence: sure

## Zoom puts the percent sign on the wrong side in Turkish
- where: packages/quantity/src/kinds/proportion.ts:365 (zoomParts)
- scenario: With locale `tr-TR`, a 1.5 zoom factor displays as `150%`. The percent kind displays the same value as `%150` using Turkish percent formatting, and zoom already accepts that spelling through the shared parser.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded placement of the percent sign
- confidence: sure

## A malformed pasted exponent makes scientific parsing scan the same digits repeatedly
- where: packages/quantity/src/kinds/scientific.ts:52 (asENotation)
- scenario: Pasting `1 × 10` followed by 60,000 superscript digits and a stray `x` into a scientific field should reject the text promptly. The unanchored superscript match retries from each digit after scanning to the stray character and failing its end anchor, giving the malformed paste quadratic work before rejection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unanchored greedy match for a trailing exponent
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 5 findings, files read: 5 -->
