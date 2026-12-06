## Unmounting an earlier refusal region can change who receives the next refusal
- where: packages/ui/src/components/Toast/refusals.ts:24 (holdRefusals)
- scenario: Mount three refusal regions on queues A, B, A in that order, then unmount the first region. The third region should still receive the next refused keystroke, but removing the last A puts B at the end of the list and routes the toast there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queue identity shared by distinct registrations
- confidence: sure

## Invalid TTL settings accumulate in a development cache without a bound
- where: packages/ui/src/components/Toast/queue.ts:82 (defaultTtl)
- scenario: A settings editor changes the toast duration through distinct negative numbers and triggers a toast at each value. The fallback works, but every distinct invalid value stays in the module-level warning set after the editor and its queue are gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-wide deduplication keyed by arbitrary setting values
- confidence: sure

## A failed toast transition callback produces an unhandled promise rejection
- where: packages/ui/src/components/Toast/queue.ts:62 (viewTransitionWrapUpdate)
- scenario: A queue update throws inside the transition callback, for example when a synchronous queue subscriber throws. The browser rejects finished and the finally handler removes the marker, but the promise returned by finally rejects without a handler.
- evidence: read
- severity: low
- fix:
- size: line
- cause: finally propagates the rejection
- confidence: sure

## Numeric and string chip values can share the same React key
- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:55 (ToggleChips)
- scenario: A set typed with string and number contains both 1 and "1" as distinct options. Their selection values are distinct but their render keys collide, so removing or reordering these chips can reconcile the wrong button and retain the wrong focus or tooltip state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: key coercion erases the value type
- confidence: sure

## Reaching minItems disables chip navigation and reordering
- where: packages/ui/src/components/TokenField/TokenChip.tsx:44 (TokenChip)
- scenario: Render two chips with minItems={2} and reorder enabled. The chips still open their editors, but drag and Alt+Arrow no longer reorder them, and plain arrows no longer navigate. Without remove buttons Badge renders a native button and ignores labelProps, which carries all three behaviors.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx, packages/ui/src/components/TokenField/tokenFocus.ts
- size: function
- cause: handlers supplied only to the removable badge label
- confidence: sure

## Focus requests miss chips rendered as native buttons
- where: packages/ui/src/components/TokenField/tokenFocus.ts:9 (labelOf)
- scenario: Use minItems={2}, maxItems={2}, and start with one token. Add a second token with Enter. The requested focus on the new chip misses its native button because the selector searches only descendants for explicit role or tabindex; the fallback input is now disabled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lookup omits native badge roots
- confidence: sure

## An open token editor still writes after the field becomes disabled or read-only
- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open a token editor in an enabled field, then set readOnly on the field while the popover is open. Its default text input stays live and invokes the unguarded setter, changing a token despite the field's hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active editor ignores current access
- confidence: sure

## An open editor can overwrite a different token after the controlled list changes
- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open the editor for B in [A, B, C]. While open, the owner removes A. The editor remains open at index 1, the default input retains its local B draft, and typing replaces C.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenEditor.tsx
- size: design
- cause: open editor tracked only by unchecked positional state
- confidence: sure

## A drag begun while enabled can reorder after the field becomes read-only
- where: packages/ui/src/components/TokenField/TokenField.tsx:83 (TokenField)
- scenario: Start dragging a token, then switch the field to read-only before releasing over a new slot. Removing the pointer-down handler does not cancel the existing pointer session, and the live drop callback still invokes onChange.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/tokenDrag.ts
- size: function
- cause: access checked only for drag initiation
- confidence: sure

## An insertion during a drag can make the drop move the wrong token
- where: packages/ui/src/components/TokenField/tokenDrag.ts:22 (useTokenDrag)
- scenario: Begin dragging B in [A, B, C]. The parent prepends X before the drop. The captured id "1" now resolves to A, so dropping at the end moves A instead of B.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx
- size: design
- cause: drag identity is the mutable array index
- confidence: sure

