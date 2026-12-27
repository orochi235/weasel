## A framed text leaf's opacity leaves its shadow unchanged
- where: packages/svg/src/unpack/draftWalk.ts:144 (visitFramedText)
- scenario: Add opacity=".5" to the outer group of a Weasel-exported text frame with a drop shadow. The framed reader recognizes it and fades the text and background, but keeps the original shadow alpha. At opacity="0" the SVG is invisible while the imported text still casts a shadow.
- evidence: read
- severity: medium
- fix: packages/svg/src/binder/smilFades.ts
- size: function
- cause: shadow metadata bypasses the frame opacity multiplier
- confidence: sure

## An outer clip on a boolean mark is discarded
- where: packages/svg/src/unpack/draftWalk.ts:51 (clippedMark)
- scenario: Add a clip-path to the outer group of a union exported by Weasel, with the clip covering only half the union. The boolean operands marker causes the clipping wrapper to be skipped, then visitMark only reads a clip from the operands group. The reconstructed union draws in full.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: boolean marks bypass the outer clip wrapper
- confidence: sure

## File placement scales the measured width of a non-scaling stroke
- where: packages/svg/src/unpack/unpackFiles.ts:98 (unpackSvgFiles)
- scenario: Drop a diagram wider than the viewport with a thick non-scaling stroke on one side. The bounds calculation uses the original stroke, then scales the entire measured AABB for centering and fitting. scaleStroke retains the screen-pinned width, so the inserted drawing's painted center is offset and its extent can exceed the promised viewport fit.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftBounds.ts
- size: function
- cause: placement assumes all measured ink scales with geometry
- confidence: sure

## Dropping a document SVG discards the exported page clip
- where: packages/svg/src/unpack/draftWalk.ts:130 (visitPage)
- scenario: Drop an SVG exported from a page that clips artwork crossing its edge. The page group becomes no node and the children are emitted without its outline. Ingest does not insert them on the original page, so the clipped portions reappear and can affect the fit.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts
- size: function
- cause: flattening page groups drops their clip
- confidence: sure

## Clipping an inherited shape can erase its paint
- where: packages/svg/src/unpack/draftTakes.ts:25 (groupTakes)
- scenario: Parse <g fill="red" stroke="blue"><rect clip-path="url(#c)" width="20" height="20"/></g> with a defined clip. The parser inserts a paintless wrapper around the rectangle and the rectangle still says it inherits both paints. The wrapper offers both as inheritable just because they are undefined. The rectangle imports with INHERIT and core resolves both paints to null at the wrapper, so it disappears.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: an absent wrapper paint is treated as a usable inheritance source
- confidence: sure

## A clip-dependent mark predicate loses the mark it claimed
- where: packages/svg/src/unpack/draftWalk.ts:53 (clippedMark)
- scenario: Use the public mark callback to claim a group with one rectangle when the group has its own clip. The callback accepts the source, then wrapping removes its clip and tests the callback again on the rewritten group. That second result rejects it, leaving a redundant container around the rectangle instead of drafting the claimed group as a mark.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: mark classification is repeated on a modified source
- confidence: sure

## An empty boolean result contributes its operand bounds to file fitting
- where: packages/svg/src/unpack/draftBounds.ts:23 (draftScene)
- scenario: Drop a saved document containing a small visible icon and an empty intersection of two widely separated shapes. The empty intersection's mark draft carries the operands' union as its pose. The bounds reader suppresses its children but still counts that whole pose as painted, shrinking and moving the icon to fit artwork that draws nothing.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: an empty derived result is measured as a painted mark
- confidence: sure

## An effect with only an empty nested effect leaves a phantom fallback group
- where: packages/svg/src/unpack/draftSpecs.ts:59 (svgDraftSpecs)
- scenario: Open an SVG with a path effect whose fallback group contains only a nested effect with no fallback paths, where both effects have unavailable sources. The nested group is skipped, but the outer group remains because it had a child in the draft list. The result inserts an empty group even though an effect with no remaining paths is supposed to open as nothing.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: fallback retention checks draft children before pruning them
- confidence: sure

## A clipped effect loses the clip when its source is available
- where: packages/svg/src/unpack/draftSpecs.ts:79 (svgDraftSpecs)
- scenario: Add a clip-path to the exported group of a zigzag, leaving its referenced source in the file. The draft has the clip, and opening as fallback respects it. With registered path effects the same SVG becomes a live mark with no enclosing clip, so the part of the zigzag outside the outline reappears.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: live effect substitution drops the clipping container
- confidence: sure

## A generic UTF-16 MIME charset misdecodes a big-endian SVG
- where: packages/svg/src/unpack/fileText.ts:26 (encodingOf)
- scenario: Drop an SVG encoded in UTF-16BE with the FE FF byte-order mark and File.type set to image/svg+xml;charset=utf-16. The generic label wins and TextDecoder treats it as UTF-16LE, so the XML parser sees garbled markup instead of reading the byte order from the BOM.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: the generic UTF-16 label is treated as an explicit byte order
- confidence: sure

## A rotated clipping group applies its pose transform to an already transformed outline
- where: packages/svg/src/unpack/draftWalk.ts:113 (visitGroup)
- scenario: Round-trip a rotated group with an asymmetric triangular clip. Export writes the clip in world coordinates and records the group's turn in scene metadata. Import stores that world clip as data.path while restoring the turned pose. The outline painter fits data.path to the pose box and applies the turn again, changing which parts of the children are visible.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: world-space clip geometry is stored in a restored local frame
- confidence: sure

## A dropped file with multiple empty fallback effects inserts an empty wrapper
- where: packages/svg/src/unpack/unpackFiles.ts:89 (unpackSvgFiles)
- scenario: Drop a document containing two root effects with unavailable sources and no saved fallback paths. Both become drafts, so ingest adds a multi-root wrapper. Spec generation removes both effects but keeps that wrapper. Ingest commits an empty insertion, consumes an undo step and advances the cascade index instead of warning and skipping the file.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftSpecs.ts
- size: function
- cause: wrapping happens before the surviving roots are known
- confidence: sure

## A fully transparent shape can dominate the file's fit
- where: packages/svg/src/unpack/draftBounds.ts:21 (draftScene)
- scenario: Drop a small visible icon plus a distant rectangle with opacity="0", used as a placeholder for later editing. The rectangle's imported paint has zero opacity, but the bounds view still measures its pose as drawn. The visible icon is shrunk and placed away from the drop point because the fit includes the invisible placeholder.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the measurement view treats every visible mark pose as ink
- confidence: sure

## Files read

packages/svg/src/unpack/draftBounds.ts
packages/svg/src/unpack/draftFades.ts
packages/svg/src/unpack/draftLeaf.ts
packages/svg/src/unpack/draftPaint.ts
packages/svg/src/unpack/draftPose.ts
packages/svg/src/unpack/draftSceneMeta.ts
packages/svg/src/unpack/draftSpecs.ts
packages/svg/src/unpack/draftTakes.ts
packages/svg/src/unpack/draftWalk.ts
packages/svg/src/unpack/fileText.ts
packages/svg/src/unpack/unpack.ts
packages/svg/src/unpack/unpackFiles.ts

<!-- done: 13 findings, files read: 12 -->
