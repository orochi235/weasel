# devtools.page.transport: saturation

Repeated blind reviews of the area `devtools.page.transport` (6 files, 922 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.1%). `skulkr scour report devtools.page.transport` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| claude      | Chao2     |         9 |       10 |       12.7 |    2.7 |    12.1% |       – |
| all sources | Chao2     |        11 |       12 |        1.0 |    6.8 |    17.1% |       – |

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
