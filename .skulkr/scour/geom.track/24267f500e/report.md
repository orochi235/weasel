# geom.track: saturation

Repeated blind reviews of the area `geom.track` (17 files, 1504 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D15 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report geom.track` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.2 |
|   2 | claude |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $1.37 |    $0.23 |     3.0 |
|   3 | claude |        6 |   3 |       11 |   9 |   2 |       24.5 |   13.5 |    56.6% | $1.41 |    $0.27 |     3.9 |
|   4 | claude |        5 |   1 |       12 |   7 |   4 |       16.6 |    4.6 |    28.2% | $0.73 |    $0.31 |     2.9 |
|   5 | claude |        5 |   2 |       14 |   6 |   6 |       16.4 |    2.4 |    16.7% | $0.74 |    $0.32 |     2.7 |
|   6 | codex  |       10 |  10 |       24 |  16 |   6 |       41.8 |   17.8 |    40.9% | $0.35 |    $0.20 |     1.9 |
|   7 | codex  |       10 |   3 |       27 |  12 |  13 |       31.7 |    4.7 |    20.0% | $0.36 |    $0.19 |     1.7 |
|   8 | codex  |       11 |   1 |       28 |  10 |   9 |       32.9 |    4.9 |    14.5% | $0.33 |    $0.20 |     1.8 |
|   9 | codex  |       11 |   1 |       29 |  10 |   8 |       34.6 |    5.6 |    12.6% | $0.36 |    $0.20 |     2.0 |
|  10 | codex  |       13 |   2 |       31 |  11 |   7 |       38.8 |    7.8 |    12.2% | $0.36 |    $0.20 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       17 |       21.0 |    4.0 |     8.3% |       – |
| all sources    | Chao2     |        11 |       31 |       10.0 |  110.5 |    78.1% |       – |
| codex × claude | Chapman   |         – |       31 |      141.5 |  110.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                | where                                                                                | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A JSON-compatible object whose toJSON returns itself overflows the tagger stack (RangeError) because toJSON is reinvoked indefinitely | packages/geom/src/typedArrayJson.ts:126 (tagTypedArrays)                             |     3 |     0 |      2 | medium   |
| D2  | A zero-length arc or ellipse slice collapses to the original center instead of the selected station on the curve                      | packages/geom/src/track/slice.ts:21                                                  |     1 |     1 |      1 | medium   |
| D3  | trackShapeD draws a multi-subpath path's partial or reversed stretch with lines bridging the gaps between subpaths                    | packages/geom/src/track/pathData.ts:46 (trackShapeD)                                 |     2 |     0 |      1 | medium   |
| D4  | shiftTrack's open nearest measures distance to the extended track rather than the track itself                                        | packages/geom/src/track/shift.ts:93 (shiftTrack nearest)                             |     2 |     0 |      2 | medium   |
| D5  | pathShape's open nearest unwraps only one lap either side, unlike arc and ellipse                                                     | packages/geom/src/track/path.ts:33 (pathShape nearest)                               |     2 |     0 |      2 | medium   |
| D6  | An open path's at extrapolates straight past its ends while its open nearest clamps to them                                           | packages/geom/src/track/path.ts:32 (pathShape nearest)                               |     2 |     0 |      2 | low      |
| D7  | tagTypedArrays and typedArrayReplacer miss a __raw-only object whose other keys JSON drops                                            | packages/geom/src/typedArrayJson.ts:92 (misreadAsWritten / onlyRawKey)               |     2 |     0 |      3 | low      |
| D8  | segmentMidT returns 0 instead of the middle for a zero-length curved segment                                                          | packages/geom/src/snap/segmentFeatures.ts:15 (segmentMidT)                           |     2 |     0 |      1 | low      |
| D9  | A slice of an arc or ellipse so short that its end directions round together or past each other comes back as the whole circle        | packages/geom/src/track/slice.ts:25 (trackSlice)                                     |     3 |     0 |      3 | medium   |
| D10 | trackShapeD takes an arc's turn from the unclamped to - from but draws between the clamped endpoints                                  | packages/geom/src/track/pathData.ts:34 (trackShapeD)                                 |     3 |     0 |      1 | low      |
| D11 | A generic trackSlice's nearest ignores open, although its at honors it                                                                | packages/geom/src/track/slice.ts:39 (trackSlice, generic branch nearest)             |     3 |     0 |      2 | low      |
| D12 | tagTypedArrays and typedArrayReplacer encode a typed array that has its own toJSON (such as a Node Buffer) differently                | packages/geom/src/typedArrayJson.ts:136 (tagAt) vs :160 (typedArrayReplacerWrapping) |     4 |     0 |      1 | low      |
| D13 | trackRun with from > to reads against its own tangent                                                                                 | packages/geom/src/track/run.ts:69 (trackRun, reversed)                               |     5 |     0 |      1 | medium   |
| D14 | segmentExtremaT lists a double root twice                                                                                             | packages/geom/src/snap/segmentFeatures.ts:34 (segmentExtremaT)                       |     5 |     0 |      1 | low      |
| D15 | Two nearby tangent snaps can both disappear because rootsOn drops both close roots                                                    | packages/geom/src/snap/segmentFeatures.ts:51 (rootsOn)                               |     6 |     5 |      0 | medium   |
| D16 | An open path's nearest ignores a closer end extension when the bounded foot is interior                                               | packages/geom/src/track/path.ts:38 (pathShape.nearest)                               |     6 |     5 |      0 | medium   |
| D17 | A path's nearest fraction can select the opposite side of a pen lift                                                                  | packages/geom/src/track/path.ts:33 (pathShape.nearest)                               |     6 |     5 |      0 | medium   |
| D18 | Opening a shallow elliptical arc makes projection cost grow inversely with its sweep                                                  | packages/geom/src/track/ellipse.ts:69 (lengthTable.lengthTo)                         |     6 |     5 |      0 | medium   |
| D19 | Shifted track projection can choose the wrong subpath                                                                                 | packages/geom/src/track/shift.ts:92 (shiftTrack.nearest)                             |     6 |     4 |      0 | medium   |
| D20 | SVG drawing can use an edited arc spec against the old stations                                                                       | packages/geom/src/track/arc.ts:60 (arcShape)                                         |     6 |     3 |      0 | medium   |
| D21 | Track-order placement runs backward on a descending stretch                                                                           | packages/geom/src/track/place.ts:108 (placeAlongRun)                                 |     6 |     5 |      0 | medium   |
| D22 | The streaming JSON replacer can emit an unescaped typed-array lookalike                                                               | packages/geom/src/typedArrayJson.ts:98 (misreadAsWritten)                            |     6 |     5 |      0 | medium   |
| D23 | Slicing a compound path makes its SVG draw across pen lifts                                                                           | packages/geom/src/track/pathData.ts:73 (polylineD)                                   |     6 |     3 |      0 | medium   |
| D24 | Wrapping an already converted JSON record can run another toJSON                                                                      | packages/geom/src/typedArrayJson.ts:172 (typedArrayReplacerWrapping)                 |     6 |     1 |      0 | low      |
| D25 | Runs count length beyond the shape while clamping their stations                                                                      | packages/geom/src/track/run.ts:72 (trackRun)                                         |     7 |     1 |      0 | medium   |
| D26 | Shifting a track treats a pen lift as traveled distance or a fold                                                                     | packages/geom/src/track/shift.ts:38 (shiftTrack)                                     |     7 |     4 |      0 | medium   |
| D27 | The prewalk changes boxed scalar metadata into objects                                                                                | packages/geom/src/typedArrayJson.ts:145 (tagAt)                                      |     7 |     4 |      0 | low      |
| D28 | Uniform Catmull–Rom moves between two identical consecutive anchors                                                                   | packages/geom/src/spline/catmullRom.ts:41 (segmentSampleAt)                          |     8 |     2 |      0 | low      |
| D29 | A zero-width slice of a vertical line loses its orientation                                                                           | packages/geom/src/track/slice.ts:18 (trackSlice)                                     |     9 |     1 |      0 | low      |
| D30 | Angle snapping can choose a line farther away than another allowed line                                                               | packages/geom/src/snap/stepLine.ts:21 (stepLine)                                     |    10 |     1 |      0 | low      |
| D31 | A stretch's nearest can miss a short subpath altogether when the whole-path nearest lies outside the stretch                          | packages/geom/src/track/slice.ts:76 (nearestWithin)                                  |    10 |     1 |      0 | medium   |
