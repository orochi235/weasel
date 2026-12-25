## Uncontrolled checkboxes do not reset with their form
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:82 (Checkbox)
- scenario: Put a named Checkbox with defaultSelected=false in a form, check it, and press a native reset button. The reset does not reset the component's selection state, so the checkbox cannot reliably return to its initial value and the next render reasserts the checked state.
- evidence: read
- severity: medium
- size: function
- cause: React-controlled native input without form reset integration
- confidence: sure

## Hover hides an invalid checkbox's error border
- where: packages/ui/src/components/Checkbox/box.module.css:23
- scenario: Hover an enabled Checkbox rendered with invalid=true. The hover selector's extra specificity makes the border use the muted hover token instead of the danger token, hiding the error cue while the user interacts with it.
- evidence: read
- severity: low
- size: line
- cause: generic hover rule outranks the invalid rule
- confidence: sure

## CheckboxGroup ignores the refill option
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:51 (CheckboxGroup)
- scenario: Render two enabled items with value=['a'] and refill=true. Click the selected item, or sweep it off with sweep enabled. The group reports an empty selection because the click uses the plain model and the sweeper receives no refill setting. The declared option requires the enabled items to turn back on.
- evidence: read
- severity: medium
- size: function
- cause: shared selection option omitted from both interaction paths
- confidence: sure

## CodeBlock highlights statement labels as object properties
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:34 (Prism literal-property rule)
- scenario: Display valid JavaScript containing `retry: { if (!ready) break retry; run(); }` at the beginning of a line. The start-of-line branch matches retry and paints it as a property. The exclusion only handles labels followed by for, while, or do.
- evidence: read
- severity: low
- size: function
- cause: token rule confuses statement labels with object keys
- confidence: sure

## Code's Looks story can render both columns plain
- where: packages/ui/src/components/Code/Code.stories.tsx:29 (Looks)
- scenario: Choose plain in the story's variant control. Both columns become plain because the first inherits args.variant and only the second pins its variant. The side-by-side example loses the subtle rendering for every look.
- evidence: read
- severity: low
- size: line
- cause: comparison column inherits the global variant control
- confidence: sure

## ColorField overrides the name supplied by an external label
- where: packages/ui/src/components/ColorField/ColorField.tsx:126 (ColorField)
- scenario: Use the documented id prop with a `<label htmlFor="fill">Fill</label>` and omit aria-label. The label activates the swatch, but assistive technology announces “Color” because the injected aria-label takes precedence over the associated label. Two externally labeled swatches then have the same announced name.
- evidence: read
- severity: medium
- size: function
- cause: unconditional fallback ARIA name outranks native labeling
- confidence: sure

## A pending ColorField pick masks a replacement color
- where: packages/ui/src/components/ColorField/ColorField.tsx:89 (ColorField)
- scenario: In a live-preview field, move the native picker from red to green, then let the owner replace value with blue while the picker is still open, such as when the color arrives from synchronized settings. The chip still receives green from picked, so the edit cannot see the owner's write. Closing without another adjustment commits green over blue. The owner's replacement should reach the editor and supersede the old draft.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: design
- cause: parent draft masks controlled value and picker close commits the last event unconditionally
- confidence: sure

## Files read

packages/ui/src/components/Callout/Callout.tsx
packages/ui/src/components/Callout/CalloutBody.tsx
packages/ui/src/components/Callout/index.ts
packages/ui/src/components/Callout/useEscapeDismissal.ts
packages/ui/src/components/Caret.tsx
packages/ui/src/components/Checkbox/Checkbox.module.css
packages/ui/src/components/Checkbox/Checkbox.stories.tsx
packages/ui/src/components/Checkbox/Checkbox.tsx
packages/ui/src/components/Checkbox/box.module.css
packages/ui/src/components/Checkbox/index.ts
packages/ui/src/components/CheckboxGroup/CheckboxGroup.module.css
packages/ui/src/components/CheckboxGroup/CheckboxGroup.stories.tsx
packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx
packages/ui/src/components/CheckboxGroup/index.ts
packages/ui/src/components/Code/Code.module.css
packages/ui/src/components/Code/Code.stories.module.css
packages/ui/src/components/Code/Code.stories.tsx
packages/ui/src/components/Code/Code.tsx
packages/ui/src/components/Code/index.ts
packages/ui/src/components/Code/variantIcons.ts
packages/ui/src/components/CodeBlock/CodeBlock.module.css
packages/ui/src/components/CodeBlock/CodeBlock.stories.tsx
packages/ui/src/components/CodeBlock/CodeBlock.tsx
packages/ui/src/components/CodeBlock/index.ts
packages/ui/src/components/ColorField/ClearColor.tsx
packages/ui/src/components/ColorField/ColorChip.tsx
packages/ui/src/components/ColorField/ColorField.module.css
packages/ui/src/components/ColorField/ColorField.stories.tsx
packages/ui/src/components/ColorField/ColorField.tsx

<!-- done: 7 findings, files read: 29 -->
