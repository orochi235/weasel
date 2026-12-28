## A comment in a child's decoration can pull the parent's animation into that child
- where: packages/svg/src/write/decorateXml.ts:34 (closeOf)
- scenario: Serialize a named group containing another named group. Return `<!-- </g> -->` from the child's `childrenOf` and an opacity animation from the parent's. The scanner counts the comment's fake end tag and then interprets the real child's end tag as the parent's. The parent's animation lands on the child, leaving the rest of the parent group unanimated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tag scan treats comment and CDATA contents as markup
- confidence: sure

## Decorating a Unicode-named metadata attribute writes the attribute twice
- where: packages/svg/src/write/decorateXml.ts:21 (withDecoration)
- scenario: Declare a metadata namespace `m`, serialize a named group with metadata attribute `m:étiquette`, and return a new value for `m:étiquette` from `attrsOf`. The replacement pattern misses the existing XML name, so the output has two attributes with the same name and fails XML parsing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ASCII-only attribute name matching
- confidence: sure

## The automatic viewBox crops pixel-width strokes baked as outlines
- where: packages/svg/src/write/serializeBounds.ts:54 (leafBox)
- scenario: Export an unfilled horizontal path with a 10 px round nib stroke inside a group scaled by 4, with no explicit viewBox. The writer warns that this stroke is baked and emits a filled outline under the group's transform, making it 40 units high. The viewBox measures the transformed centerline with a 10-unit stroke and crops the outline.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/write/pathForm.ts
- size: design
- cause: bounds use non-scaling stroke geometry for a scaling outline
- confidence: sure

## Measuring a stretched rounded path redraws its corners
- where: packages/svg/src/write/serializeBounds.ts:77 (nonScalingBox)
- scenario: Export a filled diamond with rounded corners and a centered pixel-width stroke under `matrix(4 0 0 1 0 0)`. The SVG stretches the already rounded diamond, while the bounds transform the sharp anchors and recompute the corners from a single scaled radius. The sharper transformed right and left tips are cut back farther in the measurement, so the automatic viewBox can crop the visible tips.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corner specs survive nonuniform bounds transforms
- confidence: likely

## A missing mid marker can make the entire path opaque
- where: packages/svg/src/write/serialize.ts:371 (pathXml)
- scenario: Export a rounded-corner path with opacity 0.5, a painted uniform stroke, and a `markerMid` key whose registration is unavailable. The mid-marker branch reserves opacity for a wrapping group. With no registered marker, `midSitesPath` finds no sites and the early return emits the path without opacity. The missing marker should be omitted while the rest of the path stays translucent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: opacity assigned to a group that is emitted only when a marker path exists
- confidence: sure

## Outlined strokes drop the warning for an unregistered marker
- where: packages/svg/src/write/serialize.ts:341 (pathXml)
- scenario: Export a stroke with an unregistered end marker key and then give that stroke a nib. The first export warns that the marker cannot be written. The nib switches to outline mode and silences the same warning, although the marker still goes missing.
- evidence: read
- severity: low
- fix: packages/svg/src/write/strokeAttrs.ts
- size: function
- cause: outline mode suppresses every stroke warning to suppress the alignment warning
- confidence: sure

## A caller namespace can disable conic gradient round-tripping
- where: packages/svg/src/write/serialize.ts:79 (serializeSvg)
- scenario: Use the documented `namespaces` map to bind an application's metadata namespace under `wzl` and export a conic gradient. The root binds `wzl` to the application URI while the writer emits the conic definition with that same prefix. The importer identifies conic definitions by namespace URI and loses the gradient.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeOptions.ts
- size: function
- cause: caller prefix silently replaces the writer's private namespace
- confidence: sure

## Warming SVG skips paints used only by outlined marker heads
- where: packages/svg/src/write/warm.ts:27 (svgNeeds)
- scenario: Give a nib stroke's marker head its own paint from a lazily registered paint kind. Call `await warmSvg(nodes)` before serialization. The pre-pass registers the shaft's fill and stroke but skips the marker's paint. The body writer later discovers that paint when writing the separate head shape, so its exporter still has no loaded paint kind and falls back or drops the head's paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/stroke/strokeOutlineSvg.ts
- size: function
- cause: warm-up scans node paints while the writer also emits generated head paints
- confidence: sure

## Pretty printing changes the ordered metadata that parses back
- where: packages/svg/src/write/prettyXml.ts:63 (prettyXml)
- scenario: Round-trip a document with metadata `<m:list><m:a/><m:b/><m:a/></m:list>` in a declared namespace. Read and write with `pretty: true`, then read again. The importer needs an ordered content list because `a` occurs on both sides of `b`. It stores the formatter's new indentation as text entries in that list, so the metadata read from the pretty export differs from the compact export.
- evidence: read
- severity: low
- fix: packages/svg/src/meta/readMeta.ts
- size: function
- cause: element-only metadata indentation becomes ordered text content
- confidence: sure

## Rotating a diagonal line can produce large blank margins in its automatic viewBox
- where: packages/svg/src/write/serializeBounds.ts:55 (leafBox)
- scenario: Use a two-unit round-capped stroke on the line from (0, 0) to (100, 100), and give the path a rotation of minus 45 degrees. The output is a horizontal line two units high, but its viewBox is about 144 units high because the writer rotates the corners of the unrotated stroke's square bounding box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transforms applied after reducing stroke geometry to an axis-aligned box
- confidence: sure

## A trimmed copy can lose the decoration it should take from its source
- where: packages/svg/src/write/pathForm.ts:14 (strokesAsWritten)
- scenario: Give a named path copy a fill and a stroke trimmed to half the path. Provide an opacity animation through `childrenOf` for the source id only and export with `serializeSvg`. The trim pass replaces the copy with a group of two leaves and transfers the copy's id but drops `copyOf`. The serializer can no longer look up the source decoration, so the copy stays static.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/openSubpathFill.ts
- size: line
- cause: path-to-group lowering omits the copy's source id
- confidence: sure

## Reducing the output width can clip a non-scaling stroke
- where: packages/svg/src/write/serialize.ts:65 (serializeSvg)
- scenario: Serialize a 100-unit horizontal line with a 10 px butt-cap stroke and `width: 50`, omitting both height and viewBox. The fallback viewBox is 100 by 10, giving a standalone SVG a 50 by 5 intrinsic size. The stroke still draws 10 pixels high and is clipped in the 5-pixel viewport.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts
- size: function
- cause: automatic bounds assume the viewBox scale is one pixel per unit
- confidence: sure

## Files read

packages/svg/src/write/coverage.ts
packages/svg/src/write/decorateXml.ts
packages/svg/src/write/idPrefix.ts
packages/svg/src/write/pathForm.ts
packages/svg/src/write/prettyXml.ts
packages/svg/src/write/serialize.ts
packages/svg/src/write/serializeBounds.ts
packages/svg/src/write/serializeOptions.ts
packages/svg/src/write/strokeAttrs.ts
packages/svg/src/write/warm.ts

<!-- done: 12 findings, files read: 10 -->
