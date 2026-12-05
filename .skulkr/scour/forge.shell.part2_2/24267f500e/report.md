# forge.shell.part2_2: saturation

Repeated blind reviews of the area `forge.shell.part2_2` (15 files, 1345 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $1.48, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.03. `skulkr scour report forge.shell.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.16 |    $0.39 |     2.5 |
|   2 | claude |        5 |   4 |        7 |   5 |   2 |       10.1 |    3.1 |    30.9% | $0.60 |    $0.25 |     2.7 |
|   3 | claude |        3 |   2 |        9 |   6 |   2 |       15.0 |    6.0 |    34.6% | $0.77 |    $0.28 |     4.1 |
|   4 | claude |        2 |   0 |        9 |   4 |   3 |       11.0 |    2.0 |    15.7% | $1.14 |    $0.41 |     3.0 |
|   5 | claude |        4 |   1 |       10 |   4 |   2 |       13.2 |    3.2 |    13.9% | $0.61 |    $0.43 |     2.3 |
|   6 | claude |        2 |   2 |       12 |   6 |   2 |       19.5 |    7.5 |    21.2% | $1.11 |    $0.45 |     2.8 |
|   7 | claude |        4 |   1 |       13 |   6 |   2 |       20.7 |    7.7 |    18.0% | $1.14 |    $0.50 |     3.8 |
|   8 | claude |        4 |   2 |       15 |   8 |   2 |       29.0 |   14.0 |    22.0% | $0.52 |    $0.47 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         3 |        8 |       10.8 |    2.8 |    28.4% |       – |
| all sources | Chao2     |         9 |       15 |        8.0 |   14.2 |    20.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                             | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | One story's preparation failure rejects the shared file promise and marks every sibling story in the file faulted, so stories that prepared fine fail to open | packages/forge/src/shell/storyLoads.ts:134                                                        |     1 |      5 | medium   |
| D2  | captureHost clones and serializes the story host, so canvas bitmaps are lost and annotation exports omit the Canvas2D/WebGL artwork                           | packages/forge/src/shell/storyMarks.ts:59 (captureHost)                                           |     1 |      5 | medium   |
| D3  | An accessibility audit still running when a trial's story changes records its outcome against the new story                                                   | packages/forge/src/shell/trialFrames.ts:52 (createTrialFrames → reportA11y / report)              |     1 |      2 | low      |
| D4  | A story whose export is missing can end with neither a load nor a fault recorded, leaving it pending forever                                                  | packages/forge/src/shell/storyLoads.ts:137 (useStoryLoads → request)                              |     2 |      4 | medium   |
| D5  | A load started under an old setup or loader can resolve late and overwrite the load started under the new one                                                 | packages/forge/src/shell/storyLoads.ts:121 (useStoryLoads → request)                              |     2 |      4 | low      |
| D6  | Imports and file loads for files that leave the index are never released                                                                                      | packages/forge/src/shell/storyLoads.ts:170 (useStoryLoads → prune)                                |     2 |      1 | low      |
| D7  | librariesIn calls Libraries.of unbound, losing its this                                                                                                       | packages/forge/src/shell/tree/buildComponents.ts:170 (librariesIn)                                |     2 |      1 | low      |
| D8  | A failed import stays cached, so a temporary fetch failure can only be retried by editing the file                                                            | packages/forge/src/shell/storyLoads.ts:91 (useStoryLoads → importOf)                              |     3 |      1 | low      |
| D9  | A capture shows form controls at their default values, not the values the user set                                                                            | packages/forge/src/shell/storyMarks.ts:58 (captureHost)                                           |     3 |      4 | medium   |
| D10 | A reveal whose row never renders leaves a pending scroll that fires on a later, unrelated commit                                                              | packages/forge/src/shell/tree/folderReveal.ts:45 (useRowScroll)                                   |     5 |      1 | low      |
| D11 | show() hangs when one holder's release and another holder's show land in the same React batch                                                                 | packages/forge/src/shell/storyShow.ts:31 (useStoryShow)                                           |     6 |      1 | medium   |
| D12 | Revealing a component whose only story was hoisted opens its parent folder instead of the component                                                           | packages/forge/src/shell/tree/folderReveal.ts:27 (revealedFolderIn)                               |     6 |      2 | low      |
| D13 | Picking a story the URL already names, but into a different trial, keeps the URL's params and writes no in-place history entry                                | packages/forge/src/shell/useRoute.ts:62 (setRoute), packages/forge/src/shell/tree/openStory.ts:15 |     7 |      1 | low      |
| D14 | A breadcrumb reveal of a folder inside a hidden package lands on its parent folder or does nothing                                                            | packages/forge/src/shell/tree/StoryTree.tsx:120 (reveal)                                          |     8 |      1 | low      |
| D15 | A file-level load failure records faults but leaves the entries' previously loaded stories in place                                                           | packages/forge/src/shell/storyLoads.ts:107 (request → fail)                                       |     8 |      1 | low      |
