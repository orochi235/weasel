# plot.gitgraph: saturation

Repeated blind reviews of the area `plot.gitgraph` (13 files, 887 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.44. `skulkr scour report plot.gitgraph` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  11 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.26 |    $0.02 |     2.2 |
|   3 | codex  |        9 |   1 |       13 |   6 |   6 |       15.0 |    2.0 |    14.3% | $0.22 |    $0.04 |     1.2 |
|   4 | codex  |       14 |   4 |       17 |   8 |   2 |       29.0 |   12.0 |    20.2% | $0.25 |    $0.04 |     1.8 |
|   5 | codex  |       12 |   3 |       20 |   7 |   6 |       23.3 |    3.3 |    10.7% | $0.24 |    $0.05 |     2.0 |
|   6 | codex  |       10 |  10 |       30 |  17 |   6 |       50.1 |   20.1 |    26.6% | $0.35 |    $0.04 |     1.7 |
|   7 | codex  |        7 |   5 |       35 |  20 |   8 |       56.4 |   21.4 |    28.0% | $0.34 |    $0.05 |     1.9 |
|   8 | codex  |        9 |   0 |       35 |  13 |  13 |       40.7 |    5.7 |    14.0% | $0.36 |    $0.06 |     1.7 |
|   9 | codex  |        9 |   1 |       36 |  14 |   8 |       46.9 |   10.9 |    15.3% | $0.35 |    $0.07 |     1.9 |
|  10 | codex  |        5 |   0 |       36 |  14 |   8 |       47.0 |   11.0 |    14.6% | $0.27 |    $0.07 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       25.8 |    9.8 |    15.7% |       – |
| all sources | Chao2     |        11 |       36 |       10.0 |   11.1 |    14.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                   | where                                                                               | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Inserting a GitGraph commit can silently retarget a later cherry-pick.                                   | packages/plot/src/gitgraph/structure.ts:30; packages/plot/src/gitgraph/replay.ts:55 |     1 |     1 | medium   |
| D2  | The default GitGraph merge can select a branch with the same head as the current branch.                 | packages/plot/src/gitgraph/structure.ts:81                                          |     1 |     5 | medium   |
| D3  | Renaming a commit ID can redirect cherry-pick references from an anonymous commit to the renamed commit. | packages/plot/src/gitgraph/structure.ts:113 (setGitCommandField)                    |     2 |     4 | medium   |
| D4  | An overlong branch label collapses the commit run outside the chart.                                     | packages/plot/src/gitgraph/compile.ts:33 (place)                                    |     2 |     4 | medium   |
| D5  | Vertical GitGraphs place ordinary tags beyond the chart's left edge.                                     | packages/plot/src/gitgraph/compile.ts:107 (commitLabels)                            |     2 |     2 | medium   |
| D6  | Cherry-pick connectors run through unrelated commits.                                                    | packages/plot/src/gitgraph/compile.ts:69 (lines)                                    |     2 |     1 | medium   |
| D7  | The Order column silently drops fractional branch order edits.                                           | packages/plot/src/gitgraph/schema.ts:32 (column)                                    |     2 |     1 | medium   |
| D8  | Clearing a commit ID can stop replay at a later explicit ID.                                             | packages/plot/src/gitgraph/structure.ts:126 (setGitCommandField)                    |     2 |     1 | medium   |
| D9  | Clearing an explicitly empty tag leaves it on the command.                                               | packages/plot/src/gitgraph/edit.ts:10 (setGitTag)                                   |     2 |     3 | low      |
| D10 | A tall journey legend extends outside the chart.                                                         | packages/plot/src/journey/compile.ts:110 (legendMarks)                              |     2 |     4 | medium   |
| D11 | Actor dots from neighboring journey steps overlap.                                                       | packages/plot/src/journey/compile.ts:97 (stepMarks)                                 |     2 |     3 | medium   |
| D12 | The journey drag API accepts marks with no score handle.                                                 | packages/plot/src/journey/editor.ts:21 (journeyEditor.drag)                         |     2 |     4 | low      |
| D13 | The plot compiler entry point makes players install authoring dependencies.                              | packages/plot/src/index.ts:76 (PlotView export)                                     |     2 |     2 | medium   |
| D14 | GitGraph table setters throw when an edit duplicates a name or ID.                                       | packages/plot/src/gitgraph/schema.ts:35 (column)                                    |     3 |     2 | medium   |
| D15 | Branch labels overlap at normal chart widths in vertical GitGraphs.                                      | packages/plot/src/gitgraph/compile.ts:35 (place)                                    |     4 |     2 | medium   |
| D16 | Renaming the main branch to an existing branch name fails silently.                                      | packages/plot/src/gitgraph/schema.ts:54 (gitgraphSchema mainBranch setter)          |     4 |     2 | medium   |
| D17 | The tag text editor throws when a stale command datum no longer identifies a commit.                     | packages/plot/src/gitgraph/editor.ts:13 (gitgraphEditor.text)                       |     4 |     2 | low      |
| D18 | Journey task names overlap neighboring task names.                                                       | packages/plot/src/journey/compile.ts:93 (stepMarks)                                 |     4 |     2 | medium   |
| D19 | Setting a commit ID can collide with an earlier generated ID.                                            | packages/plot/src/gitgraph/structure.ts:113 (setGitCommandField)                    |     5 |     1 | medium   |
| D20 | Tag edits succeed on commands that replay never turns into commits.                                      | packages/plot/src/gitgraph/edit.ts:8 (setGitTag)                                    |     5 |     1 | low      |
| D21 | Compact journeys draw the lowest score's rule below the baseline.                                        | packages/plot/src/journey/compile.ts:89 (stepMarks)                                 |     5 |     1 | low      |
| D22 | Renaming a commit ID can break cherry-picks that refer to other commits.                                 | packages/plot/src/gitgraph/structure.ts:138 (setGitCommandField)                    |     6 |     5 | medium   |
| D23 | Moving a picked commit after its cherry-pick can silently make the pick copy a different commit.         | packages/plot/src/gitgraph/picks.ts:47 (withPicksKept)                              |     6 |     5 | medium   |
| D24 | Default cherry-pick targets reject anonymous commits that the replay can pick.                           | packages/plot/src/gitgraph/structure.ts:100 (pickable)                              |     6 |     2 | medium   |
| D25 | Default merge selection can choose a branch when the current branch has no head.                         | packages/plot/src/gitgraph/structure.ts:94 (mergeable)                              |     6 |     1 | low      |
| D26 | Forking from an unadvanced branch can draw the fork from the wrong lane.                                 | packages/plot/src/gitgraph/compile.ts:74 (lines)                                    |     6 |     1 | low      |
| D27 | Renaming a duplicate branch also redirects references to the original branch.                            | packages/plot/src/gitgraph/structure.ts:131 (setGitCommandField)                    |     6 |     1 | medium   |
| D28 | Horizontal tag labels overlap at ordinary spacing even in a wide graph.                                  | packages/plot/src/gitgraph/compile.ts:53 (place)                                    |     6 |     3 | medium   |
| D29 | Clearing the first journey section name works in the table but fails in the in-place editor.             | packages/plot/src/journey/editor.ts:35 (journeyEditor.text)                         |     6 |     4 | low      |
| D30 | Multiple actors on a narrow journey step can collapse into one visible dot.                              | packages/plot/src/journey/compile.ts:129 (stepMarks)                                |     6 |     1 | medium   |
| D31 | Journey legends can extend beyond the chart while squeezing the plot to one pixel.                       | packages/plot/src/journey/compile.ts:74 (journeyLayout)                             |     6 |     4 | medium   |
| D32 | Changing a commit to a merge breaks cherry-picks of it even when its explicit ID survives.               | packages/plot/src/gitgraph/structure.ts:74 (setGitCommandKind)                      |     7 |     1 | medium   |
| D33 | Merging a branch that has only an inherited head draws the merge link from the wrong lane.               | packages/plot/src/gitgraph/compile.ts:82 (lines)                                    |     7 |     4 | medium   |
| D34 | Converting a command to a cherry-pick can miss a valid default source.                                   | packages/plot/src/gitgraph/structure.ts:79 (replayedBefore)                         |     7 |     2 | medium   |
| D35 | Vertical gitgraphs clip tags even when a single lane has room to move.                                   | packages/plot/src/gitgraph/compile.ts:51 (place)                                    |     7 |     1 | low      |
| D36 | Adjacent journey section headings overlap even when the task names fit.                                  | packages/plot/src/journey/compile.ts:100 (sectionMarks)                             |     7 |     3 | medium   |
| D37 | Converting a checkout to a branch reuses an existing branch name.                                        | packages/plot/src/gitgraph/structure.ts:63 (setGitCommandKind)                      |     9 |     1 | medium   |
