# ui.components.part4_1: saturation

Repeated blind reviews of the area `ui.components.part4_1` (4 files, 93 lines) at the frozen commit
`ad06a0cea5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.99). The next defect should cost about $0.31. `skulkr ledger report ui.components.part4_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.30 |    $0.10 |     2.1 |
|   2 | codex  |        3 |   0 |        3 |   0 |   3 |        3.0 |    0.0 |     0.0% | $0.25 |    $0.19 |     1.5 |
|   3 | codex  |        2 |   1 |        4 |   1 |   2 |        4.2 |    0.2 |     4.2% | $0.31 |    $0.22 |     1.8 |
|   4 | codex  |        3 |   1 |        5 |   1 |   3 |        5.1 |    0.1 |     3.0% | $0.37 |    $0.25 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        14 |        7 |        8.4 |    1.4 |    20.0% |       – |
| all sources | Chao2     |        14 |        7 |        4.0 |    1.4 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                    | where                                                                         | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Both-mode galleries lose the selected Forge theme inside each mode scope                  | packages/ui/src/components/Foundations/modeScope.story.tsx:14 (ModeScope)     |     – |     0 | medium   |
| D2  | Both-mode galleries lose the selected Forge theme inside each mode scope                  | packages/ui/src/components/Foundations/modeScope.story.tsx:14 (ModeScope)     |     – |     0 | medium   |
| D3  | Type scale readouts go stale when a viewport-relative override resizes                    | packages/ui/src/components/Foundations/themeEdits.story.ts:10 (useThemeEdits) |     1 |     4 | low      |
| D4  | The inline-code size is previewed with the body font                                      | packages/ui/src/components/Foundations/sizeScale.story.tsx:20 (SizeRow)       |     1 |     2 | low      |
| D5  | ModeScope resets inherited tint and palette overrides                                     | packages/ui/src/components/Foundations/modeScope.story.tsx:16 (ModeScope)     |     1 |     2 | low      |
| D6  | The size scale lists the relative inline-code size as if it were a step of the type scale | packages/ui/src/components/Foundations/sizeScale.story.tsx:9 (SIZE_TOKENS)    |     3 |     2 | low      |
| D7  | Dragging the sample-size slider triggers unrelated theme measurements                     | packages/ui/src/components/Foundations/themeEdits.story.ts:9 (useThemeEdits)  |     4 |     1 | low      |
