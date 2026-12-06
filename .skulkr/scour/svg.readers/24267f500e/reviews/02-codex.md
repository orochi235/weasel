## Prefixed SVG marker definitions cannot be resolved
- where: packages/svg/src/readMarkers.ts:55 (ingestMarkers)
- scenario: An SVG document written with the SVG namespace bound to `s` defines `<s:marker id="arrow">` for a path's `marker-end="url(#arrow)"`. The qualified-name lookup misses the def and deletes the marker reference.
- evidence: read
- severity: low
- size: line
- cause: qualified-name lookup for SVG marker elements
- confidence: sure

## Percentage marker references are used as raw coordinates
- where: packages/svg/src/readMarkers.ts:154 (markerRef)
- scenario: With `viewBox="0 0 10 10"` and `refX="50%"`, the marker should anchor at x=5. Import anchors it at x=50, shifting the marker off the endpoint.
- evidence: read
- severity: medium
- size: function
- cause: parseFloat discards the percentage unit
- confidence: sure

## Zero-sized marker viewports still produce drawable markers
- where: packages/svg/src/readMarkers.ts:237 (markerEntryFrom)
- scenario: A marker with `markerWidth="0"` and no viewBox should draw nothing. The importer never consults the width on this path and registers the marker at full scale.
- evidence: read
- severity: low
- size: function
- cause: viewport dimensions are only used for scaling a viewBox
- confidence: sure

## Marker child transforms scale geometry but leave outline width unchanged
- where: packages/svg/src/readMarkers.ts:292 (markerEntryFrom)
- scenario: A marker containing one stroked path under `<g transform="scale(2)">` has its shape doubled on import, while its 1-unit outline should also double. Outline width only uses the marker viewport and units scale.
- evidence: read
- severity: medium
- size: function
- cause: collected parts discard their local transform before outline conversion
- confidence: sure

## Explicit positive marker angles fall back to zero
- where: packages/svg/src/readMarkers.ts:169 (markerOrient)
- scenario: `orient="+45"` is a signed positive angle. The regex rejects the plus sign and the marker points at 0 degrees instead of 45.
- evidence: read
- severity: low
- size: line
- cause: angle regex accepts only a minus sign
- confidence: sure

## Metadata attributes beginning with xmlns are discarded
- where: packages/svg/src/readMeta.ts:62 (collectNamespacedElement)
- scenario: A collected extension element `<ext:source xmlnsVersion="2"/>` loses the ordinary `xmlnsVersion` attribute even though the importer collects ordinary attributes on extension elements.
- evidence: read
- severity: low
- size: line
- cause: namespace declarations are detected by a name prefix
- confidence: sure

## Standalone CDATA text disappears when there is no x or dx attribute
- where: packages/svg/src/readRuns.ts:66 (readRuns)
- scenario: `<text><![CDATA[Revenue & costs]]></text>` produces empty text because CDATA is a different DOM node type. Adding `x="0"` preserves the same content via the textContent fast path.
- evidence: read
- severity: medium
- size: line
- cause: child walk accepts text nodes and skips CDATA
- confidence: sure

## Display-none tspans contribute visible text and advance
- where: packages/svg/src/readRuns.ts:58 (readRuns)
- scenario: `<text>A<tspan display="none">secret</tspan>B</text>` imports as painted `AsecretB` instead of `AB`. The walk also assigns glyph positioning entries to the skipped-in-SVG text.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: function
- cause: tspan collection checks visibility but omits display suppression
- confidence: sure

## A nested relative font size resolves against the text root
- where: packages/svg/src/readRuns.ts:181 (readTspanRun)
- scenario: A 20-unit text with an outer tspan at 40 units and an inner tspan at 50% imports the inner text at 10 units instead of 20. The inner run's scale replaces the outer run's size and applies against the text node.
- evidence: read
- severity: medium
- size: function
- cause: flat runs store a relative size computed against the wrong parent
- confidence: sure

