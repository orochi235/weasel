# devtools.page: saturation

Repeated blind reviews of the area `devtools.page` (13 files, 1544 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.17, or 40 occasions have run.
Stopped: D14 has been found 7 times, so it goes to a spot fix first. The next defect should cost about $0.94. `skulkr scour report devtools.page` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | claude |        6 |   5 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $1.49 |    $0.21 |     3.0 |
|   3 | claude |        7 |   5 |       13 |  11 |   1 |       31.3 |   18.3 |    63.0% | $0.76 |    $0.19 |     2.3 |
|   4 | claude |        2 |   1 |       14 |  11 |   2 |       36.7 |   22.7 |    54.5% | $1.21 |    $0.26 |     2.4 |
|   5 | claude |        5 |   2 |       16 |  11 |   4 |       28.1 |   12.1 |    40.5% | $1.18 |    $0.30 |     3.2 |
|   6 | claude |        6 |   1 |       17 |  10 |   4 |       27.4 |   10.4 |    29.7% | $0.71 |    $0.32 |     2.2 |
|   7 | claude |        5 |   2 |       19 |  11 |   4 |       32.0 |   13.0 |    28.9% | $0.79 |    $0.33 |     2.2 |
|   8 | claude |        5 |   1 |       20 |  12 |   3 |       41.0 |   21.0 |    28.7% | $0.87 |    $0.36 |     2.6 |
|   9 | claude |        5 |   0 |       20 |  10 |   5 |       28.9 |    8.9 |    20.2% | $0.76 |    $0.40 |     2.2 |
|  10 | claude |        7 |   1 |       21 |  10 |   4 |       32.3 |   11.3 |    18.0% | $0.93 |    $0.42 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         9 |       19 |       26.1 |    7.1 |    14.8% |       – |
| all sources    | Chao2     |        10 |       21 |       32.3 |   11.3 |    18.0% |       – |
| codex × claude | Chapman   |         – |       21 |       39.0 |   18.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                          | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Re-registering a root under an existing ID leaves notice subscriptions on the old root, so the new root emits no change notices                  | packages/devtools/src/page/notices.ts:52 (notices.follow)                      |     1 |     1 |      0 | medium   |
| D2  | A throwing getter at an array index makes the serializer throw and fails the whole request instead of showing a placeholder                      | packages/devtools/src/page/serialize.ts:177                                    |     1 |     1 |      0 | medium   |
| D3  | A capped Map/Set preview spreads the entire collection before applying the item limit, costing time proportional to collection size              | packages/devtools/src/page/serialize.ts:184                                    |     1 |     1 |      7 | low      |
| D4  | A window `yo` from a second panel or another protocol silently ends the panel being served                                                       | packages/devtools/src/page/hook.ts:79 (serveWindow)                            |     2 |     0 |      4 | medium   |
| D5  | A probe that throws a non-Error is reported as `[threw: undefined]`                                                                              | packages/devtools/src/page/handlers.ts:68 (rootState)                          |     2 |     0 |      3 | low      |
| D6  | `serialize` doesn't recognize `Float16Array` as a typed array                                                                                    | packages/devtools/src/page/serialize.ts:81 (TYPED / isTyped)                   |     2 |     0 |      5 | low      |
| D7  | History records give entry ids as numbers while the same slice's stack listing gives them as strings                                             | packages/devtools/src/page/history.ts:24 (recordOf) vs :52 (historySlice)      |     2 |     0 |      1 | low      |
| D8  | `DevtoolsRootInfo.label`'s doc gives a label order the code does not follow                                                                      | packages/devtools/src/page/protocol.ts:17 (DevtoolsRootInfo.label)             |     2 |     0 |      1 | low      |
| D9  | A non-Date object whose Symbol.toStringTag is 'Date' makes serialize throw, failing the whole request                                            | packages/devtools/src/page/serialize.ts:175 (serialize / walk)                 |     3 |     0 |      3 | low      |
| D10 | The protocol-mismatch error can carry requestId: undefined, which the panel's own message check rejects                                          | packages/devtools/src/page/session.ts:107 (openSession / receive)              |     3 |     0 |      1 | low      |
| D11 | get-trace and get-history accept NaN, Infinity and fractional cursors                                                                            | packages/devtools/src/page/messageShape.ts:38 (isPanelMessage)                 |     3 |     0 |      2 | low      |
| D12 | One action whose enabled or active predicate throws fails the whole get-registry                                                                 | packages/devtools/src/page/registry.ts:78 (actionOf)                           |     3 |     0 |      1 | low      |
| D13 | While a journal is open, get-history reports position from the engine but canUndo/canRedo from the journal                                       | packages/devtools/src/page/history.ts:48 (historySlice)                        |     3 |     0 |      1 | low      |
| D14 | Two sessions steering one canvas overwrite each other's override, and when one session drops its override it erases the other's                  | packages/devtools/src/page/session.ts:58 (openSession, steer / dropOverride)   |     4 |     0 |      7 | medium   |
| D15 | canvasRoot reads the inspection dep once at attach, so a canvas whose inspection publishes later never follows a scene swap or republished trace | packages/devtools/src/page/attach.ts:131 (canvasRoot)                          |     5 |     0 |      2 | medium   |
| D16 | A root subscribed while the canvas has no inspection hears no view changes, though view needs no inspection                                      | packages/devtools/src/page/attach.ts:105 (canvasRoot, source.subscribe)        |     5 |     0 |      1 | low      |
| D17 | A dep registry that cannot list itself makes every selection change emit a spurious `registry` notice                                            | packages/devtools/src/page/attach.ts:105 (source.subscribe → onDeps)           |     6 |     0 |      1 | low      |
| D18 | A handler that throws a non-Error yields an `error` reply with no `message`, which the panel discards, so the request hangs                      | packages/devtools/src/page/session.ts:125 (receive)                            |     7 |     0 |      3 | medium   |
| D19 | `get-registry` reports `shortcut: null` for every action whose keys come from its bindings                                                       | packages/devtools/src/page/registry.ts:88 (actionOf)                           |     7 |     0 |      2 | low      |
| D20 | A root's label change emits no notice by itself; it is announced only when another area of the same root also changes                            | packages/devtools/src/page/notices.ts:40 (flush)                               |     8 |     0 |      2 | low      |
| D21 | A second `yo` on a live session keeps the previous panel instance's overrides instead of clearing them                                           | packages/devtools/src/page/session.ts:113 (openSession → receive, `yo` branch) |    10 |     0 |      1 | low      |
