## Renaming a commit ID can break picks of other commits
- where: packages/plot/src/gitgraph/structure.ts:138 (setGitCommandField)
- scenario: Commit A on main, create side, make two anonymous commits, check out main, pick #3, and commit with explicit ID #1. The last command reserves #1 globally, so the side commits receive #2 and #3. Renaming the last ID to "release" frees #1 and shifts the side IDs to #1 and #2. The pick of #3 now fails before replay reaches the renamed command. It should keep pointing to the second side commit.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/picks.ts
- size: function
- cause: ID edits propagate only the edited command's ID despite global reservation
- confidence: sure

## Moving a picked commit after its pick can silently copy a different commit
- where: packages/plot/src/gitgraph/picks.ts:47 (withPicksKept)
- scenario: Commit A on main, branch side, make anonymous commits #1 and #2, check out main, then pick #1. Move the first anonymous commit to the end. On replay the second side commit becomes #1 and the moved commit becomes #3. The helper rewrites the pick to #3, which fails before the moved commit can replay. The next pass loses that mapping and restores #1. With six commands the seven-pass limit returns the failing #3 version, but appending an ordinary commit before the move changes the parity and returns the successful wrong #1 version. The edit should preserve the reference to the moved commit and surface the forward-reference failure in both cases.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replay-derived ID mappings oscillate when a pick gates replay of its own source
- confidence: sure

## Default cherry-pick targets reject anonymous commits the replay can pick
- where: packages/plot/src/gitgraph/structure.ts:100 (pickable)
- scenario: Commit on main, create side, make an anonymous commit, check out main, and change the last command from commit to cherry-pick. The side commit has a replay ID and is a valid target, but the kind change writes an empty ID and the replay stops. The command should default to the available side commit, as documented for the kind change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target selection requires authored IDs
- confidence: sure

## Default merge selection can choose a branch when the current branch has no head
- where: packages/plot/src/gitgraph/structure.ts:94 (mergeable)
- scenario: Create side before any commits, commit on side, check out main, and change a following commit into a merge. The target predicate accepts side because its head differs from undefined, although replay refuses any merge into the empty main branch. The predicate should agree with replay about whether a target is mergeable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing current-head check
- confidence: sure

## Forking from an unadvanced branch can draw the fork from the wrong lane
- where: packages/plot/src/gitgraph/compile.ts:74 (lines)
- scenario: Commit A on main, create side, immediately create feature from side, then commit on feature. Side inherits A and has no own commit. The feature path starts at A on main and crosses straight to feature, and side has no line at all. The graph cannot distinguish this from creating feature directly from main. The branch relationship should survive replay and be visible in the lane links.
- evidence: read
- severity: low
- fix: packages/plot/src/gitgraph/replay.ts
- size: design
- cause: fork retains commit ID without the branch it came from
- confidence: sure

## Renaming a duplicate branch also redirects references to the original branch
- where: packages/plot/src/gitgraph/structure.ts:131 (setGitCommandField)
- scenario: Import a graph that commits on main, creates "feature", commits on it, checks out main, mistakenly creates "feature" again, checks out main again, and merges "feature". Use the command table to rename the second creation to "experiment" and resume replay. The edit redirects the merge to "experiment" even though the original "feature" still exists and was the explicit merge target. Experiment shares main's head, so replay now stops again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: references are rewritten by spelling without checking for an earlier declaration
- confidence: sure

## Horizontal tag labels overlap at ordinary spacing even in a wide graph
- where: packages/plot/src/gitgraph/compile.ts:53 (place)
- scenario: Draw two consecutive commits tagged "release-candidate-1" and "release-candidate-2" on main in a 600px horizontal graph. Both tags share a baseline and their centers stay 50px apart even with unused width. The measured tag widths exceed that separation, so their text overlaps. The layout should use the available space to separate the labels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed maximum commit step ignores along-run label widths
- confidence: sure

## Clearing the first journey section name works in the table but fails in place
- where: packages/plot/src/journey/editor.ts:35 (journeyEditor.text)
- scenario: Start with a named first section containing tasks and clear its heading in the canvas text editor. The heading remains because the editor discards the empty text. The sections table passes the same edit to setJourneySectionName, which supports an unnamed first section and removes the heading.
- evidence: read
- severity: low
- fix:
- size: line
- cause: canvas editor rejects a blank before applying the section-specific rule
- confidence: sure

## Multiple actors on a narrow journey step can collapse into one visible dot
- where: packages/plot/src/journey/compile.ts:129 (stepMarks)
- scenario: Compile a 320px-wide journey with 36 steps and a step shared by Design and Support. Even before allowing for the axis and actor legend, the band step is below 9px. The spread clamps to zero, so both equal-radius dots occupy exactly the same position and the last actor hides the first. The chart should retain a visible indication that both actors took part.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dot compression can make all actor positions identical
- confidence: sure

## Journey legends can extend beyond the chart while squeezing the plot to one pixel
- where: packages/plot/src/journey/compile.ts:74 (journeyLayout)
- scenario: Render a 320 × 180 journey with 12 actors whose names measure about 100px wide. Even without a title, the plot height fits only a few legend entries per column. The computed legend needs several columns of at least 118px each, leaving a one-pixel plot. The legend is still drawn at its full computed width and actors to the right fall outside the chart. The layout should account for available width as well as height.
- evidence: read
- severity: medium
- fix: packages/plot/src/legendGrid.ts
- size: design
- cause: legend packing is constrained only by height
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
<!-- done: 10 findings, files read: 13 -->
