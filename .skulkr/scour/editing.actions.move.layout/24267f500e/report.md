# editing.actions.move.layout: saturation

Repeated blind reviews of the area `editing.actions.move.layout` (10 files, 825 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report editing.actions.move.layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.2 |
|   2 | codex  |        7 |   7 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.61 |    $0.08 |     2.2 |
|   3 | codex  |        5 |   2 |       11 |   8 |   3 |       18.1 |    7.1 |    41.6% | $0.47 |    $0.11 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        9 |       12.0 |    3.0 |    25.0% |       – |
| all sources | Chao2     |        20 |       14 |        3.0 |   19.2 |    62.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                      | where                                                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A behavior that throws during move start leaves earlier-started behaviors' timers or preview resources active, with no handle to end them                                                   | packages/editing/src/actions/move/session.ts:166                                                    |     1 |     1 | medium   |
| D2  | Source reflow discards a sibling pose change when the descriptor bounds match, dropping rotation-only changes from preview and commit                                                       | packages/editing/src/actions/move/layout/dropPass.ts:99                                             |     1 |     1 | low      |
| D3  | Layout exit detection falls back to the pose's unrotated axis-aligned bounds for rotated containers without a contains callback, misclassifying releases inside/outside the drawn container | packages/editing/src/actions/move/layout/exits.ts:32                                                |     – |     0 | medium   |
| D4  | Layout exits ignore a plain container's refusal, so the node lands elsewhere instead of the drop moving nothing                                                                             | packages/editing/src/actions/move/layout/exits.ts:47 (resolveLayoutExits / landingOn), :62 (onPage) |     – |     0 | medium   |
| D5  | A layout exit over a page that refuses the drop lands the node on the pasteboard or its own page instead of following the page rule                                                         | packages/editing/src/actions/move/layout/exits.ts:62 (resolveLayoutExits, onPage)                   |     – |     0 | medium   |
| D6  | Layout exits can bypass the page overlap rule                                                                                                                                               | packages/editing/src/actions/move/layout/exits.ts:52 (resolveLayoutExits)                           |     2 |     2 | medium   |
| D7  | Descendants of reflowed siblings can follow the preview but stay behind on commit                                                                                                           | packages/editing/src/actions/move/layout/dropPass.ts:181 (runDropPass)                              |     2 |     1 | medium   |
| D8  | Source reflow drops sibling pose changes that preserve both bounds and rotation                                                                                                             | packages/editing/src/actions/move/layout/dropPass.ts:105 (sourceReflow)                             |     2 |     1 | low      |
| D9  | A growing tile grid previews its moved children but keeps its old outline                                                                                                                   | packages/editing/src/actions/move/layout/dropPass.ts:93 (sourceReflow)                              |     2 |     2 | medium   |
| D10 | Drop glides start in the wrong place when a layout changes the dragged node's layer plane                                                                                                   | packages/editing/src/actions/move/layout/glide.ts:80 (landReleased)                                 |     2 |     1 | medium   |
| D11 | An inner layout with no available slot blocks a viable outer layout from taking the drop                                                                                                    | packages/editing/src/actions/move/layout/dropPass.ts:156 (runDropPass)                              |     2 |     2 | medium   |
| D12 | A layout exit can land the node inside a clipped-out group                                                                                                                                  | packages/editing/src/actions/move/layout/exits.ts:61 (resolveLayoutExits)                           |     2 |     1 | medium   |
| D13 | A same-parent release glide jumps when the drop changes the parent's frame                                                                                                                  | packages/editing/src/actions/move/layout/glide.ts:78 (landReleased)                                 |     3 |     1 | medium   |
| D14 | Catching a resizing mark mid-glide preserves only its translation, losing the rest of its in-flight pose                                                                                    | packages/editing/src/actions/move/layout/glide.ts:22 (catchGliding)                                 |     3 |     1 | medium   |
