# diagram-formats.mermaid.part2_1 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of Mermaid board, tree, chart, and requirement conversion.

- **Kanban import can oversize the page for escaped card labels.** `packages/diagram-formats/src/mermaid/kanban/read.ts:58` decodes each card label before wrapping it into displayed rows, but line 65 estimates page height by wrapping the raw label. Escaped punctuation can occupy several source characters for a single displayed character, so a short visible label can be counted as several extra rows. Derive the height estimate from the same decoded rows that the reader creates.