## Normal letter spacing on a tspan inherits the surrounding tracking
- where: packages/svg/src/readRuns.ts:185 (readTspanRun)
- scenario: In `<text letter-spacing="3">A<tspan letter-spacing="normal">BC</tspan></text>`, BC retains 3 units of tracking instead of resetting to the default.
- evidence: read
- severity: medium
- size: line
- cause: null reset is treated as an unspecified override
- confidence: sure

## A tspan cannot reset an outer tspan's baseline shift to zero
- where: packages/svg/src/readRuns.ts:186 (readTspanRun)
- scenario: `<text><tspan baseline-shift="super">A<tspan baseline-shift="baseline">B</tspan></tspan></text>` imports B as superscript. The reset parses to an empty object and the overlay preserves the outer script.
- evidence: read
- severity: medium
- size: function
- cause: baseline reset has no run field to replace the outer shift
- confidence: sure

## Absolute baseline shifts inside nested tspans use the wrong em denominator
- where: packages/svg/src/readRuns.ts:187 (readTspanRun)
- scenario: In 20-unit text, a 40-unit outer tspan containing a tspan with `baseline-shift="10px"` moves the inner glyphs 5 units. The importer divides by 40 and the run resolver multiplies by the text node's 20.
- evidence: read
- severity: medium
- size: function
- cause: absolute lengths are normalized to the immediate parent but rendered against the text root
- confidence: sure

## Tspan color overrides leave inherited currentColor paints unchanged
- where: packages/svg/src/readRuns.ts:201 (readTspanRun)
- scenario: In `<text fill="currentColor" color="red">A<tspan color="blue">B</tspan></text>`, B inherits the red kit fill. The computed SVG fill on B resolves currentColor to blue. The same path affects a stroke using currentColor.
- evidence: read
- severity: medium
- size: function
- cause: paint override detection only checks the fill and stroke declarations
- confidence: sure

## Tspan non-scaling stroke is ignored on its own
- where: packages/svg/src/readRuns.ts:205 (readTspanRun)
- scenario: In `<text stroke="red"><tspan vector-effect="non-scaling-stroke">AB</tspan></text>`, the run continues to use the node's world-unit stroke. Its stroke should retain the red paint with a pixel width.
- evidence: read
- severity: medium
- size: function
- cause: run stroke overrides are gated on stroke declarations alone
- confidence: sure

## A first tspan's absolute x is ignored
- where: packages/svg/src/readRuns.ts:85 (readRuns)
- scenario: `<text x="10"><tspan x="80">ABC</tspan></text>` starts at x=10 instead of x=80. The leading tspan reaches placement with an x list of length one, which supplies no horizontal lead, and the final node uses the text element's x.
- evidence: read
- severity: medium
- fix: packages/svg/src/readText.ts, packages/svg/src/glyphShifts.ts
- size: function
- cause: the first glyph's absolute horizontal position is taken from the container
- confidence: sure

## Region SVG export omits pose-driven clips
- where: packages/svg/src/regionSvgNodes.ts:126 (regionSvgNodes)
- scenario: A group with `clipFromPose` returning a 10×10 rectangle contains a 30×30 child. Exporting a region that covers the whole child includes its ink outside the clip because the adapter omits the clip callback.
- evidence: read
- severity: medium
- size: line
- cause: the region tree adapter forwards static clips only
- confidence: sure

## Region export draws the operands of boolean groups
- where: packages/svg/src/regionSvgNodes.ts:121 (regionSvgNodes)
- scenario: Export an intersection of two overlapping shapes. The region adapter omits `consumesChildren` and the derived result, so the SVG emits the operands as regular children instead of drawing their intersection.
- evidence: read
- severity: high
- size: function
- cause: the SVG tree adapter erases boolean group semantics
- confidence: sure

