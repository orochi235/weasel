## Actor edits can mistake one actor for two
- where: packages/plot/src/journey/structure.ts:47 (setJourneyActors)
- scenario: Replace the single actor ["Support\nLead"] with ["Support", "Lead"] using the collection setter. The old data comes back unchanged because both actor lists join to the same string. Actor labels may contain a newline in the plain-data API, so the comparison needs to preserve list boundaries.
- evidence: read
- severity: low
- fix: packages/plot/src/journey/structure.ts
- size: line
- cause: delimiter-based array equality
- confidence: sure

## Clipping can discard a line spanning the entire plot
- where: packages/plot/src/marks/clip.ts:121 (nearSegment)
- scenario: Clip the line from (-1e20, 0) to (1e20, 0) against a 2×2 rectangle at (1000, -1). The projection subtracts coordinates at magnitude 1e20 and rounds away the rectangle's x offset. The computed foot is (0, 0), so both shortened endpoints fall near x=0 and the segment is rejected. The result should run from (1000, 0) to (1002, 0). A polygon spanning the same x range at y=0 and y=0.5 can also disappear because the fallback edge interpolation rounds crossings to x=0.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/clip.ts
- size: design
- cause: catastrophic cancellation locating the clipping intersections
- confidence: sure

## Bold labels are measured using the regular face
- where: packages/plot/src/marks/text.ts:30 (textMark)
- scenario: Use a chart title with a registered family whose 700 face has wider advances than its 400 face. The box is sized using the regular face while the mark asks the renderer for weight 700. The painted title extends beyond the box used to place and hit-test it.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/text.ts, packages/plot/src/measure.ts, packages/plot/src/theme.ts
- size: design
- cause: font weight omitted from the measurement contract
- confidence: sure

## Naming the first journey section cannot be reversed in the table
- where: packages/plot/src/journey/schema.ts:21 (journeySchema section name setter)
- scenario: Import a journey with steps before its first section heading. Name that initial section in the table, then clear the heading. The setter ignores the blank value and keeps the new heading. The journey model supports a first section with no heading, so clearing the cell should restore that state without deleting the steps.
- evidence: read
- severity: low
- fix: packages/plot/src/journey/schema.ts, packages/plot/src/journey/edit.ts
- size: function
- cause: optional heading exposed as a required string
- confidence: sure

## Packet table accepts a blank label that the inline editor rejects
- where: packages/plot/src/packet/schema.ts:30 (packetSchema label setter)
- scenario: Clear the label of a 0–7 field. The table stores an empty label and leaves an unlabeled box, while the same edit in place preserves the original label. The distinction can cost data because the Mermaid writer exports that empty label and the reader treats it as a gap, dropping the field. Both edit paths should agree on whether clearing a field label is valid.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts
- size: line
- cause: inconsistent blank label validation
- confidence: sure

## Packet table accepts edits that move fields outside the drawable range
- where: packages/plot/src/packet/schema.ts:38 (packetSchema start and bits setters)
- scenario: Set the start of an 8-bit field to 4095, with another field following it. The table accepts the edit, making the first field end at 4102 and moving the following field farther right. Compilation draws only the first bit and omits the following field. The width setter likewise clamps the width to 4096 without accounting for the field start or the fields it shifts. The table should enforce a bound that keeps the edited fields drawable.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts, packages/plot/src/packet/packet.test.ts
- size: function
- cause: bounds applied to individual inputs before shifting field ranges
- confidence: sure

## Packet layout places complete rows outside the supplied height
- where: packages/plot/src/packet/compile.ts:76 (packetLayout)
- scenario: Compile an untitled packet with bits 0–95 in an 800×120 box, using 32 bits per row and a measured line height of 14. The third row's boxes start at y=136 and end at y=168. The layout never reads size.height, so resizing or rendering in that box cannot fit the last row and a viewport clipped to the box loses it entirely.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: function
- cause: fixed vertical stride ignores plot height
- confidence: sure

## Short packet fields draw their endpoint numbers over one another
- where: packages/plot/src/packet/compile.ts:97 (fieldMarks)
- scenario: In an 800-pixel-wide plot configured for 128 bits per row, draw a field spanning bits 100–101. Its box is about 12 pixels wide and the two endpoint anchors are only about 8 pixels apart after the insets. With a normal 12-pixel font, either three-digit number needs more than 8 pixels. The left- and right-aligned numbers occupy the same space above the box, so both endpoints cannot be read.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: function
- cause: endpoint labels placed without checking measured widths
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

<!-- done: 8 findings, files read: 13 -->
