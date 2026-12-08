## Replacing one multiline actor with two actors is silently ignored
- where: packages/plot/src/journey/structure.ts:47 (setJourneyActors)
- scenario: Change the actors from ['Product\nSupport'] to ['Product', 'Support']. Both lists join to the same string, so the old single actor survives instead of becoming two.
- evidence: read
- severity: low
- fix: packages/plot/src/journey/structure.ts
- size: line
- cause: delimiter-based equality
- confidence: sure

## Section edits can leave an unnamed journey section after a named one
- where: packages/plot/src/journey/structure.ts:24 (moveJourneySection), packages/plot/src/journey/structure.ts:11 (insertJourneySection)
- scenario: Import a journey with a step before the first named section. Move that unnamed section after the named one, or insert a named section ahead of it. The edit leaves a headingless section after the first position, and Mermaid export writes its steps into the preceding named section. Reimport merges the two sections.
- evidence: read
- severity: medium
- fix: packages/plot/src/journey/structure.ts
- size: function
- cause: section edits ignore the first-position rule for unnamed sections
- confidence: sure

## Clipping can discard a diagonal that crosses the plot
- where: packages/plot/src/marks/clip.ts:120 (nearSegment)
- scenario: Clip the segment from (-1e20, -1e20) to (1e20, 1e20) against a 10 by 10 rectangle at the origin. Computing the projected foot by adding the large projection to the far endpoint can put it at (-16384, -16384). The replacement endpoints are only about 58 units from that foot, so both lie outside the same side and the visible diagonal is discarded.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/clip.ts
- size: function
- cause: cancellation in the foot used to shorten distant segments
- confidence: sure

## Clipping can reject the interior of a translated clockwise area
- where: packages/plot/src/marks/clip.ts:44 (sidesOf)
- scenario: Reverse the corners of a 1 by 1 rectangle at (1e9, 1e9) and test its center. The world-coordinate shoelace products round away the area, so the fallback chooses the opposite winding and insideArea rejects the center. The equivalent rectangle at the origin works in both orders.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/clip.ts
- size: line
- cause: cancellation in the world-coordinate winding sum
- confidence: sure

## Line marks built from one point have no visible stroke
- where: packages/plot/src/marks/paths.ts:32 (lineMark)
- scenario: Request a lineMark with one point, which the options explicitly allow and clipping can return. The generated path contains only a move command. Its round stroke has no segment to cap, so a standalone one-point line draws nothing where a round dot is expected.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/paths.ts
- size: line
- cause: move-only path for a supported singleton
- confidence: sure

## Bold chart titles are measured with regular-weight metrics
- where: packages/plot/src/marks/text.ts:30 (textMark)
- scenario: With a registered family whose bold face has wider advances, compile a chart title. Text measurement receives only the family and size, while the mark renders at weight 700. The title gets a box sized for the regular face, which can cause wrapping or overflow and gives layout and hit testing the wrong bounds.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/text.ts, packages/plot/src/measure.ts, packages/plot/src/theme.ts
- size: function
- cause: font weight omitted from measurement
- confidence: sure

## Clipped line strokes still paint outside the plot
- where: packages/plot/src/marks/clip.ts:152 (clipPolyline), packages/plot/src/marks/paths.ts:34 (lineMark)
- scenario: Compile an XY line that crosses an explicit value-axis limit. The run ends on the plot edge, but lineMark gives it a round cap and a 2-unit stroke. The cap paints a unit beyond the edge because only the centerline was clipped.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/clip.ts, packages/plot/src/marks/paths.ts, packages/plot/src/xychart/compile.ts, packages/plot/src/radar/compile.ts
- size: design
- cause: stroke is applied after geometric clipping
- confidence: sure

## Rounding arc endpoints displaces the centers of semicircles
- where: packages/plot/src/marks/paths.ts:102 (arcTo)
- scenario: Draw a radius-50 semicircle centered at (0, 0), from π/4 to 5π/4. The endpoints are rounded to ±35.355 on each axis before the SVG arc solver runs. Their chord is shorter than the diameter, so the solver places the center about 0.22 units away from (0, 0), visibly distorting adjacent slices when zoomed.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/paths.ts
- size: function
- cause: endpoint quantization near a diametric chord
- confidence: sure

## Clearing a packet label in the table turns the field into an export gap
- where: packages/plot/src/packet/schema.ts:30 (packetSchema label setter), packages/plot/src/packet/editor.ts:15 (packetEditor.text)
- scenario: Clear a field's label in the Fields table. The table saves an empty string and the packet still draws the box. In-place editing rejects the same change. Mermaid export writes the empty label as a gap, so reimport drops the field altogether.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts
- size: line
- cause: inconsistent empty-label validation
- confidence: sure

## Valid packet table edits can push fields beyond the last rendered bit
- where: packages/plot/src/packet/schema.ts:38 (packetSchema start setter), packages/plot/src/packet/schema.ts:46 (packetSchema bits setter)
- scenario: With fields at bits 16–23 and 24–31, enter a width of 4096 for the first field. The table accepts its displayed maximum, extends the field through bit 4111 and shifts the second field entirely beyond bit 4095. Rendering truncates the first and drops the second. Moving the first field near the cap has the same effect. The table should enforce a limit that accounts for where both the edited field and its successors will end.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts
- size: function
- cause: caps ignore the edited range and the shift of later fields
- confidence: sure

## Packet rows extend below the supplied plot box
- where: packages/plot/src/packet/compile.ts:76 (packetLayout)
- scenario: Compile bits 0–319 at 32 bits per row in an 800 by 400 plot with the default font. The ten fixed-height rows reach about y=556 even without a title. The supplied height has no effect, so marks leave the plot box and can be cut off on a fixed-size page.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: function
- cause: layout ignores the available height
- confidence: sure

## Adjacent narrow packet fields overprint their labels and bit numbers
- where: packages/plot/src/packet/compile.ts:94 (fieldMarks), packages/plot/src/packet/compile.ts:101 (fieldMarks)
- scenario: Put consecutive one-bit fields at bits 100 and 101 with 128 bits per row on an 800-wide plot. The centers are about 6 pixels apart, so both three-digit bit numbers overlap and ordinary field names spill into neighboring boxes. The compiler emits all of them at full measured size without fitting or spacing them.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/compile.ts
- size: function
- cause: label placement ignores the space available per piece
- confidence: sure

## Splitting a field with zero bits per row can hang
- where: packages/plot/src/packet/compile.ts:60 (packetPieces)
- scenario: Call packetPieces on bits 1–8 with bitsPerRow set to 0. Both loop bounds are Infinity, and incrementing Infinity leaves it unchanged. The loop keeps appending invalid pieces instead of rejecting or normalizing the width. compilePacket normalizes the width before calling the helper.
- evidence: read
- severity: low
- fix: packages/plot/src/packet/compile.ts
- size: line
- cause: unchecked zero divisor in a row loop
- confidence: sure

## The journey actor API stores names that the Actors field cannot round-trip
- where: packages/plot/src/journey/structure.ts:44 (setJourneyActors), packages/plot/src/journey/schema.ts:43 (journeySchema Actors getter)
- scenario: Set a step's actors programmatically to ['Smith, Jr.']. The table displays 'Smith, Jr.' and saving that text through its setter splits the name into two actors. The setter that accepts actor arrays should enforce the comma restriction the schema relies on, or the editing format should represent the original name.
- evidence: read
- severity: low
- fix: packages/plot/src/journey/structure.ts, packages/plot/src/journey/schema.ts
- size: function
- cause: comma restriction enforced only by the table parser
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

<!-- done: 14 findings, files read: 13 -->
