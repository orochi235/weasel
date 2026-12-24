## Moving a commit past its cherry-pick can silently retarget the pick
- where: packages/plot/src/gitgraph/picks.ts:46 (withPicksKept)
- scenario: Start with an anonymous main commit, branch side, two anonymous side commits A and B, checkout main, pick #1 (A), then checkout side. Move A to index 6. B now owns #1. With the old reference replay picks B and assigns A #3, but with the rewritten reference #3 replay stops before A and the next pass drops the rename. Eight passes return the old reference, silently picking B instead of identifying A as unavailable at that point.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/structure.ts, packages/plot/src/gitgraph/replay.ts
- size: design
- cause: identity inferred from replay past the dependent pick
- confidence: sure

## Clearing an explicit id can break picks of other commits
- where: packages/plot/src/gitgraph/structure.ts:138 (setGitCommandField)
- scenario: Commit #1 on main, create side with an anonymous commit (assigned #2), return to main, and pick #2. Clear the first commit's explicit id in the command table. Side's commit now gets #1 and the pick fails because only references to the edited command's old id are considered. The pick should still name the side commit.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/picks.ts
- size: function
- cause: removing an explicit reservation changes other generated ids
- confidence: sure

## Command conversion can choose a merge target from a truncated history
- where: packages/plot/src/gitgraph/structure.ts:79 (replayedBefore)
- scenario: Commit M on main, create dev and commit anonymously, check out main and pick #2, create release and commit R, check out main, then place a plain commit followed by an explicit #1. Full replay reserves #1 and assigns the dev commit #2. Convert the plain commit to a merge. The prefix replay omits the later reservation, gives dev #1, and stops at the pick, so the conversion merges dev instead of the newer eligible release branch.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/replay.ts
- size: function
- cause: replay prefix drops explicit id reservations
- confidence: sure

## Converting a row to a cherry-pick can leave its target blank despite a usable commit
- where: packages/plot/src/gitgraph/structure.ts:100 (pickable)
- scenario: Commit on main, branch dev, commit anonymously, check out main, and convert a subsequent commit row to a cherry-pick. The dev commit can be picked as #1, but the conversion sets the target to an empty string and replay stops.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/picks.ts
- size: function
- cause: default target filters out generated ids
- confidence: sure

## Adjacent commit tags overlap even when the graph has room
- where: packages/plot/src/gitgraph/compile.ts:53 (place)
- scenario: Render two adjacent main-branch commits in a 600-pixel-wide LR graph with tags release-candidate-1 and release-candidate-2, each measured at 120 pixels. The tags are centered only 50 pixels apart on the same row and overlap by 70 pixels despite ample space to separate them.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: commit spacing capped independently of label width
- confidence: sure

## A merge from an inherited head is drawn along the fork's original lane
- where: packages/plot/src/gitgraph/compile.ts:82 (lines)
- scenario: Commit A on main, branch release without committing there, check out main, commit B, then merge release. Replay records A as release's inherited head and as the merge's second parent. The merge link follows main from A through B using main's color, leaving release's lane empty. It should show the link leaving release so it is distinguishable from main's ordinary ancestry.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/replay.ts
- size: function
- cause: merge lane inferred from the parent commit's owning branch
- confidence: sure

## A wide actor legend collapses the journey into a one-pixel plot
- where: packages/plot/src/journey/compile.ts:75 (journeyLayout)
- scenario: Render a journey in a 320-by-125 card with a few steps, a 14-pixel measured line height, and four actors whose names measure 140 pixels each. The plot has at most 37 pixels of height, enough for two legend rows. Two legend columns consume 322 pixels. All steps then land in a one-pixel plot and the legend extends outside the chart. The layout should budget space for both the legend and the steps.
- evidence: read
- severity: medium
- fix: packages/plot/src/legendGrid.ts
- size: design
- cause: legend columns chosen from height alone
- confidence: sure

## Journey section headers can overlap their neighbors
- where: packages/plot/src/journey/compile.ts:100 (sectionMarks)
- scenario: Two one-step sections with short task names and section headings that each measure 140 pixels get 100-pixel bands. The headings overlap by 40 pixels on their shared row, obscuring both even though the task names fit. Section headings need a layout or overflow policy of their own.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: centered headers ignore their section span
- confidence: sure

## Clearing the first journey section title on canvas has no effect
- where: packages/plot/src/journey/editor.ts:35 (journeyEditor.text)
- scenario: Delete all the text in the first section header with the canvas text editor. The text fold restores the old header because the editor rejects the blank input. Clearing the same field in the data table removes the header through setJourneySectionName, which explicitly supports an unnamed first section.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: canvas rejects empty section names before the shared setter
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

<!-- done: 9 findings, files read: 13 -->
