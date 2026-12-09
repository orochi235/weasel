# path-tools.outlines: saturation

Repeated blind reviews of the area `path-tools.outlines` (17 files, 1617 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.51. `skulkr scour report path-tools.outlines` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.24 |    $0.12 |     0.3 |
|   2 | claude |        5 |   5 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $1.21 |    $0.21 |     1.9 |
|   3 | claude |        2 |   2 |        9 |   9 |   0 |       33.0 |   24.0 |    88.9% | $1.03 |    $0.28 |     2.3 |
|   4 | claude |        3 |   2 |       11 |  10 |   1 |       27.9 |   16.9 |    78.1% | $1.59 |    $0.37 |     3.8 |
|   5 | claude |        1 |   1 |       12 |  11 |   1 |       34.0 |   22.0 |    80.9% | $1.20 |    $0.44 |     1.7 |
|   6 | claude |        3 |   2 |       14 |  12 |   2 |       44.0 |   30.0 |    70.3% | $1.01 |    $0.45 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        3 |        3.3 |    0.3 |    25.0% |       – |
| claude         | Chao2     |         5 |       12 |       32.0 |   20.0 |    64.9% |       – |
| all sources    | Chao2     |         7 |       15 |        6.0 |   23.0 |    61.5% |       – |
| codex × claude | Chapman   |         – |       14 |       38.0 |   24.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                  | where                                                                                                                            | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Cut pieces borrow per-anchor data from another contour at a crossing because the new endpoint is projected onto the whole original path and ties keep the first command | packages/path-tools/src/pathCommands/pieceOrigins.ts:39                                                                          |     – |     0 |      0 | medium   |
| D2  | Joining a default-width (omitted) stroke path to a retained path with base width 8 makes its NaN anchor widths resolve to 8 instead of 1                                | packages/path-tools/src/pathCommands/joinAnchorData.ts:72                                                                        |     1 |     1 |      0 | medium   |
| D3  | Joining a vertex-colored path to a solid-filled path loses vertex colors because the Fill wrapper, not fill.paint, is passed to the solid-color reader                  | packages/path-tools/src/pathCommands/joinAnchorData.ts:77                                                                        |     1 |     1 |      0 | medium   |
| D4  | Join's enabled check plans with default options while run plans with the given params, so enabled can disagree with what run does                                       | packages/path-tools/src/pathCommands/cutJoin.ts:164 (createJoinPathsAction.enabled)                                              |     2 |     0 |      1 | low      |
| D5  | Create Outlines is enabled for a node whose outline has no parts                                                                                                        | packages/path-tools/src/outlines/createOutlinesAction.tsx:75 (createOutlinesAction.enabled)                                      |     2 |     0 |      1 | low      |
| D6  | Outline Stroke is enabled when only getPaint exists, but applying it also needs getWorldPath                                                                            | packages/path-tools/src/outlines/outlineStrokeAction.tsx:39 (outlineStrokeAction.enabled)                                        |     2 |     0 |      2 | low      |
| D7  | A non-outline error thrown during an outline conversion becomes an unhandled promise rejection                                                                          | packages/path-tools/src/outlines/createOutlinesAction.tsx:65 (createOutlinesAction.invoker.run); also outlineStrokeAction.tsx:31 |     2 |     0 |      1 | low      |
| D8  | Path-effect count params are clamped at the bottom but not the top, so one large value hangs the derivation                                                             | packages/path-tools/src/pathEffects/params.ts:30 (effectSettings)                                                                |     2 |     0 |      1 | low      |
| D9  | Expand to Paths throws when one selected effect is a source of another selected effect above it                                                                         | packages/path-tools/src/pathEffects/actions.ts:270 (expandPathEffectAction.run)                                                  |     3 |     0 |      1 | medium   |
| D10 | Outline Stroke drops a stroke's per-anchor colors                                                                                                                       | packages/path-tools/src/outlines/outlineStroke.ts:68 (applyOutlineStroke)                                                        |     3 |     0 |      2 | low      |
| D11 | Switching a tween to "Space by: Distance" shows Distance 10 but the effect keeps spacing by count                                                                       | packages/path-tools/src/pathEffects/effectForms.ts:22 (PATH_EFFECT_PARAMS.tween.distance)                                        |     4 |     0 |      1 | medium   |
| D12 | Set Path/Set Spine onto an already-hidden source loses the old source's foundHidden record on undo                                                                      | packages/path-tools/src/pathEffects/hiding.ts:52 (takenOps)                                                                      |     4 |     0 |      1 | low      |
| D13 | useCreateOutlinesAdapter's doc promises a silent no-op outside a DepRegistryProvider, but it throws                                                                     | packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts:5 (useCreateOutlinesAdapter)                                        |     5 |     0 |      1 | low      |
| D14 | Overlay toggles treat a hidden overlay as shown when its rule is a plain NEVER rule rather than the never Condition object                                              | packages/path-tools/src/overlays/showOverlay.ts:18 (overlayShown)                                                                |     6 |     0 |      1 | medium   |
| D15 | Simplify drops a path's per-anchor widths and colors instead of carrying them through as Join and Cut at Crossings do                                                   | packages/path-tools/src/pathCommands/simplifyOffset.ts:68 (simplifyPathAction commit)                                            |     6 |     0 |      1 | medium   |
| D16 | Knead applies the same brush movement twice when a group and its editable path descendant are both operands.                                                            | packages/path-tools/src/knead/kneadTargets.ts:29; packages/path-tools/src/knead/knead.ts:92                                      |     – |     0 |      0 | medium   |
| D17 | Knead deforms unrelated artwork when the selection has no editable outlines                                                                                             | packages/path-tools/src/knead/kneadTargets.ts:31 (kneadTargets)                                                                  |     – |     0 |      0 | medium   |
