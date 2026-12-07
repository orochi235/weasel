## Renaming a commit can silently retarget cherry-picks of other commits
- where: packages/plot/src/gitgraph/structure.ts:124 (setGitCommandField)
- scenario: Commit with explicit id "#1", branch to dev, make two anonymous commits, check out main, and cherry-pick "#2". The pick copies the first dev commit. Rename the explicit id to "base" and the dev commits change from "#2"/"#3" to "#1"/"#2". The pick now copies the second dev commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reference rewriting only tracks the directly edited commit
- confidence: sure

## The default merge target can have the same head even when another branch can merge
- where: packages/plot/src/gitgraph/structure.ts:81 (mergeable)
- scenario: Commit on main, branch to dev and commit there, check out main, create idle, check out main again, then convert the next commit to a merge. The editor selects idle as the newest branch with a fork. Replay rejects it because idle and main share a head, even though dev is a valid target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target selection checks for a head without checking whether it differs
- confidence: sure

## Branch names wider than the plot push commits beyond the right edge
- where: packages/plot/src/gitgraph/compile.ts:33 (place)
- scenario: Render an LR graph in a narrow panel with a long main branch name. When the measured name plus the gap exceeds the available width, the step becomes zero while the origin remains beyond the plot box. Every commit lands at the same off-plot x coordinate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded label reservation
- confidence: sure

## An ID edit accepts a generated ID already held by an earlier commit
- where: packages/plot/src/gitgraph/structure.ts:113 (setGitCommandField)
- scenario: Given an anonymous first commit followed by an explicit commit "second", set the second commit's ID to "#0". The edit succeeds, but replay stops at the second command because the first commit already holds "#0". The setter promises to reject an ID another commit holds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate validation checks only explicitly declared IDs
- confidence: sure

## Gitgraph table setters throw on duplicate names and IDs
- where: packages/plot/src/gitgraph/schema.ts:35 (column)
- scenario: Through the Commands table, change a branch target from "dev" to the name of an existing branch. The column setter throws out of the data edit. The main-branch field handles the same name conflict by returning the original data, consistent with the schema setter contract for rejected input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: table column forwards validation exceptions from the structural editor
- confidence: sure

## Clearing an existing empty tag leaves the tag set
- where: packages/plot/src/gitgraph/edit.ts:10 (setGitTag)
- scenario: With a commit imported or constructed with tag equal to the empty string, call setGitTag with whitespace. It returns the original command with a tag property and the compiler still emits its empty tag mark. Clearing the tag should remove that property.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no-op check conflates absent and explicitly empty tags
- confidence: sure

## A journey's actor legend can extend above and below the chart
- where: packages/plot/src/journey/compile.ts:110 (legendMarks)
- scenario: Render a journey with twelve distinct actors in a 200-pixel-high chart with a measurer returning a 14-pixel line height. The legend rows alone span 234 pixels and are centered on the plot. Some actor labels land outside the chart even though the plot reserves width for the legend.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: legend height is omitted from layout
- confidence: sure

## Adjacent journey steps can draw different actors at the exact same point
- where: packages/plot/src/journey/compile.ts:97 (stepMarks)
- scenario: In a journey with 20 steps sharing 360 pixels of plot width, the step centers are 18 pixels apart. Give two neighboring steps three actors each. The rightmost dot on the first step and the leftmost dot on the second step have the same coordinates, so the second dot hides the first and its actor cannot be read from the chart.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: actor dot spread ignores the available band width
- confidence: sure

## A journey label accepts a drag that changes its step score
- where: packages/plot/src/journey/editor.ts:21 (journeyEditor.drag)
- scenario: A consumer using the exported plotEditorOf API passes a compiled step-label mark to drag. The label carries section and task indices, so drag returns a score-changing callback even though handle rejects the label and the editor declares the step dot as the draggable mark.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drag omits the mark-kind check used by handle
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

<!-- done: 9 findings, files read: 11 -->