## Commas in unfinished IME text can add tokens prematurely
- where: packages/ui/src/components/TokenField/TokenField.tsx:151 (TokenField)
- scenario: A composition emits an interim input value such as "a,b" before composition ends. The keydown handler respects IME state, but the change handler immediately splits the interim value and commits a token that the user has yet to confirm.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenField/tokenDraft.ts
- size: function
- cause: delimiter parsing ignores composition on input changes
- confidence: sure

## Chip key handling consumes browser shortcut chords
- where: packages/ui/src/components/TokenField/tokenFocus.ts:15 (chipKey)
- scenario: In a non-reorderable field, focus a chip and press Alt+Left for browser Back. The handler classifies the chord as a move and prevents its default even though the field cannot perform the move. Ctrl or Meta combined with an arrow is likewise consumed as plain chip navigation.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenField/TokenField.tsx
- size: function
- cause: modifier and capability checks happen after accepting the key
- confidence: sure

## The text input overflows narrow token fields
- where: packages/ui/src/components/TokenField/TokenField.module.css:58 (.input)
- scenario: Place a TokenField in a 100px property-panel column at a 16px root font size. The input has a nonshrinking 112px flex basis and a 112px minimum plus the field padding, so it extends outside the frame even when it wraps to a line of its own.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed nonshrinking input minimum
- confidence: sure

## The default token editor shows stale text after an external value change
- where: packages/ui/src/components/TokenField/TokenEditor.tsx:44 (TokenText)
- scenario: Open the editor for a token and let the owner update that same position from "red" to "green", for example after accepting a remote edit. The chip and dialog title read "green", but the input stays at "red" and the next keystroke edits that stale text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor draft initialized from the controlled label only on mount
- confidence: sure

## ToolGroup's flex rule can override the grid requested by columns
- where: packages/ui/src/components/ToolGroup/ToolGroup.module.css:2 (.group)
- scenario: Render four buttons with columns={2}. The element gets both the shared grid class and the local flex class. With the shared tiling CSS loaded first, as in ToolGroup's dependency import order, the equally specific local display rule wins and the buttons stay in one column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolGroup/ToolGroup.tsx
- size: line
- cause: base and grid classes set competing display values
- confidence: sure

## Passing null tools can make the bar edit a different canvas's options
- where: packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:25 (ActiveToolOptionsBar)
- scenario: The host passes tools={null} while the explicitly selected canvas has no tools yet. A different canvas has published tools in the shared scope. Although the prop documents scope lookup when omitted, null also falls back, so the bar shows the other canvas's tool and writes its option key into the supplied values store.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback conflates explicit null with omission
- confidence: sure

## Queuing a toast without a region can interrupt an unrelated page transition
- where: packages/ui/src/components/Toast/queue.ts:55 (viewTransitionWrapUpdate)
- scenario: Start a same-document navigation transition, then enqueue a notification on a queue with no mounted region. The toast wrapper starts another document transition and sets the root opt-out class even though no toast can appear. Starting the new transition skips the navigation transition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional document transition for queue updates
- confidence: sure

## The Plain story drops disabled and read-only controls
- where: packages/ui/src/components/ToggleChips/ToggleChips.stories.tsx:38 (Plain)
- scenario: Set disabled or readOnly on the Plain story. Its render function forwards only the accessible name, so the chips still change selection while the Sweep story honors the same settings.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story omits state args when rendering the component
- confidence: sure

## TokenField hides the reason it is held
- where: packages/ui/src/components/TokenField/TokenField.tsx:77 (TokenField)
- scenario: Set readOnly with readOnlyReason="Managed by your workspace". The field collapses access to a boolean and disables its input. A keyboard user can neither focus the field nor discover the reason through its description or tooltip, which the kit specifies for controls held with a reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: access reason and reachability discarded
- confidence: sure

## A fully disabled ToggleChips group makes its reasons unreachable by Tab
- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:48 (ToggleChips)
- scenario: Set disabled and disabledReason on the whole group. ButtonTooltip leaves each chip enabled at the native level so it can explain its hold, but roving focus excludes every aria-disabled chip and gives them all tabindex=-1. A keyboard user cannot reach the reason from outside the group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: roving tab stop skips all reason-bearing chips when the whole group is disabled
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

<!-- done: 20 findings, files read: 25 -->
