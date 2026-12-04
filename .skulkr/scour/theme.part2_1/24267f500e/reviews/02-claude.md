# Findings: theme.part2_1

No defect survived checking. Checked and cleared:

- Hook fallbacks in `hooks/*.ts` against their stylesheet reads (`check:token-reads` holds non-`varies` hooks; spot-checked
  `dialog-top`/`dialog-left` caps, `button-*` by size, `params-label-*`, `tree-*`, `titlebar-*`, `cut-*`, `select-border`):
  descriptions match the CSS.
- The prefs schema showing a `varies` hook's listed value as its unset value is already open in `docs/unruled.md`
  (audit round 56), so not reported.
- `resolveStanceSlots` (`panel.ts`) matches the generated CSS lookup order, nested and tint-falls-back-to-surface included
  (`PropertyPanel.stance.css:51-60`).
- `inherited.module.css` restates every `--wzl-accent*` token the manifest declares.
- `prefs/leaf.ts`, `prefs/pins.ts`, `prefs/schema.ts`: unit handling, bare-zero lengths, scope folding, the `axis` group
  rename and own-key writes all hold for the inputs a theme produces.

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

<!-- done: 0 findings, files read: 12 -->
