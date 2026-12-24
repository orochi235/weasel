# apps.site.demos_9: saturation

Repeated blind reviews of the area `apps.site.demos_9` (11 files, 917 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.27. `skulkr scour report apps.site.demos_9` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.15 |    $0.15 |     0.2 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.28 |     0.1 |
|   3 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.42 |     0.1 |
|   4 | codex  |        4 |   4 |        5 |   4 |   0 |        9.5 |    4.5 |    46.8% | $0.32 |    $0.15 |     1.1 |
|   5 | codex  |        9 |   5 |       10 |   5 |   4 |       12.5 |    2.5 |    22.3% | $0.35 |    $0.11 |     1.4 |
|   6 | codex  |        7 |   2 |       12 |   5 |   3 |       15.5 |    3.5 |    17.5% | $0.34 |    $0.12 |     1.3 |
|   7 | codex  |        7 |   0 |       12 |   4 |   1 |       14.6 |    2.6 |    12.3% | $0.33 |    $0.15 |     1.2 |
|   8 | codex  |        5 |   1 |       13 |   4 |   2 |       16.5 |    3.5 |    10.0% | $0.33 |    $0.16 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       15.2 |    3.2 |    10.0% |       – |
| all sources | Chao2     |         9 |       13 |        8.0 |    3.6 |    10.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                        | where                                                             | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | A rasterizer throw (e.g. WebGL2 context loss) has no rejection handler, leaving the readout stuck on "rendering…" and the output canvas empty | apps/site/demos/RenderToPixelsDemo.tsx:75                         |     1 |     3 | low      |
| D2  | Canceling a band drag leaves the canceled preview visible                                                                                     | apps/site/demos/QuantityDemo.tsx:145 (QuantityDemo)               |     4 |     5 | medium   |
| D3  | Reset leaves the rectangle's anchors closed after a selection-only interaction                                                                | apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)    |     4 |     5 | medium   |
| D4  | A failed render warmup can yield an incomplete snapshot labeled identical                                                                     | apps/site/demos/RenderToPixelsDemo.tsx:73 (RenderToPixelsDemo)    |     4 |     5 | medium   |
| D5  | Reset can restore the track without restoring its editable selection                                                                          | apps/site/demos/RepeatAlongLabDemo.tsx:63 (RepeatTrial)           |     4 |     3 | medium   |
| D6  | Reset retains selected anchor indices on the opening rectangle                                                                                | apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)    |     5 |     3 | low      |
| D7  | Opening the raster demo permanently enrolls Arial for other canvases                                                                          | apps/site/demos/RenderToPixelsDemo.tsx:20 (module initialization) |     5 |     3 | low      |
| D8  | Resample stays enabled after the user clears the path selection                                                                               | apps/site/demos/ResampleLabDemo.tsx:35 (ResampleTrial)            |     5 |     2 | low      |
| D9  | Registry table forces page-wide horizontal scrolling on phones                                                                                | apps/site/demos/RegistryDemo.module.css:5 (.demo)                 |     5 |     2 | low      |
| D10 | Visibility demo pushes counters offscreen on narrow phones                                                                                    | apps/site/demos/ReactDemo.module.css:5 (.demo)                    |     5 |     1 | low      |
| D11 | The exactness probe accepts a rounded integer                                                                                                 | apps/site/demos/QuantityDemo.tsx:63 (PROPERTIES)                  |     6 |     1 | low      |
| D12 | Double-clicking a different rectangle can leave it outside path edit                                                                          | apps/site/demos/RectPathEditLabDemo.tsx:98 (RectPathEditTrial)    |     6 |     1 | medium   |
| D13 | Done is disabled when path editing opens on an unselected rectangle                                                                           | apps/site/demos/RectPathEditLabDemo.tsx:59 (Panel)                |     8 |     1 | medium   |
