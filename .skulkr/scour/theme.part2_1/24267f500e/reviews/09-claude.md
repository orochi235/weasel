# Findings: theme.part2_1

## Pinning an override hook at its auto value freezes, at the theme root, a fallback that kit CSS resolves per element
- where: packages/theme/src/prefs/schema.ts:46 (tokenLeaf), with the hook values in packages/theme/src/hooks/controls.ts and packages/theme/src/hooks/panels.ts
- scenario: a hook row's `auto.value` is its listed fallback text (`tokenTable` copies `defaultValue` into every selection). Several of those texts refer to tokens that containers rebind, or that differ by component size: `input-surface: var(--wzl-surface-sunken)` (a tinted or graded surface rebinds `--wzl-surface-sunken` one step below its fill, `packages/ui/scripts/stanceCss.ts:114`), `disclosure-fill: var(--wzl-accent)` (rebound by `.inherited` and tinted surfaces), `button-h: var(--wzl-control-h)` (marked `varies`: xs and sm buttons fall back to `--wzl-control-h-xs`/`-sm`), `tree-row-h`, `prop-row-h`, `tree-indent`, `disclosure-target`. In the theme prefs editor, turning such a leaf's auto off (`store.setAuto(path, false)`, "pin it at the value it reads now") stores that text; `themePrefsPins` makes it a pin and `applyTheme` declares `--wzl-button-h: var(--wzl-control-h)` on the theme's root, where the `var()` is substituted once. Every xs and sm Button then takes the md height, and every field inside a tinted panel draws the root's sunken surface instead of the tint-sunk one, although the user changed no value. Pinning at "the value it reads now" should leave rendering unchanged.
- evidence: read (schema.ts tokenLeaf, prefs/tokens.ts tokenTable, prefs/store.ts setAuto doc, stanceCss.ts, hooks.ts `varies` doc)
- severity: medium
- fix: packages/theme/src/prefs/schema.ts, packages/theme/src/prefs/tokens.ts, packages/theme/src/hooks.ts (carry `varies`/element-relative into the manifest so such a hook leaf is not auto-pinnable at its fallback text)
- size: design
- cause: hook fallback text used as a root-level pin value
- confidence: likely

## A color token edited through theme prefs is written back clipped to 8-bit sRGB hex
- where: packages/theme/src/prefs/leaf.ts:10 (hexOf), :23 (tokenLeafKind)
- scenario: a theme (user-defined via `defineTheme`) declares a color as `oklch(0.7 0.3 30)` or another out-of-sRGB-gamut color. `tokenLeafKind` makes it a `color` leaf because `tryParseColor` parses it, but parsing chroma-clips into sRGB (`packages/paint/src/color.ts:264`), so the leaf's default and `auto.value` are the clipped hex. Turning auto off, or editing one axis branch of a scoped leaf so the store pins the others at what they read, writes that hex as a pin, and the token silently loses its wide-gamut color (and in-gamut oklch values lose precision to 8-bit rounding). A color the leaf cannot hold exactly should be edited as a `string`, or compared after round-trip.
- evidence: read
- severity: low
- fix: packages/theme/src/prefs/leaf.ts
- size: function
- cause: lossy color parse accepted as exact
- confidence: likely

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
