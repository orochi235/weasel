## Flowchart export loses the exact dash pattern and width of default-styled edges
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:135 (MermaidWriter.styles)
- scenario: Export a document with a theme default edge width of 5 and a dash pattern of [8, 4], and an edge inheriting both. The link is written with the dotted operator, the default linkStyle carries only color, and the per-edge diff is empty. Import recovers the dotted shorthand and loses both exact style values.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/flowchart/write.ts
- size: function
- cause: per-edge styles are diffed against defaults that were never emitted
- confidence: sure

## Gantt export turns a date containing a comma into extra task fields
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:43 (taskItems)
- scenario: With dateFormat `MMM D, YYYY`, enter the start `Jan 5, 2026` for task `build` with a one-day duration. Export writes `Build :build, Jan 5, 2026, 1d`, which import rejects as having four fields. The writer needs to preserve the date using representable syntax or explicitly report that it cannot export this format.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/gantt/write.ts
- size: function
- cause: dates are joined with the field delimiter without checking for it
- confidence: sure

## Naming a Gantt dependency during export can change which task it follows
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:45 (taskItems)
- scenario: Import two dated tasks with the same id `build`, then give the following task an id and a previous start through the plot setters. Its start uses the second build task's end in the plot. Export emits `after build`, which the importer accepts and the scheduler resolves to the first build task, moving the following task.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/gantt/write.ts
- size: function
- cause: positional dependency is serialized as a nonunique id reference
- confidence: sure

## Renaming a Gantt task can bind a previously unresolved dependency
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:53 (taskIds)
- scenario: Import a dated task with id `build#2` and another task starting `after build_2` with no task of that spelling. The scheduler uses its unresolved-reference fallback. Export renames `build#2` to `build_2` and leaves the reference as written, so reimport schedules the dependent task after the renamed task instead.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/gantt/write.ts
- size: line
- cause: replacement ids are checked against declarations only
- confidence: sure

## Gitgraph export can emit a checkout of a nonexistent main branch
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:91 (writeMermaidGitGraph)
- scenario: Use setGitMainBranch to rename main to a string with an internal newline, such as `release\n2026`, on a graph with an explicit checkout back to main. The front matter keeps the newline through JSON escaping but the checkout is flattened to `release 2026`. Reading the exported file replays against the unflattened main name and throws at checkout.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/gitgraph/write.ts
- size: function
- cause: main branch declaration and references use different normalization
- confidence: sure

## Gitgraph export collapses branch names that differ by a line break
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:22 (spellings)
- scenario: Create a branch named `release 2026` and rename another through the plot branch setter to `release\n2026`. With a starting commit these are distinct branches. The exporter checks collisions before flattening the newline, so both declarations export as `branch "release 2026"` and reimport fails with a duplicate branch.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/gitgraph/write.ts
- size: function
- cause: collision check omits the final one-line normalization
- confidence: sure

## Gitgraph import can read a main branch name from an unrelated config section
- where: packages/diagram-formats/src/mermaid/gitgraph/read.ts:22 (readMermaidGitGraph)
- scenario: A document has a front-matter config block with `mainBranchName: trunk` nested under a section other than `gitGraph`, and its commands include `checkout main`. The helper searches every config line for that key, sets main to trunk, and replay rejects the checkout. Only the gitGraph setting should affect the branch name.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/common/setting.ts
- size: function
- cause: configuration lookup does not check nesting
- confidence: sure

## Gitgraph export leaves cherry-picks referencing Weasel's implicit commit IDs
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:66 (commandLine)
- scenario: Start with a main commit, branch to feature, make a second commit without an explicit ID, then check out main and add a cherry-pick of the feature commit through the plot editor. The editor can select that commit as `#1` via gitCommitIds. Export writes a bare `commit` for the source and `cherry-pick id: "#1"` for the reference. Mermaid generates its own ID for the bare commit, so the pick cannot find its source. Export needs to declare the ID on the referenced commit.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/gitgraph/write.ts
- size: function
- cause: references retain internal generated IDs while their declarations are implicit
- confidence: likely

## Files read
packages/diagram-formats/src/mermaid/flowchart/write.ts
packages/diagram-formats/src/mermaid/format.ts
packages/diagram-formats/src/mermaid/gantt/parse.ts
packages/diagram-formats/src/mermaid/gantt/read.ts
packages/diagram-formats/src/mermaid/gantt/write.ts
packages/diagram-formats/src/mermaid/gitgraph/parse.ts
packages/diagram-formats/src/mermaid/gitgraph/read.ts
packages/diagram-formats/src/mermaid/gitgraph/write.ts

<!-- done: 8 findings, files read: 8 -->
