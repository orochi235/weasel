# text-shaping: saturation

Repeated blind reviews of the area `text-shaping` (5 files, 493 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.28. `skulkr scour report text-shaping` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | claude |        3 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.05 |    $0.32 |     2.7 |
|   3 | claude |        3 |   3 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $1.03 |    $0.33 |     3.8 |
|   4 | claude |        1 |   0 |        7 |   6 |   1 |       12.6 |    5.6 |    67.5% | $0.78 |    $0.44 |     2.5 |
|   5 | claude |        2 |   1 |        8 |   7 |   0 |       24.8 |   16.8 |    64.6% | $1.10 |    $0.52 |     2.7 |
|   6 | claude |        2 |   0 |        8 |   6 |   1 |       14.3 |    6.3 |    46.9% | $0.77 |    $0.62 |     2.4 |
|   7 | claude |        1 |   0 |        8 |   6 |   0 |       20.9 |   12.9 |    43.3% | $0.67 |    $0.70 |     2.2 |
|   8 | claude |        2 |   1 |        9 |   6 |   1 |       15.6 |    6.6 |    38.2% | $0.79 |    $0.71 |     2.9 |
|   9 | claude |        2 |   0 |        9 |   4 |   3 |       11.4 |    2.4 |    19.8% | $0.66 |    $0.79 |     2.2 |
|  10 | codex  |        1 |   1 |       10 |   5 |   3 |       13.8 |    3.8 |    24.5% | $0.15 |    $0.72 |     0.1 |
|  11 | codex  |        4 |   4 |       14 |   9 |   3 |       26.3 |   12.3 |    38.4% | $0.27 |    $0.53 |     1.2 |
|  12 | codex  |        3 |   2 |       16 |  10 |   4 |       27.5 |   11.5 |    37.3% | $0.28 |    $0.49 |     1.3 |
|  13 | codex  |        5 |   0 |       16 |   6 |   7 |       18.4 |    2.4 |    16.7% | $0.30 |    $0.50 |     1.2 |
|  14 | codex  |        3 |   0 |       16 |   6 |   5 |       19.3 |    3.3 |    16.1% | $0.25 |    $0.52 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        7 |        7.8 |    0.8 |     8.3% |       – |
| all sources    | Chao2     |        14 |       16 |       14.0 |   64.0 |    80.0% |       – |
| codex × claude | Chapman   |         – |       16 |       80.0 |   64.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                | where                                                                                          | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Feature validation accepts an embedded U+0000, so HarfBuzz parses a truncated feature string and shape applies it instead of rejecting it, caching under the full string              | packages/text-shaping/src/shaper.ts:123                                                        |     1 |     1 |      0 | low      |
| D2  | SCRIPT_NAMES says it covers every script through Unicode 17 but leaves out Chisoi                                                                                                     | packages/text-shaping/src/scripts.ts:14 (SCRIPT_NAMES)                                         |     2 |     0 |      2 | low      |
| D3  | Each script piece copies the whole text into the WebAssembly heap instead of only that piece                                                                                          | packages/text-shaping/src/shaper.ts:166 (HarfBuzzShaper.#piece)                                |     2 |     0 |      3 | medium   |
| D4  | HarfBuzz buffers are never freed explicitly, only when garbage-collector finalizers run                                                                                               | packages/text-shaping/src/shaper.ts:165 (HarfBuzzShaper.#piece)                                |     2 |     0 |      2 | low      |
| D5  | glyphD caches an entry for every gid a caller passes, valid or not, with no bound                                                                                                     | packages/text-shaping/src/shaper.ts:216 (HarfBuzzShaper.glyphD)                                |     3 |     0 |      4 | low      |
| D6  | Face cache keyed by ArrayBuffer identity returns the old font when the buffer is reused with new bytes, since HarfBuzz holds a copy                                                   | packages/text-shaping/src/shaper.ts:116 (HarfBuzzShaper.#face)                                 |     3 |     0 |      1 | low      |
| D7  | hasFeature answers false for kerning HarfBuzz applies from a legacy kern table or AAT morx/kerx                                                                                       | packages/text-shaping/src/shaper.ts:124 (HarfBuzzShaper.#face features set), :232 (hasFeature) |     3 |     0 |      2 | low      |
| D8  | The per-face shaping cache is capped only by entry count, and each key holds the whole shaped text, so its memory grows with text length                                              | packages/text-shaping/src/shaper.ts:150 (HarfBuzzShaper.shape)                                 |     5 |     0 |      1 | low      |
| D9  | glyphD accepts a non-integer or NaN gid, draws another glyph's outline, and caches it under the invalid key                                                                           | packages/text-shaping/src/shaper.ts:216 (HarfBuzzShaper.glyphD)                                |     8 |     0 |      1 | low      |
| D10 | The per-face shape cache is limited by entry count without accounting for entry size, so full-text keys and shaped results of long texts can hold substantial memory before it clears | packages/text-shaping/src/shaper.ts:145, 149-151 (HarfBuzzShaper.shape)                        |    10 |     1 |      0 | –        |
| D11 | A closing bracket can inherit its direction from a different paragraph                                                                                                                | packages/text-shaping/src/scripts.ts:99 (scriptPieces)                                         |    11 |     1 |      0 | medium   |
| D12 | Malformed ASCII language tags are accepted and can silently select localized glyphs                                                                                                   | packages/text-shaping/src/shaper.ts:150 (HarfBuzzShaper.shape)                                 |    11 |     2 |      0 | low      |
| D13 | A positive property-run override can make a correct shaper fail the property test's coverage check                                                                                    | packages/text-shaping/src/pbt.fixture.ts:9 (runs)                                              |    11 |     2 |      0 | low      |
| D14 | Distinct valid language tags accumulate for the lifetime of the shaper with no bound                                                                                                  | packages/text-shaping/src/shaper.ts:191 (HarfBuzzShaper.#piece)                                |    11 |     4 |      0 | low      |
| D15 | The bracket generator treats guillemets as a Unicode bidi bracket pair                                                                                                                | packages/text-shaping/src/pbt.fixture.ts:55 (bracketed)                                        |    12 |     3 |      0 | low      |
| D16 | A restored script is lost when a bracket and digits form their own piece                                                                                                              | packages/text-shaping/src/shaper.ts:193 (HarfBuzzShaper.#piece)                                |    12 |     3 |      0 | medium   |
