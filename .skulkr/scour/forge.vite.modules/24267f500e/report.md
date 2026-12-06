# forge.vite.modules: saturation

Repeated blind reviews of the area `forge.vite.modules` (9 files, 1075 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.07. `skulkr scour report forge.vite.modules` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       20 |  19 |       20 |  19 |   1 |       62.8 |   42.8 |    81.9% | $0.30 |    $0.02 |     4.8 |
|   3 | codex  |       14 |   3 |       23 |  12 |  10 |       27.8 |    4.8 |    18.7% | $0.28 |    $0.03 |     2.1 |
|   4 | codex  |       14 |   5 |       28 |  16 |   4 |       52.0 |   24.0 |    28.0% | $0.40 |    $0.04 |     2.6 |
|   5 | codex  |       15 |   1 |       29 |  13 |   6 |       40.3 |   11.3 |    16.5% | $0.26 |    $0.04 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       29 |       40.7 |   11.7 |    17.1% |       – |
| claude      | Chao2     |        27 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        33 |       29 |        5.0 |   13.7 |    19.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                     | where                                                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Generated controls let users add or remove elements from a fixed-length tuple.             | packages/forge/src/vite/propTypes.ts (shapeOf); packages/forge/src/csf/argsToSchema.ts (shaped) |     1 |     5 | medium   |
| D2  | A type assertion on a default-exported wrapper stops wrapper tracing.                      | packages/forge/src/vite/moduleInfo.ts:110 (moduleInfo)                                          |     2 |     4 | medium   |
| D3  | Computed literal namespace picks lose their import identity.                               | packages/forge/src/vite/moduleInfo.ts:58 (moduleInfo)                                           |     2 |     1 | low      |
| D4  | Namespace destructuring is traced to the original import after reassignment.               | packages/forge/src/vite/moduleInfo.ts:56 (moduleInfo)                                           |     2 |     3 | low      |
| D5  | Calling an aliased local story factory can cause a valid story to be omitted.              | packages/forge/src/vite/nativeExports.ts:143 (mayCallStory)                                     |     2 |     4 | medium   |
| D6  | Stories returned by methods on object literals can be omitted.                             | packages/forge/src/vite/nativeExports.ts:177 (mayBeStory)                                       |     2 |     4 | medium   |
| D7  | Async and generator factories add index entries for values the loader rejects.             | packages/forge/src/vite/nativeExports.ts:137 (mayReturnStory)                                   |     2 |     4 | medium   |
| D8  | Block-local declarations shadow bindings outside their block during story classification.  | packages/forge/src/vite/nativeExports.ts:69 (declaredIn)                                        |     2 |     4 | medium   |
| D9  | A caller's parameters incorrectly shadow bindings inside a top-level callee.               | packages/forge/src/vite/nativeExports.ts:180 (mayBeStory)                                       |     2 |     1 | low      |
| D10 | A later enum declaration erases dependencies of earlier members.                           | packages/forge/src/vite/moduleInfo.ts:35 (moduleInfo)                                           |     2 |     1 | low      |
| D11 | Logical AND indexes a story used only as its condition.                                    | packages/forge/src/vite/nativeExports.ts:185 (mayBeStory)                                       |     2 |     1 | low      |
| D12 | Object.assign keeps an index entry after the story brand is overwritten.                   | packages/forge/src/vite/nativeExports.ts:132 (objectCallSources)                                |     2 |     1 | low      |
| D13 | Changes to files read only by the index outside the watch roots never trigger a refresh.   | packages/forge/src/vite/plugin.ts:76 (watchSources)                                             |     2 |     2 | medium   |
| D14 | Overlapping watcher events can restore an older wrapper resolution.                        | packages/forge/src/vite/plugin.ts:85 (watchSources)                                             |     2 |     2 | medium   |
| D15 | Generated controls lose props named __proto__.                                             | packages/forge/src/vite/propControls.ts:50 (storyExports)                                       |     2 |     4 | low      |
| D16 | Removed stories accumulate in the TypeDoc reload set.                                      | packages/forge/src/vite/propControls.ts:156 (propControls)                                      |     2 |     3 | low      |
| D17 | Type-only prop alias edits do not reach the generated controls.                            | packages/forge/src/vite/propTypes.ts:157 (propTable)                                            |     2 |     4 | medium   |
| D18 | Props without current controls do not register dependencies that could make them editable. | packages/forge/src/vite/propTypes.ts:154 (propTable)                                            |     2 |     2 | medium   |
| D19 | A repeated alias can defeat the select's declaration order without a cycle.                | packages/forge/src/vite/propTypes.ts:263 (writtenOrder)                                         |     2 |     1 | low      |
| D20 | Prop reading keeps old compiler options after tsconfig changes.                            | packages/forge/src/vite/propTypes.ts:63 (createPropReader)                                      |     2 |     2 | medium   |
| D21 | The TypeScript program can omit project declaration files.                                 | packages/forge/src/vite/propTypes.ts:65 (createPropReader)                                      |     3 |     2 | medium   |
| D22 | Controls for boolean literal props let users select the opposite boolean value.            | packages/forge/src/vite/propTypes.ts:215 (shapeOf)                                              |     3 |     1 | low      |
| D23 | A failed importer reload can suppress an otherwise required dependency refresh.            | packages/forge/src/vite/plugin.ts:153 (reindex)                                                 |     3 |     1 | low      |
| D24 | A repeated var declaration without an initializer erases component dependencies            | packages/forge/src/vite/moduleInfo.ts:49 (moduleInfo)                                           |     4 |     1 | low      |
| D25 | A namespace member forwarded as a const loses its Forge wrapper identity                   | packages/forge/src/vite/moduleInfo.ts:50 (moduleInfo)                                           |     4 |     2 | medium   |
| D26 | Referenced app tsconfigs are skipped when resolving story component types                  | packages/forge/src/vite/propTypes.ts:63 (createPropReader)                                      |     4 |     1 | medium   |
| D27 | A TypeScript namespace cuts off component dependency traversal                             | packages/forge/src/vite/moduleInfo.ts:71 (moduleInfo)                                           |     4 |     1 | low      |
| D28 | Proxy-wrapped native stories are omitted from the index                                    | packages/forge/src/vite/nativeExports.ts:168 (mayBeStory)                                       |     4 |     1 | low      |
| D29 | A prop present in only some union variants gets the first variant's options.               | packages/forge/src/vite/propTypes.ts:148 (propTable)                                            |     5 |     1 | medium   |
