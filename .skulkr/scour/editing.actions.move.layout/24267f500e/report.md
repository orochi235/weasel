# editing.actions.move.layout: saturation

Repeated blind reviews of the area `editing.actions.move.layout` (9 files, 825 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report editing.actions.move.layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| claude      | Chao2     |        16 |        2 |        2.9 |    0.9 |    88.2% |       – |
| all sources | Chao2     |        18 |        5 |        1.0 |    9.4 |    97.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                      | where                                                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A behavior that throws during move start leaves earlier-started behaviors' timers or preview resources active, with no handle to end them                                                   | packages/editing/src/actions/move/session.ts:166                                                    |     1 |     1 | medium   |
| D2  | Source reflow discards a sibling pose change when the descriptor bounds match, dropping rotation-only changes from preview and commit                                                       | packages/editing/src/actions/move/layout/dropPass.ts:99                                             |     1 |     1 | low      |
| D3  | Layout exit detection falls back to the pose's unrotated axis-aligned bounds for rotated containers without a contains callback, misclassifying releases inside/outside the drawn container | packages/editing/src/actions/move/layout/exits.ts:32                                                |     – |     0 | medium   |
| D4  | Layout exits ignore a plain container's refusal, so the node lands elsewhere instead of the drop moving nothing                                                                             | packages/editing/src/actions/move/layout/exits.ts:47 (resolveLayoutExits / landingOn), :62 (onPage) |     – |     0 | medium   |
| D5  | A layout exit over a page that refuses the drop lands the node on the pasteboard or its own page instead of following the page rule                                                         | packages/editing/src/actions/move/layout/exits.ts:62 (resolveLayoutExits, onPage)                   |     – |     0 | medium   |
