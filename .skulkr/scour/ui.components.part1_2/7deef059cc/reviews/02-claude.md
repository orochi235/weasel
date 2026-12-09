# Findings: ui.components.part1_2

## CheckboxGroup lets every item take the description and error of the Field around it, duplicating the group's
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:50 (CheckboxGroup)
- scenario: `<Field label="Overlays" description="Drawn over the canvas." error="Pick one"><CheckboxGroup items={…} /></Field>` (the usage CheckboxGroup's `aria-label` doc invites). The group calls `useFieldControl` and takes the field's id, `aria-labelledby`, `aria-describedby` and `aria-invalid`. Nothing resets the field scope around the items, so each `Checkbox`/`Switch` inside also calls `useFieldControl` (Checkbox.tsx:80, Switch.tsx:67) and is labeled by its own text, but `describedBy(field.describedBy, …)` and `field.invalid` still apply to it. Every box gets `aria-describedby` pointing at the field's description and error, so a screen reader reads them again on each box after the group already read them. Every checkbox also gets `aria-invalid="true"` and draws the danger border (`box.module.css` `[aria-invalid='true']`). In addition, each labeled box claims `null`, so the Field's `<label>` turns into a `<span>`. `FieldScope`'s doc says how a control made of several parts should do this: "a control made of several fields sets `null` around them, so that none of them takes the name meant for the whole".
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx
- size: line
- cause: items not wrapped in `<FieldScope value={null}>`
- confidence: sure

## CodeLanguage offers `'css'`, which the bundled highlighter has no grammar for, so CSS renders unhighlighted
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:7 (CodeLanguage)
- scenario: `<CodeBlock code={css} language="css" />`, as `Button/lab/ButtonLabView.tsx:62` does and as the CodeBlock story's `language` select offers. prism-react-renderer 2.4.1 (package-lock) bundles only markup, jsx, tsx, swift, kotlin, objectivec, js-extras, reason, rust, graphql, yaml, go, cpp, markdown, python, json and the grammars those require. None of them requires `prism-css`, and nothing in `packages/` registers one. With `Prism.languages.css` undefined, `Highlight` falls back to plain tokens, so the block shows no color while the type promises a highlighted language.
- evidence: read (bundled-language list recalled from prism-react-renderer v2; node_modules absent here)
- severity: low
- fix: packages/ui/src/components/CodeBlock/CodeBlock.tsx, packages/ui/src/components/CodeBlock/CodeBlock.stories.tsx
- size: function
- cause: union lists a grammar the bundle lacks
- confidence: likely

## Callout treats a `false`/`null` title or footer as present, drawing empty chrome and naming the dialog after an empty heading
- where: packages/ui/src/components/Callout/CalloutBody.tsx:21 (CalloutBody); packages/ui/src/components/Callout/Callout.tsx:113,155 (popoverAriaLabelledby, titleId)
- scenario: `footer={canUndo && <Button>Undo</Button>}` with `canUndo` false passes `false`. `footer !== undefined` is true, so an empty `<footer>` renders and its padding (`0 space-6 space-5`) adds a blank band under the body. Likewise `title={heading ?? null}`, or `title={show && 'Saved'}`, renders an empty `<header>` with its top padding and an empty `Heading`. The dialog's name then points at that empty heading: non-modal via `labelledby = titleId` when no `aria-label` is given, and modal via `popoverAriaLabelledby = titleId`, which overrides the consumer's `aria-label` on the popover. Field.tsx already has `shows(slot)` for exactly this test.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Callout/Callout.tsx, packages/ui/src/components/Callout/CalloutBody.tsx
- size: function
- cause: `!== undefined` used as "has content" for ReactNode
- confidence: sure

## Checkbox counts a `false`/`null` child as its own label, so inside a Field it loses the field's name
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:80,111 (Checkbox)
- scenario: `<Field label="Snap to grid"><Checkbox>{compact ? null : 'Snap'}</Checkbox></Field>` with `compact` true. `labeled: children !== undefined` is true, so `useFieldControl` treats the box as named. It drops the field's id and `aria-labelledby` and claims `null` for the label target. The `<span className={s.label}>` renders empty. Result: an `<input type=checkbox>` with no accessible name, and a Field label that no longer points at it. `shows(children)` from fieldSemantics is the existing test for "draws a label".
- evidence: read
- severity: low
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx
- size: line
- cause: `!== undefined` used as "draws a label"
- confidence: sure

## Callout's own `onOpenChange` fires under CalloutTrigger only for the close button, never for Escape or an outside click
- where: packages/ui/src/components/Callout/Callout.tsx:127,163 (Callout)
- scenario: `<CalloutTrigger><Pressable>…</Pressable><Callout onOpenChange={log}>…</Callout></CalloutTrigger>`. In composed mode React Aria's Popover runs on the trigger's context state and never calls its own `onOpenChange` (useEscapeDismissal.ts:35 says as much). Escape and outside clicks close the callout and `log` never hears it. The close button's handler calls `onOpenChange?.(false)` by hand, so `log(false)` arrives for that path only. The prop answers "did it close" two ways depending on how it closed.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Callout/Callout.tsx, packages/ui/src/components/Callout/useEscapeDismissal.ts
- size: function
- cause: onOpenChange relayed on one close path only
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

<!-- done: 5 findings, files read: 27 -->
