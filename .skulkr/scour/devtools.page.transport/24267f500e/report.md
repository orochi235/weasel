# devtools.page.transport: saturation

Repeated blind reviews of the area `devtools.page.transport` (6 files, 922 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.11. `skulkr scour report devtools.page.transport` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.39 |    $0.09 |     1.0 |
|   3 | codex  |        6 |   4 |       10 |   8 |   2 |       20.7 |   10.7 |    53.3% | $0.44 |    $0.10 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        9 |       15.1 |    6.1 |    40.5% |       – |
| all sources | Chao2     |        13 |       21 |        3.0 |   26.0 |    27.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Two sessions steering one canvas overwrite each other's override, and when one session drops its override it erases the other's     | packages/devtools/src/page/session.ts:58 (openSession, steer / dropOverride)   |     – |     0 | medium   |
| D2  | Getter error text bypasses the serializer's string limit, so a long thrown message produces an oversized inspector response         | packages/devtools/src/page/serialize.ts:169                                    |     1 |     1 | low      |
| D3  | A throwing getter at an array index makes the serializer throw and fails the whole request instead of showing a placeholder         | packages/devtools/src/page/serialize.ts:177                                    |     – |     0 | medium   |
| D4  | A capped Map/Set preview spreads the entire collection before applying the item limit, costing time proportional to collection size | packages/devtools/src/page/serialize.ts:184                                    |     – |     0 | low      |
| D5  | `serialize` doesn't recognize `Float16Array` as a typed array                                                                       | packages/devtools/src/page/serialize.ts:81 (TYPED / isTyped)                   |     – |     0 | low      |
| D6  | `DevtoolsRootInfo.label`'s doc gives a label order the code does not follow                                                         | packages/devtools/src/page/protocol.ts:17 (DevtoolsRootInfo.label)             |     – |     0 | low      |
| D7  | A non-Date object whose Symbol.toStringTag is 'Date' makes serialize throw, failing the whole request                               | packages/devtools/src/page/serialize.ts:175 (serialize / walk)                 |     – |     0 | low      |
| D8  | The protocol-mismatch error can carry requestId: undefined, which the panel's own message check rejects                             | packages/devtools/src/page/session.ts:107 (openSession / receive)              |     – |     0 | low      |
| D9  | One action whose enabled or active predicate throws fails the whole get-registry                                                    | packages/devtools/src/page/registry.ts:78 (actionOf)                           |     – |     0 | low      |
| D10 | A handler that throws a non-Error yields an `error` reply with no `message`, which the panel discards, so the request hangs         | packages/devtools/src/page/session.ts:125 (receive)                            |     – |     0 | medium   |
| D11 | `get-registry` reports `shortcut: null` for every action whose keys come from its bindings                                          | packages/devtools/src/page/registry.ts:88 (actionOf)                           |     – |     0 | low      |
| D12 | A second `yo` on a live session keeps the previous panel instance's overrides instead of clearing them                              | packages/devtools/src/page/session.ts:113 (openSession → receive, `yo` branch) |     – |     0 | low      |
| D13 | Requests queued by a replaced panel run under its successor's session                                                               | packages/devtools/src/page/protocol.ts:27 (DevtoolsRequest)                    |     2 |     2 | medium   |
| D14 | The registry reports a tool's original offhand key after it has been rebound                                                        | packages/devtools/src/page/registry.ts:62 (toolOf)                             |     2 |     2 | medium   |
| D15 | Map entries lose their values when the serializer's item cap is one                                                                 | packages/devtools/src/page/serialize.ts:194 (serialize)                        |     2 |     1 | low      |
| D16 | A closing notification that fails to send leaves the session attached                                                               | packages/devtools/src/page/session.ts:97 (openSession.close)                   |     2 |     1 | medium   |
| D17 | A tagged goodbye from an old panel can close an untagged replacement session                                                        | packages/devtools/src/page/session.ts:136 (openSession.receive)                |     2 |     1 | medium   |
| D18 | Coordinate-only changes leave the Dispatch panel stale                                                                              | packages/devtools/src/page/root.ts:103 (createDevtoolsRoot)                    |     3 |     1 | medium   |
| D19 | Different browser URL values serialize to identical inspector data                                                                  | packages/devtools/src/page/serialize.ts:131 (builtinFields)                    |     3 |     1 | low      |
| D20 | A synchronously delivered close notification lets the session close twice                                                           | packages/devtools/src/page/session.ts:95 (close)                               |     3 |     1 | medium   |
| D21 | The window transport delivers envelopes that have no valid sender side                                                              | packages/devtools/src/page/transport.ts:68 (windowTransport)                   |     3 |     1 | low      |
