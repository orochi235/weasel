# ui.components.TokenPanel_1: saturation

Repeated blind reviews of the area `ui.components.TokenPanel_1` (4 files, 751 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.84, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report ui.components.TokenPanel_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.33 |    $0.02 |     2.6 |
|   3 | codex  |       10 |   2 |       16 |   8 |   7 |       19.0 |    3.0 |    17.1% | $0.26 |    $0.04 |     2.3 |
|   4 | codex  |       12 |   5 |       21 |  11 |   5 |       30.1 |    9.1 |    22.8% | $0.23 |    $0.04 |     1.5 |
|   5 | codex  |        8 |   0 |       21 |   9 |   5 |       27.5 |    6.5 |    15.7% | $0.21 |    $0.05 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       21 |       27.5 |    6.5 |    15.7% |       – |
| all sources | Chao2     |         5 |       21 |        5.0 |    6.5 |    15.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The scale domain can expand during a drag, shifting the thumb and value mapping under the pointer despite the captured range. | packages/ui/src/components/TokenPanel/Scale.tsx:126–129                         |     1 |     5 | medium   |
| D2  | Dragging an overridden generated step rewrites the scale and replaces other overrides.                                        | packages/ui/src/components/TokenPanel/Scale.tsx:164 (ScaleSlider)               |     2 |     2 | medium   |
| D3  | Canceling a factor drag leaves generated overrides behind.                                                                    | packages/ui/src/components/TokenPanel/Scale.tsx:176 (ScaleSlider)               |     2 |     4 | medium   |
| D4  | Pointer previews create committed history entries even when the drag is canceled.                                             | packages/ui/src/components/TokenPanel/Scale.tsx:205 (ScaleSlider)               |     2 |     1 | medium   |
| D5  | Blur cancellation leaves the old slider range held.                                                                           | packages/ui/src/components/TokenPanel/Scale.tsx:131 (ScaleSlider)               |     2 |     3 | medium   |
| D6  | A second finger can discard the active drag's rollback state.                                                                 | packages/ui/src/components/TokenPanel/Scale.tsx:186 (ScaleSlider)               |     2 |     4 | medium   |
| D7  | A drag rewrites an untouched step if it changes after pointerdown.                                                            | packages/ui/src/components/TokenPanel/Scale.tsx:157 (ScaleSlider)               |     2 |     1 | medium   |
| D8  | Switching the rule with a filtered list fits hidden steps to the base.                                                        | packages/ui/src/components/TokenPanel/Scale.tsx:253 (Scale)                     |     2 |     3 | medium   |
| D9  | A slider key step can round back to the same factor indefinitely.                                                             | packages/ui/src/components/TokenPanel/Scale.tsx:161 (ScaleSlider)               |     2 |     4 | medium   |
| D10 | The scale slider displays unreachable values below its smallest writable increment.                                           | packages/ui/src/components/TokenPanel/Scale.tsx:122 (ScaleSlider)               |     2 |     2 | low      |
| D11 | Equivalent CSS unit spellings suppress the scale slider.                                                                      | packages/ui/src/components/TokenPanel/Scale.tsx:231 (Scale)                     |     2 |     1 | low      |
| D12 | Rule fields truncate ordinary decimal values at their default width.                                                          | packages/ui/src/components/TokenPanel/TokenPanel.module.css:250 (.rule .number) |     2 |     3 | medium   |
| D13 | An edit to a visibly different numeric value can be rejected.                                                                 | packages/ui/src/components/TokenPanel/TokenControl.tsx:42 (TokenControl)        |     2 |     2 | low      |
| D14 | Dragging back to the original amount leaves a redundant override.                                                             | packages/ui/src/components/TokenPanel/Scale.tsx:206 (ScaleSlider)               |     2 |     2 | medium   |
| D15 | Pressing ArrowDown can increase a small positive scale value.                                                                 | packages/ui/src/components/TokenPanel/Scale.tsx:196 (ScaleSlider)               |     3 |     2 | low      |
| D16 | A scalar text input loses focus as soon as its draft looks numeric.                                                           | packages/ui/src/components/TokenPanel/TokenControl.tsx:30 (TokenControl)        |     3 |     1 | medium   |
| D17 | A recovered pointer release leaves the slider range pinned.                                                                   | packages/ui/src/components/TokenPanel/Scale.tsx:132 (ScaleSlider)               |     4 |     1 | medium   |
| D18 | Reordering tokens during a drag can cause the slider to edit the wrong token.                                                 | packages/ui/src/components/TokenPanel/Scale.tsx:155 (ScaleSlider)               |     4 |     1 | medium   |
| D19 | Numeric text that overflows replaces the editable token with infinity.                                                        | packages/ui/src/components/TokenPanel/TokenControl.tsx:32 (TokenControl)        |     4 |     1 | low      |
| D20 | A group lead masks the row color that indicates an override or unset state.                                                   | packages/ui/src/components/TokenPanel/TokenPanel.module.css:67 (.lead)          |     4 |     1 | low      |
| D21 | Pressing an arrow key during a drag clears the drag’s undo snapshot.                                                          | packages/ui/src/components/TokenPanel/Scale.tsx:206 (ScaleSlider)               |     4 |     1 | medium   |
