## Typing a comma ignores the caret and selection
- where: packages/ui/src/components/TokenField/tokenFocus.ts:39 (fieldKey)
- scenario: Move the caret between “red” and “blue” in “redblue” and type a comma. The key is intercepted and commits “redblue”. Inserting the same comma through the text-change path commits “red” and leaves “blue” in the field.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx
- size: line
- cause: comma key bypasses native insertion
- confidence: sure

## Pasting an overlong single token silently clips it
- where: packages/ui/src/components/TokenField/tokenDraft.ts:56 (paste)
- scenario: With maxLength 5, paste “orange” into the empty field and press Enter. Native maxlength can clip the paste to “orang”, which then becomes a token. The documented behavior is to keep the overlong pasted token in the field without adding it.
- evidence: read
- severity: medium
- size: line
- cause: native truncation bypass is limited to comma-separated pastes
- confidence: sure

## Forward keyboard navigation tries to focus a disabled input at capacity
- where: packages/ui/src/components/TokenField/TokenField.tsx:115 (onChipKey)
- scenario: With maxItems reached, press the forward arrow on the last chip. The handler consumes the key and requests focus on the add input, but the input is disabled and cannot receive focus.
- evidence: read
- severity: low
- size: line
- cause: focus routing ignores add-input availability
- confidence: sure

## Blur can create a token from an unfinished composition
- where: packages/ui/src/components/TokenField/tokenDraft.ts:40 (commit)
- scenario: Start composing text with an IME, then move focus while the field still holds the preedit text and composition is unsettled. Blur can add the preedit draft as a token, although it may still be replaced or canceled by the IME.
- evidence: read
- severity: medium
- size: line
- cause: blur commit bypasses the composition guard
- confidence: likely

## A tooltip puts a disabled chip back into the tab order
- where: packages/ui/src/components/TokenField/TokenChip.tsx:32 (TokenChip)
- scenario: Render a disabled field with tooltip={() => 'Details'}, or disable the Records story. The plain badge still gets a Focusable tooltip trigger that supplies a tab stop. The same disabled chip without a tooltip stays out of the tab order.
- evidence: read
- severity: low
- size: line
- cause: unreachable label leaves focusability up to the tooltip trigger
- confidence: sure

## A delayed editor update can restore a removed token
- where: packages/ui/src/components/TokenField/TokenField.tsx:100 (set)
- scenario: A custom editor saves the provided setter while awaiting a lookup. The host removes a token and the editor closes. When the lookup resolves, the saved setter maps over the old list and reports it, restoring the removed token. A setter from the closed editor should no longer write.
- evidence: read
- severity: medium
- size: design
- cause: editor setter closes over an unguarded list snapshot
- confidence: sure

## A long unbroken label can overflow the field
- where: packages/ui/src/components/TokenField/TokenField.module.css:46 (.field .token)
- scenario: Put a long unbroken identifier into a narrow settings row. The slot and badge are capped at the row width, but the badge content can retain its minimum content width. The identifier and remove control can extend outside the field.
- evidence: read
- severity: low
- size: line
- cause: width cap does not provide a break or overflow rule for badge content
- confidence: likely

## Files read

packages/ui/src/components/TokenField/TokenChip.tsx
packages/ui/src/components/TokenField/TokenEditor.tsx
packages/ui/src/components/TokenField/TokenField.module.css
packages/ui/src/components/TokenField/TokenField.stories.tsx
packages/ui/src/components/TokenField/TokenField.tsx
packages/ui/src/components/TokenField/index.ts
packages/ui/src/components/TokenField/openToken.ts
packages/ui/src/components/TokenField/tokenDraft.ts
packages/ui/src/components/TokenField/tokenDrag.ts
packages/ui/src/components/TokenField/tokenFocus.ts

<!-- done: 7 findings, files read: 10 -->
