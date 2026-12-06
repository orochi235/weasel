## Refusal routing loses mount order when two regions share a queue
- where: packages/ui/src/components/Toast/refusals.ts:24 (holdRefusals)
- scenario: Mount three refusal-enabled regions on queues A, B, and A in that order, then unmount the first region → the release removes the last A, so refusals go to B even though the newest mounted region still uses A.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release identifies a queue rather than its registration
- confidence: sure

## Invalid toast settings accumulate in the development warning cache
- where: packages/ui/src/components/Toast/queue.ts:83 (defaultTtl)
- scenario: A development host exposes the default delay in a numeric settings editor, and repeatedly previews toasts with distinct invalid negative values → every distinct value stays in a module-level set even after the host and queue are gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning deduplication
- confidence: sure

## View-transition update failures leave an unhandled promise rejection
- where: packages/ui/src/components/Toast/queue.ts:62 (viewTransitionWrapUpdate)
- scenario: A synchronous queue subscriber throws during a toast update in a browser with view transitions → the browser rejects `finished`, and the promise returned by `finally` rejects unhandled even though `ready` is caught.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rejected cleanup promise is discarded
- confidence: sure

## Distinct numeric and string chip values share a React key
- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:55 (ToggleChips)
- scenario: Render items with values `1` and `"1"`, then insert or reorder chips → the selection values are distinct but both buttons use key `"1"`, so React cannot reliably reconcile their identity, focus, or tooltip state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: key coercion drops the value type
- confidence: sure

## Disabled sweep chips still block touch scrolling
- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:51 (ToggleChips)
- scenario: Put a sweep-enabled set in a scrolling touch panel and make it read-only or disabled → dragging from the set can neither sweep nor scroll because the root still has `touch-action: none`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sweep styling ignores effective access
- confidence: sure

## Token chips lose keyboard navigation and pointer reordering at the removal minimum
- where: packages/ui/src/components/TokenField/TokenChip.tsx:44 (TokenChip)
- scenario: Use two tokens with `minItems={2}` and `reorder` → the badges have no remove action, so Badge renders their actions on the root button and ignores `labelProps`. Left/Right, Alt+Left/Right, and pointer dragging stop working at the minimum.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: interaction handlers are forwarded only to split badge labels
- confidence: sure

## Programmatic chip focus skips native token buttons
- where: packages/ui/src/components/TokenField/tokenFocus.ts:9 (labelOf)
- scenario: Use one token with `minItems={1}` and press Backspace in the empty add field → the only chip is a native button with no explicit role or tabindex, so the selector misses it and focus goes back to the add field.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus target selector omits native buttons
- confidence: sure

## An open token editor can still mutate a newly read-only field
- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open an editor and then have the host switch the field to read-only or disable it → the popover stays open and the setter still calls `onChange`. A host that newly locks the open index likewise leaves its editor open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor lifetime and writes ignore current access
- confidence: sure

## An editor can reopen on a different token after its index disappears
- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open the last token's editor, then have the host shorten the controlled list past that index and later append another token there → the out-of-bounds editor only disappears visually. The stale edit index opens a popover on the new token without user action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalid edit index is hidden but retained
- confidence: sure

## The default token editor displays an empty draft while keeping the old token
- where: packages/ui/src/components/TokenField/TokenEditor.tsx:52 (TokenText)
- scenario: Open an ordinary string token, select its full text, delete it and close the editor → the field still contains the old token even though empty tokens are supported and the default string factory accepts an empty string.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: editor silently filters empty strings before calling the token factory
- confidence: sure

## Token placeholder documentation disagrees with the rendered field
- where: packages/ui/src/components/TokenField/TokenField.tsx:35 (TokenFieldProps)
- scenario: Set `placeholder="Add a tag"` and add a token → the placeholder remains in the empty add input. The prop documents it as shown while there are no tokens, but the component passes it unconditionally and its test expects it to remain.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale placeholder contract
- confidence: sure

## Read-only TokenField removes keyboard access to its values
- where: packages/ui/src/components/TokenField/TokenField.tsx:150 (TokenField)
- scenario: Tab through a read-only field with ordinary tokens and no tooltips → the add input is natively disabled and the chips are plain spans, so the field offers no keyboard focus target for inspecting its values. The shared read-only contract keeps values focusable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenChip.tsx
- size: function
- cause: disabled and read-only access are collapsed into the same render state
- confidence: sure

## A reorder already in progress can commit after the field is disabled
- where: packages/ui/src/components/TokenField/TokenField.tsx:83 (TokenField)
- scenario: Start dragging a token, then have the host disable the field before pointer release → removing the row's pointer-down handler leaves the active container drag alive, and its drop callback still calls `onChange`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: access is checked when starting a drag but omitted at commit
- confidence: sure

## Locked tokens advertise an edit button that does nothing
- where: packages/ui/src/components/TokenField/TokenField.tsx:135 (TokenField)
- scenario: Set `locked={() => true}` on a field → each chip label remains an enabled edit button, but invoking it has no effect because only the edit callback checks the lock. The label is still presented as an actionable button to keyboard and assistive technology users.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenField/TokenChip.tsx
- size: function
- cause: the lock is applied to the callback but omitted from the rendered affordance
- confidence: sure

## Text editor can overwrite a newer controlled token value with stale text
- where: packages/ui/src/components/TokenField/TokenEditor.tsx:44 (TokenText)
- scenario: Open a token labeled `red` and have the host update its value to `blue` while leaving the editor open → the title reflects `blue`, but the input retains `red`. Typing `s` at the end writes `reds` over the newer value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local text only reads its controlled value at mount
- confidence: sure

## The ToolGroup flex rule can override its requested grid
- where: packages/ui/src/components/ToolGroup/ToolGroup.tsx:34 (ToolGroup)
- scenario: Render four action buttons with `columns={2}` in a bundle that loads ToolGroup's stylesheet after the tiling helper's stylesheet → both classes have equal specificity, so the later `display: flex` rule wins and the buttons render in one column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolGroup/ToolGroup.module.css
- size: line
- cause: competing display declarations depend on stylesheet order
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

<!-- done: 16 findings, files read: 25 -->
