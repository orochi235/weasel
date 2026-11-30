# theme.part1: saturation

Repeated blind reviews of the area `theme.part1` (28 files, 6376 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.17, or 40 occasions have run.
Stopped: D12 has been found 6 times, so it goes to a spot fix first. The next defect should cost about $0.71. `skulkr scour report theme.part1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.2 |
|   2 | claude |        8 |   8 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $2.13 |    $0.23 |     3.3 |
|   3 | claude |        8 |   5 |       15 |  12 |   3 |       31.0 |   16.0 |    53.3% | $0.97 |    $0.22 |     2.8 |
|   4 | claude |        8 |   4 |       19 |  12 |   5 |       29.8 |   10.8 |    33.5% | $0.91 |    $0.22 |     3.3 |
|   5 | claude |        7 |   2 |       21 |  12 |   5 |       32.5 |   11.5 |    28.4% | $0.76 |    $0.24 |     2.4 |
|   6 | claude |       11 |   4 |       25 |  14 |   5 |       41.3 |   16.3 |    26.1% | $0.93 |    $0.24 |     3.4 |
|   7 | claude |        9 |   2 |       27 |  15 |   4 |       51.1 |   24.1 |    24.6% | $1.17 |    $0.26 |     3.6 |
|   8 | claude |        9 |   1 |       28 |  16 |   3 |       65.3 |   37.3 |    23.4% | $0.92 |    $0.29 |     3.1 |
|   9 | claude |        6 |   1 |       29 |  16 |   3 |       66.9 |   37.9 |    21.5% | $0.90 |    $0.31 |     2.9 |
|  10 | claude |        9 |   1 |       30 |  15 |   5 |       50.3 |   20.3 |    17.2% | $0.74 |    $0.32 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         9 |       28 |       43.0 |   15.0 |    15.0% |       – |
| all sources    | Chao2     |        10 |       30 |       50.3 |   20.3 |    17.2% |       – |
| codex × claude | Chapman   |         – |       30 |       86.0 |   56.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                  | where                                                                                           | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Bake key concatenates raw axis selections with ',' and '=' delimiters, so distinct selections whose values contain those characters collide, and one selection's bake row overwrites the other's tokens | packages/theme/src/axes.ts:115 (axis choice bake key)                                           |     1 |     1 |      0 | low      |
| D2  | DTCG override keys use the same unescaped ',' and '=' delimiter convention, so variants whose values contain those characters can lose their identity                                                   | packages/theme DTCG import override keys                                                        |     1 |     1 |      0 | low      |
| D3  | fromDtcg drops the base theme's color-scheme for every mode a document declares without the axes extension                                                                                              | packages/theme/src/fromDtcg.ts:115 (fromDtcg, modeAxis)                                         |     2 |     0 |      2 | medium   |
| D4  | flattenTokens silently drops every token inside a nested group                                                                                                                                          | packages/theme/src/dtcg/flatten.ts:35 (flattenTokens)                                           |     2 |     0 |      7 | medium   |
| D5  | fonts.css gives a separately themed subtree its own font-family but leaves it with the page's font-weight                                                                                               | packages/theme/src/fonts.css:16 (:where([data-wzl-theme]))                                      |     2 |     0 |      8 | medium   |
| D6  | parseTokenValue turns blank cubic-bezier parts into 0 instead of keeping the half-typed text                                                                                                            | packages/theme/src/dtcg/value.ts:72 (parseTokenValue)                                           |     2 |     0 |      9 | medium   |
| D7  | readFontStack throws a RangeError on an out-of-range hex escape in edited text                                                                                                                          | packages/theme/src/dtcg/value.ts:37 (readFontStack, via parseTokenValue)                        |     2 |     0 |      5 | low      |
| D8  | colorAt on a ramp list returns undefined instead of throwing when the resolved theme lacks the step's token                                                                                             | packages/theme/src/colorList.ts:31 (colorAt)                                                    |     2 |     0 |      5 | low      |
| D9  | parseBoxShadow reads NONE / None as a shadow layer and throws                                                                                                                                           | packages/theme/src/boxShadow.ts:76 (parseBoxShadow)                                             |     2 |     0 |      1 | low      |
| D10 | tokens.css's theme block leaves out mode-invariant tokens, so a static data-wzl-theme='weasel' subtree inside another theme inherits that theme's primitives                                            | packages/theme/src/generated/tokens.css:252 (:where([data-wzl-theme='weasel']))                 |     2 |     0 |      4 | low      |
| D11 | parseTokenValue quotes a var() inside a font stack, so editing the built-in font-numeric token breaks it                                                                                                | packages/theme/src/dtcg/value.ts:20 (readFontStack) and :9 (fontStack)                          |     3 |     0 |      4 | medium   |
| D12 | fromDtcg accepts a mode named `by` (and other refused values) when the name comes from `modes` keys                                                                                                     | packages/theme/src/fromDtcg.ts:94 (fromDtcg, modeNames / tokenIn)                               |     3 |     0 |      6 | low      |
| D13 | colorSourceCss hangs on a negative or fractional index into an endless palette sequence                                                                                                                 | packages/theme/src/colorSource.ts:107 (nth), via namedThemeRef at :143                          |     3 |     0 |      2 | medium   |
| D14 | A generated-colors list with by-axis gates spreads the branch keys into the generator's constraints                                                                                                     | packages/theme/src/colorListItems.ts:52 (generatedColors)                                       |     3 |     0 |      4 | low      |
| D15 | Percentage mix tokens are typed `number` in some manifest entries and `dimension` in others                                                                                                             | packages/theme/src/generated/manifest.ts:72, :88 vs :128                                        |     3 |     0 |      1 | low      |
| D16 | flattenTokens silently drops tokens placed at the document root                                                                                                                                         | packages/theme/src/dtcg/flatten.ts:32 (flattenTokens)                                           |     4 |     0 |      2 | medium   |
| D17 | A GeneratedColors list ignores gates that name a seed                                                                                                                                                   | packages/theme/src/colorListItems.ts:52 (generatedColors)                                       |     4 |     0 |      1 | low      |
| D18 | blendTheme blends integer-only tokens into fractional values CSS rejects                                                                                                                                | packages/theme/src/blendTheme.ts:33 (blendNumbers)                                              |     4 |     0 |      2 | low      |
| D19 | colorAt / colorCssAt return undefined for a non-finite index because wrap does not handle it                                                                                                            | packages/theme/src/colorListItems.ts:43 (wrap)                                                  |     4 |     0 |      1 | low      |
| D20 | font-numeric's manifest description says Oswald Tabular carries only digits and U+2007, but faces.css also maps + and −                                                                                 | packages/theme/src/generated/manifest.ts (--wzl-font-numeric) / packages/theme/src/faces.css:20 |     5 |     0 |      4 | low      |
| D21 | applyTheme with weights stamps color-scheme from the unblended selection rather than the blended result                                                                                                 | packages/theme/src/applyTheme.ts:107 (applyTheme)                                               |     5 |     0 |      1 | low      |
| D22 | readFontStack turns a `\0` escape into a NUL character instead of U+FFFD                                                                                                                                | packages/theme/src/dtcg/value.ts:39 (readFontStack)                                             |     6 |     0 |      1 | low      |
| D23 | A ramp with no steps yields the property name `--wzl-<ramp>-undefined`                                                                                                                                  | packages/theme/src/colorListItems.ts:94 (pickStep)                                              |     6 |     0 |      1 | low      |
| D24 | fromDtcg accepts any object as a tint list without validating it, so colorAt later answers undefined                                                                                                    | packages/theme/src/fromDtcg.ts:77 (readTints)                                                   |     6 |     0 |      1 | low      |
| D25 | The manifest groups the info tokens apart from the other status colors                                                                                                                                  | packages/theme/src/generated/manifest.ts:105 (`--wzl-info-base`, `--wzl-info`)                  |     6 |     0 |      2 | low      |
| D26 | A malformed axis makes applyTheme throw while every other axis helper tolerates it                                                                                                                      | packages/theme/src/applyTheme.ts:59 (warnUnknownAxisChoice)                                     |     7 |     0 |      1 | low      |
| D27 | fontStack quotes a font family that is already quoted, wrapping it in a second pair of quotes                                                                                                           | packages/theme/src/dtcg/value.ts:11 (fontStack)                                                 |     7 |     0 |      1 | low      |
| D28 | fromDtcg keeps the base theme's default mode even when the document declares no mode of that name                                                                                                       | packages/theme/src/fromDtcg.ts:113 (fromDtcg, defaultMode)                                      |     8 |     0 |      1 | medium   |
| D29 | The manifest gives the prop-row-h hook's default as 20px, but at the default density it is 24px                                                                                                         | packages/theme/src/generated/manifest.ts:250 (--wzl-prop-row-h entry)                           |     9 |     0 |      1 | low      |
| D30 | A tint list holding { ref: 'tint' } refers to itself, and tintSource and tintCss recurse without bound                                                                                                  | packages/theme/src/colorSource.ts:63 (tintSource), :94 (tintCss)                                |    10 |     0 |      1 | low      |
