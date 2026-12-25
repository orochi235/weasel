# apps.site.demos.timeline: saturation

Repeated blind reviews of the area `apps.site.demos.timeline` (7 files, 911 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr scour report apps.site.demos.timeline` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.27 |     0.1 |
|   3 | codex  |        0 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.00 |    $0.27 |     0.0 |
|   4 | codex  |        6 |   6 |        7 |   6 |   1 |       12.6 |    5.6 |    67.5% | $0.36 |    $0.09 |     1.5 |
|   5 | codex  |        6 |   3 |       10 |   6 |   4 |       13.6 |    3.6 |    32.1% | $0.32 |    $0.09 |     1.2 |
|   6 | codex  |        5 |   1 |       11 |   6 |   2 |       18.5 |    7.5 |    27.9% | $0.27 |    $0.11 |     1.0 |
|   7 | codex  |        5 |   1 |       12 |   5 |   3 |       15.6 |    3.6 |    17.4% | $0.31 |    $0.13 |     1.2 |
|   8 | codex  |        5 |   0 |       12 |   4 |   3 |       14.3 |    2.3 |    11.4% | $0.31 |    $0.15 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       14.2 |    3.2 |    11.9% |       – |
| all sources | Chao2     |         9 |       12 |        8.0 |    2.4 |    11.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                      | where                                                    | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------|----------------------------------------------------------|------:|------:|----------|
| D1  | Frame export demo says "saved" even when blocked or declined downloads leave frames missing | apps/site/demos/TimelineFramesDemo.tsx:77–79             |     1 |     2 | low      |
| D2  | The separate-character row promises one glyph per character but runs full shaping           | apps/site/demos/TextShapingDemo.tsx:71 (TextShapingDemo) |     4 |     5 | low      |
| D3  | Leaving the shaping demo leaves both font requests running                                  | apps/site/demos/TextShapingDemo.tsx:45 (TextShapingDemo) |     4 |     4 | low      |
| D4  | Shaping labels drift away from their glyph rows when the canvas is resized                  | apps/site/demos/TextShapingDemo.module.css:16 (.rows)    |     4 |     1 | medium   |
| D5  | The script demo credits fallback metrics to the font                                        | apps/site/demos/TextScriptDemo.tsx:123 (TextScriptDemo)  |     4 |     3 | low      |
| D6  | The theme specimen overflows a narrow phone viewport                                        | apps/site/demos/ThemeDemo.module.css:5 (.demo)           |     4 |     1 | low      |
| D7  | Neither tiled input pane shows keyboard focus                                               | apps/site/demos/TiledSurfaceDemo.tsx:102 (Pane)          |     4 |     4 | medium   |
| D8  | A failed font download blanks samples using the other font                                  | apps/site/demos/TextShapingDemo.tsx:49 (TextShapingDemo) |     5 |     3 | low      |
| D9  | The initial canvas clips the live run at the lower slider extreme                           | apps/site/demos/TextScriptDemo.tsx:78 (TextScriptDemo)   |     5 |     2 | medium   |
| D10 | Light custom accents make the Confirm label hard to read                                    | apps/site/demos/ThemeDemo.tsx:53 (ThemeDemo)             |     5 |     2 | medium   |
| D11 | The shaping demo presents samples whose font has not loaded as zero-glyph results           | apps/site/demos/TextShapingDemo.tsx:56 (TextShapingDemo) |     6 |     1 | low      |
| D12 | Touch panning can cancel rectangle drags on the shared tiled surface                        | apps/site/demos/TiledSurfaceDemo.tsx:100 (Pane)          |     7 |     1 | medium   |
