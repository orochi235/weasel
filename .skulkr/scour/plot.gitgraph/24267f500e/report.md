# plot.gitgraph: saturation

Repeated blind reviews of the area `plot.gitgraph` (11 files, 887 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report plot.gitgraph` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  11 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.26 |    $0.02 |     2.2 |
|   3 | codex  |        9 |   1 |       14 |   7 |   6 |       16.7 |    2.7 |    17.1% | $0.22 |    $0.04 |     1.2 |
|   4 | codex  |       14 |   4 |       18 |   9 |   2 |       33.2 |   15.2 |    22.4% | $0.25 |    $0.04 |     1.8 |
|   5 | codex  |       12 |   3 |       21 |   8 |   6 |       25.3 |    4.3 |    12.4% | $0.24 |    $0.05 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       21 |       25.4 |    4.4 |    13.1% |       – |
| all sources | Chao2     |         6 |       21 |        5.0 |    4.4 |    13.1% |       – |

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
| D14 | GitGraph table setters throw when an edit duplicates a name or ID.                                       | packages/plot/src/gitgraph/schema.ts:35 (column)                                    |     3 |     1 | medium   |
| D15 | Branch labels overlap at normal chart widths in vertical GitGraphs.                                      | packages/plot/src/gitgraph/compile.ts:35 (place)                                    |     4 |     2 | medium   |
| D16 | Renaming the main branch to an existing branch name fails silently.                                      | packages/plot/src/gitgraph/schema.ts:54 (gitgraphSchema mainBranch setter)          |     4 |     2 | medium   |
| D17 | The tag text editor throws when a stale command datum no longer identifies a commit.                     | packages/plot/src/gitgraph/editor.ts:13 (gitgraphEditor.text)                       |     4 |     2 | low      |
| D18 | Journey task names overlap neighboring task names.                                                       | packages/plot/src/journey/compile.ts:93 (stepMarks)                                 |     4 |     2 | medium   |
| D19 | Setting a commit ID can collide with an earlier generated ID.                                            | packages/plot/src/gitgraph/structure.ts:113 (setGitCommandField)                    |     5 |     1 | medium   |
| D20 | Tag edits succeed on commands that replay never turns into commits.                                      | packages/plot/src/gitgraph/edit.ts:8 (setGitTag)                                    |     5 |     1 | low      |
| D21 | Compact journeys draw the lowest score's rule below the baseline.                                        | packages/plot/src/journey/compile.ts:89 (stepMarks)                                 |     5 |     1 | low      |
