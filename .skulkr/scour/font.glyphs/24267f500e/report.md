# font.glyphs: saturation

Repeated blind reviews of the area `font.glyphs` (17 files, 1320 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr ledger report font.glyphs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.28 |    $0.07 |     0.9 |
|   3 | codex  |        7 |   2 |        8 |   4 |   4 |        9.3 |    1.3 |    16.7% | $0.27 |    $0.09 |     1.0 |
|   4 | codex  |        9 |   3 |       11 |   5 |   3 |       14.1 |    3.1 |    17.9% | $0.32 |    $0.09 |     1.3 |
|   5 | codex  |        7 |   2 |       13 |   6 |   3 |       17.8 |    4.8 |    17.8% | $0.32 |    $0.10 |     1.1 |
|   6 | codex  |        9 |   1 |       14 |   7 |   0 |       31.5 |   17.5 |    18.8% | $0.32 |    $0.12 |     1.2 |
|   7 | codex  |        7 |   6 |       20 |  13 |   0 |       86.9 |   66.9 |    30.9% | $0.45 |    $0.11 |     2.0 |
|   8 | codex  |        6 |   4 |       24 |  15 |   2 |       73.2 |   49.2 |    30.7% | $0.35 |    $0.10 |     1.3 |
|   9 | codex  |        9 |   5 |       29 |  18 |   2 |      101.0 |   72.0 |    31.3% | $0.55 |    $0.10 |     3.1 |
|  10 | codex  |        7 |   1 |       30 |  17 |   2 |       95.0 |   65.0 |    26.3% | $0.44 |    $0.11 |     2.2 |
|  11 | codex  |        7 |   2 |       32 |  17 |   3 |       75.8 |   43.8 |    23.5% | $0.46 |    $0.12 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       31.3 |   13.3 |    24.8% |       – |
| all sources | Chao2     |        12 |       32 |       11.0 |   44.2 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                               | where                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Disabling machine outlines unregisters faces by currently enrolled family rather than the ones enable installed, so it removes app-registered faces and leaves enable's faces in unenrolled families | packages/font/src/machineFonts.ts:115                                |     1 |     1 | medium   |
| D2  | A family the browser swaps for another counts as installed, so the menu lists a face it can't draw                                                                                                   | apps/draw/src/fonts.ts:74 (isInstalled)                              |     – |     0 | low      |
| D3  | Enabling machine-font outlines also fetches local outlines for families a document auto-enrolled, not just the families in the menu                                                                  | apps/draw/src/fonts.ts:124 (enableMachineFontOutlines)               |     – |     0 | low      |
| D4  | Keycap sequences without the optional variation selector are not detected as emoji presentation                                                                                                      | packages/font/src/emojiCluster.ts:1 (hasEmojiPresentation)           |     2 |     5 | low      |
| D5  | Zooming out discards a ready sharp emoji bake while its replacement is still pending                                                                                                                 | packages/font/src/dynamic/sharpColor.ts:106 (sharperColorGlyph)      |     2 |     4 | medium   |
| D6  | Disabling machine outlines while a permission request is pending leaves outlines enabled once it resolves                                                                                            | packages/font/src/machineFonts.ts:138 (enableMachineFontOutlines)    |     2 |     5 | medium   |
| D7  | Installed-font probing enrolls a nonexistent family when the family name contains a double quote                                                                                                     | packages/font/src/machineFonts.ts:70 (isInstalled)                   |     2 |     5 | low      |
| D8  | A failed first atlas registration leaves an empty URL map behind                                                                                                                                     | packages/font/src/heldFontUrls.ts:72 (releaseFontUrls)               |     2 |     3 | low      |
| D9  | Fallback warning deduplication keeps every distinct missing family or glyph forever (unbounded growth)                                                                                               | packages/font/src/fallback.ts:61 (claimFallbackWarning)              |     2 |     5 | low      |
| D10 | Alias detection treats a distinct family whose regular face matches another's as an alias and hides it                                                                                               | packages/font/src/machineFonts.ts:93 (withoutAliases)                |     3 |     3 | medium   |
| D11 | A malformed faceMetrics array is accepted as if the metrics block were absent instead of being rejected                                                                                              | packages/font/src/faceMetrics.ts:157 (parseFaceMetrics)              |     3 |     3 | low      |
| D12 | A failed large color bake never requests a smaller sharp bake, so the glyph stays without a sharp bake                                                                                               | packages/font/src/dynamic/sharpColor.ts:101 (sharperColorGlyph)      |     4 |     1 | low      |
| D13 | familyKey doesn't normalize escaped font-family names, so a web-font load notification for an escaped family can be missed                                                                           | packages/font/src/dynamic/fontLoads.ts:8 (familyKey)                 |     4 |     1 | low      |
| D14 | Wrapped atlas URLs come back truncated when atlasUrlsOf reads them                                                                                                                                   | packages/font/src/heldFontUrls.ts:40 (atlasUrlsOf)                   |     4 |     1 | low      |
| D15 | pathBounds mis-measures SVG outlines that use horizontal/vertical (H/V) commands, so a valid glyph bakes blank                                                                                       | packages/font/src/dynamic/glyphRasterizer.ts:81 (pathBounds)         |     5 |     1 | medium   |
| D16 | Installed-font probing counts a web font the page loaded as an installed machine font                                                                                                                | packages/font/src/machineFonts.ts:68 (isInstalled)                   |     5 |     1 | medium   |
| D17 | pathBounds misparses numbers with positive exponents (e.g. 1e+2) in SVG path data, corrupting the measured glyph bounds                                                                              | packages/font/src/dynamic/glyphRasterizer.ts:83 (pathBounds)         |     6 |     1 | low      |
| D18 | Color glyph detection discards pale and translucent intrinsic ink, so such color glyphs are not recognized as color                                                                                  | packages/font/src/dynamic/glyphRasterizer.ts:92 (premultipliedColor) |     7 |     4 | low      |
| D19 | Enabling machine outlines reports an upgrade even though a disable has already canceled it                                                                                                           | packages/font/src/machineFonts.ts:160 (enableMachineFontOutlines)    |     7 |     5 | medium   |
| D20 | Alias detection probes only Latin glyphs, so installed CJK families that differ only outside Latin are hidden                                                                                        | packages/font/src/machineFonts.ts:99 (withoutAliases)                |     7 |     2 | medium   |
| D21 | The missing-glyph warning reports absent coverage when the canvas is merely unavailable                                                                                                              | packages/font/src/glyphWarnings.ts:16 (warnMissingGlyph)             |     7 |     3 | low      |
| D22 | When one atlas response fails, the fetch waits for the other request before rejecting                                                                                                                | packages/font/src/fetchAtlasFace.ts:7 (fetchAtlasFace)               |     7 |     1 | medium   |
| D23 | Installed-family discovery returns an empty list in workers even though a working canvas is available there                                                                                          | packages/font/src/machineFonts.ts:47 (probeContext)                  |     7 |     4 | medium   |
| D24 | A loaded font with a literal comma in its family name can leave stale canvas glyphs                                                                                                                  | packages/font/src/dynamic/fontLoads.ts:22 (loadedFamilyKeys)         |     8 |     1 | low      |
| D25 | Machine-font discovery misses installed fonts whose coverage excludes the Latin probe text                                                                                                           | packages/font/src/machineFonts.ts:71 (isInstalled)                   |     8 |     1 | medium   |
| D26 | Machine-font discovery can enroll a generic keyword as a named installed family                                                                                                                      | packages/font/src/machineFonts.ts:123 (installedFamiliesIn)          |     8 |     3 | low      |
| D27 | Distinct missing-glyph warnings can suppress each other when family names contain a pipe                                                                                                             | packages/font/src/glyphWarnings.ts:16 (warnMissingGlyph)             |     8 |     1 | low      |
| D28 | Resolved canvas faces lose their measured vertical metrics through faceMetricsOf                                                                                                                     | packages/font/src/faceMetrics.ts:201 (faceMetricsOf)                 |     9 |     2 | low      |
| D29 | Atlas decoding can color-convert distance field channels                                                                                                                                             | packages/font/src/fetchAtlasFace.ts:26 (fetchAtlasFace)              |     9 |     2 | low      |
| D30 | A slow unrelated web font delays refreshing an already loaded canvas face                                                                                                                            | packages/font/src/dynamic/fontLoads.ts:44 (watchFontLoads)           |     9 |     1 | medium   |
| D31 | Unqualified emoji ZWJ sequences can bypass whole-cluster rasterization                                                                                                                               | packages/font/src/emojiCluster.ts:1 (hasEmojiPresentation)           |     9 |     1 | low      |
| D32 | Outline and atlas metrics interpret an incomplete vertical pair differently                                                                                                                          | packages/font/src/glyphMetrics.ts:76 (outlineMetricsOf)              |     9 |     1 | low      |
| D33 | An old base color record can still serve or start sharp bakes after its face is refreshed                                                                                                            | packages/font/src/dynamic/sharpColor.ts:110 (sharperColorGlyph)      |    10 |     1 | low      |
| D34 | Empty SVG paths return nonempty bounds by the rasterizer's documented convention                                                                                                                     | packages/font/src/dynamic/glyphRasterizer.ts:82 (pathBounds)         |    11 |     1 | low      |
| D35 | Missing-glyph warning deduplication combines different atlas variants, so a warning for one variant suppresses another's                                                                             | packages/font/src/glyphWarnings.ts:16 (warnMissingGlyph)             |    11 |     1 | low      |
