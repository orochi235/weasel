# audio.graph: saturation

Repeated blind reviews of the area `audio.graph` (13 files, 1253 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report audio.graph` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.1 |
|   2 | claude |        2 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $1.42 |    $0.40 |     4.6 |
|   3 | claude |        3 |   2 |        6 |   4 |   2 |        8.7 |    2.7 |    33.3% | $1.17 |    $0.46 |     5.3 |
|   4 | claude |        1 |   0 |        6 |   4 |   1 |        8.3 |    2.3 |    38.1% | $1.37 |    $0.69 |     6.0 |
|   5 | claude |        4 |   1 |        7 |   2 |   3 |        7.5 |    0.5 |     7.6% | $1.31 |    $0.78 |     5.3 |
|   6 | codex  |        1 |   0 |        7 |   2 |   3 |        7.6 |    0.6 |     8.3% | $0.21 |    $0.81 |     0.2 |
|   7 | codex  |        1 |   1 |        8 |   3 |   3 |        9.3 |    1.3 |    14.1% | $0.14 |    $0.72 |     0.1 |
|   8 | codex  |        9 |   9 |       17 |  12 |   3 |       38.0 |   21.0 |    44.8% | $0.31 |    $0.36 |     1.3 |
|   9 | codex  |        7 |   2 |       19 |   9 |   8 |       23.5 |    4.5 |    23.0% | $0.32 |    $0.34 |     1.2 |
|  10 | codex  |       10 |   2 |       21 |   7 |   8 |       23.8 |    2.8 |    13.3% | $0.30 |    $0.32 |     1.2 |
|  11 | codex  |       10 |   2 |       23 |   8 |   6 |       27.8 |    4.8 |    13.4% | $0.29 |    $0.31 |     1.3 |
|  12 | codex  |       10 |   2 |       25 |  10 |   5 |       34.2 |    9.2 |    14.8% | $0.30 |    $0.29 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       17 |       26.8 |    9.8 |    13.3% |       – |
| all sources    | Chao2     |        12 |       25 |       12.0 |   47.5 |    65.5% |       – |
| codex × claude | Chapman   |         – |       25 |       72.5 |   47.5 |        – |       1 |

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
| D10 | A failed replacement leaves the old def permanently marked as fading out                                                                                                        | packages/audio/src/graph/replace.ts:33 (replaceDef)                                                               |     8 |     5 |      0 | medium   |
| D11 | Batch validation accepts defs that cannot attach to the graph                                                                                                                   | packages/audio/src/graph/validate.ts:57 (validatePatches)                                                         |     8 |     2 |      0 | medium   |
| D12 | An ended notification from a stopped run can clear the restarted source                                                                                                         | packages/audio/src/graph/wrapper.ts:76 (startWrapper)                                                             |     8 |     4 |      0 | medium   |
| D13 | A disconnected wrapper can be started later in the same start pass                                                                                                              | packages/audio/src/graph/wrapper.ts:99 (startAll)                                                                 |     8 |     2 |      0 | medium   |
| D14 | Batch validation still holds a def after an immediate removal                                                                                                                   | packages/audio/src/graph/validate.ts:42 (validatePatches)                                                         |     8 |     5 |      0 | medium   |
| D15 | Two graphs can claim the same source and stop each other's playback                                                                                                             | packages/audio/src/graph/edits.ts:42 (checkFree)                                                                  |     8 |     5 |      0 | medium   |
| D16 | Source disposal leaves scheduled stops and ended handlers alive                                                                                                                 | packages/audio/src/graph/sources.ts:51 (sourceShell.dispose)                                                      |     8 |     5 |      0 | medium   |
| D17 | A rate change after scheduling a restart leaves its buffer offset stale                                                                                                         | packages/audio/src/graph/sources.ts:84 (createFileSourceNode)                                                     |     8 |     1 |      0 | low      |
| D18 | Removing a source from inside its start hook skips its stop                                                                                                                     | packages/audio/src/graph/wrapper.ts:76 (startWrapper)                                                             |     8 |     1 |      0 | medium   |
| D19 | Patch preflight passes values that built-in delay params refuse, so check accepts a patch that apply cannot land                                                                | packages/audio/src/graph/validate.ts:84 (validatePatches)                                                         |     9 |     4 |      0 | medium   |
| D20 | An add that fails on a later port leaves the earlier ports wired                                                                                                                | packages/audio/src/graph/wrapper.ts:44 (createWrapper)                                                            |     9 |     4 |      0 | medium   |
| D21 | A zero-fade replacement can leave the new source silent when the old def's cleanup throws                                                                                       | packages/audio/src/graph/replace.ts:55 (replaceDef)                                                               |    10 |     3 |      0 | medium   |
| D22 | Restarting before a scheduled stop jumps the file playhead forward                                                                                                              | packages/audio/src/graph/playhead.ts:50 (createPlayhead.start)                                                    |    10 |     1 |      0 | medium   |
| D23 | A source hook can stop the graph while startup continues, so the remaining sources still start                                                                                  | packages/audio/src/graph/transport.ts:57 (createTransport)                                                        |    11 |     1 |      0 | medium   |
| D24 | A source that ends during a replacement is stopped again on release                                                                                                             | packages/audio/src/graph/wrapper.ts:78 (startWrapper)                                                             |    11 |     1 |      0 | low      |
| D25 | Replacing a unity-gain processor with another produces a level dip during the crossfade                                                                                         | packages/audio/src/graph/replace.ts:47 (replaceDef)                                                               |    12 |     1 |      0 | medium   |
| D26 | Starting the transport from inside a source's stop hook can leave later sources stopped, because the stop pass continues after the restart                                      | packages/audio/src/graph/transport.ts:63 (createTransport)                                                        |    12 |     1 |      0 | low      |
