## Marker child transforms scale geometry but leave the outline at its original width
- where: packages/svg/src/readMarkers.ts:292 (markerEntryFrom)
- scenario: A marker contains a filled path with stroke-width="1" inside <g transform="scale(2)">. Its geometry doubles but its outline remains one unit wide after the common marker scaling, so the imported outline is half as thick as SVG's.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMarkers.ts
- size: function
- cause: child transform discarded before resolving outline width
- confidence: sure

## Positive marker angles with an explicit plus sign read as zero
- where: packages/svg/src/readMarkers.ts:169 (markerOrient)
- scenario: A marker with orient="+90deg" or orient="9e+1deg" comes in horizontal because the angle parser rejects the plus sign. Both forms specify a 90-degree rotation.
- evidence: read
- severity: low
- fix: packages/svg/src/readMarkers.ts
- size: line
- cause: incomplete signed SVG number pattern
- confidence: sure

## Metadata attributes starting with xmlns are silently dropped
- where: packages/svg/src/readMeta.ts:62 (collectNamespacedElement)
- scenario: A registered metadata element <m:config xmlnsVersion="2"/> loses its ordinary xmlnsVersion attribute even though the collector promises all ordinary attributes. The prefix test treats it as a namespace declaration.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: line
- cause: namespace declaration detected by an overbroad name prefix
- confidence: sure

## A display:none tspan still contributes visible glyphs and takes up space
- where: packages/svg/src/readRuns.ts:59 (readRuns)
- scenario: Import <text>A<tspan display="none">secret</tspan>B</text>. The reader places and paints all three pieces, so the text reads AsecretB instead of AB. A display:none outer tspan also fails to suppress its nested runs.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts, packages/svg/src/nestedTspans.ts
- size: function
- cause: tspan traversal checks inherited visibility but omits display
- confidence: sure

## Nested relative font sizes are taken against the text root
- where: packages/svg/src/readRuns.ts:181 (readTspanRun)
- scenario: In a 20px text with a 40px outer tspan and an inner tspan at font-size="50%", the inner glyphs should be 20px. The overlay replaces the outer size with a 0.5 scale, which resolveRuns applies to the 20px node size, yielding 10px.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: storing a parent-relative font scale in a node-relative run model
- confidence: sure

## A tspan cannot reset inherited letter spacing to normal
- where: packages/svg/src/readRuns.ts:185 (readTspanRun)
- scenario: In <text letter-spacing="8">A<tspan letter-spacing="normal">BC</tspan></text>, BC retains the 8-unit spacing. The property reader returns null for normal and the run drops that override, so the node's spacing takes effect.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: line
- cause: an explicit reset is treated as an omitted value
- confidence: sure

## Absolute baseline shifts on nested tspans use the wrong em denominator
- where: packages/svg/src/readRuns.ts:187 (readTspanRun)
- scenario: In 20px text, a 40px outer tspan contains an inner tspan with baseline-shift="10px". The reader divides by 40, but resolveRuns multiplies the stored value by the text's 20px size. The glyphs move by 5px instead of 10px.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: parent-size normalization for a node-size-relative field
- confidence: sure

## SVG text in CDATA disappears on the normal import path
- where: packages/svg/src/readRuns.ts:66 (readRuns)
- scenario: Import <text><![CDATA[A & B]]></text>. CDATA is nodeType 4, so the loop drops it and the element imports with empty text. Adding an explicit x attribute switches to textContent and recovers the same text.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts, packages/svg/src/nestedTspans.ts
- size: line
- cause: text-node filter excludes CDATA
- confidence: sure

## A declared line count can make SVG text import exhaust memory
- where: packages/svg/src/readRuns.ts:84 (readRuns)
- scenario: Read <text>A<tspan x="0" dy="20" data-weasel-lines="1000000000">B</tspan></text>. The line tracker accepts the integer and the loop tries to allocate one empty array per declared line, hanging or exhausting memory instead of rejecting an unrepresentable line count.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts, packages/svg/src/tspanLines.ts
- size: function
- cause: unbounded line-count allocation
- confidence: sure

