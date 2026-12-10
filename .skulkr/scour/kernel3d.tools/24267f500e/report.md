# kernel3d.tools: saturation

Repeated blind reviews of the area `kernel3d.tools` (6 files, 898 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report kernel3d.tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.02 |    $0.02 |     0.2 |
|   2 | codex  |        8 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.24 |    $0.03 |     1.6 |
|   3 | codex  |        9 |   4 |       12 |   7 |   4 |       16.1 |    4.1 |    24.7% | $0.35 |    $0.05 |     2.3 |
|   4 | codex  |        8 |   1 |       13 |   6 |   2 |       19.8 |    6.8 |    18.9% | $0.27 |    $0.07 |     1.9 |
|   5 | codex  |        6 |   0 |       13 |   6 |   0 |       25.0 |   12.0 |    17.0% | $0.21 |    $0.08 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       13 |       25.5 |   12.5 |    17.4% |       – |
| all sources | Chao2     |         6 |       13 |        5.0 |   12.5 |    17.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | After an axis projection miss, the returned outcome can still report a held snap and show stale marks after the live readout clears. | packages/kernel3d/src/snap/session3d.ts (unsnapped in createSession3d) |     1 |     5 | low      |
| D2  | World-radius culling drops targets within the screen-space snap radius.                                                              | packages/kernel3d/src/snap/session3d.ts:206 (worldPerPx)               |     2 |     4 | medium   |
| D3  | A finite grid pitch can produce a non-finite grid line.                                                                              | packages/kernel3d/src/snap/sources.ts:176 (groundGridSource)           |     2 |     3 | low      |
| D4  | Constrained snapping searches for candidates around the raw pointer instead of the constrained landing point.                        | packages/kernel3d/src/snap/session3d.ts:182 (candidatesOf)             |     2 |     4 | medium   |
| D5  | A depth-axis drag can freeze even when the axis is visible off center.                                                               | packages/kernel3d/src/snap/session3d.ts:172 (facingAlong)              |     2 |     1 | medium   |
| D6  | A zero world-up vector disables snap casts even though the camera remains usable.                                                    | packages/kernel3d/src/snap/session3d.ts:57 (createSession3d)           |     2 |     1 | low      |
| D7  | Dolly misplaces an already view-local anchor by subtracting the pane origin.                                                         | packages/kernel3d/src/tools.ts:176 (cameraDollyAction)                 |     2 |     3 | medium   |
| D8  | Descendant traversal can throw on a wide group.                                                                                      | packages/kernel3d/src/world.ts:107 (withDescendants)                   |     2 |     4 | low      |
| D9  | An axis drag can move off-axis before its first successful cast.                                                                     | packages/kernel3d/src/snap/session3d.ts:65 (createSession3d)           |     3 |     1 | medium   |
| D10 | Wheel dolly drops samples when camera writes are batched.                                                                            | packages/kernel3d/src/tools.ts:177 (cameraDollyAction)                 |     3 |     1 | medium   |
| D11 | An orbit drops part of the drag when an earlier camera write becomes visible.                                                        | packages/kernel3d/src/tools.ts:63 (cameraStepper)                      |     3 |     3 | medium   |
| D12 | Orbit and pan ignore movement delivered with pointer release.                                                                        | packages/kernel3d/src/tools.ts:87 (dragCamera)                         |     3 |     1 | low      |
| D13 | The same grid line has different coordinates depending on the approach.                                                              | packages/kernel3d/src/snap/sources.ts:182 (groundGridSource)           |     4 |     1 | low      |
