## Reset strands callers awaiting a lazy atlas registration
- where: packages/font/src/registerFont.ts:32 (_resetFontRegistryForTests)
- scenario: Declare a lazy atlas, reset the test registry before using it, then register or warm the same face in the next test. The original promise is still pending forever because its only settle callback was discarded. A reset that cancels outstanding registrations should settle their promises.
- evidence: read
- severity: low
- size: function
- cause: reset drops declarations without settling them
- confidence: sure

## A superseded registration can report success before any atlas is usable
- where: packages/font/src/registerFont.ts:142 (loadVariant)
- scenario: Register a face from URLs A, then immediately replace it with URLs B. Let A finish successfully while B is still downloading. Awaiting the original registration resolves even though its bitmap was closed and the variant still draws nothing, contrary to the promise's usable-face contract.
- evidence: read
- severity: medium
- size: design
- cause: discarded fetch and usable registration share the same success result
- confidence: sure

## The synthetic sfnt builder leaves the directory header and checksums inconsistent
- where: packages/font/src/pbt.fixture.ts:106 (withTable)
- scenario: The variable-font and kerning tests add tables to Inter with this helper. The reconstructed font keeps searchRange, entrySelector and rangeShift from the previous table count, writes zero table checksums, and retains the old head checksum adjustment. A validating font reader can reject the fixture before reaching the table the test intended to exercise.
- evidence: read
- severity: low
- fix: packages/font/src/outline/writeSfnt.ts
- size: function
- cause: incomplete sfnt reconstruction
- confidence: sure

## A failed exact outline changes which atlas fallback wins
- where: packages/font/src/resolveFontVariant.ts:213 (resolveFontVariantInternal)
- scenario: With a 400 normal atlas and a 700 italic atlas, request 400 italic. The normal atlas ordinarily supplies synthesized italic. Add an exact 400 italic outline whose bytes fail to load. It still suppresses the near pick, and the resolver now draws the 700 italic atlas instead of restoring the original working fallback.
- evidence: read
- severity: medium
- fix: packages/font/src/familyFace.ts
- size: function
- cause: outline precedence tests registration without checking load failure
- confidence: sure

## A substitution warning calls an outline-registered family unregistered
- where: packages/font/src/registerFontWarnings.ts:41 (warnMissingFamilyOnce)
- scenario: Register only the 400 normal outline for a family and request 700 normal with a healthy substitute configured. The warning says the family is unregistered and asks for registerFont. The same cause classification also treats any previously registered atlas family as having failed to load, regardless of the relevant tier's actual state. The warning should distinguish missing variant coverage from missing registration or a failed load.
- evidence: read
- severity: low
- fix: packages/font/src/resolveFontVariant.ts
- size: function
- cause: a single atlas membership flag stands in for the reason the request missed
- confidence: sure

## Warming a far atlas fallback skips the outline used to shape its text
- where: packages/font/src/warmFonts.ts:91 (farLoads)
- scenario: Register only a 700 atlas with a lazy matching outline, then warm a 400 request for the same family. The far pick selects the 700 atlas, and warmFonts resolves without starting the 700 outline. The first synchronous render afterward still has to start the outline load in shapingFace and cannot shape text with it.
- evidence: read
- severity: medium
- size: line
- cause: far atlas loading omits the shaping load used by the near and exact paths
- confidence: sure

## Warming a first load can miss a replacement failure that already settled
- where: packages/font/src/warmFonts.ts:54 (warmFonts)
- scenario: Start atlas A, warm its family, and replace A with B. Let B fail before the slower A finishes successfully. The family load followed by warmFonts checks the active-load map only after A settles. B has already left that map, so warmFonts resolves although neither atlas landed and another warmFonts call rejects.
- evidence: read
- severity: medium
- fix: packages/font/src/atlasState.ts, packages/font/src/registerFont.ts
- size: design
- cause: the follow-up looks for an active successor and loses its settled outcome
- confidence: sure

## Files read

packages/font/src/metrics.entry.ts
packages/font/src/pbt.fixture.ts
packages/font/src/registerFont.ts
packages/font/src/registerFontWarnings.ts
packages/font/src/resolveFontVariant.ts
packages/font/src/resolveGlyph.ts
packages/font/src/resolveResult.ts
packages/font/src/sfnt.entry.ts
packages/font/src/test-seams.ts
packages/font/src/testing/dynamic.ts
packages/font/src/testing/registerTestFont.ts
packages/font/src/textSdf.ts
packages/font/src/textSdfWgsl.ts
packages/font/src/textureCacheKey.ts
packages/font/src/textureSink.ts
packages/font/src/variantKey.ts
packages/font/src/warmFonts.ts

<!-- done: 7 findings, files read: 17 -->
