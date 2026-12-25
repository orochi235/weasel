## Removing an inserted packet field can move a field that insertion left in place
- where: packages/plot/src/packet/structure.ts:25 (removePacketField)
- scenario: With fields at 0–7 and 16–23, insert a default eight-bit field at table index 1. It fills the gap at 8–15 without shifting the second field. Remove the new field and the original second field moves to 8–15, losing the original gap. Insertion and removal need compatible rules for consuming and restoring space.
- evidence: read
- severity: medium
- fix: packages/plot/src/packet/schema.ts
- size: design
- cause: insertion consumes gaps while removal always shifts by full width
- confidence: sure

## Pie legend rows overlap when labels contain line breaks
- where: packages/plot/src/pie/compile.ts:104 (compilePie)
- scenario: Compile a pie with the label "North\nAmerica" and the next label "South\nAmerica" in one legend column. textMark measures and draws each at two lines, but the legend centers them one single-line row plus a six-pixel gap apart. At normal text sizes the two boxes overlap, and the grid underestimates the height needed to fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row height measured from a single-line sample
- confidence: sure

## A pie percentage can extend beyond the circle even when the fit test passes
- where: packages/plot/src/pie/compile.ts:122 (compilePie)
- scenario: A one-slice pie of radius 40 centers its 100% label 30 pixels below the circle center. A 36 by 20 pixel label passes both checks, but its bottom corners are 18 pixels to either side at the circle's bottom tangent, outside the slice. The label should only be drawn when its box fits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separate arc-length and radial checks ignore box corners
- confidence: sure

## Full-turn arc marks leave an open wedge
- where: packages/plot/src/marks/paths.ts:117 (arcMark)
- scenario: A pie with only one positive slice returns a layout angle of exactly 2π, but arcMark subtracts 0.000001 radians and closes via the center, leaving a narrow wedge uncovered. The two half-arcs already support a full turn and should meet at the start point. The same cut leaves an open seam in a full donut.
- evidence: read
- severity: low
- fix:
- size: line
- cause: full turn shortened despite split arc commands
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
<!-- done: 4 findings, files read: 23 -->
