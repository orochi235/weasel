## The switch-row story keeps Text mixed after the user sets it
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.stories.tsx:40 (SwitchRow.render)
- scenario: Activate the mixed Text control. The story saves the new selection but still includes Text in its fixed mixedValues list, so the control still renders as mixed. A user setting the control should see the mixed state resolve.
- evidence: read
- severity: low
- size: function
- cause: mixed state is hard-coded independently of edits
- confidence: sure

## A checked invalid checkbox loses its error border in forced colors
- where: packages/ui/src/components/Checkbox/box.module.css:71
- scenario: Turn on system forced colors and display a required agreement checkbox marked invalid by a Field. Once it is checked, its border takes the same Highlight color as every valid checked checkbox, despite aria-invalid remaining true.
- evidence: read
- severity: low
- size: line
- cause: forced-colors selection rule overrides the invalid border
- confidence: sure

## A comment before an object’s first default key breaks property highlighting
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:41 (literal-property rule)
- scenario: Highlight a TypeScript object written as an opening brace, a newline with a comment explaining the fallback, then `default: true`. The general property rule excludes default and the special rule requires only whitespace after the opening brace or comma, so default is colored as a keyword. Removing the comment makes the same key render as a property.
- evidence: read
- severity: low
- size: function
- cause: property context matching skips whitespace only
- confidence: sure

## The close button cannot close a standalone uncontrolled callout
- where: packages/ui/src/components/Callout/Callout.tsx:169 (Callout)
- scenario: Render a non-modal callout with an anchorRect and defaultOpen. The default close button is present. Activating it has no trigger state to close and only calls optional consumer callbacks, so the local popover stays open. Escape can close that same popover through its own state.
- evidence: read
- severity: medium
- size: design
- cause: close button cannot reach standalone popover state
- confidence: sure

## A form reset leaves an uncontrolled Checkbox’s React state checked
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:83 (Checkbox)
- scenario: Put a named Checkbox with defaultSelected false in a form, check it, then use a native reset button. The browser restores the input’s initial checkedness without dispatching the change handler. The component still holds true, so a later parent render can check the box again and change what the form submits.
- evidence: read
- severity: medium
- size: function
- cause: native reset and component-owned checked state are unsynchronized
- confidence: sure

## A canceled color edit can block the next pick
- where: packages/ui/src/components/ColorField/ColorChip.tsx:71 (ColorChip)
- scenario: During a picker preview, set readOnly with a reason and then clear it while the input still has focus and before a native change or blur. The hold cancels the edit and rolls back the preview, but pick.current still points to the closed edit. The next input is sent to that closed edit and ignored, and closing cannot commit the new color.
- evidence: read
- severity: medium
- size: function
- cause: picker session ref survives edit cancellation
- confidence: sure

## ColorField overrides its documented external label
- where: packages/ui/src/components/ColorField/ColorField.tsx:126 (ColorField)
- scenario: Render a label with htmlFor="fill" and text "Fill color", then a ColorField with id="fill" as documented. The label can activate the input, but assistive technology announces the fallback "Color" because the supplied aria-label takes precedence over the associated HTML label. Multiple fields labeled this way all speak the same name.
- evidence: read
- severity: medium
- size: line
- cause: unconditional fallback aria-label masks native label association
- confidence: sure

## The Mixed color story cannot resolve after a pick
- where: packages/ui/src/components/ColorField/ColorField.stories.tsx:32 (Mixed)
- scenario: Pick a color in the Mixed story. Its no-op commit and fixed mixed prop leave the chip checkered and the opacity slider disabled, so the example cannot demonstrate the transition its description promises.
- evidence: read
- severity: low
- size: function
- cause: story never writes committed selection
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

<!-- done: 8 findings, files read: 29 -->
