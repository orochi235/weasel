# diagram.sequence.authoring: saturation

Repeated blind reviews of the area `diagram.sequence.authoring` (7 files, 954 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.sequence.authoring` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        3.3 |    0.3 |    25.0% |       – |
| all sources | Chao2     |         2 |        3 |        1.0 |    0.3 |    25.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                            | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------|------:|------:|----------|
| D1  | Adding a box that regroups participants leaves a surviving box with non-contiguous members, so its span straddles the new box's columns          | packages/diagram/src/sequence/author.ts:103      |     1 |     1 | medium   |
| D2  | Inserting a fragment checks only the outer fragment ID, so nested descendants can reuse existing IDs                                             | packages/diagram/src/sequence/authorSteps.ts:54  |     – |     0 | medium   |
| D3  | Adding a fragment section at index 0 inserts it at index 1 because the index is clamped to a minimum of one, contrary to its documented contract | packages/diagram/src/sequence/authorSteps.ts:207 |     1 |     1 | low      |
