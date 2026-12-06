## Unmounting an older refusal region can reroute notifications to the wrong queue

- where: packages/ui/src/components/Toast/refusals.ts:24 (holdRefusals)
- scenario: Mount regions on queues A, B, and A in that order, then unmount the first region. Its cleanup removes the last A registration. B receives the next keyboard refusal even though the surviving A region mounted last.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: cleanup identifies a registration by its shared queue
- confidence: sure

## Invalid toast TTL settings accumulate in an unbounded set

- where: packages/ui/src/components/Toast/queue.ts:82 (defaultTtl)
- scenario: In development, a numeric settings editor previews distinct invalid negative TTL values while toasts use the default. Each value is retained in the module-wide set after the region and queue are released. Repeated edits can grow the set indefinitely.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unbounded warning deduplication
- confidence: sure

## Numeric and string chip values can collide as React keys

- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:55 (ToggleChips)
- scenario: A mixed numeric/string set includes values 1 and "1", and the caller replaces or reorders chips. Both values produce key "1", so React can reuse the wrong chip or leave an old chip mounted during reconciliation. Each distinct selectable value needs its own key.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: type-erasing React key conversion
- confidence: sure

## Tokens at the removal minimum lose their keyboard navigation and pointer drag handlers

- where: packages/ui/src/components/TokenField/TokenChip.tsx:44 (TokenChip)
- scenario: Use two tokens with minItems={2} and reorder enabled. With no remove button, Badge renders the action on its root and ignores labelProps. The token can open its editor, but Left and Right, Alt+Arrow, and dragging no longer reach TokenField's handlers. The minimum only limits removal.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: handlers supplied through a split-label-only prop
- confidence: sure

## Focus requests skip chips at the removal minimum

- where: packages/ui/src/components/TokenField/tokenFocus.ts:9 (labelOf)
- scenario: Use one token with minItems={1} and press Backspace in the empty input. Badge renders an implicit native button as its root, so the descendant-only selector finds nothing and focus stays in the input. The same miss prevents focus restoration after closing that chip's editor.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: selector excludes the badge root and native buttons
- confidence: sure

## An open token editor can keep changing a disabled or read-only field

- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open a chip editor and switch the field to read-only or disabled from the parent while the popover is open. The editor stays mounted, and typing still calls set and onChange. The field's hold state should prevent token edits.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: hold state only checked when opening the editor
- confidence: sure

## An editor reopens on a new token when its old index returns

- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open the second chip, then have the parent replace the controlled value with a one-token list and later restore a second token. The popover disappears while out of range, but editing retains index 1. The popover reopens on the new second token without an edit request.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: invalid editor index is hidden but retained
- confidence: sure

## A focused token editor keeps stale text after a controlled value update

- where: packages/ui/src/components/TokenField/TokenEditor.tsx:44 (TokenText)
- scenario: Open the editor for "alpha", then let a parent update that token to "beta" in place, such as through an undo command. The chip and popover title change to "beta", but the input remains "alpha". Typing appends to the stale text and overwrites the updated token.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: controlled text copied only on mount
- confidence: sure

## The placeholder documentation omits when the placeholder appears

- where: packages/ui/src/components/TokenField/TokenField.tsx:35 (TokenFieldProps)
- scenario: Pass placeholder="Add a pattern" and an existing token as in the Default story. The placeholder still appears whenever the draft is empty. The prop description calls out an empty token list, while the implementation and its placeholder test tie visibility to the draft.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: documentation describes visibility in terms of token count
- confidence: sure

## Replacing the controlled list mid-drag can move a different token

- where: packages/ui/src/components/TokenField/tokenDrag.ts:20 (useTokenDrag)
- scenario: Start dragging B in [A, B, C], then let the parent insert X at the head before dropping at the end. The drag remembers id "1", which now names A. The drop moves A instead of B or canceling the stale drag.
- evidence: read
- severity: low
- fix: packages/ui/src/useReorderDragList.ts
- size: design
- cause: positional ids reused across list updates during a drag
- confidence: sure

