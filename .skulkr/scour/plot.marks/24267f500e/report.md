# plot.marks: saturation

Repeated blind reviews of the area `plot.marks` (13 files, 881 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 8 times, so it goes to a spot fix first. The next defect should cost about $0.55. `skulkr scour report plot.marks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.21 |    $0.02 |     1.9 |
|   3 | codex  |       10 |   3 |       16 |   9 |   6 |       20.5 |    4.5 |    22.5% | $0.22 |    $0.03 |     1.5 |
|   4 | codex  |        8 |   1 |       17 |   7 |   5 |       20.7 |    3.7 |    14.4% | $0.25 |    $0.04 |     2.2 |
|   5 | codex  |       10 |   1 |       18 |   6 |   5 |       20.9 |    2.9 |     9.8% | $0.23 |    $0.05 |     1.8 |
|   6 | codex  |       10 |   0 |       18 |   5 |   2 |       23.2 |    5.2 |     8.0% | $0.55 |    $0.08 |     1.9 |
|   7 | codex  |       14 |   3 |       21 |   6 |   2 |       28.7 |    7.7 |     7.8% | $0.66 |    $0.10 |     2.5 |
|   8 | codex  |       10 |   0 |       21 |   5 |   3 |       24.6 |    3.6 |     5.4% | $0.47 |    $0.12 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       21 |       24.7 |    3.7 |     5.5% |       – |
| all sources | Chao2     |         9 |       21 |        8.0 |    3.7 |     5.5% |       – |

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
