## A disabled standalone MotifFrame leaves its body interactive
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:101 (MotifFrame)
- scenario: Render a standalone frame with `disabled`, a native button as its child and a re-enable button in `actions` → both buttons still accept input. The frame documents that its contents take no input while the heading action stays usable. The render function sets a data attribute and dims the title, then forwards the original children as the body without disabling interaction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disabled state only applied to frame decoration
- confidence: sure

## Edge ink can miss 4.5:1 on saturated tints
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (frame edge ink)
- scenario: Give a 100% plaque an opaque red tint of #de0000 → its OKLCH lightness is about 0.566, so the formula picks black. The fill's WCAG relative luminance is about 0.155, yielding about 4.1:1 with black, while white yields about 5.1:1. A normal-sized plaque title therefore misses the stated 4.5:1 target.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: OKLCH lightness used as a proxy for relative luminance
- confidence: sure

## Adding or removing a named motif registry remounts its entire subtree
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:46 (DefaultMotif)
- scenario: Mount a group containing an uncontrolled input under a DefaultMotif with no named prop. Type into the input, then supply `named={{ alternate: notch() }}` without selecting that motif anywhere → the field loses its value and focus because the return tree switches from a MotifContext provider to a NamedMotifContext provider and React remounts its descendants. An unused registry addition should leave existing frames and their contents mounted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: conditional insertion of a provider above existing children
- confidence: sure

## Edge ink disregards the backdrop of translucent tints
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (frame edge ink)
- scenario: Render a 100% plaque with a CSS tint of `rgb(0 0 0 / 0.1)` on white → the relative color expression takes the tint's uncomposited lightness of zero and inherits its alpha. The resulting translucent white title is barely distinguishable from the light gray painted fill. The contrast decision needs to account for the backdrop and produce opaque ink.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: relative color compares source lightness and carries source alpha
- confidence: sure

## A divider ignores the explicit tint on both its title and its rule
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:8 (divider heading and rule)
- scenario: Draw a default Subpanel with an explicit vivid red tint and no grade, stance or emphasis → the title retains the theme's subtle foreground and the rule retains the default border color. Subpanel documents that its tint colors the title and rule, but the two declarations read slots that the frame's tint selector leaves untouched.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: divider paints from slots that ignore explicit tint
- confidence: sure

## Divider titles refuse to wrap to make room for heading actions
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:19 (divider heading)
- scenario: Place a divider titled “Advanced color management settings” and a Reset button in a 220px sidebar → the heading keeps its unwrapped intrinsic width and the fixed-width actions and gaps extend the row beyond the sidebar. The title has ordinary word break opportunities that would let both fit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: heading flex item has shrink factor zero
- confidence: sure

## A plaque bypasses the panel's configured title weight
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:41 (plaque heading)
- scenario: Set `--wzl-panel-title-weight: 800` and switch a PropertyPanel from sheet to plaque → the title uses the theme's generic bold weight instead of the configured panel weight. The panel resolves its weight to the common title slot, and DefaultMotif documents that a panel retains its title typography when switching motifs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generic bold token bypasses the title-weight slot
- confidence: sure

## Dark plaques nested in light rule frames paint light text on light inputs
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:14 (plaque content)
- scenario: In light mode, place a black plaque with an ordinary text field inside a rule frame → the field takes white foreground from the plaque but still paints its background from the light `--wzl-input-surface` assigned by the outer rule. That inherited variable takes precedence over the dark sunken surface the plaque computes for its controls, making the field text almost invisible.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inherited input surface bypasses the plaque's recolored surface
- confidence: sure

## A rule can draw through a caller-provided wide fold control
- where: packages/ui/src/components/MotifFrame/motifs/rule.module.css:66 (rule next to twisty)
- scenario: Give a wide rule frame a custom transparent 80px-wide Fold button in its `twisty` slot → the absolutely positioned control is measured from the title edge, while the rule pulls back by only the default disclosure target size. Part of the line passes through the button instead of stopping at its box. The same sizing assumption applies when the twisty is on the trailing edge.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/rule.tsx
- size: design
- cause: out-of-flow control clearance based on a fixed token
- confidence: sure

## Files read

packages/ui/src/components/MotifFrame/MotifFrame.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.tsx
packages/ui/src/components/MotifFrame/MotifFrame.tsx
packages/ui/src/components/MotifFrame/index.ts
packages/ui/src/components/MotifFrame/motifs/divider.module.css
packages/ui/src/components/MotifFrame/motifs/divider.tsx
packages/ui/src/components/MotifFrame/motifs/index.ts
packages/ui/src/components/MotifFrame/motifs/notch.module.css
packages/ui/src/components/MotifFrame/motifs/notch.tsx
packages/ui/src/components/MotifFrame/motifs/plaque.module.css
packages/ui/src/components/MotifFrame/motifs/plaque.tsx
packages/ui/src/components/MotifFrame/motifs/rule.module.css

<!-- done: 9 findings, files read: 13 -->
