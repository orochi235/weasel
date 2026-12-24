# apps.draw.src.surfaces: saturation

Repeated blind reviews of the area `apps.draw.src.surfaces` (16 files, 943 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.37, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.37. `skulkr scour report apps.draw.src.surfaces` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   3 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.57 |     0.2 |
|   4 | codex  |        2 |   2 |        3 |   3 |   0 |        5.3 |    2.3 |    75.0% | $0.40 |    $0.32 |     1.5 |
|   5 | codex  |        1 |   0 |        3 |   2 |   1 |        3.4 |    0.4 |    40.0% | $0.39 |    $0.45 |     1.5 |
|   6 | codex  |        3 |   2 |        5 |   4 |   0 |       10.0 |    5.0 |    50.4% | $0.46 |    $0.36 |     2.0 |
|   7 | codex  |        1 |   1 |        6 |   5 |   0 |       14.6 |    8.6 |    57.7% | $0.52 |    $0.39 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        5 |        9.5 |    4.5 |    46.8% |       – |
| all sources | Chao2     |         7 |        6 |        7.0 |    8.6 |    57.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                                 | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Corner shape migration rewrites dock/floating placement from corners to fillets, a command-row asset the strip excludes from dockable bars, so the old placement is lost | apps/draw/src/surfaces/prefsMigration.ts:68                           |     3 |     1 | –        |
| D2  | Offset distance resets when its toolbar popover closes                                                                                                                   | apps/draw/src/surfaces/pathCommandAssets.tsx:44 (PATH_COMMAND_ASSETS) |     4 |     1 | medium   |
| D3  | The Loupe menu can display a different color from the one Copy uses                                                                                                      | apps/draw/src/surfaces/SchemaSurfaces.tsx:78 (SchemaMenu)             |     4 |     3 | medium   |
| D4  | Moving a surface by keyboard drops focus when its trigger unmounts                                                                                                       | apps/draw/src/surfaces/surfaceSwitch.tsx:95 (SurfaceSwitchButton)     |     6 |     1 | medium   |
| D5  | The strip leaves a border when every docked surface is hidden                                                                                                            | apps/draw/src/surfaces/StripSurfaces.tsx:47 (StripDock)               |     6 |     1 | low      |
| D6  | Right-clicking the Fillet Radius input opens the toolbar switch menu                                                                                                     | apps/draw/src/surfaces/CommandSurfaces.tsx:46 (CommandBarSurface)     |     7 |     1 | low      |
