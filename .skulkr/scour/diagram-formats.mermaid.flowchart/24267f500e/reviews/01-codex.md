# diagram-formats.mermaid.part1_4 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of Mermaid flowchart tokenization, parsing, and import.

- **Flowchart import silently flattens multiline connector labels.** `packages/diagram-formats/src/mermaid/flowchart/read.ts:128` decodes a label into lines but drops blank lines and joins the rest with spaces. Labels with deliberate breaks lose their formatting during import, with no warning. Preserve those breaks where the diagram can display them, or warn when they are flattened.
