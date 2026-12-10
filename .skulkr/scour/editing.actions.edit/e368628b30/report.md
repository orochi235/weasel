# editing.actions.edit: saturation

Repeated blind reviews of the area `editing.actions.edit` (16 files, 1264 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.31. `skulkr scour report editing.actions.edit` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.13 |    $0.15 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| all sources | Chao2     |         2 |        2 |        2.0 |    0.5 |    33.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | A sparse four-slot RGBA array passes validation because Array.every skips holes, so undefined channels are written into the anchor's color | packages/editing/src/actions/edit/setVertexColor.ts:16     |     1 |     1 | low      |
| D2  | Paint gesture commit overwrites the whole fill/stroke record from gesture-start state, reverting concurrent edits to other paint fields    | packages/editing/src/actions/edit/createPaintAction.ts:178 |     2 |     1 | medium   |
