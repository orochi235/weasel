## Flowchart export discards the default connector width and dash pattern
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:133 (MermaidWriter.styles)
- scenario: Export a graph with a default connector width of 2 px and dash pattern [8, 4]. The link syntax captures only the dotted category, and the default link style emits only stroke and label colors. Edges inheriting the default fail to recover its width and dash pattern, while equivalent per-edge overrides can be serialized.
- evidence: read
- severity: medium
- size: function
- cause: link style delta assumes an emitted default
- confidence: sure

## Mermaid dispatch mistakes accessibility metadata before a plot header for the diagram kind
- where: packages/diagram-formats/src/mermaid/format.ts:117 (kindOf)
- scenario: Read a document beginning with `accTitle: Release schedule`, then `gantt` and a task. The Gantt reader's statement scanner consumes the accessibility title and finds the header, but format-level detection rejects the document and direct format-level reading sends it to the flowchart reader.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/header.ts
- size: function
- cause: header probe and statement scanner recognize different metadata
- confidence: sure

## GitGraph export collapses distinct branch names and commit IDs containing line breaks
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:21 (spellings)
- scenario: Export two branches named `Release Candidate` and `Release\nCandidate` after a main commit. Both declarations are written as `branch "Release Candidate"`, so import rejects the second branch. Commit IDs with the same difference likewise collide and their references lose their distinction.
- evidence: read
- severity: medium
- size: function
- cause: uniqueness assigned before flattening line breaks
- confidence: sure

## Gantt export writes comma-formatted dates as extra task fields
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:42 (taskItems)
- scenario: Use the plot date format `YYYY[,]MM-DD` with a task whose ID is `kickoff`, start date is `2026,01-05` and duration is one day. Export returns `Kickoff :kickoff, 2026,01-05, 1d` without warning. Import sees four items and throws. The plot date-format editor supports literal commas.
- evidence: read
- severity: medium
- size: design
- cause: date serialization shares the task field delimiter
- confidence: sure

## GitGraph import takes a main branch name from unrelated configuration
- where: packages/diagram-formats/src/mermaid/gitgraph/read.ts:22 (readMermaidGitGraph)
- scenario: Import a GitGraph whose front matter contains `config:\n  other:\n    mainBranchName: trunk` and whose body includes `commit` and `checkout main`. The setting lookup matches the key without checking its parent section. Replay starts on trunk and throws on the valid checkout of main.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/common/setting.ts
- size: function
- cause: setting lookup ignores configuration nesting
- confidence: sure

## Flowchart export omits edge identifiers that require renaming
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:54 (MermaidWriter.namedEdges)
- scenario: Export an edge from `a` to `b` with ID `review handoff`. The writer allocates `review_handoff` but excludes renamed IDs from explicit emission. The exported edge is anonymous and import gives it `a-b` instead of the unique sanitized ID.
- evidence: read
- severity: low
- size: function
- cause: edge naming tests the original ID instead of its allocated spelling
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

<!-- done: 6 findings, files read: 8 -->
