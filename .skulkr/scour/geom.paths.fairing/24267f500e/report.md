# geom.paths.fairing: saturation

Repeated blind reviews of the area `geom.paths.fairing` (9 files, 1499 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.06. `skulkr scour report geom.paths.fairing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.26 |    $0.02 |     2.1 |
|   3 | codex  |       14 |   5 |       18 |   8 |  10 |       20.1 |    2.1 |    12.7% | $0.24 |    $0.03 |     2.4 |
|   4 | codex  |       13 |   3 |       21 |   7 |   6 |       24.1 |    3.1 |    10.4% | $0.26 |    $0.04 |     2.4 |
|   5 | codex  |       14 |   6 |       27 |  12 |   6 |       36.6 |    9.6 |    16.8% | $0.28 |    $0.04 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       27 |       37.0 |   10.0 |    17.5% |       – |
| claude      | Chao2     |         4 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        10 |       28 |        5.0 |   12.7 |    20.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                            | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Fair Anchors can discard visible handle adjustments on paths far from the world origin.           | packages/geom/src/paths/fairing.ts (movedFar)                    |     1 |     2 | medium   |
| D2  | A straight join can curve using handles from deleted segments                                     | packages/geom/src/paths/joinAnchors.ts:91 (joinSubpathEnds)      |     2 |     3 | medium   |
| D3  | Joining an empty subpath throws                                                                   | packages/geom/src/paths/joinAnchors.ts:79 (joinSubpathEnds)      |     2 |     4 | low      |
| D4  | Extrema insertion skips a closed one-anchor cubic loop                                            | packages/geom/src/paths/extremaAnchors.ts:45 (addExtremaAnchors) |     2 |     2 | medium   |
| D5  | The cubic fit checker can reject a run that lies exactly on the cubic                             | packages/geom/src/paths/fitHandles.ts:133 (worstFromPolyline)    |     2 |     4 | medium   |
| D6  | A greedy split can lose the tangent at the new join                                               | packages/geom/src/paths/fitRun.ts:54 (fitGreedy)                 |     2 |     1 | medium   |
| D7  | Oppositely wound disjoint shapes cancel where their growth meets                                  | packages/geom/src/paths/growRegion.ts:71 (growRegion)            |     2 |     4 | high     |
| D8  | A curved hole can reopen after growth passes its center                                           | packages/geom/src/paths/growRegion.ts:272 (offsetSeg)            |     2 |     1 | medium   |
| D9  | The brush cannot grab the body of a closed one-anchor loop                                        | packages/geom/src/paths/kneadPath.ts:77 (refine)                 |     2 |     3 | medium   |
| D10 | Extrema insertion adds an anchor where a coordinate stalls without turning                        | packages/geom/src/paths/extremaAnchors.ts:24 (segmentExtremaTs)  |     2 |     4 | low      |
| D11 | Round joins can exceed the requested growth tolerance                                             | packages/geom/src/paths/growRegion.ts:240 (arc)                  |     2 |     3 | medium   |
| D12 | A shallow curve can enter the brush while its chord misses                                        | packages/geom/src/paths/kneadPath.ts:112 (cubicUnder)            |     2 |     4 | medium   |
| D13 | Fairing can change a handle's direction while changing its length                                 | packages/geom/src/paths/fairing.ts:97 (fairOne)                  |     2 |     4 | low      |
| D14 | Merging coincident ends can bend an existing straight segment.                                    | packages/geom/src/paths/joinAnchors.ts:99 (joinSubpathEnds)      |     3 |     2 | medium   |
| D15 | Add Extrema marks a cusp anchor as smooth even though its handles collapse.                       | packages/geom/src/paths/extremaAnchors.ts:54 (addExtremaAnchors) |     3 |     1 | low      |
| D16 | Fitting a near-complete circular turn changes the requested endpoint tangents.                    | packages/geom/src/paths/eulerSpiral.ts:65 (fitEulerSegment)      |     3 |     2 | low      |
| D17 | Retracting a small nonzero handle can silently discard the edit.                                  | packages/geom/src/paths/handleEdits.ts:19 (retractHandles)       |     3 |     2 | low      |
| D18 | Growing a self-crossing contour can shrink one of its filled lobes.                               | packages/geom/src/paths/growRegion.ts:50 (growRegion)            |     3 |     1 | medium   |
| D19 | Joining a two-anchor run back onto itself leaves two coincident anchors.                          | packages/geom/src/paths/joinAnchors.ts:84 (joinSubpathEnds)      |     4 |     1 | low      |
| D20 | Small miter offsets skew the straight sides of a square.                                          | packages/geom/src/paths/growRegion.ts:117 (joinPieces)           |     4 |     2 | medium   |
| D21 | Growing two exactly canceling contours creates a filled region.                                   | packages/geom/src/paths/growRegion.ts:71 (growRegion)            |     4 |     1 | low      |
| D22 | Subdividing a spiral changes its arc length                                                       | packages/geom/src/paths/eulerSpiral.ts:238 (subEulerSegment)     |     5 |     1 | low      |
| D23 | A rejected prefix can hide a longer prefix that already fits                                      | packages/geom/src/paths/fitRun.ts:55 (fitGreedy)                 |     5 |     1 | low      |
| D24 | Refit shortcuts discard the requested endpoint tangents                                           | packages/geom/src/paths/fitRun.ts:72 (fitOne)                    |     5 |     1 | medium   |
| D25 | Growth leaves an internal turnaround without an outward cap                                       | packages/geom/src/paths/growRegion.ts:293 (offsetSeg)            |     5 |     1 | medium   |
| D26 | A short nonzero end handle can turn a tangent join by 90 degrees                                  | packages/geom/src/paths/joinAnchors.ts:159 (unit)                |     5 |     1 | low      |
| D27 | A grazing knead dab can finish refinement with no anchor under the brush                          | packages/geom/src/paths/kneadPath.ts:78 (refine)                 |     5 |     1 | low      |
| D28 | nearestOpenEnds ignores lone anchors that subpathEndAt and joinSubpathEnds treat as joinable ends | packages/geom/src/paths/joinAnchors.ts:139 (nearestOpenEnds)     |     – |     0 | low      |
