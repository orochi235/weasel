# text.synthetic: saturation

Repeated blind reviews of the area `text.synthetic` (7 files, 820 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D3 has been found 7 times, so it goes to a spot fix first. The next defect should cost about $0.33. `skulkr scour report text.synthetic` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       25 |       38.4 |   13.4 |    16.8% |       – |
| all sources | Chao2     |         9 |       25 |        8.0 |   13.4 |    16.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|------:|------:|----------|
| D1  | Backtracking cluster slots can paint the same decoration twice                                                      | packages/text/src/textClusters.ts:140 (clustersOf)          |     2 |     6 | medium   |
| D2  | An attached right-to-left mark reverses an English word in an RTL label                                             | packages/text/src/visualGraphemes.ts:37 (visualGraphemes)   |     2 |     2 | low      |
| D3  | First conversion can silently omit an uncached fallback glyph                                                       | packages/text/src/textToPath.ts:146 (walkOutlines)          |     2 |     7 | medium   |
| D4  | Painted outline export applies the glyph stroke to underline rectangles                                             | packages/text/src/textToPath.ts:150 (walkOutlines)          |     2 |     4 | medium   |
| D5  | An empty styled run can prevent otherwise valid text from outlining                                                 | packages/text/src/textToPath.ts:102 (outlineLayoutInput)    |     2 |     2 | low      |
| D6  | Cluster extraction does quadratic work on long lines with many distinct paints                                      | packages/text/src/textClusters.ts:131 (clustersOf)          |     2 |     3 | medium   |
| D7  | Cluster extraction rescans every decoration rule for every slot                                                     | packages/text/src/textClusters.ts:140 (clustersOf)          |     2 |     3 | low      |
| D8  | Text stroke documentation gives the wrong below-threshold behavior                                                  | packages/text/src/textStyle.ts:205 (TextPaint.stroke)       |     2 |     4 | low      |
| D9  | Cluster positions ignore the line's horizontal alignment.                                                           | packages/text/src/textClusters.ts:153 (clustersOf)          |     3 |     1 | medium   |
| D10 | An unavailable font on a discarded line prevents extraction of the first line's clusters.                           | packages/text/src/textClusters.ts:103 (clustersOf)          |     3 |     3 | medium   |
| D11 | The letter spacing documentation incorrectly promises spacing inside grapheme clusters.                             | packages/text/src/textStyle.ts:90 (TextStyle.letterSpacing) |     3 |     3 | low      |
| D12 | Registering bidi causes standalone break-opportunity graphemes to be dropped.                                       | packages/text/src/visualGraphemes.ts:34 (visualGraphemes)   |     3 |     1 | low      |
| D13 | Paint-split outline extraction attributes its errors to a different API.                                            | packages/text/src/textToPath.ts:129 (walkOutlines)          |     3 |     2 | low      |
| D14 | RTL cluster slots can start at a pen position inside the cluster.                                                   | packages/text/src/textClusters.ts:125 (clustersOf)          |     4 |     2 | low      |
| D15 | Relative font weights resolve differently on the canvas and in the edit overlay.                                    | packages/text/src/textStyle.ts:286 (fontString)             |     4 |     4 | low      |
| D16 | Outline preparation skips a substitute font while it is loading.                                                    | packages/text/src/textToPath.ts:78 (facesOf)                |     5 |     4 | medium   |
| D17 | A direction mark can suppress mirroring of the bracket it follows.                                                  | packages/text/src/visualGraphemes.ts:39 (visualGraphemes)   |     5 |     1 | low      |
| D18 | Curved RTL labels mirror brackets twice, so they come out facing the wrong way                                      | packages/text/src/visualGraphemes.ts:39 (visualGraphemes)   |     6 |     1 | medium   |
| D19 | Synthetic bold can leave a hole where a glyph's counter should have closed                                          | packages/text/src/syntheticBold.ts:46 (emboldenGlyph)       |     6 |     1 | low      |
| D20 | Center anchoring ignores baseline shift and misses the shifted text's x-height midpoint                             | packages/text/src/textClusters.ts:156 (clustersOf)          |     6 |     1 | medium   |
| D21 | Synthetic bold geometry for the atlas bevels sharp glyph tips that the distance field keeps pointed                 | packages/text/src/syntheticBold.ts:48 (emboldenGlyph)       |     7 |     1 | low      |
| D22 | The resolved style is writable, so mutating it overwrites the global text-style defaults                            | packages/text/src/textStyle.ts:227 (resolveTextStyle)       |     7 |     1 | medium   |
| D23 | A replacement bidi engine can return an out-of-range position that visualGraphemes never validates                  | packages/text/src/visualGraphemes.ts:39 (visualGraphemes)   |     7 |     1 | low      |
| D24 | Text-on-path slots split a ligature's advance across its clusters but move the whole ligature outline with one slot | packages/text/src/textClusters.ts:115 (clustersOf)          |     8 |     1 | medium   |
| D25 | textToPath docs say whitespace returns an empty path even when a decoration rule is drawn under it                  | packages/text/src/textToPath.ts:175 (textToPath)            |     8 |     1 | low      |
