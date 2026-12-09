# Findings: ui.components.part1_2

## Callout under CalloutTrigger drops its own `onOpenChange` on Escape and outside-click closes, but fires it on the close button
- where: packages/ui/src/components/Callout/Callout.tsx:133 (Callout, Popover onOpenChange wrapper) and :166 (close button onClose)
- scenario: `<CalloutTrigger><Pressable>…</Pressable><Callout onOpenChange={f}>…</Callout></CalloutTrigger>`. In composed mode RAC's Popover closes through the trigger's state (as `useEscapeDismissal.ts:34` notes) and never calls the Popover's `onOpenChange`, so `f` is never called on Escape or an outside click. The close button calls `onOpenChange?.(false)` itself, so `f(false)` does fire on that path. A consumer that tracks open state through `Callout`'s `onOpenChange` sees only one of the three ways to close. Either every close should report through the `watched` state's `close`, or none should.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Callout/Callout.tsx, packages/ui/src/components/Callout/useEscapeDismissal.ts
- size: function
- cause: open-change report wired per close path
- confidence: likely

## A modal Callout with a `title` names its popover from the heading but its alertdialog from the consumer's `aria-label`/`aria-labelledby`
- where: packages/ui/src/components/Callout/Callout.tsx:117 (popoverAriaLabelledby), :147–149
- scenario: `<Callout modal title="Delete?" aria-label="Confirm deletion">`. The outer popover gets `aria-labelledby={titleId}`, and since it also gets `aria-label`, labelledby wins and the popover is named "Delete?". The inner `RACDialog` gets `aria-label="Confirm deletion"` and no labelledby, so it is named "Confirm deletion". A consumer's `aria-labelledby` is overridden on the popover in the same way. That gives one modal two different accessible names. The popover should take the same label the dialog uses: the consumer's label first, the title only when no label is given.
- evidence: read
- severity: low
- size: line
- cause: label precedence decided twice
- confidence: likely

## ColorChip unmounted mid-pick reports neither `onChange` nor `onCancel` after `onInput` previewed ticks
- where: packages/ui/src/components/ColorField/ColorChip.tsx:47 (ColorChip; draft held in `held`, commit only on picker change or blur)
- scenario: a paint editor previews through `onInput` while the native picker is open. The panel holding the chip then unmounts before the picker's closing `change` or a blur reaches the chip (a selection change, or the panel closing). `usePickerClose`'s effect cleanup removes the listener, and React doesn't deliver blur to an unmounted node. The pick is neither committed nor canceled, so the consumer's previewed color stays applied with no undo step and no revert. On unmount, a non-null `held.current` should be committed or canceled.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: no teardown for in-flight draft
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
packages/ui/src/components/ColorField/ColorChip.tsx
packages/ui/src/components/ColorField/ColorField.module.css
packages/ui/src/components/ColorField/ColorField.stories.tsx

<!-- done: 3 findings, files read: 27 -->
