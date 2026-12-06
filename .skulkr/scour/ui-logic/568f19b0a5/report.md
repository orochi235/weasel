# ui-logic: saturation

Repeated blind reviews of the area `ui-logic` (9 files, 702 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report ui-logic` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.2 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.23 |    $0.44 |     0.4 |
|   3 | codex  |        7 |   7 |        8 |   7 |   0 |       22.0 |   14.0 |    60.0% | $0.42 |    $0.11 |     1.5 |
|   4 | codex  |        6 |   1 |        9 |   4 |   4 |       10.5 |    1.5 |    15.0% | $0.44 |    $0.15 |     1.1 |
|   5 | codex  |        7 |   2 |       11 |   6 |   0 |       23.0 |   12.0 |    23.7% | $0.39 |    $0.15 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       23.0 |   12.0 |    23.7% |       – |
| all sources | Chao2     |         5 |       11 |        5.0 |   12.0 |    23.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                                                                                                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | buttonParts truthiness checks drop a numeric 0 leading/trailing decoration from both measured width and rendered button | packages/ui-logic/src/button.ts:39 (buttonParts)                                                                                                                      |     1 |     5 | low      |
| D2  | A boolean true leading/trailing decoration passes the truthiness check and creates an empty icon slot                   | packages/ui-logic/src/button.ts:41 (buttonParts)                                                                                                                      |     3 |     1 | low      |
| D3  | Menu shortcut widths are measured with the label font instead of the shortcut font                                      | packages/ui-logic/src/menuPanel.ts:113 (measureMenuPanel)                                                                                                             |     3 |     3 | medium   |
| D4  | A narrow list measures the empty state as one line when the DOM wraps it                                                | packages/ui-logic/src/rowList.ts:108 (measureRowList)                                                                                                                 |     3 |     3 | medium   |
| D5  | In a narrow list the trailing controls are positioned over the leading content                                          | packages/ui-logic/src/rowList.ts:133 (measureRowList)                                                                                                                 |     3 |     1 | medium   |
| D6  | Right-to-left controls get left-to-right part coordinates                                                               | packages/ui-logic/src/button.ts:120 (measureButton); packages/ui-logic/src/rowList.ts:128 (measureRowList); packages/ui-logic/src/menuPanel.ts:128 (measureMenuPanel) |     3 |     1 | medium   |
| D7  | Fractional spacing tokens shift the menu separator off center                                                           | packages/ui-logic/src/menuPanel.ts:126 (measureMenuPanel)                                                                                                             |     3 |     3 | low      |
| D8  | Label measurements count whitespace that CSS collapses in the DOM                                                       | packages/ui-logic/src/button.ts:104 (measureButton); packages/ui-logic/src/rowList.ts:116 (measureRowList); packages/ui-logic/src/menuPanel.ts:115 (measureMenuPanel) |     3 |     3 | low      |
| D9  | An icon-only button loses its square shape when only its height is constrained                                          | packages/ui-logic/src/button.ts:109 (measureButton)                                                                                                                   |     4 |     1 | low      |
| D10 | Menu and list labels are measured at a font weight different from the one the themed DOM renders them at                | packages/ui-logic/src/rowList.ts:71 (rowListMetrics), packages/ui-logic/src/menuPanel.ts:45 (menuPanelMetrics)                                                        |     5 |     1 | medium   |
| D11 | Button measurement gives arbitrary icon nodes the token icon dimensions instead of their own size                       | packages/ui-logic/src/button.ts:103 (measureButton)                                                                                                                   |     5 |     1 | medium   |
