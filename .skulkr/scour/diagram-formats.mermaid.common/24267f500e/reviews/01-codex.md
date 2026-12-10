# diagram-formats.mermaid.part1_3 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of the shared Mermaid helpers and ER import/export.

- **A deliberately blank ER entity name turns into a visible ID on round trip.** The writer emits a quoted empty alias for an entity whose name is explicitly blank (`packages/diagram-formats/src/mermaid/er/write.ts:58`). The parser discards that explicit alias (`packages/diagram-formats/src/mermaid/er/parse.ts:61`), so the reader substitutes the entity ID (`packages/diagram-formats/src/mermaid/er/read.ts:55`). Preserve the distinction between an explicitly blank alias and an omitted alias, or report that the blank name cannot be preserved.
