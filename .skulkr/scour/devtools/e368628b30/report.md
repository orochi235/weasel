# devtools: saturation

Repeated blind reviews of the area `devtools` (18 files, 911 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Not stopped yet. `skulkr scour report devtools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        3 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.94 |    $0.27 |     1.6 |
|   3 | claude |        4 |   2 |        6 |   4 |   1 |        8.0 |    2.0 |    35.6% | $0.65 |    $0.29 |     1.8 |
|   4 | claude |        3 |   0 |        6 |   3 |   1 |        7.1 |    1.1 |    20.5% | $0.42 |    $0.36 |     1.0 |
|   5 | claude |        2 |   1 |        7 |   4 |   1 |        9.4 |    2.4 |    25.4% | $0.99 |    $0.45 |     2.7 |
|   6 | claude |        2 |   2 |        9 |   6 |   1 |       15.3 |    6.3 |    35.2% | $1.11 |    $0.47 |     2.1 |
|   7 | claude |        3 |   1 |       10 |   7 |   0 |       28.0 |   18.0 |    34.9% | $0.54 |    $0.48 |     1.5 |
|   8 | claude |        3 |   1 |       11 |   8 |   0 |       35.5 |   24.5 |    34.9% | $0.48 |    $0.48 |     1.2 |
|   9 | claude |        2 |   0 |       11 |   7 |   1 |       20.3 |    9.3 |    28.2% | $0.68 |    $0.54 |     1.5 |
|  10 | claude |        5 |   1 |       12 |   7 |   2 |       23.0 |   11.0 |    22.7% | $0.43 |    $0.53 |     1.1 |
|  11 | claude |        4 |   1 |       13 |   6 |   4 |       17.1 |    4.1 |    16.0% | $0.60 |    $0.54 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |         0 |        0 |          – |      – |        – |       – |
| codex × claude | Chapman   |         – |       13 |       18.5 |    5.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                  | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A connection-level error leaves requests issued while connecting pending forever instead of rejecting them                               | packages/devtools/src/client.ts:135                                                    |     1 |     1 |      9 | medium   |
| D2  | open() publishes 'connecting' before sending yo, so a subscriber's request() goes out before the handshake and never gets a reply        | packages/devtools/src/client.ts:170 (open)                                             |     1 |     1 |      0 | low      |
| D3  | close() called from the error state keeps the stale error message in the resulting closed state                                          | packages/devtools/src/client.ts:183 (createDevtoolsClient → close)                     |     2 |     0 |      4 | low      |
| D4  | stubWebGL overwrites HTMLCanvasElement.prototype.getContext and never restores it, leaking the stub into later tests                     | packages/devtools/src/testing/mountCanvas.tsx:16 (stubWebGL)                           |     2 |     0 |      5 | low      |
| D5  | A page message with no `session` is accepted as this client's own, so a session-less panel replacing it goes unnoticed and requests hang | packages/devtools/src/client.ts:103 (createDevtoolsClient → receive)                   |     3 |     0 |      1 | low      |
| D6  | `DevtoolsPanel` given a transport created during render reconnects on every render, looping                                              | packages/devtools/src/hooks.ts:10 (useDevtoolsClient)                                  |     3 |     0 |      2 | low      |
| D7  | `.tabPanel { padding: 0 }` has the same specificity as ui's `Tabs` `.panel` padding, so it wins only because of stylesheet order         | packages/devtools/src/DevtoolsPanel.module.css:72 (.tabPanel)                          |     5 |     0 |      1 | low      |
| D8  | close() does nothing after a yo whose send threw, so the client never reaches the closed state                                           | packages/devtools/src/client.ts:182 (close)                                            |     6 |     0 |      2 | low      |
| D9  | useDevtoolsClient gives no server snapshot, so rendering DevtoolsPanel on the server throws                                              | packages/devtools/src/hooks.ts:15 (useDevtoolsClient)                                  |     6 |     0 |      2 | low      |
| D10 | useRootQuery keeps the previous answer when deps change and pairs it with the new read's error                                           | packages/devtools/src/hooks.ts:44 (useRootQuery)                                       |     7 |     0 |      2 | low      |
| D11 | coalesced stays locked for good if run throws synchronously, so later reads never run                                                    | packages/devtools/src/views/coalesced.ts:15 (coalesced)                                |     8 |     0 |      1 | low      |
| D12 | createInPagePanelTransport(null) leaves its client stuck at 'connecting'                                                                 | packages/devtools/src/inPageTransport.ts:20 (createInPagePanelTransport → send)        |    10 |     0 |      1 | low      |
| D13 | A connection-level error keeps the client's roots, while replaced() clears them, so the two connection-over paths leave different state  | packages/devtools/src/client.ts:132 (receive, case 'error') vs client.ts:96 (replaced) |    11 |     0 |      1 | low      |
