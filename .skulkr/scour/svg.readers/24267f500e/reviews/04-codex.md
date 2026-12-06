## A tspan with display none still paints and takes up space
- where: packages/svg/src/readRuns.ts:58 (readRuns)
- scenario: Import `<text>A<tspan style="display:none">B</tspan>C</text>`. The runs contain and paint ABC, and B consumes a glyph position. SVG displays AC with no space or positioning slot for B. The same issue applies to descendants of a display-none tspan.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: function
- cause: run traversal ignores display
- confidence: sure

## Nested relative font sizes resolve against the root text size
- where: packages/svg/src/readRuns.ts:181 (readTspanRun)
- scenario: In a 20px text, nest a tspan with font-size 50% inside another tspan with font-size 50%. The inner text renders at 10px instead of 5px. The inner fontScale replaces the outer fontScale and resolveRuns multiplies it by the root size.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: parent-relative scale stored as text-relative scale
- confidence: sure

## A color override fails to recolor a tspan's inherited currentColor paint
- where: packages/svg/src/readRuns.ts:201 (readTspanRun)
- scenario: Import `<text color="red" fill="currentColor" stroke="currentColor">A<tspan color="blue">B</tspan></text>`. B inherits red fill and stroke from the imported text node because the run gets neither override. SVG resolves both paints to blue on B.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: paint override detection ignores color
- confidence: sure

## A tspan's non-scaling stroke declaration is lost when it inherits the paint
- where: packages/svg/src/readPaint.ts:130 (setsOwnStroke)
- scenario: A text with a stroke contains a tspan with only `vector-effect="non-scaling-stroke"`. The run retains the text's world-unit stroke width, so the tspan stroke scales along with the text. Its own vector effect should pin its width in pixels.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: stroke override detection omits vector effect
- confidence: sure

## A tspan cannot reset inherited italic, weight or font size with initial
- where: packages/svg/src/readRuns.ts:170 (readTspanRun)
- scenario: Import bold italic 30px text with a tspan styled `font-weight:initial; font-style:initial; font-size:initial`. The tspan stays bold, italic and 30px because reading the raw keyword produces no run override. Those properties should reset to normal weight, normal style and medium size.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: run overrides bypass computed CSS resets
- confidence: sure

## Nested baseline resets retain the outer tspan's shift
- where: packages/svg/src/readRuns.ts:186 (readTspanRun)
- scenario: An outer tspan with baseline-shift super contains a tspan with baseline-shift baseline or zero. The inner run still carries the outer script because shiftInEms returns an empty object for the reset and overlay clears the pair only if the new run has one of its keys.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: explicit zero shift represented as absent
- confidence: sure

## Explicit baseline-shift inheritance drops the enclosing text's shift
- where: packages/svg/src/readRuns.ts:61 (readRuns)
- scenario: Import `<text baseline-shift="super">A<tspan baseline-shift="inherit">B</tspan></text>`. B loses the superscript applied to A. The presence of inherit suppresses the enclosing text's shift and the property reader supplies no replacement.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts
- size: line
- cause: declaration presence mistaken for an override
- confidence: sure

## XML CDATA text disappears on the ordinary text path
- where: packages/svg/src/readRuns.ts:66 (readRuns)
- scenario: Import `<text><![CDATA[A & B]]></text>` in an XML SVG. With no x or dx attribute, the importer drops the CDATA node and emits empty text. The fast path for a text element with x reads the same content through textContent and retains it.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: function
- cause: character data filter accepts only TEXT_NODE
- confidence: sure

## Tspan xml:space overrides are ignored when importing text
- where: packages/svg/src/readRuns.ts:90 (readRuns)
- scenario: Import `<text>A<tspan xml:space="preserve">  B</tspan></text>`. Import collapses the two spaces into one because it makes one whitespace decision at the outer text. A nested xml:space default inside a preserving text fails in the opposite direction.
- evidence: read
- severity: medium
- fix: packages/svg/src/textWhitespace.ts
- size: function
- cause: whitespace preservation decided for the whole text
- confidence: sure

