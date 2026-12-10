# forge.timeline: saturation

Repeated blind reviews of the area `forge.timeline` (12 files, 574 lines) at the frozen commit
`c06d1893cb`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.00. `skulkr scour report forge.timeline` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.72 |    $0.36 |     2.4 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.60 |    $0.66 |     1.8 |
|   3 | claude |        4 |   3 |        5 |   4 |   0 |        9.0 |    4.0 |    42.9% | $0.69 |    $0.40 |     1.8 |
|   4 | claude |        3 |   1 |        6 |   4 |   1 |        8.3 |    2.3 |    34.3% | $0.82 |    $0.47 |     2.0 |
|   5 | claude |        4 |   1 |        7 |   4 |   1 |        9.4 |    2.4 |    25.4% | $0.73 |    $0.51 |     2.1 |
|   6 | claude |        2 |   0 |        7 |   4 |   1 |        9.5 |    2.5 |    22.7% | $0.61 |    $0.59 |     1.8 |
|   7 | claude |        4 |   1 |        8 |   4 |   2 |       11.4 |    3.4 |    17.1% | $0.68 |    $0.60 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         7 |        8 |        7.0 |    3.4 |    17.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                                                                                                  | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | `useTimeline().setLoop` skips the loop normalization the declared timeline gets: NaN throws, 0 or negative means one pass instead of endless | packages/forge/src/timeline/context.ts:119 (useTimeline, `setLoop` action); packages/forge/src/timeline/moves.ts:46 (ownMoves.setLoop) |     1 |      7 | medium   |
| D2  | `setSpan` without `start` resets the origin to 0 instead of keeping the declared start                                                       | packages/forge/src/timeline/clockSpec.ts:27 (spanOverrideOf)                                                                           |     1 |      2 | low      |
| D3  | A hashchange seeks a trial paused at a fractional time to the URL's rounded ms                                                               | packages/forge/src/timeline/RoutePlayhead.tsx:31 (PlayheadSync fromUrl)                                                                |     3 |      1 | low      |
| D4  | A timeline function returning no spec throws in a lab but silently declares no clock in a frame or index                                     | packages/forge/src/timeline/declare.ts:13 (timelineOf), packages/forge/src/timeline/clockSpec.ts:17 (clockSpecOf)                      |     3 |      2 | low      |
| D5  | A speed set via setRate outside a transport outlives a redeclared rate                                                                       | packages/forge/src/timeline/moves.ts:29 (ownMoves speed)                                                                               |     3 |      5 | low      |
| D6  | A story's seek or setLoop marks the trial's clock as hand-worked even when it changes nothing, canceling the transport's auto-replay         | packages/forge/src/timeline/context.ts:83 (usePlayMoves, `touching`)                                                                   |     4 |      1 | medium   |
| D7  | A hash change to the same route with no `t` leaves the playhead where it was and writes the old `t` back to the URL                          | packages/forge/src/timeline/RoutePlayhead.tsx:31 (PlayheadSync fromUrl / onHashChange)                                                 |     5 |      1 | low      |
| D8  | A URL `t` still waiting for its span is dropped when the trial's clock handle is replaced                                                    | packages/forge/src/timeline/RoutePlayhead.tsx:51 (PlayheadSync effect)                                                                 |     7 |      1 | low      |
