## Flowchart export silently discards edge IDs that need escaping
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:49 (namedEdges)
- scenario: Give an A-to-B connector the ID `approved route`. The writer computes a legal unique spelling for it, excludes it from the named set because that spelling differs from the original, and emits no ID or warning. Reimport calls the edge `A-B`, losing the identifier a caller can use to track that connector.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: explicit ID emission ignores the sanitized spelling
- confidence: sure

## Flowchart export drops custom default connector widths
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:135 (styles)
- scenario: A diagram theme sets connector width to 5px and an edge inherits it. Export uses a thick link and writes no width for that edge because its width equals the theme default. The reader interprets a thick link as 3px, so the inherited 5px is lost.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: compares against theme width instead of the emitted link's width
- confidence: sure

## Flowchart export drops inherited custom dash spacing
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:142 (styles)
- scenario: A theme sets connector dash to `[8, 4]` and an edge inherits it. Export emits dotted-link syntax and omits the edge's custom dash because it matches the base style. Reimport assigns the standard dotted dash instead of `[8, 4]`.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: link syntax approximates the dash and inherited styles are omitted
- confidence: sure

## Mermaid dispatch misses diagrams whose accessible title precedes the header
- where: packages/diagram-formats/src/mermaid/format.ts:117 (kindOf)
- scenario: Pass `accTitle: Release schedule\ngantt\nBuild : 2026-01-01, 2d` to the Mermaid format. The Gantt reader accepts it because its statement scanner removes the accessibility declaration before taking the header. Format detection returns false, and format read dispatches it to the flowchart reader because the header scanner sees `accTitle:` first.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/common/header.ts
- size: function
- cause: format detection and chart parsing skip different prefixes
- confidence: sure

## Gantt export can turn a duration into a calendar date on reimport
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:42 (taskItems)
- scenario: Use `dateFormat: 'D[d]'`, a task starting on `2d`, and an end specified as a duration of three days. The writer emits `3d` as its end. The reader checks the date format first and treats that text as the third day of the month, so the task no longer lasts three days.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: duration spelling can match the active custom date format
- confidence: sure

## Gantt export can bind a missing dependency to an unrelated renamed task
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:53 (taskIds)
- scenario: A schedule has task ID `build#1` and a second task still referring to `after build_1` after the original target was removed from the Mermaid text. The scheduler uses its missing-target fallback. Export renames `build#1` to `build_1` and leaves the unresolved reference as written. The exported schedule now waits for the unrelated task.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: sanitized IDs reserve declarations but omit unresolved references
- confidence: sure

## GitGraph export writes cherry-pick references to IDs only Weasel generates
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:85 (writeMermaidGitGraph)
- scenario: Make an unnamed first commit, create a feature branch, then cherry-pick `#0`, the ID assigned to the first commit by Weasel replay. Export emits a bare `commit` and `cherry-pick id: "#0"`. Mermaid assigns its own ID to the bare commit, so the exported cherry-pick cannot find its source. The same applies to a generated commit ID used as the parent of a cherry-picked merge.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: references are exported without materializing generated targets
- confidence: sure

## GitGraph export can collapse distinct branch names when flattening line breaks
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:19 (spellings)
- scenario: Create branches named `release candidate` and `release\ncandidate` in a GitGraphData document. Replay accepts both. Export checks uniqueness before flattening line breaks and emits `branch "release candidate"` twice. Reimport fails because the second branch already exists.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: uniqueness check runs before the complete name normalization
- confidence: sure

## GitGraph export flattens a multiline main branch only in its command references
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:90 (writeMermaidGitGraph)
- scenario: Import a GitGraph with a JSON-quoted front-matter mainBranchName containing an escaped newline. Add a checkout command targeting that exact name through the chart API. Export preserves the newline in the front-matter value and replaces it with a space in the checkout. On reimport that checkout names a nonexistent branch.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: main-branch configuration and branch commands use different normalization
- confidence: sure

## GitGraph import applies main branch settings from unrelated config sections
- where: packages/diagram-formats/src/mermaid/gitgraph/read.ts:22 (readMermaidGitGraph)
- scenario: A Mermaid template has a `mainBranchName: develop` property under a config section other than `gitGraph`, and the diagram checks out `main` after visiting a feature branch. The setting lookup matches that property anywhere in the front matter and replay rejects the checkout because it renamed the main branch to `develop`.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/common/setting.ts
- size: function
- cause: setting lookup matches the key without checking its parent section
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/flowchart/write.ts
packages/diagram-formats/src/mermaid/format.ts
packages/diagram-formats/src/mermaid/gantt/parse.ts
packages/diagram-formats/src/mermaid/gantt/read.ts
packages/diagram-formats/src/mermaid/gantt/write.ts
packages/diagram-formats/src/mermaid/gitgraph/parse.ts
packages/diagram-formats/src/mermaid/gitgraph/read.ts
packages/diagram-formats/src/mermaid/gitgraph/write.ts

<!-- done: 10 findings, files read: 8 -->