## A tspan with non-scaling stroke alone loses the vector effect
- where: packages/svg/src/readRuns.ts:205 (readTspanRun)
- scenario: In a scaled <text stroke="red" stroke-width="2"> with a child <tspan vector-effect="non-scaling-stroke">, the child sets no property in STROKE_KEYS. Its stroke inherits the text's scaled world width instead of staying two pixels wide.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts, packages/svg/src/readPaint.ts
- size: function
- cause: the decision to build a run stroke ignores vector-effect
- confidence: sure

## Initial typography declarations on a tspan fail to clear the parent's settings
- where: packages/svg/src/readRuns.ts:171 (readTspanRun)
- scenario: In <text font-weight="bold" font-style="italic"> with a <tspan style="font-weight:initial;font-style:initial">, deriveStyle removes both inherited properties but the reader only assigns a run override when the raw value parses as a weight or style. That tspan stays bold and italic instead of going to normal.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: run overrides use raw property values without handling CSS initial
- confidence: sure

## Tspan opacity disappears at import
- where: packages/svg/src/readRuns.ts:198 (readTspanRun)
- scenario: In <text>A<tspan opacity="0">B</tspan>C</text>, the transparent B should still consume advance but should paint no ink. Only the text element has its opacity read, and B imports as fully visible.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: the tspan style reader never reads element opacity
- confidence: sure

## Marker paths ignore the SVG fill-rule
- where: packages/svg/src/readMarkers.ts:303 (markerEntryFrom)
- scenario: A marker path with fill-rule="evenodd" and two nested clockwise contours renders with a hole in SVG. lowerLeaf does not read the fill-rule property and markerEntryFrom looks only at the path returned by lowerLeaf, so the imported head fills the hole.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMarkers.ts
- size: line
- cause: fill rule read from geometry instead of cascaded style
- confidence: sure

## Marker reference percentages are parsed as absolute coordinates
- where: packages/svg/src/readMarkers.ts:159 (markerRef)
- scenario: A marker with viewBox="0 0 10 10" and refX="50%" anchors at x=50 rather than x=5 in marker coordinates, shifting the imported head well away from its path endpoint.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMarkers.ts
- size: line
- cause: parseFloat discards the percentage unit
- confidence: sure

## Text from an undeclared metadata child is copied into its parent
- where: packages/svg/src/readMeta.ts:83 (collectNamespacedElement)
- scenario: With only urn:meta registered, <m:record xmlns:u="urn:other"><u:entry>discard me</u:entry></m:record> imports with text "discard me". The undeclared child is skipped, but textContent reads through it and leaks its text into the registered record.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: function
- cause: descendant text collected after namespace filtering
- confidence: sure

## Region export drops custom group clip paths
- where: packages/svg/src/regionSvgNodes.ts:127 (regionSvgNodes)
- scenario: A group with clipFromPose returning a rectangle and a child covering twice that rectangle shows only the clipped ink on canvas. Region SVG exports the child outside the custom rectangle because the adapter forwards clip but leaves out clipFromPose.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: line
- cause: the scene adapter drops the custom clip callback
- confidence: sure

## Region export draws boolean groups as raw children
- where: packages/svg/src/regionSvgNodes.ts:125 (regionSvgNodes)
- scenario: Export a boolean difference group, such as a rectangle minus a centered circle. The scene draws the rectangle with a hole, but the SVG adapter discards the consumesChildren flag and never supplies the group's derived boolean path to the lowering step. The source children are visited as ordinary artwork.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: function
- cause: boolean consumption and derived geometry are omitted from the export tree
- confidence: sure

## Region export culls children using the original pose even for transformed copies
- where: packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)
- scenario: Export a region containing only a translated group copy. Even if the group's drawn bounds admit it to the walk, svgNodesFromKit calls include for each copied child with the same id, and the callback tests the child's original pose. A child outside the region before translation is omitted from the visible copy.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts, packages/svg/src/fromKit.ts
- size: design
- cause: culling has no copy transform
- confidence: sure

## Derived paths lose paint inherited from their parent in region SVG
- where: packages/svg/src/regionSvgNodes.ts:81 (derivedNodes)
- scenario: A connector with stroke="inherit" in its scene data lives inside a group with a red stroke. The renderer resolves the group's paint, but the SVG derived-path branch does not pass inherited paint to resolvePartPaint, so it writes the connector with no stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: line
- cause: inherited paint dropped on the derived leaf branch
- confidence: sure

