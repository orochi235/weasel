## A duration tagged in minutes rounds down at a half-second tie
- where: packages/quantity/src/kinds/measure.ts:170 (durationKind.format), packages/quantity/src/kinds/measure.ts:198 (durationKind.speak)
- scenario: `present(tag(1.025, duration(), 'min'))` shows `1:01` and speaks one minute, one second. The equivalent 61.5 seconds shows `1:02` and speaks one minute, two seconds under the duration's half-away rounding rule. Multiplying by 60 first produces 61.49999999999999 and loses the tie before rounding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: binary unit conversion before decimal rounding
- confidence: sure

## A fraction counted in e misreads a decimal mantissa with a trailing point
- where: packages/quantity/src/kinds/proportion.ts:243 (fractionKind.parse)
- scenario: `parseAs('1.e3', fraction({ of: 'e' }))` returns 1.3 × e. The same scientific number written `1e3` returns 1000. The plain number parser accepts both spellings, but the constant-token check only recognizes an exponent when the preceding character is a digit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exponent detection checks only the preceding character
- confidence: sure

## Scientific parsing backtracks quadratically on malformed superscript text
- where: packages/quantity/src/kinds/scientific.ts:52 (asENotation)
- scenario: Pasting a long run of superscript digits followed by punctuation into a scientific-number field can stall parsing before it rejects the input. For example, with 50,000 superscript twos followed by a period, the unanchored replacement pattern retries the end anchor after successively shorter matches from every superscript digit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unanchored greedy superscript suffix match
- confidence: sure

## Files read
packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts
<!-- done: 3 findings, files read: 5 -->
