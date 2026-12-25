## A multiline slice label overlaps the next legend entry

- where: packages/plot/src/pie/compile.ts:104 (compilePie)
- scenario: Give a pie two entries, with the first labeled "North\nAmerica", and enough room for a full-size single-column legend. Each row reserves the height of "Mg", while the first label's mark is two lines tall and centered in its row. With a 16 px font, the second row starts only about 26 px below the first row's top, leaving their centered text boxes overlapping. The grid should reserve the height its labels actually need.
- evidence: read
- severity: medium
- size: function
- cause: Legend row height measured from a fixed one-line sample
- confidence: sure

## Packet field labels spill across adjacent fields

- where: packages/plot/src/packet/compile.ts:118 (fieldMarks)
- scenario: In a 32-bit row, place an ordinary one-bit field named "Acknowledgment required" between short fields. Its label is drawn at full row font size across several adjacent boxes and can collide with their labels. The bit numbers check available width, but the field label gets no fit check even on its widest piece.
- evidence: read
- severity: medium
- size: function
- cause: Field label placement ignores piece width
- confidence: sure

## Inserting a packet field consumes space the API says it will preserve

- where: packages/plot/src/packet/structure.ts:16 (insertPacketField)
- scenario: With fields at bits 0–7 and 16–23, insert the default eight-bit field between them. It fills 8–15 and leaves the latter field at 16–23, although the API says later fields move along by the inserted width, which would put it at 24–31. Deleting the inserted field then moves the latter field to 8–15, losing the original gap.
- evidence: read
- severity: medium
- size: line
- cause: Insertion consumes gaps while removal always compacts by the full field width
- confidence: sure

## The pie's percentage fit check can place the label box outside the slice

- where: packages/plot/src/pie/compile.ts:122 (compilePie)
- scenario: Give a one-slice pie a radius of 29 px and use the plot tests' 7 px-per-character, 14 px-high measure. The "100%" box is centered 21.75 px below the circle's center. Both fit tests pass, but the bottom corners are 14 px sideways and 28.75 px down, about 32 px from the center. The fit test should account for the whole box at its proposed position.
- evidence: read
- severity: low
- size: function
- cause: Independent arc-length and radial-height checks omit the box corners
- confidence: sure

## The packet editor can store row widths the compiler will never use

- where: packages/plot/src/packet/structure.ts:73 (setPacketBitsPerRow)
- scenario: Call the exported packet setter with 256 bits per row on a packet containing a 256-bit field. The returned data stores 256, the table reads 256, and the Mermaid writer emits 256. The same in-memory chart wraps after bit 127. The repo's editor cap is 128 and the table setter already applies it.
- evidence: read
- severity: medium
- size: line
- cause: The public setter omits the editor's upper bound
- confidence: sure

## A wrapped packet's bit labels can extend above the row area after shrinking

- where: packages/plot/src/packet/compile.ts:92 (fieldMarks)
- scenario: Resize a multirow packet until its row scale is 0.5, using the default 12 px plot font and textMeasure. The pitch budgets half the rounded 15 px line height, so the first bit label's bottom is 7.5 px below the row area's top. Measuring the actual 6 px font rounds its line height to 8 px. The first label box starts 0.5 px above the area and into the space reserved above the rows. The label measurement and the pitch should use the same scaling rule.
- evidence: read
- severity: low
- size: function
- cause: Row pitch scales already-rounded measurements and labels are rounded again at the smaller size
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

<!-- done: 6 findings, files read: 23 -->
