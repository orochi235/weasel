## Canceling a form reset can still change a checkbox
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:96 (Checkbox)
- scenario: Mount an initially unchecked checkbox in a form with React's `onReset={(event) => event.preventDefault()}`, check it, and press the form's Reset button. The native form listener runs before React's delegated bubble handler and queues an unchecked state and reports the change. React then cancels the browser reset, but the checkbox still resets. A canceled form reset should leave both the selection and its change callback untouched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset state changes before event cancellation is settled
- confidence: sure

## A same-turn close can be reported as Escape dismissal after Escape was handled elsewhere
- where: packages/ui/src/components/Callout/useEscapeDismissal.ts:29 (useEscapeDismissal)
- scenario: A focusable child handles Escape in a React key handler, stops propagation, and transfers focus to an outside field. The native dialog listener has already marked Escape by the time the delegated handler runs. If the focus transfer closes the non-modal popover through its blur dismissal path, the watched close reports an explicit dismissal, so a pinned callout owner can retire a callout when its child only meant to move focus.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Escape flag classifies unrelated close paths in the same turn
- confidence: likely

## Rejoining a trigger can report a close that happened in independent mode
- where: packages/ui/src/components/Callout/useEscapeDismissal.ts:67 (useTriggerOpenChange)
- scenario: Open a composed callout, temporarily set its own `open` prop, and close the enclosing controlled trigger while the callout is independent. Remove the callout's own `open` prop to rejoin the closed trigger, then press the trigger. Rejoining can first emit a stale close notification even though the trigger was already closed before rejoining. More generally the first observed trigger state after a switch is compared with the previous observation mode's state, rather than tracking actual trigger transitions during the current composed interval.
- evidence: read
- severity: low
- fix:
- size: function
- cause: trigger notification baseline retained across independent mode
- confidence: sure

## A switch default block highlights statement labels as object keys
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:137 (classify)
- scenario: Highlight `switch (mode) { default: { retry: run(); } }`. The classifier tracks `case` but leaves the `default:` colon unmarked. The following brace is treated as an object opener and `retry` is highlighted as a property instead of a statement label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: switch default clause colon omitted from statement tracking
- confidence: sure

## TypeScript members separated by newlines lose property highlighting
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Highlight an interface with `width: number` and `height: number` on successive lines without semicolons. The first name gets property styling. The second follows the prior type token in the significant-item array, so it stays plain even though both are interface members.
- evidence: read
- severity: low
- fix:
- size: function
- cause: significant-item stream discards line breaks before member classification
- confidence: sure

## Readonly TypeScript members lose property highlighting
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:141 (classify)
- scenario: Highlight `interface Size { readonly width: number; height: number }`. The modifier lies between the opening brace and `width`, so only `height` is highlighted as a property. The same condition drops a class field after access or static modifiers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: member classification requires immediate adjacency to a separator
- confidence: sure

## Object keys written as string or number literals use value colors
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:116 (classify)
- scenario: Highlight `const headers = { 'Content-Type': 'text/plain', 404: 'Not found' };`. Both keys retain their value token classes because the replacement pass only recognizes identifier-shaped names. A property next to them spelled as an identifier gets the property color despite having the same role.
- evidence: read
- severity: low
- fix:
- size: function
- cause: property-name test excludes string and numeric tokens
- confidence: sure

## Resetting a checkbox group restores only one changed item
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:77 (CheckboxGroup)
- scenario: Inside a form, mount the default checkbox variant with `value={value}` and `onChange={setValue}`, starting with neither of two items selected. Check both, then press Reset. Each child independently requests its initial unchecked state. Both callbacks toggle against the same pre-reset list, so React applies the last replacement list and leaves one item checked. The group should restore the selection together.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Checkbox/Checkbox.tsx, packages/ui/src/components/Switch/Switch.tsx
- size: design
- cause: each child reset produces a separate replacement from one selection snapshot
- confidence: sure

## The browser can take over a checkbox sweep as touch scrolling
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:65 (CheckboxGroup)
- scenario: Place a vertical group with `sweep` enabled in a scrollable panel and drag a finger from one labeled box toward the next. The group's styles leave touch action at the browser default, so the panel can start scrolling, cancel the pointer stream, and abort the sweep. The same touch drag on a sweep-enabled SegmentedBar reserves the gesture with its sweeping styles.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CheckboxGroup/CheckboxGroup.module.css
- size: function
- cause: sweeping group never marks its surface for touch gesture ownership
- confidence: likely

## A canceled sweep can suppress later checkbox clicks in another document
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:53 (CheckboxGroup)
- scenario: Portal a sweeping group into a same-origin iframe, start a sweep, cancel with Escape while the pointer is down, and release in that iframe. The cancellation guard attaches its release and new-press listeners to the outer document because the group did not give it the root ref. Those listeners miss the iframe events, leaving subsequent pointer clicks on the boxes suppressed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sweep guard falls back to the ambient document
- confidence: sure

## A ternary inside a switch case can turn its object arm into a block
- where: packages/ui/src/components/CodeBlock/literalProperties.ts:133 (classify)
- scenario: Highlight `switch (x) { case flag ? first : { value: 2 }: break; }`. The ternary colon is the first colon at the recorded case depth, so it is marked as the case separator. The second ternary arm's brace is classified as a block, and `value` loses its property color.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case separator detection ignores conditional expression nesting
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

<!-- done: 11 findings, files read: 30 -->
