## Highlights have near-white text on a bright turquoise fill in light mode
- where: packages/theme/src/highlight.module.css:13 (.highlight)
- scenario: Highlight a current item under the built-in light theme. The fill resolves to #3ee1cb and the text to #f5f5f6, yielding about 1.5:1 contrast. The highlighted label should remain readable.
- evidence: read
- severity: medium
- size: design
- cause: inverse foreground is unrelated to the secondary fill
- confidence: sure

## A scoped hook set to its fallback retains an existing shared override
- where: packages/theme/src/prefs/pins.ts:42 (pinOf)
- scenario: In the documented prefs workflow, store a shared red field border, then set the light branch to the exact field-border fallback. The conversion first fills both mode branches with red, then skips writing the light member because it matches unset. The form shows the fallback for light but the light theme still pins red.
- evidence: read
- severity: medium
- size: line
- cause: omitted explicit member does not erase shared member
- confidence: sure

## The first layout measurement under a provider can see the other variant
- where: packages/theme/src/react.tsx:129 (ThemeProvider)
- scenario: Mount a second provider with the same theme name and selection as an existing provider but different pins. Its first descendant layout effect measures before the wrapper receives data-wzl-variant. The insertion effect releases the new variant and the wrapper temporarily matches the existing provider's CSS, even though its context already exposes the new tokens.
- evidence: read
- severity: medium
- size: design
- cause: initial JSX lacks the variant used by the held rule
- confidence: sure

## Turning Auto off on a color hook pins its fallback
- where: packages/theme/src/prefs/pins.ts:37 (pinOf)
- scenario: Turn Auto off for the built-in canvas-rotate-band without changing its value. The color leaf holds the fallback as hex, but pinOf compares that hex to the hook's raw rgba(26, 19, 13, 0.12) string, so it emits a pin with quantized alpha. The bridge promises to omit a hook held at its own fallback. The same comparison misses numeric hooks whose bare zero becomes 0px.
- evidence: read
- severity: low
- size: line
- cause: compares serialized leaf values with unnormalized fallbacks
- confidence: sure

## An unclosed var() hangs the hook fallback tests
- where: packages/theme/src/hooks/hookReads.fixture.ts:17 (fallbacksOf)
- scenario: Remove the closing parenthesis of the button bevel var() in a stylesheet inspected by frame.test.ts. Once scanning reaches the end of the stylesheet, css[i] is undefined forever and depth never decreases. The check should report the malformed fallback so the test can fail.
- evidence: read
- severity: low
- size: line
- cause: parenthesis scan has no end-of-input condition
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
<!-- done: 5 findings, files read: 22 -->
