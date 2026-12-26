# core.core.scene.poses: saturation

Repeated blind reviews of the area `core.core.scene.poses` (13 files, 1545 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report core.core.scene.poses` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.22 |    $0.22 |     0.1 |
|   3 | codex  |        7 |   8 |       10 |  10 |   0 |       40.0 |   30.0 |    90.0% | $0.30 |    $0.07 |     0.3 |
|   4 | codex  |       11 |   7 |       17 |  13 |   4 |       32.8 |   15.8 |    51.4% | $0.54 |    $0.07 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       18 |        4.0 |   19.6 |    55.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                 | where                                                               | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | Replacing a node via spec reconciliation re-adds its unchanged descendants from their original specs, resetting live edits (e.g. a drag) to fields unchanged between spec lists                                        | packages/core/src/core/scene/reconcileSpecs.ts:54                   |     – |     0 | medium   |
| D2  | Pose feed does not report a node replaced under the same id with a different kind when its pose, data and layer are unchanged, so a renderer keeps drawing the old kind                                                | packages/core/src/core/scene/poseFeed.ts:42 (snapshot compare)      |     1 |     1 | medium   |
| D3  | Clearing a ply from the wrong node deletes its saved claim, so on reinstall the ply's precedence changes and it can override a writer that was above it                                                                | packages/core/src/core/scene/plyStacks.ts:58                        |     2 |     1 | –        |
| D4  | Replacing a node during spec reconciliation (e.g. a changed pickable flag) deletes its whole removal closure, permanently losing scene-authored children and dependent edges absent from the specs, with no undo entry | packages/core/src/core/scene/reconcileSpecs.ts:32                   |     3 |     1 | high     |
| D5  | Replacing a node during spec reconciliation appends it at the end of its siblings, changing its stacking order, and reorderToSpecs skips the parent because the spec id lists are unchanged                            | packages/core/src/core/scene/reconcileSpecs.ts:120                  |     3 |     2 | medium   |
| D6  | An override entry shared across two nodes reuses the first node's claim timestamp, so on the second node it can land below an older writer even when newly installed                                                   | packages/core/src/core/scene/plyStacks.ts:31 (claim)                |     3 |     2 | medium   |
| D7  | Releasing an override entry deletes its claim timestamp before checking that the entry is installed on the requested node, erasing ordering another node needs                                                         | packages/core/src/core/scene/plyStacks.ts:31 (release)              |     3 |     1 | medium   |
| D8  | A caught failure of scene.untracked inside scene.batch leaves the failed edit's external op applied and recorded in the batch's undo entry                                                                             | packages/core/src/core/scene/recorder.ts:209 (untracked)            |     3 |     1 | high     |
| D9  | The pose feed does not report a change to a node's document pose while an override holds its effective pose steady, so a feed-driven renderer keeps a stale node.pose                                                  | packages/core/src/core/scene/poseFeed.ts:51                         |     3 |     1 | medium   |
| D10 | Pose removals keep the removed node's pose by reference, so a writer reusing its override buffer moves the exit animation's starting point                                                                             | packages/core/src/core/scene/poseRemovals.ts:76 (seeOff)            |     3 |     2 | medium   |
| D11 | Undo and redo of coalesced pose edits report the wrong from pose, taken from historical op payloads instead of the stored pose before replay                                                                           | packages/core/src/core/scene/poseWrites.ts:168                      |     3 |     2 | medium   |
| D12 | A removed child can inherit a parent's later transform in the departure report                                                                                                                                         | packages/core/src/core/scene/poseRemovals.ts:119 (drain)            |     4 |     1 | medium   |
| D13 | Removing a temporary group reports its existing children in the wrong frame                                                                                                                                            | packages/core/src/core/scene/poseRemovals.ts:92 (seeOff)            |     4 |     1 | medium   |
| D14 | Negative insertion indices put the preview and the committed node in different sibling slots                                                                                                                           | packages/core/src/core/scene/proposedNodes.ts:63 (childrenOf)       |     4 |     1 | low      |
| D15 | Relayering a parent during spec reconciliation can erase the live layers of its unspecced children                                                                                                                     | packages/core/src/core/scene/reconcileSpecs.ts:48 (reconcileSpecs)  |     4 |     1 | medium   |
| D16 | Replacing a node during spec reconciliation discards its live edits to fields unchanged between spec lists                                                                                                             | packages/core/src/core/scene/reconcileSpecs.ts:36 (reconcileSpecs)  |     4 |     1 | medium   |
| D17 | A throwing edit-pass op leaves earlier external effects from the same pass applied                                                                                                                                     | packages/core/src/core/scene/recorder.ts:160 (applyCapturing)       |     4 |     1 | medium   |
| D18 | Session removals report the document view's pose instead of the acting session's preview                                                                                                                               | packages/core/src/core/scene/poseWrites.ts:124 (createPoseWriteLog) |     4 |     1 | medium   |
| D19 | A caught failure of scene.untracked inside scene.batch leaves the failed edit's external op applied and recorded in the batch's undo entry                                                                             | packages/core/src/core/scene/recorder.ts:209 (untracked)            |     – |     0 | high     |
| D20 | A throwing edit-pass op leaves earlier external effects from the same pass applied                                                                                                                                     | packages/core/src/core/scene/recorder.ts:160 (applyCapturing)       |     – |     0 | medium   |
| D21 | A bare registered op can create separate undo entries for its own scene writes                                                                                                                                         | packages/core/src/core/scene/recorder.ts:242 (record)               |     – |     0 | medium   |
| D22 | A caught nested applyBatch failure leaves auxiliary writes outside history                                                                                                                                             | packages/core/src/core/scene/recorder.ts:147 (joinBatch)            |     – |     0 | medium   |
| D23 | Layout caused by untracked writes can enter the enclosing batch's undo entry                                                                                                                                           | packages/core/src/core/scene/recorder.ts:257 (untracked)            |     – |     0 | medium   |
| D24 | A caught untracked failure can still trigger layout in the outer edit                                                                                                                                                  | packages/core/src/core/scene/recorder.ts:257 (untracked)            |     – |     0 | medium   |
| D25 | A failed nested applyBatch leaves a stale pre-edit layout pose                                                                                                                                                         | packages/core/src/core/scene/recorder.ts:147 (joinBatch)            |     – |     0 | low      |
| D26 | A failed joined applyBatch can strand external writes from a successful inner applyBatch                                                                                                                               | packages/core/src/core/scene/recorder.ts:145 (joinBatch)            |     – |     0 | medium   |
| D27 | A joined op that writes to both the document and application state loses its external undo                                                                                                                             | packages/core/src/core/scene/recorder.ts:138 (joinBatch)            |     – |     0 | medium   |
| D28 | Reflow callbacks run before the batch reaches history and can write without triggering layout                                                                                                                          | packages/core/src/core/scene/recorder.ts:215 (batch)                |     – |     0 | medium   |
| D29 | An idle edit pass disables coalescing for bare registered ops                                                                                                                                                          | packages/core/src/core/scene/recorder.ts:239 (record)               |     – |     0 | medium   |
| D30 | Render-order cache invalidation retains removed nodes until the next paint-order read                                                                                                                                  | packages/core/src/core/scene/renderOrder.ts:47 (invalidate)         |     – |     0 | medium   |
