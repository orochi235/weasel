## Canceling a form reset still resets a Checkbox
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:96 (Checkbox)
- scenario: In a React form with `onReset={e => e.preventDefault()}`, check a default-unchecked Checkbox, then press the reset button. The checkbox's native listener on the form updates selection and reports a change before React's delegated handler at the root can cancel the reset. The other native controls keep their values while the Checkbox resets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset cancellation checked before propagation finishes
- confidence: sure

## CheckboxGroup listens for canceled-sweep releases in the wrong document
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:53 (CheckboxGroup)
- scenario: Portal a sweep-enabled CheckboxGroup into a same-origin iframe. Cancel a sweep while the pointer is down and release inside the frame. The sweep guard's release and next-press listeners are on the host document, so later pointer clicks inside the frame can remain suppressed indefinitely. The group should pass its root to the guard so it listens in the frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sweep guard lacks the group's root ref
- confidence: sure

## TypeScript methods with explicit return types color statement labels as properties
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:157 (classify)
- scenario: Highlight `class Worker { run(): void { retry: for (;;) { break retry; } } }` as TypeScript. The method body's opening brace follows `void`, so the classifier treats the body as an object and colors `retry` as a property. The same method without its return annotation recognizes the body as a block.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: brace classification loses the method signature after its return annotation
- confidence: sure

## A catch without a binding makes catch-body labels look like properties
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:19 (BLOCK_KEYWORDS)
- scenario: Highlight `try { run(); } catch { retry: for (;;) { break retry; } }`. The optional-binding form puts the catch keyword immediately before the brace. The classifier opens an object and colors the statement label as a key. Adding a binding in `catch (error)` correctly opens a block.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing catch block opener
- confidence: sure

## A ternary inside a switch case consumes the case's colon
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:133 (classify)
- scenario: Highlight `switch (x) { case ready ? 1 : 2: { retry: for (;;) { break retry; } } }`. The ternary colon clears the case marker, so the actual case colon fails to introduce a block and `retry` is colored as a property.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case tracking ignores conditional expression nesting
- confidence: sure

## TypeScript members separated by newlines lose their property color
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Highlight an interface with `width: number` and `height: number` on consecutive lines without semicolons. Only the first member is marked because the scanner has discarded the newline and requires a comma or semicolon before the next name.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: member separator detection discards line breaks
- confidence: sure

## TypeScript property modifiers hide the property name from highlighting
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Highlight `interface Size { readonly width: number; height: number }`. The pass colors `height` as a property and leaves `width` plain because its preceding token is `readonly`. The same happens to typed class fields after access modifiers such as `private`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: member scan expects the name immediately after the opening brace or separator
- confidence: sure

## CheckboxGroup loses selection updates when several boxes reset together
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:58 (CheckboxGroup)
- scenario: In a form, start a controlled group with A and B off, select both, then press Reset. Each child Checkbox's native form listener reports a reset in the same event. Both group handlers toggle against the same render's [A, B], emitting [B] and [A] to the owner's state setter. The last update wins, leaving one box on.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx
- size: design
- cause: independent child reset notifications each edit the same selection snapshot
- confidence: sure

## An outside click can leave a newly opened non-modal callout open
- where: packages/ui/src/components/Callout/Callout.tsx:135 (Callout)
- scenario: Open an uncontrolled non-modal callout using its trigger, then click another control without moving focus inside the callout first. The non-modal React Aria popover relies on blur to close and the plain inner dialog deliberately leaves focus outside. The click cannot blur the callout, so its documented default outside-click dismissal is missing in this sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: non-modal dismissal relies on focus having entered the overlay
- confidence: likely

## Escape from portaled callout content can close the callout without reporting dismissal
- where: packages/ui/src/components/Callout/useEscapeDismissal.ts:54 (useEscapeDismissal)
- scenario: Render a focusable child from a Callout into an auxiliary host with React createPortal, without creating another React Aria overlay. Escape bubbles through the React tree to the popover's keyboard handler, but its native path bypasses the dialog's listener. The close can reach the watched state without the Escape flag, so onDismiss is skipped.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Callout/Callout.tsx
- size: function
- cause: dismissal tracking uses a narrower native event path than overlay dismissal
- confidence: likely

## An object key named case keeps its keyword color
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:137 (classify)
- scenario: Highlight `const test = { case: 'empty', expected: 0 };` as JavaScript. Prism emits a keyword token for case after the original property rule is removed. The scanner consumes it as a switch case before its object-key check, so only expected is colored as a property.
- evidence: read
- severity: low
- fix:
- size: line
- cause: switch case detection takes precedence inside object literals
- confidence: sure

## Highlighted JavaScript loses its punctuation order in RTL layouts
- where: packages/ui/src/components/CodeBlock/CodeBlock.module.css:14 (.line)
- scenario: Render a CodeBlock containing `console.log(value);` inside an Arabic or Hebrew layout using dir="rtl". The line inherits the RTL paragraph direction, so the trailing neutral punctuation can resolve to RTL and render on the wrong side of the expression. Source lines in the supported programming languages need an LTR base direction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CodeBlock/CodeBlock.tsx
- size: line
- cause: code lines inherit the page's bidi base direction
- confidence: sure

## A mixed or unset color cannot be set directly to the displayed placeholder color
- where: packages/ui/src/components/ColorField/ColorChip.tsx:66 (ColorChip)
- scenario: Open the native picker for an unset ColorField, leave it on the displayed black, and accept. A native color input does not send an input event for retaining its existing value. The chip opens an edit only on input, so even a close notification has no edit to commit. The user has to move to another color and back to black to set black.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/usePickerClose.ts
- size: design
- cause: a native value change is the only signal used to open a placeholder edit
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

<!-- done: 13 findings, files read: 30 -->