## Two seated heads can leave a visible shaft where the canvas has none
- where: packages/svg/src/seatedHeads.ts:45 (cutShaft)
- scenario: A 10-unit line with two heads inset by 6 units each has no surviving stroke ribbon. trimPathEnds returns null and SVG writes the original full stroke with tip defs, so the shaft remains visible and both heads lose their individual seating.
- evidence: read
- severity: medium
- fix: packages/svg/src/seatedHeads.ts
- size: function
- cause: empty trimmed shaft is treated as a request to keep the original shaft
- confidence: sure

## Cutting the shaft for a seated head can delete an unrelated mid marker
- where: packages/svg/src/seatedHeads.ts:44 (cutShaft)
- scenario: On M0 0 H2 H20 with a start head inset by 4 and a mid marker, the renderer still places a mid head at x=2 on the authored path. SVG places its mid markers on the cut shaft, which begins at x=4 and has lost that vertex.
- evidence: read
- severity: medium
- fix: packages/svg/src/seatedHeads.ts
- size: design
- cause: middle marker placement reuses trimmed shaft geometry
- confidence: sure

## Dash normalization counts the portions removed by seated heads
- where: packages/svg/src/resolvedDashes.ts:34 (pathDashes)
- scenario: A 100-unit line with two 10-unit seating insets and dash [0.0009, 0.0009] crosses the 100,000-run cutoff at the authored length but stays below it at the visible 80-unit length. For a stroke without explicit trim, the renderer tests the shortened ribbon and dashes it. SVG tests the authored path before seating and writes a solid shaft.
- evidence: read
- severity: low
- fix: packages/svg/src/resolvedDashes.ts, packages/svg/src/seatedHeads.ts
- size: function
- cause: cutoff evaluated before marker insets
- confidence: sure

## A tspan's color override does not update inherited currentColor paint
- where: packages/svg/src/readRuns.ts:201 (readTspanRun)
- scenario: In <text fill="currentColor" color="red">A<tspan color="blue">B</tspan></text>, B should be blue. The tspan's cascaded fill remains currentColor, but the reader only recalculates it when fill or fill-opacity is set on that tspan. The same problem affects an inherited currentColor stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts, packages/svg/src/readPaint.ts
- size: function
- cause: run-paint override detection misses the color dependency
- confidence: sure

## A marker with a zero-width viewport still draws without a viewBox
- where: packages/svg/src/readMarkers.ts:238 (markerEntryFrom)
- scenario: Reference a marker with markerWidth="0", no viewBox, and a nonempty path. SVG disables rendering of the marker at zero width. The importer starts with unit scale, reads markerWidth for the geometry scale only when there is a viewBox, and produces the full head.
- evidence: read
- severity: low
- fix: packages/svg/src/readMarkers.ts
- size: line
- cause: disabled viewport dimensions never checked
- confidence: sure

## Fontless text width estimation ignores styled run sizes
- where: packages/svg/src/readText.ts:46 (laidOutWidth)
- scenario: Import text-anchor="end" text at x="100" with a 16px base size and a 64px tspan containing all its glyphs in an environment without a usable font. The fallback estimates each glyph at 0.6 times 16px, even though the explicitly sized runs are available. The imported box and anchor calculation use a width one quarter of the estimate implied by the glyphs' actual size.
- evidence: read
- severity: medium
- fix: packages/svg/src/readText.ts
- size: function
- cause: fontless fallback measures plain text at one node-wide font size
- confidence: sure

## Seating a fixed-angle marker shifts its tip along the wrong axis
- where: packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)
- scenario: A horizontal rightward line has an end marker with inset 4 and fixed orientation 90 degrees. The renderer computes the tip four units to the right of the shaft cutoff, then draws the marker rotated about that tip. SVG seats the def at the cutoff and applies the reference offset along the marker's rotated vertical axis, moving the head down instead of right.
- evidence: read
- severity: medium
- fix: packages/svg/src/seatedHeads.ts, packages/svg/src/markerDefs.ts
- size: design
- cause: reference offset rotates with the marker instead of following the shaft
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

<!-- done: 26 findings, files read: 9 -->
