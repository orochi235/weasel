# renderer.text: saturation

Repeated blind reviews of the area `renderer.text` (16 files, 1012 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D27 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.36. `skulkr scour report renderer.text` rewrites this file from the ledger.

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
|   6 | codex  |        4 |   4 |       18 |   9 |   4 |       26.4 |    8.4 |    22.5% | $0.46 |    $0.11 |     2.2 |
|   7 | codex  |        4 |   2 |       20 |   9 |   6 |       25.8 |    5.8 |    19.4% | $0.46 |    $0.12 |     2.1 |
|   8 | codex  |        5 |   1 |       21 |   8 |   6 |       25.7 |    4.7 |    15.3% | $0.44 |    $0.13 |     3.3 |
|   9 | codex  |        5 |   2 |       22 |   9 |   5 |       29.2 |    7.2 |    16.8% | $0.55 |    $0.15 |     2.7 |
|  10 | codex  |        3 |   2 |       24 |  11 |   5 |       34.9 |   10.9 |    20.4% | $0.39 |    $0.16 |     1.9 |
|  11 | codex  |        3 |   1 |       25 |  11 |   6 |       34.2 |    9.2 |    19.1% | $0.36 |    $0.17 |     1.5 |
|  12 | codex  |        3 |   2 |       27 |  13 |   5 |       42.5 |   15.5 |    22.1% | $0.39 |    $0.17 |     1.7 |
|  13 | codex  |        3 |   0 |       27 |  11 |   7 |       35.0 |    8.0 |    17.1% | $0.45 |    $0.18 |     2.3 |
|  14 | codex  |        2 |   1 |       28 |  12 |   7 |       37.6 |    9.6 |    18.4% | $0.49 |    $0.19 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        7 |       10.2 |    3.2 |    24.6% |       – |
| all sources | Chao2     |        31 |       31 |       14.0 |   13.5 |    20.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | In-place color matrix composition corrupts unread coefficients                                                                          | packages/renderer/src/state/colorMatrix.ts:16 (composeColorMatrix)        |     2 |     4 | medium   |
| D2  | Bounds gradients keep the dimensions measured before an asynchronous font loads                                                         | packages/renderer/src/textCommand.ts:164 (paintsResolved)                 |     2 |     1 | medium   |
| D3  | Auto-direction paragraphs can fall on both sides of their measured paint box                                                            | packages/renderer/src/textCommand.ts:179 (textBoxOf)                      |     2 |     2 | medium   |
| D4  | Retained text bounds can cut off glyphs with large ink overhangs                                                                        | packages/renderer/src/textBounds.ts:34 (textBox)                          |     2 |     2 | low      |
| D5  | A large text layer can throw while collecting retained text refills                                                                     | packages/renderer/src/textBounds.ts:94 (collectTexts)                     |     2 |     4 | low      |
| D6  | Tile culling uses horizontal device scale for vertical bounds                                                                           | packages/renderer/src/retain/tileCull.ts:28 (boxTree)                     |     2 |     1 | medium   |
| D7  | Independently specified fractional tile edges can leave a one-pixel gap                                                                 | packages/renderer/src/targetRect.ts:16 (deviceRectFor)                    |     2 |     2 | low      |
| D8  | Warm-up relies on an optional extension to delete its linked programs                                                                   | packages/renderer/src/warmPrograms.ts:30 (start)                          |     2 |     3 | low      |
| D9  | Rotated glyph bounds omit horizontal text decorations                                                                                   | packages/renderer/src/textBounds.ts:36 (textBox)                          |     3 |     3 | medium   |
| D10 | Custom text paints receive a zero-sized bounds box                                                                                      | packages/renderer/src/textCommand.ts:153 (resolveRunPaints)               |     3 |     3 | medium   |
| D11 | A fresh retained draw can reuse a culled group with stale opacity                                                                       | packages/renderer/src/retain/tileCull.ts:76 (culledCopy)                  |     4 |     1 | medium   |
| D12 | Infinite alignment width produces invalid coordinates for a bounds gradient                                                             | packages/renderer/src/textCommand.ts:170 (textBoxOf)                      |     4 |     1 | low      |
| D13 | The text command builder's return type prevents direct use of its in-place refill API                                                   | packages/renderer/src/textCommand.ts:47 (textCommandFromRuns)             |     4 |     2 | low      |
| D14 | The unregisterTexture documentation incorrectly promises that owned textures stop drawing after unregistering.                          | packages/renderer/src/textures/registerTexture.ts:126 (unregisterTexture) |     5 |     1 | low      |
| D15 | cullToTile builds new group objects and children arrays for every tile on every redraw, so caches keyed on array identity always miss   | packages/renderer/src/retain/tileCull.ts:55 (cullToTile)                  |     – |     0 | low      |
| D16 | textBoxOf spreads every line into Math.min, which throws on very long text                                                              | packages/renderer/src/textCommand.ts:174 (textBoxOf)                      |     – |     0 | low      |
| D17 | frameRect returns NaN rects for a sheet with columns: 0, and a negative or fractional index yields a rect off the grid                  | packages/renderer/src/spriteSheet.ts:38 (frameRect)                       |     – |     0 | low      |
| D18 | Standalone canvas sizing and its viewport can disagree by one pixel                                                                     | packages/renderer/src/targetRect.ts:43 (sizeCanvas)                       |     6 |     5 | medium   |
| D19 | Resolved stroke commands retain types for fields whose values were replaced                                                             | packages/renderer/src/strokeLengths.ts:38 (resolveStrokeLengths)          |     6 |     3 | medium   |
| D20 | Text bounds can omit shaped ink outside the advance-cell margins                                                                        | packages/renderer/src/textBounds.ts:36 (textBox)                          |     6 |     4 | low      |
| D21 | Texture lookup ignores owner-provided entries after revive or touch                                                                     | packages/renderer/src/textures/registerTexture.ts:100 (getTexture)        |     6 |     1 | low      |
| D22 | The exported identity color matrix is mutable and shared, so editing it changes the color of unrelated renderers                        | packages/renderer/src/state/GroupState.ts:6 (IDENTITY_COLOR_MATRIX)       |     7 |     1 | medium   |
| D23 | Text bounds can clip decoration rules placed by the face's own decoration metrics                                                       | packages/renderer/src/textBounds.ts:50 (textBox)                          |     7 |     2 | low      |
| D24 | Bounds paints use the final pen position as the text extent, so the paint box is wrong when negative tracking makes the pen double back | packages/renderer/src/textPaints.ts:31 (textPaintBox)                     |     8 |     1 | low      |
| D25 | Moving an ordinary text command in place can leave it culled at its old position                                                        | packages/renderer/src/textBounds.ts:157 (settledTextBox)                  |     9 |     2 | medium   |
| D26 | A text command built before its face loads keeps synthesized small caps                                                                 | packages/renderer/src/textCommand.ts:50 (textCommandFromRuns)             |     9 |     1 | medium   |
| D27 | Retained pose commands keep synthesized small caps after the requested face loads                                                       | packages/renderer/src/textCommand.ts:135 (textCommandFromPose)            |    10 |     5 | medium   |
| D28 | Reloading a registered image leaves retained shader output stale                                                                        | packages/renderer/src/textures/registerTexture.ts:133 (registerTexture)   |    10 |     1 | medium   |
| D29 | A retained text command cannot recover a tile paint after a transient rasterization failure                                             | packages/renderer/src/textPaints.ts:18 (paintsResolved)                   |    11 |     2 | medium   |
| D30 | Retained shrink-to-fit text poses keep the fit scale computed with the fallback font after the requested font loads                     | packages/renderer/src/textCommand.ts:136 (textCommandFromPose)            |    12 |     1 | medium   |
| D31 | Textures supplied by an owner are returned without the owner's draw notification being called                                           | packages/renderer/src/textures/registerTexture.ts:97 (getTexture)         |    12 |     2 | low      |
| D32 | Adjacent fractional tiles can leave an uncovered device column near the canvas origin                                                   | packages/renderer/src/targetRect.ts:27 (deviceRectFor)                    |    14 |     1 | low      |
