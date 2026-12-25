## Backdrop rasterization can bring skipped artwork back
- where: packages/pdf/src/drawCommands.ts:67 (kept)
- scenario: Export a path with solid fill and a stroke using a texture that the PDF writer cannot embed, followed by a backdrop-reading composite. The PDF writer reports and drops the unsupported stroke, but the later raster hook receives the original path with its stroke intact. A hook that can render that texture composites against artwork that the PDF export omitted.
- evidence: read
- severity: medium
- fix: packages/pdf/src/strokeOps.ts
- size: design
- cause: backdrop replay tracks whole-command exceptions only
- confidence: likely

## Composite glyph validation misses instructions declared by an earlier component
- where: packages/pdf/src/fonts/subset.ts:113 (componentsOf)
- scenario: A user-supplied TrueType face contains a two-component accented glyph with WE_HAVE_INSTRUCTIONS on the first component only and truncated instructions after the final component. The flag applies if set on any component, but validation tests only the last component's flags. Export copies the truncated glyph into the font program instead of rejecting the face and taking the outline fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: instruction flag overwritten per component
- confidence: sure

## Cyclic composite outlines pass the embedding preflight
- where: packages/pdf/src/fonts/subset.ts:202 (checkTrueType)
- scenario: A damaged imported TrueType font contains a composite glyph referencing itself, or two composite glyphs referencing each other. Every component ID is in range, so the preflight accepts it. Subset closure terminates because it has a visited set, but the resulting PDF embeds the cyclic outline and delegates failure to the reader instead of rejecting the malformed face.
- evidence: read
- severity: low
- fix:
- size: function
- cause: component validation checks range without detecting cycles
- confidence: sure

## A skipped group occurrence suppresses later valid occurrences in backdrop replay
- where: packages/pdf/src/drawCommands.ts:73 (kept)
- scenario: A caller reuses one group command as both a child of a deeply nested imported group and a top-level stamp on the same PDF page. The deep occurrence hits the nesting cap and the top-level occurrence writes successfully. A later backdrop-reading composite omits both because the shared command object is in `dropped`, so it composites against a backdrop missing the visible stamp.
- evidence: read
- severity: low
- fix:
- size: design
- cause: drops keyed by object identity instead of occurrence
- confidence: sure

## Simple-glyph validation accepts a flag run that overruns the point count
- where: packages/pdf/src/fonts/subset.ts:82 (checkSimple)
- scenario: A user-supplied TrueType font contains a damaged one-point glyph whose first flag repeats twice. If the bytes fit the clamped point count, the face passes preflight and the subset copies the invalid flag run verbatim. The font should be rejected during preflight so export can use its fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlong run clamped during validation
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
