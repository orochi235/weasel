## Replacing a multiline actor name with separate actors is silently ignored
- where: packages/plot/src/journey/structure.ts:47 (setJourneyActors)
- scenario: A task has the actor list ["Design\nQA"], and a caller replaces it with ["Design", "QA"]. The edit returns the original data, leaving one actor where the caller supplied two.
- evidence: read
- severity: low
- fix: packages/plot/src/journey/structure.ts
- size: line
- cause: delimiter-based array equality
- confidence: sure

## Clipping drops distant-endpoint lines that cross an offset plot
- where: packages/plot/src/marks/clip.ts:121 (nearSegment)
- scenario: Clip the horizontal line from (-1e20, 5) to (1e20, 5) to the rectangle at (1000, 0) with width and height 10. The projection adds 1000 to 1e20 and loses the offset. This places the shortened segment around x=0, so clipPolyline returns no runs instead of the segment from (1000, 5) to (1010, 5).
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/clip.ts
- size: function
- cause: cancellation in endpoint-relative projection
- confidence: sure

## A one-sample line draws no visible mark
- where: packages/plot/src/marks/paths.ts:32 (lineMark)
- scenario: Call the public lineMark with one point, as its options allow. It emits only an SVG move command, which has no stroke even with round caps. The returned mark has no visible geometry. XY charts happen to draw a separate point mark at an in-domain sample.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/paths.ts
- size: line
- cause: move-only path for singleton series
- confidence: sure

## Path rounding can move clipped geometry back outside the plot
- where: packages/plot/src/marks/paths.ts:5 (lineMark, areaMark)
- scenario: Clip a polygon that crosses a plot's left edge at x=12.0004. The clipped vertices on that edge serialize as x=12 and are then parsed into the actual fill path. The fill extends left of the clip edge even though the clipping stage returned in-bounds points.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/paths.ts
- size: line
- cause: fixed decimal rounding before path construction
- confidence: sure

## Clipped line centerlines still paint beyond the clip boundary
- where: packages/plot/src/marks/clip.ts:152 (clipPolyline)
- scenario: Draw an XY line through the upper bound of a fixed y-domain. The clipper ends its centerline at the boundary, and lineMark puts a round cap there. With the default 2-unit stroke, the cap extends one unit past the boundary. A line lying along the boundary also paints half its stroke outside.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/clip.ts, packages/plot/src/marks/paths.ts, packages/plot/src/xychart/compile.ts, packages/plot/src/radar/compile.ts
- size: design
- cause: clipping centerline geometry without clipping the painted stroke
- confidence: sure

## Bold text uses a pose measured with the regular face
- where: packages/plot/src/marks/text.ts:30 (textMark)
- scenario: Draw a chart title using a registered family whose bold glyph advances are wider than its regular advances. textMark measures without the weight and then renders with weight 700, so the glyphs extend beyond the box used to place and hit-test the title.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/text.ts, packages/plot/src/measure.ts
- size: function
- cause: measurement omits the rendered font weight
- confidence: sure

## Packet bit numbers overlap even at the supported row width
- where: packages/plot/src/packet/compile.ts:97 (fieldMarks)
- scenario: On an 800-wide chart with 128 bits per row and text measured at 7 units per character, a two-bit field at 100–101 has a piece about 12 units wide. Both three-digit numbers occupy 21 units and are anchored on the same line only about 8 units apart, so the endpoint annotations overprint.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: function
- cause: endpoint labels placed without comparing their widths to available space
- confidence: sure

## Packet compilation places rows below the requested chart box
- where: packages/plot/src/packet/compile.ts:76 (packetLayout)
- scenario: Compile a 32-bit packet with 4 bits per row into a chart 200 units high, using a 14-unit text measurement and no title. The last row's box ends at y=438. The layout uses a fixed 54-unit pitch and never uses the supplied height, so the later rows fall outside the requested box.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: design
- cause: row placement ignores vertical space
- confidence: sure

## Packet table edits can make later fields disappear from the diagram
- where: packages/plot/src/packet/schema.ts:46 (packetSchema Bits setter)
- scenario: Start with fields 0–7 and 8–15, then set the first field's width to 4096, the table's permitted maximum. The edit shifts the second field to 4096–4103, entirely beyond the renderer's 4095 cutoff. The field remains editable in the table but vanishes from the drawing. The Start setter has the same issue because it caps the start without reserving room for the field and the fields it shifts.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts
- size: function
- cause: edit bounds ignore the shifted packet extent
- confidence: sure

## Clearing a packet field label gives different results in the table and on the diagram
- where: packages/plot/src/packet/schema.ts:30 (packetSchema Label setter)
- scenario: Replace “Length” with spaces in the field table and the label becomes empty. Submit the same text through the in-place editor for the label and “Length” remains. Both edit the same property but disagree on whether whitespace clears it.
- evidence: read
- severity: low
- fix: packages/plot/src/packet/schema.ts, packages/plot/src/packet/editor.ts
- size: line
- cause: blank-label validation is applied only to in-place edits
- confidence: sure

## Files read

packages/plot/src/journey/schema.ts
packages/plot/src/journey/structure.ts
packages/plot/src/journey/types.ts
packages/plot/src/marks/boxes.ts
packages/plot/src/marks/clip.ts
packages/plot/src/marks/paths.ts
packages/plot/src/marks/text.ts
packages/plot/src/marks/types.ts
packages/plot/src/measure.ts
packages/plot/src/packet/compile.ts
packages/plot/src/packet/edit.ts
packages/plot/src/packet/editor.ts
packages/plot/src/packet/schema.ts

<!-- done: 10 findings, files read: 13 -->
