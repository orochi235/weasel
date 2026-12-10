# apps.site.demos_6: saturation

Repeated blind reviews of the area `apps.site.demos_6` (26 files, 1820 lines) at the frozen commit
`fb21e432a3`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.01. `skulkr scour report apps.site.demos_6` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.61 |    $1.61 |     2.9 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.55 |    $1.08 |     1.3 |
|   3 | claude |        1 |   1 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.69 |    $0.95 |     1.6 |
|   4 | claude |        0 |   0 |        3 |   3 |   0 |        5.3 |    2.3 |    75.0% | $0.37 |    $1.07 |     1.2 |
|   5 | claude |        0 |   0 |        3 |   3 |   0 |        5.4 |    2.4 |    80.0% | $0.90 |    $1.37 |     2.6 |
|   6 | claude |        1 |   1 |        4 |   4 |   0 |        9.0 |    5.0 |    88.2% | $1.03 |    $1.29 |     2.4 |
|   7 | claude |        1 |   0 |        4 |   3 |   1 |        5.3 |    1.3 |    54.0% | $1.23 |    $1.60 |     3.2 |
|   8 | codex  |        1 |   1 |        5 |   4 |   1 |        7.6 |    2.6 |    62.2% | $0.22 |    $1.32 |     0.1 |
|   9 | codex  |        1 |   1 |        6 |   5 |   1 |       10.4 |    4.4 |    68.0% | $0.14 |    $1.12 |     0.1 |
|  10 | codex  |        1 |   1 |        7 |   6 |   1 |       13.8 |    6.8 |    72.3% | $0.14 |    $0.98 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         7 |        4 |        5.3 |    1.3 |    54.0% |       – |
| codex          | Chao2     |         3 |        3 |        5.0 |    2.0 |    66.7% |       – |
| all sources    | Chao2     |        10 |        7 |       10.0 |   12.0 |    72.3% |       – |
| claude × codex | Chapman   |         – |        7 |       19.0 |   12.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                          | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Hill polygons carry duplicate anchors at both bottom corners, visible and separately draggable in path edit                                      | apps/site/demos/ParallaxDemo.tsx:96 (hill)                                                     |     1 |      1 |     0 | low      |
| D2  | PageGridDemo's paper layer paints over the scene whenever the grid is hidden                                                                     | apps/site/demos/PageGridDemo.tsx:40 (PageGridDemo)                                             |     2 |      1 |     0 | medium   |
| D3  | Print requests the USB/serial device only after awaiting a full label render, so the browser can refuse the request for lack of user activation  | apps/site/demos/PTouchLabelDemo.tsx:87 (print)                                                 |     3 |      1 |     0 | low      |
| D4  | ParallaxDemo pins the ground and anchors zoom to the stage height at mount rather than the stage's current size, so both go wrong after a resize | apps/site/demos/ParallaxDemo.tsx:24 (pinGround), apps/site/demos/ParallaxDemo.tsx:154 (zoomTo) |     6 |      2 |     0 | medium   |
| D5  | Changing the Mermaid kind shows the previous diagram or error under the new selection until the async read completes                             | apps/site/demos/MermaidKindsDemo.tsx:27                                                        |     8 |      0 |     1 | low      |
| D6  | Menu row pointer-down activates commands for any mouse button, so a secondary press toggles settings like Show grid                              | apps/site/demos/MenuDemo.tsx:80                                                                |     9 |      0 |     1 | p3       |
| D7  | A throw from documentSpecs inside the fulfillment handler escapes the rejection handler, leaving the old diagram shown with no error feedback    | apps/site/demos/MermaidKindsDemo.tsx:27                                                        |    10 |      0 |     1 | –        |
