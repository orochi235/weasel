## A canceled form reset still changes checkbox selection
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:96 (Checkbox)
- scenario: Check a box whose initial selection was false, then press Reset on a form with a React `onReset` that calls `preventDefault()`. The checkbox's native listener runs on the form before React's delegated bubble handler, so it clears the checkbox and calls `onChange(false)` even though the form owner cancels the reset. The selection and callback should be left alone.
- evidence: read
- severity: medium
- size: function
- cause: checks cancellation before reset propagation finishes
- confidence: sure

## Returning a callout to trigger control emits a spurious open notification
- where: packages/ui/src/components/Callout/useEscapeDismissal.ts:65 (useTriggerOpenChange)
- scenario: Start with a closed trigger-controlled callout, pin it open with `open={true}`, and open the trigger while the callout is pinned. Remove the prop in a later render while the trigger stays open. Neither the callout's visibility nor the trigger state changes in that render, yet the hook calls `onOpenChange(true)` by comparing the trigger with the last value seen before pinning.
- evidence: read
- severity: low
- size: function
- cause: the trigger observation baseline survives detachment
- confidence: sure

## Canceling a checkbox sweep in another document leaves its click guard armed
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:53 (CheckboxGroup)
- scenario: Render the group into a same-origin iframe with a React portal, start a sweep, press Escape while the pointer is still down, and release in the iframe. The guard listens for release and subsequent presses on the parent document, so the iframe's later pointer clicks keep getting refused. The guard should follow the document that owns the group.
- evidence: read
- severity: low
- size: line
- cause: the group omits its root ref when creating the guard
- confidence: sure

## An object key named `case` loses its property coloring
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:137 (classify)
- scenario: Highlight `const labels = { case: 'Open', default: 'Closed' };` as TypeScript. Prism's `case` keyword goes down the switch-label branch before the object-key branch, so the object key stays a keyword while `default` is colored as a property.
- evidence: read
- severity: low
- size: function
- cause: switch-case recognition ignores the surrounding bracket kind
- confidence: sure

## Labels inside switch default blocks are colored as object keys
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:133 (classify)
- scenario: Highlight `switch (x) { default: { retry: while (ready) break retry; } }`. The classifier recognizes `case` colons and statement labels, but skips the `default` colon after the switch's opening brace. Its following brace opens an object in the classifier, which reclassifies the `retry` statement label as a property.
- evidence: read
- severity: low
- size: function
- cause: default clauses do not register their statement colon
- confidence: sure

## A ternary in a switch case causes statement labels to be colored as properties
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:133 (classify)
- scenario: Highlight `switch (x) { case flag ? a : b: { retry: while (ready) break retry; } }`. The ternary colon consumes the pending case at the same bracket depth, so the brace after the actual case colon is treated as an object and `retry` is colored as a property.
- evidence: read
- severity: low
- size: function
- cause: case colon recognition tracks brackets but omits conditional expressions
- confidence: sure

## Newline-separated TypeScript members lose their property coloring
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Highlight `interface Size {\n  width: number\n  height: number\n}`. Both member declarations are valid TypeScript. Only `width` is assigned a property token because newlines are discarded and the member recognizer requires a comma or semicolon after the first member.
- evidence: read
- severity: low
- size: function
- cause: separator detection only considers explicit punctuation
- confidence: sure

## Labels inside typed function bodies are colored as object keys
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:161 (openedBy)
- scenario: Highlight `function run(): void { retry: while (ready) break retry; }` as TypeScript. The brace after `void` is inferred to open an object, so `retry` is colored as a property even though it labels a loop. The same function with its return annotation omitted gets a block and leaves the label alone.
- evidence: read
- severity: low
- size: function
- cause: brace classification sees the preceding token without the function header
- confidence: sure

## A wrapping label picks up the color field's clear button name
- where: packages/ui/src/components/ColorField/ColorField.tsx:158 (ColorField)
- scenario: Render `<label>Fill <ColorField value="#112233" onChange={save} onClear={clear} /></label>` with no explicit ARIA label. The component computes the clean name `Fill` for the clear button, then leaves the color input to the browser's wrapping-label name calculation. The wrapping label also contains the span named `Clear Fill`, so its text alternative can include that action name in the input's name. The input should use the field's clean name.
- evidence: read
- severity: medium
- size: line
- cause: the clean native label text is used for auxiliary controls only
- confidence: likely

## The checkerboard swatch stays undimmed when a mixed color field is disabled
- where: packages/ui/src/components/ColorField/ColorField.module.css:44 (mixed and unset swatch overlay)
- scenario: Disable a mixed or unset color field. Its native input gets the disabled opacity and filter, but the opaque checkerboard replacing the swatch is drawn by the parent chip's pseudo-element and stays at full strength. The visible swatch should dim as it does for a field with a selected color.
- evidence: read
- severity: low
- size: line
- cause: disabled presentation targets the input beneath the checkerboard
- confidence: sure

## An Escape handled by a child can be reported as a callout dismissal on focus loss
- where: packages/ui/src/components/Callout/useEscapeDismissal.ts:27 (useEscapeDismissal)
- scenario: Give a non-modal callout an inline editor that handles Escape by stopping propagation, reverting, and immediately focusing a button outside the callout from its React key handler. The dialog's native bubble listener has already armed the Escape flag before React runs that handler. If the focus change closes the popover through its blur handling, the watched state reports `onDismiss` even though the editor took Escape and the callout closed from focus loss.
- evidence: read
- severity: medium
- size: function
- cause: a time-window flag attributes any close in the turn to Escape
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
packages/ui/src/components/CodeBlock/literalProperties.ts
packages/ui/src/components/ColorField/ClearColor.tsx
packages/ui/src/components/ColorField/ColorChip.tsx
packages/ui/src/components/ColorField/ColorField.module.css
packages/ui/src/components/ColorField/ColorField.stories.tsx
packages/ui/src/components/ColorField/ColorField.tsx
<!-- done: 11 findings, files read: 30 -->
