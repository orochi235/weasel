## Pasting a single overlong token silently turns it into a shorter token
- where: packages/ui/src/components/TokenField/tokenDraft.ts:54 (paste)
- scenario: With maxLength={4}, paste "green" into the empty add field and press Enter. The browser truncates the paste to "gree" because the custom paste handler only intercepts text containing commas. The field adds "gree" when the documented behavior is to retain "green" in the draft without adding it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: single-token pastes bypass the per-token length check
- confidence: sure

## The last chip sends focus to a disabled input at capacity
- where: packages/ui/src/components/TokenField/TokenField.tsx:115 (onChipKey)
- scenario: In a left-to-right field with one chip and maxItems={1}, press Right on the chip. The handler consumes the key and requests the add input, but that input is disabled at capacity and cannot take focus. The navigation should recognize that it has no destination before consuming the key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: navigation ignores the add input's availability
- confidence: sure

## A delayed custom editor update can restore removed tokens
- where: packages/ui/src/components/TokenField/TokenField.tsx:100 (set)
- scenario: A custom editor validates an edit asynchronously and calls its supplied setter after validation. Start validation on "red" in ["red", "blue"], then have the host remove "blue" while validation is pending. The popover closes, but the old setter still tests the old list and reports ["edited red", "blue"], bringing the removed token back. A setter from a closed editor should not write to the list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/openToken.ts
- size: design
- cause: editor setter captures a list snapshot and outlives the editor
- confidence: sure

## Disabled chips with a tooltip still enter the tab order
- where: packages/ui/src/components/TokenField/TokenChip.tsx:45 (TokenChip)
- scenario: Render a disabled TokenField with a tooltip or a problem on one chip. TokenField marks the chip unreachable, but TokenChip still passes the tooltip to a plain Badge and omits an explicit tab index. BadgeRoot then uses a tooltip trigger that makes the chip keyboard-focusable. Disabling the field should remove those chips from the tab order just as it does chips without tooltips.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tooltip trigger supplies focusability independently of reachable
- confidence: sure

## Modified comma shortcuts commit the draft
- where: packages/ui/src/components/TokenField/tokenFocus.ts:39 (fieldKey)
- scenario: Type "red" and press Meta+Comma on macOS in an app with a preferences shortcut. The key matches the comma separator before the modifier check. TokenField adds "red" and prevents the shortcut's default instead of leaving the shortcut to the app.
- evidence: read
- severity: low
- fix:
- size: line
- cause: separator check precedes modifier filtering
- confidence: sure

## The Default story ignores its reorder argument
- where: packages/ui/src/components/TokenField/TokenField.stories.tsx:15 (Strings)
- scenario: Supply reorder=true in the Default story's args. The explicit reorder={reorder} overwrites the spread arg with undefined because Default only passes args. The field stays non-reorderable even with the argument enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absent story override shadows supplied args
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
