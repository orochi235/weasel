## A scoped hook's fallback cannot override a shared pin
- where: packages/theme/src/prefs/pins.ts:42 (pinOf)
- scenario: Build a schema over a theme that pins dialog-max-width only in dark mode, so its prefs leaf is scoped by mode and light still takes the 900px CSS fallback. Store a scope with a shared width of 720 and an explicit light member of 900. The shared pass writes 720px for light, then the explicit member produces no pin and leaves that entry intact. Light still gets 720px instead of allowing the Dialog CSS to supply its fallback.
- evidence: read
- severity: medium
- size: line
- cause: omitted member leaves shared entry
- confidence: sure

## Pinning an unchanged canvas color creates an override
- where: packages/theme/src/prefs/pins.ts:75 (themePrefsPins)
- scenario: Open a prefs store for weaselTheme and turn Auto off on canvas.canvas-rotate-band without editing it. The color leaf holds #1a130d1f, but the unset comparison uses rgba(26, 19, 13, 0.12). The prefs bridge emits a custom property with rounded alpha even though the hook was held at its displayed fallback and should supply no pin.
- evidence: read
- severity: low
- size: line
- cause: compares normalized preference against raw CSS
- confidence: sure

## A descendant can measure the wrong theme on first mount under a reused theme name
- where: packages/theme/src/react.tsx:128 (ThemeProvider)
- scenario: Mount a provider for a theme with probe-gap 11px, then mount an independent provider with the same theme name and selection but probe-gap 22px. Its insertion effect obtains a nonzero variant and releases it, while the newly committed wrapper has no variant attribute. A descendant reading the property in its first layout effect gets 11px. The provider assigns the correct variant only in its own later layout effect.
- evidence: read
- severity: medium
- size: design
- cause: mount-time rule cannot stamp the variant on the wrapper
- confidence: sure

## A descendant can measure unthemed CSS on first mount in a shadow root or popout
- where: packages/theme/src/react.tsx:127 (ThemeProvider)
- scenario: Portal a provider with probe-gap 22px into a shadow root or another window, then read that custom property in a child's first layout effect. The early stylesheet is in the ambient document and cannot match the wrapper in its actual root. The child reads an inherited or empty value before the provider's layout effect installs the rule in the right root.
- evidence: read
- severity: medium
- size: design
- cause: early rule uses the ambient document
- confidence: sure

## An unresolved alias in a CSS text field crashes the theme preferences form
- where: packages/theme/src/prefs/pins.ts:113 (themePrefsValues)
- scenario: In ThemePrefs, enter a whole-token alias with a misspelled name such as {accent-bsae} into an editable text token. The store accepts the string and the app then calls themePrefsValues during render. The bridge tries to resolve the pinned theme immediately, throws for the missing reference and prevents rendering the form that would let the user correct the value.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemePrefs.tsx
- size: design
- cause: unchecked text edits are resolved during render
- confidence: sure

## Revealing a React Activity leaves descendant layout effects without the provider's theme
- where: packages/theme/src/react.tsx:141 (ThemeProvider)
- scenario: Mount a themed subtree inside a visible React Activity, then hide and reveal it. Hiding runs the provider's layout cleanup, stripping its theme attributes and releasing the rule. Revealing reruns the child's layout effect before the provider's layout effect reapplies it, and the insertion effect does not rerun on reveal. A child that measures on reveal reads its surroundings' CSS.
- evidence: read
- severity: medium
- size: function
- cause: theme release is tied to layout effect cleanup
- confidence: sure

## The label-alignment hook claims to style surfaces that never read it
- where: packages/theme/src/hooks/panels.ts:20 (PANEL_HOOKS)
- scenario: Set --wzl-params-label-align to end on a Prefs rail to align its row labels as documented. Prefs never reads the property, so its labels stay at their existing alignment while a PropertyPanel row honors it. SelectionPanel and ControlPanel stylesheets likewise have no read of this hook.
- evidence: read
- severity: low
- size: line
- cause: documented hook coverage exceeds its CSS reads
- confidence: sure

## The theme gate rejects a solid color spelled as a CSS token reference
- where: packages/theme/src/testing/themeGate.ts:67 (gateFailures)
- scenario: Define a theme over weaselTheme with an fg pin of var(--wzl-fg-on-accent). In each mode a browser resolves the reference to a solid color that the gate should measure against the surfaces. resolveOwnTokens preserves CSS var() references and the gate hands that text to tryParseColor, so it reports that fg is not a solid color without measuring the actual color.
- evidence: read
- severity: low
- size: function
- cause: contrast check parses CSS before following custom properties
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

<!-- done: 8 findings, files read: 22 -->
