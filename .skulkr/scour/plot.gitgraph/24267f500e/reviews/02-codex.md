## The default merge target can have the same head as the current branch
- where: packages/plot/src/gitgraph/structure.ts:76 (mergeable)
- scenario: Commit A on main, branch dev and commit B, check out main, then create branch release and check out main again. Convert the next commit to a merge. The editor chooses release because it was created most recently and inherited A. Replay stops because both heads are A, although merging dev at B would work.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target selection checks head presence without comparing heads
- confidence: sure

## An ID rename can take over an anonymous commit's cherry-pick references
- where: packages/plot/src/gitgraph/structure.ts:113 (setGitCommandField)
- scenario: Commit A on main, branch dev, make an anonymous commit, check out main, and cherry-pick #1. Rename A to #1. The duplicate check accepts it, the dev commit shifts to #2, and the existing pick now targets main's own commit and stops replay. The edit should refuse an ID already held by another commit, as documented.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate check only inspects explicitly supplied IDs
- confidence: sure

## An overlong branch label collapses the commit run outside the chart
- where: packages/plot/src/gitgraph/compile.ts:33 (place)
- scenario: In a 300px-wide LR chart, give the main branch a display width over 300px and add two commits. Label room exceeds the plot width, so both commits share a zero-step x coordinate beyond the chart edge. The label needs a bounded allocation so the commits can stay in the box and retain their sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded branch-label reservation
- confidence: sure

## Vertical gitgraphs place ordinary tags beyond the left edge
- where: packages/plot/src/gitgraph/compile.ts:107 (commitLabels)
- scenario: In TB or BT orientation in a wide chart with one branch, its center is x=42. A tag measuring 49px such as a seven-character release tag is right-aligned at x=33 and extends to x=-16. The layout reserves no left room for tags even when the chart has ample width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: vertical lane placement ignores tag widths
- confidence: sure

## Cherry-pick connectors run through unrelated commits
- where: packages/plot/src/gitgraph/compile.ts:69 (lines)
- scenario: Commit A on main, branch dev, commit B and C, return to main, and cherry-pick B. The dashed B-to-pick link first travels along the dev lane, passing directly through C and overlaying the branch line. The connector should distinguish the link from the branch's own history.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: link follows the source lane until the destination column
- confidence: sure

## The Order column silently drops fractional branch order edits
- where: packages/plot/src/gitgraph/schema.ts:32 (column)
- scenario: A branch imported with order 1.5 can be displayed and replay uses that rank. Setting its Order cell to 2.5 through the schema silently keeps 1.5 even though the structural setter and Mermaid format accept fractional ranks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: order uses integer-only input validation
- confidence: sure

## Clearing a commit ID can stop replay at a later explicit ID
- where: packages/plot/src/gitgraph/structure.ts:126 (setGitCommandField)
- scenario: Start with two commits explicitly named A and #0. Clear A through the optional ID cell. Replay now assigns #0 to the first commit and rejects the second, which used to be valid. Clearing an optional ID should preserve the later explicit commit or reject the edit before invalidating the graph.
- evidence: read
- severity: medium
- fix: packages/plot/src/gitgraph/replay.ts
- size: function
- cause: auto-ID allocation only considers IDs encountered so far
- confidence: sure

## Clearing an explicitly empty tag leaves it on the command
- where: packages/plot/src/gitgraph/edit.ts:10 (setGitTag)
- scenario: Load a commit with tag set to the empty string and call setGitTag with empty or whitespace-only text. It returns the original command with a tag property, so compile still emits an empty tag mark where the documented edit removes the tag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality check conflates an empty tag with an absent tag
- confidence: sure

## A tall journey legend extends outside the chart
- where: packages/plot/src/journey/compile.ts:110 (legendMarks)
- scenario: Compile a 180px-tall chart with 12 actors and 14px-high text. The legend needs 234px in one column, and centering it on the plot puts rows above and below the chart. Even a wide chart leaves the remaining rows outside instead of using the available horizontal space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: legend layout budgets width only
- confidence: sure

## Actor dots from neighboring journey steps overlap
- where: packages/plot/src/journey/compile.ts:97 (stepMarks)
- scenario: In a plot area 300px wide with ten steps, adjacent centers are 30px apart. Give two adjacent steps four actors each. Each dot group is 33px wide at the fixed spacing, so neighboring actor dots overlap and obscure which step they belong to.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: actor-dot spacing ignores the step band width
- confidence: sure

## The journey drag API accepts marks with no score handle
- where: packages/plot/src/journey/editor.ts:21 (journeyEditor.drag)
- scenario: A host using the exported plotEditorOf API passes a compiled step's name or stem trait to drag. The handle method returns null for that trait, but drag returns a callback that changes the score because the mark carries the same section and task datum as the score dot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drag eligibility omits the mark-kind check used by handle
- confidence: sure

## The plot compiler entry point makes players install authoring dependencies
- where: packages/plot/src/index.ts:76 (PlotView export)
- scenario: A player that only needs compilePlot or plotSpecs must import the package's sole public code entry point. That barrel also exports PlotView and editing integrations, and installation brings in the editing dependency and text-tools peer. The repository's player/authoring policy calls for a runtime import boundary that can ship independently of those tools.
- evidence: read
- severity: medium
- fix: packages/plot/package.json, packages/plot/tsup.config.ts
- size: design
- cause: compilers and authoring integrations share a single package entry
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
