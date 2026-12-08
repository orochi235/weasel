## An actor edit can be mistaken for an unchanged list
- where: packages/plot/src/journey/structure.ts:47 (setJourneyActors)
- scenario: A task has one actor named "Design\nResearch". A caller replaces it with the two actors "Design" and "Research". Both arrays join to the same string, so the task retains the single actor.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: delimiter-based array equality
- confidence: sure

## Clipping can discard a long diagonal that crosses the plot
- where: packages/plot/src/marks/clip.ts:122 (nearSegment)
- scenario: Clip the diagonal from (-1e20, -1e20) to (1e20, 1e20) to a 10-by-10 box at (1000, 1000). The offsets from the first corner to the nearer endpoint round to 1e20 in both axes. Reconstructing the foot by subtracting nearly equal 1e20 terms loses the corner's position along the line. The shortened segment is outside the box, so the visible diagonal disappears.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: catastrophic cancellation when reconstructing the projection
- confidence: sure

## Path construction can move clipped geometry outside the plot
- where: packages/plot/src/marks/paths.ts:5 (n)
- scenario: Clip a horizontal line to a rectangle whose left edge is x=10.0004 and whose right edge is x=20, then pass the run to lineMark. The clipper preserves the left edge, but the SVG path rounds the endpoint to x=10, so the path extends outside the clip area.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: fixed decimal rounding after clipping
- confidence: sure

## Packet rows extend beyond the requested plot height
- where: packages/plot/src/packet/compile.ts:76 (packetLayout)
- scenario: Compile a 320-bit packet at the default 32 bits per row in an 800-by-400 plot with 14-pixel text. Ten rows need over 540 pixels with the fixed row spacing. The layout ignores height and places the final rows outside the plot box.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed vertical spacing calculated without plot height
- confidence: sure

## Packet bit numbers overlap within narrow fields
- where: packages/plot/src/packet/compile.ts:97 (fieldMarks)
- scenario: In an 800-pixel-wide plot at 128 bits per row, a two-bit field is at most 12.5 pixels wide. With a measurer returning seven pixels per digit, a field at bits 100–101 puts two 21-pixel labels on the same baseline less than nine pixels apart. The labels overlap each other and spill into neighboring fields.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: endpoint labels are emitted without checking their measured widths
- confidence: sure

## Packet schema edits can put fields beyond the last drawable bit
- where: packages/plot/src/packet/schema.ts:46 (packetSchema)
- scenario: Start with fields at 0–7 and 8–15 and set the first field's Bits to 4096, the schema's advertised maximum. The edit shifts the second field to 4096–4103, where compilation skips it entirely. The Start setter likewise accepts moving a multi-bit field to bit 4095 and leaves part of it beyond the limit.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/structure.ts
- size: function
- cause: limits are applied to edited values independently of the resulting field ranges
- confidence: sure

## Clearing a packet label in the table makes the field disappear on round-trip
- where: packages/plot/src/packet/schema.ts:30 (packetSchema)
- scenario: Delete an eight-bit field's label in the table. The schema stores an empty label, while the in-place editor rejects the equivalent edit. Mermaid export writes that empty label and import reads it as a gap, losing the field.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: the table accepts the reserved empty label
- confidence: sure

## Bold text marks are measured using the regular font weight
- where: packages/plot/src/marks/text.ts:30 (textMark)
- scenario: Use a font family with distinct regular and bold faces for a chart title. The default measurer lays out the regular face, then the mark requests weight 700. When the bold face has wider advances, the title extends beyond its allocated box and can be off-center.
- evidence: read
- severity: medium
- fix: packages/plot/src/measure.ts, packages/plot/src/theme.ts
- size: design
- cause: the measured font does not carry the rendered weight
- confidence: sure

## A backward fractional packet range can draw a bit
- where: packages/plot/src/packet/compile.ts:50 (lastBit)
- scenario: Compile a field starting at 7.9 and ending at 7.1. Both bounds floor to 7, so the compiler draws bit 7 even though the range runs backward and is documented to be skipped.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: range direction is checked after rounding
- confidence: sure

## A one-point line mark has no stroked geometry
- where: packages/plot/src/marks/paths.ts:32 (lineMark)
- scenario: Use the public builder with a single point at (20, 30), which its options explicitly allow. The generated path has just an SVG move command and produces no stroke, so the point draws nothing despite the mark's round cap.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: a singleton path has no drawable segment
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
