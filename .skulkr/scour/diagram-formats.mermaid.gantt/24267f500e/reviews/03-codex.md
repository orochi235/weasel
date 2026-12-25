## Flowchart export spells a shared node and edge ID as an explicit edge ID that import cannot retain
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:55 (namedEdges)
- scenario: Export nodes A and B and an A-to-B edge whose ID is B. The naming loop adds B as an explicit edge ID even though the node already occupies it. The next simulation still assigns A-B, and export nevertheless emits B@, which cannot preserve the supplied identity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit ID eligibility ignores IDs reserved by nodes and clusters
- confidence: sure

## Default flowchart edge widths above three shrink on round trip
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:134 (styles)
- scenario: Export a flowchart with a diagram-wide edge width of 5 and two unstyled solid edges. The writer emits thick links, skips width in the default style, and emits no individual width because the edges match the base. The reader interprets thick links as width 3.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: width overrides are compared with the source default instead of the exported width
- confidence: sure

## Default custom flowchart dashes become the built-in dotted pattern
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:142 (styles)
- scenario: Export unstyled edges under a diagram theme with a default dash of [8, 4]. The link uses dotted syntax, the default link style omits dash, and the per-edge comparison suppresses the custom pattern. Reimport uses the reader's fixed dotted pattern.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom dash is compared with the source default instead of the exported pattern
- confidence: sure

## A DOT block comment after the graph header makes extensionless import select Mermaid
- where: packages/diagram-formats/src/mermaid/format.ts:109 (bracedBody)
- scenario: Import extensionless DOT text with lines graph, /* generated */, and { a -- b }. DOT detects it, but the Mermaid detector stops at the block comment before seeing the opening brace and also claims it. The format registry chooses Mermaid first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOT block comments are missing from the brace lookahead
- confidence: sure

## Gantt export can turn a missing dependency into a dependency on an unrelated task
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:58 (taskIds)
- scenario: Import a dated task with ID draft#1 and a second task starting after draft_1, as can happen when someone mistypes the ID in a Mermaid file. The reader keeps the unresolved reference. Export renames draft#1 to draft_1, and the next import now schedules the second task after the first.
- evidence: read
- severity: low
- fix:
- size: function
- cause: generated spellings reserve defined IDs but ignore unresolved references
- confidence: sure

## Gantt export can emit more task fields than its reader accepts
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:42 (taskItems)
- scenario: A typed Gantt task with a date start of Jan 5, 2027 and a one-day duration under dateFormat MMM D, YYYY exports the comma inside the date literally. A task with an ID then reads as four fields and throws, even though the plot date format can represent the date.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/gantt/parse.ts
- size: design
- cause: raw formatted dates can contain the task field delimiter
- confidence: sure

## GitGraph export leaves references to generated commit IDs unresolved in Mermaid
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:61 (commandLine)
- scenario: Start with an unlabelled commit on main, branch to feature, make an unlabelled commit, return to main, and cherry-pick the feature commit by its Weasel replay ID #1. Export writes the feature commit without an ID and writes cherry-pick id: "#1". Mermaid gives unlabelled commits its own IDs, so that reference cannot reliably identify the feature commit there. The same gap applies to a merge parent named by a replay-generated ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: references are exported without materializing the implicit IDs they name
- confidence: likely

## GitGraph export flattens a main branch reference but preserves line breaks in its declaration
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:91 (writeMermaidGitGraph)
- scenario: Call setGitMainBranch with "release\nmain" on a graph containing a checkout of main. The setter accepts the name and updates the checkout. Export quotes the newline in front matter, but emits checkout "release main". Reimport restores the newline from front matter and rejects the checkout as an unknown branch. Likewise, two ordinary branch names that become equal after newline flattening are numbered before the flattening happens and import as duplicate branches.
- evidence: read
- severity: low
- fix:
- size: function
- cause: line break normalization happens after identity allocation and only in command text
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
<!-- done: 8 findings, files read: 8 -->
