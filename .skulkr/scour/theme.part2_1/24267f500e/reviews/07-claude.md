## `tree-indent` hook lists a value no Tree read falls back to, and its description names the wrong twisty
- where: packages/theme/src/hooks/controls.ts:144 (CONTROL_HOOKS, `tree-indent`)
- scenario: `TokenHook.value` is documented (`hooks.ts:24-25`) as the fallback a read carries, the commonest one where `varies` is set. Tree's reads are `var(--wzl-tree-indent, var(--tree-gutter))` (`packages/ui/src/components/Tree/Tree.module.css:43`, gutter = 13px DisclosureMark + `--wzl-space-2`, or `--wzl-tree-fold-size` + `--wzl-space-3` when folded by glyphs) and `var(--wzl-tree-indent, var(--tree-mark))` with guides (`:48`). The hook instead lists `calc(var(--wzl-control-h-xs) + var(--wzl-space-2))`, and `--wzl-control-h-xs` is 22px (18px compact), so it matches none of the reads. The prefs bridge (`prefs/tokens.ts` `tokenTable`) shows this listed value as the theme's unset value of `tree-indent`, so the theme prefs form reports an indent 9px wider than every Tree draws, and pinning the value it shows widens every Tree level by ~9px. The description ("one twisty and one gap") likewise names the twisty as the size it measures, where the CSS uses the 13px fold mark. This differs from the open `varies` ruling in `docs/unruled.md:1369` (which assumes the listed value is one of the reads): here it is none of them.
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/controls.ts
- size: line
- cause: hook value/description out of step with Tree.module.css fallback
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

<!-- done: 1 findings, files read: 12 -->
