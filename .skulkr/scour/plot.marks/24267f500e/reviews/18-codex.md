## Removing an explicitly inserted packet field can permanently move the following fields
- where: packages/plot/src/packet/structure.ts:29 (insertPacketField)
- scenario: With fields at 0–7 and 16–23, insert the explicit field at 20–21 used in the structure test. Insertion shifts the second field six bits to 22–29. Removing the inserted field only shifts it back two bits to 20–27, so the original diagram does not come back as documented and ruled.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: insertion and removal use different displacement rules
- confidence: sure

## Resizing a fractional packet field to one bit can erase it from the diagram
- where: packages/plot/src/packet/structure.ts:64 (setPacketBits)
- scenario: A field from 7.5 to 8.5 covers bits 7 and 8 under the documented fractional-bit rule. Set its Bits cell to 1. The edit leaves the start at 7.5 and sets the end to 7. The table reports one bit, but lastBit rejects the now-backward range and the compiler draws nothing. The field should still occupy bit 7.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize floors the start for arithmetic while retaining the fractional start in data
- confidence: sure

## An existing overflowing packet field can mask overflow added to another field
- where: packages/plot/src/packet/schema.ts:13 (drawableEdit)
- scenario: With an imported field at 0–5000 and a second field at 4088–4095, increase the second field's Bits from 8 to 16. The second field now ends at 4103 and gains eight invisible bits, but the overall maximum stays 5000 and the edit is accepted. The overflow guard should allow repairs and refuse this added overflow. The packet schema tests already exercise imported overlapping fields with an overflowing first field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a single maximum hides changes to other fields
- confidence: sure

## Packet rows can paint outside a narrow chart even when it has no horizontal room
- where: packages/plot/src/packet/compile.ts:81 (packetLayout)
- scenario: Resize an untitled one-row packet to 10 × 100 px. The bit scale still runs from x=12 to x=13 and the positive row scale permits field marks, so all field geometry lies off the chart. A chart with no horizontal room should suppress the rows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: forced one-pixel bit range outside the chart
- confidence: sure

## Packet outlines cover adjacent rows when the row layout shrinks
- where: packages/plot/src/packet/compile.ts:114 (fieldMarks)
- scenario: Draw a 128-byte payload with eight bits per row in a 400 px tall chart. For a 15 px measured number line, 128 rows share 376 px and the row scale is about 0.0535. Neighboring boxes have only about 1.23 px of clear space at that height, but in a 300 px tall chart that falls to about 0.90 px and two centered 1 px borders overlap. At 150 px height each box is under 0.58 px tall and the fixed strokes dominate its fill. Row borders should shrink alongside the boxes so packed rows remain distinct.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed stroke width in a proportionally scaled layout
- confidence: sure

## Font fitting can stop while a smaller permitted size still fits
- where: packages/plot/src/marks/text.ts:39 (fittedFont)
- scenario: Fit a period from 12 px into 2.9 px of room with a measured width of ceil(fontSize / 4), a quarter-em glyph measured with the same upward rounding as textMeasure. The four passes step down to 10 px and return a measured width of 3 px. At 8 px the measured width is 2 px and the text fits above the 1 px floor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: four-pass shrink limit stops on a measurement plateau
- confidence: sure

## A crossing on a collapsed plot can jump to the center of its edge
- where: packages/plot/src/marks/clip.ts:79 (into)
- scenario: Clip the vertical segment from (2, 1) to (2, -1) against rectArea({ x: 0, y: 0.1, width: 10, height: 0 }), a horizontal edge of a collapsed area. The crossing computes y just below 0.1 by ordinary rounding. The centroid is on the edge, so its distance to the violated side is zero and the guard replaces the crossing with (5, 0.1). The clipped run should be at x=2, where the segment intersects the edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: correction toward the centroid collapses tangential coordinates on a degenerate area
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
<!-- done: 7 findings, files read: 24 -->
