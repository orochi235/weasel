# forge.frame.indexPage: saturation

Repeated blind reviews of the area `forge.frame.indexPage` (15 files, 1555 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report forge.frame.indexPage` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        4 |        7.0 |    3.0 |    60.0% |       – |
| all sources | Chao2     |         2 |        4 |        1.0 |    3.0 |    60.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                   | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | A synchronously throwing importer in the eager preload makes mountFrame reject before saying hello or reporting the import fault to the parent | packages/forge/src/frame/mountFrame.tsx:80 (mountFrame) |     – |     0 | medium   |
| D2  | answeredKey is set before answerSchema runs, so a transient predicate throw suppresses schema answers for later inputs with the same config    | packages/forge/src/frame/storySession.tsx:90            |     – |     0 | medium   |
| D3  | Fullscreen preview keeps its stale fitted height when its content becomes empty, since no fit is scheduled on child-list change                | packages/forge/src/frame/index/useFullscreenFit.ts:32   |     1 |     1 | low      |
| D4  | A story session disposed during the first render's font wait still sends its rendered notification                                             | packages/forge/src/frame/storySession.tsx:47            |     1 |     1 | low      |
