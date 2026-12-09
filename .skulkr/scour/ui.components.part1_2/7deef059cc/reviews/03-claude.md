# Findings: ui.components.part1_2

## A programmatic Callout (`open` / `triggerRef` / `anchorRect`) inside a dialog closes the dialog from its close button
- where: packages/ui/src/components/Callout/useEscapeDismissal.ts:36 (useEscapeDismissal), packages/ui/src/components/Callout/Callout.tsx:198 (CalloutDialog)
- scenario: a `<Callout open onOpenChange anchorRect={…}>` rendered inside a kit Dialog. `ContainedModal.tsx:141` provides `OverlayTriggerStateContext`, and so does React Aria's own modal or popover under a `DialogTrigger`. `useEscapeDismissal` reads that outer context as if the callout were composed under a `CalloutTrigger`, wraps it as `watched`, and provides it again around the callout's Popover. The close button's `close()` then resolves to `trigger?.close()`, or to RACDialog's `close` when `modal` is set. Pressing the callout's close button closes the enclosing dialog as well as calling `onOpenChange(false)` and `onDismiss`. The comment at Callout.tsx:163 says `close()` is a no-op in these modes. That holds only when nothing outside the callout provides that context. Expected: only the callout closes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Callout/Callout.tsx, packages/ui/src/components/Callout/useEscapeDismissal.ts
- size: function
- cause: "composed mode" detected by inherited context rather than by the absence of `open`/`triggerRef`/`anchorRect`
- confidence: likely

## CheckboxGroup lets every box take the surrounding Field's description and error, as well as the group
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:61 (CheckboxGroup)
- scenario: `<Field label="Overlays" description="Shown while editing" error="Pick one"><CheckboxGroup items={…}/></Field>`. The group takes the field's name, `aria-describedby` and invalid state through `useFieldControl` (line 47). The group renders no `<FieldScope value={null}>` around its items, so each `Checkbox` also calls `useFieldControl`. Each one gets the field's `aria-describedby` and `aria-invalid`, and each one, being labeled, claims `null` for the field label's target. A screen reader announces the description and error once for the group and again on every box, and every box reads as invalid. `fieldSemantics.tsx:35` says a control made of several fields sets `null` around them so that none of them takes what was meant for the whole. CheckboxGroup doesn't.
- evidence: read
- severity: low
- size: line
- cause: missing `FieldScope value={null}` around the items
- confidence: sure

## ColorChip unmounted mid-pick sends neither `onChange` nor `onCancel` after its `onInput` ticks
- where: packages/ui/src/components/ColorField/ColorChip.tsx:46 (ColorChip)
- scenario: the user opens the picker and drags (`onInput` fires, and a paint editor previews the color live). Before the picker closes, the chip unmounts, for example because the canvas selection changed and the property row went away. The commit runs only from the native `change` (usePickerClose) or from React `onBlur`, and neither fires on unmount, so `held.current` is dropped. The consumer has seen ticks with no closing call: the preview stays applied but is never committed (no recent-color record, no undo step), and it is never reverted through `onCancel`. Expected: unmounting with a pick open settles the pick, by committing or by canceling.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: no unmount path for an open draft
- confidence: likely

## CodeBlock offers `language="css"`, which the bundled Prism may not include
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:6 (CodeLanguage), packages/ui/src/components/CodeBlock/CodeBlock.stories.tsx:19
- scenario: `<CodeBlock language="css" code=".a { color: red }"/>`. The lockfile pins prism-react-renderer 2.4.1. As I recall (not checked against its source), its bundled grammars are markup, jsx, tsx, swift, kotlin, objectivec, js-extras, reason, rust, graphql, yaml, go, cpp, markdown, python and json, with no css. `Highlight` falls back to plain text for an unknown language, so the block renders uncolored while the type and the story's picker both offer `'css'`. Expected: either css highlights, which means registering `prismjs/components/prism-css` on the bundled `Prism`, or `'css'` is dropped from `CodeLanguage`.
- evidence: read (lockfile version); the bundled-language list is from memory
- severity: low
- fix: packages/ui/src/components/CodeBlock/CodeBlock.tsx, packages/ui/src/components/CodeBlock/CodeBlock.stories.tsx
- size: line
- cause: language union not matched to the bundled grammars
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

<!-- done: 4 findings, files read: 27 -->
