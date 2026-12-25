# ui.components.Properties.part2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of structural controls, collapse behavior, row layout, and slider mappings.

## Findings

### [Low] Activating an interactive title also folds its panel

`packages/ui/src/components/Properties/collapse.ts:74` wraps the entire title in a clickable span when the open fold control is quiet. For a React title containing a link or button, its click bubbles to the wrapper and folds the body in addition to invoking the title's action. Keyboard activation of that nested control can produce the same unexpected fold.
