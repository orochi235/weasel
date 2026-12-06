## `tree-indent` hook's manifest value matches no read of it, so the prefs schema shows a 22px indent the Tree never draws
- where: packages/theme/src/hooks/controls.ts:173 (CONTROL_HOOKS, `tree-indent`)
- scenario: `TokenHook.value` is documented (hooks.ts:24) as "the fallback every read of it carries … where `varies` is set, the commonest one". The value is `calc(var(--wzl-control-h-xs) + var(--wzl-space-2))` = 18px + 4px = 22px. Tree.module.css reads it as `var(--wzl-tree-indent, var(--tree-gutter))` (13px + space-2 = 17px; 16px + space-3 under `data-fold='leading'`) and `var(--wzl-tree-indent, var(--tree-mark))` under guides (13px). No read falls back to the hook's value. `tokenTable` (prefs/tokens.ts:95) uses the manifest value as the hook's CSS at every selection, so `themePrefsSchema` gives the `tree.tree-indent` leaf a default and `auto.value` of 22px. A theme editor shows 22px as what the theme resolves, while an untouched Tree draws 17px. Pinning the shown value changes the indent the user believed they kept.
- evidence: read (hooks.ts:24-29, Tree.module.css:10-11, 19-20, 43, 48; themes.ts control-h-xs 18px, space-2 4px)
- severity: low
- fix: packages/theme/src/hooks/controls.ts (value `calc(13px + var(--wzl-space-2))`, or route the Tree's gutter through the hook's value)
- size: line
- cause: hook value drifted from the stylesheet's fallback
- confidence: sure

## `tokenLeafKind` takes a non-length numeric token's unit from its first value, so a bare `0` first turns the whole token into a string leaf
- where: packages/theme/src/prefs/leaf.ts:26 (tokenLeafKind)
- scenario: For types other than `dimension` the unit is `read[0]?.unit`. Take a `number` token such as a stance `tint-mix` whose value is `0` at the first axis selection and `22%` at the others. `unit` is `''`, `22%` fails `r.unit === unit`, and the bare-zero allowance is off because `unit === ''`. The leaf becomes `{ kind: 'string' }`. With the axis values the other way round (`22%` first, `0` later), the same set of values gives a `number` leaf in `%`, because the allowance applies once `unit` is `'%'`. So the editor a token gets depends on the order of the axis's values, not on what the values are. The `dimension` branch on the same line already avoids this by skipping bare zeros when it picks the unit.
- evidence: read (cssNumber.ts NUMBER regex; tokens.ts enumerates selections in axis order)
- severity: low
- size: line
- cause: unit picked from read[0] instead of the first non-bare-zero value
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
