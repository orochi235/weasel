# ui.components.PanelCells_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of condition aggregation, row modeling, and cell rendering.

## Findings

### [Low] A hidden flag shown for inspection loses its hidden indicator when paired with a visible flag

`packages/ui/src/components/PanelCells/cells.tsx:116` marks the fused cell hidden only when all its flags are hidden. In the mode that keeps hidden preferences visible for inspection, the per-segment properties at lines 154–160 carry no hidden state. A mixed run therefore presents the conditionally hidden flag like an ordinary visible flag, while the same flag on its own retains its hidden status.
