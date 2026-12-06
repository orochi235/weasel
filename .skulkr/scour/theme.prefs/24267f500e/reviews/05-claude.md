# Findings: theme.part2_1

## `--wzl-tree-indent`'s declared value is a fallback no read of it carries
- where: packages/theme/src/hooks/controls.ts:158 (CONTROL_HOOKS, `tree-indent`)
- scenario: `TokenHook.value` is "the fallback every read of it carries — the value in force when nothing sets it" (hooks.ts:24). The hook declares `calc(var(--wzl-control-h-xs) + var(--wzl-space-2))`, but Tree.module.css reads it only as `var(--wzl-tree-indent, var(--tree-gutter))` (line 43) and `var(--wzl-tree-indent, var(--tree-mark))` (line 48), where `--tree-mark` is 13px (or `--wzl-tree-fold-size`, 16px, when folding by glyphs) and `--tree-gutter` is the mark plus `--wzl-space-2` (or `--wzl-space-3`). So the manifest, and the theme prefs schema built from it (`tokenTable` puts a hook's `defaultValue` in every selection's CSS, prefs/tokens.ts:95), show an unset Tree's indent as control-h-xs + space-2, a value no Tree draws. A user in a theme prefs editor sees that as the auto value, and pinning it (or a value read off it) widens every Tree level instead of keeping the current indent. It should declare the commonest real fallback, `calc(13px + var(--wzl-space-2))` (the twisty case), as `varies` already allows.
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/controls.ts, packages/theme/src/generated/manifest.ts (regenerated)
- size: line
- cause: hook value diverged from component fallback
- confidence: sure

## A `duration` (or `number`) token whose first value is a bare `0` gets a unitless leaf, and editing it writes invalid CSS
- where: packages/theme/src/prefs/leaf.ts:28 (tokenLeafKind)
- scenario: only `dimension` takes its unit from the first value that is not a bare zero; every other numeric type takes `read[0]?.unit`. A theme whose `motion-fast` is `0` (a no-motion theme writing it without a unit, as `0` is the natural spelling) gets `{ kind: 'number' }` with no suffix; the user sets 90 and `cssOfPref` writes `90`, which is not a valid `<time>`, so the transition declaration using `--wzl-motion-fast` is dropped. And a duration that is `0` at its first selection and `120ms` at another reads unit `''`, fails the every-check, and degrades to a `string` leaf, where `0ms`/`120ms` would have been a number in ms. The bare-zero rule should apply to every unit-bearing type (at least `duration`), choosing the unit from the first non-bare-zero value and defaulting `duration` to `ms`.
- evidence: read
- severity: low
- size: line
- cause: bare-zero unit rule applied to dimension only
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
