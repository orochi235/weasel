## Text fitting skips larger sizes that fit
- where: packages/plot/src/marks/text.ts:43 (fittedFont)
- scenario: With 12 px text measuring 120 px wide and 119 px of room, a proportional measure fits at 11.9 px. The function jumps to 11.5 px and returns it instead of the documented largest fitting size.
- evidence: read
- severity: low
- size: function
- cause: unconditional half-pixel decrement
- confidence: sure

## Removing a custom packet insertion can leave the following fields shifted
- where: packages/plot/src/packet/structure.ts:29 (insertPacketField)
- scenario: In a packet with A at 0–7 and B at 12–15, insert an explicit field at 16–19 before B. This accepted insertion shifts B to 20–23. Removing the inserted field shifts B back by four bits to 16–19 instead of restoring 12–15 as documented and ruled in docs/unruled.md under audit scour fix 1768.
- evidence: read
- severity: medium
- size: design
- cause: insertion can shift by more than removal restores
- confidence: sure

## Shrinking a fractional packet field to one bit makes it disappear
- where: packages/plot/src/packet/structure.ts:64 (setPacketBits)
- scenario: A field at 0.5–1.5 draws as bits 0–1 under the documented fractional-bit rule. Set its Bits cell to 1. The new end is 0 while the start stays 0.5, so lastBit rejects it as backward even though the table now says it has one bit.
- evidence: read
- severity: medium
- size: line
- cause: only the end is normalized when resizing
- confidence: sure

## Moving a packet field creates a new model when its displayed start is unchanged
- where: packages/plot/src/packet/structure.ts:74 (setPacketStart)
- scenario: A packet field at 8–15 already displays Start 8. The schema's Start setter accepts 8 again and returns a new data object and fields array even though every field is identical. PlotDataPanel uses model identity to decide whether to emit an edit to the host for undo.
- evidence: read
- severity: low
- size: line
- cause: zero-distance shift still allocates
- confidence: likely

## Packet fields can render entirely beyond a narrow chart
- where: packages/plot/src/packet/compile.ts:81 (packetLayout)
- scenario: Compile a titleless packet with one 8-bit field in a 10-by-100 chart. The field is drawn from x=12 to x=12.25 because the band range is forced to be at least a pixel wide after the left padding. It lies entirely beyond the chart's right edge. A packet with no horizontal room should omit its rows, as it does when it has no vertical room.
- evidence: read
- severity: low
- size: function
- cause: forced minimum band range ignores the chart boundary
- confidence: sure

## Legend columns can have uneven entry counts despite room to balance them
- where: packages/plot/src/legendGrid.ts:55 (legendCellAt)
- scenario: Lay out ten pie legend entries where the available height fits four rows and the width fits three columns at full size. The columns hold four, four, and two entries instead of four, three, and three, although the grid promises even distribution and both arrangements fit in the same space.
- evidence: read
- severity: low
- size: function
- cause: cell indexing assumes every preceding column is full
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