## Region export loses inherited paint on derived paths
- where: packages/svg/src/regionSvgNodes.ts:81 (derivedNodes)
- scenario: A connector with `stroke: INHERIT` under a group with a red stroke paints red on canvas. The region leaf passes only the node's own data to resolvePartPaint, leaving no stroke to emit. The same loss applies to inherited fill on a derived part.
- evidence: read
- severity: medium
- size: function
- cause: inherited paint is omitted from derived part paint resolution
- confidence: sure

## Region export ignores a derived node's own rotation and transform
- where: packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)
- scenario: A root connector with a straight horizontal derived route and a 90-degree node rotation renders a vertical stroke on the canvas. SVG culling uses the rotated drawn bounds, but the emitted path still follows the horizontal route.
- evidence: read
- severity: medium
- size: function
- cause: derived path lowering substitutes the part bounds for the painted frame
- confidence: sure

## Region culling ignores bounds from an explicitly supplied painter
- where: packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)
- scenario: A painter passed through `painters` supplies drawnBounds and draws a path that reaches the region from a pose wholly outside it. Culling asks the scene's registered painter for bounds and drops the node before the supplied painter is called.
- evidence: read
- severity: medium
- size: function
- cause: painter selection for culling differs from painter selection for output
- confidence: sure

## Region culling discards children that reach the region through copies
- where: packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)
- scenario: A group and child sit around x=0, with a copy translated to x=100. Exporting a region around x=100 drops the group or its child before the SVG walk can emit the translated copy.
- evidence: read
- severity: medium
- size: design
- cause: inclusion uses only the original node's drawn bounds
- confidence: sure

## Dash density is decided before marker insets shorten the shaft
- where: packages/svg/src/resolvedDashes.ts:34 (pathDashes)
- scenario: A 100-unit line with a 50-unit marker inset and dash array `[0.0008, 0.0008]` falls below the run limit along its 50-unit shaft. SVG tests against 100 units and emits a solid line while the canvas keeps the pattern.
- evidence: read
- severity: low
- size: function
- cause: SVG measures the original path while canvas subtracts marker insets
- confidence: sure

## A seated head that consumes the whole shaft leaves the full stroke visible
- where: packages/svg/src/seatedHeads.ts:44 (cutShaft)
- scenario: A short line with an end arrow whose inset exceeds its length should draw the arrow and no shaft. trimPathEnds returns null and withSeatedHeads emits the original stroked line with the marker.
- evidence: read
- severity: medium
- size: function
- cause: a fully consumed shaft is treated as an uncut shaft
- confidence: sure

## Seating markers moves a bounds-relative stroke gradient
- where: packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)
- scenario: An open diagonal path uses a bounds-relative gradient from its original start to end. Seating its end marker shortens the SVG geometry while leaving the gradient in object bounding box units, so the gradient's final color arrives at the cut point. The original path bounds should still place the gradient.
- evidence: read
- severity: medium
- size: function
- cause: bounds-relative paint is carried to the cut shaft without resolving its bounds
- confidence: sure

## Marker opacity is discarded for a single filled part
- where: packages/svg/src/readMarkers.ts:290 (markerEntryFrom)
- scenario: A marker with one path `fill="red" opacity=".4"` should draw a translucent red head. The importer reads its fill and fill-opacity but drops the part's opacity and produces an opaque head.
- evidence: read
- severity: medium
- size: function
- cause: marker paint conversion only receives inherited presentation properties
- confidence: sure

## Metadata collection reorders interleaved namespaced siblings
- where: packages/svg/src/readMeta.ts:78 (collectNamespacedElement)
- scenario: An extension element containing `<ext:step/><ext:wait/><ext:step/>` serializes as two steps followed by the wait. An extension that interprets children in document order receives a different sequence after the promised lossless round trip.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/svg/src/metaXml.ts
- size: design
- cause: sibling order is represented only within a bucket for each tag name
- confidence: sure

