## Measuring a generator label consumes the content before drawing
- where: packages/ui/src/components/Button/Button.tsx:224 (domButton.measure)
- scenario: A layout caller supplies a generator yielding “Save” as children, then measures and draws the same state → measure consumes the generator into a local array and reports the width of “Save”, but draw receives the spent generator and paints no text. Both calls should use the same label.
- evidence: read
- severity: medium
- fix: packages/ui/src/nodeText.ts
- size: design
- cause: iterable normalization is local to each pass
- confidence: sure

## The measure adapter drops inline sizing overrides
- where: packages/ui/src/components/Button/Button.tsx:229 (domButton.measure)
- scenario: Measure state with children “Save” and style={{ width: 160, height: 40 }} against an ordinary themed-root environment and unbounded constraints → the returned box is the intrinsic label width plus padding by the theme control height, while draw forwards the style and produces a 160×40 button. The adapter should account for these overrides or exclude them from its supported state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: drawing honors native geometry styles while measurement only reads theme metrics
- confidence: sure

## Icon-only props accept leading and trailing icons that are discarded
- where: packages/ui/src/components/Button/Button.tsx:63 (ButtonIconOnly)
- scenario: A toolbar switches a regular button with leadingIcon={<Icon … />} to iconOnly and supplies aria-label while omitting the old text children → the accepted props render a blank square because the icon-only branch only reads children. The props should either use the supplied icon or reject incompatible icon slots.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: icon-only and regular variants share decoration fields
- confidence: sure

## A full-width link button gets a control-sized horizontal footprint
- where: packages/ui/src/components/Button/Button.module.css:305 (.fullWidth)
- scenario: Set fullWidth on the Link story using its boolean control → the three buttons retain the 100% width rule, so the native button boxes take the paragraph width and interrupt the sentence. The link variant promises sizing by surrounding text with no control box.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: line
- cause: full-width modifier also applies to links
- confidence: likely

## The roving toolbar's arrows move opposite the visual direction in RTL
- where: packages/ui/src/components/Button/Button.native.stories.tsx:41 (rove)
- scenario: Render the toolbar under dir="rtl", focus Center, and press ArrowRight → the flex row places the previous DOM sibling on the right, but the handler focuses the next sibling on the left. The arrow should move to the button on the indicated side.
- evidence: read
- severity: low
- fix:
- size: function
- cause: physical arrow keys are mapped directly to DOM order
- confidence: sure

## Deleting a row by keyboard loses focus in the close-button example
- where: packages/ui/src/components/Button/Button.close.stories.tsx:52 (CloseRemovingRows)
- scenario: Tab to Remove Drop shadow and press Space → React removes the focused button along with its list item and the browser drops focus to the document. The example should leave focus on a remaining remove button or a stable fallback when the list empties.
- evidence: read
- severity: low
- fix:
- size: function
- cause: row deletion removes the active element without a focus handoff
- confidence: sure

## The icon-only control squeezes the story label into an icon slot
- where: packages/ui/src/components/Button/Button.stories.tsx:34 (meta.render)
- scenario: Turn on iconOnly in Solid with its default “Save” label → the default render supplies an accessible name but leaves “Save” as the visual icon. The word overflows its 14px slot instead of the story showing an icon-only button.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the render converts the label into an accessible name without replacing the visual children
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

<!-- done: 7 findings, files read: 11 -->
