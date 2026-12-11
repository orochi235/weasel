# font.outline.sfnt: saturation

Repeated blind reviews of the area `font.outline.sfnt` (5 files, 876 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report font.outline.sfnt` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude      | Chao2     |         5 |        2 |        2.0 |    0.0 |    22.2% |       – |
| all sources | Chao2     |         7 |        4 |        1.0 |    1.3 |    54.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | A subscriber reacting to the synchronous loading update reenters beginLoad before slot.load is set, which parses the source twice and publishes readiness twice | packages/font/src/outline/outlineRegistry.ts:277 (beginLoad) |     – |     0 | medium   |
| D2  | A .ttc whose member offsets all name one huge directory makes membersOf reread it per member, quadratic work on a damaged file                                  | packages/font/src/outline/sfnt.ts:212 (membersOf)            |     – |     0 | medium   |
| D3  | A WOFF's output buffer is sized from recorded table lengths, up to 1032× the file size, before any table is inflated                                            | packages/font/src/outline/woff.ts:43 (sfntFromWoff)          |     – |     0 | low      |
| D4  | Waiters on a replaced registration stay blocked on the obsolete slow load instead of moving to the ready replacement, so export can hang                        | packages/font/src/outline/outlineRegistry.ts:281             |     1 |     1 | medium   |
