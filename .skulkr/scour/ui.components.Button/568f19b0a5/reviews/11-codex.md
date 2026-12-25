## Hovering a graded ghost toggle replaces its held bevel
- where: packages/ui/src/components/Button/Button.module.css:257 (graded ghost hover rule)
- scenario: Hover a ghost toolbar button with grade="danger" and pressed={true} → its pressed fill remains but its inset pressed bevel changes to the grade outline because the hover rule outranks the held rule. The button should retain its held treatment, as the adjacent ghost background rule already ensures.
- evidence: read
- severity: low
- size: line
- cause: held exclusion applies only to the hover background
- confidence: sure

## Link buttons run their icons directly into their labels
- where: packages/ui/src/components/Button/Button.module.css:267 (link variant)
- scenario: Render an inline link Button labeled "Next" with a trailing chevron, or set the WithIcons story's variant control to link. The link switches away from flex layout, so the inherited gap stops applying. The adjacent icon and label slots have no inline spacing, whereas a Button with an icon normally keeps the icon clear of its text.
- evidence: read
- severity: low
- size: line
- cause: inline variant relies on a flex gap
- confidence: sure

## Measurement ignores per-button sizing overrides that drawing applies
- where: packages/ui/src/components/Button/Button.tsx:229 (domButton.measure)
- scenario: Measure a button with a normal label and a caller style setting the documented per-instance token --wzl-button-h to 40px, using createDomMeasureEnv on the themed root as documented. Measurement reads the root's control height, while draw applies the local 40px token to the actual button. A caller laying out another control from the measured bounds uses the wrong height.
- evidence: read
- severity: medium
- size: design
- cause: draw merges local styles while measure resolves only the environment
- confidence: sure

## Measuring a generator label consumes it before drawing
- where: packages/ui/src/components/Button/Button.tsx:224 (domButton.measure)
- scenario: Use a generator that yields the text and emphasis spans of a button label as the state's React children. Measure and then draw that same state. Measurement materializes the generator into a local array, but draw still gets the original exhausted generator. The measured label occupies space and the drawn button has no label.
- evidence: read
- severity: low
- size: design
- cause: single-use children normalized only within each pass
- confidence: sure

## The icon-only story control blanks labels in custom renderers
- where: packages/ui/src/components/Button/Button.stories.tsx:85 (Link.render)
- scenario: Toggle iconOnly in the Link story. Its custom renderer bypasses the meta renderer that supplies aria-label, and passes hard-coded text as icon children. The text now renders in an icon-sized slot, where it overflows, and the button has no explicit accessible label as required by the icon-only API. The same control can affect other custom renderers that spread args and substitute their own text.
- evidence: read
- severity: low
- size: function
- cause: custom renderers bypass icon-only argument handling
- confidence: sure

## Files read

packages/ui/src/components/Button/Button.close.stories.module.css
packages/ui/src/components/Button/Button.close.stories.tsx
packages/ui/src/components/Button/Button.module.css
packages/ui/src/components/Button/Button.native.stories.module.css
packages/ui/src/components/Button/Button.native.stories.tsx
packages/ui/src/components/Button/Button.stories.module.css
packages/ui/src/components/Button/Button.stories.tsx
packages/ui/src/components/Button/Button.tsx
packages/ui/src/components/Button/closeButtonProps.tsx
packages/ui/src/components/Button/index.ts
packages/ui/src/components/Button/variantIcons.ts

<!-- done: 5 findings, files read: 11 -->
