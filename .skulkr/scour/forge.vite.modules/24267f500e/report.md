# forge.vite.modules: saturation

Repeated blind reviews of the area `forge.vite.modules` (9 files, 1075 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report forge.vite.modules` rewrites this file from the ledger.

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
| all sources | Chao2     |        33 |       43 |        5.0 |   26.7 |    20.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Generated controls let users add or remove elements from a fixed-length tuple.                                                                      | packages/forge/src/vite/propTypes.ts (shapeOf); packages/forge/src/csf/argsToSchema.ts (shaped)                  |     1 |     5 | medium   |
| D2  | A type assertion on a default-exported wrapper stops wrapper tracing.                                                                               | packages/forge/src/vite/moduleInfo.ts:110 (moduleInfo)                                                           |     2 |     4 | medium   |
| D3  | Computed literal namespace picks lose their import identity.                                                                                        | packages/forge/src/vite/moduleInfo.ts:58 (moduleInfo)                                                            |     2 |     1 | low      |
| D4  | Namespace destructuring is traced to the original import after reassignment.                                                                        | packages/forge/src/vite/moduleInfo.ts:56 (moduleInfo)                                                            |     2 |     3 | low      |
| D5  | Calling an aliased local story factory can cause a valid story to be omitted.                                                                       | packages/forge/src/vite/nativeExports.ts:143 (mayCallStory)                                                      |     2 |     4 | medium   |
| D6  | Stories returned by methods on object literals can be omitted.                                                                                      | packages/forge/src/vite/nativeExports.ts:177 (mayBeStory)                                                        |     2 |     4 | medium   |
| D7  | Async and generator factories add index entries for values the loader rejects.                                                                      | packages/forge/src/vite/nativeExports.ts:137 (mayReturnStory)                                                    |     2 |     4 | medium   |
| D8  | Block-local declarations shadow bindings outside their block during story classification.                                                           | packages/forge/src/vite/nativeExports.ts:69 (declaredIn)                                                         |     2 |     4 | medium   |
| D9  | A caller's parameters incorrectly shadow bindings inside a top-level callee.                                                                        | packages/forge/src/vite/nativeExports.ts:180 (mayBeStory)                                                        |     2 |     1 | low      |
| D10 | A later enum declaration erases dependencies of earlier members.                                                                                    | packages/forge/src/vite/moduleInfo.ts:35 (moduleInfo)                                                            |     2 |     1 | low      |
| D11 | Logical AND indexes a story used only as its condition.                                                                                             | packages/forge/src/vite/nativeExports.ts:185 (mayBeStory)                                                        |     2 |     1 | low      |
| D12 | Object.assign keeps an index entry after the story brand is overwritten.                                                                            | packages/forge/src/vite/nativeExports.ts:132 (objectCallSources)                                                 |     2 |     1 | low      |
| D13 | Changes to files read only by the index outside the watch roots never trigger a refresh.                                                            | packages/forge/src/vite/plugin.ts:76 (watchSources)                                                              |     2 |     2 | medium   |
| D14 | Overlapping watcher events can restore an older wrapper resolution.                                                                                 | packages/forge/src/vite/plugin.ts:85 (watchSources)                                                              |     2 |     2 | medium   |
| D15 | Generated controls lose props named __proto__.                                                                                                      | packages/forge/src/vite/propControls.ts:50 (storyExports)                                                        |     2 |     4 | low      |
| D16 | Removed stories accumulate in the TypeDoc reload set.                                                                                               | packages/forge/src/vite/propControls.ts:156 (propControls)                                                       |     2 |     3 | low      |
| D17 | Type-only prop alias edits do not reach the generated controls.                                                                                     | packages/forge/src/vite/propTypes.ts:157 (propTable)                                                             |     2 |     4 | medium   |
| D18 | Props without current controls do not register dependencies that could make them editable.                                                          | packages/forge/src/vite/propTypes.ts:154 (propTable)                                                             |     2 |     2 | medium   |
| D19 | A repeated alias can defeat the select's declaration order without a cycle.                                                                         | packages/forge/src/vite/propTypes.ts:263 (writtenOrder)                                                          |     2 |     1 | low      |
| D20 | Prop reading keeps old compiler options after tsconfig changes.                                                                                     | packages/forge/src/vite/propTypes.ts:63 (createPropReader)                                                       |     2 |     2 | medium   |
| D21 | The TypeScript program can omit project declaration files.                                                                                          | packages/forge/src/vite/propTypes.ts:65 (createPropReader)                                                       |     3 |     2 | medium   |
| D22 | Controls for boolean literal props let users select the opposite boolean value.                                                                     | packages/forge/src/vite/propTypes.ts:215 (shapeOf)                                                               |     3 |     1 | low      |
| D23 | A failed importer reload can suppress an otherwise required dependency refresh.                                                                     | packages/forge/src/vite/plugin.ts:153 (reindex)                                                                  |     3 |     1 | low      |
| D24 | A repeated var declaration without an initializer erases component dependencies                                                                     | packages/forge/src/vite/moduleInfo.ts:49 (moduleInfo)                                                            |     4 |     1 | low      |
| D25 | A namespace member forwarded as a const loses its Forge wrapper identity                                                                            | packages/forge/src/vite/moduleInfo.ts:50 (moduleInfo)                                                            |     4 |     2 | medium   |
| D26 | Referenced app tsconfigs are skipped when resolving story component types                                                                           | packages/forge/src/vite/propTypes.ts:63 (createPropReader)                                                       |     4 |     1 | medium   |
| D27 | A TypeScript namespace cuts off component dependency traversal                                                                                      | packages/forge/src/vite/moduleInfo.ts:71 (moduleInfo)                                                            |     4 |     1 | low      |
| D28 | Proxy-wrapped native stories are omitted from the index                                                                                             | packages/forge/src/vite/nativeExports.ts:168 (mayBeStory)                                                        |     4 |     1 | low      |
| D29 | A prop present in only some union variants gets the first variant's options.                                                                        | packages/forge/src/vite/propTypes.ts:148 (propTable)                                                             |     5 |     1 | medium   |
| D30 | A server restart that reuses forge's plugin objects lets the old server's close tear down the new server's capture endpoint                         | packages/forge/src/vite/plugin.ts:198 (forge, configureServer / closeServer)                                     |     – |     0 | medium   |
| D31 | packageNameOf's top bound is checked as a string prefix, so a sibling directory sharing the prefix counts as inside it                              | packages/forge/src/vite/packageName.ts:6 (packageNameOf)                                                         |     – |     0 | medium   |
| D32 | Story files added outside the vite root are never indexed because only files that already exist are watched                                         | packages/forge/src/vite/plugin.ts:73 (watchSources)                                                              |     – |     0 | low      |
| D33 | closeServer is not a vite plugin hook, so the capture endpoint and its headless Chromium are never closed                                           | packages/forge/src/vite/plugin.ts:201 (forge, plugin object)                                                     |     – |     0 | medium   |
| D34 | mayBeStory resolves an identifier inside a function against the file's top-level bindings, ignoring parameters and locals that shadow it            | packages/forge/src/vite/nativeExports.ts:118 (mayBeStory, Identifier case)                                       |     – |     0 | low      |
| D35 | propControls always appends an API export, even when the story has no component                                                                     | packages/forge/src/vite/propControls.ts:66 (storyExports)                                                        |     – |     0 | low      |
| D36 | A rejected TypeScript reader promise is cached, so one failure disables prop controls and the API panel for the rest of the server's life           | packages/forge/src/vite/propControls.ts:107 (propControls transform)                                             |     – |     0 | low      |
| D37 | A story served before TypeDoc's JSON exists never picks up its docs once the JSON is written                                                        | packages/forge/src/vite/propControls.ts:73 (storyExports)                                                        |     – |     0 | low      |
| D38 | A bare `return;` makes returnsStory treat a function as one that may return a story                                                                 | packages/forge/src/vite/nativeExports.ts:68 (returnsStory)                                                       |     – |     0 | low      |
| D39 | A user's own watchRecovery({ quietMs }) placed after forge() is silently inactive                                                                   | packages/forge/src/vite/plugin.ts:101 (companions)                                                               |     – |     0 | low      |
| D40 | Plain value exports in a native story file, such as -1, a + b, new Map() or undefined, are indexed as stories                                       | packages/forge/src/vite/nativeExports.ts:118 (mayBeStory)                                                        |     – |     0 | low      |
| D41 | A story passed through Object.defineProperty, defineProperties or setPrototypeOf, or a computed Object['freeze'] call, is not recognized as a story | packages/forge/src/vite/nativeExports.ts:76 (PASS_THROUGH / objectCallSources), :120 (mayBeStory CallExpression) |     – |     0 | medium   |
| D42 | On Windows packageNameOf never matches a git-derived `top` written with `/` against `dirname` paths written with `\`, so no package is found        | packages/forge/src/vite/packageName.ts:6 (packageNameOf)                                                         |     – |     0 | low      |
| D43 | When top ends in a path separator, the climb never checks top's own directory, so a package.json at top is never found                              | packages/forge/src/vite/packageName.ts:6 (packageNameOf)                                                         |     – |     0 | low      |
