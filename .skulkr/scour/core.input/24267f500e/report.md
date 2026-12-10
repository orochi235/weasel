# core.input: saturation

Repeated blind reviews of the area `core.input` (29 files, 1320 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.55. `skulkr scour report core.input` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.43 |     0.1 |
|   3 | claude |        3 |   3 |        4 |   3 |   1 |        5.0 |    1.0 |    45.0% | $0.98 |    $0.35 |     1.6 |
|   4 | claude |        2 |   1 |        5 |   3 |   2 |        6.7 |    1.7 |    29.7% | $0.67 |    $0.42 |     1.7 |
|   5 | claude |        2 |   1 |        6 |   3 |   3 |        7.2 |    1.2 |    22.2% | $0.70 |    $0.46 |     2.1 |
|   6 | claude |        3 |   1 |        7 |   2 |   5 |        7.3 |    0.3 |     8.3% | $0.59 |    $0.48 |     1.8 |
|   7 | codex  |        1 |   1 |        8 |   3 |   5 |        8.8 |    0.8 |    14.8% | $0.14 |    $0.44 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        4 |        6.3 |    2.3 |    37.5% |       – |
| claude         | Chao2     |         4 |        6 |        6.4 |    0.4 |     8.6% |       – |
| all sources    | Chao2     |         8 |       10 |        7.0 |   10.0 |    50.0% |       – |
| codex × claude | Chapman   |         – |        8 |       20.0 |   12.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                                           | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Releasing one Meta key clears held ordinary keys while the other Meta key is still down                                                                                         | packages/core/src/input/keyState.ts:148                                         |     – |     0 |      0 | low      |
| D2  | One pointer publisher's teardown clears another publisher's latest point since cleanup compares only the view ID                                                                | packages/core/src/input/usePublishPointer.ts:35                                 |     1 |     2 |      0 | medium   |
| D3  | useTestHook keeps first-render probe callbacks; rerendered replacements are never invoked by the global hook                                                                    | packages/core/src/test-hook/useTestHook.ts:12                                   |     – |     0 |      0 | low      |
| D4  | A Meta keyup releases every held non-modifier key on every platform, though the macOS keyup-swallowing it works around happens only on macOS                                    | packages/core/src/input/keyState.ts:153 (attach → onKeyUp)                      |     3 |     0 |      2 | low      |
| D5  | While any pointer is held on the element, the document-move listener publishes the positions of all other pointers too, not just the held one                                   | packages/core/src/input/usePublishPointer.ts:69 (onDocMove)                     |     3 |     0 |      2 | low      |
| D6  | After install.ts hot-reloads, a stale window.__weaselTest stops every new canvas from installing its test hook                                                                  | packages/core/src/test-hook/install.ts:24 (installTestHookIfRequested)          |     3 |     0 |      1 | low      |
| D7  | Keys that report an empty `code` all share one entry in the held-key state, so they cannot be told apart                                                                        | packages/core/src/input/keyState.ts:136 (createKeyState → attach → onKeyDown)   |     4 |     0 |      2 | low      |
| D8  | Middle-drag pan binding has no chrome-reading target, so an exclusive affordance claim bars it                                                                                  | packages/core/src/tools/builtin/hand/createDragPanContribution.ts:18 (panEntry) |     5 |     0 |      2 | medium   |
| D9  | When a Meta release is detected only through event modifier flags in reconcile, with no Meta keyup seen, keys pressed while Cmd was held are never released and stay stuck down | packages/core/src/input/keyState.ts:96 (reconcile) vs :150 (onKeyUp)            |     6 |     0 |      1 | low      |
| D10 | A single outside flag shared across pointer IDs is cleared by another pointer's move inside, so the first pointer's outside release doesn't clear its published position        | packages/core/src/input/usePublishPointer.ts:49                                 |     7 |     1 |      0 | low      |
