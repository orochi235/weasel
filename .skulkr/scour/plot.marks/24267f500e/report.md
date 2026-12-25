# plot.marks: saturation

Repeated blind reviews of the area `plot.marks` (23 files, 881 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report plot.marks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.21 |    $0.02 |     1.9 |
|   3 | codex  |       10 |   3 |       15 |   8 |   6 |       18.6 |    3.6 |    19.9% | $0.22 |    $0.03 |     1.5 |
|   4 | codex  |        8 |   1 |       16 |   6 |   5 |       18.7 |    2.7 |    12.1% | $0.25 |    $0.04 |     2.2 |
|   5 | codex  |       10 |   1 |       17 |   6 |   4 |       20.6 |    3.6 |    11.0% | $0.23 |    $0.05 |     1.8 |
|   6 | codex  |       10 |   0 |       17 |   5 |   2 |       22.2 |    5.2 |     8.5% | $0.55 |    $0.09 |     1.9 |
|   7 | codex  |       14 |   3 |       20 |   6 |   2 |       27.7 |    7.7 |     8.3% | $0.66 |    $0.11 |     2.5 |
|   8 | codex  |       10 |   0 |       20 |   5 |   3 |       23.6 |    3.6 |     5.7% | $0.47 |    $0.13 |     2.4 |
|   9 | codex  |        4 |   4 |       24 |   9 |   3 |       36.0 |   12.0 |    10.5% | $0.30 |    $0.12 |     1.1 |
|  10 | codex  |        7 |   4 |       28 |  10 |   6 |       35.5 |    7.5 |    10.3% | $0.34 |    $0.12 |     1.4 |
|  11 | codex  |        6 |   3 |       31 |  12 |   5 |       44.1 |   13.1 |    12.0% | $0.36 |    $0.12 |     1.4 |
|  12 | codex  |        9 |   3 |       34 |  12 |   7 |       43.4 |    9.4 |    10.7% | $0.35 |    $0.12 |     1.5 |
|  13 | codex  |        7 |   1 |       35 |  12 |   6 |       46.1 |   11.1 |    10.3% | $0.31 |    $0.12 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       21.5 |    6.5 |    17.5% |       – |
| all sources | Chao2     |        14 |       35 |       13.0 |   11.1 |    10.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                            | where                                                                                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Packet bit numbers can overlap and become unreadable at supported column counts.                                  | packages/plot/src/packet/compile.ts:93                                                                                             |     1 |     8 | medium   |
| D2  | An actor edit can be discarded when it changes the number of actors                                               | packages/plot/src/journey/structure.ts:47 (setJourneyActors)                                                                       |     2 |     7 | low      |
| D3  | A missing coordinate creates a spurious line to the plot center                                                   | packages/plot/src/marks/clip.ts:141 (clipSegment)                                                                                  |     2 |     3 | low      |
| D4  | A translated clockwise rectangle can reject all of its own interior                                               | packages/plot/src/marks/clip.ts:41 (sidesOf)                                                                                       |     2 |     2 | low      |
| D5  | Moving an introductory journey section changes which section owns its steps after export                          | packages/plot/src/journey/structure.ts:24 (moveJourneySection)                                                                     |     2 |     3 | medium   |
| D6  | A clipped line stroke still paints outside the plot area                                                          | packages/plot/src/marks/clip.ts:152 (clipPolyline)                                                                                 |     2 |     4 | medium   |
| D7  | A one-point line mark has no drawable segment                                                                     | packages/plot/src/marks/paths.ts:31 (lineMark)                                                                                     |     2 |     4 | low      |
| D8  | Bold text is positioned using regular-weight metrics                                                              | packages/plot/src/marks/text.ts:30 (textMark)                                                                                      |     2 |     7 | medium   |
| D9  | A multiline chart title reserves only one line of height                                                          | packages/plot/src/measure.ts:10 (textMeasure)                                                                                      |     2 |     1 | medium   |
| D10 | Packet rows can extend below the page and be cut off in export                                                    | packages/plot/src/packet/compile.ts:76 (packetLayout)                                                                              |     2 |     6 | medium   |
| D11 | Packet table edits can create fields the chart will never draw                                                    | packages/plot/src/packet/schema.ts:60 (packetSchema)                                                                               |     2 |     7 | medium   |
| D12 | Clearing a packet label succeeds in the table but is ignored in place                                             | packages/plot/src/packet/editor.ts:15 (packetEditor.text)                                                                          |     2 |     3 | medium   |
| D13 | A backward fractional packet range can be rendered as a valid bit                                                 | packages/plot/src/packet/compile.ts:50 (lastBit)                                                                                   |     2 |     4 | low      |
| D14 | Clipping drops segments between opposite overflow values in an offset plot.                                       | packages/plot/src/marks/clip.ts:121 (nearSegment)                                                                                  |     3 |     6 | medium   |
| D15 | Rounded endpoints displace semicircular arcs from their specified center.                                         | packages/plot/src/marks/paths.ts:103 (arcTo)                                                                                       |     3 |     2 | low      |
| D16 | Clearing a packet label in the table turns its field into a gap on round-trip.                                    | packages/plot/src/packet/schema.ts:30 (packetSchema)                                                                               |     3 |     6 | medium   |
| D17 | After naming the first journey section, the table cannot restore its unnamed state.                               | packages/plot/src/journey/schema.ts:21 (journeySchema section name setter)                                                         |     4 |     1 | low      |
| D18 | Path rounding can move clipped geometry back outside the plot.                                                    | packages/plot/src/marks/paths.ts:5 (lineMark, areaMark)                                                                            |     5 |     2 | low      |
| D19 | Inserting an unnamed journey section after a named one makes its steps merge into the preceding section on export | packages/plot/src/journey/structure.ts:11 (insertJourneySection)                                                                   |     7 |     1 | medium   |
| D20 | Splitting a packet field into rows loops forever when bits per row is zero                                        | packages/plot/src/packet/compile.ts:60 (packetPieces)                                                                              |     7 |     1 | low      |
| D21 | setJourneyActors accepts actor names that the Actors table field cannot read back unchanged                       | packages/plot/src/journey/structure.ts:44 (setJourneyActors), packages/plot/src/journey/schema.ts:43 (journeySchema Actors getter) |     7 |     1 | low      |
| D22 | Removing an inserted packet field can move a field that insertion left in place                                   | packages/plot/src/packet/structure.ts:25 (removePacketField)                                                                       |     9 |     3 | medium   |
| D23 | Pie legend rows overlap when labels contain line breaks                                                           | packages/plot/src/pie/compile.ts:104 (compilePie)                                                                                  |     9 |     5 | medium   |
| D24 | A pie percentage can extend beyond the circle even when the fit test passes                                       | packages/plot/src/pie/compile.ts:122 (compilePie)                                                                                  |     9 |     5 | medium   |
| D25 | Full-turn arc marks leave an open wedge                                                                           | packages/plot/src/marks/paths.ts:117 (arcMark)                                                                                     |     9 |     2 | low      |
| D26 | Packet labels can cover adjacent fields and extend outside the chart                                              | packages/plot/src/packet/compile.ts:117 (fieldMarks)                                                                               |    10 |     4 | medium   |
| D27 | Packet Bits can report a fractional count for three rendered bits                                                 | packages/plot/src/packet/schema.ts:52 (packetSchema)                                                                               |    10 |     1 | low      |
| D28 | An overflowing packet rejects edits that leave its last bit unchanged                                             | packages/plot/src/packet/schema.ts:15 (drawableEdit)                                                                               |    10 |     1 | low      |
| D29 | The Gantt date generator skips years 0001 through 1900                                                            | packages/plot/src/pbt.fixture.ts:203 (ganttDate)                                                                                   |    10 |     3 | low      |
| D30 | Inserting a packet field consumes space the API says it will preserve                                             | packages/plot/src/packet/structure.ts:16 (insertPacketField)                                                                       |    11 |     2 | medium   |
| D31 | The packet editor can store row widths the compiler will never use                                                | packages/plot/src/packet/structure.ts:73 (setPacketBitsPerRow)                                                                     |    11 |     1 | medium   |
| D32 | A wrapped packet's bit labels can extend above the row area after shrinking                                       | packages/plot/src/packet/compile.ts:92 (fieldMarks)                                                                                |    11 |     2 | medium   |
| D33 | The line and area mark types accept empty inputs that always throw                                                | packages/plot/src/marks/paths.ts:20 (LineMarkOptions), packages/plot/src/marks/paths.ts:65 (AreaMarkOptions)                       |    12 |     1 | low      |
| D34 | The actors column ignores a cleared value                                                                         | packages/plot/src/journey/schema.ts:44 (journeySchema)                                                                             |    12 |     1 | low      |
| D35 | Inserting a reversed packet range can break bit order                                                             | packages/plot/src/packet/structure.ts:17 (insertPacketField)                                                                       |    12 |     1 | low      |
| D36 | Relative packet fields lose their bit offsets on export                                                           | packages/plot/src/packet/structure.ts:67 (setPacketRelative)                                                                       |    13 |     1 | medium   |
