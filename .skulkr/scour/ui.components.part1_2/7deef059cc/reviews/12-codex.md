## A canceled form reset still changes checkbox selection
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:96 (Checkbox)
- scenario: Put an unchecked-by-default checkbox in a form whose React onReset prevents default to ask for confirmation. Check the box and press Reset. The native listener on the form updates selection and reports the default before React's delegated handler cancels the event. The selection should survive cancellation.
- evidence: read
- severity: medium
- size: function
- cause: reset committed before event propagation ends
- confidence: sure

## Interface members after a newline lose property highlighting
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Pass `interface Size {\n width: number\n height: number\n}` as TypeScript. The first member is marked as a property and the second stays plain because there is no comma or semicolon. Both members use valid TypeScript syntax and should receive the same styling.
- evidence: read
- severity: low
- size: function
- cause: whitespace discarded before recognizing type member boundaries
- confidence: sure

## A ternary in a case expression makes its body look like an object literal
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:133 (classify)
- scenario: Highlight `switch (n) { case ready ? 1 : 2: { retry: work(); } }` as JavaScript. The ternary colon is recorded as the case delimiter, so the real case body opens as an object and the retry label receives property styling.
- evidence: read
- severity: low
- size: function
- cause: case delimiter detection ignores ternary nesting
- confidence: sure

## Quoted JavaScript object keys lose their property styling
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:44 (installLiteralProperties)
- scenario: Highlight `const headers = { "content-type": "text/plain" };` as JavaScript. The pass removes Prism's literal-property rule and only promotes bare names, so the quoted key receives the same string styling as the value, unlike a bare key in the same object.
- evidence: read
- severity: low
- size: function
- cause: replacement rule only accepts bare names
- confidence: sure

## Modified TypeScript class fields lose property highlighting
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Highlight `class Task { private count: number = 0; static total: number = 0; }` as TypeScript. The fields are class members, but neither is marked as a property because each follows a modifier. Removing the modifiers makes both highlight.
- evidence: read
- severity: low
- size: function
- cause: member boundary check ignores modifier prefixes
- confidence: sure

## A form reset leaves a checkbox group partially reset
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:77 (CheckboxGroup)
- scenario: Put the controlled checkbox group in a form, start with two boxes checked, uncheck both, and reset the form. Each Checkbox reset listener reports its initial checked state synchronously. The group treats each report as a press and builds each next array from the same rendered value, so a parent using a React state setter gets only the last restoration. Both boxes should recover their initial selection together.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx
- size: design
- cause: per-item native resets use one stale selection snapshot
- confidence: sure

## A field label names the color input but can miss the clear button and opacity slider
- where: packages/ui/src/components/ColorField/ColorField.tsx:141 (ColorField)
- scenario: Render a ColorField with alpha and onClear inside a PropertyRow that names it through FieldScope and aria-labelledby rather than a native label. The input receives the row label through useFieldControl, but the adjacent controls derive their names from native labels or an explicit aria-label alone and fall back to “Clear Color” and “Opacity”. In a panel with multiple such fields the auxiliary controls should identify their own field.
- evidence: read
- severity: medium
- size: function
- cause: auxiliary names bypass field semantics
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
packages/ui/src/components/CodeBlock/literalProperties.ts
packages/ui/src/components/ColorField/ClearColor.tsx
packages/ui/src/components/ColorField/ColorChip.tsx
packages/ui/src/components/ColorField/ColorField.module.css
packages/ui/src/components/ColorField/ColorField.stories.tsx
packages/ui/src/components/ColorField/ColorField.tsx

<!-- done: 7 findings, files read: 30 -->
