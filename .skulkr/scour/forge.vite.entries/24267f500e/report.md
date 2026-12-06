# forge.vite.entries: saturation

Repeated blind reviews of the area `forge.vite.entries` (17 files, 1658 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D6 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.08. `skulkr scour report forge.vite.entries` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.02 |    $0.02 |     0.1 |
|   2 | codex  |       20 |  19 |       20 |  19 |   1 |       62.8 |   42.8 |    81.9% | $0.38 |    $0.02 |     3.3 |
|   3 | codex  |       14 |   5 |       25 |  16 |   8 |       35.7 |   10.7 |    30.5% | $0.28 |    $0.03 |     2.4 |
|   4 | codex  |       13 |   3 |       28 |  13 |  11 |       33.8 |    5.8 |    17.3% | $0.24 |    $0.03 |     1.9 |
|   5 | codex  |       25 |   7 |       35 |  12 |  13 |       39.4 |    4.4 |    10.7% | $0.48 |    $0.04 |     4.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       35 |       39.6 |    4.6 |    11.5% |       – |
| claude      | Chao2     |        26 |        5 |       10.8 |    5.8 |    55.7% |       – |
| all sources | Chao2     |        32 |       37 |        5.0 |    7.9 |    16.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                          | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A component used through a namespace import (`<Parts.Item>`) gets no `uses` edge in the component graph                                    | packages/forge/src/vite/componentReach.ts:59 (componentsReachedFrom / walkFile)                                |     2 |     3 | medium   |
| D2  | The dependency graph's git history goes stale after a commit and stays stale until some source file is edited                              | packages/forge/src/vite/depsFeed.ts:96 (createDepsFeed / redeps)                                               |     – |     0 | low      |
| D3  | forgeTest turns stories tagged `!test` into tests instead of skipping them                                                                 | packages/forge/src/vite/forgeTest.ts:84 (forgeTest transform)                                                  |     – |     0 | medium   |
| D4  | When two deps.js builds overlap, the first to finish clears the `serving` flag while the second is still running, so a rebuild can race it | packages/forge/src/vite/depsFeed.ts:96 (createDepsFeed module / redeps)                                        |     3 |     3 | medium   |
| D5  | A meta's `component` value written through a TS cast is not read as a component, though every other meta field is unwrapped through casts  | packages/forge/src/vite/indexFile.ts:205 (indexProgram), packages/forge/src/vite/componentOf.ts:110 (assigned) |     2 |     2 | medium   |
| D6  | API tables omit valid types for props declared in multiple but fewer than all union branches.                                              | packages/forge/src/vite/componentProps.ts (propsOf)                                                            |     1 |     5 | medium   |
| D7  | Importing one helper adds dependencies from unused sibling helpers                                                                         | packages/forge/src/vite/componentReach.ts:71 (componentsReachedFrom)                                           |     2 |     4 | medium   |
| D8  | The initial dependency import can overwrite a newer hot update                                                                             | packages/forge/src/vite/entries.ts:22 (shellEntry)                                                             |     2 |     1 | medium   |
| D9  | Nested TypeScript value declarations fail to shadow component imports                                                                      | packages/forge/src/vite/freeNames.ts:32 (lexicalNames)                                                         |     2 |     4 | low      |
| D10 | A string-named enum member can be mistaken for an imported value                                                                           | packages/forge/src/vite/freeNames.ts:63 (tsValues)                                                             |     2 |     1 | low      |
| D11 | Git history ignores changes introduced by merge conflict resolution                                                                        | packages/forge/src/vite/history.ts:122 (load)                                                                  |     2 |     3 | medium   |
| D12 | Destructured story exports are missing from the index                                                                                      | packages/forge/src/vite/indexFile.ts:131 (indexProgram)                                                        |     2 |     3 | medium   |
| D13 | Re-exported stories lose their isolation metadata                                                                                          | packages/forge/src/vite/indexFile.ts:165 (indexProgram)                                                        |     2 |     2 | medium   |
| D14 | A string-keyed CSF2 assignment is ignored by the index                                                                                     | packages/forge/src/vite/indexFile.ts:213 (assignedProps)                                                       |     2 |     4 | medium   |
| D15 | A sticky CSF filter admits exports that the runtime rejects                                                                                | packages/forge/src/vite/indexFile.ts:272 (storyFilter)                                                         |     2 |     2 | low      |
| D16 | A native helper returning metadata through a namespace is mistaken for a story factory                                                     | packages/forge/src/vite/foreignStories.ts:67 (foreignStories)                                                  |     2 |     2 | medium   |
| D17 | Checkout metadata points to the fetch repository when pushes go to a fork                                                                  | packages/forge/src/vite/issues/endpoint.ts:117 (serveIssues)                                                   |     2 |     2 | low      |
| D18 | Overloaded components can lose all automatically generated prop controls                                                                   | packages/forge/src/vite/componentOf.ts:67 (found)                                                              |     2 |     2 | medium   |
| D19 | Replacing inherited Forge parameters still isolates the story in the index                                                                 | packages/forge/src/vite/indexFile.ts:166 (indexProgram)                                                        |     2 |     3 | medium   |
| D20 | A literal CSF helper is listed as a story that cannot load                                                                                 | packages/forge/src/vite/indexFile.ts:163 (indexProgram)                                                        |     2 |     3 | medium   |
| D21 | A filename containing a newline can collide with two history cache entries                                                                 | packages/forge/src/vite/history.ts:162 (read)                                                                  |     2 |     2 | low      |
| D22 | A prototype-named component disappears from the initial dependency module                                                                  | packages/forge/src/vite/depsFeed.ts:96 (createDepsFeed)                                                        |     2 |     1 | low      |
| D23 | Generated test bindings can collide with a story module's own declarations                                                                 | packages/forge/src/vite/forgeTest.ts:68 (forgeTest)                                                            |     2 |     2 | low      |
| D24 | History loses a rename when another file takes the vacated name in the same commit.                                                        | packages/forge/src/vite/history.ts:79 (fileDates)                                                              |     3 |     1 | medium   |
| D25 | Stories re-exported via export * are missing from the workshop and browser tests.                                                          | packages/forge/src/vite/indexFile.ts:126 (indexProgram)                                                        |     3 |     2 | medium   |
| D26 | Native code is classified against a different source snapshot from the one indexed.                                                        | packages/forge/src/vite/indexStory.ts:42 (indexStoryResolved)                                                  |     3 |     1 | medium   |
| D27 | A reassigned native export is classified using its obsolete initializer.                                                                   | packages/forge/src/vite/indexFile.ts:131 (indexProgram)                                                        |     3 |     2 | medium   |
| D28 | The props inferred for a union of callables depend on which callable appears first.                                                        | packages/forge/src/vite/componentOf.ts:66 (found)                                                              |     4 |     2 | medium   |
| D29 | Built workshops request the dev-only issues route.                                                                                         | packages/forge/src/vite/entries.ts:18 (shellEntry)                                                             |     4 |     2 | medium   |
| D30 | Issue filing and lookup use different labels for the same title.                                                                           | packages/forge/src/vite/issues/endpoint.ts:166 (serveIssues)                                                   |     4 |     2 | low      |
| D31 | An older dependency rebuild can publish stale data after a fresh dependency module load.                                                   | packages/forge/src/vite/depsFeed.ts:76 (createDepsFeed)                                                        |     5 |     1 | medium   |
| D32 | Native stories returned by a type-asserted imported factory are dropped.                                                                   | packages/forge/src/vite/foreignStories.ts:74 (foreignStories)                                                  |     5 |     1 | medium   |
| D33 | The component history cache stays stale when a package's release-tag namespace changes.                                                    | packages/forge/src/vite/history.ts:163 (createHistoryReader)                                                   |     5 |     1 | low      |
| D34 | Re-exported CSF defaults lose their story filters and title.                                                                               | packages/forge/src/vite/indexFile.ts:122 (indexProgram)                                                        |     5 |     1 | medium   |
| D35 | A const alias of Forge's meta works for story indexing but loses the component API.                                                        | packages/forge/src/vite/componentOf.ts:142 (calleeKind)                                                        |     5 |     1 | medium   |
| D36 | An unrelated version-like tag can hide the release that shipped a component.                                                               | packages/forge/src/vite/history.ts:134 (createHistoryReader)                                                   |     5 |     1 | low      |
| D37 | Stories under nested lab folders lose the lab naming exemption.                                                                            | packages/forge/src/vite/folderTitles.ts:36 (folderTitles)                                                      |     5 |     1 | low      |
| D38 | A type assertion on a default-exported wrapper stops wrapper tracing.                                                                      | packages/forge/src/vite/moduleInfo.ts:110 (moduleInfo)                                                         |     – |     0 | medium   |
| D39 | Computed literal namespace picks lose their import identity.                                                                               | packages/forge/src/vite/moduleInfo.ts:58 (moduleInfo)                                                          |     – |     0 | low      |
| D40 | Namespace destructuring is traced to the original import after reassignment.                                                               | packages/forge/src/vite/moduleInfo.ts:56 (moduleInfo)                                                          |     – |     0 | low      |
| D41 | A later enum declaration erases dependencies of earlier members.                                                                           | packages/forge/src/vite/moduleInfo.ts:35 (moduleInfo)                                                          |     – |     0 | low      |
| D42 | A repeated var declaration without an initializer erases component dependencies                                                            | packages/forge/src/vite/moduleInfo.ts:49 (moduleInfo)                                                          |     – |     0 | low      |
| D43 | A namespace member forwarded as a const loses its Forge wrapper identity                                                                   | packages/forge/src/vite/moduleInfo.ts:50 (moduleInfo)                                                          |     – |     0 | medium   |
| D44 | A TypeScript namespace cuts off component dependency traversal                                                                             | packages/forge/src/vite/moduleInfo.ts:71 (moduleInfo)                                                          |     – |     0 | low      |
