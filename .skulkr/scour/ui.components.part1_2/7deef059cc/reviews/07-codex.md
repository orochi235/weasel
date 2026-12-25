## Native form reset leaves Checkbox selection state stale
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:81 (Checkbox)
- scenario: Put a named Checkbox with defaultSelected false in a form, check it, then use the form's reset button. The browser resets the input without a change event, leaving the component's selection true. A subsequent render reapplies true and reverses the reset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx
- size: function
- cause: native reset bypasses React selection state
- confidence: sure

## A held required checkbox can block form submission
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:102 (Checkbox)
- scenario: Render an unchecked Checkbox with required and readOnly in a form. The checkbox refuses edits but still participates in native constraint validation, so submit is blocked by an error the user cannot resolve. The same happens with disabled plus a disabledReason because that hold uses aria-disabled, while disabled without a reason removes the checkbox from validation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx
- size: line
- cause: required survives a hold that leaves the native input enabled
- confidence: sure

## Making a color field editable again can leave the picker writing into a closed edit
- where: packages/ui/src/components/ColorField/ColorChip.tsx:71 (ColorChip)
- scenario: Start a pick, make the field read-only while the input retains focus, then re-enable it before a blur or native change event arrives. The hold cancels the active edit, but pick.current still holds it. The next pick reuses that closed edit, so its input and commit are ignored until a close clears the ref.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: canceled edit retained in pick ref
- confidence: sure

## Closing a color picker can overwrite a newer controlled color
- where: packages/ui/src/components/ColorField/ColorChip.tsx:58 (ColorChip)
- scenario: While a pick is open after an RGB preview, update the controlled value from an external edit, then close the picker without another tick. The shared edit recognizes the newer value during synchronization, but close explicitly commits the cached RGB and overwrites the newer value. ColorField also keeps drawing the cached RGB while the pick is open.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx, packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: picker draft bypasses shared edit reconciliation
- confidence: sure

## Adding or removing the clear action remounts the native color input
- where: packages/ui/src/components/ColorField/ColorField.tsx:152 (ColorField)
- scenario: A caller enables clearing after a color becomes an explicit override by changing onClear from undefined to a callback. The swatch moves under a new parent, so its native input remounts and loses focus. If the caller exposes the clear action when the first picker preview creates the override, the remount also ends the active pick.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: conditional wrapper changes input ancestry
- confidence: sure

## The object-key highlighter colors ordinary TypeScript parameters as properties
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:34 (CodeText grammar setup)
- scenario: Highlight TypeScript source such as function move(x: number, y: number) {}. The comma before y satisfies the literal-property pattern, so y receives property coloring despite being a parameter. Moving x onto a new line also makes it match the line-start arm.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CodeBlock/CodeBlock.tsx
- size: function
- cause: property heuristic accepts commas and line starts outside object literals
- confidence: sure

## Clipping the color chip hides its outer keyboard focus ring
- where: packages/ui/src/components/ColorField/ColorField.module.css:29 (ColorField focus styles)
- scenario: Tab to the swatch. The one-pixel outer shadow is clipped by the tightly fitting chip wrapper. In forced colors the shadow is also suppressed, and the authored focus border can be mapped to the same system border as the unfocused swatch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorField.module.css
- size: line
- cause: focus styling painted outside an overflow-hidden wrapper
- confidence: likely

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
