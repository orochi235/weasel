# apps.chart.src.theming: saturation

Repeated blind reviews of the area `apps.chart.src.theming` (27 files, 1225 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report apps.chart.src.theming` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.37 |     0.1 |
|   3 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.58 |     0.2 |
|   4 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.71 |     0.2 |
|   5 | codex  |        6 |   6 |        7 |   6 |   0 |       19.0 |   12.0 |    54.5% | $0.37 |    $0.15 |     1.5 |
|   6 | codex  |        7 |   5 |       12 |   9 |   2 |       28.9 |   16.9 |    48.6% | $0.43 |    $0.13 |     1.7 |
|   7 | codex  |        8 |   3 |       15 |   8 |   5 |       20.5 |    5.5 |    26.5% | $0.40 |    $0.13 |     1.5 |
|   8 | codex  |        6 |   2 |       17 |   8 |   6 |       21.7 |    4.7 |    21.3% | $0.40 |    $0.14 |     1.6 |
|   9 | codex  |        6 |   1 |       18 |   9 |   3 |       30.0 |   12.0 |    22.5% | $0.44 |    $0.15 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       27.8 |   10.8 |    23.4% |       – |
| all sources | Chao2     |         9 |       18 |        9.0 |   12.0 |    22.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                                        | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | Canceling a theme edit restores a recorded history index and drops redo, so it also undoes and discards an unrelated chart edit committed during the preview | apps/chart/src/theme/useThemeEdit.ts:79                      |     1 |     4 | medium   |
| D2  | A failed carry assertion leaves the synthetic pointer pressed                                                                                                | apps/chart/src/testing/pointer.ts:62 (carryStencil)          |     5 |     1 | low      |
| D3  | Theme edits use the diagram fallback when changing a shape's stroke                                                                                          | apps/chart/src/theme/StylePanel.tsx:49 (StylePanel)          |     5 |     2 | low      |
| D4  | Canceling a preview can restore the canceled color through another edit                                                                                      | apps/chart/src/theme/useThemeEdit.ts:67 (discardGesture)     |     5 |     5 | medium   |
| D5  | Applying a theme redraws locked plots                                                                                                                        | apps/chart/src/theme/applyChartTheme.ts:15 (applyChartTheme) |     5 |     1 | medium   |
| D6  | Undoing a live theme preview before cancel leaves it available to redo                                                                                       | apps/chart/src/theme/useThemeEdit.ts:56 (discardGesture)     |     5 |     1 | medium   |
| D7  | Chart test sessions retain canvas font registrations after teardown                                                                                          | apps/chart/src/testing/chartSession.ts:32 (chartSession)     |     5 |     2 | low      |
| D8  | Client pixel reads use the horizontal scale for both axes                                                                                                    | apps/chart/src/testing/canvasPixels.ts:19 (readClientPixels) |     6 |     1 | low      |
| D9  | Canceling a theme preview erases redo history that existed before the preview began                                                                          | apps/chart/src/theme/useThemeEdit.ts:38 (applyEdit)          |     6 |     3 | medium   |
| D10 | A new label ignores its connector's assigned role color                                                                                                      | apps/chart/src/useChartDiagram.tsx:26 (edgeLabel)            |     6 |     4 | medium   |
| D11 | An unstyled connector shows the same selected role as a connector assigned the default role                                                                  | apps/chart/src/theme/StylePanel.tsx:42 (StylePanel)          |     6 |     2 | medium   |
| D12 | A carried pool previews a container that cannot receive it                                                                                                   | apps/chart/src/stencilDrop.ts:36 (stencilDrop)               |     6 |     1 | medium   |
| D13 | Stencil carry advertises an insertion gap that the drop ignores                                                                                              | apps/chart/src/stencilDrop.ts:27 (dropStencil)               |     7 |     3 | medium   |
| D14 | The Text size field accepts edits that disappear on an unlabeled connector                                                                                   | apps/chart/src/theme/StylePanel.tsx:67 (StylePanel)          |     7 |     3 | medium   |
| D15 | The Style panel presents locked shapes as editable                                                                                                           | apps/chart/src/theme/StylePanel.tsx:35 (StylePanel)          |     7 |     1 | low      |
| D16 | Imported role header colors cannot be edited in the Theme panel                                                                                              | apps/chart/src/theme/themeFields.tsx:20 (ThemeBox)           |     8 |     1 | low      |
| D17 | The canvas disappears in a narrow workspace                                                                                                                  | apps/chart/src/workspace.css:14 (.wc-sidebar)                |     8 |     1 | medium   |
| D18 | The Note drag preview ignores the active sequence font                                                                                                       | apps/chart/src/useChartDiagram.tsx:85 (useChartDiagram)      |     9 |     1 | medium   |
