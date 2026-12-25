## The line and area mark types accept empty inputs that always throw
- where: packages/plot/src/marks/paths.ts:20 (LineMarkOptions), packages/plot/src/marks/paths.ts:65 (AreaMarkOptions)
- scenario: A caller builds a mark from a filtered point array. The array can be empty and still satisfy either options type, but both constructors throw. The required first point should be expressed in the types for these constructors.
- evidence: read
- severity: low
- fix: packages/plot/src/radar/compile.ts, packages/plot/src/xychart/compile.ts
- size: design
- cause: required nonempty geometry declared as an ordinary array
- confidence: sure

## The actors column ignores a cleared value
- where: packages/plot/src/journey/schema.ts:44 (journeySchema)
- scenario: Clear the Actors cell of a step with actors using the schema's undefined value. The setter keeps the actors. An empty string sent to the same setter clears them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clear value excluded by string guard
- confidence: sure

## A packet label can cover the labels of neighboring fields
- where: packages/plot/src/packet/compile.ts:117 (fieldMarks)
- scenario: Put a label such as Destination Address on a one-bit field beside another labeled field in a 32-bit row. The field label is always emitted at the row's font size, even when its measured width spans several fields. The label should fit its own piece.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: field labels bypass the available-width check
- confidence: sure

## Shrunk packet rows measure text on a different basis from the layout
- where: packages/plot/src/packet/compile.ts:95 (fieldMarks)
- scenario: Fit several packet rows into a short chart using the exported textMeasure. Layout reserves line height as full-size rounded height times rowScale. Drawing rounds the already-scaled font height to a whole pixel again. At small row scales the bit-number text boxes can exceed their reserved lines and extend into the preceding row. The layout and the number marks should use the same scaled measurement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: independently rounded measurement after row scaling
- confidence: sure

## Inserting a packet field consumes an existing gap despite the width-shift contract
- where: packages/plot/src/packet/structure.ts:20 (insertPacketField)
- scenario: Insert the default eight-bit field before a field starting at bit 16 when the preceding field ends at bit 7. The following field stays at 16 instead of moving to 24 as documented. Removing the inserted field then moves the following field to 8, losing the original gap.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: insertion shifts by overlap while removal shifts by full width
- confidence: sure

## Inserting a reversed packet range can break bit order
- where: packages/plot/src/packet/structure.ts:17 (insertPacketField)
- scenario: Insert a field with start 16 and end 15 after a field ending at 7 and before a field starting at 8. The floor check passes and the following field moves to start 16. The inserted field is silently skipped by compilation, even though the collection edit accepted it. The edit should reject the reversed range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: insertion checks the start but never validates the range
- confidence: sure

## A multiline pie legend label exceeds the row allocated for it
- where: packages/plot/src/pie/compile.ts:104 (compilePie)
- scenario: Compile a pie with two slices labeled "Domestic\nWest" and "International" using textMeasure. The first label takes two lines while its row is sized from the single-line sample Mg. Its box can extend outside the fitted grid, and consecutive multiline labels overlap even if the legend scales down.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row sizing uses a sample instead of the tallest entry
- confidence: sure

## The percentage fit check can put a label outside its slice
- where: packages/plot/src/pie/compile.ts:122 (compilePie)
- scenario: Take a pie of radius 56 whose first two shares are 20% and 10%. The second slice is centered at three o'clock. A measured label 21 pixels wide and 26 tall passes the fit checks (26.4 pixels along the arc and 28 pixels across the rim allowance). Its inner corners at (31.5, ±13) relative to the pie center cross the slice boundaries, which are only about ±10.2 at that x coordinate. The fit should use the horizontal label box at its actual angle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tangential and radial checks ignore the label's screen orientation
- confidence: sure

## The Gantt fixture skips the first century of supported four-digit years
- where: packages/plot/src/pbt.fixture.ts:203 (ganttDate)
- scenario: The broad YYYY-MM-DD generator starts at 1901 because Date.UTC interprets years 0 through 99 as offsets from 1900. Dates such as 0050-03-01, which the Gantt tests explicitly support, can never be generated by any branch of this fixture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Date.UTC applies its two-digit-year offset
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

<!-- done: 9 findings, files read: 23 -->
