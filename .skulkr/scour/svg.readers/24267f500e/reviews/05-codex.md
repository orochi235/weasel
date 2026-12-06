## Nested relative font sizes are applied against the text node
- where: packages/svg/src/readRuns.ts:183 (readTspanRun)
- scenario: A 20px text contains a 200% tspan containing a 50% tspan. The inner run replaces the outer size with a 0.5 scale and resolves to 10px. The immediate parent is 40px, so the inner run should resolve to 20px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative size base lost while flattening runs
- confidence: sure

## Tspans with display none still contribute visible text
- where: packages/svg/src/readRuns.ts:59 (readRuns)
- scenario: `<text>A<tspan style="display:none">hidden</tspan>B</text>` imports and lays out as AhiddenB. The display-none subtree should contribute neither text nor glyph advances, including when its descendants set visibility to visible.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: function
- cause: tspan traversal checks visibility only
- confidence: sure

## CDATA disappears from text on the general parsing path
- where: packages/svg/src/readRuns.ts:66 (readRuns)
- scenario: `<text><![CDATA[A & B]]></text>` has a CDATA child with nodeType 4. The general path skips it and produces empty text, though XML renders the characters as text.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts, packages/svg/src/tspanLines.ts
- size: function
- cause: text traversal accepts only nodeType 3
- confidence: sure

## Vector effect alone cannot override a text stroke on a tspan
- where: packages/svg/src/readPaint.ts:108 (setsOwnStroke)
- scenario: A stroked text contains a tspan with only `vector-effect="non-scaling-stroke"`. The run gets no stroke override and keeps the node's world-unit width, so it scales despite the tspan explicitly requesting a fixed width.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: run stroke override predicate omits vector-effect
- confidence: sure

## Metadata drops ordinary attributes beginning with xmlns
- where: packages/svg/src/readMeta.ts:62 (collectNamespacedElement)
- scenario: An opted-in metadata element has an ordinary attribute `xmlnsVersion="2"`. The reader discards it with the namespace declarations, so it disappears from metadata and a re-export.
- evidence: read
- severity: low
- fix:
- size: line
- cause: declaration detection by name prefix
- confidence: sure

## Text from discarded metadata children leaks into parent metadata
- where: packages/svg/src/readMeta.ts:83 (collectNamespacedElement)
- scenario: When only the parent namespace is requested, `<m:label>Hello<other:private>Internal</other:private></m:label>` imports as text `HelloInternal`. The omitted child should contribute no text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: aggregate textContent read after filtering children
- confidence: sure

## Marker paths ignore the SVG fill rule
- where: packages/svg/src/readMarkers.ts:303 (markerEntryFrom)
- scenario: A marker contains a compound path with concentric contours wound in the same direction and `fill-rule="evenodd"`. The contours import with the default nonzero rule, filling the hole in the marker.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fill rule read from geometry instead of cascade
- confidence: sure

## Marker child opacity is lost
- where: packages/svg/src/readMarkers.ts:275 (markerEntryFrom)
- scenario: A marker consists of one red triangle with `opacity="0.5"`. The importer reads its color and fill-opacity, but never the element opacity, so the imported triangle is opaque.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compositing opacity omitted from marker collection
- confidence: sure

## Zero-sized marker viewports still draw
- where: packages/svg/src/readMarkers.ts:238 (markerEntryFrom)
- scenario: A marker without a viewBox sets `markerWidth="0"` and contains a triangle. SVG disables rendering the marker, while the importer leaves the scale at one and registers the visible triangle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no zero-viewport check
- confidence: sure

## Explicit plus signs in marker angles reset orientation to zero
- where: packages/svg/src/readMarkers.ts:169 (markerOrient)
- scenario: A marker using `orient="+90deg"` imports as zero radians. The valid signed angle should turn it by a quarter turn.
- evidence: read
- severity: low
- fix:
- size: line
- cause: angle grammar excludes positive sign
- confidence: sure

## Region culling ignores per-export painters
- where: packages/svg/src/regionSvgNodes.ts:141 (regionSvgNodes)
- scenario: A supplied painter draws an offset badge and provides drawnBounds covering the badge. When only the badge intersects the export region, the registered painter or base pose still determines inclusion, so the supplied painter is never called and its badge is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds and rendering consult different painter sets
- confidence: sure

## Region exports omit pose-derived clip paths
- where: packages/svg/src/regionSvgNodes.ts:128 (regionSvgNodes)
- scenario: A group defines clipFromPose to clip its children to a custom path. Export copies clip but omits clipFromPose from the tree it passes to svgNodesFromKit, so children visible within the export region but outside the custom clip are drawn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tree projection drops the clip callback
- confidence: sure

## Dash density is measured on shaft length before marker insets
- where: packages/svg/src/resolvedDashes.ts:30 (pathDashes)
- scenario: A 100001-unit straight shaft with dash [0.5, 0.5] would exceed the run cap as authored. With a seated marker inset of 60000 units, the visible 40001-unit shaft fits the cap. The renderer keeps its dash while SVG resolves the original length to a solid stroke before seating.
- evidence: read
- severity: low
- fix: packages/svg/src/seatedHeads.ts
- size: function
- cause: dash density tested against uncut geometry
- confidence: sure

