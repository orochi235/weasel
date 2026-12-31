# renderer.text: saturation

Repeated blind reviews of the area `renderer.text` (17 files, 1012 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.39, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.39. `skulkr ledger report renderer.text` rewrites this file from the ledger.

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
|  12 | codex  |        3 |   2 |       26 |  12 |   5 |       39.2 |   13.2 |    20.7% | $0.39 |    $0.17 |     1.7 |
|  13 | codex  |        3 |   0 |       26 |  11 |   6 |       35.3 |    9.3 |    18.0% | $0.45 |    $0.19 |     2.3 |
|  14 | codex  |        2 |   1 |       27 |  12 |   6 |       38.1 |   11.1 |    19.2% | $0.49 |    $0.20 |     2.6 |
|  15 | codex  |        5 |   4 |       31 |  16 |   6 |       50.9 |   19.9 |    24.1% | $0.90 |    $0.21 |     5.2 |
|  16 | codex  |        4 |   1 |       32 |  15 |   8 |       45.2 |   13.2 |    21.2% | $0.78 |    $0.22 |     4.9 |
|  17 | codex  |        4 |   2 |       34 |  17 |   6 |       56.7 |   22.7 |    23.3% | $0.65 |    $0.23 |     3.8 |
|  18 | codex  |        7 |   5 |       39 |  22 |   6 |       77.1 |   38.1 |    27.7% | $0.93 |    $0.22 |     5.2 |
|  19 | codex  |        4 |   1 |       40 |  22 |   7 |       72.8 |   32.8 |    26.2% | $0.64 |    $0.23 |     3.5 |
|  20 | codex  |        5 |   5 |       45 |  27 |   7 |       94.5 |   49.5 |    30.6% | $0.51 |    $0.22 |     2.3 |
|  21 | codex  |        7 |   3 |       48 |  26 |  11 |       77.3 |   29.3 |    26.8% | $0.59 |    $0.22 |     3.1 |
|  22 | codex  |        7 |   1 |       49 |  24 |  11 |       74.0 |   25.0 |    23.0% | $0.57 |    $0.22 |     3.0 |
|  23 | codex  |        6 |   0 |       49 |  24 |   8 |       83.4 |   34.4 |    22.0% | $0.57 |    $0.24 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        9 |        9.4 |    0.4 |     6.0% |       – |
| all sources | Chao2     |        40 |       52 |       23.0 |   41.2 |    22.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | In-place color matrix composition corrupts unread coefficients                                                                          | packages/renderer/src/state/colorMatrix.ts:16 (composeColorMatrix)                                                               |     2 |     4 | medium   |
| D2  | Bounds gradients keep the dimensions measured before an asynchronous font loads                                                         | packages/renderer/src/textCommand.ts:164 (paintsResolved)                                                                        |     2 |     1 | medium   |
| D3  | Auto-direction paragraphs can fall on both sides of their measured paint box                                                            | packages/renderer/src/textCommand.ts:179 (textBoxOf)                                                                             |     2 |     2 | medium   |
| D4  | Retained text bounds can cut off glyphs with large ink overhangs                                                                        | packages/renderer/src/textBounds.ts:34 (textBox)                                                                                 |     2 |     2 | low      |
| D5  | A large text layer can throw while collecting retained text refills                                                                     | packages/renderer/src/textBounds.ts:94 (collectTexts)                                                                            |     2 |     4 | low      |
| D6  | Tile culling uses horizontal device scale for vertical bounds                                                                           | packages/renderer/src/retain/tileCull.ts:28 (boxTree)                                                                            |     2 |     1 | medium   |
| D7  | Independently specified fractional tile edges can leave a one-pixel gap                                                                 | packages/renderer/src/targetRect.ts:16 (deviceRectFor)                                                                           |     2 |     2 | low      |
| D8  | Warm-up relies on an optional extension to delete its linked programs                                                                   | packages/renderer/src/warmPrograms.ts:30 (start)                                                                                 |     2 |     3 | low      |
| D9  | Rotated glyph bounds omit horizontal text decorations                                                                                   | packages/renderer/src/textBounds.ts:36 (textBox)                                                                                 |     3 |     3 | medium   |
| D10 | Custom text paints receive a zero-sized bounds box                                                                                      | packages/renderer/src/textCommand.ts:153 (resolveRunPaints)                                                                      |     3 |     3 | medium   |
| D11 | A fresh retained draw can reuse a culled group with stale opacity                                                                       | packages/renderer/src/retain/tileCull.ts:76 (culledCopy)                                                                         |     4 |     1 | medium   |
| D12 | Infinite alignment width produces invalid coordinates for a bounds gradient                                                             | packages/renderer/src/textCommand.ts:170 (textBoxOf)                                                                             |     4 |     1 | low      |
| D13 | The text command builder's return type prevents direct use of its in-place refill API                                                   | packages/renderer/src/textCommand.ts:47 (textCommandFromRuns)                                                                    |     4 |     2 | low      |
| D14 | The unregisterTexture documentation incorrectly promises that owned textures stop drawing after unregistering.                          | packages/renderer/src/textures/registerTexture.ts:126 (unregisterTexture)                                                        |     5 |     1 | low      |
| D15 | cullToTile builds new group objects and children arrays for every tile on every redraw, so caches keyed on array identity always miss   | packages/renderer/src/retain/tileCull.ts:55 (cullToTile)                                                                         |     – |     0 | low      |
| D16 | textBoxOf spreads every line into Math.min, which throws on very long text                                                              | packages/renderer/src/textCommand.ts:174 (textBoxOf)                                                                             |     – |     0 | low      |
| D17 | frameRect returns NaN rects for a sheet with columns: 0, and a negative or fractional index yields a rect off the grid                  | packages/renderer/src/spriteSheet.ts:38 (frameRect)                                                                              |     – |     0 | low      |
| D18 | Standalone canvas sizing and its viewport can disagree by one pixel                                                                     | packages/renderer/src/targetRect.ts:43 (sizeCanvas)                                                                              |     6 |     7 | medium   |
| D19 | Resolved stroke commands retain types for fields whose values were replaced                                                             | packages/renderer/src/strokeLengths.ts:38 (resolveStrokeLengths)                                                                 |     6 |     3 | medium   |
| D20 | Text bounds can omit shaped ink outside the advance-cell margins                                                                        | packages/renderer/src/textBounds.ts:36 (textBox)                                                                                 |     6 |     4 | low      |
| D21 | Texture lookup ignores owner-provided entries after revive or touch                                                                     | packages/renderer/src/textures/registerTexture.ts:100 (getTexture)                                                               |     6 |     1 | low      |
| D22 | The exported identity color matrix is mutable and shared, so editing it changes the color of unrelated renderers                        | packages/renderer/src/state/GroupState.ts:6 (IDENTITY_COLOR_MATRIX)                                                              |     7 |     1 | medium   |
| D23 | Text bounds can clip decoration rules placed by the face's own decoration metrics                                                       | packages/renderer/src/textBounds.ts:50 (textBox)                                                                                 |     7 |     2 | low      |
| D24 | Bounds paints use the final pen position as the text extent, so the paint box is wrong when negative tracking makes the pen double back | packages/renderer/src/textPaints.ts:31 (textPaintBox)                                                                            |     8 |     1 | low      |
| D25 | Moving an ordinary text command in place can leave it culled at its old position                                                        | packages/renderer/src/textBounds.ts:157 (settledTextBox)                                                                         |     9 |     2 | medium   |
| D26 | A text command built before its face loads keeps synthesized small caps                                                                 | packages/renderer/src/textCommand.ts:50 (textCommandFromRuns)                                                                    |     9 |     1 | medium   |
| D27 | Retained pose commands keep synthesized small caps after the requested face loads                                                       | packages/renderer/src/textCommand.ts:135 (textCommandFromPose)                                                                   |    10 |     5 | medium   |
| D28 | Reloading a registered image leaves retained shader output stale                                                                        | packages/renderer/src/textures/registerTexture.ts:133 (registerTexture)                                                          |    10 |     1 | medium   |
| D29 | A retained text command cannot recover a tile paint after a transient rasterization failure                                             | packages/renderer/src/textPaints.ts:18 (paintsResolved)                                                                          |    11 |     2 | medium   |
| D30 | Retained shrink-to-fit text poses keep the fit scale computed with the fallback font after the requested font loads                     | packages/renderer/src/textCommand.ts:136 (textCommandFromPose)                                                                   |    12 |     1 | medium   |
| D31 | Textures supplied by an owner are returned without the owner's draw notification being called                                           | packages/renderer/src/textures/registerTexture.ts:97 (getTexture)                                                                |    12 |     3 | low      |
| D32 | Adjacent fractional tiles can leave an uncovered device column near the canvas origin                                                   | packages/renderer/src/targetRect.ts:27 (deviceRectFor)                                                                           |    14 |     1 | low      |
| D33 | Unregistering a shader texture does not suppress the draw as the documentation promises                                                 | packages/renderer/src/textures/registerTexture.ts:155 (unregisterTexture)                                                        |    15 |     1 | low      |
| D34 | A same-URL image reload can draw stale pixels when the draw happens inside the image's load callback                                    | packages/renderer/src/textures/imageLoadCount.ts:5 (imageLoadCount)                                                              |    15 |     4 | low      |
| D35 | Text commands never rebase a bounds paint when its lazily loaded paint kind finishes loading                                            | packages/renderer/src/textPaints.ts:52 (rememberTextPaints)                                                                      |    15 |     5 | medium   |
| D36 | Refreshing a scripted run can read a font size edited on another command                                                                | packages/renderer/src/textRuns.ts:28 (rememberAuthoredRuns)                                                                      |    15 |     1 | low      |
| D37 | Texture registration can expose a half-refilled text command to a render callback                                                       | packages/renderer/src/textCommand.ts:101 (textCommandFromRunsInto)                                                               |    16 |     1 | low      |
| D38 | Color-matrix composition corrupts its result when the output is an overlapping view created in another window                           | packages/renderer/src/state/colorMatrix.ts:13 (composeColorMatrix)                                                               |    17 |     1 | low      |
| D39 | Reusing a source style object can change the line spacing of an already built text command                                              | packages/renderer/src/textCommand.ts:152 (textCommandFromPose)                                                                   |    17 |     2 | medium   |
| D40 | Replacing a text command's runs before drawing can crash paint refresh                                                                  | packages/renderer/src/textPaints.ts:68 (refreshTextPaints)                                                                       |    18 |     1 | medium   |
| D41 | A legal text refill can keep drawing the old GPU text layer                                                                             | packages/renderer/src/textCommand.ts:101 (textCommandFromRunsInto)                                                               |    18 |     1 | medium   |
| D42 | Bounds frozen before a deferred glyph bake can clip the glyph after it lands                                                            | packages/renderer/src/textBounds.ts:133 (layerBoxOf), packages/renderer/src/textBounds.ts:170 (settledTextBox)                   |    18 |     1 | medium   |
| D43 | Nested text measurement can file an outer layout under the inner layout's options                                                       | packages/renderer/src/textLayout.ts:35 (laidOutText)                                                                             |    18 |     1 | medium   |
| D44 | Nested command construction can replace the outer command's inherited style                                                             | packages/renderer/src/textCommand.ts:49 (textCommandFromRuns), packages/renderer/src/textCommand.ts:88 (textCommandFromRunsInto) |    18 |     1 | low      |
| D45 | Text stroke accepts markers that glyph outlines silently discard                                                                        | packages/renderer/src/textCommand.ts:36 (textCommandFromRuns)                                                                    |    19 |     1 | low      |
| D46 | A paint refresh can overwrite a newer text refill                                                                                       | packages/renderer/src/textPaints.ts:122 (refreshTextPaints)                                                                      |    20 |     4 | medium   |
| D47 | A failed face refresh is treated as successful                                                                                          | packages/renderer/src/textRuns.ts:74 (refreshRuns)                                                                               |    20 |     3 | low      |
| D48 | A face refresh can copy the previous text into a newly refilled command                                                                 | packages/renderer/src/textRuns.ts:75 (refreshRuns)                                                                               |    20 |     4 | medium   |
| D49 | Synchronous draws in a shadow-root image's load handler can sample stale pixels                                                         | packages/renderer/src/textures/imageLoadCount.ts:24 (loadUnderway)                                                               |    20 |     4 | low      |
| D50 | A refill during shaping can leave the replacement command with the old glyph layout                                                     | packages/renderer/src/textLayout.ts:36 (laidOutText)                                                                             |    20 |     2 | medium   |
| D51 | Text culling can keep using a stroke-free box after a paint kind restores an outline                                                    | packages/renderer/src/textBounds.ts:181 (settledTextBox)                                                                         |    21 |     3 | medium   |
| D52 | Fonts can refit text while its restored outline keeps the old stroke size                                                               | packages/renderer/src/textPaints.ts:127 (refreshTextPaints)                                                                      |    21 |     3 | low      |
| D53 | A released image texture keeps emitting renderer-wide redraw notifications                                                              | packages/renderer/src/textures/imageLoadCount.ts:8 (loadsOf)                                                                     |    21 |     1 | low      |
| D54 | A draw nested in paint conversion can restart the same paint refresh indefinitely                                                       | packages/renderer/src/textPaints.ts:121 (refreshTextPaints)                                                                      |    22 |     1 | medium   |
