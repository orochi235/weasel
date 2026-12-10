# ui.components.Slider.parts: saturation

Repeated blind reviews of the area `ui.components.Slider.parts` (10 files, 649 lines) at the frozen commit
`e30a802c50`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $2.23. `skulkr scour report ui.components.Slider.parts` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |        3 |        3.8 |    0.8 |    22.2% |       – |
| all sources | Chao2     |         5 |        3 |        5.0 |    0.8 |    22.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                       | first | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A tagged thumb from `onAddThumb` is not untagged on the plain path, so `ordered` insertion compares against a Quantity object                               | packages/ui/src/components/Slider/Slider.tsx:71 (Slider, plain-path return) |     1 |      1 | low      |
| D2  | With `endless` and `keyStep`, arrow keys cannot move a thumb off an infinity stop                                                                           | packages/ui/src/components/Slider/Slider.tsx:79 (Slider, `keyStep` wrapper) |     2 |      4 | medium   |
| D3  | With no stops inside [min, max], an endless slider passes the consumer's out-of-range stops through raw, so SliderBody lets thumbs reach positions past max | packages/ui/src/components/Slider/Slider.tsx:63 (Slider, the `stops` memo)  |     5 |      1 | low      |
