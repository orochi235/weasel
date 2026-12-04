## `--wzl-button-gloss` is described as the sheen's opacity, but it only scales the theme's `--wzl-gloss`, so setting it shows no sheen under the default theme
- where: packages/theme/src/hooks/controls.ts:74 (CONTROL_HOOKS, `button-gloss`)
- scenario: a consumer reads "Opacity of the specular sheen over a Button's upper half. 0 for a flat face." and sets `--wzl-button-gloss: 1` (or 0.6) on a container under the built-in theme. Button.module.css:94 computes `opacity: calc(var(--wzl-button-gloss, 1) * var(--wzl-gloss))`, and tokens.css declares `--wzl-gloss: 0`, so the sheen stays invisible whatever the hook holds. The description should say it is a multiplier on the theme's `--wzl-gloss` (the sheen shows only where the theme's gloss is above 0).
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/controls.ts (description; manifest regenerates)
- size: line
- cause: hook description omits the `--wzl-gloss` factor
- confidence: sure

## `--wzl-bevel-pressed` says a Button that stays down falls back to `--btn-relief-pressed`, but that state draws a different inset
- where: packages/theme/src/hooks/frame.ts:62 (FRAME_HOOKS, `bevel-pressed`)
- scenario: the description says unset, "a Button draws its own inset (--btn-relief-pressed)" both when held down and when it stays down. Only the held-down rules (Button.module.css:169, :224) fall back to `--btn-relief-pressed`; a Button that stays down (`.pressed`, Button.module.css:296) falls back to `inset 0 1px 2px rgb(0 0 0 / 18%)`, and a toolbar's button to `none`. A theme author matching the unset look from the description restates the wrong shadow for toggled buttons.
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/frame.ts (description)
- size: line
- cause: description names one of two fallbacks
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
