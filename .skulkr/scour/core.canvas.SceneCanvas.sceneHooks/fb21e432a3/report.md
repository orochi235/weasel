# core.canvas.SceneCanvas.sceneHooks: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.sceneHooks` (21 files, 2111 lines) at the frozen commit
`fb21e432a3`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.47). The next defect should cost about $3.29. `skulkr scour report core.canvas.SceneCanvas.sceneHooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.88 |        – |     3.6 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.86 |        – |     2.2 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $1.29 |        – |     3.4 |
|   4 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $1.13 |    $5.16 |     2.9 |
|   5 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.48 |    $5.64 |     1.3 |
|   6 | codex  |        1 |   1 |        2 |   2 |   0 |        2.8 |    0.8 |    71.4% | $0.22 |    $2.93 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        1 |        1.0 |    0.0 |     0.0% |       – |
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |         6 |        2 |        6.0 |    1.0 |    71.4% |       – |
| claude × codex | Chapman   |         – |        2 |        3.0 |    1.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                                                                  | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | In worker mode, `colorAt` samples (and the page ghosts paint) the kit's `defaultDrawOne`, not what the worker paints                                        | packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts:38 (useSceneColorAt)                                           |     4 |      1 |     0 | medium   |
| D2  | Late tool takeover leaves Escape resolving against the internal tools' active id captured on mount, so Escape does nothing or selects the wrong default     | packages/core/src/canvas/SceneCanvas/useToolKeybindings.ts:36 (useToolKeybindings)                                     |     6 |      0 |     1 | low      |
| D3  | The finiteness guard sums pick-box fields, so a finite box near 1e308 overflows to infinity and is rejected (bounds return null)                            | packages/core/src/canvas/SceneCanvas/useScenePickers.ts:214                                                            |     – |      0 |     0 | low      |
| D4  | A tool's `extendClickLocked` set to `undefined` in `selectTool` erases the kit's path-edit lock                                                             | packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts:35-40 (selectToolWithDefaults)                          |     – |      0 |     0 | –        |
| D5  | useViewportWithoutView warns that navigation "does nothing" when `viewport` only switches navigation off                                                    | packages/core/src/canvas/SceneCanvas/useViewportWithoutView.ts:11 (useViewportWithoutView)                             |     – |      0 |     0 | –        |
| D6  | routing={[]} silently turns off double-click naming, so a double-click on a grouped member names the member instead of its outermost group                  | packages/core/src/canvas/SceneCanvas/useScenePicking.ts:112 (doubleClickNames)                                         |     – |      0 |     0 | –        |
| D7  | A press routed to a view id the registry does not hold loses lod-aware and pixel picking, even though it uses the surface's camera                          | packages/core/src/canvas/SceneCanvas/useScenePickers.ts:288-291 (askedBy) with :365-370 (askedOwnView)                 |     – |      0 |     0 | –        |
| D8  | SceneCanvas never passes a style to its dispatcher-overlay layer, so DispatcherOverlayStyle (including roles) cannot reach the marquee/lasso/polyline paint | packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts:131 (useSceneCanvasLayers), :182                          |     – |      0 |     0 | –        |
| D9  | Re-registering the standard actions under the same ids leaves a configured pinch zoom buried under the kit default                                          | packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts:150 (useSceneStandardActions → useViewportActions rev) |     – |      0 |     0 | –        |
| D10 | A selectionOverlay slot with outline.follow 'shape' and poseById puts chrome on the stroke even with boundsIncludeStroke false                              | packages/core/src/canvas/SceneCanvas/useSelectionOverlayLayer.ts:55 (useSelectionOverlayLayer)                         |     – |      0 |     0 | –        |
| D11 | A custom selectionOverlay layer entry loses its before/after anchors, unlike pathEditingOverlay                                                             | packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts:176 (layers memo) with useSelectionOverlayLayer.ts:53     |     – |      0 |     0 | –        |
