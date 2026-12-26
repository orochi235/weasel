## An unset hook arm retains the shared pin
- where: packages/theme/src/prefs/pins.ts:40 (pinOf)
- scenario: A theme declares button-radius as a mode-scoped CSS text pin only in light mode. Its pref is then set to 6px shared and an explicit empty string in dark to take each button's own radius. The shared arm populates dark with 6px, then the explicit arm returns undefined and leaves that entry in place. Dark still pins 6px instead of taking the CSS fallback.
- evidence: read
- severity: medium
- size: function
- cause: omitted explicit arm leaves a prefilled shared entry
- confidence: sure

## ThemeProvider's first layout measurements miss a same-name theme variant
- where: packages/theme/src/react.tsx:129 (ThemeProvider)
- scenario: Mount a provider with a custom 11px probe token, then mount a sibling with the same theme name and selection and a 22px probe token. The sibling's insertion effect gets a nonzero variant and immediately releases it, and its wrapper has no variant attribute. A child's first layout effect reads the first provider's 11px rule. The sibling's own layout effect stamps the variant and applies 22px after the measurement.
- evidence: read
- severity: medium
- size: design
- cause: early rule hold cannot stamp the wrapper's variant
- confidence: sure

## Explicitly setting bevel-pressed to none leaves buttons beveled
- where: packages/theme/src/prefs/pins.ts:75 (themePrefsPins)
- scenario: In the theme prefs editor, turn off Auto for bevel.bevel-pressed and enter none to remove pressed button shadows. The bridge drops this explicit value because the hook's representative default is none. Button then takes its own pressed shadow fallback, and a classic theme with a bevel-pressed pin keeps its inherited pin.
- evidence: read
- severity: medium
- size: function
- cause: representative fallback also serves as the unset sentinel
- confidence: sure

## A mistyped alias can prevent the theme prefs editor from reopening
- where: packages/theme/src/prefs/pins.ts:113 (themePrefsValues)
- scenario: Enter `{button-surfac}` in the theme editor's string field for button.button-surface. The store persists the string, then themePrefsValues resolves every token before producing the form values. The dangling alias throws and prevents the form from rendering, including on reload from the same storage, so the user cannot correct the field in the editor.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemePrefs.tsx
- size: design
- cause: stored edits enter strict theme resolution before validation or recovery
- confidence: sure

## A malformed fallback in a CSS comment hangs the hook tests
- where: packages/theme/src/hooks/hookReads.fixture.ts:17 (fallbacksOf)
- scenario: While editing Button.module.css, leave a valid CSS comment at EOF such as `/* Try var(--wzl-bevel-pressed, none later */`. The existing frame hook test matches the var opener in that comment. Its scan reads beyond EOF indefinitely because depth never reaches zero. The comment should contribute no fallback and the test should complete.
- evidence: read
- severity: low
- size: function
- cause: raw-text scan recognizes comments and has no end-of-input check
- confidence: sure

## Showing a hidden ThemeProvider leaves child layout measurements unthemed
- where: packages/theme/src/react.tsx:141 (ThemeProvider)
- scenario: Put the provider from react.browser.test.tsx inside a React Activity boundary, hide it, then show it. Hiding runs layout cleanup and removes the theme attributes and rule. Showing runs descendant layout effects before the provider reapplies its theme, with no insertion effect rerun for the visibility change alone. A child measuring the custom probe gap on reveal reads an empty value instead of 11px.
- evidence: read
- severity: medium
- size: function
- cause: layout effect cleanup releases styling on Activity hide
- confidence: sure

## A dangling theme reference aborts the gate's failure report
- where: packages/theme/src/testing/themeGate.ts:62 (gateFailures)
- scenario: Extend the existing gate test's failuresOf helper with a dark-only fg pin of `{fg-dakr}`. The typed definition reaches the gate, but derive throws on that reference and the gate never returns the failures it promises to collect across selections. The report should identify the affected selection and continue checking the others.
- evidence: read
- severity: low
- size: function
- cause: strict derivation and resolution errors escape the per-selection report
- confidence: sure

## Files read
packages/theme/src/highlight.module.css
packages/theme/src/hooks.ts
packages/theme/src/hooks/canvas.ts
packages/theme/src/hooks/controls.ts
packages/theme/src/hooks/frame.ts
packages/theme/src/hooks/hookReads.fixture.ts
packages/theme/src/hooks/panels.ts
packages/theme/src/index.ts
packages/theme/src/inherited.module.css
packages/theme/src/numeric.module.css
packages/theme/src/pbt.fixture.ts
packages/theme/src/prefs.ts
packages/theme/src/prefs/leaf.ts
packages/theme/src/prefs/pins.ts
packages/theme/src/prefs/schema.ts
packages/theme/src/prefs/tokens.ts
packages/theme/src/react.tsx
packages/theme/src/sizer.module.css
packages/theme/src/testing/computedColor.ts
packages/theme/src/testing/themeGate.ts
packages/theme/src/themes/platinum.ts
packages/theme/src/themes/win9x.ts
<!-- done: 7 findings, files read: 22 -->
