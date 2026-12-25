## A later composite can redraw an earlier command whose raster failed
- where: packages/pdf/src/drawCommands.ts:63 (pageThrough)
- scenario: Export a page with an effects group followed by a destination-dependent composite. The supplied raster hook rejects the effects group's standalone request, for example when its raster exceeds the hook's size limit. The writer reports the skip and emits no ink, but the later composite passes the original effects group back to the hook as backdrop. If the composite's smaller request succeeds, its backdrop can contain the skipped group's ink, including at the edge where that raster meets the earlier PDF output.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: handled raster failures are absent from backdrop omission tracking
- confidence: sure

## Dropping a deeply nested occurrence also removes shallower uses from the composite backdrop
- where: packages/pdf/src/drawCommands.ts:198 (writeOne)
- scenario: A caller reuses one immutable group command at the top level and under more than 512 enclosing groups. The top-level occurrence writes successfully and the deep one is skipped. A later destination-dependent composite uses pageThrough, whose identity-based filter removes both occurrences. Its raster should see the top-level occurrence on the backdrop.
- evidence: read
- severity: low
- size: design
- cause: omissions keyed by command identity instead of occurrence
- confidence: sure

## TrueType validation misses instructions flagged by an earlier composite component
- where: packages/pdf/src/fonts/subset.ts:113 (componentsOf)
- scenario: Import a TrueType face whose composite sets WE_HAVE_INSTRUCTIONS on a nonfinal component and has a truncated instruction block after the last component. The check only inspects the last component's flags and accepts the broken glyph. If used, the subset carries the truncated block into the PDF instead of rejecting the embedding and taking the outline fallback.
- evidence: read
- severity: low
- size: function
- cause: instruction flag overwritten at each component
- confidence: sure

## A simple glyph with too many repeated point flags passes validation
- where: packages/pdf/src/fonts/subset.ts:82 (checkSimple)
- scenario: A font's one-point glyph has a flag with the repeat bit set and a repeat count of two. The parser reduces the declared three flags to one for its bounds calculation, then copies the unchanged invalid record into the embedded font when that glyph is used. It should reject the malformed glyph.
- evidence: read
- severity: low
- size: line
- cause: overlong repeat runs are clamped
- confidence: sure

## The TrueType fixture writes a maximum-profile table for a different outline format
- where: packages/pdf/src/fonts/sfnt.fixture.ts:16 (tinySfnt)
- scenario: A test uses tinySfnt to supply a minimal glyf-based TrueType font to the embedding path. Its maxp table declares version 0.5 and is six bytes long, the form used for CFF outlines. A TrueType rasterizer requiring the version 1.0 profile and its additional fields can reject the fixture, even when all of the synthetic glyph records are valid.
- evidence: read
- severity: low
- size: function
- cause: CFF maxp version and length in TrueType fixture
- confidence: sure

## Files read

packages/pdf/src/color.ts
packages/pdf/src/content.ts
packages/pdf/src/coverage.ts
packages/pdf/src/deflate.ts
packages/pdf/src/drawCommands.ts
packages/pdf/src/export.ts
packages/pdf/src/fonts/embedFont.ts
packages/pdf/src/fonts/fontSource.ts
packages/pdf/src/fonts/sfnt.fixture.ts
packages/pdf/src/fonts/subset.ts
packages/pdf/src/fonts/toUnicode.ts

<!-- done: 5 findings, files read: 11 -->
