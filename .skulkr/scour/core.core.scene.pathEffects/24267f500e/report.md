# core.core.scene.pathEffects: saturation

Repeated blind reviews of the area `core.core.scene.pathEffects` (16 files, 1507 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report core.core.scene.pathEffects` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        3 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.16 |    $0.09 |     0.2 |
|   3 | codex  |        6 |   4 |        8 |   6 |   2 |       14.0 |    6.0 |    45.0% | $0.38 |    $0.10 |     1.5 |
|   4 | codex  |        5 |   1 |        9 |   4 |   4 |       10.5 |    1.5 |    16.0% | $0.33 |    $0.12 |     1.4 |
|   5 | codex  |        7 |   2 |       11 |   4 |   4 |       12.6 |    1.6 |    12.1% | $0.37 |    $0.13 |     1.7 |
|   6 | codex  |        7 |   2 |       13 |   5 |   3 |       16.5 |    3.5 |    13.9% | $0.48 |    $0.15 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       14.1 |    2.1 |    10.4% |       – |
| all sources | Chao2     |         7 |       13 |        6.0 |    3.6 |    14.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                       | where                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A settled callback that throws leaves the callbacks queued behind it unrun until some later notification, or forever if nothing else changes                                                 | packages/core/src/core/scene/notifier.ts:38 (flush)                        |     1 |     1 | low      |
| D2  | The post-edit pass calls storedOf without the resize anchor, so a resize can commit a different pose from its last preview and move the edge the drag held fixed                             | packages/core/src/core/scene/outputGrid.ts:76                              |     2 |     2 | medium   |
| D3  | The history path calls a registered operation's apply or revert without its receiver, so a handler whose methods use `this` can throw on a standalone scene.recordOp or during undo and redo | packages/core/src/core/scene/opTable.ts:86                                 |     2 |     3 | medium   |
| D4  | Joining matching bands replaces the first band's endpoint with a shorter later item's end, so a continuous underline, overline or strikethrough ends early under fit spacing                 | packages/core/src/core/scene/pathEffects/textAlongBands.ts:45              |     2 |     5 | low      |
| D5  | Loading a scene can re-snap locked nodes that a grid edit left alone                                                                                                                         | packages/core/src/core/scene/outputGrid.ts:106 (quantizedSpecs)            |     3 |     3 | medium   |
| D6  | A nested edit from a subscriber can flush settled callbacks before the outer notification finishes                                                                                           | packages/core/src/core/scene/notifier.ts:35 (flush)                        |     3 |     2 | low      |
| D7  | Relayering a source can leave path-effect geometry stale                                                                                                                                     | packages/core/src/core/scene/pathEffects/derive.ts:112 (current)           |     3 |     4 | medium   |
| D8  | Text decorations draw bridges over gaps between path contours                                                                                                                                | packages/core/src/core/scene/pathEffects/textAlongBands.ts:66 (ribbonPart) |     3 |     3 | medium   |
| D9  | A settled callback that throws when no notification is held lets its error escape to the caller of whenSettled                                                                               | packages/core/src/core/scene/notifier.ts:89 (whenSettled)                  |     4 |     2 | low      |
| D10 | Applying a roughen effect to a painted tween loses the tween's paint                                                                                                                         | packages/core/src/core/scene/pathEffects/effects.ts:73 (effectParts)       |     5 |     1 | medium   |
| D11 | A collapsed tween spine piles count-spaced steps onto one point                                                                                                                              | packages/core/src/core/scene/pathEffects/tween.ts:87 (tweenParts)          |     5 |     1 | low      |
| D12 | Different registered op kinds can produce the same coalesce key and merge into one undo entry                                                                                                | packages/core/src/core/scene/opTable.ts:88 (coalesceKeyFor)                |     6 |     1 | medium   |
| D13 | An outer op's non-scene change can disappear from undo                                                                                                                                       | packages/core/src/core/scene/outerOps.ts:80 (causing)                      |     6 |     1 | medium   |
