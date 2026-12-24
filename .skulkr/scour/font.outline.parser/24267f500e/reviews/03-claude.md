## A family's "Roman" or "Plain" face loses its 400 slot to a lighter "Book" face
- where: packages/font/src/outline/localFonts.ts:105 (styleQualifierCount), with WEIGHT_WORDS at :54
- scenario: macOS Avenir reports faces with style "Book" and "Roman". Both parse to 400/normal. "book" is in WEIGHT_WORDS, so "Book" counts 0 qualifiers. "roman" is not, so "Roman" counts 1 and loses the slot. The 400 slot gets the lighter Book outlines, and the Roman (regular) face is never registered. Canvas `400 Avenir` on the SDF tier draws Roman, so text changes weight when it crosses the outline-size threshold. Times ("Roman") and faces styled "Plain" are counted the same way, as qualified, so any "Condensed" or other sibling that also lands on 400 ties with them, and the tie goes to whichever face the browser listed first.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts
- size: line
- cause: "roman"/"plain" missing from the non-qualifier words
- confidence: likely

## Faces with different weights collapse onto one slot and one of them is dropped silently
- where: packages/font/src/outline/localFonts.ts:54 (WEIGHT_WORDS), :91 (numberedWeight), :168 (enableLocalFontOutlines dedupe)
- scenario: Avenir (macOS) ships both "Heavy" and "Black", and both map to 900. Hiragino Sans ships W0 and W1, and `Math.max(1, n) * 100` maps both to 100. Each pair has 0 qualifiers, so the dedupe keeps whichever face `queryLocalFonts` listed first and drops the other without counting it in `faces` or `kept`. The dropped face's outlines can't be reached at any weight. The fix should keep both faces, for example by putting Heavy at 800 when the family also has a Black, and W0 below 100.
- evidence: read
- severity: low
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: weight table maps distinct faces to one CSS weight
- confidence: likely

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 2 findings, files read: 2 -->
