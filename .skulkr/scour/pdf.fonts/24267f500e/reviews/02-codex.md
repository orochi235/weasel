## Content stream rounding changes visible group transforms
- where: packages/pdf/src/content.ts:45 (ContentStream.op)
- scenario: A group scaled by 1/3 containing a path endpoint at x=1000 writes the scale as 0.33333 and moves that endpoint by about 0.0033 points, over 30 times the documented 0.0001-point tolerance. Larger artwork amplifies the displacement. An invertible affine with columns (1, 1) and (1, 1.00004) is also written as singular because the two columns round to the same numbers.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: affine precision ignores coordinate magnitude and near-singular matrices
- confidence: sure

## Non-solid fills silently discard vertex colors
- where: packages/pdf/src/drawCommands.ts:106 (writeFill)
- scenario: A path has a blue linear gradient as its fill and opaque red at every vertex. The renderer uses the vertex colors with a white base for non-solid paints, so the path is red. PDF takes the gradient branch before the vertex-color check, paints the path blue, and returns no approximation diagnostic. Texture and registered paint fills bypass the diagnostic too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: vertex-color check runs only in the solid branch
- confidence: sure

## Infinite gradient opacity bypasses the non-finite command check
- where: packages/pdf/src/drawCommands.ts:83 (writeShadedFill)
- scenario: A caller supplies a gradient with opaque stops and opacity Infinity. The gradient alpha is Infinity, the comparison skips setAlpha, and the shading is drawn normally with no diagnostic. A solid fill with the same opacity goes through the numeric guard. Both commands should be dropped and reported.
- evidence: read
- severity: low
- fix:
- size: line
- cause: upper-bound shortcut bypasses finite validation
- confidence: sure

## Composite replay can redraw a command the writer already dropped
- where: packages/pdf/src/drawCommands.ts:57 (pageThrough)
- scenario: A page has a red rectangle with a valid fill and a solid stroke whose miter limit is Infinity, then a rasterized destination-over group overlapping it. The native stroke attempts to serialize the limit and PDF command rollback removes the rectangle's fill. The hook receives the original rejected rectangle in the prefix and can draw its valid fill, reintroducing it inside the composite raster.
- evidence: read
- severity: low
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: composite backdrop uses source commands without rollback state
- confidence: sure

## Dropped text changes the PDF's inferred language
- where: packages/pdf/src/drawCommands.ts:172 (writeOne)
- scenario: An export without an explicit document language has an English text command at x=NaN followed by valid French text. writeText records English before its text matrix throws. Rollback removes the English operators but leaves English in the document-wide language set. The catalog omits /Lang even though all emitted text shares French.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: command rollback leaves language metadata behind
- confidence: sure

## Font subsetting ignores the face's no-subsetting flag
- where: packages/pdf/src/fonts/embedFont.ts:146 (Face.write)
- scenario: A registered TrueType face permits outline embedding and sets OS/2 fsType 0x0100. Default export burns a subset into the PDF even though the face requires whole-font embedding. The registry's embeddable boolean remains true for this flag.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/OutlineFace.ts, packages/font/src/outline/opentypeParser.ts
- size: function
- cause: no-subsetting permission is lost at the font-source boundary
- confidence: sure

## Different embedded subsets reuse the same subset tag
- where: packages/pdf/src/fonts/embedFont.ts:147 (Face.write)
- scenario: Embed regular and bold TrueType faces that both use glyph IDs 36 and 37 for the selected text. Both subsets get the same six-letter tag because the hash receives only the glyph IDs. PDF requires distinct tags for distinct subsets in the same file. With custom faces sharing a PostScript name, even the complete subset font names coincide.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subset tags omit document-scoped identity and collision handling
- confidence: sure

## A large font exhausts alternate text codes with most CIDs still free
- where: packages/pdf/src/fonts/embedFont.ts:92 (Face.useGlyph)
- scenario: A 65,535-glyph TrueType face maps three distinct code points to the same glyph and the document draws just those three. The first reading uses the glyph ID, the second gets CID 65535, and the third falls back to an outline even though almost all two-byte codes are unused. The third reading should still be selectable.
- evidence: read
- severity: low
- fix:
- size: design
- cause: allocator permanently reserves the entire glyph ID range
- confidence: sure

## TrueType validation accepts composite glyphs with missing components
- where: packages/pdf/src/fonts/subset.ts:157 (checkTrueType)
- scenario: A damaged face with 100 glyphs has a used composite that references glyph 100. Its valid byte offsets and component record pass validation. Subset closure skips the out-of-range ID and copies the dangling reference into the embedded font, so the viewer gets a damaged glyph program instead of the writer reporting the face and trying outline fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: component IDs are parsed without checking the glyph count
- confidence: sure

## TrueType validation accepts truncated glyph records and instructions
- where: packages/pdf/src/fonts/subset.ts:57 (componentsOf)
- scenario: A font source returns a face with a nonempty, eight-byte glyph in its loca ranges, or a composite ending immediately after its last component even though WE_HAVE_INSTRUCTIONS is set. The preflight accepts both and the subset copies the truncated record into its font program. The writer should diagnose the unreadable face before embedding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: glyph preflight accepts partial headers and stops before composite instructions
- confidence: sure

## Solid paint opacity reaches the color matrix in the wrong order
- where: packages/pdf/src/color.ts:27 (solidColor)
- scenario: A red solid rectangle has paint opacity 0.5 and sits under a color matrix that sets alpha to 1. The renderer sends effective paint alpha 0.5 through the matrix, yielding an opaque red rectangle. PDF sends the color's alpha 1 through the matrix and then multiplies by 0.5, leaving the rectangle translucent. Matrices that copy input alpha to an RGB channel also see the wrong input.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: paint opacity is applied after the matrix instead of before it
- confidence: sure

## Files read
packages/pdf/src/color.ts
packages/pdf/src/content.ts
packages/pdf/src/deflate.ts
packages/pdf/src/drawCommands.ts
packages/pdf/src/export.ts
packages/pdf/src/fonts/embedFont.ts
packages/pdf/src/fonts/fontSource.ts
packages/pdf/src/fonts/subset.ts
packages/pdf/src/fonts/toUnicode.ts

<!-- done: 10 findings, files read: 9 -->
