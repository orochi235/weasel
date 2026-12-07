# ui.components.TokenPanel_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Collapsing a token section forgets the selected color-family swatch

`packages/ui/src/components/TokenPanel/TokenPanel.tsx:175` holds the chosen swatch locally in each family. Closing its category conditionally unmounts the entire section body at line 251. Reopening it forgets the chosen swatch and closes the previously displayed token editor.
