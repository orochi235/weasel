# devtools.page.transport: saturation

Repeated blind reviews of the area `devtools.page.transport` (7 files, 922 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D48 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr ledger report devtools.page.transport` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.39 |    $0.09 |     1.0 |
|   3 | codex  |        6 |   4 |       10 |   8 |   2 |       20.7 |   10.7 |    53.3% | $0.44 |    $0.10 |     1.4 |
|   4 | codex  |        5 |   5 |       14 |  12 |   2 |       41.0 |   27.0 |    67.5% | $0.32 |    $0.09 |     1.7 |
|   5 | codex  |        5 |   4 |       18 |  15 |   3 |       48.0 |   30.0 |    64.9% | $0.33 |    $0.09 |     1.7 |
|   6 | codex  |       11 |  11 |       29 |  26 |   3 |      122.9 |   93.9 |    77.7% | $0.58 |    $0.08 |     3.3 |
|   7 | codex  |        7 |   2 |       31 |  25 |   5 |       84.6 |   53.6 |    61.7% | $0.36 |    $0.08 |     1.9 |
|   8 | codex  |       10 |   2 |       33 |  23 |   7 |       66.1 |   33.1 |    45.0% | $0.36 |    $0.09 |     1.9 |
|   9 | codex  |        8 |   7 |       40 |  30 |   7 |       97.1 |   57.1 |    52.5% | $0.39 |    $0.08 |     1.6 |
|  10 | codex  |        6 |   2 |       42 |  28 |  11 |       74.1 |   32.1 |    42.9% | $0.43 |    $0.09 |     2.0 |
|  11 | codex  |        8 |   2 |       44 |  28 |   9 |       83.6 |   39.6 |    38.7% | $0.43 |    $0.09 |     2.2 |
|  12 | codex  |        6 |   3 |       47 |  31 |   9 |       95.9 |   48.9 |    39.8% | $0.40 |    $0.10 |     1.7 |
|  13 | codex  |        8 |   1 |       48 |  30 |  10 |       89.5 |   41.5 |    34.7% | $0.48 |    $0.10 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       21.5 |    6.5 |    16.5% |       – |
| all sources | Chao2     |        23 |       59 |       13.0 |   53.3 |    29.6% |       – |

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
| D22 | String limits are not applied to serialized symbol descriptions, so a long description passes through uncut                         | packages/devtools/src/page/serialize.ts:167 (serialize)                        |     4 |     4 | low      |
| D23 | Boxed primitive values serialize without their contents                                                                             | packages/devtools/src/page/serialize.ts:208 (serialize)                        |     4 |     1 | low      |
| D24 | Requests carrying no session tag are applied to a tagged session                                                                    | packages/devtools/src/page/session.ts:148 (openSession receive)                |     4 |     6 | medium   |
| D25 | An override reset that throws during release leaves the other canvases overridden after disconnect                                  | packages/devtools/src/page/session.ts:92 (openSession release)                 |     4 |     2 | medium   |
| D26 | The window transport delivers unchecked payloads as typed protocol messages                                                         | packages/devtools/src/page/transport.ts:70 (windowTransport onMessage)         |     4 |     2 | low      |
| D27 | The registry omits held tool keys that are declared in tool bindings                                                                | packages/devtools/src/page/registry.ts:112 (describeRegistry)                  |     5 |     2 | medium   |
| D28 | A session loses the reply tag when rejecting a request that arrives before hello                                                    | packages/devtools/src/page/session.ts:147 (openSession.receive)                |     5 |     1 | low      |
| D29 | String limits are not applied to serialized property names, so a long key passes through uncut                                      | packages/devtools/src/page/serialize.ts:167 (serialize)                        |     5 |     1 | low      |
| D30 | URLSearchParams values serialize without their contents                                                                             | packages/devtools/src/page/serialize.ts:139 (builtinFields)                    |     5 |     2 | low      |
| D31 | Registry rows can describe a shadowed contribution under a live entry's ID                                                          | packages/devtools/src/page/registry.ts:120 (describeRegistry)                  |     6 |     1 | medium   |
| D32 | Offhand key reflection loses a tool's additional offhand bindings                                                                   | packages/devtools/src/page/registry.ts:115 (describeRegistry)                  |     6 |     3 | medium   |
| D33 | Offhand key reflection reads the target tool from the binding ID                                                                    | packages/devtools/src/page/registry.ts:115 (describeRegistry)                  |     6 |     2 | medium   |
| D34 | The registry displays one action-wide availability value for independently gated variants                                           | packages/devtools/src/page/registry.ts:78 (stateOf)                            |     6 |     1 | low      |
| D35 | A reentrant first subscription can leak the root's source subscriptions                                                             | packages/devtools/src/page/root.ts:126 (createDevtoolsRoot.subscribe)          |     6 |     3 | low      |
| D36 | A scene published together with a late inspection can remain unwatched                                                              | packages/devtools/src/page/root.ts:74 (createDevtoolsRoot.notify)              |     6 |     1 | medium   |
| D37 | Serialized Map and Set reads consume an entry past the configured item cap                                                          | packages/devtools/src/page/serialize.ts:194 (serialize)                        |     6 |     1 | low      |
| D38 | Tagged text bypasses the serializer's character limit                                                                               | packages/devtools/src/page/serialize.ts:166 (serialize)                        |     6 |     1 | low      |
| D39 | Symbol-keyed metadata silently disappears from node inspection                                                                      | packages/devtools/src/page/serialize.ts:210 (serialize)                        |     6 |     1 | low      |
| D40 | An iframe window passed to the panel transport cannot complete its handshake                                                        | packages/devtools/src/page/transport.ts:84 (createWindowPanelTransport)        |     6 |     1 | low      |
| D41 | Window envelope types allow a message for one side to enter the other side's typed listener                                         | packages/devtools/src/page/transport.ts:25 (DevtoolsEnvelope)                  |     6 |     1 | low      |
| D42 | In-page and window transports disagree on duplicate subscriptions                                                                   | packages/devtools/src/page/transport.ts:44 (pair)                              |     7 |     1 | low      |
| D43 | An optional overlay value can produce a request the page rejects                                                                    | packages/devtools/src/page/protocol.ts:24 (DevtoolsOverlays)                   |     7 |     1 | low      |
| D44 | Serializer expands repeated references to the same object up to the full branching depth, so shared references multiply the output  | packages/devtools/src/page/serialize.ts:173 (serialize)                        |     8 |     1 | medium   |
| D45 | A synchronous re-handshake while a request is being handled can relabel the in-flight reply with the new session's tag              | packages/devtools/src/page/session.ts:157 (openSession)                        |     8 |     1 | low      |
| D46 | A root subscription that throws during the greeting leaves recording enabled after the failed handshake                             | packages/devtools/src/page/session.ts:119 (greet)                              |     9 |     4 | medium   |
| D47 | Closing the session during the root subscription can leave a closed session still following the canvas                              | packages/devtools/src/page/session.ts:119 (greet)                              |     9 |     2 | medium   |
| D48 | One source unsubscribe that throws leaves the root subscribed to its scene                                                          | packages/devtools/src/page/root.ts:108 (attach)                                |     9 |     5 | medium   |
| D49 | Serialization keeps expanding platform collection entries after the value budget is spent                                           | packages/devtools/src/page/serialize.ts:159 (Writer.walk)                      |     9 |     1 | low      |
| D50 | A superseded greeting can stop the current panel's change notices                                                                   | packages/devtools/src/page/session.ts:88 (release)                             |     9 |     5 | medium   |
| D51 | Registry variants are evaluated without the point and view the action gate uses                                                     | packages/devtools/src/page/registry.ts:89 (stateReader)                        |     9 |     3 | medium   |
| D52 | The registry omits physical keys from a tool's held shortcut                                                                        | packages/devtools/src/page/registry.ts:124 (heldKeysOf)                        |     9 |     5 | low      |
| D53 | A mismatched greeting on an established in-page connection receives no reply                                                        | packages/devtools/src/page/session.ts:142 (openSession receive)                |    10 |     2 | medium   |
| D54 | Typed array tags lose their built-in kind under a short string limit                                                                | packages/devtools/src/page/serialize.ts:158 (Writer.walk)                      |    10 |     2 | low      |
| D55 | Map entry arrays can multiply serialized output past the value budget                                                               | packages/devtools/src/page/serialize.ts:198 (Writer.list)                      |    11 |     1 | medium   |
| D56 | An unprintable message type prevents the malformed-request reply                                                                    | packages/devtools/src/page/session.ts:137 (openSession receive)                |    11 |     1 | low      |
| D57 | A property key truncated to the string limit can collide with and take the name of an intact property                               | packages/devtools/src/page/serialize.ts:185 (Writer.keyIn)                     |    12 |     1 | low      |
| D58 | A root removed by one panel's callback is still announced to the next panel                                                         | packages/devtools/src/page/session.ts:93 (openSession onRoots)                 |    12 |     1 | medium   |
| D59 | A root registered during a handshake can appear in sup without being followed                                                       | packages/devtools/src/page/session.ts:119 (openSession greet)                  |    12 |     1 | medium   |
| D60 | Re-registering a root during override cleanup sends the root's removal notice after its addition notice                             | packages/devtools/src/page/session.ts:97 (openSession onRoots)                 |    13 |     1 | low      |
