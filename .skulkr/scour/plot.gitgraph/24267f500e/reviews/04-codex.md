## Changing a command to merge can select a branch replay rejects even though a valid target exists
- where: packages/plot/src/gitgraph/structure.ts:81 (mergeable)
- scenario: Commit on main, branch dev and commit there, check out main, branch empty, then check out main again. Convert the next commit to a merge. The newer empty branch has main's current head as its fork, so the helper chooses it and replay stops with “both have the same head.” Dev has a distinct head and should be selected.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/replay.ts
- size: function
- cause: the default-target filter checks head presence but omits head equality
- confidence: sure

## The ID editor accepts an ID already assigned to an earlier unnamed commit
- where: packages/plot/src/gitgraph/structure.ts:113 (setGitCommandField)
- scenario: Start with an unnamed commit (replayed as `#0`), a commit named `work`, and another commit. Set work's ID to `#0`. The setter returns a graph whose replay stops at work and drops the rest of the rendered history. The setter should refuse the duplicate as it does for explicit IDs.
- evidence: read
- severity: medium
- size: function
- cause: duplicate detection checks only explicit IDs
- confidence: sure

## Renaming a commit can silently retarget a cherry-pick of another commit
- where: packages/plot/src/gitgraph/structure.ts:125 (setGitCommandField)
- scenario: Commit on main, branch dev, make two unnamed dev commits (IDs `#1` and `#2`), check out main and pick `#2`. Rename the first dev commit to `#2`. The second now replays as `#3`, while the unchanged pick copies the first dev commit. The edit should preserve which command the pick references or reject the conflicting rename.
- evidence: read
- severity: medium
- size: design
- cause: reference rewriting tracks only the directly edited commit
- confidence: sure

## Clearing an explicitly empty tag leaves the tag and its mark in place
- where: packages/plot/src/gitgraph/edit.ts:10 (setGitTag)
- scenario: Supply a commit with `tag: ''` and call setGitTag with empty or whitespace-only text. The no-op guard returns the original graph, so compilation still emits its empty tag mark even though the helper promises to remove the tag.
- evidence: read
- severity: low
- size: line
- cause: the equality guard conflates an omitted tag with an empty tag
- confidence: sure

## Branch labels overlap at normal chart widths in vertical graphs
- where: packages/plot/src/gitgraph/compile.ts:35 (place)
- scenario: Compile an 800px-wide top-to-bottom graph with adjacent branches named “release-candidate” and “integration-tests.” At 7px per character their centered names are more than 110px wide, but their centers are only 60px apart. The available width could fit the names without overlap.
- evidence: read
- severity: medium
- size: function
- cause: lane spacing is capped independently of measured label width
- confidence: sure

## An oversized lane label can put every commit outside the graph's width
- where: packages/plot/src/gitgraph/compile.ts:33 (place)
- scenario: In a 240px-wide left-to-right graph, use a branch name measured at 250px and make several commits. The label reservation alone puts the commit origin beyond x=250 and the step clamps to zero. All commits fall outside the chart on the same x coordinate. The label should give up space so the history remains visible.
- evidence: read
- severity: medium
- size: function
- cause: label reservation can exceed the entire run
- confidence: sure

## Renaming the main branch to an existing branch name fails without feedback
- where: packages/plot/src/gitgraph/schema.ts:54 (gitgraphSchema mainBranch setter)
- scenario: In PlotDataPanel, create dev and then enter dev in the Main branch field. The schema catches the duplicate-name exception and returns the original data, so the panel treats the attempt as a successful no-op and shows no error. Renaming a branch row to a duplicate reaches the panel's error handler. Both duplicate-name edits should report the error.
- evidence: read
- severity: low
- size: line
- cause: the main-branch field swallows the validation exception
- confidence: sure

## The tag text editor throws when a previously valid command datum no longer identifies a commit
- where: packages/plot/src/gitgraph/editor.ts:13 (gitgraphEditor.text)
- scenario: A host using the exported plotEditorOf keeps the datum of a tag while editing its text, then deletes its last command or converts that command to a checkout before submitting. Passing the original datum with the latest graph throws from setGitTag. The text editor should return the latest graph unchanged for a missing or inapplicable target.
- evidence: read
- severity: low
- size: function
- cause: the text callback validates only the datum's numeric type
- confidence: sure

