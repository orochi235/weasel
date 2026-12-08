# ui.components.part10_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] A tool carry can outlive the palette that started it

`packages/ui/src/components/ToolPalette/useToolCarry.tsx:34` starts a carry and discards its cancel handle. If the palette unmounts mid-gesture, its cleanup does not end the carry. The session can still deliver the old tool payload when the pointer is released over a live target.
