## Legend entries are not shared evenly among columns
- where: packages/plot/src/legendGrid.ts:54 (legendCellAt)
- scenario: Place seven 50-by-14 legend entries with a 6px gap in a 162-by-54 room. The grid chooses three columns and three rows, but lays out 3, 3, 1 entries instead of distributing them 3, 2, 2 as the grid contract says. A pie or radar with seven short labels can use this layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: every column is filled to the maximum row count before advancing
- confidence: sure

## Font fitting skips sizes that fit with the default rounded measure
- where: packages/plot/src/marks/text.ts:43 (fittedFont)
- scenario: A title starts at 11px and has an advance of 10em, so textMeasure returns width 110. With 100.5px of room, the first estimate is 10.05px, which measures 101. The next step jumps to 9.55px although 10px fits. The helper promises the largest fitting size, and chart titles use the result directly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed half-pixel backoff skips the fit boundary
- confidence: sure

## Resizing a fractional packet field to one bit makes it disappear
- where: packages/plot/src/packet/structure.ts:64 (setPacketBits)
- scenario: Use the fractional 0.5–2 field from the structure tests and set its Bits cell to 1. The edit stores 0.5–0 and shifts later fields back. The Bits cell now reads 1, but packetPieces draws nothing because the raw end precedes the start. The field should occupy bit 0.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the resize rounds the end but retains the fractional start
- confidence: sure

## Packet insertion in a gap can move the following fields permanently
- where: packages/plot/src/packet/structure.ts:29 (insertPacketField)
- scenario: Start with 0–7 and 16–23 and insert an explicit 20–21 at index 1, as the structure tests do. The following field moves to 22–29. Remove the inserted field and the following one lands at 20–27, four bits later than where it started. The documented insertion/removal round trip therefore fails for an explicitly placed field.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: insertion can shift by more than the width removal subtracts
- confidence: sure

## Packet fields paint past the chart edge when the width leaves no room
- where: packages/plot/src/packet/compile.ts:81 (packetLayout)
- scenario: Resize a tall packet containing a 0–31 field to 12px wide and 100px tall. The bit scale is forced to span x=12–13, while the positive row scale still lets fieldMarks emit the box. The field body extends past the right edge. With no interior width, the diagram should omit the field geometry just as it does with no interior height.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forced minimum bit span and height-only rendering guard
- confidence: sure

## Clipping to a flat rectangle can move a line hit to the rectangle midpoint
- where: packages/plot/src/marks/clip.ts:77 (into)
- scenario: Clip the horizontal segment from (-1, 2) to (48, 2) against rectArea({ x: 0, y: 0, width: 0, height: 20 }), a flat rectangle of the kind the clipper's property tests cover. The correct intersection is (0, 2). The interpolation produces x=-1.1102230246251565e-16, and into computes a correction share of zero because the centroid is on the violated side. Both returned endpoints become (0, 10), a point off the original line.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the centroid correction assumes the clip area has interior
- confidence: sure

## Files read

packages/plot/src/journey/schema.ts
packages/plot/src/journey/structure.ts
packages/plot/src/journey/types.ts
packages/plot/src/legendGrid.ts
packages/plot/src/marks/append.ts
packages/plot/src/marks/boxes.ts
packages/plot/src/marks/clip.ts
packages/plot/src/marks/paths.ts
packages/plot/src/marks/text.ts
packages/plot/src/marks/types.ts
packages/plot/src/measure.ts
packages/plot/src/packet/bits.ts
packages/plot/src/packet/compile.ts
packages/plot/src/packet/edit.ts
packages/plot/src/packet/editor.ts
packages/plot/src/packet/schema.ts
packages/plot/src/packet/structure.ts
packages/plot/src/packet/types.ts
packages/plot/src/pbt.fixture.ts
packages/plot/src/pie/compile.ts
packages/plot/src/pie/edit.ts
packages/plot/src/pie/editor.ts
packages/plot/src/pie/schema.ts
packages/plot/src/pie/structure.ts
<!-- done: 6 findings, files read: 24 -->
