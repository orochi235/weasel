# Findings: theme.part2_1

## `tree-indent` hook lists a fallback no Tree read carries, so the prefs schema and hook docs show the wrong default
- where: packages/theme/src/hooks/controls.ts:160 (CONTROL_HOOKS, `tree-indent`)
- scenario: Tree.module.css reads `var(--wzl-tree-indent, var(--tree-gutter))` (`.group`, gutter = `--tree-mark` 13px + `--wzl-space-2`, or 16px + `--wzl-space-3` with leading fold) and `var(--wzl-tree-indent, var(--tree-mark))` under `[data-guides]`. The hook's `value` is `calc(var(--wzl-control-h-xs) + var(--wzl-space-2))`, i.e. 22px + gap at the default density (18px + gap at compact). `TokenHook.value` is documented as "the fallback every read of it carries … where `varies` is set, the commonest one", and it is none of them. `tokenTable` (prefs/tokens.ts:95) takes a hook's `defaultValue` as its CSS, so `themePrefsSchema` gives the `tree.tree-indent` leaf that calc as its default/auto value. A user who takes the leaf off auto, or edits next to it, pins ~26px where the tree actually draws ~17px, and every tree in the app jumps. The description is also wrong for the guides case: "one twisty and one gap" applies only without guides; with guides the indent is one mark and no gap.
- evidence: read (packages/ui/src/components/Tree/Tree.module.css:10-11,18-20,43,48; generated/tokens.css `--wzl-control-h-xs: 22px`)
- severity: medium
- fix: packages/theme/src/hooks/controls.ts (value to the gutter the default read carries, e.g. `calc(13px + var(--wzl-space-2))`, or make Tree's `--tree-mark` derive from what the hook names), and the generated manifest
- size: line
- cause: hook value drifted from the CSS fallback; `varies` exempts it from check-token-reads' drift check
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
