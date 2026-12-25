## Pasting one overlength token silently shortens the token
- where: packages/ui/src/components/TokenField/tokenDraft.ts:56 (useTokenDraft)
- scenario: With maxLength=4, paste "purple" into an empty field and press Enter. The native input can truncate the paste to "purp", which gets added. The prop promises that an overlength pasted token stays in the field and makes no token.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paste interception requires a comma
- confidence: likely

## The default editor commits unfinished IME text
- where: packages/ui/src/components/TokenField/TokenEditor.tsx:57 (TokenText)
- scenario: Use a Japanese IME in a string chip editor. Each preedit change reaches create and onChange, so a consumer that saves or records history sees provisional text even if the composition is canceled. The editor should commit the composed result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live commits are unguarded during composition
- confidence: sure

## Tabbing out during composition can add provisional text
- where: packages/ui/src/components/TokenField/tokenDraft.ts:39 (useTokenDraft)
- scenario: Move focus away during an IME composition whose preedit has reached the draft while the composition is still active. Blur calls commit with that draft, which can add provisional text or split a provisional comma before the IME resolves it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blur commit ignores the composition state
- confidence: likely

## A disabled chip with a tooltip still joins the tab order
- where: packages/ui/src/components/TokenField/TokenChip.tsx:32 (TokenChip)
- scenario: Disable a field with a tooltip or a problem on a chip. The field passes reachable=false, but the chip still passes its tooltip to Badge, whose plain tooltip trigger makes the chip focusable. Tab can therefore reach a chip that the field marks unreachable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tooltip focus behavior bypasses reachability
- confidence: sure

## A typed comma ignores the selection
- where: packages/ui/src/components/TokenField/tokenFocus.ts:39 (fieldKey)
- scenario: Type "redblue", move the caret between red and blue, then press comma. The key path adds "redblue" and clears the input. The text-change path for the same insertion would add red and keep blue as the draft. Selecting text before pressing comma likewise fails to replace the selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx, packages/ui/src/components/TokenField/tokenDraft.ts
- size: function
- cause: comma uses whole-draft commit
- confidence: sure

## A plain locked chip can capture presses on its remove button
- where: packages/ui/src/components/TokenField/TokenField.tsx:144 (TokenField)
- scenario: Enable reorder and lock a removable chip with no tooltip or problem. Badge puts the label pointer handler on its root, which also contains the remove button. Pressing the × bubbles into the row drag and can capture the pointer and swallow the click, so the locked token cannot be removed by clicking its ×.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag starts from a nested remove control
- confidence: likely

## Right Arrow at capacity tries to focus a disabled input
- where: packages/ui/src/components/TokenField/TokenField.tsx:115 (TokenField)
- scenario: At maxItems, press the forward arrow on the last chip. The handler consumes the arrow and requests input focus even though the input is disabled. Focus stays on the chip and the key cannot perform the requested navigation.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenField/tokenFocus.ts
- size: line
- cause: navigation includes an unfocusable destination
- confidence: sure

## An asynchronous editor update can restore an obsolete token list
- where: packages/ui/src/components/TokenField/TokenField.tsx:100 (TokenField)
- scenario: A custom editor passes its setter to an asynchronous picker. While the picker is pending, the parent updates a different token or makes the field read-only. When the picker resolves, the captured setter still checks the old editability and maps the old value, so it can undo the intervening update or report an edit while held.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: editor setter captures an old list and permission state
- confidence: sure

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

<!-- done: 8 findings, files read: 10 -->
