## An actor edit can be discarded when it changes the number of actors
- where: packages/plot/src/journey/structure.ts:47 (setJourneyActors)
- scenario: A step with actors `["Support", "Sales"]` is assigned the single actor `["Support\nSales"]`, for example from a pasted multiline name. Both arrays have the same newline-joined string, so the setter leaves the two original actors in place.
- evidence: read
- severity: low
- fix: packages/plot/src/journey/structure.ts
- size: line
- cause: delimiter-based array equality
- confidence: sure

## A missing coordinate creates a spurious line to the plot center
- where: packages/plot/src/marks/clip.ts:141 (clipSegment)
- scenario: Clip `[(2,2), (NaN,4), (8,8)]` to a 10-by-10 rectangle at the origin. NaN side distances bypass both endpoint rejection and the interval updates, and `into` eventually substitutes the centroid for the missing point. The output connects the two valid points through an invented point instead of breaking at the gap.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/clip.ts
- size: function
- cause: NaN treated as an unclipped endpoint
- confidence: sure

## A translated clockwise rectangle can reject all of its own interior
- where: packages/plot/src/marks/clip.ts:41 (sidesOf)
- scenario: Supply the reversed corners of the unit square based at `(1e9, 1e9)` and test its center. The shoelace terms rounded at magnitude 1e18 sum to zero, so winding falls back to positive, and the clockwise edges reject the center.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/clip.ts
- size: function
- cause: cancellation in the absolute-coordinate winding calculation
- confidence: sure

## Moving an introductory journey section changes which section owns its steps after export
- where: packages/plot/src/journey/structure.ts:24 (moveJourneySection)
- scenario: Import a journey that begins with an unheaded "Open app" step followed by a named "Checkout" section. Move the introductory section below Checkout via the Sections table. The move carries its missing name to index 1, where the Mermaid writer omits its heading. Reimporting puts "Open app" inside Checkout, losing the moved section.
- evidence: read
- severity: medium
- fix: packages/plot/src/journey/structure.ts
- size: function
- cause: reordering breaks the first-section-only naming invariant
- confidence: sure

## A clipped line stroke still paints outside the plot area
- where: packages/plot/src/marks/clip.ts:152 (clipPolyline)
- scenario: A line series crosses the top of a fixed-domain XY chart. Clipping ends its centerline on the top boundary, and the two-unit round-capped mark still paints a one-unit semicircle above it. A line lying on the boundary similarly paints half its stroke outside.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts, packages/plot/src/radar/compile.ts, packages/plot/src/marks/paths.ts
- size: design
- cause: clipping the centerline without clipping the painted stroke
- confidence: sure

## A one-point line mark has no drawable segment
- where: packages/plot/src/marks/paths.ts:31 (lineMark)
- scenario: Supply the documented minimum of one point, such as an isolated clipped run. The resulting path has only a move command, so an SVG stroke has no segment or round cap to paint and the point is invisible.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/paths.ts
- size: line
- cause: move-only path for a supported one-point input
- confidence: sure

## Bold text is positioned using regular-weight metrics
- where: packages/plot/src/marks/text.ts:30 (textMark)
- scenario: Use a chart font with distinct regular and bold advances, then render a bold title. The measured pose uses the regular face while the renderer lays out the bold face. A wider bold title can wrap inside its regular-width box or overrun the space reserved for it.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/text.ts, packages/plot/src/measure.ts
- size: function
- cause: font weight only reaches the render style
- confidence: sure

## A multiline chart title reserves only one line of height
- where: packages/plot/src/measure.ts:10 (textMeasure)
- scenario: Set a chart title to "Requests" followed by a newline and "per minute". The renderer lays out both lines, while the default measurement returns one line of height and chartTitle starts the chart just below that one line. The title can overlap the chart and its measured bounds exclude part of the rendered text.
- evidence: read
- severity: medium
- fix: packages/plot/src/measure.ts
- size: line
- cause: measured layout height discarded
- confidence: sure

## Packet rows can extend below the page and be cut off in export
- where: packages/plot/src/packet/compile.ts:76 (packetLayout)
- scenario: Render a 320-bit packet on the default 800-by-400 page at 32 bits per row. Ten rows require over 400 units even before labels and title because each row has a fixed 32-unit box and 8 units of spacing. Layout ignores the supplied height, placing the final fields outside the page SVG's viewBox.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: function
- cause: fixed row pitch ignores available height
- confidence: sure

## Packet endpoint labels overlap for short fields in wide rows
- where: packages/plot/src/packet/compile.ts:98 (fieldMarks)
- scenario: Use 128 bits per row on an 800-unit page with a two-bit field at bits 100–101. The box is about 12 units wide and its two labels are anchored only about 8 units apart after insets. Both three-digit labels occupy that same interval and overlap.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: function
- cause: both endpoint labels emitted regardless of available width
- confidence: sure

## Packet table edits can create fields the chart will never draw
- where: packages/plot/src/packet/schema.ts:60 (packetSchema)
- scenario: Edit a first field to take 4096 bits, then append a second field in the table. Insertion succeeds at bit 4096 and the row appears in the table, while lastBit rejects it and no box or label appears in the chart. Width and start edits can similarly push following fields out of view because their limits apply only to the edited value.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts, packages/plot/src/packet/structure.ts
- size: function
- cause: editor limits individual inputs without checking resulting field ranges
- confidence: sure

## Clearing a packet label succeeds in the table but is ignored in place
- where: packages/plot/src/packet/editor.ts:15 (packetEditor.text)
- scenario: Delete all text from a field label. The in-place editor retains the previous label, while the table's Label setter trims the same input to an empty string and stores it.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/editor.ts, packages/plot/src/packet/schema.ts
- size: line
- cause: divergent empty-label validation
- confidence: sure

## A backward fractional packet range can be rendered as a valid bit
- where: packages/plot/src/packet/compile.ts:50 (lastBit)
- scenario: Compile a field from bit 3.8 to bit 3.2. Both ends floor to 3, so the compiler draws a one-bit field despite the documented rejection of backward ranges.
- evidence: read
- severity: low
- fix: packages/plot/src/packet/compile.ts
- size: line
- cause: range direction checked after rounding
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

<!-- done: 13 findings, files read: 13 -->
