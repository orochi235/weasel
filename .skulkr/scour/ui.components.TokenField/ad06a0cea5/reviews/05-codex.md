## A single overlong paste can add a truncated token
- where: packages/ui/src/components/TokenField/tokenDraft.ts:56 (paste)
- scenario: With maxLength={3}, paste "abcd" into an empty field and press Enter. The paste handler lets the native maxlength truncate it to "abc", which is then added. The public contract says the overlong text stays in the field and makes no token.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx
- size: function
- cause: only comma-containing pastes bypass native truncation
- confidence: sure

## A rejected pasted token puts the input past its own typing limit
- where: packages/ui/src/components/TokenField/tokenDraft.ts:50 (type)
- scenario: With maxLength={3}, paste "abcd, x". The controlled input shows "abcd, x", but typing y after x cannot extend the valid one-character tail because native maxlength applies to the entire retained draft. The limit is documented per token.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx
- size: function
- cause: native maxlength counts retained rejected segments
- confidence: sure

## A held field can swallow Enter from its containing form
- where: packages/ui/src/components/TokenField/TokenField.tsx:105 (onInputKey)
- scenario: Type a draft and have the host switch the field to read-only. Focus the still-focusable text input and press Enter in a form. The draft still selects the add action, preventDefault cancels form submission, and commit refuses to add. Enter should remain available to the form when adding is disabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard add consumes the event before checking hold
- confidence: sure

## The open editor can keep a detached anchor when removal becomes unavailable
- where: packages/ui/src/components/TokenField/TokenField.tsx:169 (TokenField)
- scenario: Open an editor with two tokens and minItems={1}, then raise minItems to 2. The selected chip's Badge switches from a split span to a button. The editor stays open and receives the old span from the ref during render. The ref updates during commit without triggering a render, leaving the popover anchored to a detached node until another field render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor anchor is read from a ref before the chip commits
- confidence: sure

## An editor setter retained across list changes can restore removed tokens
- where: packages/ui/src/components/TokenField/TokenField.tsx:100 (set)
- scenario: A custom renderEditor debounces its supplied setter. Edit A in [A, B], then have the host remove B before the debounce fires. The editor closes, but the saved setter still sees [A, B] and reports [edited A, B], restoring B. A callback from an invalidated editor should never overwrite the current list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/openToken.ts
- size: design
- cause: editor setter closes over the list and editability
- confidence: sure

## Dismissing the editor can pull focus away from the clicked control
- where: packages/ui/src/components/TokenField/TokenField.tsx:175 (TokenField onClose)
- scenario: Click a focusable control outside the open editor. Outside interaction dismisses the popover, and the unconditional focus request can move focus back to the chip after the clicked control receives it. Dismissal should leave focus with the control the user chose.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenEditor.tsx
- size: function
- cause: all dismissals request focus restoration
- confidence: likely

## A drag can survive a temporary read-only transition
- where: packages/ui/src/components/TokenField/TokenField.tsx:92 (TokenField)
- scenario: Start dragging a chip, switch the field to read-only while the pointer remains down, then re-enable it and release. The same list generation and drag stay active, and the release sees movable=true and reorders. Entering read-only should invalidate the active drag.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenField/tokenDrag.ts
- size: function
- cause: move permission is checked at release only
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

<!-- done: 7 findings, files read: 10 -->
