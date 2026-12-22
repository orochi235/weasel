# devtools: saturation

Repeated blind reviews of the area `devtools` (18 files, 911 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: the next defect would cost about $0.31, over the limit of $0.26 (4× the $0.07 going rate). The next defect should cost about $0.31. `skulkr scour report devtools` rewrites this file from the ledger.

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
|  12 | codex  |        1 |   1 |       14 |   7 |   4 |       19.6 |    5.6 |    18.7% | $0.14 |    $0.51 |     0.1 |
|  13 | codex  |       11 |   7 |       21 |  11 |   5 |       32.2 |   11.2 |    22.2% | $0.24 |    $0.35 |     2.0 |
|  14 | codex  |       10 |   1 |       22 |   6 |   9 |       23.9 |    1.9 |     8.6% | $0.21 |    $0.34 |     1.3 |
|  15 | codex  |        9 |   3 |       25 |   9 |   4 |       34.5 |    9.5 |    12.8% | $0.33 |    $0.32 |     2.2 |
|  16 | codex  |        6 |   6 |       31 |  15 |   4 |       57.4 |   26.4 |    20.1% | $0.40 |    $0.27 |     1.8 |
|  17 | codex  |        5 |   3 |       34 |  16 |   6 |       54.1 |   20.1 |    19.8% | $0.30 |    $0.25 |     1.3 |
|  18 | codex  |        5 |   1 |       35 |  15 |   7 |       50.2 |   15.2 |    17.6% | $0.33 |    $0.26 |     1.3 |
|  19 | codex  |        3 |   0 |       35 |  14 |   7 |       48.3 |   13.3 |    16.0% | $0.30 |    $0.26 |     1.0 |
|  20 | codex  |        5 |   1 |       36 |  14 |   7 |       49.3 |   13.3 |    15.1% | $0.31 |    $0.27 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       11 |       14.3 |    3.3 |    17.5% |       – |
| all sources    | Chao2     |        20 |       36 |       20.0 |   28.0 |    43.8% |       – |
| codex × claude | Chapman   |         – |       36 |       64.0 |   28.0 |        – |       5 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                                  | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A connection-level error leaves requests issued while connecting pending forever instead of rejecting them                                      | packages/devtools/src/client.ts:135                                                    |     1 |     1 |      9 | medium   |
| D2  | open() publishes 'connecting' before sending yo, so a subscriber's request() goes out before the handshake and never gets a reply               | packages/devtools/src/client.ts:170 (open)                                             |     1 |     3 |      0 | medium   |
| D3  | close() called from the error state keeps the stale error message in the resulting closed state                                                 | packages/devtools/src/client.ts:183 (createDevtoolsClient → close)                     |     2 |     0 |      4 | low      |
| D4  | stubWebGL overwrites HTMLCanvasElement.prototype.getContext and never restores it, leaking the stub into later tests                            | packages/devtools/src/testing/mountCanvas.tsx:16 (stubWebGL)                           |     2 |     0 |      5 | low      |
| D5  | A page message with no `session` is accepted as this client's own, so a session-less panel replacing it goes unnoticed and requests hang        | packages/devtools/src/client.ts:103 (createDevtoolsClient → receive)                   |     3 |     0 |      1 | low      |
| D6  | `DevtoolsPanel` given a transport created during render reconnects on every render, looping                                                     | packages/devtools/src/hooks.ts:10 (useDevtoolsClient)                                  |     3 |     0 |      2 | low      |
| D7  | `.tabPanel { padding: 0 }` has the same specificity as ui's `Tabs` `.panel` padding, so it wins only because of stylesheet order                | packages/devtools/src/DevtoolsPanel.module.css:72 (.tabPanel)                          |     5 |     0 |      1 | low      |
| D8  | close() does nothing after a yo whose send threw, so the client never reaches the closed state                                                  | packages/devtools/src/client.ts:182 (close)                                            |     6 |     3 |      2 | medium   |
| D9  | useDevtoolsClient gives no server snapshot, so rendering DevtoolsPanel on the server throws                                                     | packages/devtools/src/hooks.ts:15 (useDevtoolsClient)                                  |     6 |     2 |      2 | medium   |
| D10 | useRootQuery keeps the previous answer when deps change and pairs it with the new read's error                                                  | packages/devtools/src/hooks.ts:44 (useRootQuery)                                       |     7 |     0 |      2 | low      |
| D11 | coalesced stays locked for good if run throws synchronously, so later reads never run                                                           | packages/devtools/src/views/coalesced.ts:15 (coalesced)                                |     8 |     0 |      1 | low      |
| D12 | createInPagePanelTransport(null) leaves its client stuck at 'connecting'                                                                        | packages/devtools/src/inPageTransport.ts:20 (createInPagePanelTransport → send)        |    10 |     2 |      1 | medium   |
| D13 | A connection-level error keeps the client's roots, while replaced() clears them, so the two connection-over paths leave different state         | packages/devtools/src/client.ts:132 (receive, case 'error') vs client.ts:96 (replaced) |    11 |     2 |      1 | medium   |
| D14 | A synchronous throw from the polling callback skips the next frame request, freezing the readout while the poll still appears enabled           | packages/devtools/src/hooks.ts:83 (polling hook)                                       |    12 |     1 |      0 | low      |
| D15 | A subscriber can close the client during the connecting notification, after which open still sends a handshake that leaves a page session open. | packages/devtools/src/client.ts:171 (createDevtoolsClient.open)                        |    13 |     3 |      0 | medium   |
| D16 | A throw while sending the handshake leaves pending requests unsettled.                                                                          | packages/devtools/src/client.ts:174 (createDevtoolsClient.open)                        |    13 |     2 |      0 | medium   |
| D17 | Closing a connection can reject requests issued by its replacement.                                                                             | packages/devtools/src/client.ts:190 (createDevtoolsClient.close)                       |    13 |     2 |      0 | medium   |
| D18 | An incompatible greeting displaces the working in-page panel.                                                                                   | packages/devtools/src/inPageTransport.ts:18 (createInPagePanelTransport)               |    13 |     1 |      0 | medium   |
| D19 | Closing one in-page panel can clear another panel's active overlays.                                                                            | packages/devtools/src/inPageTransport.ts:19 (createInPagePanelTransport)               |    13 |     3 |      0 | medium   |
| D20 | A narrow panel hides the connection failure message.                                                                                            | packages/devtools/src/DevtoolsPanel.module.css:39 (.status)                            |    13 |     3 |      0 | low      |
| D21 | A failed lazy import becomes an unhandled promise rejection.                                                                                    | packages/devtools/src/mount.tsx:24 (lazyDevtools.attach)                               |    13 |     3 |      0 | medium   |
| D22 | A transport that throws null leaves the client stuck connecting.                                                                                | packages/devtools/src/client.ts:178 (createDevtoolsClient)                             |    14 |     1 |      0 | low      |
| D23 | Requests remain pending indefinitely when the handshake receives no response.                                                                   | packages/devtools/src/client.ts:154 (createDevtoolsClient.request)                     |    15 |     1 |      0 | medium   |
| D24 | Importing the protocol entry loads core at runtime.                                                                                             | packages/devtools/src/protocol.ts:10 (protocol barrel)                                 |    15 |     1 |      0 | medium   |
| D25 | The WebGL test stub shares one device and context-loss target across separate canvases.                                                         | packages/devtools/src/testing/mountCanvas.tsx:17 (stubWebGL)                           |    15 |     1 |      0 | low      |
| D26 | The panel promises history navigation but only displays history                                                                                 | packages/devtools/src/DevtoolsPanel.tsx:23 (DevtoolsPanel)                             |    16 |     1 |      0 | low      |
| D27 | The client discards extension-generated errors and canvas removals                                                                              | packages/devtools/src/client.ts:132 (createDevtoolsClient.receive)                     |    16 |     4 |      0 | high     |
| D28 | A late greeting revives a timed-out client without reopening it                                                                                 | packages/devtools/src/client.ts:138 (createDevtoolsClient.receive)                     |    16 |     4 |      0 | medium   |
| D29 | A greeting can reject a request made by a newly reopened connection                                                                             | packages/devtools/src/client.ts:141 (createDevtoolsClient.receive)                     |    16 |     2 |      0 | low      |
| D30 | An outgoing request can be answered by the panel session that replaced its sender                                                               | packages/devtools/src/client.ts:181 (createDevtoolsClient.request)                     |    16 |     3 |      0 | medium   |
| D31 | An untagged in-page panel can close the tagged panel that replaced it                                                                           | packages/devtools/src/inPageTransport.ts:29 (createInPagePanelTransport.send)          |    16 |     2 |      0 | low      |
| D32 | Handling a root removal can reject requests issued after a subscriber reconnects during the notification                                        | packages/devtools/src/client.ts:146 (createDevtoolsClient.receive)                     |    17 |     2 |      0 | low      |
| D33 | Toggling history entries also changes reads that are already queued                                                                             | packages/devtools/src/history.ts:23 (followHistory)                                    |    17 |     1 |      0 | low      |
| D34 | Enabling coordinate records changes trace reads that are already queued                                                                         | packages/devtools/src/trace.ts:32 (followTrace)                                        |    17 |     1 |      0 | low      |
| D35 | Changing the number of query dependencies can clear the answer without reading again                                                            | packages/devtools/src/hooks.ts:68 (useRootQuery)                                       |    18 |     1 |      0 | low      |
| D36 | The connection error message is cut off when the panel is short                                                                                 | packages/devtools/src/DevtoolsPanel.module.css:9 (.panel)                              |    20 |     1 |      0 | low      |
