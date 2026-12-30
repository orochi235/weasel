## A title shrinks by at least half a point even when a smaller adjustment fits
- where: packages/plot/src/marks/text.ts:43 (fittedFont)
- scenario: A chart uses a proportional text measure and a 14 px title measures 101 px in 100 px of room. A size of about 13.86 px fits, but the first adjustment drops straight to 13.5 px. The same forced drop applies even when the measure can report fractional widths and the proportional estimate already fits.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: minimum decrement applied before checking the proportional estimate
- confidence: sure

## Reducing a fractional packet field to one bit hides the field
- where: packages/plot/src/packet/structure.ts:64 (setPacketBits)
- scenario: Load a packet with a field spanning 0.5–2, as in the packet structure tests, then set its Bits cell to 1. The edit leaves 0.5–0, which packetPieces rejects as backward. The table reports one bit while the field disappears from the diagram instead of occupying bit 0.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: recomputed end can precede the retained fractional start
- confidence: sure

## Removing an explicitly inserted packet field can leave the suffix shifted
- where: packages/plot/src/packet/structure.ts:29 (insertPacketField)
- scenario: With fields 0–7 and 12–19, insert a supplied field 14–15 at table index 1. The insertion accepts it and moves the second field to 16–23. Removing the inserted field moves that field back only two bits, leaving it at 14–21 instead of restoring 12–19 as documented.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: accepted insertion shifts farther than removal can reverse
- confidence: sure

## Removing a backward packet field can shift later fields beyond the drawing limit
- where: packages/plot/src/packet/structure.ts:35 (removePacketField)
- scenario: Open a JSON packet whose first field has its endpoints transposed (15–8) and whose last field spans 4092–4095. The JSON reader accepts numeric endpoints, and the compiler skips the backward field. Deleting it from the field table should remove the malformed row without losing the valid field. Instead, its computed width is −6, so removal shifts the final field to 4098–4101 and the compiler drops it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: removal subtracts a negative bit count from later positions
- confidence: sure

## Legend entries can be unevenly distributed across the selected columns
- where: packages/plot/src/legendGrid.ts:54 (legendCellAt)
- scenario: A pie legend with ten equal-size entries has room for three rows and four columns at full size. The grid chooses four columns, then fills them 3, 3, 3, and 1. The documented even distribution is 3, 3, 2, and 2, which fits in the same rectangle and keeps the last column from appearing as a lone entry.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: fixed items per column leaves the entire remainder in the last column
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

<!-- done: 5 findings, files read: 24 -->
