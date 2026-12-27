## A replacement mark paint leaks into its SVG siblings
- where: packages/svg/src/unpack/draftWalk.ts:163 (visitMark)
- scenario: Import a claimed mark group with red fill, a first rectangle, and a second group containing a rectangle taking that red fill. Use the documented leaf callback to recolor only the first rectangle blue. The walk still emits the second rectangle with inherited fill based on the original first rectangle, so it draws blue instead of the SVG group's red.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftTakes.ts
- size: function
- cause: inheritance inferred from source paint after callback replaces draft data
- confidence: sure

## A boolean mark drops the clip enclosing its result
- where: packages/svg/src/unpack/draftWalk.ts:70 (visitFaded)
- scenario: Add a clip to the outer group of an exported boolean mark with a nonempty result, for example a 20 × 20 clip over a 100 × 100 union. The boolean case bypasses the wrapper that preserves a regular mark's outer clip, and the reconstructed union draws outside the 20 × 20 region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: boolean mark recognition bypasses the outer clip rewrite
- confidence: sure

## A saved group pose distorts the group's clip
- where: packages/svg/src/unpack/draftWalk.ts:113 (visitGroup)
- scenario: Reopen a group with an authored 100 × 100 pose and a custom 20 × 20 clip, where the export records the group's box metadata because its clip comes from a callback and its child bounds differ from the box. The draft stores the 20 × 20 path under the 100 × 100 pose. Core fits data paths to their pose box for clipping, expanding the clip to 100 × 100.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftSpecs.ts
- size: design
- cause: imported clip path and authored group box share a frame that fits paths to the box
- confidence: sure

## A retained clipped empty group contributes no bounds to its parent
- where: packages/svg/src/unpack/draftWalk.ts:119 (visitGroup)
- scenario: Use keepEmpty to retain an empty clipped group inside an ordinary group with no other children. The retained group gets its clip box, but returns null. Its parent survives because it has a retained descendant and gets a zero box at the origin instead of the clip box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: kept clipped group's return value disagrees with its assigned pose
- confidence: sure

## Element opacity leaves explicit-color marker heads opaque
- where: packages/svg/src/unpack/draftLeaf.ts:102 (leafDraft)
- scenario: Unpack a line under opacity=".25" with a marker-end containing a solid red triangle. The line's paint is faded, while the embedded marker drawing's red paint stays fully opaque. The renderer uses that paint directly for the head, so SVG's element opacity reaches only part of the drawing.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/fadePaint.ts, packages/svg/src/binder/smilFades.ts
- size: design
- cause: element fade is applied to the stroke's line paint alone
- confidence: sure

## An omitted group's stroke override can bring back an explicitly cleared stroke
- where: packages/svg/src/unpack/draftTakes.ts:35 (takesThrough)
- scenario: Import a red-stroked group containing a marked page group with stroke="none" and a rectangle. The parser records the page's computed stroke as absent and the rectangle as taking the page's stroke. Flattening the page treats the absent stroke field as permission to inherit from the outer group, so the rectangle acquires a red outline.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/groupPaint.ts, packages/svg/src/unpack/draftWalk.ts
- size: design
- cause: absent computed stroke conflates no override with explicit stroke none
- confidence: sure

## Fit treats screen-pinned strokes as scalable world geometry
- where: packages/svg/src/unpack/unpackFiles.ts:98 (unpackSvgFiles)
- scenario: Drop a filled 1000-unit-tall rectangle with a 100 px non-scaling stroke into a 200 px tall viewport at unit zoom. The scale is computed as 180/1100, but the actual height is about 164 + 100 = 264 px because the stroke width stays fixed. The fitted drawing exceeds both the 90% target and the viewport. At other zoom levels the pre-fit measurement also uses unit scale instead of the canvas scale.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftBounds.ts
- size: design
- cause: uniform fit factor assumed for fixed-pixel ink
- confidence: sure

## Transparent paths can shrink or displace the visible drawing on drop
- where: packages/svg/src/unpack/draftBounds.ts:40 (drawnDraftBounds)
- scenario: Drop an SVG with a visible 100 × 100 rectangle at the origin and a same-size rectangle at x=9000 with opacity="0", as exported by editors retaining transparent objects. The second path still contributes its pose box, so the visible square is shrunk and displaced from the drop point even though it is the only visible ink.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: painter extent includes paths whose paint has zero alpha
- confidence: sure

## A legal XML declaration can place its encoding past the decoder's scan window
- where: packages/svg/src/unpack/fileText.ts:25 (encodingOf)
- scenario: Drop an ISO-8859-1 SVG without MIME charset or BOM whose XML declaration has enough whitespace between version and encoding to put encoding="ISO-8859-1" beyond byte 256. The file is decoded as UTF-8 and text such as café contains a replacement character.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed-size declaration scan truncates legal declarations
- confidence: sure

## Clipping a leaf can erase its inherited paint
- where: packages/svg/src/unpack/draftTakes.ts:26 (groupTakes)
- scenario: Import a red-filled group with a rectangle that inherits red and has its own clip-path. The parser wraps the rectangle in a synthetic clipping group with neither fill nor stroke. The walk still lets the rectangle take inherited fill from that group, whose clip data supplies fill:null, so it renders without the red fill.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts, packages/svg/src/references/readClips.ts
- size: function
- cause: paintless synthetic wrappers advertise paint inheritance they cannot supply
- confidence: sure

## Fading a framed text leaves its edge and shadow visible
- where: packages/svg/src/unpack/draftWalk.ts:145 (visitFramedText)
- scenario: Export framed text with an edge and shadow, add opacity="0" to the marked outer group, and reopen it. The framed-text reader still recognizes the group, but only the text and background paints take the opacity. The edge uses its solid color and the shadow uses its original alpha, so both remain visible. An animated fade has the same omission.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftSceneMeta.ts, packages/svg/src/binder/smilFades.ts, packages/text-tools/src/node/textFrame.ts
- size: design
- cause: recognized frame edge and shadow bypass static and animated opacity
- confidence: sure

## Fit uses stale fallback paths even when an effect opens live
- where: packages/svg/src/unpack/unpackFiles.ts:88 (unpackSvgFiles)
- scenario: Move a path-effect source in an SVG editor without moving its baked effect paths, then drop the file into a scene that registers the effect. For example, move the source from x=0 to x=9000 and leave its zigzag fallback at x=0. Fit clamps against both positions, then materialization drops the old paths and regenerates the effect at x=9000. The visible result arrives much smaller and off-center.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftBounds.ts, packages/svg/src/unpack/draftSpecs.ts
- size: design
- cause: bounds collected before authoritative effect materialization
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
