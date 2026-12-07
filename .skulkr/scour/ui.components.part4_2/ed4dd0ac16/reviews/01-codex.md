# ui.components.part4_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] The active history row can become hidden after its label reflows

`packages/ui/src/components/HistoryList/HistoryList.tsx:48` reveals the current row only when its index or the number of entries changes. Relabeling or wrapping existing rows can shift the active row below the viewport without changing either dependency. The list then leaves its current state scrolled out of view.
