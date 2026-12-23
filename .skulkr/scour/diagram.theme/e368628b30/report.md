# diagram.theme: saturation

Repeated blind reviews of the area `diagram.theme` (10 files, 1097 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report diagram.theme` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.14 |    $0.15 |     0.1 |
|   3 | codex  |        8 |   8 |       10 |   9 |   1 |       22.0 |   12.0 |    73.6% | $0.35 |    $0.06 |     1.3 |
|   4 | codex  |        8 |   4 |       14 |   9 |   5 |       20.1 |    6.1 |    34.6% | $0.34 |    $0.07 |     1.2 |
|   5 | codex  |       10 |   4 |       18 |  10 |   4 |       28.0 |   10.0 |    27.8% | $0.38 |    $0.08 |     1.6 |
|   6 | codex  |        7 |   0 |       18 |   8 |   4 |       24.7 |    6.7 |    18.0% | $0.34 |    $0.09 |     1.3 |
|   7 | codex  |        9 |   3 |       21 |  10 |   4 |       31.7 |   10.7 |    19.2% | $0.38 |    $0.10 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       29.8 |   10.8 |    17.9% |       – |
| all sources | Chao2     |         7 |       21 |        7.0 |   10.7 |    19.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                       | where                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | A theme that changes only the font family skips body relayout, so text is drawn into boxes measured for the old face                                                         | packages/diagram/src/theme/applyTheme.ts:50 (writeAll)               |     1 |     2 | medium   |
| D2  | Applying a theme to an existing scene carries only stroke color, width and dash into connectors, so existing connectors keep old markers/trim while new ones use the theme's | packages/diagram/src/theme/themeWrites.ts:175                        |     2 |     1 | low      |
| D3  | Changing a shape's fill overwrites its explicit header text color                                                                                                            | packages/diagram/src/theme/applyTheme.ts:142 (colorTextNodesOf)      |     3 |     4 | medium   |
| D4  | A theme's label face can produce different sizes for fresh and existing labels                                                                                               | packages/diagram/src/theme/resolve.ts:46 (themeLabelStyle)           |     3 |     1 | low      |
| D5  | Changing a theme's tag font leaves the off-page tag box at its old size                                                                                                      | packages/diagram/src/theme/themeWrites.ts:167 (paintTag)             |     3 |     5 | medium   |
| D6  | Theme changes treat explicit connector ends as defaults when their values match                                                                                              | packages/diagram/src/theme/themeWrites.ts:191 (reEnded)              |     3 |     5 | medium   |
| D7  | Applying a theme adds a fill to lanes built without one                                                                                                                      | packages/diagram/src/theme/themeWrites.ts:111 (paintBox)             |     3 |     1 | medium   |
| D8  | Connector label geometry keeps its old dimensions after a font edit                                                                                                          | packages/diagram/src/theme/applyTheme.ts:54 (writeAll)               |     3 |     3 | medium   |
| D9  | Locked text permanently misses theme font size changes                                                                                                                       | packages/diagram/src/theme/applyTheme.ts:84 (applyDiagramTheme)      |     3 |     4 | medium   |
| D10 | Theme files accept marker sizes that violate the marker type                                                                                                                 | packages/diagram/src/theme/themeFile.ts:24 (isMarker)                |     3 |     4 | medium   |
| D11 | An unlocked body can retain a stale font size after a theme switch                                                                                                           | packages/diagram/src/theme/applyTheme.ts:57 (writeAll)               |     4 |     1 | medium   |
| D12 | Retheming a lane ignores its named role                                                                                                                                      | packages/diagram/src/theme/themeWrites.ts:80 (boxLook)               |     4 |     1 | medium   |
| D13 | Editing a connector label throws if an unrelated follower has null data                                                                                                      | packages/diagram/src/theme/applyTheme.ts:134 (textNodesOf)           |     4 |     3 | medium   |
| D14 | A theme switch changes the size of fixed-size region titles                                                                                                                  | packages/diagram/src/theme/themeWrites.ts:281 (themeWrites)          |     4 |     2 | medium   |
| D15 | Growing an unlocked row can leave a partly locked body with overlapping text                                                                                                 | packages/diagram/src/theme/applyTheme.ts:54 (writeAll)               |     5 |     2 | medium   |
| D16 | Applying a connector role can reset an unrelated off-page tag font                                                                                                           | packages/diagram/src/theme/themeWrites.ts:268 (themeWrites)          |     5 |     1 | low      |
| D17 | Relative CSS font sizes become tiny diagram sizes                                                                                                                            | packages/diagram/src/theme/fromTokens.ts:28 (diagramThemeFromTokens) |     5 |     2 | medium   |
| D18 | Theme validation stays stale after in-place corrections                                                                                                                      | packages/diagram/src/theme/resolve.ts:49 (isWholeTheme)              |     5 |     1 | low      |
| D19 | Theme import accepts a null inline marker drawing that fails during rendering                                                                                                | packages/diagram/src/theme/themeFile.ts:24 (isMarker)                |     7 |     1 | medium   |
| D20 | A valid small theme font generates invalid connector label sizes                                                                                                             | packages/diagram/src/theme/resolve.ts:46 (themeLabelStyle)           |     7 |     1 | low      |
| D21 | Mutating one shipped theme's font also changes other shipped themes                                                                                                          | packages/diagram/src/theme/themes.ts:4 (SANS)                        |     7 |     1 | low      |
