# apps.devtools-extension: saturation

Repeated blind reviews of the area `apps.devtools-extension` (28 files, 1303 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report apps.devtools-extension` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | codex  |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.21 |    $0.19 |     0.1 |
|   3 | codex  |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $0.21 |    $0.29 |     0.1 |
|   4 | codex  |        8 |   8 |       10 |   9 |   0 |       37.0 |   27.0 |    69.2% | $0.33 |    $0.09 |     1.5 |
|   5 | codex  |        9 |   6 |       16 |  12 |   3 |       35.2 |   19.2 |    50.8% | $0.31 |    $0.08 |     1.5 |
|   6 | codex  |        7 |   1 |       17 |  10 |   3 |       30.9 |   13.9 |    31.9% | $0.30 |    $0.09 |     1.2 |
|   7 | codex  |       10 |   4 |       21 |  12 |   4 |       36.4 |   15.4 |    28.4% | $0.33 |    $0.09 |     1.6 |
|   8 | codex  |        8 |   0 |       21 |  10 |   4 |       31.9 |   10.9 |    19.5% | $0.31 |    $0.10 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       27.1 |    8.1 |    17.5% |       – |
| all sources | Chao2     |         8 |       21 |        8.0 |   10.9 |    19.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                                        | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Scheduled delayed probes from the previous page survive navigation and can repopulate the badge for the outgoing page    | apps/devtools-extension/src/background/badge.ts:28                           |     1 |     3 | low      |
| D2  | Synchronous retry inside the disconnect callback creates a second panel port that the disconnect handler then overwrites | apps/devtools-extension/src/panel/portTransport.ts:87                        |     1 |     1 | low      |
| D3  | One incompatible iframe can shut down inspection of compatible frames                                                    | apps/devtools-extension/src/background/relay.ts:93 (fromPage)                |     4 |     5 | medium   |
| D4  | A denied iframe can hide weasel in an accessible Chrome frame                                                            | apps/devtools-extension/src/tabWeasel.ts:53 (probeTab)                       |     4 |     4 | medium   |
| D5  | Waking an already loaded tab can skip every accessible frame                                                             | apps/devtools-extension/src/background/wake.ts:12 (wakeTab)                  |     4 |     2 | medium   |
| D6  | Closing a content bridge explicitly leaves its page session active                                                       | apps/devtools-extension/src/content/bridge.ts:40 (createContentBridge)       |     4 |     5 | low      |
| D7  | Closing a transport leaves in-flight requests unresolved                                                                 | apps/devtools-extension/src/panel/portTransport.ts:129 (createPortTransport) |     4 |     5 | low      |
| D8  | A popup probe can display the page that just navigated away                                                              | apps/devtools-extension/src/tabWeasel.ts:71 (refreshBadge)                   |     4 |     2 | low      |
| D9  | An old bridge's goodbye can close the page session after reconnect                                                       | apps/devtools-extension/src/panel/portTransport.ts:56 (createPortTransport)  |     4 |     1 | medium   |
| D10 | The panel's version label depends on which iframe replies first                                                          | apps/devtools-extension/src/background/relay.ts:71 (fromPage)                |     4 |     1 | low      |
| D11 | Stopping a presence watch from its absent callback leaves polling alive                                                  | apps/devtools-extension/src/hookPresence.ts:41 (watchHookPresence)           |     5 |     3 | low      |
| D12 | A canvas that mounts late in an already-connected iframe never appears                                                   | apps/devtools-extension/src/background/relay.ts:158 (connectPage)            |     5 |     1 | medium   |
| D13 | Delayed greetings from a replaced panel can end its successor                                                            | apps/devtools-extension/src/background/relay.ts:64 (fromPage)                |     5 |     3 | medium   |
| D14 | A frame can connect after the last panel closes and remain connected                                                     | apps/devtools-extension/src/background/relay.ts:142 (connectPage)            |     5 |     2 | medium   |
| D15 | A lost connection can leave the panel showing stale canvases indefinitely                                                | apps/devtools-extension/src/panel/portTransport.ts:71 (createPortTransport)  |     5 |     1 | medium   |
| D16 | A replacement panel can inherit the old panel's open page session                                                        | apps/devtools-extension/src/background/relay.ts:171 (connectPanel)           |     5 |     1 | low      |
| D17 | Removing the only weasel iframe leaves the panel in its connected view                                                   | apps/devtools-extension/src/hookPresence.ts:39 (watchHookPresence)           |     6 |     1 | medium   |
| D18 | A tagged frame can make otherwise compatible untagged frames unusable                                                    | apps/devtools-extension/src/background/relay.ts:91 (fromPage)                |     7 |     2 | medium   |
| D19 | The first frame to answer after reconnect can temporarily switch the inspected canvas                                    | apps/devtools-extension/src/background/relay.ts:74 (fromPage)                |     7 |     1 | low      |
| D20 | A failed content-script connection is reported as successful                                                             | apps/devtools-extension/src/content/start.ts:14 (startContentScript)         |     7 |     1 | low      |
| D21 | The fake port hides writes to disconnected browser ports                                                                 | apps/devtools-extension/src/testing/fakePorts.ts:39 (portPair)               |     7 |     1 | low      |
