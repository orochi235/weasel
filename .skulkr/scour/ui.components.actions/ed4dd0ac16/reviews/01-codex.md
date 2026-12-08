# ui.components.part1_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] The action preview disappears when either pointer or focus leaves while the other stays

`packages/ui/src/components/ActionButton/ActionButton.tsx:114` shows the same preview both on pointer entry and on focus. Lines 115 and 117 independently hide it. Moving the pointer away while the button retains keyboard focus therefore closes the preview that the focused button would otherwise show.