## Tab size takes effect after import has measured the text
- where: packages/svg/src/readText.ts:188 (parseTextElement)
- scenario: Import XML-space-preserved tabbed text with `data-weasel-tab-size="8"`, a registered font, no explicit Weasel width and text-anchor middle. The width and left edge are computed with the default tab size, then the renderer gets tab size 8, so the painted text is no longer centered on x.
- evidence: read
- severity: low
- fix: packages/svg/src/readText.ts
- size: line
- cause: layout option applied after measuring
- confidence: sure

## Marker dimensions of zero do not suppress the marker
- where: packages/svg/src/readMarkers.ts:237 (markerEntryFrom)
- scenario: A marker with markerWidth 0, no viewBox and a filled triangle still produces an ordinary visible triangle on the imported line. SVG disables rendering when either marker dimension is zero. With a viewBox, setting only one dimension can still leave visible stroked geometry depending on the aspect-ratio mode.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMarkers.ts
- size: function
- cause: marker dimensions only used as viewBox scale factors
- confidence: sure

## Marker outline width ignores transforms on the marker's children
- where: packages/svg/src/readMarkers.ts:292 (markerEntryFrom)
- scenario: Import a stroke-width 1 outline inside a marker's `<g transform="scale(2)">`. The outline geometry doubles but the effective outline width stays 1 marker unit. SVG scales both the outline centerline and its width.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMarkers.ts
- size: function
- cause: outline width only includes viewport scale
- confidence: sure

## Marker opacity is discarded when building the marker entry
- where: packages/svg/src/readMarkers.ts:283 (markerEntryFrom)
- scenario: Import a marker containing one solid red path with `opacity="0.25"` directly on the path or on a wrapping group. The path is minted with opaque red fill. The source SVG composites it at 25% opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMarkers.ts
- size: function
- cause: marker traversal retains inheritable styles only
- confidence: sure

## Context-stroke marker paint ignores its own paint opacity
- where: packages/svg/src/readMarkers.ts:187 (markerPaint)
- scenario: A marker path with `fill="context-stroke" fill-opacity="0"` on an opaque blue line is imported as a visible blue marker. SVG applies the marker's fill opacity to that contextual paint, making it invisible.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMarkers.ts, packages/stroke/src/markerHeads.ts
- size: design
- cause: contextual paint sentinel has no opacity
- confidence: sure

## Valid signed marker angles are read as zero
- where: packages/svg/src/readMarkers.ts:169 (markerOrient)
- scenario: Import an asymmetric marker with `orient="+45deg"` or `orient="1e+2deg"`. The marker points at zero because the angle regex rejects plus signs. It should point at 45 or 100 degrees respectively.
- evidence: read
- severity: low
- fix: packages/svg/src/readMarkers.ts
- size: line
- cause: angle grammar excludes positive signs
- confidence: sure

## Marker length units are stripped without conversion
- where: packages/svg/src/readMarkers.ts:233 (markerEntryFrom)
- scenario: A marker with `markerWidth="1in" markerHeight="1in" viewBox="0 0 10 10" markerUnits="userSpaceOnUse"` is scaled to a 1 by 1 viewport by parseFloat. The absolute length is 96 CSS pixels, so the imported marker is much smaller.
- evidence: read
- severity: low
- fix: packages/svg/src/readMarkers.ts
- size: function
- cause: dimension parsed as unitless number
- confidence: sure

## Metadata attributes beginning with xmlns are dropped
- where: packages/svg/src/readMeta.ts:62 (collectNamespacedElement)
- scenario: A declared metadata child `<m:entry xmlnsSource="author"/>` loses its ordinary xmlnsSource attribute during round-trip. Only namespace declarations should be skipped.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: line
- cause: namespace declaration checked by broad name prefix
- confidence: sure

