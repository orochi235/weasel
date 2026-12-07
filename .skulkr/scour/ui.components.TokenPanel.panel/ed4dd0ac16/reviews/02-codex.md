## Shadow inference omits valid CSS lengths
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:140 (isShadow)
- scenario: Infer the type of `0 1lh 2lh #000` or `0 1PX 2PX #000`. Both are valid shadows, but the length matcher accepts only lowercase px, rem and em plus bare numbers, so these values fall through to string instead of shadow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete case-sensitive length matcher
- confidence: sure

## Disabled panels block the section folding their props promise
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:248 (Section)
- scenario: Render the panel with disabled=true or inside a Disabled scope, then click the Color disclosure. Disclosure reads that same scope and removes its click handler, so the section stays open. TokenPanelProps expressly keeps folding available while held.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disclosure inherits the editing hold
- confidence: sure

## Generated groups lose their rule controls when their values are CSS expressions
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:65 (itemsOf)
- scenario: Give a generated spacing group steps whose values are `calc(2 * var(--space-unit))` and `calc(4 * var(--space-unit))`, plus scales and onScaleChange. Both values bypass scale grouping because splitUnit returns null. Only text rows render, with no way to edit the configured base or rule.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: scale membership depends on parsing the display value
- confidence: sure

## One generated scale can refit against substituted values for steps in other sections
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:321 (HeldTokenPanel)
- scenario: A caller uses categorize to show the small and large steps of group spacing in different sections and configures both steps in one scale. Each section draws a rule editor for spacing. Switching either editor to step fits against its local step plus the base substituted for the other step, although the other step's actual value is present in the panel. Both editors dispatch the result for the same group.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: generator refit receives only section-local tokens
- confidence: sure

## Untouched tie values can be committed as rounded overrides
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:25 (shownAlike)
- scenario: Focus and blur a dimension of `1.23495rem`. The Intl-formatted text is 1.235 at four decimals, while the original binary number's toFixed(4) is 1.2349. When NumberField commits its displayed value, shownAlike reports a difference and the panel can write a new override without any typing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: equality uses a different rounding algorithm from display
- confidence: sure

## Switching to factors can round existing nonzero steps to zero
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:61 (refitScale)
- scenario: Switch an additive scale with base 0.00001 and amounts [0.00001, 0.00101] to factors after its base was set to 100 and its steps pinned to those amounts. Both amount/base values round to zero, so a consumer regenerating from the returned rule gets two zero steps. The rule should preserve the existing steps when the factor representation can express them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: quantization tied to display precision
- confidence: sure

## Browser-supported wide-gamut colors can lose their picker
- where: packages/ui/src/components/TokenPanel/color.ts:30 (rgbaOf)
- scenario: Edit `color(display-p3 0.8 0.2 0.1)` in a browser whose canvas serializes it in display-p3. The direct parser rejects that space and serializing it supplies no representation the parser understands. The row shows only a static chip and lacks the picker, although the browser can convert the color into sRGB for it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas serialization is assumed to convert color spaces
- confidence: likely

## Picking a new hue can make a faint color fully transparent
- where: packages/ui/src/components/TokenPanel/color.ts:44 (keepAlpha)
- scenario: Pick green over `rgba(255, 0, 0, 0.001)`. The source has positive alpha, but rounding 0.001 to an 8-bit channel writes `#00ff0000`, losing all opacity. The pick should retain the source's alpha.
- evidence: read
- severity: low
- fix:
- size: line
- cause: positive alpha rounds down to zero in hex
- confidence: sure

## Shadow inference rejects inset before a trailing color
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:144 (isShadow)
- scenario: Infer the type of `0 1px 3px inset black`. CSS permits inset between the length group and the color. The parser only strips an inset at either edge, so it counts inset and black as two unexpected parts and files the token under Other.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inset placement restricted to layer edges
- confidence: sure

## The currentColor picker shows the detached canvas default
- where: packages/ui/src/components/TokenPanel/color.ts:10 (serialized)
- scenario: Edit a color token set to `currentColor` in a white-text theme. The detached canvas resolves currentColor to its default black. TokenControl uses that result for the picker, so the editor shows black while the family swatch paints the inherited white.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/TokenControl.tsx
- size: function
- cause: context-dependent color resolved on a detached element
- confidence: likely

## Files read

packages/ui/src/components/TokenPanel/TokenPanel.stories.module.css
packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx
packages/ui/src/components/TokenPanel/TokenPanel.tsx
packages/ui/src/components/TokenPanel/color.ts
packages/ui/src/components/TokenPanel/index.ts
packages/ui/src/components/TokenPanel/parts.tsx
packages/ui/src/components/TokenPanel/tokenTypes.ts

<!-- done: 10 findings, files read: 7 -->
