# path-tools.part2_2: saturation

Repeated blind reviews of the area `path-tools.part2_2` (19 files, 1555 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report path-tools.part2_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       26.8 |   12.8 |    29.6% |       – |
| all sources | Chao2     |         5 |       14 |        4.0 |   12.8 |    29.6% |       – |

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
