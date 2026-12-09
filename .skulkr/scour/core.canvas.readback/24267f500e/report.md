# core.canvas.readback: saturation

Repeated blind reviews of the area `core.canvas.readback` (26 files, 2693 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report core.canvas.readback` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude      | Chao2     |        13 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        15 |        3 |        1.0 |    2.8 |    93.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Finite validated source width and scale can multiply to infinite or over-limit pixel dimensions that reach canvas sizing and buffer allocation unchecked | packages/core/src/canvas/pixelRenderRect.ts:28                                                               |     – |     0 | medium   |
| D2  | checkPixelRenderRect's doc says it imports nothing, but it imports @weasel-js/registry                                                                   | packages/core/src/canvas/pixelRenderRect.ts:1                                                                |     – |     0 | –        |
| D3  | regionAround clamps only the origin, so a requested rectangle larger than the target view extends outside it despite the containment promise             | packages/core/src/canvas/readback.ts:14 (regionAround)                                                       |     1 |     1 | low      |
| D4  | wireSceneSlotToScene builds a fresh scene-wide reach tree for tiles on every call                                                                        | packages/core/src/canvas/sceneSlotWiring.ts:85 (wireSceneSlotToScene)                                        |     – |     0 | –        |
| D5  | Paste in a non-composing scene leaves a pasted group's children behind at their old position instead of moving them with the group                       | packages/core/src/canvas/sceneClipboard.ts:259 (pasteSceneSnapshot ridesPastedFrame / placed), :78 (poseFor) |     – |     0 | –        |
| D6  | WebGPU readback: an earlier region read that resolves late overwrites last with stale pixels                                                             | packages/core/src/canvas/readback.ts:86 (createCanvasReader.region)                                          |     – |     0 | –        |
| D7  | readGl positions the read using the canvas height instead of the drawing buffer's height, so the region it reads is offset when the two differ           | packages/core/src/canvas/readback.ts:51, :83 (readGl, createCanvasReader)                                    |     – |     0 | –        |
| D8  | debugSnapshotArgs lets an explicit `annotations: undefined` override its default of true                                                                 | packages/core/src/canvas/renderDebugSnapshot.ts:52 (debugSnapshotArgs)                                       |     – |     0 | –        |
| D9  | Pasting a multi-level cluster into a container on a higher layer throws                                                                                  | packages/core/src/canvas/sceneClipboard.ts:268 (pasteSceneSnapshot, layerOf)                                 |     – |     0 | –        |
