# ui.components.part2_3 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Localized decimal strings can sort in the wrong numeric order

`packages/ui/src/components/DataGrid/rowSort.ts:18` accepts a dot decimal separator and comma thousands grouping regardless of the active locale. A column of comma-decimal strings can fall back to collation at line 35, where digit runs after the separator are compared independently. Values displayed as 1,25 and 1,5 can consequently sort in the opposite order from their magnitudes.
