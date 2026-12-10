# forge.frame.host: saturation

Repeated blind reviews of the area `forge.frame.host` (19 files, 1419 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report forge.frame.host` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| all sources | Chao2     |         2 |        3 |        1.0 |    1.5 |    50.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------|------:|------:|----------|
| D1  | CSS var usage scan never visits nested rules, so var() references in nested declarations targeting story descendants are omitted from the used-variable filter | packages/forge/src/frame/cssVarUse.ts:62              |     – |     0 | low      |
| D2  | Overlapping capture requests replace the shared React root before the earlier view paints, leaving the earlier render promise never settled                    | packages/forge/src/frame/capture/mountCapture.tsx:106 |     1 |     1 | medium   |
| D3  | CSS variable report stays stale after a viewport-only resize that changes custom property values through media queries                                         | packages/forge/src/frame/cssVarsWatch.ts:43           |     1 |     1 | low      |
