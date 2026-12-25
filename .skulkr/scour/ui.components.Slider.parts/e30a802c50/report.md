# ui.components.Slider.parts: saturation

Repeated blind reviews of the area `ui.components.Slider.parts` (8 files, 649 lines) at the frozen commit
`e30a802c50`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report ui.components.Slider.parts` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.13 |    $1.13 |     2.7 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.71 |    $0.92 |     1.7 |
|   3 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.74 |    $1.29 |     1.7 |
|   4 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $0.65 |    $1.61 |     1.5 |
|   5 | claude |        2 |   1 |        3 |   2 |   0 |        3.8 |    0.8 |    22.2% | $1.06 |    $1.43 |     3.0 |
|   6 | codex  |        1 |   1 |        4 |   3 |   0 |        6.5 |    2.5 |    35.7% | $0.14 |    $1.11 |     0.1 |
|   7 | codex  |        2 |   2 |        6 |   5 |   0 |       14.6 |    8.6 |    51.3% | $0.32 |    $0.79 |     1.1 |
|   8 | codex  |        5 |   4 |       10 |   8 |   1 |       22.3 |   12.3 |    55.2% | $0.35 |    $0.51 |     1.4 |
|   9 | codex  |        4 |   1 |       11 |   7 |   2 |       21.9 |   10.9 |    36.3% | $0.32 |    $0.49 |     1.4 |
|  10 | codex  |        4 |   1 |       12 |   8 |   0 |       37.2 |   25.2 |    35.2% | $0.32 |    $0.48 |     1.3 |
|  11 | codex  |        5 |   1 |       13 |   8 |   1 |       25.7 |   12.7 |    28.9% | $0.34 |    $0.47 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       10 |       16.3 |    6.3 |    26.8% |       – |
| all sources    | Chao2     |        11 |       13 |       11.0 |   30.0 |    69.8% |       – |
| claude × codex | Chapman   |         – |       13 |       43.0 |   30.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                      | where                                                                                                                         | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A tagged thumb from `onAddThumb` is not untagged on the plain path, so `ordered` insertion compares against a Quantity object                                                               | packages/ui/src/components/Slider/Slider.tsx:71 (Slider, plain-path return)                                                   |     1 |      1 |     0 | low      |
| D2  | With `endless` and `keyStep`, arrow keys cannot move a thumb off an infinity stop                                                                                                           | packages/ui/src/components/Slider/Slider.tsx:79 (Slider, `keyStep` wrapper)                                                   |     2 |      4 |     0 | medium   |
| D3  | With no stops inside [min, max], an endless slider passes the consumer's out-of-range stops through raw, so SliderBody lets thumbs reach positions past max                                 | packages/ui/src/components/Slider/Slider.tsx:63 (Slider, the `stops` memo)                                                    |     5 |      1 |     0 | low      |
| D4  | Stop labels are hidden from assistive technology and the thumb's spoken value never falls back to the label of the stop it occupies, so a slider with named stops exposes only bare numbers | packages/ui/src/components/Slider/SliderMarks.tsx:54 (stop-label layer); packages/ui/src/components/Slider/SliderThumb.tsx:57 |     6 |      0 |     1 | low      |
| D5  | A strict logarithmic Slider can emit negative infinity outside a thumb's bounds                                                                                                             | packages/ui/src/components/Slider/Slider.tsx:85 (Slider)                                                                      |     7 |      0 |     5 | medium   |
| D6  | An endless logarithmic Slider gives its track painter an invalid position for negative infinity                                                                                             | packages/ui/src/components/Slider/Slider.tsx:77 (Slider)                                                                      |     7 |      0 |     4 | medium   |
| D7  | A custom key step cannot jump directly between the two infinity stops                                                                                                                       | packages/ui/src/components/Slider/Slider.tsx:86 (Slider)                                                                      |     8 |      0 |     1 | low      |
| D8  | The Slider documentation advertises a shape prop the component cannot use                                                                                                                   | packages/ui/src/components/Slider/Slider.tsx:21 (Slider)                                                                      |     8 |      0 |     2 | low      |
| D9  | Dynamic thumb bounds see the finite placeholder for infinity instead of the infinite value                                                                                                  | packages/ui/src/components/Slider/Slider.tsx:59 (Slider)                                                                      |     8 |      0 |     4 | medium   |
| D10 | Curved track hit slop still includes hidden ticks                                                                                                                                           | packages/ui/src/components/Slider/SliderBand.tsx:15 (SliderBand)                                                              |     8 |      0 |     1 | low      |
| D11 | An endless logarithmic Slider throws when its finite range collapses                                                                                                                        | packages/ui/src/components/Slider/Slider.tsx:54 (Slider)                                                                      |     9 |      0 |     1 | medium   |
| D12 | Hidden stop labels still determine the space reserved below the track                                                                                                                       | packages/ui/src/components/Slider/SliderMarks.tsx:63 (SliderStopLabels)                                                       |    10 |      0 |     1 | low      |
| D13 | An empty curved slider ignores the configured thumb size when fitting the track                                                                                                             | packages/ui/src/components/Slider/SliderBody.tsx:62 (SliderBody)                                                              |    11 |      0 |     1 | medium   |
