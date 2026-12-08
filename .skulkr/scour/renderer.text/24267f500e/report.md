# renderer.text: saturation

Repeated blind reviews of the area `renderer.text` (13 files, 1012 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.4%). The next defect should cost about $0.18. `skulkr scour report renderer.text` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.45 |    $0.06 |     3.1 |
|   3 | codex  |        5 |   2 |       10 |   7 |   3 |       15.4 |    5.4 |    37.7% | $0.32 |    $0.08 |     1.9 |
|   4 | codex  |        8 |   3 |       13 |   7 |   4 |       17.6 |    4.6 |    24.1% | $0.32 |    $0.08 |     2.4 |
|   5 | codex  |        9 |   1 |       14 |   5 |   4 |       16.5 |    2.5 |    11.9% | $0.37 |    $0.11 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       16.6 |    2.6 |    12.6% |       – |
| claude      | Chao2     |        16 |        3 |        3.9 |    0.9 |    29.4% |       – |
| all sources | Chao2     |        22 |       17 |        5.0 |    5.8 |    18.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                | where                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | In-place color matrix composition corrupts unread coefficients                                                                        | packages/renderer/src/state/colorMatrix.ts:16 (composeColorMatrix)        |     2 |     4 | medium   |
| D2  | Bounds gradients keep the dimensions measured before an asynchronous font loads                                                       | packages/renderer/src/textCommand.ts:164 (paintsResolved)                 |     2 |     1 | medium   |
| D3  | Auto-direction paragraphs can fall on both sides of their measured paint box                                                          | packages/renderer/src/textCommand.ts:179 (textBoxOf)                      |     2 |     2 | medium   |
| D4  | Retained text bounds can cut off glyphs with large ink overhangs                                                                      | packages/renderer/src/textBounds.ts:34 (textBox)                          |     2 |     2 | low      |
| D5  | A large text layer can throw while collecting retained text refills                                                                   | packages/renderer/src/textBounds.ts:94 (collectTexts)                     |     2 |     4 | low      |
| D6  | Tile culling uses horizontal device scale for vertical bounds                                                                         | packages/renderer/src/retain/tileCull.ts:28 (boxTree)                     |     2 |     1 | medium   |
| D7  | Independently specified fractional tile edges can leave a one-pixel gap                                                               | packages/renderer/src/targetRect.ts:16 (deviceRectFor)                    |     2 |     2 | low      |
| D8  | Warm-up relies on an optional extension to delete its linked programs                                                                 | packages/renderer/src/warmPrograms.ts:30 (start)                          |     2 |     3 | low      |
| D9  | Rotated glyph bounds omit horizontal text decorations                                                                                 | packages/renderer/src/textBounds.ts:36 (textBox)                          |     3 |     3 | medium   |
| D10 | Custom text paints receive a zero-sized bounds box                                                                                    | packages/renderer/src/textCommand.ts:153 (resolveRunPaints)               |     3 |     3 | medium   |
| D11 | A fresh retained draw can reuse a culled group with stale opacity                                                                     | packages/renderer/src/retain/tileCull.ts:76 (culledCopy)                  |     4 |     1 | medium   |
| D12 | Infinite alignment width produces invalid coordinates for a bounds gradient                                                           | packages/renderer/src/textCommand.ts:170 (textBoxOf)                      |     4 |     1 | low      |
| D13 | The text command builder's return type prevents direct use of its in-place refill API                                                 | packages/renderer/src/textCommand.ts:47 (textCommandFromRuns)             |     4 |     2 | low      |
| D14 | The unregisterTexture documentation incorrectly promises that owned textures stop drawing after unregistering.                        | packages/renderer/src/textures/registerTexture.ts:126 (unregisterTexture) |     5 |     1 | low      |
| D15 | cullToTile builds new group objects and children arrays for every tile on every redraw, so caches keyed on array identity always miss | packages/renderer/src/retain/tileCull.ts:55 (cullToTile)                  |     – |     0 | low      |
| D16 | textBoxOf spreads every line into Math.min, which throws on very long text                                                            | packages/renderer/src/textCommand.ts:174 (textBoxOf)                      |     – |     0 | low      |
| D17 | frameRect returns NaN rects for a sheet with columns: 0, and a negative or fractional index yields a rect off the grid                | packages/renderer/src/spriteSheet.ts:38 (frameRect)                       |     – |     0 | low      |