## A tag on the first lane extends past the chart's left edge in a vertical graph
- where: packages/plot/src/gitgraph/compile.ts:106 (commitLabels)
- scenario: In an 800px-wide top-to-bottom graph, tag a main-branch commit “v1.2.3.” With a 7px-per-character measure, the lane is at x=42, the tag's right edge is x=33 and its left edge is x=-9. The tag should fit inside the chart, which has ample unused width.
- evidence: read
- severity: medium
- size: function
- cause: vertical lane placement reserves no space for left-anchored tags
- confidence: sure

## A journey's actor legend can extend above and below the chart
- where: packages/plot/src/journey/compile.ts:110 (legendMarks)
- scenario: Compile a 240px-tall journey with 15 different actors and a 14px line measure. The legend is 294px tall, excluding any top or bottom padding. Centering that unbroken column in the plot puts rows outside the chart, leaving some actor colors without a visible key. Legend layout should account for the available height.
- evidence: read
- severity: medium
- size: design
- cause: the legend always uses one fixed-height row per actor in a single centered column
- confidence: sure

## Journey actor dots overlap across tasks and lose their association with a step
- where: packages/plot/src/journey/compile.ts:100 (stepMarks)
- scenario: Place 20 steps in a 400px-wide chart with the same three actors on every step. The plot consumes less than 400px after margins, axis and legend, so step centers are less than 20px apart. Each row of three dots occupies 24px and sits on the same y coordinate. Dots from adjacent steps overlap even though each group should be distinguishable.
- evidence: read
- severity: medium
- size: function
- cause: fixed intra-step dot spacing ignores the step band
- confidence: sure

## Journey task names overlap neighboring task names
- where: packages/plot/src/journey/compile.ts:93 (stepMarks)
- scenario: Compile six steps in a 400px-wide chart with names such as “Confirm shipping address” and “Review payment details.” At 7px per character each label is over 150px wide, yet neighboring centers are less than 67px apart. Both full labels are drawn on the same baseline and overwrite each other. The label layout should keep each name readable within the available space.
- evidence: read
- severity: medium
- size: function
- cause: text width is ignored when placing task labels into equal bands
- confidence: sure

## The journey drag callback accepts non-draggable labels and rules
- where: packages/plot/src/journey/editor.ts:22 (journeyEditor.drag)
- scenario: A host calls drag through the exported plotEditorOf using a compiled task name or score rule's trait. Both carry the step indices and neither has an actor, so drag returns a score updater even though handle rejects that mark. Drag should return null for the same marks that carry no handle.
- evidence: read
- severity: low
- size: line
- cause: the drag callback omits the point-kind guard used by handle
- confidence: sure

## Plot compiler consumers must install authoring dependencies
- where: packages/plot/src/index.ts:69 (package entry point)
- scenario: A player installs @weasel-js/plot only to compile a saved journey or git graph. The sole public entry also exports the canvas text editor, editing contribution and PlotView. The manifest requires authoring packages such as @weasel-js/editing and @weasel-js/text-tools even for this consumer. The repository's player/composer rule requires a runtime surface that keeps authoring dependencies out of the player's install.
- evidence: read
- severity: medium
- fix: packages/plot/package.json, packages/plot/tsup.config.ts
- size: design
- cause: compile and authoring APIs share the package's only published entry
- confidence: sure

## Files read

packages/plot/src/gitgraph/compile.ts
packages/plot/src/gitgraph/edit.ts
packages/plot/src/gitgraph/editor.ts
packages/plot/src/gitgraph/replay.ts
packages/plot/src/gitgraph/schema.ts
packages/plot/src/gitgraph/structure.ts
packages/plot/src/gitgraph/types.ts
packages/plot/src/index.ts
packages/plot/src/journey/compile.ts
packages/plot/src/journey/edit.ts
packages/plot/src/journey/editor.ts

<!-- done: 14 findings, files read: 11 -->
