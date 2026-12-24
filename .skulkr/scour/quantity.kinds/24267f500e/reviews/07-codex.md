## A dot-decimal seconds term changes value when the preceding unit is spelled min
- where: packages/quantity/src/kinds/measure.ts:219 (secondsTyped)
- scenario: In de-DE, typing `1m 0.010s` yields 60.01 seconds, but `1min 0.010s` yields 70 seconds. The latter bypasses the duration-specific decimal parser even though min is an accepted spelling for minutes. The general parser reads the dot as a grouping mark.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duration decimal grammar omits an accepted minute alias
- confidence: sure

## Lowercase ISO currency codes are accepted in display options but rejected in typed amounts
- where: packages/quantity/src/kinds/measure.ts:102 (parseCurrency)
- scenario: `currency('usd')` formats USD normally, and typing `USD 12.50` parses as 12.5, but typing `usd 12.50` with the same display returns NaN. The parser uppercases the configured code and only matches that uppercase spelling.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case-sensitive comparison of ISO currency codes
- confidence: sure

## Duration accepts days as a value unit but rejects days in typed text
- where: packages/quantity/src/kinds/measure.ts:165 (DURATION_UNITS)
- scenario: A duration tagged `d` formats the value 1 as `24:00:00`, and parsing `24h` with that tag returns 1. Typing `1d` for the same quantity returns NaN because the duration parser's unit table excludes both `d` and `day`, which the tagged-value path already recognizes.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/time.ts
- size: design
- cause: separate input and tag time unit tables
- confidence: sure

## Zoom switches from 2x to 200% after its own displayed value is committed
- where: packages/quantity/src/kinds/proportion.ts:365 (zoomParts)
- scenario: A zoom factor of 2.01 displays `2x`. Parsing the unchanged readout commits 2, which then displays as `200%`. The display switches notation before rounding even when the rounded multiplier lies on the percentage side of the cutoff.
- evidence: read
- severity: low
- fix:
- size: function
- cause: notation selected before multiplier rounding
- confidence: sure

## Scientific parsing can stall on a pasted superscript run with trailing junk
- where: packages/quantity/src/kinds/scientific.ts:52 (asENotation)
- scenario: Paste a long run of superscript digits followed by a letter into a scientific quantity field. The suffix pattern scans the remaining run from every successive digit before failing at the letter, so rejecting a malformed paste takes quadratic time on the UI thread.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unanchored greedy superscript suffix scan
- confidence: sure

## The Roman numeral parser rejects Unicode Roman numerals copied as text
- where: packages/quantity/src/kinds/numeral.ts:40 (fromRoman)
- scenario: Pasting `Ⅻ` or `ⅻ` into a Roman quantity field returns NaN, while pasting the equivalent `XII` or `xii` returns 12. Uppercasing preserves the Unicode numeral character, which the ASCII-only grammar rejects, and the numeric fallback rejects it too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: canonical validation before normalizing Roman numeral characters
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 6 findings, files read: 5 -->
