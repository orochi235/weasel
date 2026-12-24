## Duration speech reads floating-point subtraction residue aloud
- where: packages/quantity/src/kinds/measure.ts:197 (durationKind.speak)
- scenario: Format and speak 60.1 seconds with duration({ places: 16 }). The clock shows 1:00.1000000000000014 and speech reads the residual digits because hms subtracts 60 from the binary approximation to 60.1. The seconds component should be one tenth of a second.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subtraction before decimal decomposition
- confidence: sure

## Spelling minutes as min changes decimal seconds into thousands
- where: packages/quantity/src/kinds/measure.ts:220 (secondsTyped)
- scenario: In de-DE, typing 1m 0.010s yields 60.01 seconds, while typing 1min 0.010s yields 70 seconds. Both minute spellings are in DURATION_UNITS. The second spelling skips the duration-specific decimal rule and the generic parser removes the dot as a grouping separator.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: decimal seconds rule omits a supported minute spelling
- confidence: sure

## Currency amounts can use separators that their parser does not recognize together
- where: packages/quantity/src/kinds/measure.ts:102 (parseCurrency)
- scenario: In fr-CH with CHF, copy a grouped currency amount such as 1 234.50 CHF back into its input. The plain locale number parser expects a comma decimal, and the en-US fallback recognizes the dot but cannot remove the narrow no-break space between the thousands and hundreds. The amount should read back as 1234.50.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts
- size: function
- cause: currency parser uses plain-number separator patterns
- confidence: likely

## Ordinal input accepts suffixes that disagree with the whole number
- where: packages/quantity/src/kinds/numeral.ts:93 (ordinalKind.parse)
- scenario: An English ordinal field accepts 21th as 21 even though the same display writes 21st. A supplied ordinal suffix should agree with the English ordinal rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ordinal suffix is stripped without validation
- confidence: sure

## Constant fraction input silently turns subtraction into a negative coefficient
- where: packages/quantity/src/kinds/proportion.ts:246 (fractionKind.parse)
- scenario: Type π-2 into a fraction field configured with of: 'π'. The token is removed and the remaining -2 is multiplied by π, yielding approximately -6.28. The input is neither a fraction nor a coefficient followed by π and should be rejected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: constant token is stripped without validating its position
- confidence: sure

## Scientific multiplication syntax rejects a mantissa with a trailing decimal mark
- where: packages/quantity/src/kinds/scientific.ts:53 (asENotation)
- scenario: In en-US, a scientific input accepts 1.e3 as 1000 but rejects 1. × 10^3 as NaN. The same mantissa is valid in both forms, but the rewrite only recognizes mantissas ending in a digit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: notation rewrite imposes an extra mantissa constraint
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 6 findings, files read: 5 -->
