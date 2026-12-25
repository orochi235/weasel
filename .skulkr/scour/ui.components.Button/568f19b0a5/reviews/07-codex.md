## Measuring a generator label consumes the label before draw
- where: packages/ui/src/components/Button/Button.tsx:224 (domButton.measure)
- scenario: Set children to a generator yielding "Save", then measure and draw the same state. Measure gets the text and advances the generator to completion. Draw normalizes the exhausted generator to an empty array, so the measured label is missing from the button and its accessible name.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: design
- cause: normalized children are local to measure
- confidence: sure

## Empty iterable labels reserve a gap
- where: packages/ui/src/components/Button/Button.tsx:181 (buttonFaceOf)
- scenario: Call buttonFaceOf with a leading icon and children supplied as an empty Set after filtering available label fragments. It produces a label of '' and buttonParts reserves a gap beside the icon. With an empty array of the same fragments there is no label or gap. Button and domButton already normalize the Set to an array, so the public face helper disagrees with them.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: function
- cause: visibility check handles arrays but not other iterables
- confidence: sure

## Text icons can spill out of the fixed icon slot
- where: packages/ui/src/components/Button/Button.module.css:322 (.iconSlot)
- scenario: Use an ordinary text glyph such as "⌘K" as leadingIcon on a medium button. React renders the text as an anonymous flex item, so the direct-element size limits miss it. Its width can exceed the 14px slot and encroach into the gap and label while measurement still reserves exactly 14px.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.module.css
- size: line
- cause: child size limits exclude anonymous flex items
- confidence: sure

## Full width has no effect on a link button
- where: packages/ui/src/components/Button/Button.module.css:305 (.fullWidth)
- scenario: Select link and fullWidth together in the Button controls, or pass both props in JSX. The link stays display:inline, so width:100% cannot fill the row. The Button API exposes fullWidth for this variant without an exception, although the link treatment explicitly requires inline sizing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx, packages/ui/src/components/Button/Button.stories.tsx
- size: design
- cause: inline variant accepts a boxed sizing option
- confidence: sure

## The icon-only story control turns full labels into clipped square content
- where: packages/ui/src/components/Button/Button.stories.tsx:33 (meta.render)
- scenario: Enable iconOnly on Solid with the default "Save" label. The renderer supplies an accessible name but also leaves "Save" as the icon content. The fixed icon slot and square button cannot fit the word, so the story shows clipped text instead of an icon.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.stories.tsx
- size: line
- cause: story reuses label text as the icon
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
