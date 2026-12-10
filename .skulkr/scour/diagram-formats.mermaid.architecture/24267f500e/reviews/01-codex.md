# diagram-formats.mermaid.part1_1 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of the architecture and block parser, reader, and writer.

- **Architecture export silently strips indentation from service labels.** `packages/diagram-formats/src/mermaid/architecture/write.ts:65` trims each line before escaping it. Internal line indentation in a multiline label is removed even though the writer preserves the line breaks. The exported label loses spacing that can distinguish nested entries, and the export warning list gives no indication of the loss. Preserve meaningful internal indentation where the format permits it, or report the loss.
