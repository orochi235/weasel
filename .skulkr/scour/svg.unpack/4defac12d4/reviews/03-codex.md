## A custom mark claim can disappear when its clip is extracted
- where: packages/svg/src/unpack/draftLeaf.ts:108 (clippingGroup)
- scenario: Call svgNodesToKitDrafts with mark: group => group.clip !== undefined and a clipped group containing one path. The first call claims the mark, but the rewrite removes clip before the second call. The result has an extra ordinary group inside the clipping container instead of the claimed mark directly inside it.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: claim reevaluated on rewritten input
- confidence: sure

## Flattening a mark can restore a stroke explicitly turned off in SVG
- where: packages/svg/src/unpack/draftTakes.ts:35 (takesThrough)
- scenario: Put a group marked wzs:role="mark" with stroke="none" and a path inside a group with stroke="red". The parser drops the nonpainting stroke object on the inner group, while marking the path as inheriting that group's stroke. Flattening the inner group treats its undefined stroke as pass-through, and the imported path inherits the outer red stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/groupPaint.ts
- size: design
- cause: explicit stroke reset represented as absence
- confidence: sure

## A clip on a boolean group's outer SVG group is lost
- where: packages/svg/src/unpack/draftWalk.ts:48 (clippedMark)
- scenario: Add a clip-path to the outer group of an exported boolean union so it reveals only the left half. clippedMark skips it because the inner group has the boolean flag. visitFaded converts it to a boolean mark anyway, and visitMark never transfers the outer clip. The full union draws after import.
- evidence: read
- severity: medium
- size: function
- cause: outer clipping rewrite excludes boolean marks
- confidence: sure

## Text frame edges and shadows ignore enclosing opacity
- where: packages/svg/src/unpack/draftWalk.ts:145 (visitFramedText)
- scenario: Export a text frame with a visible edge or shadow, wrap it in an SVG group with opacity="0", then unpack it. Glyphs and background are faded, but the edge and shadow are copied with their original colors, including when leafPusher restores them from scene metadata. The invisible SVG frame retains its edge or shadow in the scene.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftSceneMeta.ts, packages/svg/src/binder/smilFades.ts
- size: function
- cause: opacity applied to glyph and box paints only
- confidence: sure

## The fit clamp assumes a screen-pinned stroke scales with its path
- where: packages/svg/src/unpack/unpackFiles.ts:98 (unpackSvgFiles)
- scenario: At 1×, drop a tall SVG path with an 80 px non-scaling stroke into a viewport whose 90% height is 90 px. With 100 world units of path height and 80 of vertical stroke extents, the clamp halves the pose. scaleStroke keeps the stroke pinned, so the result is 130 px tall instead of fitting within 90 px. A diagonal line with round caps supplies the vertical extents.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftBounds.ts
- size: design
- cause: all measured extents assumed proportional to placement scale
- confidence: sure

## Draft bounds measure screen-pinned strokes at the wrong zoom
- where: packages/svg/src/unpack/draftBounds.ts:41 (drawnDraftBounds)
- scenario: Drop an SVG with a broad vector-effect="non-scaling-stroke" at 4× zoom, with the stroke on only one side of the composition. The bounds reader defaults to 1× because it receives no view scale, so the stroke extends four times as far in its world bounds as on the actual canvas. The visible composition is centered at the wrong point and can be unnecessarily shrunk.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts
- size: function
- cause: viewport scale omitted from bounds context
- confidence: sure

## Legacy-encoded files fall back to UTF-8 when the declaration extends past 256 bytes
- where: packages/svg/src/unpack/fileText.ts:25 (encodingOf)
- scenario: Drop an ISO-8859-1 SVG with no MIME charset or BOM, a declaration padded with spaces before encoding="ISO-8859-1", and the text café. XML permits the whitespace, but the fixed prefix misses the encoding and decodes the accented text with a replacement character.
- evidence: read
- severity: low
- size: function
- cause: fixed-length declaration scan
- confidence: sure

## A marker with its own paint stays visible on an invisible path
- where: packages/svg/src/unpack/draftLeaf.ts:103 (leafDraft)
- scenario: Import a path with opacity="0", marker-end pointing to a marker with a red fill, and a black stroke. The draft zeroes the stroke paint's opacity and retains the marker drawing unchanged. The renderer resolves the marker's explicit red paint independently of the stroke, so the arrowhead stays visible.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/fadePaint.ts, packages/svg/src/binder/smilFades.ts
- size: design
- cause: fade only reaches the line paint
- confidence: sure

## An animated painted group fades its children while its box stays at initial opacity
- where: packages/svg/src/unpack/draftWalk.ts:122 (visitGroup)
- scenario: Take a group with a background exported using the group-box vocabulary and animate the outer group's opacity from zero to one. The recognized group box is painted at the initial opacity, and the children get fade targets from the group id. The background and border are stored on the group with no fade record, so they stay invisible as the children fade in.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpack.ts, packages/svg/src/binder/smilFades.ts
- size: design
- cause: fade records are emitted only for leaves
- confidence: sure

## An explicit SVG page clip disappears when its children are promoted
- where: packages/svg/src/unpack/draftWalk.ts:127 (visitPage)
- scenario: Add clip-path to a marked page group in an exported document, with artwork crossing that clip. Reopen through svgNodesToKitDrafts and addSvgDrafts. visitPage promotes the artwork and annotates its page, with no draft retaining that clip, so the formerly clipped artwork is visible.
- evidence: read
- severity: medium
- size: function
- cause: page group elision discards clipping
- confidence: sure

## A live path effect discards a clip on its saved rendering
- where: packages/svg/src/unpack/draftSpecs.ts:79 (svgDraftSpecs)
- scenario: Clip a saved roughen effect by adding clip-path to the outer effect group. With its source present and the derivations registered, the importer replaces that group and its clipped children with a live mark. The mark draws the effect outside the clip. Without the derivations the same file retains the clipping group.
- evidence: read
- severity: medium
- size: design
- cause: live effect replacement bypasses the saved clipping boundary
- confidence: sure

## Drop placement measures baked effect paths that the scene replaces
- where: packages/svg/src/unpack/unpackFiles.ts:88 (unpackSvgFiles)
- scenario: Drop a saved zigzag effect after moving its source in an SVG editor while leaving the baked effect paths where they were. The fit union spans the old paths and the moved source. The spec then opens the effect live over the moved source and drops the old paths. The visible import is offset from the drop point and can be much smaller than needed.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftBounds.ts, packages/svg/src/unpack/draftSpecs.ts
- size: design
- cause: measurement precedes live effect materialization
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

<!-- done: 12 findings, files read: 12 -->
