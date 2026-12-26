## A hook's explicit fallback leaves its shared override active
- where: packages/theme/src/prefs/pins.ts:40 (pinOf)
- scenario: Give a mode-scoped override hook a shared custom value and set its light member to the hook's fallback. The shared value is installed for light first, then converting the light member returns undefined and leaves that value in place. The hook still uses the shared override in light, where the explicit member should let the theme or CSS fallback answer.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/pins.ts
- size: line
- cause: omitted explicit members do not clear prefilled shared members
- confidence: sure

## Switching a hook to manual at its displayed default can create an override
- where: packages/theme/src/prefs/pins.ts:37 (pinOf)
- scenario: Open prefs for the built-in theme and turn Auto off for titlebar.titlebar-inset without editing its value. Its CSS fallback is "0", the numeric leaf holds 0 in px, and the bridge emits a "0px" pin. The same round trip emits hex pins for unchanged rgba canvas hooks such as canvas-grid. A previously unset hook should stay unset when the manually held value equals its displayed fallback.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/pins.ts, packages/theme/src/prefs/leaf.ts
- size: function
- cause: CSS equality is checked after only the held value is normalized
- confidence: sure

## A second same-name provider initially measures the first provider's theme
- where: packages/theme/src/react.tsx:128 (ThemeProvider)
- scenario: Mount one provider for a theme with probe-gap 11px and then a second provider with the same theme name and axis choices but probe-gap 22px. The second provider's early hold gets a nonzero variant and releases it immediately. Its wrapper initially has no variant, so a descendant's mount layout effect reads 11px under the first provider's rule before the second provider stamps its variant. It should read 22px.
- evidence: read
- severity: medium
- fix: packages/theme/src/react.tsx
- size: design
- cause: first commit cannot identify a nonzero stylesheet variant on the wrapper
- confidence: sure

## A descendant measuring on Activity reveal reads an unthemed wrapper
- where: packages/theme/src/react.tsx:141 (ThemeProvider)
- scenario: Put a provider with a custom spacing token and a child measuring it in a layout effect inside React Activity. Hide and reveal it. Hiding runs layout cleanup, which releases the rule and strips the wrapper's attributes. On reveal the child layout effect runs before the provider reapplies and insertion effects do not replay. The child should measure with the active theme.
- evidence: read
- severity: medium
- fix: packages/theme/src/react.tsx
- size: function
- cause: theme lifetime is tied to layout effect visibility
- confidence: sure

## A partial nested provider reports different token values than its DOM uses
- where: packages/theme/src/react.tsx:47 (themeContextValue)
- scenario: Put a standalone partial theme made with defineTheme({ name: 'inner', extends: null }) inside a light ThemeProvider. Read --wzl-surface through the inner useTheme() and on an inner element. The inner theme never declares that token, so CSS inherits the outer light value. The context fills it from the built-in default dark selection. DOM and canvas consumers under that boundary should get the same value.
- evidence: read
- severity: medium
- fix: packages/theme/src/react.tsx, packages/theme/src/apply/applyTheme.ts
- size: design
- cause: context fallback bypasses the inherited token source
- confidence: sure

## An unfinished stylesheet fallback hangs the hook tests
- where: packages/theme/src/hooks/hookReads.fixture.ts:17 (fallbacksOf)
- scenario: Leave a closing parenthesis out of the last bevel-pressed var() in Button.module.css while editing it. The test helper reads to the end of the file, then increments its index indefinitely because undefined characters cannot close the fallback. The test should finish and identify the broken read.
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/hookReads.fixture.ts
- size: line
- cause: parenthesis scan has no end-of-input check
- confidence: sure

## The preferences bridge cannot pin 14px icons across all Button sizes
- where: packages/theme/src/prefs/pins.ts:37 (pinOf)
- scenario: Set button.button-icon-size to 16 through the theme prefs store, then set it to 14 to shrink every Button icon to 14px. The bridge drops the explicit 14px because it matches the hook's representative fallback. The md icon is 14px, but xs and sm revert to 12px. A manual override of a hook with size-specific fallbacks must be able to use the same value as one of those fallbacks.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/pins.ts, packages/theme/src/prefs/schema.ts
- size: design
- cause: representative fallback doubles as an unset marker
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
