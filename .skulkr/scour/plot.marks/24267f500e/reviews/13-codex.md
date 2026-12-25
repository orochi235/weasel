## Inserting and deleting a packet field collapses a pre-existing gap
- where: packages/plot/src/packet/structure.ts:20 (insertPacketField)
- scenario: Put an 8-bit field at bits 0–7 and another at 16–23. Insert the default field between them, then delete it. Insertion uses the gap and shifts the second original field zero bits, but deletion shifts it eight bits back to 8–15. Insertion promises to move subsequent fields by the inserted width and should preserve their spacing through this sequence.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: insertion shifts by overlap while deletion shifts by field width
- confidence: sure

## Packet field labels overlap neighboring fields
- where: packages/plot/src/packet/compile.ts:117 (fieldMarks)
- scenario: Lay out adjacent one-bit fields named “Acknowledgment” and “Synchronization” in a 32-bit row on a 400px chart. Both full labels are centered in bands roughly 12px wide and overlap each other. The compiler measures and fits each bit number but emits each field label regardless of its available width.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: field label placement ignores the measured width
- confidence: sure

## Relative packet fields lose their bit offsets on export
- where: packages/plot/src/packet/structure.ts:67 (setPacketRelative)
- scenario: In the packet table, switch the field at 16–23 to Relative after a field at 0–7. The compiled chart keeps the gap, but Mermaid export writes +8 and reimport places that field at 8–15. A representation toggle must preserve the bit positions or be unavailable for a field with a gap. Reordering or changing Start can also give an already-relative field a gap.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts, packages/diagram-formats/src/mermaid/packet/write.ts
- size: design
- cause: relative encoding retained independently of field adjacency
- confidence: sure

## Pie legend rows overlap when a label spans multiple lines
- where: packages/plot/src/pie/compile.ts:104 (compilePie)
- scenario: With a two-line slice label "North\nAmerica" and a following label "Europe" in a one-column legend, textMark measures the first at two lines and centers it in a one-line row. At ordinary font sizes the text box extends into the next row. The row should reserve enough height for the labels drawn in it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row height is based on a one-line sample
- confidence: sure

## A percentage label can extend beyond the pie even after it passes the fit check
- where: packages/plot/src/pie/compile.ts:122 (compilePie)
- scenario: With a 28px radius, one positive slice and a measure returning 28×14 for "100%", the center of the text box is 21px below the pie center. The fit check admits it, but the bottom corners are 14px sideways and 28px down, outside the disk. The check should account for the two dimensions together at the chosen position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent radial and arc-length checks ignore box corners
- confidence: sure

## A full-circle arc leaves a radial gap
- where: packages/plot/src/marks/paths.ts:117 (arcMark)
- scenario: Compile a pie with one positive slice. Its layout ends at a full turn, but the rendered path stops short and closes through the center, leaving a narrow radial gap. A full turn can be drawn with two semicircles whose endpoints meet.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subtracting an epsilon from a full turn
- confidence: sure

## The Gantt date arbitrary skips years 0001 through 1900
- where: packages/plot/src/pbt.fixture.ts:203 (ganttDate)
- scenario: Run the Gantt property tests expecting the stated lower bound of year 0001. JavaScript interprets Date.UTC(1, 0, 1) as 1901-01-01, so the valid-date branch never exercises the earlier dates it purports to cover.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Date.UTC offsets numeric years 0 to 99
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
