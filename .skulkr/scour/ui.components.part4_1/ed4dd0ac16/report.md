# ui.components.part4_1: saturation

Repeated blind reviews of the area `ui.components.part4_1` (7 files, 829 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.2%). The next defect should cost about $0.08. `skulkr scour report ui.components.part4_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.22 |    $0.02 |     1.7 |
|   3 | codex  |        9 |   3 |       14 |   9 |   5 |       19.4 |    5.4 |    30.5% | $0.16 |    $0.03 |     1.4 |
|   4 | codex  |       15 |   3 |       17 |   7 |   5 |       20.7 |    3.7 |    14.8% | $0.19 |    $0.03 |     1.9 |
|   5 | codex  |       14 |   2 |       19 |   8 |   2 |       31.8 |   12.8 |    16.2% | $0.22 |    $0.04 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       31.8 |   12.8 |    16.2% |       – |
| all sources | Chao2     |         5 |       19 |        5.0 |   12.8 |    16.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                      | where                                                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A controlled floating panel can indefinitely display a dropped position its owner declined. | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:101, 184–188               |     1 |     1 | low      |
| D2  | Ending a floating panel drag discards the pointer release coordinates.                      | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:184 (useFloatingPlacement) |     2 |     4 | medium   |
| D3  | A replacement floating panel can inherit the previous panel's active drag.                  | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:113 (useFloatingPlacement) |     2 |     1 | medium   |
| D4  | Border or padding changes can leave the floating panel misaligned.                          | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement) |     2 |     4 | medium   |
| D5  | Observer measurements swap the panel's width and height in vertical writing modes.          | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:53 (borderBoxOf)           |     2 |     4 | low      |
| D6  | A floating panel moves at the wrong speed when dragged inside a scaled container.           | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:180 (useFloatingPlacement) |     2 |     3 | medium   |
| D7  | Clicking a portaled control can start a floating panel drag.                                | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:158 (useFloatingPlacement) |     2 |     3 | medium   |
| D8  | The floating panel can ignore the drag opt-out on content inside a shadow root.             | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:69 (isInteractive)         |     2 |     3 | low      |
| D9  | The font picker can hide that a registered font family has been substituted.                | packages/ui/src/components/FontOptions/fontOptions.ts:55 (fontFamilyOptions)                |     2 |     4 | medium   |
| D10 | Rendering font options can evict a font face and notify subscribers during render.          | packages/ui/src/components/FontOptions/fontOptions.ts:33 (unregisteredLabel)                |     2 |     1 | medium   |
| D11 | Foundation color swatches overflow narrow viewports.                                        | packages/ui/src/components/Foundations/Foundations.module.css:227 (.colorsRow)              |     2 |     4 | medium   |
| D12 | A replacement panel can be placed using the previous element's measurements.                | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:113 (useFloatingPlacement) |     3 |     3 | low      |
| D13 | Moving an auto-width panel to the right can shrink its contents.                            | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:195 (useFloatingPlacement) |     3 |     1 | medium   |
| D14 | Removing the panel before drag activation leaves the old press active.                      | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:154 (useFloatingPlacement) |     3 |     2 | low      |
| D15 | Mounted font pickers can keep stale family options after canvas auto-enrollment.            | packages/ui/src/components/FontOptions/fontOptions.ts:100 (useFaceGeneration)               |     4 |     2 | medium   |
| D16 | The font weight specimen can push its italic sample outside the card.                       | packages/ui/src/components/Foundations/Foundations.module.css:162 (.weightRow)              |     4 |     1 | low      |
| D17 | An explicit container can be measured in a different coordinate space from the panel.       | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:111 (useFloatingPlacement) |     4 |     1 | medium   |
| D18 | A drag is discarded when the pointer first crosses the activation threshold on release.     | packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:184 (useFloatingPlacement) |     5 |     1 | medium   |
| D19 | On narrow viewports, Lines samples shrink until their line tokens are invisible.            | packages/ui/src/components/Foundations/Foundations.module.css:391 (.borderRow.lineRow)      |     5 |     1 | low      |
