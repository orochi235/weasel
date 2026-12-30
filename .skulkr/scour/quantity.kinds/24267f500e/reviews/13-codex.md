## A bare edit in a tagged byte field is interpreted in bytes
- where: packages/quantity/src/kinds/measure.ts:257 (bytesKind.parse)
- scenario: The tagged megabyte view in unitConversions.test.ts shows `1.5 MB` and parses `2 MB` as 2. Typing just `2` in that same view gives 0.000002 and displays `2 B`. A bare edit of the quantity's numeric value should use the tag's unit, as its stored value does.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts
- size: function
- cause: byte conversion applied to suffixless input
- confidence: sure

## Converting a tagged byte count can move a half-byte below the rounding tie
- where: packages/quantity/src/kinds/measure.ts:244 (bytesKind.format), packages/quantity/src/kinds/measure.ts:253 (bytesKind.speak)
- scenario: Present `tag(0.5005, bytes({ base: 1024 }), 'kB')`. That amount is 500.5 bytes and should round to 501 B, just as presenting untagged 500.5 does. The raw multiplication gives 500.49999999999994, so both the display and speech round down to 500 bytes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: binary multiplication before decimal rounding
- confidence: sure

## A registered unit without spoken names reads its lookup key instead of its symbol
- where: packages/quantity/src/kinds/measure.ts:19 (speakUnit)
- scenario: Register `{ name: 'widget', symbol: 'wdg' }` and present 12 with `unit('widget')`. The text is `12wdg` and the spoken text is `12 widget`. The documented fallback for a unit without spoken names or an Intl unit is its symbol, so speaking the same unit by name or symbol should both give `12 wdg`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lookup key passed as spoken fallback
- confidence: sure

## A constant whose lowercase spelling expands can read its own fraction as a different number
- where: packages/quantity/src/kinds/proportion.ts:192 (constantIn)
- scenario: Use `fraction({ of: { symbol: 'İ', value: 6, spoken: 'I' } })` for 3. Its text is `İ/2`, but the parser returns 12. Lowercasing expands the symbol to `i` plus a combining dot, and the parser uses that two-code-unit match length against the original string. It eats the slash and treats 2 as a trailing coefficient.
- evidence: read
- severity: low
- fix:
- size: function
- cause: folded-string offsets used on original text
- confidence: sure

## The Roman conversion helper documents a range check that happens after rounding
- where: packages/quantity/src/kinds/numeral.ts:25 (toRoman)
- scenario: A caller converting a decimal value of 3999.4 gets `MMMCMXCIX`, despite the helper promising undefined outside 1–3999. Likewise, 0.75 yields `I`. The whole-number display rounds before deciding how to write the value, so the helper's documentation should state that its range applies to the rounded value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documented range omits rounding
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 5 findings, files read: 5 -->
