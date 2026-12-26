## Re-enabling machine fonts shares a failed registration and cannot retry its load
- where: packages/font/src/outline/localFonts.ts:262 (registerLocalFontOutlines)
- scenario: A machine-font registration is still held after its first FontData.blob() read fails. A second machine-font request gets a fresh FontData for the same face after the transient read failure clears. The sharing branch retains the failed slot and discards the new source. The outline loader treats failed slots as terminal, so the second request still has no outline even though it can read the font.
- evidence: read
- severity: medium
- size: line
- cause: sharing checks registration ownership without checking load status
- confidence: sure

## Localized bold and italic styles enter the regular upright slot
- where: packages/font/src/outline/localFonts.ts:89 (parseFontStyle)
- scenario: Local Font Access supplies a localized French subfamily style such as "Gras Italique". Neither word matches the English weight and slant scans, so the face competes for 400/normal and never registers in 700/italic. A bold italic request cannot use that face's outline.
- evidence: read
- severity: low
- size: design
- cause: variant inference relies on English style strings
- confidence: likely

## Named instance lookup can exhaust its budget decoding the same shared name strings
- where: packages/font/src/outline/namedFace.ts:69 (namesIn)
- scenario: An OpenType collection shares a name table across variable members with distinct directories, with overlapping instance name IDs. The cached lookup still decodes and charges each requested ID on every member, even when it has already returned that string from the same table. An extensively shared collection can hit the four-times-file-size limit and reject even an explicitly named face whose records were already read. Memoizing decoded names by ID within the shared table would allow the lookup to reuse the previous results.
- evidence: read
- severity: low
- size: function
- cause: memoization stops at the record index
- confidence: likely

## Tagged English name records lose to earlier non-English names
- where: packages/font/src/outline/namedFace.ts:51 (nameRank)
- scenario: A variable font with a format 1 name table has a French subfamily record followed by English whose language ID refers to an en-US language tag, and omits the instance PostScript name. Both UTF-16 records receive the same rank and the French name supplies the derived PostScript suffix. A caller asking for the English-derived name receives a missing-instance error.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts
- size: function
- cause: format 1 language tags are never resolved
- confidence: sure

## Non-Roman Macintosh instance names are decoded as Latin-1
- where: packages/font/src/outline/namedFace.ts:72 (namesIn)
- scenario: A Mac variable font has a Japanese Macintosh subfamily name record and no Unicode or explicit instance name. The lookup decodes its multibyte name as one character per byte, so the macOS-style name built from the subfamily cannot match the actual name containing the Japanese text.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts
- size: function
- cause: Macintosh decoding handles Roman encoding alone
- confidence: likely

## Name records can point into the name table's own metadata
- where: packages/font/src/outline/nameTable.ts:32 (nameRecords)
- scenario: A font collection has a damaged first name ID 6 record whose string offset puts it inside the name record array, followed by a good name ID 6 record for the same member. The first record passes the table-end and length checks, and the stored-face lookup takes the decoded record bytes as its name. Asking for the member by its good PostScript name then fails. The reader should discard the record whose string lies outside the string storage area.
- evidence: read
- severity: low
- size: function
- cause: string bounds check only the upper end of the table
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts
packages/font/src/outline/outlineDom.ts

<!-- done: 6 findings, files read: 5 -->
