# apps.site.demos.part2_1: saturation

Repeated blind reviews of the area `apps.site.demos.part2_1` (29 files, 2076 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.4%). The next defect should cost about $1.74. `skulkr scour report apps.site.demos.part2_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.69 |    $0.42 |     2.8 |
|   2 | claude |        4 |   3 |        7 |   5 |   2 |       10.1 |    3.1 |    30.9% | $0.82 |    $0.36 |     2.2 |
|   3 | claude |        3 |   1 |        8 |   5 |   2 |       12.2 |    4.2 |    29.8% | $1.05 |    $0.44 |     2.9 |
|   4 | claude |        6 |   2 |       10 |   6 |   1 |       15.6 |    5.6 |    30.0% | $0.77 |    $0.43 |     2.1 |
|   5 | claude |        4 |   2 |       12 |   8 |   0 |       34.4 |   22.4 |    36.4% | $1.39 |    $0.48 |     3.4 |
|   6 | claude |        3 |   0 |       12 |   8 |   0 |       35.3 |   23.3 |    32.0% | $1.19 |    $0.58 |     3.1 |
|   7 | claude |        4 |   0 |       12 |   7 |   1 |       21.0 |    9.0 |    23.0% | $0.86 |    $0.65 |     2.2 |
|   8 | claude |        2 |   0 |       12 |   7 |   1 |       21.2 |    9.2 |    21.7% | $0.97 |    $0.73 |     2.8 |
|   9 | claude |        3 |   0 |       12 |   7 |   1 |       21.3 |    9.3 |    19.9% | $1.34 |    $0.84 |     3.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         9 |       12 |       21.3 |    9.3 |    19.9% |       – |
| all sources | Chao2     |        10 |       12 |       21.4 |    9.4 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                                                           | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A slower earlier export finishing after a later one overwrites the download slot with the stale file                                   | apps/site/demos/ExportDemo.tsx:52                                                               |     1 |      4 | low      |
| D2  | The curve plot clamps every easing to 0–1, so the overshoot on the Back and Elastic curves is cut flat                                 | apps/site/demos/EasingsDemo.tsx:92 (trackLayer draw)                                            |     1 |      1 | low      |
| D3  | A failed export leaves the previous export's download link showing beside the new error                                                | apps/site/demos/ExportDemo.tsx:48 (run)                                                         |     1 |      9 | medium   |
| D4  | The Back and Elastic markers overshoot past the track ends, off the canvas and over the lane labels                                    | apps/site/demos/EasingsDemo.tsx:58 (play)                                                       |     1 |      1 | low      |
| D5  | Every threshold step or edit starts a full page export that is never canceled, so stale exports pile up                                | apps/site/demos/DitherDemo.tsx:150 (DitherDemo, export effect)                                  |     2 |      1 | medium   |
| D6  | The exported canvas keeps the CSS size set from devicePixelRatio at export time, so a browser zoom breaks the one-to-one pixel mapping | apps/site/demos/DitherDemo.tsx:160 (DitherDemo, export effect)                                  |     2 |      6 | low      |
| D7  | A failed export leaves a blank white box at the previous export's size                                                                 | apps/site/demos/DitherDemo.tsx:166 (DitherDemo, export effect .catch)                           |     2 |      6 | low      |
| D8  | The threshold readout's `min-width: 3ch` has no effect, so the readout still changes width as the value changes                        | apps/site/demos/DitherDemo.module.css:30 (.readout), used at apps/site/demos/DitherDemo.tsx:216 |     3 |      2 | low      |
| D9  | The "+" overlay can insert a duplicate edge when the diagram data has changed since the render                                         | apps/site/demos/DiagramOverlaysDemo.tsx:16 (insertOn), :66 (overlay onClick)                    |     4 |      1 | low      |
| D10 | Scrubbing writes radius values that are off the Radius slider's step                                                                   | apps/site/demos/DrapeLabDemo.tsx:16 (scrubbedRadius)                                            |     4 |      1 | low      |
| D11 | Visiting the Screen grid permanently fattens the snapped marks in DitherDemo                                                           | apps/site/demos/DitherDemo.tsx:105 (pickGrid), SCREEN_GRID at :68                               |     5 |      1 | medium   |
| D12 | EditingDemo's description of `arrange` omits swap                                                                                      | apps/site/demos/EditingDemo.tsx:27 (PARTS.arrange)                                              |     5 |      1 | low      |
