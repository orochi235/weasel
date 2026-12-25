## A single oversized paste can silently create a truncated token
- where: packages/ui/src/components/TokenField/tokenDraft.ts:54 (paste)
- scenario: With maxLength={4}, paste "orange" into an empty field and press Enter. With no comma, paste falls through to the native maxlength limit, which truncates it to "oran". Enter then adds the truncated token. The prop documentation says the oversized pasted text should stay in the field and make no token.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx, packages/ui/src/components/TokenField/tokenDraft.ts
- size: function
- cause: native maxlength handles single-token paste
- confidence: sure

## Typing a comma inside existing text commits the entire draft
- where: packages/ui/src/components/TokenField/TokenField.tsx:102 (onInputKey)
- scenario: Type "redblue", place the caret between "red" and "blue", and press comma. The entire "redblue" becomes a chip. Pasting a comma at that same caret adds "red" and leaves "blue" in the draft. Typing and pasting the same delimiter at the same position should split the same text.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/tokenDraft.ts, packages/ui/src/components/TokenField/tokenFocus.ts
- size: function
- cause: comma key commits without using selection
- confidence: sure

## A retained custom editor setter can overwrite newer list changes
- where: packages/ui/src/components/TokenField/TokenField.tsx:100 (set)
- scenario: A custom editor calls its supplied setter when an asynchronous validation finishes. While it waits, the host removes another chip or sets readOnly, closing the editor. The retained setter still uses the old value and editable predicate, so it can restore a removed chip or edit a now read-only field. A setter from the closed editor should have no effect.
- evidence: read
- severity: medium
- size: design
- cause: setter captures the list and edit permission
- confidence: sure

## Disabled chips with tooltips remain in the tab order
- where: packages/ui/src/components/TokenField/TokenChip.tsx:47 (TokenChip)
- scenario: Disable a field whose tokens have tooltips or validation problems. TokenField makes its chips unreachable, but the tooltip still wraps the noninteractive Badge in Focusable, which supplies a tab stop. Tab can land on these disabled chips while skipping disabled chips without tooltips.
- evidence: read
- severity: medium
- size: function
- cause: tooltip trigger supplies its own tab stop
- confidence: sure

## Blur can create a token from uncommitted IME text
- where: packages/ui/src/components/TokenField/tokenDraft.ts:39 (commit)
- scenario: Start an IME composition and leave the text field while the composition is still active. If blur arrives before compositionend, commit(false) reads the preedit stored by type and adds it. A canceled or still-unconfirmed candidate should not become a chip.
- evidence: read
- severity: medium
- size: function
- cause: blur commit bypasses the composition guard
- confidence: sure

## Revalidating or refreshing another record can dismiss an active editor
- where: packages/ui/src/components/TokenField/openToken.ts:4 (changedBesides)
- scenario: A host with object tokens rebuilds its list from a server response after a custom editor saves the first record, recreating all the record objects in the same order. Even with identities and positions unchanged, the second record's new reference closes the first record's editor while the user is still editing. The field needs enough identity information to distinguish a replacement of the edited token from a refresh that preserves it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx
- size: design
- cause: reference changes at other positions stand in for token identity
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

<!-- done: 6 findings, files read: 10 -->
