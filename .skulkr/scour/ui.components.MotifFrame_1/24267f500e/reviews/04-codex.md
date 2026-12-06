## Adding or removing named motif defaults remounts the provider’s children

- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:46 (DefaultMotif)
- scenario: Render a form under DefaultMotif with no named map, type into an uncontrolled field, then supply a named map after the theme loads. DefaultMotif switches its top-level provider type, so React unmounts the form and discards its input. Updating the motif defaults should preserve the mounted form.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: conditional provider changes the subtree’s identity
- confidence: sure

## A disabled standalone frame leaves its body controls enabled

- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:106 (MotifFrame)
- scenario: Render a disabled MotifFrame with a native input in its children and an inline checkbox to re-enable it. Tab reaches both controls and the body input still accepts edits. The documented disabled state should block input in the body while keeping the inline checkbox usable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disabled only sets a data attribute and dims the title
- confidence: sure

## The edge ink becomes low-contrast gray around the black–white threshold

- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (--_edge-ink)
- scenario: Give a plaque a fully opaque tint of oklch(0.5635 0 0) and the default 100% mix. The title ink becomes oklch(0.5 0 0), about 1.31:1 against the fill. Selecting white at that lightness would give about 4.59:1.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clamped linear interpolation passes through gray
- confidence: sure

## The divider drops a caller’s tint from the title and rule

- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:8 (.title)
- scenario: Render a default Subpanel with tint set to a vivid blue. Its descendants can pick up the new accent, but the heading text and line keep their untinted colors. Subpanel documents tint as coloring its title and rule.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: divider reads title and border slots with no tint override
- confidence: sure

## A long divider heading pushes its actions outside a narrow frame

- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:19 (.heading)
- scenario: Render a divider in a 240 px inspector with a multiword heading wider than 240 px at its natural width and a reset action. The heading has flex-shrink: 0 and takes its unwrapped width, collapsing the line and pushing the reset action past the inspector edge. The title has spaces where it could wrap to preserve room for the button.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: non-shrinking heading uses its content width as flex basis
- confidence: likely

## A wide custom rule twisty overlaps the rule beside the title

- where: packages/ui/src/components/MotifFrame/motifs/rule.module.css:66 (.title:has(> .mid > .twisty:not([data-end])) > hr:first-child)
- scenario: Pass a text button labeled “Show settings” as a start twisty in a wide rule frame. The button hangs to the left of the title, but the line only reserves the theme’s disclosure target width, so it runs through the portion of the button beyond that width. The line should stop at the rendered control.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: out-of-flow control is reserved at a fixed assumed width
- confidence: sure

## An untitled rule frame does not reserve height for its twisty

- where: packages/ui/src/components/MotifFrame/motifs/rule.module.css:78 (.twisty)
- scenario: Render a rule frame with a 24 px twisty, no title or inline content, and a body with an interactive first row. Only the 1 px rules set the heading’s height. The twisty is centered on that line and extends into the body despite the 4 px default heading margin, where it can cover the first row’s input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/rule.tsx
- size: function
- cause: the only heading control is removed from flow
- confidence: sure

## A mid-gray plaque gives its sunken inputs low-contrast text

- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:24 (.content)
- scenario: Place a PropertyField text input in a plaque tinted oklch(0.57 0 0) under the default theme without an input-surface override. The field uses black plaque ink over a sunken surface at lightness 0.51, yielding about 3.65:1 even though the same ink clears 4.5:1 on the plaque itself.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the input surface darkens without recomputing its foreground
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

<!-- done: 8 findings, files read: 13 -->
