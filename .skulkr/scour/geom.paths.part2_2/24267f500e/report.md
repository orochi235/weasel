# geom.paths.part2_2: saturation

Repeated blind reviews of the area `geom.paths.part2_2` (15 files, 1924 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.09, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.41. `skulkr scour report geom.paths.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.2 |
|   2 | codex  |       16 |  15 |       16 |  15 |   1 |       42.3 |   26.3 |    77.9% | $0.59 |    $0.05 |     2.9 |
|   3 | codex  |       18 |   8 |       24 |  14 |   9 |       31.3 |    7.3 |    24.3% | $0.53 |    $0.06 |     2.4 |
|   4 | codex  |       20 |   6 |       30 |  12 |  12 |       34.5 |    4.5 |    13.1% | $0.66 |    $0.07 |     4.6 |
|   5 | codex  |       17 |   0 |       30 |   7 |  11 |       31.8 |    1.8 |     5.5% | $0.60 |    $0.09 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       30 |       31.9 |    1.9 |     6.1% |       – |
| claude      | Chao2     |        19 |        8 |       11.8 |    3.8 |    27.1% |       – |
| all sources | Chao2     |        25 |       35 |        5.0 |    2.6 |     8.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                                                                                                        | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | reachToMeet finds the crossing on one cubic approximation of the arc but places the end on another, so the end lands off the stroke                          | packages/geom/src/paths/reachPath.ts:96 (reachToMeet)                                                                        |     2 |     3 | medium   |
| D2  | resamplePath with a NaN tolerance halves every piece down to the subdivision limit                                                                           | packages/geom/src/paths/resamplePath.ts:58 (resamplePath)                                                                    |     – |     0 | low      |
| D3  | reachToMeet and extensionPieces use different tests for a straight 'curvature' end, so a near-straight end with no maxDistance extends as a huge full circle | packages/geom/src/paths/reachPath.ts:96 (reachToMeet)                                                                        |     – |     0 | medium   |
| D4  | reachToMeet skips crossings with the end's own last segment, so a reach that meets that segment finds no crossing                                            | packages/geom/src/paths/reachPath.ts:42 (segmentsBesideEnd)                                                                  |     – |     0 | low      |
| D5  | simplifyPath leaves a duplicate seam anchor on a closed subpath when its last corner-to-corner run collapses to one point                                    | packages/geom/src/paths/simplifyPath.ts:121 (fitStops)                                                                       |     – |     0 | low      |
| D6  | simplifyPath with a NaN tolerance drops straight segments                                                                                                    | packages/geom/src/paths/simplifyPath.ts:105 (fitParams)                                                                      |     – |     0 | low      |
| D7  | simplifySpan returns one anchor for a run of coincident anchors, so simplifyAnchorsAt deletes the run's last anchor                                          | packages/geom/src/paths/simplifyPath.ts:97 (simplifySpan); packages/geom/src/paths/simplifyAnchors.ts:47 (simplifyAnchorsAt) |     2 |     2 | medium   |
| D8  | resamplePath's 10,000-anchor cap on spacing counts pieces rather than anchors, so the cap does not limit anchors as intended                                 | packages/geom/src/paths/resamplePath.ts:121 (allocate)                                                                       |     1 |     5 | low      |
| D9  | joinPaths adds a connecting stroke when a joined part starts with a drawing command                                                                          | packages/geom/src/paths/pathOrigin.ts:108 (joinPaths)                                                                        |     2 |     4 | medium   |
| D10 | midMark can lose the direction mark on a cubic that turns back onto its starting point                                                                       | packages/geom/src/paths/pathStructure.ts:123 (midMark)                                                                       |     2 |     3 | low      |
| D11 | equalizeSegmentHandles uses handle-line crossings that lie behind the handle tips                                                                            | packages/geom/src/paths/poiseHandles.ts:142 (equalizeSegmentHandles)                                                         |     2 |     3 | medium   |
| D12 | reachToMeet skips nearby strokes when the path's coordinates are far from zero (absolute tolerance)                                                          | packages/geom/src/paths/reachPath.ts:101 (reachToMeet)                                                                       |     2 |     4 | medium   |
| D13 | stationsAlongPath throws before placing any stations when the spacing is very small                                                                          | packages/geom/src/paths/repeatAlongPath.ts:59 (stationsAlongPath)                                                            |     2 |     3 | medium   |
| D14 | seedWord maps a fractional seed and an integer seed to the same word, so roughenPath gives them identical offsets                                            | packages/geom/src/paths/roughenPath.ts:27 (seedWord)                                                                         |     2 |     4 | low      |
| D15 | reverseSubpaths drops a cubic that returns to the closed subpath's only anchor                                                                               | packages/geom/src/paths/pathStructure.ts:43 (reverseSubpaths)                                                                |     2 |     3 | medium   |
| D16 | segmentsBetweenAnchors reports a segment for a closed moveto that has no edge                                                                                | packages/geom/src/paths/segmentType.ts:37 (segmentsBetweenAnchors)                                                           |     2 |     3 | medium   |
| D17 | fitPiece can turn a smooth join into an anchor with no handles                                                                                               | packages/geom/src/paths/resamplePath.ts:161 (fitPiece)                                                                       |     2 |     2 | medium   |
| D18 | puckerBloatPath and roughenPath erase visible zero-length strokes                                                                                            | packages/geom/src/paths/puckerBloatPath.ts:33 (puckerBloatPath)                                                              |     2 |     2 | medium   |
| D19 | solveLS collapses a three-sample out-and-back run                                                                                                            | packages/geom/src/paths/schneiderFit.ts:203 (solveLS)                                                                        |     2 |     1 | medium   |
| D20 | segmentLength gives different lengths for a reversed parameter interval over the same straight geometry                                                      | packages/geom/src/paths/segmentLength.ts:131 (segmentLength)                                                                 |     2 |     4 | low      |
| D21 | pathToD exports a leading close with no subpath as a visible dot                                                                                             | packages/geom/src/paths/pathToD.ts:26 (pathToD)                                                                              |     2 |     2 | medium   |
| D22 | resamplePath's default resample count skips the documented allocation limit                                                                                  | packages/geom/src/paths/resamplePath.ts:112 (allocate)                                                                       |     3 |     2 | low      |
| D23 | pathToD and anchor decoding place the start of a rebased implicit subpath at different points                                                                | packages/geom/src/paths/pathToD.ts:27 (pathToD)                                                                              |     3 |     3 | medium   |
| D24 | Even repeat placement can step backward along an open path                                                                                                   | packages/geom/src/paths/repeatAlongPath.ts:74 (layout)                                                                       |     3 |     2 | medium   |
| D25 | fitPiece checks only 16 samples, so resampling flattens a spike that falls between two of them                                                               | packages/geom/src/paths/resamplePath.ts:161 (fitPiece)                                                                       |     3 |     2 | medium   |
| D26 | speed overflows to Infinity on large finite segments whose lengths are representable                                                                         | packages/geom/src/paths/segmentLength.ts:34 (speed)                                                                          |     3 |     2 | low      |
| D27 | simplifySpan can replace the selected run's last anchor's corner, so that corner is lost                                                                     | packages/geom/src/paths/simplifyPath.ts:97 (simplifySpan)                                                                    |     3 |     1 | low      |
| D28 | breaksOf ignores explicit corners on shallow bends, so simplifyPath removes them                                                                             | packages/geom/src/paths/simplifyPath.ts:114 (breaksOf)                                                                       |     3 |     2 | medium   |
| D29 | fitWithTangents never ends when the refinement count is Infinity                                                                                             | packages/geom/src/paths/schneiderFit.ts:149 (fitWithTangents)                                                                |     3 |     2 | low      |
| D30 | An infinite repeat spacing produces an invalid array length                                                                                                  | packages/geom/src/paths/repeatAlongPath.ts:78 (layout)                                                                       |     4 |     1 | low      |
| D31 | roughenPath at detail zero erases a closed single-segment loop                                                                                               | packages/geom/src/paths/roughenPath.ts:49 (roughenPath)                                                                      |     4 |     1 | low      |
| D32 | Partial simplification moves a closed subpath's seam even when the original start anchor survives                                                            | packages/geom/src/paths/simplifyAnchors.ts:54 (simplifyAnchorsAt)                                                            |     4 |     2 | medium   |
| D33 | fitWithTangents on an empty sample array returns undefined control points                                                                                    | packages/geom/src/paths/schneiderFit.ts:146 (fitWithTangents)                                                                |     4 |     1 | low      |
| D34 | Poise offers a drag grip that cannot move on a symmetric S-curve                                                                                             | packages/geom/src/paths/poiseHandles.ts:44 (poiseLines), packages/geom/src/paths/poiseHandles.ts:114 (poiseFactorToward)     |     4 |     1 | medium   |
| D35 | originFor can turn finite points into infinite stored coordinates                                                                                            | packages/geom/src/paths/pathOrigin.ts:90 (originFor)                                                                         |     4 |     1 | low      |
