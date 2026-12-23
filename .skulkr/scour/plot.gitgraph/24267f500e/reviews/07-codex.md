## Moving a picked commit past its pick can silently switch the source
- where: packages/plot/src/gitgraph/picks.ts:47 (withPicksKept)
- scenario: Commit anonymously on main, branch to feature, commit twice anonymously, check out main, pick the first feature commit (#1), and check out feature again. Move the picked commit command to the end. The second feature commit inherits #1. Replay initially picks it and reaches the moved source, then rewriting the pick to the moved source's new ID stops replay before that source. The next pass loses the mapping and restores #1. With these seven commands the loop returns the original #1, silently copying the second feature commit. The edit should keep the reference to the moved command and report the forward reference as invalid.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/picks.ts
- size: design
- cause: reference repair depends on successful replay past the reference
- confidence: sure

## Changing a commit to a merge breaks picks even when the explicit ID survives
- where: packages/plot/src/gitgraph/structure.ts:74 (setGitCommandKind)
- scenario: Commit A on main, create feature and commit B there, then create side and commit S there. Check out main, commit C, merge feature as D, check out side, and pick D with parent C. Convert C to a merge. The default target is side and the resulting merge retains ID C, still the first parent of D. The edit nevertheless rewrites the pick's parent to C (removed), so replay rejects a pick whose source and parent both still exist.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/structure.ts, packages/plot/src/gitgraph/picks.ts
- size: function
- cause: every kind conversion is treated as deletion of commit identity
- confidence: sure

## Changing one explicit ID can redirect a pick of a different commit
- where: packages/plot/src/gitgraph/structure.ts:138 (setGitCommandField)
- scenario: Commit anonymously on main, create feature, commit anonymously twice, check out main, pick #2, then commit with explicit ID #0. The reserved #0 makes the two feature commits #2 and #3. Rename that last explicit ID to release. The feature commits become #1 and #2, and the unchanged pick now copies the second feature commit instead of the first.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/structure.ts, packages/plot/src/gitgraph/picks.ts
- size: function
- cause: explicit ID changes affect generated IDs globally but repair only the edited ID
- confidence: sure

## Merging a branch with only an inherited head draws the link on the wrong lane
- where: packages/plot/src/gitgraph/compile.ts:82 (lines)
- scenario: Commit A on main, branch to feature, check out main, commit B, then merge feature. Replay accepts the merge with parents B and A. The link uses A's main lane and overpaints the main line into the merge, leaving the feature lane disconnected. The merge should be represented on the feature lane, whose inherited head is A.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/compile.ts
- size: function
- cause: merge target lane inferred from the parent commit's owning branch
- confidence: sure

## Converting a command to a cherry-pick can miss a valid default source
- where: packages/plot/src/gitgraph/structure.ts:79 (replayedBefore)
- scenario: Commit anonymously on main, branch to feature, commit anonymously there, check out main and pick #2. Then branch to side, commit S there, check out main, commit anonymously, and finish with explicit commit #0. Convert the penultimate commit to a cherry-pick. Full replay reserves #0, so the earlier #2 pick succeeds and S is a valid default source. Prefix replay omits #0, gives the anonymous feature commit #1, and stops at the earlier #2 pick before seeing S. The conversion returns an empty target and breaks the graph.
- evidence: read
- severity: low
- fix: packages/plot/src/gitgraph/structure.ts, packages/plot/src/gitgraph/replay.ts
- size: function
- cause: prefix replay computes a different set of reserved IDs
- confidence: sure

## Vertical gitgraphs clip tags even when a single lane has room to move
- where: packages/plot/src/gitgraph/compile.ts:51 (place)
- scenario: Draw a 400-pixel-wide top-to-bottom graph with a single branch name measuring 140 pixels and an anonymous commit with a tag measuring 190 pixels. The lane gap is 146 pixels and the lead is capped at 94 pixels, so the tag begins at x = -20. Moving the lane 32 pixels right would fit the tag within the plot padding and leave ample room for the branch name.
- evidence: read
- severity: low
- fix: packages/plot/src/gitgraph/compile.ts
- size: function
- cause: vertical label clearance capped independently of available lane slack
- confidence: sure

## Adjacent journey section headings overlap even when the task names fit
- where: packages/plot/src/journey/compile.ts:100 (sectionMarks)
- scenario: Give a journey two one-task sections and resize it so each step is 100 pixels wide. With short task names and section headings measuring 145 pixels each, the headings are drawn on the same baseline 100 pixels apart and overlap by 45 pixels. The headings need separate space or fitting within their section spans to remain readable.
- evidence: read
- severity: medium
- fix: packages/plot/src/journey/compile.ts
- size: function
- cause: section heading widths are excluded from layout
- confidence: sure

## Files read

packages/plot/src/gitgraph/compile.ts
packages/plot/src/gitgraph/edit.ts
packages/plot/src/gitgraph/editor.ts
packages/plot/src/gitgraph/picks.ts
packages/plot/src/gitgraph/replay.ts
packages/plot/src/gitgraph/schema.ts
packages/plot/src/gitgraph/structure.ts
packages/plot/src/gitgraph/types.ts
packages/plot/src/hold.ts
packages/plot/src/index.ts
packages/plot/src/journey/compile.ts
packages/plot/src/journey/edit.ts
packages/plot/src/journey/editor.ts

<!-- done: 7 findings, files read: 13 -->
