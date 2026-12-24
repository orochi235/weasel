# apps.site.demos.text: saturation

Repeated blind reviews of the area `apps.site.demos.text` (9 files, 910 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.19. `skulkr scour report apps.site.demos.text` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.13 |    $0.20 |     0.1 |
|   4 | codex  |        5 |   5 |        7 |   6 |   1 |       12.6 |    5.6 |    67.5% | $0.27 |    $0.10 |     0.9 |
|   5 | codex  |        4 |   1 |        8 |   4 |   4 |        9.6 |    1.6 |    22.2% | $0.31 |    $0.12 |     1.1 |
|   6 | codex  |        6 |   2 |       10 |   4 |   4 |       11.7 |    1.7 |    15.9% | $0.31 |    $0.13 |     1.2 |
|   7 | codex  |        5 |   2 |       12 |   6 |   3 |       17.1 |    5.1 |    22.4% | $0.30 |    $0.13 |     1.1 |
|   8 | codex  |        6 |   1 |       13 |   6 |   3 |       18.3 |    5.3 |    18.1% | $0.36 |    $0.15 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       16.0 |    5.0 |    16.0% |       – |
| all sources | Chao2     |         9 |       13 |        8.0 |    5.3 |    18.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                     | where                                                       | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|------:|------:|----------|
| D1  | Editing an unrelated symmetry setting writes the panel's rounded center and angle back, moving or rotating the pattern     | apps/site/demos/SymmetryLabDemo.tsx:153                     |     1 |     1 | low      |
| D2  | An invalid SVG edit clears the last valid preview and edited scene because the parser's error result is accepted as loaded | apps/site/demos/SvgDemo.tsx:80, :115                        |     2 |     2 | low      |
| D3  | The SVG preview ignores the imported viewBox                                                                               | apps/site/demos/SvgDemo.tsx:176 (SvgRoundTrip)              |     4 |     5 | medium   |
| D4  | Wallpaper preset selection can disagree with the scene after undo                                                          | apps/site/demos/SymmetryLabDemo.tsx:168 (SymmetryTrial)     |     4 |     2 | medium   |
| D5  | SVG export drops explicit root dimensions                                                                                  | apps/site/demos/SvgDemo.tsx:145 (SvgRoundTrip)              |     4 |     3 | medium   |
| D6  | The outline demo zooms small text offscreen before it can switch tiers                                                     | apps/site/demos/TextOutlinesDemo.tsx:140 (TextOutlinesDemo) |     4 |     5 | medium   |
| D7  | Committed text can extend beyond the demo's canvas                                                                         | apps/site/demos/TextDomDemo.tsx:45 (TextDomDemo)            |     4 |     1 | medium   |
| D8  | Hot reload accumulates registrations of the demo font                                                                      | apps/site/demos/TextOutlinesDemo.tsx:36 (loadDemoFace)      |     5 |     4 | low      |
| D9  | Turning off drawing into the symmetry group also removes its edit handles                                                  | apps/site/demos/SymmetryLabDemo.tsx:140 (SymmetryTrial)     |     6 |     1 | medium   |
| D10 | The text editor extends past the canvas once the canvas is resized                                                         | apps/site/demos/TextDomDemo.tsx:14 (TextDomDemo)            |     6 |     1 | medium   |
| D11 | SVG import silently removes the locked state                                                                               | apps/site/demos/SvgDemo.tsx:84 (lower)                      |     7 |     1 | medium   |
| D12 | Editing another symmetry setting can undo a small handle adjustment                                                        | apps/site/demos/SymmetryLabDemo.tsx:156 (SymmetryTrial)     |     7 |     2 | low      |
| D13 | An SVG imported without a viewBox is exported with the demo's own coordinate window as its viewBox                         | apps/site/demos/SvgDemo.tsx:136 (SvgRoundTrip)              |     8 |     1 | medium   |
