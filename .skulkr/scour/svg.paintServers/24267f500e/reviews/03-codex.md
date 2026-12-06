## Nested tspans drop CDATA alongside child elements
- where: packages/svg/src/nestedTspans.ts:95 (tspanStretches)
- scenario: `<tspan><![CDATA[A]]><tspan>B</tspan>C</tspan>` yields only B and C. CDATA contributes text in SVG and should also consume the first entry in the outer position lists.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CDATA node type excluded from stretch walk
- confidence: sure

## Splitting a marked stroke resets its bounding-box gradient on every subpath
- where: packages/svg/src/openSubpathFill.ts:57 (strokeParts)
- scenario: Export a marked path with two separated open zigzags, each with a nonzero-width and nonzero-height box, and a bounds-relative stroke gradient. Each emitted path references the same objectBoundingBox gradient, restarting the gradient in its own box instead of sampling across the original path's box.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: bounds-relative paint reused after path bounds change
- confidence: sure

## Splitting paths reuses the original anchor widths at the start of every piece
- where: packages/svg/src/openSubpathFill.ts:57 (strokeParts)
- scenario: A marked polygon path has two open subpaths with anchor widths `[2, 2, 12, 12]`. Both emitted strokes start indexing that array at zero, so the second subpath is outlined with width 2 where the renderer draws width 12.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-anchor stroke data not sliced with geometry
- confidence: sure

## Generated paint server IDs can duplicate authored element IDs
- where: packages/svg/src/paintServers.ts:39 (PaintServerRegistry.register)
- scenario: Serialize a node named `grad0` and a path using the document's first gradient. Both the node and the gradient definition receive `id="grad0"`. A subsequent `use` or animation targeting the node can resolve to the definition in the earlier defs block.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: design
- cause: generated definition IDs allocated without reserving node IDs
- confidence: sure

## Ordinary painter groups apply opacity after their children have composited
- where: packages/svg/src/painterLeaf.ts:97 (lowerGroup)
- scenario: A painter returns a non-isolated group at alpha 0.5 with two overlapping opaque paths. Its renderer draws each child at half alpha and the overlap reaches 0.75 on transparent background. Exported SVG fades the already-composited group to 0.5 everywhere.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited command alpha lowered as isolated SVG group opacity
- confidence: sure

## Root display none is ignored on import
- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: Import `<svg display="none"><rect width="50" height="50"/></svg>`. The rectangle imports visible even though the root suppresses rendering of its entire subtree. With keepHidden enabled the subtree still imports visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root never passes through the display gate
- confidence: sure

## Root transform is dropped even though nested SVG transforms are applied
- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: An outer SVG with `transform="translate(30 0)"` and a rectangle at x=5 imports its rectangle at x=5 instead of x=35.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root traversal starts with an unconditional identity matrix
- confidence: sure

## Root clip-path is silently ignored
- where: packages/svg/src/parse.ts:116 (readDocument)
- scenario: The root references a user-space clip path defined by a single rectangle, with drawing content extending beyond it. The imported document draws all the content instead of clipping it, although the same definition works on a child group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root group wrapping handles opacity only
- confidence: sure

## Prefix-qualified SVG elements fail tag dispatch
- where: packages/svg/src/parse.ts:85 (readDocument)
- scenario: A valid document rooted at `<s:svg xmlns:s="http://www.w3.org/2000/svg">` is rejected as having a non-SVG root. An unprefixed root containing an `s:rect` in the same namespace also loses the rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dispatch compares qualified tag names to local names
- confidence: sure

## A valid parsererror element makes an SVG document unreadable
- where: packages/svg/src/parse.ts:82 (readDocument)
- scenario: An SVG with a drawable rectangle and `<metadata><parsererror>Earlier import failed</parsererror></metadata>` returns an error and no nodes. The document parsed successfully and its metadata should not stand in for a DOM parser diagnostic.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parse error detected by unqualified descendant tag search
- confidence: sure

## Image patterns treat all dimension units as user units
- where: packages/svg/src/patterns.ts:136 (readImagePattern)
- scenario: A userSpaceOnUse pattern and its sole image both specify width and height of `1in`. Import records a 1-by-1 tile instead of a 96-by-96 tile. A 1px image can also be misclassified as filling the same pattern because both dimensions parse to 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parseFloat discards length units before sizing and comparison
- confidence: sure

## Leaf transforms are lost from inherited stroke metrics on scene import
- where: packages/svg/src/parse.ts:366 (parseLeaf)
- scenario: A group sets a solid stroke with width 2 and contains a rectangle with `transform="scale(3)"`. The parsed leaf has width 6, but is flagged as inheriting its entire stroke. Scene draft conversion replaces that stroke with INHERIT and draws the group's width 2 on the already-baked geometry.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupPaint.ts, packages/svg/src/draftTakes.ts
- size: function
- cause: inheritance flag survives a leaf-specific change in stroke metrics
- confidence: sure

