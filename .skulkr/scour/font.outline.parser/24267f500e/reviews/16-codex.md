## Local font results count registrations removed during notification
- where: packages/font/src/outline/localFonts.ts:268 (registerLocalFontOutlines)
- scenario: An app's glyph-ready subscriber unregisters Inter as soon as the Regular face lands, as exercised by the subscriber in localFonts.test.ts. With only Regular installed for the requested family, the registration notification removes it synchronously, yet the result lists Inter and one face. The result should omit Inter because it now has no outline face.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: counters record attempted registration before checking the final registry
- confidence: sure

## Local family filtering misses some CSS caseless matches
- where: packages/font/src/outline/localFonts.ts:161 (spellingsOf)
- scenario: A document requests "STRASSE" through the documented families option for an installed font with the family name "Straße". CSS family-name matching uses Unicode default caseless matching, which equates the two. Lowercasing the strings produces different map keys, so the installed face is skipped and the requested spelling never gets an outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lowercasing in place of Unicode caseless matching
- confidence: sure

## A named instance can regain kerning its feature variation removes
- where: packages/font/src/outline/opentypeParser.ts:143 (createOutlineFace)
- scenario: A variable font kerns A/V through a default GPOS pair lookup. At one named instance a GPOS FeatureVariations substitution replaces the kern feature with a feature with no lookups. The custom GPOS reader returns null because the substituted feature has no pair lookup. kernOf then asks the parsed default font for kerning and can return the original A/V adjustment. The named instance should return zero.
- evidence: read
- severity: low
- fix: packages/font/src/outline/gposKerning.ts
- size: function
- cause: empty substituted kerning treated as absent GPOS
- confidence: likely

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 3 findings, files read: 4 -->
