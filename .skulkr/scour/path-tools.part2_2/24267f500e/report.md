# path-tools.part2_2: saturation

Repeated blind reviews of the area `path-tools.part2_2` (18 files, 1555 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D15 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr scour report path-tools.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.23 |    $0.23 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.49 |    $0.07 |     1.8 |
|   3 | codex  |        7 |   2 |       12 |   7 |   5 |       15.3 |    3.3 |    24.0% | $0.51 |    $0.10 |     1.9 |
|   4 | codex  |        6 |   1 |       13 |   7 |   2 |       22.2 |    9.2 |    25.6% | $0.51 |    $0.14 |     1.7 |
|   5 | codex  |        5 |   5 |       18 |  12 |   2 |       46.8 |   28.8 |    39.6% | $0.50 |    $0.13 |     2.1 |
|   6 | codex  |        6 |   3 |       21 |  12 |   5 |       33.0 |   12.0 |    30.3% | $0.50 |    $0.13 |     2.0 |
|   7 | codex  |        3 |   1 |       22 |  13 |   3 |       46.1 |   24.1 |    32.6% | $0.43 |    $0.14 |     1.9 |
|   8 | codex  |        5 |   2 |       24 |  15 |   2 |       73.2 |   49.2 |    34.4% | $0.40 |    $0.15 |     1.8 |
|   9 | codex  |        3 |   1 |       25 |  16 |   2 |       81.9 |   56.9 |    34.5% | $0.48 |    $0.16 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       40.8 |   28.8 |    38.5% |       – |
| all sources | Chao2     |        10 |       26 |        9.0 |   65.0 |    36.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                           | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Shape Builder commit accepts fractional face indices and throws in merge mode on the undefined cut lookup                                                                  | packages/path-tools/src/shapeBuilder/shapeBuilder.ts:66                         |     – |     0 | low      |
| D2  | Retargeting an effect leaves the old path's foundHidden entry at the replaced dependency index, so release can leave a replacement that was visible hidden in the document | packages/path-tools/src/pathEffects/retarget.ts:64 (takenOps)                   |     1 |     1 | medium   |
| D3  | Releasing nested selected effects gives different results depending on selection order                                                                                     | packages/path-tools/src/pathEffects/retarget.ts:101 (releasePathEffectAction)   |     2 |     3 | medium   |
| D4  | Undoing a retarget can lose the old path's preexisting hidden status                                                                                                       | packages/path-tools/src/pathEffects/retarget.ts:66 (setEffectPathAction)        |     2 |     1 | medium   |
| D5  | Poise rescales handles by the wrong amount after an off-center grab                                                                                                        | packages/path-tools/src/poise/poiseHandles.ts:106 (poiseHandlesAction)          |     2 |     3 | medium   |
| D6  | A resized poise grip keeps the anchor hit radius                                                                                                                           | packages/path-tools/src/poise/poiseMarks.ts:64 (createPoiseExtension)           |     2 |     3 | low      |
| D7  | Reach redraws the extension after finding the crossing                                                                                                                     | packages/path-tools/src/reach/reachToMeet.ts:99 (extendEnds)                    |     2 |     1 | medium   |
| D8  | Reach skips the hidden guide of an effect in path edit                                                                                                                     | packages/path-tools/src/reach/reachToMeet.ts:118 (planExtend)                   |     2 |     1 | medium   |
| D9  | Reach can grab a stroke outside its configured screen radius                                                                                                               | packages/path-tools/src/reach/reachToMeet.ts:65 (endNearPress)                  |     2 |     2 | medium   |
| D10 | Sand omits the last span to the release point                                                                                                                              | packages/path-tools/src/sand/sand.ts:129 (sandAction)                           |     2 |     2 | medium   |
| D11 | Resampling can leave stroke widths attached to the wrong positions                                                                                                         | packages/path-tools/src/resample/resample.ts:70 (resamplePathAction)            |     2 |     3 | medium   |
| D12 | Changing only Sand tolerance can also change which anchors the brush touched                                                                                               | packages/path-tools/src/sand/sand.ts:136 (sandAction)                           |     3 |     1 | medium   |
| D13 | The settings form shows distance spacing for a tween that uses count spacing                                                                                               | packages/path-tools/src/pathEffects/settingsForm.ts:61 (readPathEffectSettings) |     3 |     1 | low      |
| D14 | Reach can extend an unrelated subpath of a compound stroke                                                                                                                 | packages/path-tools/src/reach/reachToMeet.ts:65 (endNearPress)                  |     4 |     1 | medium   |
| D15 | Releasing an effect can delete its own source when a dependent also hides it                                                                                               | packages/path-tools/src/pathEffects/retarget.ts:106 (releasePathEffectAction)   |     5 |     5 | high     |
| D16 | Set Spine accepts a path with no measurable length and blanks the tween                                                                                                    | packages/path-tools/src/pathEffects/spine.ts:37 (spineTarget)                   |     5 |     1 | medium   |
| D17 | A closed subpath can prevent Reach from finding a nearby open subpath                                                                                                      | packages/path-tools/src/reach/reachToMeet.ts:71 (endNearPress)                  |     5 |     5 | medium   |
| D18 | Explicitly specifying the default poise grip radius changes hit testing                                                                                                    | packages/path-tools/src/poise/poiseMarks.ts:67 (createPoiseExtension)           |     5 |     1 | low      |
| D19 | Sand treats an explicit replay radius as variable if it matches the last sample                                                                                            | packages/path-tools/src/sand/sand.ts:138 (sandAction replay)                    |     5 |     3 | medium   |
| D20 | Reach can extend the farther endpoint of a compound path                                                                                                                   | packages/path-tools/src/reach/reachToMeet.ts:80 (endNearPress)                  |     6 |     1 | medium   |
| D21 | Poise projects drags in world units, giving wrong handle changes under an anisotropic view                                                                                 | packages/path-tools/src/poise/poiseHandles.ts:107 (poiseHandlesAction)          |     6 |     1 | low      |
| D22 | Resample can discard a shape generator even when every anchor stays put                                                                                                    | packages/path-tools/src/resample/resample.ts:71 (resamplePathAction)            |     6 |     1 | medium   |
| D23 | Resample's anchor count field promises an exact result even when corners force a higher count                                                                              | packages/path-tools/src/resample/resample.ts:31 (RESAMPLE_PARAMS)               |     7 |     1 | low      |
| D24 | Reverse Path enables a command its optional adapter cannot commit                                                                                                          | packages/path-tools/src/pathStructure/pathStructure.ts:123 (reversePathAction)  |     8 |     1 | medium   |
| D25 | The path property assertion accepts a repeated close command                                                                                                               | packages/path-tools/src/pbt.fixture.ts:62 (checkPath)                           |     8 |     1 | low      |
| D26 | Poise commits the last move even when a length lock is active at release                                                                                                   | packages/path-tools/src/poise/poiseHandles.ts:113 (poiseHandlesAction)          |     9 |     1 | low      |
