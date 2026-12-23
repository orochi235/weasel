## Clearing an explicit commit ID can silently retarget picks of earlier commits
- where: packages/plot/src/gitgraph/structure.ts:138 (setGitCommandField)
- scenario: Commit anonymously on main, branch to feature, commit with explicit ID `#0`, then pick `#1` on feature. The explicit reservation initially gives the main commit `#1`. Clear the feature commit's ID in the table and the main commit becomes `#0`, while the pick still names `#1` and now fails as a pick from its own branch. The ID edit should preserve the reference to the main commit.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/structure.ts, packages/plot/src/gitgraph/picks.ts
- size: function
- cause: ID edits only remap the edited commit
- confidence: sure

## Merging a branch without its own commits draws the link on the fork owner's lane
- where: packages/plot/src/gitgraph/compile.ts:82 (lines)
- scenario: Commit A on main, create feature from A, check main out, commit B, and merge feature. Replay accepts the merge because the heads are A and B. The link from A to the merge is drawn entirely on main, directly over main's own line, and feature has no branch line. The rendered link should identify the feature lane being merged.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/compile.ts, packages/plot/src/gitgraph/replay.ts
- size: design
- cause: merge source lane inferred from parent commit ownership
- confidence: sure

## Moving a picked commit past its pick can make the pick silently copy its successor
- where: packages/plot/src/gitgraph/picks.ts:51 (withPicksKept)
- scenario: Use nine commands in order: commit A, branch feature, commit F, checkout main, anonymous commit S, anonymous commit T, checkout feature, cherry-pick `#2` (S), checkout main. Move S from index 4 to index 8. T takes `#2`, the pick copies T, and S gets `#4`. The next replay tries picking `#4` too early and stops before S. Losing sight of S drops the rename, restarting the cycle. After ten passes the function returns the version that copies T. The pick should report that S is unavailable at that point.
- evidence: read
- severity: medium
- size: function
- cause: failed replay drops an already discovered rename
- confidence: sure

## A short journey can put most of its actor legend outside the chart
- where: packages/plot/src/journey/compile.ts:75 (journeyLayout)
- scenario: In a 320 by 120 chart with text measuring 16 px high and 80 px wide for actor names, add four actors to one step. The short plot fits one legend row, giving four columns of 98 px plus gaps. The plot clamps to one pixel and the legend still renders to its right at full width, putting entries outside the chart. The layout needs to account for the horizontal room available when allocating legend columns.
- evidence: read
- severity: medium
- size: design
- cause: legend grid is constrained by height alone
- confidence: sure

## The first journey section can be cleared in the table but cannot be cleared in place
- where: packages/plot/src/journey/editor.ts:35 (journeyEditor.text)
- scenario: Clear the heading of a named first section. The table passes the empty name to setJourneySectionName, which removes the heading and preserves the tasks. The in-place editor discards the same input and leaves the old heading visible.
- evidence: read
- severity: low
- size: line
- cause: text editor rejects the supported empty first heading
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

<!-- done: 5 findings, files read: 13 -->
