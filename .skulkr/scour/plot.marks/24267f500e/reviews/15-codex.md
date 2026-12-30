## Font fitting can shrink text below the largest size that fits
- where: packages/plot/src/marks/text.ts:44 (fittedFont)
- scenario: Supply chartTitle a measure that rounds a font with one unit of advance per font-size unit up to a whole pixel. At size 12.1 with 12px available the measured width is 13px. The first step lands at about 11.17px and accepts it, although 12px fits. The title loses nearly a pixel of usable font size. textMeasure also rounds measured widths up.
- evidence: read
- severity: low
- size: function
- cause: proportional shrink treats rounded advances as continuous and never searches back up
- confidence: sure

## Removing an explicitly inserted field can leave following fields shifted
- where: packages/plot/src/packet/structure.ts:29 (insertPacketField)
- scenario: Start with A at 0–7 and B at 16–23. Insert X at 20–21 before B, which moves B to 22–29. Remove X, which moves B back only two bits to 20–27. The documented insert/remove round trip should restore B to 16–23. The structure test already exercises this insert branch and checks the round trip only for the default field.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/structure.ts, packages/plot/src/packet/types.ts
- size: design
- cause: removal can derive the field width but has no record of the additional shift
- confidence: sure

## Resizing a fractional single-bit field back to one bit makes it disappear
- where: packages/plot/src/packet/structure.ts:65 (setPacketBits)
- scenario: Give the packet a field at 0.5–0.75, which compilePacket draws as bit 0 under the documented fractional-bit rule. Change Bits to 2, then back to 1 in the table. The field becomes 0.5–0. Its table still says one bit, but lastBit now rejects the raw reversed range and the mark disappears.
- evidence: read
- severity: medium
- size: line
- cause: resized end is made whole while the original fractional start survives
- confidence: sure

## Packet boxes can sit entirely outside a narrow chart
- where: packages/plot/src/packet/compile.ts:80 (packetLayout)
- scenario: Resize a chart with one field and enough height to 10px wide. The bit scale still spans x=12 to x=13, so even the first field lies entirely outside the chart. When the chart has no width left inside its padding, the packet should suppress its row marks, as it already does when no height is left.
- evidence: read
- severity: low
- size: function
- cause: a forced one-pixel band takes precedence over the chart's right edge
- confidence: sure

## Public packet edits can push fields beyond the drawable limit
- where: packages/plot/src/packet/structure.ts:20 (insertPacketField)
- scenario: With A at 0–4087 and B at 4088–4095, call the exported insertPacketField before B. The resulting B starts at 4096 and vanishes on compile. The table performs the same operation but rejects the resulting overflow. The exported setPacketBits and setPacketStart can also create overflow that the table would reject.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts
- size: function
- cause: the drawable-limit guard lives in the table wrapper instead of the shared edits
- confidence: sure

## Packet field borders swallow the fills when rows shrink
- where: packages/plot/src/packet/compile.ts:114 (fieldMarks)
- scenario: Draw a packet with bitsPerRow set to 8 and a 512-byte field in an 800×400 chart. It uses 512 rows, each less than 0.74px including its gap and numbers. Each fill box is narrower vertically than the fixed 1px border, so the horizontal border strokes cover its fill and bleed into adjacent rows. The borders should shrink with the boxes so the field stays distinguishable.
- evidence: read
- severity: medium
- size: line
- cause: field strokes ignore rowScale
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
