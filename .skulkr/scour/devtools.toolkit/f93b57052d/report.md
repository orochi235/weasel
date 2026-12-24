# devtools.toolkit: saturation

Repeated blind reviews of the area `devtools.toolkit` (18 files, 1154 lines) at the frozen commit
`f93b57052d`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. `skulkr scour report devtools.toolkit` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         1 |        1 |        1.0 |      – |        – |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Repeated-key numeric suffix can collide with a literal key, giving two distinct rows the same row ID                                                                      | packages/devtools/src/toolkit/gridCells.tsx:20                                                                                             |     1 |     1 | low      |
| D2  | Routes and Conflicts widgets list tool bindings without the binding overrides that the Resolution widget applies                                                          | apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection: `routes`, `conflicts`)                                              |     – |     0 | medium   |
| D3  | The Actions widget's Binding column shows an empty cell instead of a dash for an action whose bindings were all overridden away                                           | apps/draw/src/dev/toolkit/ActionsWidget.tsx:52 (renderBinding)                                                                             |     – |     0 | low      |
| D4  | Resolution widget puts a double-click's and context menu's hit in `target` but the matcher reads `affordance`, so chrome and predicate targets never match those gestures | apps/draw/src/dev/resolutionInput.ts:139 (synthesizeInput, doubleClick and contextMenu cases)                                              |     – |     0 | medium   |
| D5  | Resolution widget treats wheel as targetless though wheel specs match on target, so target-gated wheel bindings never resolve                                             | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (targetApplies); apps/draw/src/dev/resolutionInput.ts:121 (synthesizeInput, wheel case) |     – |     0 | medium   |
| D6  | Resolution widget offers a button picker for pointerDown, but a non-primary press never makes a 'press' dispatch, so those picks always resolve empty                     | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:181; apps/draw/src/dev/resolutionInput.ts:150 (synthesizeInput, pointerDown case)           |     – |     0 | low      |
| D7  | Tools widget derives tool-switch keys differently from the canvas, so with no actions scope it shows no keys for tools that have them                                     | apps/draw/src/dev/toolkit/ToolsWidget.tsx:20 (ToolsWidget)                                                                                 |     – |     0 | low      |
| D8  | Key picker lists case variants of one key as separate choices that resolve identically                                                                                    | apps/draw/src/dev/resolutionInput.ts:156 (keyNamesOf)                                                                                      |     – |     0 | low      |
| D9  | Actions table labels a drag binding on a non-primary button as a plain drag, dropping the button                                                                          | apps/draw/src/dev/toolkit/ActionsWidget.tsx:72 (renderSpec)                                                                                |     – |     0 | low      |
| D10 | Ambient slot count counts a tool twice when it is mounted in both slots                                                                                                   | apps/draw/src/dev/toolkit/useToolReflection.ts:96 (useToolReflection, toolSlots)                                                           |     – |     0 | low      |
| D11 | Actions table's binding label omits the key of a keyHeld binding                                                                                                          | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |     – |     0 | low      |
| D12 | Actions table's binding label omits the target of doubleClick and contextMenu bindings                                                                                    | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |     – |     0 | low      |
| D13 | Resolution widget ranks a held hotkey tool as the active tool, dropping the real active tool from candidates                                                              | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (candidates memo); apps/draw/src/dev/toolkit/useToolReflection.ts:72 (onToolsCreated)   |     – |     0 | low      |
| D14 | Resolution widget resolves over a different entry set than the live canvas: preset contributions are missing and a registry/ambient id clash resolves the other way       | apps/draw/src/dev/toolkit/ResolutionWidget.tsx:144 (ResolutionWidget, entriesById)                                                         |     – |     0 | medium   |
| D15 | Actions table shows a dash for an action that eligibility disables when the action has no `enabled` predicate                                                             | apps/draw/src/dev/toolkit/ActionsWidget.tsx:97 (renderEnabled)                                                                             |     – |     0 | low      |
| D16 | Conflicts panel reports registry tools that take turns in the active slot as conflicts, though they are never mounted at once                                             | apps/draw/src/dev/toolkit/useToolReflection.ts:105 (useToolReflection)                                                                     |     – |     0 | medium   |
| D17 | Conflicts panel leaves out bindings contributed by registered actions, so clashes with them go unreported                                                                 | apps/draw/src/dev/toolkit/useToolReflection.ts:105 (useToolReflection)                                                                     |     – |     0 | low      |
| D18 | ConflictsWidget shows a hotkey action shadowing a binding as a plain tie, hiding which one wins                                                                           | apps/draw/src/dev/toolkit/ConflictsWidget.tsx:17 (ConflictsWidget)                                                                         |     – |     0 | low      |
| D19 | Tool reflection keeps stale Tool objects when only functions inside them change, because the signature ignores functions                                                  | apps/draw/src/dev/toolkit/useToolReflection.ts:56 (toolSetSignature) / :86 (toolList memo)                                                 |     – |     0 | low      |
| D20 | Actions table's binding label shows only required or optional modifiers, so a forbidden modifier reads as unconstrained                                                   | apps/draw/src/dev/toolkit/ActionsWidget.tsx:68 (renderSpec)                                                                                |     – |     0 | low      |
| D21 | The Resolution picker parses target specs itself instead of using `parseTargetSpec`, so its parsing can drift from the matcher's                                          | apps/draw/src/dev/resolutionInput.ts:71 (resolveTarget)                                                                                    |     – |     0 | low      |
| D22 | Actions table's label for a key binding that holds ctrl or meta drops the key name                                                                                        | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |     – |     0 | medium   |
| D23 | Actions table's binding label drops an optional shift modifier                                                                                                            | apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)                                                                                |     – |     0 | low      |
| D24 | ToolsWidget leaves out mounted tools that have no `def`, though the slot counts include them, so the list and the counts disagree                                         | apps/draw/src/dev/toolkit/useToolReflection.ts:89 (toolDefs); apps/draw/src/dev/toolkit/ToolsWidget.tsx:20                                 |     – |     0 | low      |
| D25 | Actions widget labels an action as "ineligible" when its `enabled` predicate disabled it without giving a reason                                                          | apps/draw/src/dev/toolkit/ActionsWidget.tsx:97 (renderEnabled)                                                                             |     – |     0 | low      |
| D26 | Actions table's binding label omits the target of pointerDown bindings                                                                                                    | apps/draw/src/dev/toolkit/ActionsWidget.tsx:76 (renderSpec)                                                                                |     – |     0 | low      |
