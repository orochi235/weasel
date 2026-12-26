## A hook’s normalized default can become a pin
- where: packages/theme/src/prefs/pins.ts:75 (themePrefsPins)
- scenario: Pin the displayed default of the built-in canvas cut fill. The color leaf holds the fallback rgba(226, 59, 59, 0.35) as hex. pinOf compares the serialized hex to the original rgba string and exports the pin, although the hook held at its own fallback is supposed to be omitted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback compared before leaf normalization
- confidence: sure

## A split hook retains the shared pin at an explicitly unset option
- where: packages/theme/src/prefs/pins.ts:40 (pinOf)
- scenario: Give the bevel-raised hook a shared shadow and set its light-mode member to its fallback, none. The shared shadow is first installed for light, then the explicit member produces undefined and leaves that shadow in place. Light should emit no pin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted overrides do not replace the shared member
- confidence: sure

## A missing closing parenthesis hangs the stylesheet fallback scan
- where: packages/theme/src/hooks/hookReads.fixture.ts:17 (fallbacksOf)
- scenario: A stylesheet under test ends in an unfinished var(--wzl-field-border, 0 declaration. At end of input css[i] is undefined, so depth never decreases and the test worker spins instead of reporting the malformed read.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded scan
- confidence: sure

## Descendant layout effects on mount read the wrong same-named theme
- where: packages/theme/src/react.tsx:128 (ThemeProvider)
- scenario: Keep a provider with a theme named preview and a token value of 11px mounted, then mount a second provider with the same name and selection and a value of 22px. The early hold gets a nonzero variant and releases it immediately. The new wrapper has no variant attribute, so a child reading the token in its first layout effect sees 11px. The provider applies 22px only after that read.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/applyTheme.ts, packages/theme/src/apply/themeSheet.ts
- size: design
- cause: mount markup cannot match a variant rule
- confidence: sure

## Revealing an Activity lets children measure before their theme is restored
- where: packages/theme/src/react.tsx:141 (ThemeProvider)
- scenario: Put a themed subtree with a child that measures in a layout effect inside an Activity. Hide it and reveal it without changing the theme. Hiding runs the release, which removes the wrapper’s attributes and drops its rule. Insertion effects do not re-run on reveal, and the child’s layout effect runs before the provider’s, so it measures with the inherited theme.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: theme lifetime tied to layout effect visibility
- confidence: sure

## The theme editor drops a 14px button icon override
- where: packages/theme/src/prefs/pins.ts:36 (pinOf)
- scenario: Pin button-icon-size to 14px so small and medium buttons use the same glyph size. The exporter treats 14px as the unset value and emits no pin. Small and extra-small buttons consequently retain their 12px fallback. This hook’s listed value describes only one size.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/tokens.ts, packages/theme/src/hooks/controls.ts
- size: design
- cause: representative fallback doubles as the unset marker
- confidence: sure

## A valid leading-hyphen token produces an unusable preferences schema
- where: packages/theme/src/prefs/tokens.ts:100 (tokenTable)
- scenario: Define a custom token named -brand with a color pin and open a prefs store over that theme. The theme accepts the CSS-safe token name. Grouping takes the text before the first hyphen, producing an empty group key. The prefs leaf traversal rejects the empty key and throws.
- evidence: read
- severity: low
- fix: packages/theme/src/model/tokenGroup.ts, packages/theme/src/prefs/schema.ts
- size: function
- cause: empty token prefix becomes a prefs path segment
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
