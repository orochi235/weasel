# ui-input: saturation

Repeated blind reviews of the area `ui-input` (25 files, 1779 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D6 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.26. `skulkr scour report ui-input` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.4 |
|   2 | codex  |        2 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.15 |    $0.18 |     0.1 |
|   3 | codex  |        9 |   9 |       11 |  11 |   0 |       47.7 |   36.7 |    90.9% | $0.34 |    $0.06 |     1.5 |
|   4 | codex  |       12 |   6 |       17 |  11 |   6 |       24.6 |    7.6 |    35.1% | $0.40 |    $0.06 |     2.0 |
|   5 | codex  |        7 |   1 |       18 |  10 |   4 |       28.0 |   10.0 |    27.8% | $0.32 |    $0.08 |     1.1 |
|   6 | codex  |        6 |   1 |       19 |  10 |   4 |       29.4 |   10.4 |    23.9% | $0.33 |    $0.09 |     1.1 |
|   7 | codex  |        8 |   1 |       20 |   9 |   4 |       28.7 |    8.7 |    17.8% | $0.33 |    $0.10 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         7 |       20 |        7.0 |    8.7 |    17.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                  | where                                                             | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | A finite sweep walk emits Infinity as an interior sample because span * index overflows before dividing by the interval count                                                           | packages/ui-input/src/sweep.ts:101                                |     1 |     2 | low      |
| D2  | Horizontal grid navigation (Left/Right/Home/End) follows numeric index order instead of the supplied row order                                                                          | packages/ui-input/src/grid.ts:170                                 |     1 |     1 | low      |
| D3  | Horizontal grid navigation (Left/Right/Home/End) uses the enabled array in numeric index order, so focus can move to an unexpected item when rows are supplied in another reading order | packages/ui-input/src/grid.ts:170                                 |     2 |     1 | –        |
| D4  | Free slider motion can still bypass the step grid at a stop                                                                                                                             | packages/ui-input/src/slider.ts:99 (sliderAt)                     |     3 |     5 | medium   |
| D5  | A bounded keyboard step can invent a value between stops                                                                                                                                | packages/ui-input/src/slider.ts:225 (sliderKey)                   |     3 |     2 | medium   |
| D6  | A press released inside can be lost after the last move was outside                                                                                                                     | packages/ui-input/src/press.ts:28 (pressStep)                     |     3 |     5 | medium   |
| D7  | AltGr characters cannot reach row typeahead                                                                                                                                             | packages/ui-input/src/list.ts:131 (rowKey)                        |     3 |     1 | medium   |
| D8  | Cancel ignores an explicit undefined replacement for a whole value                                                                                                                      | packages/ui-input/src/controlEdits.ts:224 (openEdit)              |     3 |     5 | medium   |
| D9  | Value-backed selection edits keep the abandoned selection after revert                                                                                                                  | packages/ui-input/src/selection.ts:130 (createSelectionModel)     |     3 |     3 | medium   |
| D10 | An Alt-sweep can remember a segment reached while disabled                                                                                                                              | packages/ui-input/src/selection.ts:263 (soloSweepFrom)            |     3 |     3 | medium   |
| D11 | Repeated Greek sigma can fail to cycle matching rows                                                                                                                                    | packages/ui-input/src/typeahead.ts:61 (typeaheadStep)             |     3 |     3 | low      |
| D12 | A frame walk can emit two copies of the final frame                                                                                                                                     | packages/ui-input/src/sweep.ts:170 (framesSweep)                  |     3 |     2 | low      |
| D13 | Modified Space is consumed by an active typeahead search                                                                                                                                | packages/ui-input/src/list.ts:129 (rowKey)                        |     4 |     1 | medium   |
| D14 | Grid navigation returns a target when focus would stay put                                                                                                                              | packages/ui-input/src/grid.ts:185 (rovingGridTarget)              |     4 |     2 | low      |
| D15 | Down then Up can return to the wrong column above a stretched row                                                                                                                       | packages/ui-input/src/grid.ts:143 (itemUnder)                     |     4 |     1 | low      |
| D16 | Limiting a custom sweep can break its scrubber and labels                                                                                                                               | packages/ui-input/src/sweep.ts:183 (sweepUntil)                   |     4 |     3 | low      |
| D17 | Strict slider picking can return a stop outside its declared bounds                                                                                                                     | packages/ui-input/src/slider.ts:94 (sliderAt)                     |     4 |     1 | medium   |
| D18 | Tree arrows can move a row highlight onto an excluded child                                                                                                                             | packages/ui-input/src/list.ts:124 (rowKey)                        |     4 |     2 | medium   |
| D19 | Reverting a per-item sweep can restore a removed item's state onto its neighbor                                                                                                         | packages/ui-input/src/selection.ts:190 (createEachSelectionModel) |     5 |     1 | medium   |
| D20 | Stepped sweeps omit an aligned decimal endpoint after subtracting a nonzero start                                                                                                       | packages/ui-input/src/sweep.ts:72 (rangeSweep)                    |     6 |     1 | medium   |
| D21 | An ordered slider can move backward on a forward arrow key                                                                                                                              | packages/ui-input/src/slider.ts:229 (sliderKey)                   |     7 |     1 | medium   |
