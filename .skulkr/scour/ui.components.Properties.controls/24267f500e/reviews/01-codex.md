# ui.components.Properties.part1_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of property editors and dialog interactions.

## Findings

### [Low] A dialog row can still confirm an edit after the row becomes disabled

`packages/ui/src/components/Properties/DialogRow.tsx:63` reads the disabled state, but only the summary trigger uses it at lines 96–99. If the row becomes disabled while open, the modal remains open and the default Done path at lines 64–67 and 125 still invokes the commit callback. A user can confirm a draft after the owner has disabled the property.
