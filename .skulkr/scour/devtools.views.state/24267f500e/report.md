# devtools.views.state: saturation

Repeated blind reviews of the area `devtools.views.state` (17 files, 912 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.11. `skulkr scour report devtools.views.state` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.42 |    $0.07 |     1.3 |
|   3 | codex  |        6 |   3 |       11 |   8 |   3 |       18.1 |    7.1 |    41.6% | $0.42 |    $0.09 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       10 |       14.1 |    4.1 |    29.0% |       – |
| all sources | Chao2     |         4 |       13 |        3.0 |    7.6 |    40.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                 | where                                                          | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | An older scene-tree response can overwrite the latest level; no per-parent request generation, so a delayed success replaces newer rows and a delayed child error collapses the branch | packages/devtools/src/views/useSceneTree.ts:33                 |     1 |     1 | medium   |
| D2  | A truncated array is labeled with its preview length (Array(101)) instead of the real length from the truncation marker                                                                | packages/devtools/src/views/ValueView.tsx:40                   |     – |     0 | low      |
| D3  | A synchronous throw from a query callback leaves busy set and done never called, so coalesced reads are permanently wedged                                                             | packages/devtools/src/views/coalesced.ts:15 (go)               |     – |     0 | low      |
| D4  | A later overlay toggle can undo an external change to a previously steered flag                                                                                                        | packages/devtools/src/views/StateView.tsx:65 (StateView)       |     2 |     2 | medium   |
| D5  | A string can be clipped with no way to inspect its retained contents                                                                                                                   | packages/devtools/src/views/ValueView.module.css:44 (.string)  |     2 |     1 | medium   |
| D6  | Expanding trace rows with disclosure buttons accumulates IDs after their records age out                                                                                               | packages/devtools/src/views/TraceTable.tsx:104 (TraceTable)    |     2 |     1 | low      |
| D7  | Showing an additional trace category can remove rows from a category that is still enabled                                                                                             | packages/devtools/src/views/TraceTable.tsx:70 (TraceTable)     |     2 |     1 | low      |
| D8  | Scene reads can be continuously discarded while the canvas is changing                                                                                                                 | packages/devtools/src/views/useSceneTree.ts:36 (useSceneTree)  |     2 |     1 | medium   |
| D9  | The scene tree keeps request counters for removed groups indefinitely                                                                                                                  | packages/devtools/src/views/useSceneTree.ts:35 (useSceneTree)  |     2 |     2 | low      |
| D10 | Folding a group under a resting pointer can leave its child highlighted                                                                                                                | packages/devtools/src/views/SceneView.tsx:66 (SceneView)       |     2 |     2 | low      |
| D11 | The scene reports itself empty while its first read is still pending                                                                                                                   | packages/devtools/src/views/SceneView.tsx:70 (SceneView)       |     3 |     1 | low      |
| D12 | Populated top-level Map, Set, and array probes are shown without their type and size                                                                                                   | packages/devtools/src/views/ValueView.tsx:118 (ValueView)      |     3 |     1 | low      |
| D13 | Switching tools leaves the Registry's reset-action status stale                                                                                                                        | packages/devtools/src/views/RegistryView.tsx:44 (RegistryView) |     3 |     1 | medium   |
