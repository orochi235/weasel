# geom.paths.fairing: saturation

Repeated blind reviews of the area `geom.paths.fairing` (10 files, 1499 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D34 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report geom.paths.fairing` rewrites this file from the ledger.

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
|   6 | codex  |        9 |   9 |       36 |  21 |   6 |       66.6 |   30.6 |    28.6% | $0.44 |    $0.04 |     2.6 |
|   7 | codex  |        5 |   2 |       38 |  20 |   9 |       57.0 |   19.0 |    24.5% | $0.40 |    $0.05 |     2.1 |
|   8 | codex  |        4 |   2 |       40 |  21 |   9 |       61.4 |   21.4 |    24.9% | $0.36 |    $0.06 |     1.9 |
|   9 | codex  |        3 |   1 |       41 |  22 |   8 |       67.9 |   26.9 |    25.9% | $0.41 |    $0.07 |     2.3 |
|  10 | codex  |        7 |   5 |       46 |  26 |   9 |       79.8 |   33.8 |    28.4% | $0.36 |    $0.07 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       45.1 |   26.1 |    45.2% |       – |
| all sources | Chao2     |        15 |       47 |       10.0 |   37.8 |    30.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Fair Anchors can discard visible handle adjustments on paths far from the world origin.             | packages/geom/src/paths/fairing.ts (movedFar)                    |     1 |     2 | medium   |
| D2  | A straight join can curve using handles from deleted segments                                       | packages/geom/src/paths/joinAnchors.ts:91 (joinSubpathEnds)      |     2 |     3 | medium   |
| D3  | Joining an empty subpath throws                                                                     | packages/geom/src/paths/joinAnchors.ts:79 (joinSubpathEnds)      |     2 |     4 | low      |
| D4  | Extrema insertion skips a closed one-anchor cubic loop                                              | packages/geom/src/paths/extremaAnchors.ts:45 (addExtremaAnchors) |     2 |     2 | medium   |
| D5  | The cubic fit checker can reject a run that lies exactly on the cubic                               | packages/geom/src/paths/fitHandles.ts:133 (worstFromPolyline)    |     2 |     4 | medium   |
| D6  | A greedy split can lose the tangent at the new join                                                 | packages/geom/src/paths/fitRun.ts:54 (fitGreedy)                 |     2 |     1 | medium   |
| D7  | Oppositely wound disjoint shapes cancel where their growth meets                                    | packages/geom/src/paths/growRegion.ts:71 (growRegion)            |     2 |     4 | high     |
| D8  | A curved hole can reopen after growth passes its center                                             | packages/geom/src/paths/growRegion.ts:272 (offsetSeg)            |     2 |     1 | medium   |
| D9  | The brush cannot grab the body of a closed one-anchor loop                                          | packages/geom/src/paths/kneadPath.ts:77 (refine)                 |     2 |     3 | medium   |
| D10 | Extrema insertion adds an anchor where a coordinate stalls without turning                          | packages/geom/src/paths/extremaAnchors.ts:24 (segmentExtremaTs)  |     2 |     4 | low      |
| D11 | Round joins can exceed the requested growth tolerance                                               | packages/geom/src/paths/growRegion.ts:240 (arc)                  |     2 |     3 | medium   |
| D12 | A shallow curve can enter the brush while its chord misses                                          | packages/geom/src/paths/kneadPath.ts:112 (cubicUnder)            |     2 |     4 | medium   |
| D13 | Fairing can change a handle's direction while changing its length                                   | packages/geom/src/paths/fairing.ts:97 (fairOne)                  |     2 |     4 | low      |
| D14 | Merging coincident ends can bend an existing straight segment.                                      | packages/geom/src/paths/joinAnchors.ts:99 (joinSubpathEnds)      |     3 |     2 | medium   |
| D15 | Add Extrema marks a cusp anchor as smooth even though its handles collapse.                         | packages/geom/src/paths/extremaAnchors.ts:54 (addExtremaAnchors) |     3 |     1 | low      |
| D16 | Fitting a near-complete circular turn changes the requested endpoint tangents.                      | packages/geom/src/paths/eulerSpiral.ts:65 (fitEulerSegment)      |     3 |     2 | low      |
| D17 | Retracting a small nonzero handle can silently discard the edit.                                    | packages/geom/src/paths/handleEdits.ts:19 (retractHandles)       |     3 |     2 | low      |
| D18 | Growing a self-crossing contour can shrink one of its filled lobes.                                 | packages/geom/src/paths/growRegion.ts:50 (growRegion)            |     3 |     1 | medium   |
| D19 | Joining a two-anchor run back onto itself leaves two coincident anchors.                            | packages/geom/src/paths/joinAnchors.ts:84 (joinSubpathEnds)      |     4 |     1 | low      |
| D20 | Small miter offsets skew the straight sides of a square.                                            | packages/geom/src/paths/growRegion.ts:117 (joinPieces)           |     4 |     2 | medium   |
| D21 | Growing two exactly canceling contours creates a filled region.                                     | packages/geom/src/paths/growRegion.ts:71 (growRegion)            |     4 |     1 | low      |
| D22 | Subdividing a spiral changes its arc length                                                         | packages/geom/src/paths/eulerSpiral.ts:238 (subEulerSegment)     |     5 |     1 | low      |
| D23 | A rejected prefix can hide a longer prefix that already fits                                        | packages/geom/src/paths/fitRun.ts:55 (fitGreedy)                 |     5 |     1 | low      |
| D24 | Refit shortcuts discard the requested endpoint tangents                                             | packages/geom/src/paths/fitRun.ts:72 (fitOne)                    |     5 |     1 | medium   |
| D25 | Growth leaves an internal turnaround without an outward cap                                         | packages/geom/src/paths/growRegion.ts:293 (offsetSeg)            |     5 |     1 | medium   |
| D26 | A short nonzero end handle can turn a tangent join by 90 degrees                                    | packages/geom/src/paths/joinAnchors.ts:159 (unit)                |     5 |     1 | low      |
| D27 | A grazing knead dab can finish refinement with no anchor under the brush                            | packages/geom/src/paths/kneadPath.ts:78 (refine)                 |     5 |     1 | low      |
| D28 | nearestOpenEnds ignores lone anchors that subpathEndAt and joinSubpathEnds treat as joinable ends   | packages/geom/src/paths/joinAnchors.ts:139 (nearestOpenEnds)     |     – |     0 | low      |
| D29 | roundRectPath returns NaN coordinates for a NaN radius instead of a plain rectangle or a RangeError | packages/geom/src/paths/markers.ts:63 (roundRectPath)            |     – |     0 | low      |
| D30 | roundRectPath still emits zero-length straight edges when the radius is just short of a pill        | packages/geom/src/paths/markers.ts:80 (roundRectPath)            |     – |     0 | low      |
| D31 | roundRectPath writes duplicate consecutive points when the radius is half a side (pill shapes)      | packages/geom/src/paths/markers.ts:79 (roundRectPath)            |     – |     0 | low      |
| D32 | An internal contour can add a miter spike outside the original region's grown outline               | packages/geom/src/paths/growRegion.ts:74 (growRegion)            |     6 |     3 | medium   |
| D33 | Full-length shared edges bypass the pre-growth merge                                                | packages/geom/src/paths/growRegion.ts:101 (crossOrOverlap)       |     6 |     2 | medium   |
| D34 | Two-point fallback pieces can exceed the fitting tolerance by more than an order of magnitude       | packages/geom/src/paths/fitRun.ts:92 (fitOne)                    |     6 |     5 | medium   |
| D35 | Close but distinct axis turns can require two Add Extrema invocations                               | packages/geom/src/paths/extremaAnchors.ts:37 (segmentExtremaTs)  |     6 |     1 | low      |
| D36 | Kneading a straight edge moves points outside the brush                                             | packages/geom/src/paths/kneadPath.ts:79 (refine)                 |     6 |     1 | medium   |
| D37 | A retracted cubic handle can hide an offset error larger than the tolerance                         | packages/geom/src/paths/growOffset.ts:83 (offsetSeg)             |     6 |     1 | medium   |
| D38 | A duplicate endpoint makes a curved join lose the path's heading                                    | packages/geom/src/paths/joinAnchors.ts:175 (headingAtLast)       |     6 |     1 | low      |
| D39 | A small circular hole can reopen when growth is below the curve tolerance                           | packages/geom/src/paths/growRegion.ts:287 (collapsed)            |     6 |     2 | medium   |
| D40 | Placing a near-full-turn spiral can leave its evaluated endpoint at the start                       | packages/geom/src/paths/eulerSpiral.ts:95 (placeEulerSegment)    |     6 |     1 | low      |
| D41 | Normalizing an exterior winding can turn a redundant contour into a hole                            | packages/geom/src/paths/growRegion.ts:79 (growRegion)            |     7 |     2 | medium   |
| D42 | A short handle can make the grown outline spike hundreds of units                                   | packages/geom/src/paths/growOffset.ts:83 (offsetSeg)             |     7 |     1 | medium   |
| D43 | The fit distance check rejects nearby runs that double back                                         | packages/geom/src/paths/fitHandles.ts:134 (worstFromPolyline)    |     8 |     1 | medium   |
| D44 | Retraction reports no change when it converts a cubic to a line                                     | packages/geom/src/paths/handleEdits.ts:19 (retractHandles)       |     8 |     1 | low      |
| D45 | The Euler fitter can return a tangent nearly opposite the requested one                             | packages/geom/src/paths/eulerSpiral.ts:64 (fitEulerSegment)      |     9 |     1 | low      |
| D46 | Refitting a straight run that backtracks on itself deletes the reversal                             | packages/geom/src/paths/fitRun.ts:95 (fitOne)                    |    10 |     1 | medium   |
| D47 | Inside offsets flatten a backward tangent into a stationary endpoint                                | packages/geom/src/paths/growOffset.ts:64 (offsetSeg)             |    10 |     1 | low      |
| D48 | Fairing discards representable handle changes on a wide path                                        | packages/geom/src/paths/fairing.ts:65 (movedFar)                 |    10 |     1 | low      |
| D49 | Joining coincident ends can discard the only corner shape                                           | packages/geom/src/paths/joinAnchors.ts:100 (joinSubpathEnds)     |    10 |     1 | low      |
| D50 | Kneading tests the unrounded anchor path instead of the rendered outline with its corner shapes     | packages/geom/src/paths/kneadPath.ts:49 (kneadPath)              |    10 |     1 | medium   |