## A drag can reorder tokens after the field becomes read-only

- where: packages/ui/src/components/TokenField/TokenField.tsx:83 (TokenField)
- scenario: Start dragging a token, then let a parent put the field into read-only mode before releasing. Removing the pointer-down handler prevents new drags, but the existing session remains live and its drop callback still changes the list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/tokenDrag.ts
- size: function
- cause: hold state gates drag start but leaves the running session active
- confidence: sure

## The mixed-chip story restores stale mixed state after two toggles

- where: packages/ui/src/components/ToggleChips/ToggleChips.stories.tsx:45 (Plain)
- scenario: Click the mixed Italic chip twice. The first click turns it on. The second removes it from the on list, but the story still supplies Italic in mixedValues, so it becomes mixed again instead of off after the user explicitly turned it off.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story keeps mixed values fixed after edits
- confidence: sure

## ToolGroup's flex rule can override its grid layout

- where: packages/ui/src/components/ToolGroup/ToolGroup.module.css:2 (ToolGroup)
- scenario: Import ToolGroup directly and pass columns={2} with four buttons. It applies both the shared grid class and its own flex class. When the group's CSS follows the imported tiling CSS, as in dependency-first stylesheet order, its equally specific display rule wins and the buttons stack in a flex column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolGroup/ToolGroup.tsx
- size: line
- cause: competing display declarations with equal specificity
- confidence: likely

## Switching to a tool without options resets state in persistent toolbar children

- where: packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:29 (ActiveToolOptionsBar)
- scenario: Supply an uncontrolled input as a tool-independent child, type into it while a brush with options is active, and switch to a selection tool without options. ToolOptionsBar replaces PrefsBar with Bar at the same tree position. React remounts the input, losing its value and focus even though the same child is still supplied.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx, packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: design
- cause: persistent children sit beneath different component types
- confidence: sure

## Nested tool option controls write values that the bar never reads back

- where: packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:36 (ActiveToolOptionsBar)
- scenario: Give a tool a prefs group containing a nested group named Brush with a numeric leaf named radius. PrefsBar draws the leaf and writes the dotted path with setToolOption. The parameter reader enumerates only top-level leaves, so the value is absent on the next render and the control continues to show its default.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptions.ts
- size: design
- cause: bar renders nested leaves while option storage reads top-level leaves
- confidence: sure

## Files read

packages/ui/src/components/Toast/index.ts
packages/ui/src/components/Toast/queue.ts
packages/ui/src/components/Toast/refusals.ts
packages/ui/src/components/Toast/toastViewTransitions.css
packages/ui/src/components/ToggleChips/ToggleChips.module.css
packages/ui/src/components/ToggleChips/ToggleChips.stories.module.css
packages/ui/src/components/ToggleChips/ToggleChips.stories.tsx
packages/ui/src/components/ToggleChips/ToggleChips.tsx
packages/ui/src/components/ToggleChips/index.ts
packages/ui/src/components/TokenField/TokenChip.tsx
packages/ui/src/components/TokenField/TokenEditor.tsx
packages/ui/src/components/TokenField/TokenField.module.css
packages/ui/src/components/TokenField/TokenField.stories.tsx
packages/ui/src/components/TokenField/TokenField.tsx
packages/ui/src/components/TokenField/index.ts
packages/ui/src/components/TokenField/tokenDraft.ts
packages/ui/src/components/TokenField/tokenDrag.ts
packages/ui/src/components/TokenField/tokenFocus.ts
packages/ui/src/components/ToolGroup/ToolGroup.module.css
packages/ui/src/components/ToolGroup/ToolGroup.stories.tsx
packages/ui/src/components/ToolGroup/ToolGroup.tsx
packages/ui/src/components/ToolGroup/index.ts
packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.stories.tsx
packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx
packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.module.css

<!-- done: 15 findings, files read: 25 -->
