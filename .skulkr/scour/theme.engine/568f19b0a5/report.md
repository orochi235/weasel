# theme.engine: saturation

Repeated blind reviews of the area `theme.engine` (31 files, 3262 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report theme.engine` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.2 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.93 |    $0.72 |     5.0 |
|   3 | claude |        3 |   3 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $1.09 |    $0.54 |     4.3 |
|   4 | claude |        2 |   0 |        6 |   4 |   2 |        9.0 |    3.0 |    37.5% | $1.71 |    $0.82 |     6.9 |
|   5 | claude |        1 |   0 |        6 |   4 |   1 |        8.4 |    2.4 |    39.5% | $1.32 |    $1.04 |     5.9 |
|   6 | claude |        5 |   4 |       10 |   8 |   1 |       21.7 |   11.7 |    54.4% | $1.38 |    $0.77 |     5.8 |
|   7 | claude |        1 |   1 |       11 |   9 |   1 |       26.4 |   15.4 |    57.9% | $1.23 |    $0.81 |     5.0 |
|   8 | claude |        1 |   0 |       11 |   9 |   0 |       42.5 |   31.5 |    54.3% | $0.97 |    $0.90 |     4.1 |
|   9 | claude |        2 |   0 |       11 |   9 |   0 |       43.0 |   32.0 |    48.5% | $1.30 |    $1.01 |     5.1 |
|  10 | claude |        2 |   1 |       12 |  10 |   0 |       52.5 |   40.5 |    48.8% | $0.86 |    $1.00 |     3.3 |
|  11 | claude |        3 |   2 |       14 |  11 |   1 |       39.0 |   25.0 |    45.0% | $1.09 |    $0.94 |     4.1 |
|  12 | claude |        3 |   0 |       14 |   9 |   2 |       32.6 |   18.6 |    30.9% | $0.96 |    $1.00 |     3.9 |
|  13 | claude |        4 |   2 |       16 |  11 |   2 |       43.9 |   27.9 |    33.4% | $1.60 |    $0.98 |     7.2 |
|  14 | claude |        3 |   1 |       17 |  11 |   3 |       35.7 |   18.7 |    30.2% | $1.69 |    $1.02 |     6.3 |
|  15 | claude |        3 |   1 |       18 |  12 |   2 |       51.6 |   33.6 |    30.1% | $1.38 |    $1.04 |     5.4 |
|  16 | claude |        3 |   0 |       18 |  11 |   3 |       36.9 |   18.9 |    24.7% | $1.61 |    $1.13 |     7.3 |
|  17 | codex  |        1 |   0 |       18 |  10 |   4 |       29.8 |   11.8 |    21.6% | $0.15 |    $1.14 |     0.1 |
|  18 | codex  |       14 |  12 |       30 |  22 |   2 |      144.3 |  114.3 |    37.5% | $0.42 |    $0.70 |     2.1 |
|  19 | codex  |       13 |   6 |       36 |  22 |   8 |       64.7 |   28.7 |    29.8% | $0.46 |    $0.59 |     1.9 |
|  20 | codex  |       11 |   2 |       38 |  21 |   6 |       72.9 |   34.9 |    24.9% | $0.42 |    $0.57 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       22 |       35.5 |   13.5 |    25.2% |       – |
| all sources    | Chao2     |        20 |       38 |       20.0 |  168.0 |    81.6% |       – |
| codex × claude | Chapman   |         – |       38 |      206.0 |  168.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                                                                    | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | DTCG alias points into the type group of the target's first axis branch, not the type group the target is emitted under for that variant                                  | packages/theme/src/engine/emit/dtcg.ts:62                                                                                |     1 |     5 |      0 | medium   |
| D2  | A non-default theme stamped on the root with no axis attribute shows the default theme's values for every axis-varying token it changes                                   | packages/theme/src/engine/emit/css.ts:167 (defaultsBlock), :root block at css.ts:233                                     |     2 |     0 |      6 | medium   |
| D3  | A contrast rule on a ramp with empty `steps` reports `contrast-unmet` with `picked: undefined` plus a second misleading issue                                             | packages/theme/src/engine/semantics.ts:229 (deriveOne, contrast branch)                                                  |     2 |     0 |      2 | low      |
| D4  | An element that stamps one axis resets tokens that also vary on another axis to that other axis's default, overriding the value an outer element set                      | packages/theme/src/engine/emit/css.ts:203 (blocks)                                                                       |     3 |     0 |      1 | medium   |
| D5  | The var() expansion that decides which tokens a theme redeclares misses var() references that have a fallback or inner whitespace, so dependent tokens are not redeclared | packages/theme/src/engine/emit/css.ts:84 (Resolved.expanded)                                                             |     3 |     0 |      4 | medium   |
| D6  | generateTokens throws instead of returning problems when the root is missing or a theme extends an unknown theme                                                          | packages/theme/src/engine/emit/tokens.ts:27 (generateTokens)                                                             |     3 |     0 |     12 | low      |
| D7  | An element carrying an axis attribute nested inside a non-default theme matches the default theme's axis blocks and shows the default theme's values                      | packages/theme/src/engine/emit/css.ts:253 (emitCss, default theme's blocks selector) and :269 (other themes' blocks)     |     6 |     1 |      2 | medium   |
| D8  | A ramp entry with bad `steps` is not reported while any other parameter of the entry fails to settle                                                                      | packages/theme/src/engine/derive.ts:46 (settleEntry)                                                                     |     6 |     0 |      1 | low      |
| D9  | A semantic or component with no type is reported as `untyped-pin` instead of as untyped                                                                                   | packages/theme/src/engine/references.ts:83 (inferTypes)                                                                  |     6 |     0 |      1 | low      |
| D10 | A lightness ramp's `lightness` and `curve` values are never range-checked, though the lightness of categorical anchors is                                                 | packages/theme/src/engine/entries.ts:121 (rampColors, lightness branch)                                                  |     6 |     0 |      1 | low      |
| D11 | A color scheme spread across two axes is never reported by derive, so generateTokens throws from emitCss instead of returning it as a problem                             | packages/theme/src/engine/emit/css.ts:49 (checkSchemes)                                                                  |     7 |     0 |      1 | low      |
| D12 | A categorical ramp with more anchors than steps loses the whole hue search, not just the extra anchors                                                                    | packages/theme/src/engine/entries.ts:178 (rampColors, categorical branch)                                                |    10 |     0 |      1 | medium   |
| D13 | Semantic contrast rules and checks reject short (#rgb) and 8-digit hex colors as not solid, though the kit's hex reader accepts them                                      | packages/theme/src/engine/semantics.ts:12 (HEX, used by color in deriveSemantics and solid in checkSemantics)            |    11 |     0 |      2 | medium   |
| D14 | generateTokens throws on a reference cycle or a dangling reference instead of returning them as problems                                                                  | packages/theme/src/engine/emit/tokens.ts:33 (generateTokens)                                                             |    11 |     0 |      4 | low      |
| D15 | bake yields zero tokens when any axis has no values yet, as happens in the editor while an axis is being added                                                            | packages/theme/src/engine/bake.ts:45 (table, bakeOver selections)                                                        |    13 |     0 |      1 | medium   |
| D16 | axisDependencies treats var(--wzl-…) and {name} text inside descriptions as references                                                                                    | packages/theme/src/engine/deps.ts:32 (scan)                                                                              |    13 |     0 |      1 | low      |
| D17 | derive at an axis value that only a child theme adds reports every inherited `by` entry as missing, though at runtime the parent is read at its default there             | packages/theme/src/engine/merge.ts:83 (fold), packages/theme/src/engine/derive.ts:118 (derive)                           |    14 |     0 |      1 | medium   |
| D18 | The hue-gap gate measures a neutral (achromatic) anchor at its hue, which is meaningless, so the gap check is computed against noise                                      | packages/theme/src/engine/color/hueSearch.ts:228 (searchHues), packages/theme/src/engine/color/hueSearch.ts:45 (measure) |    15 |     0 |      1 | medium   |
| D19 | A descendant theme's new axis value leaves inherited aliases stale in the emitted CSS                                                                                     | packages/theme/src/engine/emit/css.ts:320 (emitCss)                                                                      |    18 |     3 |      0 | high     |
| D20 | Dependency analysis drops an inherited step where a grandchild's new axis value exposes it                                                                                | packages/theme/src/engine/merge.ts:117 (fold)                                                                            |    18 |     1 |      0 | low      |
| D21 | Ramp step, offset and contrast rules silently discard their declared type                                                                                                 | packages/theme/src/engine/semantics.ts:303 (atStep)                                                                      |    18 |     3 |      0 | low      |
| D22 | Offsets cannot follow a literal semantic alias to a ramp step                                                                                                             | packages/theme/src/engine/semantics.ts:131 (deriveOne)                                                                   |    18 |     3 |      0 | medium   |
| D23 | A ramp step's pin is skipped when an offset finds its starting position                                                                                                   | packages/theme/src/engine/semantics.ts:96 (positionAt)                                                                   |    18 |     1 |      0 | medium   |
| D24 | An identity alpha disqualifies solid colors from contrast rules and audits                                                                                                | packages/theme/src/engine/semantics.ts:84 (solid), packages/theme/src/engine/semantics.ts:250 (checkSemantics)           |    18 |     2 |      0 | medium   |
| D25 | A contrast rule chooses the farther passing step when both sides pass                                                                                                     | packages/theme/src/engine/semantics.ts:195 (deriveOne)                                                                   |    18 |     3 |      0 | medium   |
| D26 | An axis value named description hides the dependencies in its branch                                                                                                      | packages/theme/src/engine/deps.ts:49 (scan)                                                                              |    18 |     3 |      0 | medium   |
| D27 | A pin with no type can make its alias inherit the wrong type                                                                                                              | packages/theme/src/engine/semantics.ts:135 (deriveOne), packages/theme/src/engine/references.ts:43 (inferTypes)          |    18 |     1 |      0 | low      |
| D28 | A later literal anchor name can be taken by an earlier duplicate's generated name                                                                                         | packages/theme/src/engine/color/hueNames.ts:17 (uniqueNames)                                                             |    18 |     1 |      0 | low      |
| D29 | A failed step list loses the concrete names supplied by seeds                                                                                                             | packages/theme/src/engine/derive.ts:47 (settleEntry), packages/theme/src/engine/tokenSink.ts:36 (failEntry)              |    18 |     2 |      0 | medium   |
| D30 | A categorical ramp's fallback discards the placements that came closest to the gates                                                                                      | packages/theme/src/engine/color/generate.ts:178 (generate)                                                               |    18 |     1 |      0 | low      |
| D31 | A non-default theme's native color scheme is lost on a descendant mode stamp                                                                                              | packages/theme/src/engine/emit/css.ts:206 (blocks)                                                                       |    19 |     1 |      0 | medium   |
| D32 | A seed that supplies an alias hides its target's dependencies from axisDependencies                                                                                       | packages/theme/src/engine/deps.ts:241 (axisDependencies)                                                                 |    19 |     2 |      0 | medium   |
| D33 | A partial child component suppresses the inherited producer even where the child has no value                                                                             | packages/theme/src/engine/merge.ts:25 (ownTokens)                                                                        |    19 |     2 |      0 | medium   |
| D34 | A zero-step offset fails when both ramp ends have the same lightness                                                                                                      | packages/theme/src/engine/semantics.ts:168 (deriveOne)                                                                   |    19 |     1 |      0 | low      |
| D35 | A generated alias can fail contrast selection solely because its reference chain is long                                                                                  | packages/theme/src/engine/semantics.ts:77 (deriveSemantics)                                                              |    19 |     1 |      0 | low      |
| D36 | Offset position lookup mistakes a scale token for a failed ramp's step                                                                                                    | packages/theme/src/engine/semantics.ts:87 (rampStep)                                                                     |    19 |     1 |      0 | low      |
| D37 | Contrast selection rejects a valid ramp whose two endpoints have the same lightness                                                                                       | packages/theme/src/engine/semantics.ts:187 (deriveOne)                                                                   |    20 |     1 |      0 | low      |
| D38 | generateTokens throws after validation when a root theme has a case-conflicting sibling axis, instead of returning it as a problem                                        | packages/theme/src/engine/emit/tokens.ts:55 (generateTokens)                                                             |    20 |     1 |      0 | medium   |
