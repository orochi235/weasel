## CodeBlock's added `literal-property` rule paints a switch's `default:` (and any statement label) as an object key
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:30 (module-level grammar patch)
- scenario: `code` containing a `switch` with `default:` on its own line (`  default:\n    return x;`). The pattern `((?:^|[,{])[ \t]*)ident(?=\s*:)` with the `m` flag matches at any line start, so `default` is tokenized `literal-property` (aliased `property`) before `keyword` runs, and draws in `--wzl-code-property` instead of `--wzl-code-keyword`. Same for labels (`outer:`). The comment says the rule exists to stop `default:` reading as a keyword in object literals; it now misreads it in the much commoner switch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CodeBlock/CodeBlock.tsx
- size: line
- cause: line-start anchor makes no object-literal context check
- confidence: sure

## `language="css"` renders unhighlighted: prism-react-renderer 2's bundled Prism carries no CSS grammar
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:7 (CodeLanguage), :55 (CodeText)
- scenario: `<CodeBlock code={css} language="css" />` (ButtonLabView passes exactly this, and the story offers it). prism-react-renderer ^2 vendors markup/jsx/tsx/js-extras/markdown/json/etc. but not `css`, so `Prism.languages.css` is undefined and Highlight returns every token as `plain`: the block shows in one color though the type advertises `css` as a highlighted language.
- evidence: read (package.json pins ^2.4.1; no node_modules to confirm the bundled list)
- severity: low
- fix: packages/ui/src/components/CodeBlock/CodeBlock.tsx
- size: function
- cause: type lists a language the bundled highlighter lacks
- confidence: likely

## A ColorChip unmounted mid-pick leaves the consumer's `onInput` preview applied with no `onChange` or `onCancel`
- where: packages/ui/src/components/ColorField/ColorChip.tsx:47 (ColorChip)
- scenario: a picker is open and has sent `onInput` ticks (consumer previews them on the scene); the chip unmounts before the picker's `change` or blur (selection changes by keyboard shortcut, the panel re-keys). The draft lives only in `held`/state; there is no unmount commit or cancel, so the previewed color stays on the target and nothing commits or reverts it. Should either commit or call `onCancel` on unmount when a draft is held.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: no teardown path for an open draft
- confidence: likely

## Inside a `Field`, CheckboxGroup's every box also takes the field's description and `aria-invalid`
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:46, packages/ui/src/components/Checkbox/Checkbox.tsx:80 (useFieldControl)
- scenario: `<Field label="Overlays" description="Shown on canvas" error="…"><CheckboxGroup items={…} /></Field>`. The group div takes the field's name, description and invalid state, and each inner `Checkbox` also calls `useFieldControl` (labeled by its own text, but `described`/`aria-invalid` come from the field regardless), so every box is announced with the group's description and error and marked invalid, on top of the group. The group should own the field's semantics and its boxes should not re-read them.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx, packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: nested controls each consume the same FieldContext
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
