## Changing the actor list can be silently discarded
- where: packages/plot/src/journey/structure.ts:47 (setJourneyActors)
- scenario: Replace one actor named `A\nB` with two actors named `A` and `B`. Both arrays join to the same string, so the original journey is returned and still has one actor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: delimiter-based array equality
- confidence: sure

## Packet table and in-place edits disagree on blank labels
- where: packages/plot/src/packet/schema.ts:30 (packetSchema label setter)
- scenario: Clear a field label in the table or enter only spaces. The table stores an empty label, while committing the same edit on the diagram keeps the previous label.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/editor.ts
- size: function
- cause: inconsistent blank-label validation
- confidence: sure

## Fractional backward packet ranges can draw a bit
- where: packages/plot/src/packet/compile.ts:50 (lastBit)
- scenario: Compile a field with start 3.9 and end 3.1. Both endpoints floor to 3 and the field draws bit 3, although backward fields are documented to produce no pieces.
- evidence: read
- severity: low
- fix:
- size: line
- cause: order validation after flooring
- confidence: sure

## Journey section edits can move unnamed opening steps under another heading on export
- where: packages/plot/src/journey/structure.ts:25 (moveJourneySection), packages/plot/src/journey/structure.ts:16 (insertJourneySection)
- scenario: Import a Mermaid journey with an opening step before the first named section. Move the named section above the unnamed section, or insert a default named section at index 0. On export the writer emits the formerly opening steps under the heading now above them, and reimport loses the section boundary.
- evidence: read
- severity: medium
- fix: packages/plot/src/journey/schema.ts
- size: function
- cause: structural edits ignore the unnamed first-section invariant
- confidence: sure

## Packet endpoint numbers overlap on short fields
- where: packages/plot/src/packet/compile.ts:97 (fieldMarks)
- scenario: Lay out bits 1000 and 1001 as a two-bit field in an 800 px chart with 128 bits per row. The field has less than 13 px of width. With a measure of 7 px per digit, each endpoint label needs 28 px, and the two labels overlap. The compiler measures each label but positions both without checking their combined width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint layout has no collision handling
- confidence: sure

## Bold text marks use regular-weight metrics
- where: packages/plot/src/marks/text.ts:30 (textMark)
- scenario: Draw a bold title using a registered family whose 700-weight face has wider advances than its regular face. The pose uses the regular width, but the renderer lays out the wider 700-weight text. The visible text can extend outside the mark's measured selection and hit box.
- evidence: read
- severity: medium
- fix: packages/plot/src/measure.ts, packages/plot/src/theme.ts
- size: function
- cause: font weight only reaches the draw style
- confidence: sure

## Clipping can discard a long diagonal that crosses the whole plot
- where: packages/plot/src/marks/clip.ts:121 (nearSegment)
- scenario: Clip a line from (-1e300, -1e300) to (1e300, 1e300) against a 1-by-1 square at (100, 100). Computing the projection from either endpoint loses the corner's 100-unit offset. Cancellation then gives a foot near zero or a residual on the order of the endpoint's floating-point spacing. The replacement ends within about 7 units of that foot miss the square, which should retain the segment from (100, 100) to (101, 101).
- evidence: read
- severity: low
- fix:
- size: function
- cause: catastrophic cancellation in projection from a distant endpoint
- confidence: sure

## A NaN polyline vertex can manufacture a line to the plot center
- where: packages/plot/src/marks/clip.ts:141 (clipSegment)
- scenario: Clip points (1, 1) and (NaN, 2) against a 10-by-10 square at the origin. The signed distances at the second point become NaN, so the side loop accepts the segment with its invalid endpoint. The fallback in into replaces that endpoint with (5, 5), adding a visible segment to a position supplied by neither input point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: NaN distances bypass clipping comparisons
- confidence: sure

## Packet width edits can hide fields beyond the advertised bit limit
- where: packages/plot/src/packet/schema.ts:46 (packetSchema bits setter)
- scenario: Take a field starting at bit 4094 and a second field at bit 4095. Change the first field from one bit to four bits. The editor accepts the width and moves the second field to bit 4098. The first field draws only two bits and the second disappears, while the table still shows both fields with their edited widths and positions.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/structure.ts
- size: function
- cause: width cap ignores field offset and downstream shifts
- confidence: sure

## Clipped line marks still paint outside the plot rim
- where: packages/plot/src/marks/paths.ts:33 (lineMark)
- scenario: Compile a radar outline that crosses the rim, so clipPolyline terminates a run on the rim. A 2 px round-capped stroke extends about 1 px beyond that endpoint into the space outside the rim. Clipping the centerline leaves the stroke outline uncut, despite the clipping contract that drawing stays inside the area.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/clip.ts, packages/plot/src/radar/compile.ts, packages/plot/src/xychart/compile.ts
- size: design
- cause: clip applied before generating the stroke outline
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
