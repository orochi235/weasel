# apps.draw.src.dev_2: saturation

Repeated blind reviews of the area `apps.draw.src.dev_2` (18 files, 1869 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.92. `skulkr scour report apps.draw.src.dev_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.15 |    $0.57 |     1.8 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |   100.0% | $0.58 |    $0.35 |     1.4 |
|   3 | claude |        2 |   0 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.48 |    $0.44 |     1.3 |
|   4 | claude |        5 |   2 |        7 |   4 |   1 |        9.3 |    2.3 |    28.6% | $0.68 |    $0.41 |     1.6 |
|   5 | claude |        5 |   3 |       10 |   7 |   0 |       26.8 |   16.8 |    41.2% | $0.84 |    $0.37 |     2.1 |
|   6 | claude |        5 |   1 |       11 |   5 |   3 |       14.5 |    3.5 |    17.5% | $0.83 |    $0.41 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         6 |       11 |       14.5 |    3.5 |    17.5% |       – |
| all sources | Chao2     |         7 |       12 |       17.1 |    5.1 |    21.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                            | where                                                                                                                       | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Resolution widget cannot simulate middle-button drag bindings: synthesized pointerdown omits pointerButton, which the matcher defaults to primary | apps/draw/src/dev/resolutionInput.ts:111                                                                                    |     – |      0 | low      |
| D2  | Resolution widget's target picker ignores targets named only by actions' defaultBindings                                                          | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:107 (ResolutionWidget, affordanceKinds/nodeKinds memo)                       |     1 |      1 | medium   |
| D3  | Registry probe never re-reads the actions registry when only actions change                                                                       | apps/draw/src/dev/registryProbe.tsx:69 (RegistryProbe)                                                                      |     1 |      2 | low      |
| D4  | Resolution widget resolves `mod` bindings as ctrl on every platform, so on a Mac it misreports Cmd shortcuts                                      | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (ResolutionWidget, candidates memo)                                      |     2 |      3 | medium   |
| D5  | Resolution widget keeps a picked target after the tool set stops offering it                                                                      | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:86 (ResolutionWidget, target state)                                          |     2 |      5 | low      |
| D6  | Tool reflection serves Tool objects frozen at the last id change, so binding changes leave routes and resolution stale                            | apps/draw/src/dev/toolkit/useToolReflection.ts:62 (useToolReflection, toolList memo)                                        |     2 |      4 | medium   |
| D7  | Resolution widget stubs bindingOverrides as an empty map, so remapped bindings resolve as their defaults                                          | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:63 (stubActionsRegistry)                                                     |     4 |      2 | medium   |
| D8  | Synthesized wheel event has zero deltas, so no directional wheel binding can ever match                                                           | apps/draw/src/dev/resolutionInput.ts:104 (synthesizeInput, wheel case)                                                      |     4 |      1 | low      |
| D9  | Enabled columns call action.enabled() with no deps, so every action that reads deps reports disabled whatever the live state                      | apps/draw/src/dev/toolkit/ActionsWidget.tsx:91 (snapshotEnabled); apps/draw/src/dev/registryProbe.tsx:253 (snapshotEnabled) |     5 |      1 | medium   |
| D10 | Bundle tree's gesture counts parse raw defaultBinding themselves instead of using actionBindings, so they can disagree with resolved bindings     | apps/draw/src/dev/registryData.ts:136-145 (countForEntry, case 'gesture')                                                   |     5 |      1 | low      |
| D11 | A tool in both slots is labeled ambient by the Toolkit Builder and registry by the Bundle Inspector                                               | apps/draw/src/dev/toolkit/ToolsWidget.tsx:24; apps/draw/src/dev/toolkit/RoutesWidget.tsx:33                                 |     5 |      2 | low      |
| D12 | Registry probe keys its tool entries on tool ids only, so a tool redefined under the same id keeps showing its old definition                     | apps/draw/src/dev/registryProbe.tsx:58 (RegistryProbe, handleToolsCreated / snapshot effect at 162)                         |     6 |      1 | low      |
