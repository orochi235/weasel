# ui.components.LayerList — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of row controls, tree edits, and collapse state.

## Findings

### [Low] A newly added layer can inherit the collapse state of a removed layer

`packages/ui/src/components/LayerList/LayerList.tsx:30` stores explicit collapse choices by ID and line 46 only merges new choices. Removing a layer leaves its entry behind. When a later document or layer set reuses an ID in the same mounted list, line 34 applies that earlier choice to the new layer instead of its own `defaultCollapsed`. Its children can start hidden or expanded contrary to the new data.