## A leaf's non-scaling stroke flag is lost when its stroke comes from a group
- where: packages/svg/src/parse.ts:366 (parseLeaf)
- scenario: Put `vector-effect="non-scaling-stroke"` on a path under a group that supplies its solid stroke. The parsed path has a pixel width, but its inherits flag makes scene drafting use the group's world-unit width, so zooming changes the displayed thickness.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupPaint.ts
- size: function
- cause: whole-stroke inheritance ignores the leaf's vector-effect
- confidence: sure

## Drawing a use copy overwrites the animated source shape's transform data
- where: packages/svg/src/parse.ts:361 (parseLeaf)
- scenario: A visible rectangle with an ID animates its width and is followed by a use of that ID translated 100 units. The use copy receives no source ID, but noteShape writes its translated matrix into the same ID slot as the original. The animation binder receives the copy's coordinate frame for the original rectangle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: animation bookkeeping runs for anonymous reference copies
- confidence: sure

## Nested SVG containers lose per-element metadata on import
- where: packages/svg/src/parse.ts:282 (parseElement)
- scenario: With an application namespace configured, import a nested SVG carrying a namespaced label and two rectangles. Its children are flattened and the label is lost. Adding opacity retains a group but still loses the label, even though the equivalent g preserves it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested viewport branch skips metadata collection
- confidence: sure

## Baking a reflection reverses geometry but leaves its bounding-box gradient pointing the same way
- where: packages/svg/src/paintThroughMatrix.ts:31 (fillThroughMatrix)
- scenario: An SVG rectangle uses the default left-to-right objectBoundingBox linear gradient inside a group with `translate(100 0) scale(-1 1)`. The original SVG shows its first color on the right. The importer bakes the reflection into the rectangle but leaves the paint bounds-relative, so the first color remains on the left.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: design
- cause: bounds paints re-anchor to the transformed axis-aligned box
- confidence: sure

## Bitmap patterns ignore opacity on the image they import
- where: packages/svg/src/patterns.ts:148 (readImagePattern)
- scenario: A userSpaceOnUse tile contains exactly one matching bitmap with `opacity="0.25"`. It qualifies as a supported bitmap pattern, but reimport and export draw the tile at full opacity.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: image opacity omitted from the pattern paint
- confidence: sure

## A trimmed path loses its ID when export needs a wrapper group
- where: packages/svg/src/openSubpathFill.ts:101 (drawsAsGroup)
- scenario: Serialize a named filled path with a partially trimmed stroke. The trim prepass splits its fill and stroke into a group before serialization reads the node ID. The group omits that ID, leaving the entire exported result unnamed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replacement group copies presentation but omits ID
- confidence: sure

## Nested namespace metadata can emit unbound XML prefixes
- where: packages/svg/src/metaXml.ts:18 (namespacedElementXml)
- scenario: Parse metadata like `<a:record b:key="K"><b:value>V</b:value></a:record>` with both prefixes configured. Serialize the result with only a declared, as when exporting a subset of metadata. The outer record is kept and still emits b:key and b:value, so an XML parser rejects the whole result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: namespace filtering stops at the outer metadata bucket
- confidence: sure

## Nested tspans consume position slots for whitespace the SVG renderer discards
- where: packages/svg/src/nestedTspans.ts:90 (tspanStretches)
- scenario: In `<text><tspan rotate="10 20">  A<tspan>B</tspan></tspan></text>`, default SVG whitespace handling discards the leading spaces, so A should take 10 degrees and B 20. The walk allocates the first two slots to spaces, leaves A and B with 20, and the run reader discards the spaces only after assigning rotations.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts, packages/svg/src/textWhitespace.ts
- size: function
- cause: position lists sliced before whitespace normalization
- confidence: sure

## Nested tspans with display none still produce visible text
- where: packages/svg/src/nestedTspans.ts:94 (tspanStretches)
- scenario: `<text><tspan>A<tspan display="none">B</tspan>C</tspan></text>` imports as ABC. The inner span should contribute neither B nor any position-list slots.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: stretch traversal ignores display suppression
- confidence: sure

## A malformed tile background passes import and throws on export
- where: packages/svg/src/patterns.ts:117 (readPattern)
- scenario: A referenced pattern with `data-weasel-tile='{"kind":"chunks","color":"red","bg":null}'` imports as a tile. On re-export, tile geometry makes a background rectangle with null color and the XML color escaper calls replace on null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tile spec validation checks only kind and foreground color
- confidence: sure

## Files read
packages/svg/src/metaXml.ts
packages/svg/src/metricScale.ts
packages/svg/src/nestedTspans.ts
packages/svg/src/openSubpathFill.ts
packages/svg/src/paintServers.ts
packages/svg/src/paintThroughMatrix.ts
packages/svg/src/painterLeaf.ts
packages/svg/src/parse.ts
packages/svg/src/patterns.ts

<!-- done: 22 findings, files read: 9 -->