## Dropped foreign metadata children leak their words into retained metadata
- where: packages/svg/src/readMeta.ts:83 (collectNamespacedElement)
- scenario: With only m registered, parse `<m:entry>Keep<other:note>discard me</other:note></m:entry>`. The foreign child is skipped but its text is serialized as part of the retained m:entry. The result should keep the direct text Keep and drop the undeclared subtree.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: line
- cause: textContent reads skipped subtrees
- confidence: sure

## Namespaced metadata loses ordering between sibling tags
- where: packages/svg/src/readMeta.ts:79 (collectNamespacedElement)
- scenario: Three declared metadata children `<m:a>first</m:a><m:b>second</m:b><m:a>third</m:a>` round-trip in the order first, third, second. Grouping by name erases ordering information despite the namespace pass-through contract.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/types.ts, packages/svg/src/metaXml.ts
- size: design
- cause: ordered siblings stored only in name buckets
- confidence: sure

## SVG region export draws the operands of boolean marks
- where: packages/svg/src/regionSvgNodes.ts:124 (regionSvgNodes)
- scenario: Export a region containing a subtraction mark with two filled children. SVG export writes the derived subtraction path and then the operand shapes, covering the hole. The temporary tree omits consumesChildren, so svgNodesFromKit never enters its boolean handling.
- evidence: read
- severity: high
- fix: packages/svg/src/regionSvgNodes.ts, packages/svg/src/fromKit.ts
- size: function
- cause: temporary tree drops the boolean consumption flag
- confidence: sure

## A copy inside the export region is culled with its off-region original
- where: packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)
- scenario: A group copies a child at x=0 by translating it to x=100. Export only the area around x=100. Even when the group is kept, the child is filtered by its original drawn AABB when svgNodesFromKit emits the copy, leaving an empty SVG where the canvas draws the translated child.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts, packages/svg/src/fromKit.ts
- size: design
- cause: culling does not account for copy transforms
- confidence: sure

## SVG region export drops inherited paint on derived paths
- where: packages/svg/src/regionSvgNodes.ts:79 (derivedNodes)
- scenario: A derived connector inside a group sets its stroke to inherit, and the group provides a blue stroke. The canvas resolves the group paint, but SVG builds the derived path without passing inherited paint to resolvePartPaint, leaving the connector unpainted. This also affects derived parts using the same inheritance chain.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: function
- cause: inherited paint context omitted from derived lowering
- confidence: sure

## SVG region export leaves out pose-based clipping
- where: packages/svg/src/regionSvgNodes.ts:126 (regionSvgNodes)
- scenario: A mark uses clipFromPose to keep a child inside a small rectangle. Export a region containing the mark and the portion of its child outside that rectangle. The SVG paints the overflow because the temporary tree copies clip but never clipFromPose.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: line
- cause: clip callback omitted from tree adapter
- confidence: sure

## A copy callback receives a reduced node during SVG export
- where: packages/svg/src/regionSvgNodes.ts:127 (regionSvgNodes)
- scenario: A copiesFromPose callback branches on its node's id or layer to choose a translation. Canvas supplies the scene node. SVG passes the temporary tree node, which has neither id nor layer, so the callback takes another branch or throws if it dereferences one of those fields.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: line
- cause: scene callback invoked with projected node
- confidence: sure

## Export painters cannot override the derived-path painter
- where: packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)
- scenario: Supply an export painter whose matches accepts a connector with a derived path. Its paint method is never called and the SVG contains the default connector even though the options promise that the first claiming supplied painter draws the node.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: function
- cause: derived fallback runs before painter selection
- confidence: sure

## A seated head exports an intact shaft when the insets consume it
- where: packages/svg/src/seatedHeads.ts:44 (cutShaft)
- scenario: Export a five-unit line with an end marker whose inset is ten units. trimPathEnds returns null and the SVG falls back to the original fully stroked shaft plus an unseated head. Canvas removes the shaft when the inset consumes the line.
- evidence: read
- severity: medium
- fix: packages/svg/src/seatedHeads.ts, packages/svg/src/serialize.ts
- size: function
- cause: empty trimmed shaft conflated with no seating
- confidence: sure

