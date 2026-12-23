# editing.engine: saturation

Repeated blind reviews of the area `editing.engine` (22 files, 1520 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report editing.engine` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        5 |   5 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.37 |    $0.07 |     1.4 |
|   3 | codex  |        7 |   2 |        9 |   4 |   5 |       10.1 |    1.1 |    12.7% | $0.41 |    $0.10 |     1.8 |
|   4 | codex  |        7 |   2 |       11 |   4 |   4 |       12.5 |    1.5 |    11.4% | $0.40 |    $0.12 |     1.7 |
|   5 | codex  |        5 |   2 |       13 |   5 |   4 |       15.5 |    2.5 |    13.2% | $0.37 |    $0.13 |     1.5 |
|   6 | codex  |        8 |   3 |       16 |   7 |   4 |       21.1 |    5.1 |    15.8% | $0.36 |    $0.13 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         7 |       16 |        6.0 |    5.3 |    16.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                                                            | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Replacing the selection externally keeps the old range anchor, so the next range click starts from it instead of the new selection's last ID | packages/editing/src/selection/useSelection.ts:79                                                |     1 |     1 | low      |
| D2  | Returning to a scene whose selection was cleared reapplies the hook's initial selection, undoing the user's clear                            | packages/editing/src/selection/useSelection.ts:121                                               |     1 |     1 | low      |
| D3  | SVG text is discarded when an unsupported file accompanies it                                                                                | packages/editing/src/ingest/svgHandler.ts:108 (kitSvgHandler.handle)                             |     2 |     4 | medium   |
| D4  | A malformed first clipboard flavor masks a usable copy in another flavor                                                                     | packages/editing/src/ingest/weaselJsonHandler.ts:65 (kitWeaselJsonHandler.handle)                |     2 |     5 | medium   |
| D5  | A newly attached scene is seeded from the hook's original props instead of the current ones                                                  | packages/editing/src/selection/useSelection.ts:130 (useSelection)                                |     2 |     2 | medium   |
| D6  | An intervening selection change can leave a stale range anchor after undo, so the next range click starts from the wrong ID                  | packages/editing/src/selection/useSelection.ts:83 (createSelection.applyClick)                   |     2 |     5 | medium   |
| D7  | The kit binding sweep omits the opacity scrub tool, so its bindings go unchecked                                                             | packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:132 (builtinTools) |     2 |     4 | low      |
| D8  | The kit binding sweep misses double-click group entry and Escape group exit, so those bindings go unchecked                                  | packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:95 (Sweep.preset)  |     3 |     3 | low      |
| D9  | A drop restarts the next clipboard paste cascade from its drop point                                                                         | packages/editing/src/ingest/weaselJsonHandler.ts:97 (kitWeaselJsonHandler.handle)                |     3 |     2 | low      |
| D10 | A locked outlined mark remains a Pathfinder operand                                                                                          | packages/editing/src/deps/sceneLeaves.ts:103 (createSceneBooleansAdapter.getOutline)             |     4 |     2 | medium   |
| D11 | SVG text with an internal DOCTYPE subset is rejected                                                                                         | packages/editing/src/ingest/svgHandler.ts:66 (sniffSvgText)                                      |     4 |     1 | low      |
| D12 | The kit binding sweep omits the image tool, so its bindings go unchecked                                                                     | packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:132 (builtinTools) |     5 |     2 | low      |
| D13 | The imperative selection getter exposes the store's array as mutable, so a caller can alter the selection in place                           | packages/editing/src/selection/useSelection.ts:50 (createSelection.get)                          |     5 |     1 | medium   |
| D14 | A deferred scene adapter makes repeated OS paste use page-local coordinates as world coordinates                                             | packages/editing/src/ingest/weaselJsonHandler.ts:97 (kitWeaselJsonHandler.handle)                |     6 |     1 | medium   |
| D15 | Disabling native clipboard paste also drops the embedded SVG fallback                                                                        | packages/editing/src/ingest/weaselJsonHandler.ts:50 (kitWeaselJsonHandler.match)                 |     6 |     1 | medium   |
| D16 | The SVG handler ignores clipboard strings explicitly typed as SVG                                                                            | packages/editing/src/ingest/svgHandler.ts:97 (kitSvgHandler.match)                               |     6 |     1 | medium   |
