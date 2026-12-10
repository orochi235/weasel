# diagram-formats_1 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of DOT conversion and the shared document, graph, and export helpers.

- **DOT round trips can remove a graph's rendered title.** The DOT reader imports the root graph's `label` into the page name (`packages/diagram-formats/src/dot/read.ts:293`). The writer exports that name only as the graph identifier (`packages/diagram-formats/src/dot/write.ts:174`). A graph identifier preserves the name for another Weasel import but Graphviz does not render it as a graph label. A user exporting an imported labeled graph therefore loses its visible title without a warning. Preserve the root label on export when it supplied the page name.
