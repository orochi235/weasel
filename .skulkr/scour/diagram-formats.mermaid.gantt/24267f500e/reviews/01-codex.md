# diagram-formats.mermaid.part1_5 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of Mermaid format dispatch, flowchart export, Gantt, GitGraph, and journey conversion.

- **Journey export can collapse distinct actors into one name.** `packages/diagram-formats/src/mermaid/journey/write.ts:56` removes punctuation from actor names independently. Distinct names such as “Design, QA” and “Design QA” become identical in the export. This loses the distinction between actors across multiple steps, while the warning mentions only dropped punctuation. Assign stable, unique spellings across the journey so repeated references to each actor remain consistent.
