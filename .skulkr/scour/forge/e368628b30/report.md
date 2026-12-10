# forge: saturation

Repeated blind reviews of the area `forge` (30 files, 2478 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report forge` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | codex  |        1 |   1 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.13 |    $0.08 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        4 |        7.0 |    3.0 |    60.0% |       – |
| all sources | Chao2     |         2 |        4 |        2.0 |    3.0 |    60.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                               | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------|------:|------:|----------|
| D1  | Story tests can render native stories with null state before initialState is seeded; runStory keeps the first render error               | packages/forge/src/test/runStory.tsx:37 (TestTrial) |     1 |     1 | medium   |
| D2  | A timed-out story test whose setup.prepare is still pending mounts a React root into the detached container after the next run's cleanup | packages/forge/src/test/runStory.tsx:127            |     1 |     1 | medium   |
| D3  | encodeKnob passes cyclic or BigInt-containing structured knobs to JSON.stringify, which throws instead of returning undefined            | packages/forge/src/route/url.ts:117 (encodeKnob)    |     1 |     1 | medium   |
| D4  | encodeKnob skips null for generic JSON knobs, so a shared explicit null reverts to the default when the link opens                       | packages/forge/src/route/url.ts:117 (encodeKnob)    |     2 |     1 | low      |
