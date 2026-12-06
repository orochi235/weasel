# ui.components.PanelCells_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of panel sources, field rendering, and selection marks.

## Findings

### [Low] Selecting a secondary paired object field in a bar can leave no selection mark

`packages/ui/src/components/PanelCells/selection.tsx:136` computes nested field sharing only for rows outside bars. The bar branch at lines 99–103 maps top-level flags and does not descend into object fields. An object rendered in a bar still draws paired child fields under the first child's key through `ObjectLeaf.tsx:73–75`. If the selected path is the secondary child, the mark retains that child's path and misses the shared display element.
