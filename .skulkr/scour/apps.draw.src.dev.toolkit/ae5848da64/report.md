# apps.draw.src.dev.toolkit: saturation

Repeated blind reviews of the area `apps.draw.src.dev.toolkit` (18 files, 1890 lines) at the frozen commit
`ae5848da64`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.45. `skulkr scour report apps.draw.src.dev.toolkit` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.78 |    $0.39 |     1.1 |
|   2 | claude |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.24 |    $0.34 |     2.5 |
|   3 | claude |        4 |   1 |        7 |   4 |   3 |        8.8 |    1.8 |    22.9% | $1.01 |    $0.43 |     2.0 |
|   4 | claude |        4 |   2 |        9 |   5 |   3 |       12.1 |    3.1 |    25.5% | $0.72 |    $0.42 |     1.6 |
|   5 | claude |        2 |   2 |       11 |   7 |   2 |       20.8 |    9.8 |    36.0% | $0.73 |    $0.41 |     1.8 |
|   6 | claude |        3 |   2 |       13 |   8 |   3 |       21.9 |    8.9 |    34.8% | $1.06 |    $0.43 |     2.3 |
|   7 | claude |        3 |   1 |       14 |   8 |   4 |       20.9 |    6.9 |    29.8% | $0.78 |    $0.45 |     1.7 |
|   8 | claude |        3 |   2 |       16 |  10 |   4 |       26.9 |   10.9 |    34.5% | $0.77 |    $0.44 |     1.6 |
|   9 | claude |        6 |   5 |       21 |  14 |   5 |       38.4 |   17.4 |    38.9% | $0.78 |    $0.37 |     1.4 |
|  10 | claude |        2 |   0 |       21 |  14 |   5 |       38.6 |   17.6 |    37.1% | $0.87 |    $0.42 |     1.8 |
|  11 | claude |        5 |   0 |       21 |  11 |   6 |       30.2 |    9.2 |    24.2% | $0.69 |    $0.45 |     1.5 |
|  12 | claude |        2 |   1 |       22 |  12 |   6 |       33.0 |   11.0 |    25.6% | $0.66 |    $0.46 |     1.4 |
|  13 | claude |        3 |   3 |       25 |  14 |   7 |       37.9 |   12.9 |    27.5% | $0.77 |    $0.43 |     1.8 |
|  14 | claude |        3 |   0 |       25 |  14 |   6 |       40.2 |   15.2 |    26.3% | $0.72 |    $0.46 |     1.5 |
|  15 | claude |        5 |   1 |       26 |  14 |   6 |       41.2 |   15.2 |    24.0% | $0.70 |    $0.47 |     1.5 |
|  16 | claude |        3 |   2 |       28 |  15 |   7 |       43.1 |   15.1 |    23.9% | $0.71 |    $0.46 |     1.5 |
|  17 | claude |        7 |   1 |       29 |  14 |   6 |       44.4 |   15.4 |    19.8% | $0.82 |    $0.48 |     1.9 |
|  18 | codex  |        1 |   1 |       30 |  15 |   6 |       47.7 |   17.7 |    21.1% | $0.24 |    $0.47 |     0.1 |
|  19 | codex  |        1 |   0 |       30 |  14 |   7 |       43.3 |   13.3 |    19.2% | $0.25 |    $0.48 |     0.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| all sources    | Chao2     |        19 |       30 |       19.0 |   14.0 |    31.8% |       – |
| claude × codex | Chapman   |         – |       30 |       44.0 |   14.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                                                                                      | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Routes and Conflicts widgets list tool bindings without the binding overrides that the Resolution widget applies                                                          | apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection: `routes`, `conflicts`)                                              |     1 |     12 |     0 | medium   |
| D2  | The Actions widget's Binding column shows an empty cell instead of a dash for an action whose bindings were all overridden away                                           | apps/draw/src/dev/toolkit/ActionsWidget.tsx:52 (renderBinding)                                                                             |     1 |      1 |     0 | low      |
| D3  | Resolution widget puts a double-click's and context menu's hit in `target` but the matcher reads `affordance`, so chrome and predicate targets never match those gestures | apps/draw/src/dev/resolutionInput.ts:139 (synthesizeInput, doubleClick and contextMenu cases)                                              |     2 |      3 |     0 | medium   |
| D4  | Resolution widget treats wheel as targetless though wheel specs match on target, so target-gated wheel bindings never resolve                                             | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (targetApplies); apps/draw/src/dev/resolutionInput.ts:121 (synthesizeInput, wheel case) |     2 |      5 |     0 | medium   |
| D5  | Resolution widget offers a button picker for pointerDown, but a non-primary press never makes a 'press' dispatch, so those picks always resolve empty                     | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:181; apps/draw/src/dev/resolutionInput.ts:150 (synthesizeInput, pointerDown case)           |     2 |      2 |     0 | low      |
| D6  | Tools widget derives tool-switch keys differently from the canvas, so with no actions scope it shows no keys for tools that have them                                     | apps/draw/src/dev/toolkit/ToolsWidget.tsx:20 (ToolsWidget)                                                                                 |     2 |      3 |     0 | low      |
| D7  | Key picker lists case variants of one key as separate choices that resolve identically                                                                                    | apps/draw/src/dev/resolutionInput.ts:156 (keyNamesOf)                                                                                      |     3 |      5 |     0 | low      |
| D8  | Actions table labels a drag binding on a non-primary button as a plain drag, dropping the button                                                                          | apps/draw/src/dev/toolkit/ActionsWidget.tsx:72 (renderSpec)                                                                                |     4 |      1 |     0 | low      |
| D9  | Ambient slot count counts a tool twice when it is mounted in both slots                                                                                                   | apps/draw/src/dev/toolkit/useToolReflection.ts:96 (useToolReflection, toolSlots)                                                           |     4 |      1 |     0 | low      |
| D10 | Actions table's binding label omits the key of a keyHeld binding                                                                                                          | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |     5 |      2 |     0 | low      |
| D11 | Actions table's binding label omits the target of doubleClick and contextMenu bindings                                                                                    | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |     5 |      4 |     0 | low      |
| D12 | Bundle Inspector's bundle list omits the path-tools and text-tools presets that draw mounts                                                                               | apps/draw/src/dev/registryData.ts:73 (collectBundles)                                                                                      |     6 |      3 |     0 | medium   |
| D13 | Resolution widget ranks a held hotkey tool as the active tool, dropping the real active tool from candidates                                                              | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (candidates memo); apps/draw/src/dev/toolkit/useToolReflection.ts:72 (onToolsCreated)   |     6 |      1 |     0 | low      |
| D14 | Bundle Inspector's tool routes and gesture flags list declared bindings, ignoring binding overrides                                                                       | apps/draw/src/dev/registryProbe.tsx:79 (RegistryProbe toolEntries, collectDeclaredRoutes, summarizeSurface)                                |     7 |      3 |     0 | low      |
| D15 | Resolution widget resolves over a different entry set than the live canvas: preset contributions are missing and a registry/ambient id clash resolves the other way       | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:144 (ResolutionWidget, entriesById)                                                         |     8 |      2 |     0 | medium   |
| D16 | Actions table shows a dash for an action that eligibility disables when the action has no `enabled` predicate                                                             | apps/draw/src/dev/toolkit/ActionsWidget.tsx:97 (renderEnabled)                                                                             |     8 |      3 |     0 | low      |
| D17 | Conflicts panel reports registry tools that take turns in the active slot as conflicts, though they are never mounted at once                                             | apps/draw/src/dev/toolkit/useToolReflection.ts:105 (useToolReflection)                                                                     |     9 |      1 |     0 | medium   |
| D18 | Conflicts panel leaves out bindings contributed by registered actions, so clashes with them go unreported                                                                 | apps/draw/src/dev/toolkit/useToolReflection.ts:105 (useToolReflection)                                                                     |     9 |      1 |     0 | low      |
| D19 | ConflictsWidget shows a hotkey action shadowing a binding as a plain tie, hiding which one wins                                                                           | apps/draw/src/dev/toolkit/ConflictsWidget.tsx:17 (ConflictsWidget)                                                                         |     9 |      1 |     0 | low      |
| D20 | Tool reflection keeps stale Tool objects when only functions inside them change, because the signature ignores functions                                                  | apps/draw/src/dev/toolkit/useToolReflection.ts:56 (toolSetSignature) / :86 (toolList memo)                                                 |     9 |      1 |     1 | low      |
| D21 | Actions table's binding label shows only required or optional modifiers, so a forbidden modifier reads as unconstrained                                                   | apps/draw/src/dev/toolkit/ActionsWidget.tsx:68 (renderSpec)                                                                                |     9 |      1 |     0 | low      |
| D22 | Bundle Inspector drops every route of a mounted tool that has no `def`, though the bindings can be read off the Tool itself                                               | apps/draw/src/dev/registryProbe.tsx:81 (RegistryProbe, toolEntries memo)                                                                   |    12 |      2 |     0 | low      |
| D23 | The Resolution picker parses target specs itself instead of using `parseTargetSpec`, so its parsing can drift from the matcher's                                          | apps/draw/src/dev/resolutionInput.ts:71 (resolveTarget)                                                                                    |    13 |      1 |     0 | low      |
| D24 | Actions table's label for a key binding that holds ctrl or meta drops the key name                                                                                        | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |    13 |      2 |     0 | medium   |
| D25 | Actions table's binding label drops an optional shift modifier                                                                                                            | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |    13 |      1 |     0 | low      |
| D26 | ToolsWidget leaves out mounted tools that have no `def`, though the slot counts include them, so the list and the counts disagree                                         | apps/draw/src/dev/toolkit/useToolReflection.ts:89 (toolDefs); apps/draw/src/dev/toolkit/ToolsWidget.tsx:20                                 |    15 |      1 |     0 | low      |
| D27 | Actions widget labels an action as "ineligible" when its `enabled` predicate disabled it without giving a reason                                                          | apps/draw/src/dev/toolkit/ActionsWidget.tsx:97 (renderEnabled)                                                                             |    16 |      1 |     0 | low      |
| D28 | Bundle Inspector's action "enabled" snapshot skips the eligibility gate the chrome applies                                                                                | apps/draw/src/dev/registryProbe.tsx:220 (snapshotEnabled)                                                                                  |    16 |      2 |     0 | low      |
| D29 | Actions table's binding label omits the target of pointerDown bindings                                                                                                    | apps/draw/src/dev/toolkit/ActionsWidget.tsx:76 (renderSpec)                                                                                |    17 |      1 |     0 | low      |
| D30 | Hidden registry probe's offscreen aria-hidden canvas stays in the keyboard tab order                                                                                      | apps/draw/src/dev/registryProbe.tsx:139 (RegistryProbe)                                                                                    |    18 |      0 |     1 | low      |