## Mixed text and elements lose the surrounding metadata text
- where: packages/svg/src/readMeta.ts:82 (collectNamespacedElement)
- scenario: `<ext:label>Start <ext:em>here</ext:em> first</ext:label>` round-trips with only the nested `ext:em` element. The ordinary text before and after it is lost.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/svg/src/metaXml.ts
- size: design
- cause: metadata represents text only for a leaf element
- confidence: sure

## Explicit inheritance of vector-effect loses non-scaling strokes
- where: packages/svg/src/readPaint.ts:118 (isNonScalingStroke)
- scenario: A path with `vector-effect="inherit"` in a scaled group with `vector-effect="non-scaling-stroke"` imports with a scaled world stroke. The path explicitly requests the parent's computed value even though vector-effect is non-inherited by default.
- evidence: read
- severity: low
- size: function
- cause: explicit CSS inherit is handled like an absent declaration
- confidence: sure

## Fixed-angle seated markers shift along the head angle instead of the shaft tangent
- where: packages/svg/src/seatedHeads.ts:57 (withSeatedHeads)
- scenario: On a horizontal shaft with a fixed 90-degree end marker and a positive inset, the canvas seats the anchor along the shaft and rotates the head about that anchor. SVG moves the reference point in the marker's rotated coordinates, offsetting the head vertically from the shortened endpoint.
- evidence: read
- severity: medium
- fix: packages/svg/src/markerDefs.ts
- size: function
- cause: a seated marker's reference-point displacement assumes its angle follows the shaft
- confidence: sure

## Text measures its box before defaulting SVG direction to ltr
- where: packages/svg/src/readText.ts:154 (parseTextElement)
- scenario: External mixed Hebrew and Latin text with no direction is measured with the kit's auto direction. The node is then forced to ltr for rendering. A font whose shaping or kerning depends on the resolved direction can produce a different advance, leaving a centered or end-anchored text box misplaced.
- evidence: read
- severity: low
- size: line
- cause: the SVG direction default is applied after width measurement
- confidence: likely

## A span's xml:space override does not control its text
- where: packages/svg/src/readRuns.ts:90 (readRuns)
- scenario: `<text>A<tspan xml:space="preserve">  B</tspan>C</text>` loses one of the two spaces before B. The final collapse decision uses only the text element's whitespace mode and disregards the span's override.
- evidence: read
- severity: medium
- fix: packages/svg/src/textWhitespace.ts
- size: function
- cause: whitespace mode is applied to the whole text element after span collection
- confidence: sure

## Cutting a shaft for an end marker removes mid markers on the cut segment
- where: packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)
- scenario: A polyline goes from x=0 to a corner at x=90 and then to an endpoint 10 units away. An end head with an inset of 15 consumes the last segment and the corner. The kit still draws the mid marker at the authored corner, while SVG drops it because the shortened shaft no longer has that vertex.
- evidence: read
- severity: medium
- size: design
- cause: the same shortened geometry is used for shaft ink and mid-marker sites
- confidence: sure

## Marker viewport dimensions ignore SVG length units
- where: packages/svg/src/readMarkers.ts:239 (markerEntryFrom)
- scenario: A square-viewBox marker with `markerWidth="6pt"` and `markerHeight="6pt"` scales its body to 6 marker units rather than the 8 user units that each 6pt dimension represents.
- evidence: read
- severity: low
- size: function
- cause: viewport size uses parseFloat without converting length units
- confidence: sure

## Region export bypasses a supplied painter for a node with a derived path
- where: packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)
- scenario: A caller supplies a painter that claims its connector and draws a distinct route decoration. As soon as the connector has a derived path, export takes the built-in derived lowering before consulting the painter, despite the documented precedence of supplied painters.
- evidence: read
- severity: medium
- size: function
- cause: the derived-path shortcut runs before custom painter selection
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

<!-- done: 34 findings, files read: 9 -->
