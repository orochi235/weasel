# apps.theme-editor.src.palette: saturation

Repeated blind reviews of the area `apps.theme-editor.src.palette` (9 files, 1017 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.38. `skulkr scour report apps.theme-editor.src.palette` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.13 |     0.1 |
|   3 | codex  |        3 |   3 |        4 |   4 |   0 |        8.0 |    4.0 |    75.0% | $0.37 |    $0.13 |     1.3 |
|   4 | codex  |        5 |   3 |        7 |   5 |   2 |       11.7 |    4.7 |    43.9% | $0.41 |    $0.13 |     1.4 |
|   5 | codex  |        4 |   1 |        8 |   4 |   3 |       10.1 |    2.1 |    22.4% | $0.35 |    $0.16 |     1.2 |
|   6 | codex  |        4 |   0 |        8 |   3 |   2 |        9.9 |    1.9 |    13.9% | $0.36 |    $0.20 |     1.3 |
|   7 | codex  |        4 |   1 |        9 |   4 |   1 |       11.6 |    2.6 |    17.6% | $0.40 |    $0.23 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |        9.2 |    1.2 |    12.9% |       – |
| all sources | Chao2     |        21 |        9 |        7.0 |    2.9 |    18.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | Palette history migration deletes the legacy key before writing the new one and ignores the write's result, so a refused write loses the undo history for good | apps/theme-editor/src/presets.ts:143                         |     2 |     1 | low      |
| D2  | Palette history can stop updating after an upgrade near the storage limit                                                                                      | apps/theme-editor/src/presets.ts:145 (liveHistory.load)      |     3 |     3 | medium   |
| D3  | An inherited pin branch is shown as a resettable local override                                                                                                | apps/theme-editor/src/theme/entries.ts:39 (layerEntries)     |     3 |     2 | medium   |
| D4  | Hue-gap diagnostics blame neutral pins that the generator excludes                                                                                             | apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins) |     3 |     5 | medium   |
| D5  | Hue failure text can display equal actual and required gaps                                                                                                    | apps/theme-editor/src/palette/unmetGates.ts:27 (unmetGates)  |     4 |     4 | low      |
| D6  | The both-surfaces preset checks only the light surface                                                                                                         | apps/theme-editor/src/presets.ts:43 (SHIPPED)                |     4 |     1 | medium   |
| D7  | An empty mode axis leaves the workbench without its required primary view                                                                                      | apps/theme-editor/src/theme/draft.ts:29 (deriveDraft)        |     4 |     3 | medium   |
| D8  | The pinned-pair explanation measures colors before equalization                                                                                                | apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins) |     5 |     1 | low      |
| D9  | An array in the live-state slot is overwritten without an unreadable backup                                                                                    | apps/theme-editor/src/presets.ts:74 (liveOf)                 |     7 |     1 | low      |
