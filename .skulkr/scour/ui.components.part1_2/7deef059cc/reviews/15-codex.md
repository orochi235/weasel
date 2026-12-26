## A canceled form reset still changes the checkbox selection
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:96 (Checkbox)
- scenario: A form has an initially unchecked checkbox that the user checks, and a React onReset that calls preventDefault to keep unsaved changes. The checkbox's native form listener runs before the delegated React handler, sees defaultPrevented as false and changes selection or reports false even though the form reset is canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx
- size: function
- cause: reset committed before event dispatch finishes
- confidence: sure

## A default switch arm highlights a statement label as an object key
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:137 (classify)
- scenario: Highlight `switch (kind) { default: { retry: run(); } }`. The block after `default:` is classified as an object, and `retry` is colored as a property. An equivalent block after `case 1:` is classified as a block and leaves the label alone.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CodeBlock/literalProperties.ts
- size: function
- cause: switch colon tracking only recognizes case
- confidence: sure

## A conditional case expression misclassifies its arm's block
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:133 (classify)
- scenario: Highlight `switch (n) { case ok ? 1 : 2: { retry: run(); } }`. The ternary colon consumes the pending case marker, so the real case colon opens what the highlighter treats as an object and `retry` is colored as a property.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CodeBlock/literalProperties.ts
- size: function
- cause: colon tracking ignores conditional operators at the case depth
- confidence: sure

## Interface fields without semicolons lose their property highlighting
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Highlight a TypeScript interface with `width: number` and `height: number` on consecutive lines, with no semicolons. The first member gets the property color and the second does not. Adding a semicolon makes them match.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CodeBlock/literalProperties.ts
- size: function
- cause: significant token stream discards newline member separators
- confidence: sure

## Canceling an iframe sweep can suppress subsequent checkbox clicks
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:53 (CheckboxGroup)
- scenario: In a CheckboxGroup mounted in a same-origin iframe, start sweeping, press Escape while the pointer is down, then release and click a checkbox in the iframe. The guard listens for release and the next press in the outer document, so it stays active and discards the new click.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx
- size: line
- cause: sweep guard is missing the group's root ref
- confidence: sure

## An incidental focus-out close can be reported as a deliberate Escape dismissal
- where: packages/ui/src/components/Callout/useEscapeDismissal.ts:27 (useEscapeDismissal)
- scenario: A focused inline editor in a non-modal callout handles Escape to end editing, stops propagation in a React key handler, and returns focus to a button outside. The native dialog listener has already set the Escape flag before the delegated key handler runs. If the popover closes on that focus departure, the watched close calls onDismiss and a pinned callout can be retired by the owner even though Escape was consumed by the editor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Callout/Callout.tsx, packages/ui/src/components/Callout/useEscapeDismissal.ts
- size: design
- cause: a time-window flag attributes unrelated close paths to Escape
- confidence: likely

## A catch block without a binding highlights its first label as a property
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:161 (openedBy)
- scenario: Highlight `try { run(); } catch { recover: runFallback(); }`. The brace after `catch` opens what the classifier treats as an object, so `recover` is colored as a property. With `catch (err)` the same label is left alone.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CodeBlock/literalProperties.ts
- size: line
- cause: catch is absent from the block-opening keyword set
- confidence: sure

## JavaScript punctuation moves in code blocks inside right-to-left layouts
- where: packages/ui/src/components/CodeBlock/CodeBlock.module.css:14 (tokens)
- scenario: Render a CodeBlock showing `const count = 1;` on a page with `dir="rtl"`. The code inherits the right-to-left paragraph direction and the trailing semicolon can appear before the statement. The JavaScript example should keep its source direction regardless of the surrounding UI direction.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CodeBlock/CodeBlock.module.css
- size: line
- cause: code inherits UI paragraph direction
- confidence: sure

## An unreadable CSS color drops the documented alpha output format
- where: packages/ui/src/components/ColorField/ColorField.tsx:117 (ColorField)
- scenario: An alpha-enabled field holds `var(--fill)`, with neither mixed nor unset set. Pick green. Both the preview and commit send `#00ff00` even though the documented six-digit exceptions are mixed and unset, and a caller handling the alpha-enabled contract expects `#00ff00ff`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: picker placeholder state also controls output format
- confidence: sure

## A reset can leave form data out of sync with a held selection until the next timer
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:105 (Checkbox)
- scenario: Mount a named read-only checkbox with `isSelected={false}`, then render it selected. A caller that resets the other inputs and immediately reads `new FormData(form)` sees the checkbox missing. The native reset writes the original unchecked default and the checkbox only restores the held selection on a later timer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx
- size: function
- cause: native reset and controlled-state restoration happen in different tasks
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

<!-- done: 10 findings, files read: 30 -->
