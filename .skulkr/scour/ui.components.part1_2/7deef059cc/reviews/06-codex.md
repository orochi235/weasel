# ui.components.part1_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Checkbox groups ignore the supported refill option

`packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:22` accepts the shared sweep props, including `refill`. The checkbox group uses a plain model at line 50 and omits `refill` when wiring the sweeper at line 85. A group configured to turn every item back on when the final selection clears instead stays empty.
