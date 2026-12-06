# forge.shell.tree: saturation

Repeated blind reviews of the area `forge.shell.tree` (15 files, 1345 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D16 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.10. `skulkr scour report forge.shell.tree` rewrites this file from the ledger.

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
|   9 | codex  |        2 |   2 |       17 |  10 |   2 |       39.2 |   22.2 |    26.5% | $0.02 |    $0.42 |     0.2 |
|  10 | codex  |       17 |  16 |       33 |  25 |   3 |      126.8 |   93.8 |    45.9% | $0.28 |    $0.22 |     2.6 |
|  11 | codex  |       20 |   5 |       38 |  17 |  14 |       47.4 |    9.4 |    20.0% | $0.30 |    $0.20 |     3.0 |
|  12 | codex  |       20 |   7 |       45 |  21 |   7 |       73.9 |   28.9 |    21.1% | $0.33 |    $0.18 |     2.9 |
|  13 | codex  |       20 |   5 |       50 |  22 |   8 |       77.9 |   27.9 |    18.2% | $0.33 |    $0.17 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       37 |       49.8 |   12.8 |    16.0% |       – |
| all sources    | Chao2     |        14 |       50 |       13.0 |  151.7 |    75.2% |       – |
| claude × codex | Chapman   |         – |       50 |      201.7 |  151.7 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                             | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | One story's preparation failure rejects the shared file promise and marks every sibling story in the file faulted, so stories that prepared fine fail to open | packages/forge/src/shell/storyLoads.ts:134                                                        |     1 |      5 |     0 | medium   |
| D2  | captureHost clones and serializes the story host, so canvas bitmaps are lost and annotation exports omit the Canvas2D/WebGL artwork                           | packages/forge/src/shell/storyMarks.ts:59 (captureHost)                                           |     1 |      5 |     0 | medium   |
| D3  | An accessibility audit still running when a trial's story changes records its outcome against the new story                                                   | packages/forge/src/shell/trialFrames.ts:52 (createTrialFrames → reportA11y / report)              |     1 |      2 |     0 | low      |
| D4  | A story whose export is missing can end with neither a load nor a fault recorded, leaving it pending forever                                                  | packages/forge/src/shell/storyLoads.ts:137 (useStoryLoads → request)                              |     2 |      4 |     0 | medium   |
| D5  | A load started under an old setup or loader can resolve late and overwrite the load started under the new one                                                 | packages/forge/src/shell/storyLoads.ts:121 (useStoryLoads → request)                              |     2 |      4 |     0 | low      |
| D6  | Imports and file loads for files that leave the index are never released                                                                                      | packages/forge/src/shell/storyLoads.ts:170 (useStoryLoads → prune)                                |     2 |      1 |     0 | low      |
| D7  | librariesIn calls Libraries.of unbound, losing its this                                                                                                       | packages/forge/src/shell/tree/buildComponents.ts:170 (librariesIn)                                |     2 |      1 |     0 | low      |
| D8  | A failed import stays cached, so a temporary fetch failure can only be retried by editing the file                                                            | packages/forge/src/shell/storyLoads.ts:91 (useStoryLoads → importOf)                              |     3 |      1 |     0 | low      |
| D9  | A capture shows form controls at their default values, not the values the user set                                                                            | packages/forge/src/shell/storyMarks.ts:58 (captureHost)                                           |     3 |      4 |     0 | medium   |
| D10 | A reveal whose row never renders leaves a pending scroll that fires on a later, unrelated commit                                                              | packages/forge/src/shell/tree/folderReveal.ts:45 (useRowScroll)                                   |     5 |      1 |     0 | low      |
| D11 | show() hangs when one holder's release and another holder's show land in the same React batch                                                                 | packages/forge/src/shell/storyShow.ts:31 (useStoryShow)                                           |     6 |      1 |     0 | medium   |
| D12 | Revealing a component whose only story was hoisted opens its parent folder instead of the component                                                           | packages/forge/src/shell/tree/folderReveal.ts:27 (revealedFolderIn)                               |     6 |      2 |     1 | low      |
| D13 | Picking a story the URL already names, but into a different trial, keeps the URL's params and writes no in-place history entry                                | packages/forge/src/shell/useRoute.ts:62 (setRoute), packages/forge/src/shell/tree/openStory.ts:15 |     7 |      1 |     2 | medium   |
| D14 | A breadcrumb reveal of a folder inside a hidden package lands on its parent folder or does nothing                                                            | packages/forge/src/shell/tree/StoryTree.tsx:120 (reveal)                                          |     8 |      1 |     0 | low      |
| D15 | A file-level load failure records faults but leaves the entries' previously loaded stories in place                                                           | packages/forge/src/shell/storyLoads.ts:107 (request → fail)                                       |     8 |      1 |     0 | low      |
| D16 | A story file move under a stable ID can preserve the old module or load error and suppress a request for the new file.                                        | packages/forge/src/shell/useStoryRegistry.ts, packages/forge/src/shell/storyLoads.ts              |     9 |      0 |     5 | medium   |
| D17 | A secondary-file edit can discard a component index page's in-flight load without triggering a replacement.                                                   | packages/forge/src/shell/storyLoads.ts, packages/forge/src/shell/instrumentCache.ts               |     9 |      0 |     4 | medium   |
| D18 | A pending load can restore the loaded state of a story after it is removed.                                                                                   | packages/forge/src/shell/storyLoads.ts:173 (useStoryLoads)                                        |    10 |      0 |     4 | medium   |
| D19 | A pending component index load can publish a stale bundle.                                                                                                    | packages/forge/src/shell/storyLoads.ts:157 (useStoryLoads)                                        |    10 |      0 |     2 | medium   |
| D20 | Reload generation tracking retains paths after their files are removed.                                                                                       | packages/forge/src/shell/storyLoads.ts:206 (useStoryLoads)                                        |    10 |      0 |     4 | low      |
| D21 | A password supplied in markup remains in the story capture.                                                                                                   | packages/forge/src/shell/storyMarks.ts:50 (keepFormState)                                         |    10 |      0 |     3 | medium   |
| D22 | A capture started inside a painted-frame callback can run before the story paints.                                                                            | packages/forge/src/shell/storyShow.ts:12 (afterPaint)                                             |    10 |      0 |     2 | low      |
| D23 | Breadcrumb reveal fails to find a gallery row that displays the requested folder.                                                                             | packages/forge/src/shell/tree/folderReveal.ts:21 (rowAt)                                          |    10 |      0 |     3 | medium   |
| D24 | The Components package badge can disagree with the corresponding index page.                                                                                  | packages/forge/src/shell/tree/buildComponents.ts:36 (buildComponents)                             |    10 |      0 |     4 | low      |
| D25 | An old frame's disconnect can remove its replacement when both use the same sender.                                                                           | packages/forge/src/shell/trialFrames.ts:58 (createTrialFrames)                                    |    10 |      0 |     4 | low      |
| D26 | A scroller can stay unfocusable when its content starts overflowing inside a fixed-size wrapper.                                                              | packages/forge/src/shell/useOverflowing.ts:13 (useOverflowing)                                    |    10 |      0 |     4 | medium   |
| D27 | An already loaded component index stays stale when a new story file joins it.                                                                                 | packages/forge/src/shell/useStoryRegistry.ts:73 (useStoryRegistry)                                |    10 |      0 |     3 | medium   |
| D28 | Capturing a scrollable index changes the size of story cells whose dimensions are relative to the viewport.                                                   | packages/forge/src/shell/storyMarks.ts:98 (captureHost)                                           |    10 |      0 |     4 | medium   |
| D29 | A history jump misses swaps between its two endpoint entries.                                                                                                 | packages/forge/src/shell/useRoute.ts:45 (crossesInPlace)                                          |    10 |      0 |     1 | low      |
| D30 | Revealing a breadcrumb shared by two packages can scroll to the other package's folder.                                                                       | packages/forge/src/shell/tree/StoryTree.tsx:135 (reveal)                                          |    10 |      0 |     3 | medium   |
| D31 | A capture waiting on a story swap can capture the replacement story.                                                                                          | packages/forge/src/shell/storyMarks.ts:134 (storyMarks)                                           |    10 |      0 |     1 | medium   |
| D32 | Story captures omit images loaded through ordinary URLs.                                                                                                      | packages/forge/src/shell/storyMarks.ts:100 (captureHost)                                          |    10 |      0 |     3 | medium   |
| D33 | A canvas with padding or a border appears larger in the capture.                                                                                              | packages/forge/src/shell/storyMarks.ts:71 (keepCanvases)                                          |    10 |      0 |     2 | low      |
| D34 | Folder reveal skips an empty first title segment.                                                                                                             | packages/forge/src/shell/tree/folderReveal.ts:37 (revealedRowIn)                                  |    11 |      0 |     1 | low      |
| D35 | A synchronous importer failure escapes the story fault UI.                                                                                                    | packages/forge/src/shell/storyLoads.ts:124 (importOf)                                             |    11 |      0 |     2 | low      |
| D36 | Same-story in-place navigation changes the hash without notifying knob sync.                                                                                  | packages/forge/src/shell/useRoute.ts:68 (setRoute)                                                |    11 |      0 |     1 | medium   |
| D37 | Mark export omits web components’ shadow content.                                                                                                             | packages/forge/src/shell/storyMarks.ts:100 (captureHost)                                          |    11 |      0 |     1 | medium   |
| D38 | A capture selects the first option in a single-select control whose live state has no selection.                                                              | packages/forge/src/shell/storyMarks.ts:53 (keepFormState)                                         |    11 |      0 |     1 | low      |
| D39 | An overflowing scroller continues to report overflow after its element is removed.                                                                            | packages/forge/src/shell/useOverflowing.ts:10 (useOverflowing)                                    |    12 |      0 |     1 | low      |
| D40 | A breadcrumb can reveal an ordinary folder instead of the intended hidden component.                                                                          | packages/forge/src/shell/tree/sidebarViews.ts:61 (unhiddenFor)                                    |    12 |      0 |     2 | medium   |
| D41 | Removing a secondary story file can leave an open component index page stale.                                                                                 | packages/forge/src/shell/useStoryRegistry.ts:75 (useStoryRegistry)                                |    12 |      0 |     2 | medium   |
| D42 | A story whose preparation never finishes can keep unrelated sibling stories pending indefinitely.                                                             | packages/forge/src/shell/storyLoads.ts:66 (prepareFile)                                           |    12 |      0 |     1 | medium   |
| D43 | Changing frame setup leaves already prepared stories using the previous setup.                                                                                | packages/forge/src/shell/useStoryRegistry.ts:83 (useStoryRegistry)                                |    12 |      0 |     2 | medium   |
| D44 | Calling a retained show callback after unmount leaves its promise pending indefinitely.                                                                       | packages/forge/src/shell/storyShow.ts:43 (useStoryShow)                                           |    12 |      0 |     1 | low      |
| D45 | Replacing a canvas during capture can change its position in the exported image.                                                                              | packages/forge/src/shell/storyMarks.ts:68 (keepCanvases)                                          |    12 |      0 |     1 | medium   |
| D46 | Annotation captures lose the mixed state of indeterminate checkboxes.                                                                                         | packages/forge/src/shell/storyMarks.ts:49 (keepFormState)                                         |    13 |      0 |     1 | medium   |
| D47 | Capture requests can hang while the workshop tab is in the background.                                                                                        | packages/forge/src/shell/storyShow.ts:12 (afterPaint)                                             |    13 |      0 |     1 | low      |
| D48 | Clicking an already routed pending trial drops the instruction to preserve its knob values.                                                                   | packages/forge/src/shell/useRoute.ts:60 (setRoute)                                                |    13 |      0 |     1 | medium   |
| D49 | A discarded render can cancel an otherwise valid story load.                                                                                                  | packages/forge/src/shell/storyLoads.ts:210 (prune)                                                |    13 |      0 |     1 | medium   |
| D50 | Offscreen exports can use dimensions measured before the story mounted.                                                                                       | packages/forge/src/shell/storyMarks.ts:122 (storyMarks)                                           |    13 |      0 |     1 | medium   |
