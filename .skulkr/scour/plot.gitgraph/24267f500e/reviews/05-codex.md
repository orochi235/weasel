## Converting a command to a merge can prefer an unusable branch over a valid source
- where: packages/plot/src/gitgraph/structure.ts:81 (mergeable)
- scenario: Commit A on main, branch work and commit B, return to main, branch empty, return to main, then convert a final commit to a merge → the conversion picks empty, whose head is A, and replay stops with "both have the same head". It should pick work, whose head is B.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: candidate filter checks head presence but ignores head equality
- confidence: sure

## Setting a commit ID can collide with an earlier generated ID
- where: packages/plot/src/gitgraph/structure.ts:113 (setGitCommandField)
- scenario: Start with two anonymous commits and set the second commit's ID to #0 → the edit is accepted, but replay stops at the second command because the first commit already has #0. The edit should reject the duplicate.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: uniqueness check sees explicit IDs only
- confidence: sure

## Renaming a commit can break a cherry-pick of a different commit
- where: packages/plot/src/gitgraph/structure.ts:125 (setGitCommandField)
- scenario: Commit root on main, branch feature, make an anonymous commit (#1), check out main, and cherry-pick #1. Rename root to #1 → the anonymous feature commit becomes #2, while the pick still names #1 and replay rejects it as a pick from main itself. The pick should still refer to the feature commit, or the conflicting rename should be rejected.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: rename rewrites references to the edited ID only, while replay can renumber other commits
- confidence: sure

## A wide branch name can put all gitgraph commits outside the plot
- where: packages/plot/src/gitgraph/compile.ts:33 (place)
- scenario: Compile an LR graph in a narrow panel with a branch label wider than the inner plot → labelRoom moves the run start past the right edge and step collapses to zero, placing every commit at the same out-of-bounds x. The layout should bound label space and keep the commit run inside the plot.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unbounded label reservation
- confidence: sure

## Tag edits succeed on commands that replay never turns into commits
- where: packages/plot/src/gitgraph/edit.ts:8 (setGitTag)
- scenario: Call setGitTag on a merge targeting a nonexistent branch, or on a commit after a failed checkout → the function stores the tag even though replay produces no corresponding commit. Its documented contract says it throws on a command that makes no commit.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: checks command kind without checking replay outcome
- confidence: sure

## A duplicate main branch name is rejected without feedback
- where: packages/plot/src/gitgraph/schema.ts:54 (gitgraphSchema mainBranch setter)
- scenario: In PlotDataPanel with main and a branch named work, change the main branch name to work → the schema swallows the duplicate error and the panel clears any error as if the edit succeeded. Renaming work to main in the command table hits the same uniqueness constraint and the panel displays the reason. Both name edits should let the panel explain the rejection.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: main branch setter catches the validation error before the panel can display it
- confidence: sure

## Vertical gitgraphs overlap neighboring branch names even in a wide plot
- where: packages/plot/src/gitgraph/compile.ts:35 (place)
- scenario: Compile TB or BT in an 800px-wide box with two adjacent branch names that each measure 90px → their centered labels are only 60px apart because of MAX_LANE, so about 30px of the labels overlap despite ample unused horizontal space.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: vertical lane spacing ignores horizontal branch-label extents
- confidence: sure

## Gitgraph tag editor can throw on a stale mark after a command edit
- where: packages/plot/src/gitgraph/editor.ts:13 (gitgraphEditor.text)
- scenario: A host retains the text datum for the tag on the last command, deletes that command through the public structural API, then submits the text edit against the updated spec → setGitTag throws on the stale index. The editor should return the current spec for the missing target, as the journey editor does.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: datum type is checked without validating the current command
- confidence: sure

## Journey step names overlap across adjacent bands
- where: packages/plot/src/journey/compile.ts:93 (stepMarks)
- scenario: In a 360px plot with six steps, give adjacent steps names measuring 110px each → their centers are less than 60px apart and the same-baseline labels overprint each other. Step labels should remain readable in the space available to their bands.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unbounded label width in fixed-width bands
- confidence: sure

## A journey with several actors can draw its legend outside the chart
- where: packages/plot/src/journey/compile.ts:110 (legendMarks)
- scenario: Compile a 160px-high journey with ten distinct actors and a measure returning a 14px line height → the legend needs 194px and is centered on the plot, so rows extend past the frame. The legend layout should account for the vertical space available.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed-height legend rows centered without a height constraint
- confidence: sure

## Compact journeys draw the lowest score's rule below the baseline
- where: packages/plot/src/journey/compile.ts:89 (stepMarks)
- scenario: Compile a 100px-high untitled journey with a score-1 step and 14px measured text → the plot is 12px high, placing the point 1.2px above the baseline. The rule starts 8px below the point, so it projects 6.8px below the baseline and reaches the label row instead of descending to the baseline from above.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: fixed point-radius offset can cross the baseline
- confidence: sure

## Journey drag accepts marks that the editor declares have no handle
- where: packages/plot/src/journey/editor.ts:21 (journeyEditor.drag)
- scenario: A host using plotEditorOf calls drag for a compiled task-name mark or its baseline rule → handle returns null, yet drag returns a callback that changes the task's score. The drag resolver should reject the same non-point marks as handle.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: drag omits the handle's mark-kind guard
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

<!-- done: 12 findings, files read: 11 -->
