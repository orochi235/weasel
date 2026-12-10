# core.animation.rig: saturation

Repeated blind reviews of the area `core.animation.rig` (12 files, 1152 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.1%). The next defect should cost about $0.83. `skulkr scour report core.animation.rig` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| claude      | Chao2     |        23 |       10 |       14.0 |    4.0 |    19.8% |       – |
| all sources | Chao2     |        26 |       11 |        2.0 |    3.0 |    18.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                               | where                                                                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Animation wrappers hide optional adapter methods (e.g. previewPoses) installed on the backing adapter after wrapping                                                                 | packages/core/src/animation/wrappers/overlayAdapter.ts:16 (overlayAdapter)                                                                 |     2 |     1 | low      |
| D2  | Cancellation from a synchronous tween start listener is missed because the cancel watcher is installed after the tween call returns, stranding the departing node in the leaving map | packages/core/src/animation/wrappers/animateLifecycle.ts:95                                                                                |     – |     0 | medium   |
| D3  | A rotated skinned node is bent and baked with its rotation applied twice                                                                                                             | packages/core/src/animation/rig/skinBinding.ts:82 (bindSkins show) and :94 (write)                                                         |     – |     0 | –        |
| D4  | useRigNode throws during render for a node under the rig that has a skin but no path                                                                                                 | packages/core/src/animation/rig/rigNode.ts:156-160 (read) → skinBinding.ts:66 (bindSkins)                                                  |     – |     0 | –        |
| D5  | animateOnSetPose and animateLifecycle spread the adapter, dropping every prototype method of a class-based adapter                                                                   | packages/core/src/animation/wrappers/animateOnSetPose.ts:56 and packages/core/src/animation/wrappers/animateLifecycle.ts:46 (`...adapter`) |     – |     0 | –        |
| D6  | useRigNode throws during render when its rig node is deleted                                                                                                                         | packages/core/src/animation/rig/rigNode.ts:168 (read), called from useRigNode's useMemo at :222                                            |     – |     0 | –        |
| D7  | A Rig rebound on the same seat still writes through its dropped binding from place() and pose(), leaving overrides nothing clears                                                    | packages/core/src/animation/rig/bindRig.ts:228-237 (bindRigOn, rig.pose / rig.place)                                                       |     – |     0 | –        |
| D8  | bindRig rejects a node that is both skinned and bound, but silently accepts the same node bound twice                                                                                | packages/core/src/animation/rig/bindRig.ts:186 (bindRigOn binding loop)                                                                    |     – |     0 | –        |
| D9  | useRigNode ignores a change of descriptor, so the skeleton stays placed by the old descriptor                                                                                        | packages/core/src/animation/rig/rigNode.ts:183 (sameRefs) and :216-219 (useRigNode)                                                        |     – |     0 | –        |
| D10 | Rig.bake compounds under useRigNode: the bake's write rebinds the rig with the baked poses as rest while the seat keeps the baked skeleton pose, so the bake is applied twice        | packages/core/src/animation/rig/bindRig.ts:236 (bindRigOn → rig.bake), with packages/core/src/animation/rig/rigNode.ts:216 (useRigNode)    |     – |     0 | –        |
| D11 | Rig.world() returns rest worlds and ignores the seat's placement until the rig is next shown                                                                                         | packages/core/src/animation/rig/bindRig.ts:180 (bindRigOn: `let world = restWorlds`)                                                       |     – |     0 | –        |