## Seated fixed-angle heads are shifted off their intended positions
- where: packages/svg/src/seatedHeads.ts:40 (cutShaft)
- scenario: Export a horizontal line with a positive end inset and a marker entry with fixed orientation of 90 degrees. The shaft is cut leftward along x, but SVG's displaced refX shifts the marker tip vertically along its fixed orientation. The canvas seats the tip using the shaft direction and rotates the marker at that tip.
- evidence: read
- severity: medium
- fix: packages/svg/src/seatedHeads.ts, packages/svg/src/markerDefs.ts
- size: design
- cause: reference offset rotates with the marker instead of the shaft
- confidence: sure

## Dash run budget counts shaft length that a seated head removes
- where: packages/svg/src/resolvedDashes.ts:34 (pathDashes)
- scenario: With a long line and a seated marker, choose a dash array whose run count is just over MAX_DASH_RUNS on the full line but below it after the marker inset. The SVG removes the dash array before seating the head and paints the shortened shaft solid. Canvas applies the budget to the shortened shaft for a stroke without a trim window, so it keeps the pattern.
- evidence: read
- severity: low
- fix: packages/svg/src/resolvedDashes.ts, packages/svg/src/seatedHeads.ts
- size: function
- cause: dash budget evaluated before marker seating
- confidence: sure

## Reused text can compute its vertical position from the wrong font size
- where: packages/svg/src/readText.ts:136 (parseTextElement)
- scenario: A defs text with `y="2em"` has no font-size of its own and is referenced by a use with font-size 30. parseTextElement reads ay as 60 under the use cascade, but LineTracker rereads the y against the source ancestry, typically as 32. The first glyph lands there and tracker.firstBaseline wins over the correct ay.
- evidence: read
- severity: medium
- fix: packages/svg/src/tspanLines.ts, packages/svg/src/readRuns.ts
- size: function
- cause: positioning readers disagree about the active cascade
- confidence: sure

## Unregistered-font width estimation ignores styled run sizes
- where: packages/svg/src/readText.ts:46 (laidOutWidth)
- scenario: With no registered font able to measure the text, import a centered label whose 16px text contains a 64px tspan covering the whole label. Its estimated width is the same as a label drawn wholly at 16px, so the stored left edge is too far right. Even the fallback can use the resolved font size of the run.
- evidence: read
- severity: medium
- fix: packages/svg/src/readText.ts
- size: function
- cause: fallback measures plain text with one root font size
- confidence: sure

## Tspan opacity has no effect on imported glyphs
- where: packages/svg/src/readRuns.ts:169 (readTspanRun)
- scenario: Import `<text>A<tspan opacity="0">B</tspan>C</text>`. B should occupy space without painting. Its opacity is never read and it stays visible. The same omission leaves a tspan with opacity 0.5 fully opaque.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: design
- cause: tspan lowering omits element opacity
- confidence: sure

## Whitespace-only metadata text disappears during round-trip
- where: packages/svg/src/readMeta.ts:83 (collectNamespacedElement)
- scenario: A declared metadata element `<m:separator xml:space="preserve">   </m:separator>` is read without a text field, then serialized empty. The preserved spaces are valid contents of a text-only metadata element.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: line
- cause: whitespace-only text treated as absent
- confidence: sure

## A derived mark with no current path exports its authored fallback
- where: packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)
- scenario: A derived mark has authored geometry and a derivePath callback that currently returns null, such as a connector with a missing endpoint. If the authored pose meets the region, SVG falls back to the authored path while the canvas's derived painter returns no commands.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: function
- cause: absent derivation result and ordinary node share the fallback
- confidence: sure

## Strict SVG export silently drops vertex colors on derived geometry
- where: packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)
- scenario: Export a derived path with per-anchor vertex colors under strict true. The canvas's derived painter forwards the colors, but the exporter writes only fill and stroke and reports no unsupported-feature diagnostic. Strict export therefore succeeds with the wrong paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/regionSvgNodes.ts
- size: function
- cause: derived lowering bypasses vertex color diagnostics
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
