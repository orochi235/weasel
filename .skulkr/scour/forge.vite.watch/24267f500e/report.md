# forge.vite.watch: saturation

Repeated blind reviews of the area `forge.vite.watch` (8 files, 892 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.2%). The next defect should cost about $0.10. `skulkr scour report forge.vite.watch` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  13 |       14 |  14 |   0 |       59.5 |   45.5 |    86.7% | $0.29 |    $0.02 |     2.0 |
|   3 | codex  |       12 |   6 |       20 |  14 |   6 |       30.9 |   10.9 |    37.7% | $0.30 |    $0.03 |     2.4 |
|   4 | codex  |       16 |   4 |       24 |  11 |   8 |       29.7 |    5.7 |    17.6% | $0.39 |    $0.04 |     3.2 |
|   5 | codex  |       12 |   2 |       26 |  10 |   7 |       31.7 |    5.7 |    13.7% | $0.32 |    $0.05 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       27 |       34.2 |    7.2 |    15.9% |       – |
| claude      | Chao2     |        27 |       10 |       11.9 |    1.9 |    17.7% |       – |
| all sources | Chao2     |        33 |       36 |        5.0 |    6.8 |    16.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                                                             | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Watch events from an old server can prevent its replacement from recovering a missed edit.                                                                      | packages/forge/src/vite/watchRecovery.ts (configureServer)                                        |     1 |     1 | low      |
| D2  | Array brackets bind to an infer constraint instead of the inferred element                                                                                      | packages/forge/src/vite/typedoc/print.ts:21 (typeText)                                            |     2 |     3 | medium   |
| D3  | Object type members with punctuation print as invalid TypeScript                                                                                                | packages/forge/src/vite/typedoc/print.ts:98 (memberText)                                          |     2 |     3 | medium   |
| D4  | Accessor types lose the setter's accepted type                                                                                                                  | packages/forge/src/vite/typedoc/print.ts:103 (memberText)                                         |     2 |     4 | medium   |
| D5  | TypeDoc links with unbalanced parentheses in their URLs break in Markdown                                                                                       | packages/forge/src/vite/typedoc/print.ts:148 (inlineTag)                                          |     2 |     3 | low      |
| D6  | A throwing probe cleanup can leave its promise pending                                                                                                          | packages/forge/src/vite/watchProbe.ts:58 (fileEventsArrive)                                       |     2 |     4 | low      |
| D7  | The probe can describe the sweep mode of an inactive recovery plugin                                                                                            | packages/forge/src/vite/watchProbe.ts:126 (warnWhenWatchIsSilent)                                 |     2 |     4 | low      |
| D8  | Request-time recovery replays events while the watcher is still within its grace period                                                                         | packages/forge/src/vite/watchRecovery.ts:207 (weaselWatchRecovery)                                |     2 |     3 | medium   |
| D9  | Sweep recovery can wait an entire extra quiet interval after detecting an edit                                                                                  | packages/forge/src/vite/watchRecovery.ts:212 (watchRecovery)                                      |     2 |     1 | medium   |
| D10 | Unreported SSR edits stay cached in a server using watch recovery                                                                                               | packages/forge/src/vite/watchRecovery.ts:219 (watchRecovery.load)                                 |     2 |     2 | medium   |
| D11 | A closed recovery server remains held by its plugin                                                                                                             | packages/forge/src/vite/watchRecovery.ts:237 (watchRecovery.buildEnd)                             |     2 |     3 | low      |
| D12 | The macOS settle exemption also applies when the server uses polling                                                                                            | packages/forge/src/vite/watchSettle.ts:15 (settledWatch)                                          |     2 |     2 | low      |
| D13 | A TypeDoc link to a documented namespace loses its destination                                                                                                  | packages/forge/src/vite/typedoc/json.ts:127 (indexProject)                                        |     2 |     1 | low      |
| D14 | Wrapper resolution classifies imports from disk even when Forge tests transformed source                                                                        | packages/forge/src/vite/wrappers.ts:54 (createWrapperResolver)                                    |     2 |     1 | medium   |
| D15 | Links to re-export aliases lose their destination                                                                                                               | packages/forge/src/vite/typedoc/json.ts:131 (indexProject)                                        |     3 |     2 | medium   |
| D16 | Displayed method signatures drop const type parameters                                                                                                          | packages/forge/src/vite/typedoc/print.ts:128 (typeParameterText)                                  |     3 |     2 | medium   |
| D17 | Reusing a recovery plugin across live servers routes recovery to the wrong server                                                                               | packages/forge/src/vite/watchRecovery.ts:181 (watchRecovery configureServer)                      |     3 |     2 | medium   |
| D18 | A linked story helper using another Forge installation is indexed as CSF                                                                                        | packages/forge/src/vite/wrappers.ts:41 (createWrapperResolver)                                    |     3 |     3 | medium   |
| D19 | Displayed overloads require parameters that have defaults                                                                                                       | packages/forge/src/vite/typedoc/print.ts:119 (signatureParts)                                     |     3 |     1 | low      |
| D20 | Template literal types change escaped carriage returns to newlines                                                                                              | packages/forge/src/vite/typedoc/print.ts:56 (templateText)                                        |     3 |     2 | low      |
| D21 | A stat failure is replayed as a file deletion                                                                                                                   | packages/forge/src/vite/watchRecovery.ts:80 (servedFiles.missed)                                  |     4 |     2 | low      |
| D22 | Abstract constructor types print as concrete constructors                                                                                                       | packages/forge/src/vite/typedoc/print.ts:117 (signatureParts)                                     |     4 |     1 | medium   |
| D23 | A missed deletion can keep serving the old transform with HMR disabled                                                                                          | packages/forge/src/vite/watchRecovery.ts:148 (recover)                                            |     4 |     1 | medium   |
| D24 | Request-only recovery misses URL aliases for a served module                                                                                                    | packages/forge/src/vite/watchRecovery.ts:234 (watchRecovery transform handler)                    |     4 |     1 | medium   |
| D25 | Package-relative TypeDoc paths can attach another package's documentation                                                                                       | packages/forge/src/vite/typedoc/json.ts:122 (indexProject)                                        |     5 |     1 | medium   |
| D26 | Links to members of inline type-operator operands lose their destination                                                                                        | packages/forge/src/vite/typedoc/json.ts:152 (reflectionsUnder)                                    |     5 |     1 | low      |
| D27 | Watcher recovery treats a deleted served file (stat returns no mtime) like an untracked file, so the stale module stays in place and the story is never removed | packages/forge/src/vite/watchRecovery.ts:86 (missed)                                              |     – |     0 | medium   |
| D28 | On a restart that reuses plugin objects, the old server's buildEnd clears the new server's sweep timer                                                          | packages/forge/src/vite/watchRecovery.ts:172 (watchRecovery, buildEnd) and :150 (configureServer) |     – |     0 | low      |
| D29 | watchRecovery's URL-to-file map is never pruned, so it grows without bound                                                                                      | packages/forge/src/vite/watchRecovery.ts:165 (transform handler)                                  |     – |     0 | low      |
| D30 | fileEventsArrive leaks the watcher when an injected watch reports synchronously                                                                                 | packages/forge/src/vite/watchProbe.ts:68 (fileEventsArrive)                                       |     – |     0 | low      |
| D31 | Config modules and frame styles are written as platform paths while every other id is posix                                                                     | packages/forge/src/vite/virtualModules.ts:42 (virtualModules, configModule/frameStyles)           |     – |     0 | low      |
| D32 | watchRecovery's transform takes a pending read that the client load recorded, even when the transform runs in another environment                               | packages/forge/src/vite/watchRecovery.ts:160 (transform handler)                                  |     – |     0 | low      |
| D33 | fileEventsArrive with a NaN waitMs never settles and keeps rewriting its temp file forever                                                                      | packages/forge/src/vite/watchProbe.ts:83 (fileEventsArrive)                                       |     – |     0 | low      |
| D34 | watchRecovery's quiet sweep replays an edit the watcher is about to report, warning "changed with no file event" and pushing the change twice                   | packages/forge/src/vite/watchRecovery.ts:105 (sweep / missed)                                     |     – |     0 | low      |
| D35 | The recovering warning promises a sweep "within seconds", but a quietMs longer than one timer means the sweep never runs                                        | packages/forge/src/vite/watchProbe.ts:91 (RECOVERING / warnWhenWatchIsSilent)                     |     – |     0 | low      |
| D36 | typeText prints a template literal type without escaping backticks or `${` in its text parts, so the printed type is malformed                                  | packages/forge/src/vite/typedoc/print.ts:39 (typeText, case 'templateLiteral')                    |     – |     0 | low      |
