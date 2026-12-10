# diagram-formats.mermaid.part1_2 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of Mermaid C4 and class diagram conversion.

- **Mermaid class export drops a note’s sole attachment when the connector points toward the note.** `packages/diagram-formats/src/mermaid/class/write.ts:70` finds the note’s incident connectors in either direction, but only retains an attachment if the note is the source. A note joined to one class by an unmarked class-to-note connector is exported as a standalone note. Mermaid’s `note for` syntax can preserve which class the note annotates regardless of the direction of that unmarked connector.
