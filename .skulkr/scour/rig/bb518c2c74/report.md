# rig: saturation

Repeated blind reviews of the area `rig` (17 files, 1044 lines) at the frozen commit
`bb518c2c74`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.1%). The next defect should cost about $1.13. `skulkr scour report rig` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.92 |    $0.46 |     1.9 |
|   2 | claude |        2 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.62 |    $0.51 |     1.6 |
|   3 | claude |        3 |   2 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.70 |    $0.45 |     1.6 |
|   4 | claude |        2 |   1 |        6 |   4 |   1 |        8.3 |    2.3 |    38.1% | $0.72 |    $0.49 |     1.8 |
|   5 | claude |        5 |   1 |        7 |   3 |   2 |        8.8 |    1.8 |    16.1% | $0.72 |    $0.52 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |        7 |        8.8 |    1.8 |    16.1% |       – |
| all sources | Chao2     |         5 |        7 |        5.0 |    1.8 |    16.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                                                                                                                                                                           | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A bone drag that ends back at its press commits a zero-length bone (and, with no joint active, a stacked root)                          | packages/rig/src/bone/boneActions.ts:96 (shapeAction, `onMove` / `onEnd`)                                                                                                                                                       |     1 |      3 | low      |
| D2  | The tools pass `RigEditState` methods around unbound, so a class that implements the public interface breaks                            | packages/rig/src/weight/useWeightTool.ts:58 (useWeightTool `env`: `painted: state.painted, paint: state.paint`; `listenAll(state.listen, …)` at :65); packages/rig/src/bone/useBoneTool.ts:66 (`listenAll(…, state.listen, …)`) |     1 |      4 | low      |
| D3  | createLiveSubscribe.setSource still calls a listener that an earlier listener unsubscribed during the same notify pass                  | packages/rig/src/bone/liveSubscribe.ts:29 (setSource)                                                                                                                                                                           |     2 |      1 | low      |
| D4  | Rig overlays read kit-setting dot radii each frame but never subscribe to the kit-settings store, so a changed radius doesn't repaint   | packages/rig/src/bone/useBoneTool.ts:80 (useBoneTool overlay); packages/rig/src/weight/useWeightTool.ts:66 (useWeightTool overlay)                                                                                              |     3 |      2 | medium   |
| D5  | Deactivating the weight tool mid-stroke empties the painted weights, but the stroke continues and commits only what it paints afterward | packages/rig/src/weight/useWeightTool.ts:96 (onDeactivate); packages/rig/src/weight/weightActions.ts:145-158 (weight.paint start/onEnd)                                                                                         |     3 |      1 | low      |
| D6  | useLiveSubscribe resubscribes and fires every listener on each render when given an inline subscribe function                           | packages/rig/src/bone/liveSubscribe.ts:37 (useLiveSubscribe), via :22 (setSource)                                                                                                                                               |     4 |      2 | low      |
| D7  | A first bone drawn with a single path selected lands on the path itself, which the weight tool can then never paint                     | packages/rig/src/useRigTools.ts:26 (rigOfSelection)                                                                                                                                                                             |     5 |      1 | medium   |
