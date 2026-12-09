# ui.components.part2_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] ComboBox can omit a custom text commit when clearing the input

`packages/ui/src/components/ComboBox/ComboBox.tsx:252` handles Enter with no focused option as a custom text commit, but line 254 drops an empty string. A caller using the documented commit callback for custom text cannot distinguish an intentional clear and Enter from abandoning the edit.
