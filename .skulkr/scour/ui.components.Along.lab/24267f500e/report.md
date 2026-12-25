# ui.components.Along.lab: saturation

Repeated blind reviews of the area `ui.components.Along.lab` (13 files, 333 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.38. `skulkr scour report ui.components.Along.lab` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.07 |     0.1 |
|   2 | codex  |        4 |   3 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $0.25 |    $0.08 |     1.0 |
|   3 | codex  |        7 |   4 |        9 |   5 |   4 |       11.1 |    2.1 |    21.4% | $0.30 |    $0.08 |     1.3 |
|   4 | codex  |        4 |   0 |        9 |   4 |   2 |       12.0 |    3.0 |    17.6% | $0.28 |    $0.11 |     1.0 |
|   5 | codex  |        6 |   1 |       10 |   4 |   2 |       13.2 |    3.2 |    13.9% | $0.28 |    $0.12 |     1.1 |
|   6 | codex  |        6 |   0 |       10 |   3 |   2 |       11.9 |    1.9 |     8.2% | $0.28 |    $0.15 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       11 |       14.4 |    3.4 |    11.4% |       – |
| all sources | Chao2     |         7 |       11 |        6.0 |    3.4 |    11.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                            | where                                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Grapheme spans advance by rounded integer offsetWidth, accumulating spacing error along the arc                                                                   | packages/ui/src/components/Along/CurvedLabel.tsx:47                   |     – |     0 | low      |
| D2  | Curved label glyph spacing accumulates integer rounding because each span's integer width is used as its advance on the track                                     | packages/ui/src/components/Along/CurvedLabel.tsx:47                   |     1 |     1 | –        |
| D3  | A mounted curved label keeps its old bidi ordering after the bidi engine is registered or replaced, because visual order is memoized from only text and direction | packages/ui/src/components/Along/CurvedLabel.tsx:38                   |     1 |     2 | low      |
| D4  | Along makes ordinary child controls unclickable                                                                                                                   | packages/ui/src/components/Along/Along.module.css:4 (.along)          |     2 |     5 | medium   |
| D5  | A full-turn span can produce an almost zero-length track                                                                                                          | packages/ui/src/components/Along/arcInBox.ts:12 (arcInBox)            |     2 |     5 | medium   |
| D6  | SVG controls in a same-origin iframe lose rotated pointer mapping                                                                                                 | packages/ui/src/components/Along/boxPoint.ts:10 (boxPoint)            |     2 |     5 | medium   |
| D7  | CurvedLabel leaves the circle when its offset moves text across a full turn's seam                                                                                | packages/ui/src/components/Along/CurvedLabel.tsx:62 (CurvedLabel)     |     3 |     4 | medium   |
| D8  | CurvedLabel can render upside-down text even at zero offset                                                                                                       | packages/ui/src/components/Along/CurvedLabel.tsx:66 (CurvedLabel)     |     3 |     3 | medium   |
| D9  | Border or padding changes can leave CurvedLabel's character widths stale                                                                                          | packages/ui/src/components/Along/CurvedLabel.tsx:53 (CurvedLabel)     |     3 |     2 | low      |
| D10 | Widths below half a CSS pixel are rounded to zero before computed style is checked                                                                                | packages/ui/src/components/Along/layoutWidth.ts:10 (layoutWidth)      |     3 |     1 | low      |
| D11 | CurvedLabel's story allows an inset that collapses the label's arc                                                                                                | packages/ui/src/components/Along/CurvedLabel.stories.tsx:27 (Default) |     5 |     1 | low      |
