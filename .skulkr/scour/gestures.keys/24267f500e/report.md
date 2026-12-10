# gestures.keys: saturation

Repeated blind reviews of the area `gestures.keys` (7 files, 885 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.4%). The next defect should cost about $0.84. `skulkr scour report gestures.keys` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   2 |        4 |   4 |   0 |          – |      – |        – | $1.14 |    $0.28 |     1.9 |
|   2 | claude |        2 |   1 |        5 |   3 |   2 |        6.1 |    1.1 |    18.4% | $0.66 |    $0.36 |     1.5 |
|   3 | claude |        4 |   3 |        8 |   5 |   2 |       12.2 |    4.2 |    29.8% | $0.93 |    $0.34 |     2.2 |
|   4 | claude |        5 |   2 |       10 |   5 |   3 |       13.1 |    3.1 |    21.0% | $0.88 |    $0.36 |     2.2 |
|   5 | claude |        4 |   0 |       10 |   4 |   2 |       13.2 |    3.2 |    14.5% | $0.75 |    $0.44 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         9 |       11 |       16.6 |    5.6 |    16.8% |       – |
| all sources | Chao2     |        10 |       11 |        5.0 |    5.6 |    16.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                             | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | focusedControlOwnsKey reads the retargeted target, so page shortcuts steal Space/arrow keys from focused shadow-root controls                            | packages/gestures/src/ui/keyOwner.ts:88 (focusedControlOwnsKey)                                   |     1 |      4 | medium   |
| D2  | held('Shift') / key('Alt') sugar builds a spec that its own modifier key event can never match                                                           | packages/gestures/src/ui/keySugar.ts:45 (held); packages/gestures/src/ui/match.ts:217 (matchSpec) |     – |      0 | low      |
| D3  | keyLegendFromCode skips key-name labels for modifier codes that keyLegendFromKey honors                                                                  | packages/gestures/src/ui/keyLegendFromCode.ts:29 (keyLegendFromCode)                              |     1 |      3 | low      |
| D4  | keyLegendFromCode drops a lowercase letter label for a letter key                                                                                        | packages/gestures/src/ui/keyLegendFromCode.ts:30 (keyLegendFromCode)                              |     1 |      4 | medium   |
| D5  | keyLegendFromCode prints numpad keys as their raw code instead of a readable label                                                                       | packages/gestures/src/ui/keyLegendFromCode.ts:31 (keyLegendFromCode)                              |     1 |      3 | low      |
| D6  | keyLegendFromKey gives an uppercase letter key no lowercase letter label                                                                                 | packages/gestures/src/ui/keyLegendsFromMods.ts:195 (keyLegendFromKey)                             |     2 |      2 | low      |
| D7  | keyLegendFromKey looks up named keys case-sensitively while the matcher matches keys case-insensitively, so a named key in different case gets no legend | packages/gestures/src/ui/keyLegendsFromMods.ts:195 (keyLegendFromKey)                             |     3 |      2 | low      |
| D8  | keyLegendFromCode prints legacy OS-key codes (OSLeft/OSRight) as raw code names instead of a readable label                                              | packages/gestures/src/ui/keyLegendFromCode.ts:30 (keyLegendFromCode)                              |     3 |      1 | low      |
| D9  | ARIA slider/radio widgets don't own their arrow keys, though native range and radio inputs do, so page shortcuts take arrows from them                   | packages/gestures/src/ui/keyOwner.ts:62 (stepperOwnsKey)                                          |     3 |      1 | low      |
| D10 | keyLegendFromKey uppercases German ß to "SS", drawing the wrong key legend                                                                               | packages/gestures/src/ui/keyLegendsFromMods.ts:197 (keyLegendFromKey)                             |     4 |      1 | low      |
| D11 | keySpecRoute returns null for a spec spelled `Esc` or `space`, though the route grammar accepts those spellings                                          | packages/gestures/src/ui/keySugar.ts:95 (readsBack)                                               |     4 |      1 | low      |
