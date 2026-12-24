## Moving a picked commit after its pick can silently retarget the pick
- where: packages/plot/src/gitgraph/picks.ts:47 (withPicksKept)
- scenario: On main make three unnamed commits A, B, C, create feature, pick #1 (B), check out main, and make one more unnamed commit. Move B to the end of the command table. C now owns #1. A replay that reaches B proposes its new ID #4, but using #4 stops the replay at the pick, so the next pass loses the mapping. The bounded loop ends with #1 and silently picks C. The pick should remain tied to B and fail because B now comes later.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/picks.ts
- size: function
- cause: reference remapping depends on replay past the reference
- confidence: sure

## Merge links can bend along the wrong branch
- where: packages/plot/src/gitgraph/compile.ts:79 (lines)
- scenario: Commit A on main, branch feature, return to main and commit B, then merge feature while still on main. Replay accepts the merge with A as feature's head. The drawing traces the extra parent link along main because A was authored there, overlapping the main line and leaving no visible connection to the feature lane. The link should use the merged branch's lane.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/replay.ts, packages/plot/src/gitgraph/compile.ts
- size: function
- cause: commit ownership substituted for merge branch identity
- confidence: sure

## Horizontal commit labels can overlap even with ample chart width
- where: packages/plot/src/gitgraph/compile.ts:53 (place)
- scenario: Compile two successive commits tagged Release candidate one and Release candidate two in a wide LR chart. Their centers are at most 50 pixels apart and both tags use the same baseline. At normal font size their boxes overlap even when enough width exists to separate them.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/compile.ts
- size: function
- cause: horizontal commit spacing ignores label widths
- confidence: sure

## Clearing an explicit commit ID can break a pick of a different commit
- where: packages/plot/src/gitgraph/structure.ts:140 (setGitCommandField)
- scenario: On main create a commit explicitly named #1 followed by an unnamed commit. Create feature and pick #2, the second commit's generated ID. Clear the first commit's ID via the optional Id column. It takes #0 and the second commit takes #1. The edit only rewrites references to the first commit's old ID, so the pick still names #2 and replay stops. It should follow the second commit to #1.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/structure.ts, packages/plot/src/gitgraph/picks.ts
- size: function
- cause: ID edits ignore other generated IDs displaced by reservation changes
- confidence: sure

## Converting a checkout to a branch reuses an existing branch name
- where: packages/plot/src/gitgraph/structure.ts:63 (setGitCommandKind)
- scenario: Make a commit, create feature, check out main, then change that checkout row to Branch. The generated fresh name is overwritten with main by the shared-field copy, so replay stops on a duplicate branch name. The new branch needs a fresh name.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/structure.ts
- size: function
- cause: command conversion copies a reference into a declaration
- confidence: sure

## The schema throws when an author enters a duplicate branch name or commit ID
- where: packages/plot/src/gitgraph/schema.ts:35 (column)
- scenario: Enter main as the target of a branch declaration, or set a commit's Id cell to another commit's ID. The table setter forwards the input to a helper that throws, although the PlotColumn setter contract returns the original data for an invalid value. The main-branch field similarly throws when renamed to an existing branch.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/schema.ts
- size: function
- cause: schema forwards expected validation failures as exceptions
- confidence: sure

## Journey section headings can obscure neighboring section headings
- where: packages/plot/src/journey/compile.ts:98 (sectionMarks)
- scenario: Put two neighboring single-step sections named Payment authorization and Order confirmation in a narrow chart. Step-label staggering leaves both section headings centered on adjacent bands at the same y coordinate, with no measurement or clipping against their spans. The headings overlap and are hard to read.
- evidence: read
- severity: medium
- fix: packages/plot/src/journey/compile.ts
- size: function
- cause: section heading width excluded from layout
- confidence: sure

## The actor legend can push the journey plot down to one pixel and still extend outside the chart
- where: packages/plot/src/journey/compile.ts:74 (journeyLayout)
- scenario: Resize a journey with six actors whose labels measure roughly 90 pixels to 300 by 120. The short available plot height puts the legend in several columns. The legend can demand more width than the canvas, leaving the plot clamped to one pixel and the rightmost legend items outside the chart. Resizing should preserve usable plot and legend space.
- evidence: read
- severity: medium
- fix: packages/plot/src/journey/compile.ts
- size: design
- cause: legend packing constrains height alone
- confidence: sure

## Clearing the first journey section name works through data edits but fails in-place
- where: packages/plot/src/journey/editor.ts:35 (journeyEditor.text)
- scenario: Open a first section's heading in the canvas text editor and delete all its text. The edit returns the old journey and the name reappears, although setJourneySectionName permits the first section to be unnamed and the section table can clear it.
- evidence: read
- severity: low
- fix: packages/plot/src/journey/editor.ts
- size: line
- cause: editor rejects all blank section names before applying section-specific rules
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
