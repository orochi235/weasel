# font.atlas: saturation

Repeated blind reviews of the area `font.atlas` (11 files, 1460 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report font.atlas` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.28 |    $0.05 |     1.0 |
|   3 | codex  |       11 |   8 |       16 |  13 |   3 |       34.8 |   18.8 |    55.6% | $0.35 |    $0.05 |     1.5 |
|   4 | codex  |        7 |   2 |       18 |  12 |   4 |       31.5 |   13.5 |    37.8% | $0.30 |    $0.06 |     1.0 |
|   5 | codex  |        9 |   3 |       21 |  12 |   6 |       30.6 |    9.6 |    27.4% | $0.30 |    $0.06 |     1.2 |
|   6 | codex  |        7 |   2 |       23 |  14 |   3 |       50.2 |   27.2 |    30.7% | $0.27 |    $0.07 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       44.5 |   22.5 |    28.4% |       – |
| all sources | Chao2     |         7 |       23 |        6.0 |   28.0 |    31.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | A failed outline replacement leaves the obsolete DOM face loaded, so DOM editing renders with it while the canvas falls back               | packages/font/src/domFace.ts:139                                     |     1 |     1 | low      |
| D2  | Removing the last outline can leave its private FontFace registered in document.fonts                                                      | packages/font/src/domFace.ts:66 (privateFamily)                      |     2 |     5 | medium   |
| D3  | Escaped whitespace in a CSS family name is collapsed when parsing the family                                                               | packages/font/src/cssFamily.ts:75 (familyOf)                         |     2 |     1 | low      |
| D4  | Removing text cannot unblock a glyph that the previous text starved of atlas space                                                         | packages/font/src/dynamic/bakeQueue.ts:116 (retryStarved)            |     2 |     1 | medium   |
| D5  | Automatic canvas-font enrollment keeps every font name typed during the session, so memory grows without bound                             | packages/font/src/dynamic/dynamicAtlas.ts:181 (autoEnrollCanvasFont) |     2 |     5 | medium   |
| D6  | Refreshing a registered CSS font stack by its name leaves stale glyphs in the atlas                                                        | packages/font/src/dynamic/dynamicAtlas.ts:361 (refreshCanvasFont)    |     2 |     1 | medium   |
| D7  | DOM editing uses the missing family while the canvas substitutes a registered canvas font, so the two render differently                   | packages/font/src/domFace.ts:102 (cssFontFamily)                     |     2 |     3 | medium   |
| D8  | The exact metrics lookup can return outline metrics for a run that a baked atlas serves                                                    | packages/font/src/atlasState.ts:78 (faceMetricsFor)                  |     2 |     2 | medium   |
| D9  | The BMFont parser accepts a line height that is missing or not a number                                                                    | packages/font/src/FontAtlas.ts:111 (parseBmFont)                     |     3 |     3 | low      |
| D10 | CSS comments in a font-family value end up inside registered family names                                                                  | packages/font/src/cssFamily.ts:70 (familyOf)                         |     3 |     3 | low      |
| D11 | DOM editing can pick a font variant that the canvas did not resolve, so the two render differently                                         | packages/font/src/domFace.ts:100 (cssFontFamily)                     |     3 |     1 | medium   |
| D12 | After a face is unregistered, it can still return glyphs whose atlas rectangles have been reused                                           | packages/font/src/dynamic/dynamicAtlas.ts:207 (unregisterCanvasFont) |     3 |     1 | medium   |
| D13 | Failed cluster lookups are cached per face, so a face's cache can grow without bound                                                       | packages/font/src/dynamic/dynamicAtlas.ts:294 (requestCluster)       |     3 |     1 | low      |
| D14 | Cancelling glyph bakes leaves the page-clear timer armed                                                                                   | packages/font/src/dynamic/bakeQueue.ts:173 (noRoom)                  |     3 |     1 | medium   |
| D15 | Overflow from sharp emoji can block retries for ordinary text glyphs                                                                       | packages/font/src/dynamic/bakeQueue.ts:116 (retryStarved)            |     3 |     3 | medium   |
| D16 | A bare family name that contains an apostrophe never refreshes its dynamic face                                                            | packages/font/src/dynamic/dynamicAtlas.ts:369 (refreshFamilies)      |     3 |     2 | medium   |
| D17 | CSS family parsing drops the whitespace separator that follows a hex escape, so the parsed family name comes out wrong                     | packages/font/src/cssFamily.ts:75 (familyOf)                         |     4 |     2 | low      |
| D18 | Dynamic faces evicted under the face cache limit can keep returning glyph rects whose atlas texels have since been reused                  | packages/font/src/dynamic/dynamicAtlas.ts:331 (dropOldestFace)       |     4 |     1 | medium   |
| D19 | CSS family parsing collapses non-ASCII space characters inside font names, so the parsed name no longer matches the real family            | packages/font/src/cssFamily.ts:76 (familyOf)                         |     5 |     1 | low      |
| D20 | When the bake budget resets, a glyph that just came into view can stay missing until some other redraw happens                             | packages/font/src/dynamic/bakeQueue.ts:233 (resetBakeBudget)         |     5 |     1 | medium   |
| D21 | A loaded font whose name has repeated spaces never matches its dynamic face on refresh, so stale canvas glyphs stay                        | packages/font/src/dynamic/dynamicAtlas.ts:369 (refreshFamilies)      |     5 |     1 | low      |
| D22 | When more than 256 canvas faces are active, the face cache keeps evicting faces that are still in use, so every layout pass is invalidated | packages/font/src/dynamic/dynamicAtlas.ts:331 (dropOldestFace)       |     6 |     1 | medium   |
| D23 | The canvas path and the font-refresh path read raw CSS escapes in a family name differently, so they disagree on which family is meant     | packages/font/src/cssFamily.ts:15 (cssFamilyName)                    |     6 |     1 | low      |
