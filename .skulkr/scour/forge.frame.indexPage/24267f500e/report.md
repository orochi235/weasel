# forge.frame.indexPage: saturation

Repeated blind reviews of the area `forge.frame.indexPage` (15 files, 1555 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report forge.frame.indexPage` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |       10 |  10 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.41 |    $0.05 |     1.1 |
|   3 | codex  |       11 |   5 |       17 |  11 |   6 |       23.7 |    6.7 |    30.9% | $0.46 |    $0.06 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       15 |       18.4 |    3.4 |    18.4% |       – |
| all sources | Chao2     |         4 |       19 |        3.0 |   10.6 |    39.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A synchronously throwing importer in the eager preload makes mountFrame reject before saying hello or reporting the import fault to the parent | packages/forge/src/frame/mountFrame.tsx:80 (mountFrame)                      |     – |     0 | medium   |
| D2  | answeredKey is set before answerSchema runs, so a transient predicate throw suppresses schema answers for later inputs with the same config    | packages/forge/src/frame/storySession.tsx:90                                 |     – |     0 | medium   |
| D3  | Fullscreen preview keeps its stale fitted height when its content becomes empty, since no fit is scheduled on child-list change                | packages/forge/src/frame/index/useFullscreenFit.ts:32                        |     1 |     1 | low      |
| D4  | A story session disposed during the first render's font wait still sends its rendered notification                                             | packages/forge/src/frame/storySession.tsx:47                                 |     1 |     1 | low      |
| D5  | Index specimens drop each story's globals                                                                                                      | packages/forge/src/frame/index/IndexPage.tsx:59 (IndexStory)                 |     2 |     2 | medium   |
| D6  | Modified clicks on links in an index iframe open another index iframe document                                                                 | packages/forge/src/frame/index/IndexPage.tsx:123 (OpenLink)                  |     2 |     1 | medium   |
| D7  | Index page faults survive subsequent globals updates                                                                                           | packages/forge/src/frame/index/startIndex.tsx:27 (PageBoundary)              |     2 |     2 | medium   |
| D8  | Updating a custom index specimen's config prop leaves its preview unchanged                                                                    | packages/forge/src/frame/index/IndexPage.tsx:39 (IndexStory)                 |     2 |     1 | medium   |
| D9  | A specimen's initializer can take down the entire index                                                                                        | packages/forge/src/frame/index/IndexPage.tsx:40 (IndexStory)                 |     2 |     2 | medium   |
| D10 | Config overrides cannot explicitly clear a default value                                                                                       | packages/forge/src/frame/index/variants.ts:59 (mergeConfig)                  |     2 |     1 | medium   |
| D11 | A quoted string literal can show an unrelated type definition                                                                                  | packages/forge/src/frame/index/TypeText.tsx:45 (TypeText)                    |     2 |     2 | low      |
| D12 | Centered index stages can hide the beginning of wide specimens                                                                                 | packages/forge/src/frame/index/index.css:111 (.fg-index-cell__stage)         |     2 |     2 | medium   |
| D13 | An ignored frame input can suppress the only report of an index failure                                                                        | packages/forge/src/frame/index/startIndex.tsx:83 (startIndex)                |     2 |     1 | medium   |
| D14 | Inputs can render a session whose initialization failed                                                                                        | packages/forge/src/frame/storySession.tsx:110 (createStorySession)           |     2 |     2 | medium   |
| D15 | A failed first render can announce that the index is ready to audit                                                                            | packages/forge/src/frame/index/startIndex.tsx:98 (startIndex)                |     3 |     1 | medium   |
| D16 | Fullscreen cells miss overflow changes beneath a stable wrapper                                                                                | packages/forge/src/frame/index/useFullscreenFit.ts:31 (useFullscreenFit)     |     3 |     1 | medium   |
| D17 | Framed index pages lose configured library labels and tints                                                                                    | packages/forge/src/frame/mountFrame.tsx:95 (mountFrame)                      |     3 |     1 | low      |
| D18 | Framed index pages omit dependency and history information                                                                                     | packages/forge/src/frame/index/startIndex.tsx:66 (startIndex)                |     3 |     1 | medium   |
| D19 | Config changes discard the only report of an asynchronous action failure                                                                       | packages/forge/src/frame/storySession.tsx:135 (createStorySession.runAction) |     3 |     1 | medium   |
