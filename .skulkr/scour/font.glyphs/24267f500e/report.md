# font.glyphs: saturation

Repeated blind reviews of the area `font.glyphs` (17 files, 1320 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report font.glyphs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.28 |    $0.06 |     0.9 |
|   3 | codex  |        7 |   2 |        9 |   4 |   5 |       10.1 |    1.1 |    12.7% | $0.27 |    $0.08 |     1.0 |
|   4 | codex  |        9 |   3 |       12 |   5 |   3 |       15.1 |    3.1 |    15.5% | $0.32 |    $0.08 |     1.3 |
|   5 | codex  |        7 |   2 |       14 |   6 |   3 |       18.8 |    4.8 |    16.0% | $0.32 |    $0.10 |     1.1 |
|   6 | codex  |        9 |   1 |       15 |   7 |   0 |       32.5 |   17.5 |    16.8% | $0.32 |    $0.11 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       26.0 |   12.0 |    14.4% |       – |
| all sources | Chao2     |         7 |       15 |        6.0 |   18.0 |    17.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                               | where                                                             | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Disabling machine outlines unregisters faces by currently enrolled family rather than the ones enable installed, so it removes app-registered faces and leaves enable's faces in unenrolled families | packages/font/src/machineFonts.ts:115                             |     1 |     1 | medium   |
| D2  | A family the browser swaps for another counts as installed, so the menu lists a face it can't draw                                                                                                   | apps/draw/src/fonts.ts:74 (isInstalled)                           |     – |     0 | low      |
| D3  | Enabling machine-font outlines also fetches local outlines for families a document auto-enrolled, not just the families in the menu                                                                  | apps/draw/src/fonts.ts:124 (enableMachineFontOutlines)            |     – |     0 | low      |
| D4  | Keycap sequences without the optional variation selector are not detected as emoji presentation                                                                                                      | packages/font/src/emojiCluster.ts:1 (hasEmojiPresentation)        |     2 |     5 | low      |
| D5  | Zooming out discards a ready sharp emoji bake while its replacement is still pending                                                                                                                 | packages/font/src/dynamic/sharpColor.ts:106 (sharperColorGlyph)   |     2 |     4 | medium   |
| D6  | Disabling machine outlines while a permission request is pending leaves outlines enabled once it resolves                                                                                            | packages/font/src/machineFonts.ts:138 (enableMachineFontOutlines) |     2 |     5 | medium   |
| D7  | Installed-font probing enrolls a nonexistent family when the family name contains a double quote                                                                                                     | packages/font/src/machineFonts.ts:70 (isInstalled)                |     2 |     5 | low      |
| D8  | A failed first atlas registration leaves an empty URL map behind                                                                                                                                     | packages/font/src/heldFontUrls.ts:72 (releaseFontUrls)            |     2 |     3 | low      |
| D9  | Fallback warning deduplication keeps every distinct missing family or glyph forever (unbounded growth)                                                                                               | packages/font/src/fallback.ts:61 (claimFallbackWarning)           |     2 |     4 | low      |
| D10 | Alias detection treats a distinct family whose regular face matches another's as an alias and hides it                                                                                               | packages/font/src/machineFonts.ts:93 (withoutAliases)             |     3 |     3 | medium   |
| D11 | A malformed faceMetrics array is accepted as if the metrics block were absent instead of being rejected                                                                                              | packages/font/src/faceMetrics.ts:157 (parseFaceMetrics)           |     3 |     3 | low      |
| D12 | A failed large color bake never requests a smaller sharp bake, so the glyph stays without a sharp bake                                                                                               | packages/font/src/dynamic/sharpColor.ts:101 (sharperColorGlyph)   |     4 |     1 | low      |
| D13 | familyKey doesn't normalize escaped font-family names, so a web-font load notification for an escaped family can be missed                                                                           | packages/font/src/dynamic/fontLoads.ts:8 (familyKey)              |     4 |     1 | low      |
| D14 | Wrapped atlas URLs come back truncated when atlasUrlsOf reads them                                                                                                                                   | packages/font/src/heldFontUrls.ts:40 (atlasUrlsOf)                |     4 |     1 | low      |
| D15 | pathBounds mis-measures SVG outlines that use horizontal/vertical (H/V) commands, so a valid glyph bakes blank                                                                                       | packages/font/src/dynamic/glyphRasterizer.ts:81 (pathBounds)      |     5 |     1 | medium   |
| D16 | Installed-font probing counts a web font the page loaded as an installed machine font                                                                                                                | packages/font/src/machineFonts.ts:68 (isInstalled)                |     5 |     1 | medium   |
| D17 | pathBounds misparses numbers with positive exponents (e.g. 1e+2) in SVG path data, corrupting the measured glyph bounds                                                                              | packages/font/src/dynamic/glyphRasterizer.ts:83 (pathBounds)      |     6 |     1 | low      |
