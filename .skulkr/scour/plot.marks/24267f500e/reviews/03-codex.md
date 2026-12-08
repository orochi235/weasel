## Actor edits can silently preserve the wrong list
- where: packages/plot/src/journey/structure.ts:47 (setJourneyActors)
- scenario: A step with actors `['Design', 'QA']` is updated through the array API to `['Design\nQA']`. The joined strings compare equal and the step keeps two actors instead of getting one.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: ambiguous delimiter-based equality
- confidence: sure

## Clipping drops segments between opposite overflow values in an offset plot
- where: packages/plot/src/marks/clip.ts:121 (nearSegment)
- scenario: Clip the horizontal segment from `(-Infinity, 5)` to `(Infinity, 5)` to a 10-by-10 rectangle starting at `(100, 0)`. The endpoints clamp to ±1e300, and reconstructing the projection foot loses the rectangle's x offset and yields x=0. The shortened segment spans about −58 to +58 and is discarded, although x=100 through x=110 should be visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation when reconstructing projection foot
- confidence: sure

## A NaN vertex sends a clipped line through the plot center
- where: packages/plot/src/marks/clip.ts:139 (clipSegment)
- scenario: In the rectangle from (0,0) to (10,10), clipping `[(1,1), (NaN,2), (1,3)]` produces a run through (5,5). The NaN side distances bypass segment rejection, then `into` substitutes the centroid. An invalid vertex should break the run instead of fabricating a data point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unordered side distances pass clipping checks
- confidence: sure

## Bold text marks are sized with regular-weight metrics
- where: packages/plot/src/marks/text.ts:30 (textMark)
- scenario: A chart title uses a registered family whose bold face has wider advances than its regular face. The default measurement sizes the box at weight 400, while the mark renders at 700, so the title can overrun its measured box or wrap in a box intended for one line.
- evidence: read
- severity: medium
- fix: packages/plot/src/measure.ts
- size: function
- cause: font weight omitted from measurement
- confidence: sure

## Rounded endpoints displace semicircular arcs from their specified center
- where: packages/plot/src/marks/paths.ts:103 (arcTo)
- scenario: A radius-10 half slice centered at (0,0), starting at π/4 and ending at 5π/4, emits one arc between (7.071,−7.071) and (−7.071,7.071). Their distance is less than the diameter, so the SVG arc center shifts away from (0,0). Two complementary half slices can therefore have mismatched outer contours.
- evidence: read
- severity: low
- fix:
- size: line
- cause: near-antipodal endpoints rounded before arc construction
- confidence: sure

## Clearing a packet label in the table turns its field into a gap on round-trip
- where: packages/plot/src/packet/schema.ts:30 (packetSchema)
- scenario: Clear the label of an eight-bit field through the table. The schema stores an empty label, while clearing the same label in place preserves it. The empty field still draws as a colored box, but Mermaid writes the empty label and reads it back as a gap, removing the field.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: table setter bypasses the in-place nonempty label rule
- confidence: sure

## Packet table edits can push existing fields off the diagram
- where: packages/plot/src/packet/schema.ts:46 (packetSchema)
- scenario: With fields at 0–7 and 8–15, set the first field's Bits cell to the offered maximum of 4096. The second field shifts to 4096–4103 and disappears. Start edits have the same issue at line 38, where only the selected start is capped. The allowed edit must account for the end of the shifted suffix to keep existing fields drawable.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/structure.ts
- size: function
- cause: bounds applied to individual cell values instead of the shifted range
- confidence: sure

## Packet rows run beyond the chart's supplied height
- where: packages/plot/src/packet/compile.ts:76 (packetLayout)
- scenario: Compile a 256-bit field in the default 800×400 Mermaid page using an ordinary 14px line measurement. Eight rows are laid out at 54px intervals and the last box ends at y=438 even without a title. The diagram exceeds the supplied page height because vertical layout never uses it.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/packet/read.ts
- size: design
- cause: fixed row stride ignores available height
- confidence: sure

## Packet bit numbers overlap for narrow fields
- where: packages/plot/src/packet/compile.ts:97 (fieldMarks)
- scenario: At 128 bits per row on an 800px page, a field at 98–99 is about 12px wide. The two endpoint labels are each about 14px wide with a 7px digit advance and occupy the same line with 2px insets, so the labels overlap. Adjacent one-bit fields can also overlap because their label centers are only one band apart.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint labels placed without checking measured widths
- confidence: sure

## Backward fractional packet fields can draw as valid bits
- where: packages/plot/src/packet/compile.ts:50 (lastBit)
- scenario: Compile a field starting at 5.9 and ending at 5.1. Both ends floor to 5 and the compiler draws bit 5, although both layout helpers document that backward fields are excluded.
- evidence: read
- severity: low
- fix:
- size: line
- cause: range order checked only after flooring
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
