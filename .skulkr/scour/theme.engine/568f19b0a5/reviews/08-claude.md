## A non-default theme's axis defaults block loses to the default theme's `:root` on the root element
- where: packages/theme/src/engine/emit/css.ts:135 (defaultsBlock)
- scenario: `<html data-wzl-theme="x">` with no axis attributes (hand-written or server-rendered markup; `applyTheme` itself stamps every axis), where `x` is not the default and changes a mode-varying token such as `surface`. The rules matching `<html>` are the default theme's `:root { --wzl-surface: … }` at specificity (0,1,0) and x's `:where([data-wzl-theme='x']) { --wzl-surface: … }` at (0,0,0). No `[data-wzl-theme='x'][data-wzl-mode=…]` block matches, so `:root` wins and the page shows the default theme's value for every axis-varying token x changes. Tokens that vary by no axis go into x's invariant block, which avoids this with an explicit `:root[data-wzl-theme='x']` (the comment at css.ts:260 explains why). The axis-varying tokens get no such guard, so one theme stamp renders half in x and half in the default theme. On any element below the root this works, because a declaration beats an inherited value.
- evidence: read (traced specificity against the emitted shape in e.tokens.css)
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: line
- cause: `:where()` zero specificity vs `:root` on the same element
- confidence: likely

## Files read
packages/theme/src/engine/axisIssues.ts
packages/theme/src/engine/bake.ts
packages/theme/src/engine/color/generate.ts
packages/theme/src/engine/color/hueNames.ts
packages/theme/src/engine/color/hueSearch.ts
packages/theme/src/engine/color/oklch.ts
packages/theme/src/engine/color/paletteStats.ts
packages/theme/src/engine/color/placement.ts
packages/theme/src/engine/definition.fixture.ts
packages/theme/src/engine/deps.ts
packages/theme/src/engine/derive.ts
packages/theme/src/engine/emit/css.ts
packages/theme/src/engine/emit/dtcg.ts
packages/theme/src/engine/emit/e.tokens.css
packages/theme/src/engine/emit/manifest.ts
packages/theme/src/engine/emit/themes.ts
packages/theme/src/engine/emit/tokens.ts
packages/theme/src/engine/entries.ts
packages/theme/src/engine/merge.ts
packages/theme/src/engine/pinValues.ts
packages/theme/src/engine/ramps.ts
packages/theme/src/engine/references.ts
packages/theme/src/engine/ruleShape.ts
packages/theme/src/engine/safeNames.ts
packages/theme/src/engine/scales.ts
packages/theme/src/engine/semantics.ts
packages/theme/src/engine/steps.ts
packages/theme/src/engine/tokenSink.ts
packages/theme/src/engine/types.ts

<!-- done: 1 findings, files read: 29 -->
