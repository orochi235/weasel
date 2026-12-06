# ui.components.Prefs.part2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of preferences field helpers, layout state, and drop placement.

## Findings

### [Medium] Horizontal preference drops reverse before and after in right-to-left layouts

`packages/ui/src/components/Prefs/dropTarget.ts:206` always uses the physical left half of a horizontal item as its before zone. Lines 140–146 use the same left-to-right assumption for fragment edges. In a right-to-left row the first item starts at the right, so dragging to the visually leading side can place the item after its neighbor or miss the fragment boundary.
