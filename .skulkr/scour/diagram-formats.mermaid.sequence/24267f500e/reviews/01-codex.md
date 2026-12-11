# diagram-formats.mermaid.part2_2 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of Mermaid Sankey, sequence, state, timeline, and XY chart conversion.

- **Sankey export can merge distinct nodes when it flattens their names.** `packages/diagram-formats/src/mermaid/sankey/write.ts:17` applies one-line conversion independently to each link endpoint, and the output uses those names as the endpoint identities. A name containing a line break and a distinct name containing a space in the same position become one node after export, changing which flows join. The export warns about line breaks but gives no indication of the collision. Assign unique exported names consistently across all link endpoints when flattening would cause a collision.
