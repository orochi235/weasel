# core.canvas.SceneCanvas.part1_3 single-pass review

Reviewed the 17 files from the Skulkr manifest at Weasel main commit `8555c85eec15ffd0028741c5241fad5fc471bfc9`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Preset build and merge, public props, snapshot loading, pointer queries, and view bounds | 1 |

## SC13-01 · P3 · The scene prop accepts snapshots missing a required layer list

`packages/core/src/canvas/SceneCanvas/sceneProps.ts:19` makes `systemLayers` optional in the relaxed snapshot type. A scene prop of `{ version: 3, nodes: [] }` consequently type-checks. On the initial render, `useBakedScene` recognizes it as a snapshot and calls `loadScene`, whose shape check rejects it because `systemLayers` is missing. The prop type should require the layer list so the missing field is caught at the call site.

Evidence is from tracing the prop type through the snapshot discriminator and loader. No runtime tests ran. Stopped after the requested single pass.
