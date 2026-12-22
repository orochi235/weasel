# text.synthetic: saturation

Repeated blind reviews of the area `text.synthetic` (7 files, 820 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: the next defect would cost about $0.51, over the limit of $0.26 (4× the $0.07 going rate). The next defect should cost about $0.51. `skulkr scour report text.synthetic` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.27 |    $0.03 |     1.9 |
|   3 | codex  |        9 |   5 |       13 |   9 |   4 |       19.8 |    6.8 |    36.7% | $0.39 |    $0.05 |     2.3 |
|   4 | codex  |        7 |   2 |       15 |   7 |   7 |       17.6 |    2.6 |    17.5% | $0.41 |    $0.07 |     2.2 |
|   5 | codex  |        8 |   2 |       17 |   6 |   8 |       18.8 |    1.8 |    11.3% | $0.43 |    $0.09 |     2.6 |
|   6 | codex  |        9 |   3 |       20 |   7 |   8 |       22.6 |    2.6 |    11.7% | $0.64 |    $0.11 |     2.3 |
|   7 | codex  |       10 |   3 |       23 |   9 |   5 |       29.9 |    6.9 |    14.9% | $0.69 |    $0.12 |     3.0 |
|   8 | codex  |        9 |   2 |       25 |  11 |   4 |       38.2 |   13.2 |    16.6% | $0.74 |    $0.14 |     2.9 |
|   9 | codex  |        3 |   3 |       28 |  14 |   4 |       49.8 |   21.8 |    20.7% | $0.48 |    $0.14 |     2.1 |
|  10 | codex  |        3 |   2 |       30 |  15 |   5 |       50.3 |   20.3 |    21.2% | $0.38 |    $0.15 |     1.2 |
|  11 | codex  |        3 |   3 |       33 |  18 |   5 |       62.5 |   29.5 |    24.7% | $0.44 |    $0.15 |     1.7 |
|  12 | codex  |        3 |   2 |       35 |  20 |   4 |       80.8 |   45.8 |    26.8% | $0.42 |    $0.15 |     1.7 |
|  13 | codex  |        2 |   1 |       36 |  20 |   5 |       72.9 |   36.9 |    25.9% | $0.48 |    $0.16 |     1.8 |
|  14 | codex  |        3 |   0 |       36 |  18 |   6 |       61.1 |   25.1 |    22.2% | $0.36 |    $0.17 |     1.4 |
|  15 | codex  |        2 |   0 |       36 |  17 |   7 |       55.3 |   19.3 |    20.3% | $0.32 |    $0.18 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       11 |       16.1 |    5.1 |    27.1% |       – |
| all sources | Chao2     |        16 |       36 |       15.0 |   19.4 |    20.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                            | where                                                       | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|------:|------:|----------|
| D1  | Backtracking cluster slots can paint the same decoration twice                                                                    | packages/text/src/textClusters.ts:140 (clustersOf)          |     2 |     6 | medium   |
| D2  | An attached right-to-left mark reverses an English word in an RTL label                                                           | packages/text/src/visualGraphemes.ts:37 (visualGraphemes)   |     2 |     2 | low      |
| D3  | First conversion can silently omit an uncached fallback glyph                                                                     | packages/text/src/textToPath.ts:146 (walkOutlines)          |     2 |     7 | medium   |
| D4  | Painted outline export applies the glyph stroke to underline rectangles                                                           | packages/text/src/textToPath.ts:150 (walkOutlines)          |     2 |     4 | medium   |
| D5  | An empty styled run can prevent otherwise valid text from outlining                                                               | packages/text/src/textToPath.ts:102 (outlineLayoutInput)    |     2 |     2 | low      |
| D6  | Cluster extraction does quadratic work on long lines with many distinct paints                                                    | packages/text/src/textClusters.ts:131 (clustersOf)          |     2 |     3 | medium   |
| D7  | Cluster extraction rescans every decoration rule for every slot                                                                   | packages/text/src/textClusters.ts:140 (clustersOf)          |     2 |     3 | low      |
| D8  | Text stroke documentation gives the wrong below-threshold behavior                                                                | packages/text/src/textStyle.ts:205 (TextPaint.stroke)       |     2 |     4 | low      |
| D9  | Cluster positions ignore the line's horizontal alignment.                                                                         | packages/text/src/textClusters.ts:153 (clustersOf)          |     3 |     1 | medium   |
| D10 | An unavailable font on a discarded line prevents extraction of the first line's clusters.                                         | packages/text/src/textClusters.ts:103 (clustersOf)          |     3 |     3 | medium   |
| D11 | The letter spacing documentation incorrectly promises spacing inside grapheme clusters.                                           | packages/text/src/textStyle.ts:90 (TextStyle.letterSpacing) |     3 |     3 | low      |
| D12 | Registering bidi causes standalone break-opportunity graphemes to be dropped.                                                     | packages/text/src/visualGraphemes.ts:34 (visualGraphemes)   |     3 |     1 | low      |
| D13 | Paint-split outline extraction attributes its errors to a different API.                                                          | packages/text/src/textToPath.ts:129 (walkOutlines)          |     3 |     2 | low      |
| D14 | RTL cluster slots can start at a pen position inside the cluster.                                                                 | packages/text/src/textClusters.ts:125 (clustersOf)          |     4 |     2 | low      |
| D15 | Relative font weights resolve differently on the canvas and in the edit overlay.                                                  | packages/text/src/textStyle.ts:286 (fontString)             |     4 |     4 | low      |
| D16 | Outline preparation skips a substitute font while it is loading.                                                                  | packages/text/src/textToPath.ts:78 (facesOf)                |     5 |     4 | medium   |
| D17 | A direction mark can suppress mirroring of the bracket it follows.                                                                | packages/text/src/visualGraphemes.ts:39 (visualGraphemes)   |     5 |     1 | low      |
| D18 | Curved RTL labels mirror brackets twice, so they come out facing the wrong way                                                    | packages/text/src/visualGraphemes.ts:39 (visualGraphemes)   |     6 |     1 | medium   |
| D19 | Synthetic bold can leave a hole where a glyph's counter should have closed                                                        | packages/text/src/syntheticBold.ts:46 (emboldenGlyph)       |     6 |     1 | low      |
| D20 | Center anchoring ignores baseline shift and misses the shifted text's x-height midpoint                                           | packages/text/src/textClusters.ts:156 (clustersOf)          |     6 |     1 | medium   |
| D21 | Synthetic bold geometry for the atlas bevels sharp glyph tips that the distance field keeps pointed                               | packages/text/src/syntheticBold.ts:48 (emboldenGlyph)       |     7 |     1 | low      |
| D22 | The resolved style is writable, so mutating it overwrites the global text-style defaults                                          | packages/text/src/textStyle.ts:227 (resolveTextStyle)       |     7 |     1 | medium   |
| D23 | A replacement bidi engine can return an out-of-range position that visualGraphemes never validates                                | packages/text/src/visualGraphemes.ts:39 (visualGraphemes)   |     7 |     1 | low      |
| D24 | Text-on-path slots split a ligature's advance across its clusters but move the whole ligature outline with one slot               | packages/text/src/textClusters.ts:115 (clustersOf)          |     8 |     1 | medium   |
| D25 | textToPath docs say whitespace returns an empty path even when a decoration rule is drawn under it                                | packages/text/src/textToPath.ts:175 (textToPath)            |     8 |     1 | low      |
| D26 | A pending lazy atlas can make loaded glyph outlines disappear                                                                     | packages/text/src/textToPath.ts:131 (walkOutlines)          |     9 |     1 | medium   |
| D27 | A backward pen movement can drop an underline outside earlier slots                                                               | packages/text/src/textClusters.ts:119 (ruleCutter)          |     9 |     4 | medium   |
| D28 | Each cluster allocates and scans buckets for every paint on the node                                                              | packages/text/src/textClusters.ts:197 (clustersOf)          |     9 |     3 | medium   |
| D29 | Text outline preloading misses per-character fallback faces                                                                       | packages/text/src/textToPath.ts:215 (loadTextOutlines)      |    10 |     2 | medium   |
| D30 | Text stroke documentation omits supported screen-pixel widths                                                                     | packages/text/src/textStyle.ts:205 (TextPaint)              |    10 |     1 | low      |
| D31 | First-line cluster extraction requires outlines for runs that fall only on later wrapped lines                                    | packages/text/src/textClusters.ts:162 (clustersOf)          |    11 |     2 | medium   |
| D32 | A lazy atlas variant hides the outline face from the preload, so its outlines are not loaded                                      | packages/text/src/textToPath.ts:77 (facesOf)                |    11 |     2 | medium   |
| D33 | Grouping outlines by paint flattens overlaps between translucent decorations and glyphs                                           | packages/text/src/textToPath.ts:157 (walkOutlines)          |    11 |     1 | medium   |
| D34 | A spaces-only label can throw instead of returning the empty path the contract promises                                           | packages/text/src/textToPath.ts:130 (walkOutlines)          |    12 |     1 | low      |
| D35 | The resolved style's type is writable although the defaults it can return are frozen, so a write that typechecks fails at runtime | packages/text/src/textStyle.ts:230 (resolveTextStyle)       |    12 |     1 | low      |
| D36 | Outline preloading collects faces from empty runs, so it waits for fonts no glyph uses                                            | packages/text/src/textToPath.ts:75 (facesOf)                |    13 |     1 | low      |
