# ui.components.part5_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] A list text draft can be written into a different entry after a reorder

`packages/ui/src/components/ListEditor/entryDraft.ts:11` associates an open draft only with its array index, and line 15 commits into that slot in the latest list. If the owner reorders or inserts entries while editing, the original entry can move to a new slot. Settling the draft can then overwrite the entry now occupying the old position.
