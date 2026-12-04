# Findings: theme.part2_1

## `.inherited` leaves the accent-derived tokens on the primary accent, so a focused auto row rings in the primary color
- where: packages/theme/src/inherited.module.css:4 (.inherited)
- scenario: `PropertyRow.auto.css` composes `.inherited` onto every auto row (`.rowAuto`). Focus a field in that row, or render a curve editor in it. In `generated/tokens.css`, `--wzl-focus-ring: var(--wzl-accent-strong)`, `--wzl-glass-tint: var(--wzl-accent)` and `--wzl-curve-color: var(--wzl-accent-strong)` are all resolved at `:root`, and the file's own comment says each name "resolves where it is declared". Remapping `--wzl-accent-*` on the row moves none of them. The row's fills and text are in the secondary accent, but its focus ring (`Field.module.css:96`, `0 0 0 1px var(--wzl-focus-ring)`), its accent-tinted glass and its curve stroke stay in the primary accent. Every accent-derived name should be restated, the way `ui/scripts/stanceCss.ts:129` restates `--wzl-focus-ring` for a tinted surface.
- evidence: read
- severity: low
- fix: packages/theme/src/inherited.module.css
- size: line
- cause: derived accent tokens not restated
- confidence: likely

## `params-label-tracking` says titles fall back to `--wzl-tracking-wider`, but PropertyPanel titles fall back to `--wzl-tracking-wide`
- where: packages/theme/src/hooks/panels.ts:32 (PANEL_HOOKS, params-label-tracking)
- scenario: The description reads "Unset, rows take --wzl-tracking-wide and titles --wzl-tracking-wider." That holds for MotifFrame and Prefs titles (`MotifFrame.module.css:48`, `Prefs.module.css:381`). A PropertyPanel title falls back to `--wzl-tracking-wide` in every stance block of `PropertyPanel.stance.css` (lines 45, 65, 85 and on). A theme author who reads the description and sets the hook to the wider value "to match the default" widens PropertyPanel titles. Separate from the open `varies` question in `docs/unruled.md` (2026-11-20): this is the description naming the wrong per-read values.
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/panels.ts (or packages/ui/src/components/Properties/PropertyPanel.stance.css generator input, if wider was meant)
- size: line
- cause: description out of step with CSS fallbacks
- confidence: sure

## Files read
packages/theme/src/hooks/controls.ts
packages/theme/src/hooks/frame.ts
packages/theme/src/hooks/panels.ts
packages/theme/src/index.ts
packages/theme/src/inherited.module.css
packages/theme/src/numeric.module.css
packages/theme/src/panel.ts
packages/theme/src/pbt.fixture.ts
packages/theme/src/prefs.ts
packages/theme/src/prefs/leaf.ts
packages/theme/src/prefs/pins.ts
packages/theme/src/prefs/schema.ts

<!-- done: 2 findings, files read: 12 -->