## A short seated stroke draws its full shaft when the heads consume it
- where: packages/svg/src/seatedHeads.ts:55 (withSeatedHeads)
- scenario: A short line with a filled arrow at each end has combined insets greater than its length. trimPathEnds returns null, and export writes the entire original stroke. The canvas trims the shaft away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty shaft conflated with no seating
- confidence: sure

## Seating end markers removes mid markers from trimmed-off vertices
- where: packages/svg/src/seatedHeads.ts:44 (cutShaft)
- scenario: In a polyline at (0,0), (2,0), (30,0), a start head with a 6-unit inset cuts off the interior vertex. SVG places marker-mid on the cut path and loses the head at x=2. The renderer still places its mid head on the authored vertex.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts, packages/svg/src/markerDefs.ts
- size: design
- cause: one shortened path drives both shaft and interior marker placement
- confidence: sure

## A leading tspan's absolute x does not place its text
- where: packages/svg/src/readRuns.ts:70 (readRuns)
- scenario: `<text x="10" y="30"><tspan x="80">Hello</tspan></text>` imports at x=10. The leading tspan is excluded by the same-line positioning prepass, and its one-item x list produces no relative shift. The first glyph should be placed at x=80.
- evidence: read
- severity: medium
- fix: packages/svg/src/glyphShifts.ts
- size: function
- cause: first absolute tspan position never rebases the text
- confidence: sure

## Nested baseline reset leaves the outer script active
- where: packages/svg/src/readRuns.ts:187 (readTspanRun)
- scenario: An outer tspan uses `baseline-shift="super"` and its inner tspan sets `baseline-shift="baseline"`. The latter parses as an empty shift, so overlay retains the outer script and the inner text imports superscripted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit baseline reset represented as an absent override
- confidence: sure

## A tspan color change leaves inherited currentColor paint unchanged
- where: packages/svg/src/readRuns.ts:201 (readTspanRun)
- scenario: `<text fill="currentColor" color="red">A<tspan color="blue">B</tspan></text>` imports both letters red. The tspan has no own fill declaration, so its inherited currentColor is never resolved against its blue color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint override gated by declaration ownership
- confidence: sure

## Region export draws boolean operands as ordinary children
- where: packages/svg/src/regionSvgNodes.ts:125 (regionSvgNodes)
- scenario: A boolean subtraction group has two overlapping filled shapes as operands. Region export drops consumesChildren from its projected tree, so svgNodesFromKit emits the operands instead of the computed difference.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected tree omits boolean group semantics
- confidence: sure

## Nested tspan shift lengths are normalized to the wrong em
- where: packages/svg/src/readRuns.ts:187 (readTspanRun)
- scenario: A 20px text contains a 40px tspan, which contains a tspan with `baseline-shift="8px"`. The reader stores 0.2 em against the immediate parent, but resolveRuns applies it against the node's 20px size, shifting by 4px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shift denominator differs from run resolution base
- confidence: sure

## Region culling drops transformed copies whose originals are outside
- where: packages/svg/src/regionSvgNodes.ts:141 (regionSvgNodes)
- scenario: A group and its children sit near x=0 and copiesFromPose adds a copy translated 500 units right. Exporting a region around x=500 prunes the group by its original bounds before the callback can emit the visible copy.
- evidence: read
- severity: medium
- fix: packages/svg/src/fromKit.ts
- size: design
- cause: cull runs in the original frame before copy expansion
- confidence: sure

## Metadata recursion can exhaust the stack during import
- where: packages/svg/src/readMeta.ts:80 (collectNamespacedElement)
- scenario: Import an SVG with metadata enabled and a chain of several thousand elements in an opted-in namespace. Each child recursively calls collectNamespacedElement without the depth guard used by the normal SVG reader, so a deep XML document accepted by DOMParser can make parseSvg throw.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded metadata recursion
- confidence: likely

## A text use instance measures its first baseline in the source font size
- where: packages/svg/src/readText.ts:137 (parseTextElement)
- scenario: A use element at font-size 40 instantiates a text definition with y="2em" and no font size. The instance cascade gives ay=80, but LineTracker starts from the source element's default size, then its first baseline takes precedence for ordinary text. The imported baseline is 32 instead of 80.
- evidence: read
- severity: medium
- fix: packages/svg/src/tspanLines.ts
- size: function
- cause: baseline tracker reconstructs the cascade from DOM ancestry
- confidence: sure

## Marker viewport lengths discard CSS units
- where: packages/svg/src/readMarkers.ts:239 (markerEntryFrom)
- scenario: A user-space marker with a 10-by-10 viewBox uses markerWidth="1cm" and markerHeight="1cm". The reader interprets each side as 1 user unit instead of about 37.8, shrinking the marker by that factor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parseFloat substituted for length resolution
- confidence: sure

## Files read

packages/svg/src/readMarkers.ts
packages/svg/src/readMeta.ts
packages/svg/src/readPaint.ts
packages/svg/src/readRuns.ts
packages/svg/src/readText.ts
packages/svg/src/regionSvg.ts
packages/svg/src/regionSvgNodes.ts
packages/svg/src/resolvedDashes.ts
packages/svg/src/seatedHeads.ts

<!-- done: 24 findings, files read: 9 -->
