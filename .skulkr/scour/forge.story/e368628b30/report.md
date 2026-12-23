# forge.story: saturation

Repeated blind reviews of the area `forge.story` (13 files, 612 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report forge.story` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.55 |    $0.71 |     0.8 |
|   3 | claude |        1 |   1 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.73 |    $0.72 |     1.3 |
|   4 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    20.0% | $0.49 |    $0.97 |     1.2 |
|   5 | claude |        0 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    22.2% | $0.17 |    $1.05 |     0.8 |
|   6 | codex  |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    41.7% | $0.14 |    $0.75 |     0.2 |
|   7 | codex  |        7 |   6 |        9 |   7 |   2 |       19.5 |   10.5 |    58.1% | $0.35 |    $0.29 |     2.0 |
|   8 | codex  |        3 |   1 |       10 |   6 |   4 |       13.9 |    3.9 |    36.0% | $0.28 |    $0.29 |     1.3 |
|   9 | codex  |        5 |   2 |       12 |   7 |   3 |       19.3 |    7.3 |    33.3% | $0.30 |    $0.26 |     1.2 |
|  10 | codex  |        5 |   3 |       15 |  10 |   3 |       30.0 |   15.0 |    39.1% | $0.32 |    $0.23 |     1.6 |
|  11 | codex  |        6 |   3 |       18 |  12 |   4 |       34.4 |   16.4 |    37.5% | $0.32 |    $0.21 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        11 |       18 |       11.0 |   17.0 |    48.6% |       – |
| codex × claude | Chapman   |         – |       18 |       35.0 |   17.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                      | where                                                           | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A missing indexed export is silently dropped from its component page while its entry still feeds shared tags, gallery/lab IDs and descriptions, so the index appears loaded with no stories | packages/forge/src/story/indexBundle.ts:80                      |     1 |     1 |      0 | medium   |
| D2  | An index page's custom render is taken from whichever file appears first in the index rather than from the primary file                                                                     | packages/forge/src/story/indexBundle.ts:92 (loadIndexBundle)    |     3 |     0 |      2 | low      |
| D3  | One story's preparation rejection fails the whole component index bundle, losing its API, description, custom renderer and all successfully prepared sibling stories                        | packages/forge/src/story/indexBundle.ts:81 (loadIndexBundle)    |     6 |     2 |      0 | medium   |
| D4  | A failed import of one story file rejects the whole component index, so stories from healthy files are not shown                                                                            | packages/forge/src/story/indexBundle.ts:79 (loadIndexBundle)    |     7 |     1 |      0 | medium   |
| D5  | Typed story state can be declared without anything to initialize it                                                                                                                         | packages/forge/src/story/types.ts:91 (StorySpec)                |     7 |     5 |      0 | medium   |
| D6  | Typed story config can be declared without a schema supplying its required fields                                                                                                           | packages/forge/src/story/types.ts:89 (StorySpec)                |     7 |     5 |      0 | medium   |
| D7  | Two files that share a component title can silently publish the same story route                                                                                                            | packages/forge/src/story/ids.ts:21 (storyId)                    |     7 |     2 |      0 | medium   |
| D8  | A native story's custom name is lost in the sidebar when the story is re-exported                                                                                                           | packages/forge/src/story/native.ts:22 (loadNativeModule)        |     7 |     1 |      0 | low      |
| D9  | Native story schemas accept top-level keys that the workshop removes from config                                                                                                            | packages/forge/src/story/types.ts:89 (StorySpec)                |     7 |     1 |      0 | low      |
| D10 | Native meta type rejects the component field that the documented index lookup uses                                                                                                          | packages/forge/src/story/types.ts:29 (MetaSpec)                 |     8 |     1 |      0 | medium   |
| D11 | Custom index pages receive a gallery flag based on story tags rather than the documented meta tag                                                                                           | packages/forge/src/story/types.ts:68 (IndexContext.gallery)     |     9 |     2 |      0 | low      |
| D12 | Function-valued state is accepted as a direct value and executed as an updater                                                                                                              | packages/forge/src/story/types.ts:13 (StoryContext.setState)    |     9 |     1 |      0 | low      |
| D13 | An isolated story renders inside its component index document                                                                                                                               | packages/forge/src/story/indexBundle.ts:86 (loadIndexBundle)    |    10 |     1 |      0 | medium   |
| D14 | Component index routes merge titles whose explicit story IDs keep them distinct                                                                                                             | packages/forge/src/story/indexPages.ts:59 (indexEntries)        |    10 |     1 |      0 | medium   |
| D15 | Index specimens replace a declared undefined state with null                                                                                                                                | packages/forge/src/story/types.ts:91 (StorySpec)                |    10 |     1 |      0 | medium   |
| D16 | A secondary story file can replace another component's index renderer                                                                                                                       | packages/forge/src/story/indexBundle.ts:98 (loadIndexBundle)    |    11 |     1 |      0 | low      |
| D17 | A stateless native story is typed to receive undefined state but receives null                                                                                                              | packages/forge/src/story/types.ts:87 (StorySpec)                |    11 |     1 |      0 | medium   |
| D18 | The globals setter type permits methods that fail in document trials                                                                                                                        | packages/forge/src/story/types.ts:110 (StoryAnswers.setGlobals) |    11 |     1 |      0 | low      |
