## Packet labels can cover adjacent fields and extend outside the chart
- where: packages/plot/src/packet/compile.ts:117 (fieldMarks)
- scenario: In a default 32-bit packet drawn 320 px wide, give bit 0 the label "Protocol version" and bit 1 a second label. The first label is centered on a box less than 10 px wide at full font size and overlaps its neighbor and the chart edge. The label needs to fit its piece.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label size is independent of field width
- confidence: sure

## Packet Bits can report a fractional count for three rendered bits
- where: packages/plot/src/packet/schema.ts:52 (packetSchema)
- scenario: A field with start 0.5 and end 2 draws bits 0 through 2 under the fractional-bit ruling. The Bits cell reports 2.5 despite declaring whole-number steps. Entering 3 invokes setPacketBits, which moves the end to 2.5 and shifts later fields even though the requested count already matches the rendered field.
- evidence: read
- severity: low
- fix: packages/plot/src/packet/structure.ts
- size: function
- cause: editing measures raw endpoints while drawing floors each endpoint
- confidence: sure

## Inserting and then removing a field consumes an existing packet gap
- where: packages/plot/src/packet/structure.ts:20 (insertPacketField)
- scenario: Start with fields at bits 0–7 and 16–23. Insert the default field between them, then remove it. Insertion puts it at 8–15 and leaves the second field at 16–23. Removal shifts the second field to 8–15. This loses the original eight-bit gap even though insertion documents shifting later fields by the inserted width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: insertion shifts only the overlap but removal shifts the full width
- confidence: sure

## An overflowing packet rejects edits that leave its last bit unchanged
- where: packages/plot/src/packet/schema.ts:15 (drawableEdit)
- scenario: Import a packet with a first field at 0–7 and a final field at 4100–4107. Insert a default eight-bit field between them using the table. Bits 8–15 fit in the gap without moving the final field, but the schema discards the insertion because 4107 is above the cap and did not decrease. The documented guard allows edits that neither create nor increase overflow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strict decrease required for existing overflow
- confidence: sure

## Multiline pie legend labels exceed their assigned rows
- where: packages/plot/src/pie/compile.ts:103 (compilePie)
- scenario: Pass slices labeled "First line\nSecond line" and "Next" to a chart tall enough for one unscaled legend column. The first text mark is measured as two lines but centered in a one-line row, where it can overlap the next label or extend past the available height. The grid needs to reserve the measured height of the labels and swatches it draws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid row height comes from a single-line sample
- confidence: sure

## A pie percentage can pass the fit test while extending beyond the slice
- where: packages/plot/src/pie/compile.ts:122 (compilePie)
- scenario: With two equal slices, radius 30, and a fixed-width measure of 7 px per character and 14 px height as in the plot fixtures, the first "50%" is centered 22.5 px to the right of the center. Both fit checks pass, but its 21 px box extends to 33 px from the center, past the 30 px rim. A label should be drawn only where it fits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate arc-length and height checks ignore box corners
- confidence: sure

## The Gantt date generator skips years 0001 through 1900
- where: packages/plot/src/pbt.fixture.ts:203 (ganttDate)
- scenario: The generator's early-date branch calls Date.UTC with year 1, which JavaScript interprets as 1901. Property runs therefore never cover calendar dates in years 0001–1900 through this branch, although those years are in the intended date domain.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Date.UTC adds 1900 to years 0 through 99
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

<!-- done: 7 findings, files read: 23 -->
