## Hover overrides the invalid checkbox border
- where: packages/ui/src/components/Checkbox/box.module.css:23 (checkbox hover rule)
- scenario: Hover an enabled Checkbox with invalid set → the muted hover border wins over the danger border because the hover selector has higher specificity. The box should retain its invalid appearance under the pointer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hover selector specificity
- confidence: sure

## Native form reset leaves uncontrolled checkbox state selected
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:83 (Checkbox)
- scenario: Render a named Checkbox with defaultSelected false inside a form, check it, then use a reset button → reset does not restore the component's stored selection. A later render still supplies true to the input, so reset cannot reliably restore the initial unchecked state or its associated form value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local selection state ignores form reset
- confidence: sure

## The Code Looks story can render both comparison columns as plain
- where: packages/ui/src/components/Code/Code.stories.tsx:29 (Looks)
- scenario: Select plain in the story's exposed variant control → both columns render plain, removing the subtle versus plain comparison. The first column should explicitly retain the subtle variant just as the second retains plain.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only one comparison column pins its variant
- confidence: sure

## A canceled color edit can swallow the next pick
- where: packages/ui/src/components/ColorField/ColorChip.tsx:71 (ColorChip)
- scenario: Preview a color, make the field read-only during the pick, then re-enable it before a native change or blur clears the ref → useControlEdits cancels the edit when read-only starts, but pick.current still points to that closed edit. The next input goes to the closed edit and is ignored until a close or blur clears the ref. The first pick after re-enabling should open a fresh edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pick lifetime outlasts canceled edit
- confidence: sure

## ColorField overrides the external label its id supports
- where: packages/ui/src/components/ColorField/ColorField.tsx:126 (ColorField)
- scenario: Render a label with htmlFor="fill" and text "Fill", and a ColorField with id="fill" and no aria-label → the swatch is announced as "Color" because the fallback aria-label takes precedence over the associated native label. It should take its accessible name from the supplied label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback aria-label masks native label
- confidence: sure

## Finishing a color pick can overwrite a replacement color
- where: packages/ui/src/components/ColorField/ColorChip.tsx:58 (ColorChip)
- scenario: Preview a color, then replace the controlled value via undo or an external update before the picker closes → the edit controller notices the new value, but close explicitly commits the previously previewed RGB from done.rgb and overwrites the replacement. Closing without another input should respect the replacement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: cached pick bypasses current edit value and masks owner updates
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

<!-- done: 6 findings, files read: 29 -->
