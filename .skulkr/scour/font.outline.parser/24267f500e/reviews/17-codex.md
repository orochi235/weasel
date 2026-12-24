## DoubleWide faces can enter normal-width outline slots
- where: packages/font/src/outline/localFonts.ts:93 (STRETCHED, used by chooseFaces)
- scenario: An installed face reports `DoubleWide Bold`. Removing `bold` leaves `doublewide`, which the anchored `wide` alternative misses. If the family has no plain Bold, this face occupies its normal-width 700 slot and can change text width when rendering switches to outlines.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete width qualifier matching
- confidence: sure

## UK English instance names lose to earlier non-English records
- where: packages/font/src/outline/namedFace.ts:47 (nameRank)
- scenario: A variable font with no explicit instance PostScript name stores German `Fett` and UK English `Bold` for the instance subfamily, in that file order. Both Windows records rank 2 because only 0x0409 is recognized as English. The parser derives `Family-Fett` and rejects `Family-Bold` even though the font supplies the English name used for derivation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only US English language ID is recognized
- confidence: sure

## Missing-face errors omit accepted macOS instance aliases
- where: packages/font/src/outline/namedFace.ts:123 (noFaceNamed)
- scenario: A Skia-style font accepts `Skia-Regular_Bold` through the third name slot. When a caller mistypes that alias, the error's list of available names always excludes the macOS spelling, even when there are fewer than eight instances.
- evidence: read
- severity: low
- fix:
- size: line
- cause: diagnostic reads only the first two name slots
- confidence: sure

## A truncated UTF-16 name can match a different face
- where: packages/font/src/outline/nameTable.ts:47 (decodeName)
- scenario: A damaged Windows PostScript-name record ends in a single byte of its final UTF-16 code unit while its declared length still fits the table. The decoder returns the preceding characters as a complete name. Collection or instance selection can match that shorter name to the damaged face instead of skipping the record and trying the remaining names.
- evidence: read
- severity: low
- fix:
- size: line
- cause: partial UTF-16 code unit silently ignored
- confidence: sure

## A CFF2 default face loses embedding when selected by its instance alias
- where: packages/font/src/outline/opentypeParser.ts:125 (createOutlineFace)
- scenario: Open a CFF2 variable font whose default-coordinate Regular instance has a name distinct from the stored face's name ID 6. Selecting the stored name exposes embedding. Selecting the Regular instance name supplies a non-null instance and suppresses embedding, even though the unchanged font program draws those same default coordinates and needs no cut.
- evidence: read
- severity: low
- fix:
- size: function
- cause: embedding eligibility depends on presence of an instance rather than its coordinates
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 5 findings, files read: 4 -->
