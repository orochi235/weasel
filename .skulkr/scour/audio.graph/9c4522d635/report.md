# audio.graph: saturation

Repeated blind reviews of the area `audio.graph` (13 files, 1253 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.78. `skulkr scour report audio.graph` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | claude |        2 |   2 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $1.42 |    $0.32 |     4.6 |
|   3 | claude |        3 |   2 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $1.17 |    $0.39 |     5.3 |
|   4 | claude |        1 |   0 |        7 |   5 |   1 |       10.8 |    3.8 |    44.1% | $1.37 |    $0.59 |     6.0 |
|   5 | claude |        4 |   1 |        8 |   3 |   3 |        9.2 |    1.2 |    12.5% | $1.31 |    $0.68 |     5.3 |
|   6 | codex  |        1 |   0 |        8 |   2 |   4 |        8.4 |    0.4 |     6.5% | $0.21 |    $0.71 |     0.2 |
|   7 | codex  |        1 |   1 |        9 |   3 |   4 |       10.0 |    1.0 |    11.5% | $0.14 |    $0.64 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        4 |        5.0 |    1.0 |    45.0% |       – |
| claude         | Chao2     |         4 |        6 |        6.1 |    0.1 |     2.1% |       – |
| all sources    | Chao2     |         7 |        9 |        7.0 |    7.5 |    45.5% |       – |
| codex × claude | Chapman   |         – |        9 |       16.5 |    7.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                                                                             | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Transport sets playing before startAll and never clears it on a source startup failure, so a later start is a no-op and cannot retry the failed source                          | packages/audio/src/graph/transport.ts:47                                                                          |     1 |     2 |      0 | medium   |
| D2  | Outgoing ownership is dropped before the custom stop hook, so a throw strands outgoing nodes without cutting faders or disposing the def                                        | packages/audio/src/graph/wrapper.ts:106                                                                           |     1 |     1 |      0 | medium   |
| D3  | A throwing stop hook during graph disposal aborts edits.dispose before output disconnect and waiter settlement after torn is latched, so repeat dispose cannot complete cleanup | packages/audio/src/graph/wrapper.ts:106                                                                           |     1 |     1 |      2 | medium   |
| D4  | An edge's fade-in reports done as soon as the context suspends, so settled() resolves while the edge is frozen part-open                                                        | packages/audio/src/graph/fader.ts:55 (createFader → open)                                                         |     2 |     0 |      4 | medium   |
| D5  | A source whose stop throws aborts transport.stop, so the remaining sources are never stopped                                                                                    | packages/audio/src/graph/transport.ts:56 (createTransport → stop)                                                 |     2 |     0 |      2 | low      |
| D6  | dispose() followed by a context suspend holds the whole teardown until the context runs again                                                                                   | packages/audio/src/graph/createAudioGraph.ts:108 (dispose), packages/audio/src/graph/transport.ts:34 (fadeOutput) |     3 |     0 |      2 | medium   |
| D7  | check passes a set patch with a non-finite value or ramp, which apply then skips while check claims everything landed                                                           | packages/audio/src/graph/validate.ts:83 (validatePatches, case 'set')                                             |     3 |     0 |      2 | low      |
| D8  | A def whose dispose throws during the edits sweep aborts the rest of the sweep loop, leaving later defs undisposed and settled() hanging                                        | packages/audio/src/graph/edits.ts:73 (sweep)                                                                      |     5 |     0 |      1 | low      |
| D9  | A throw while creating an edge's fader leaves the edge in the graph marked open with no fader, so later settlement and disconnect throw                                         | packages/audio/src/graph/edits.ts:154 / :77 (wire)                                                                |     7 |     1 |      0 | low      |
