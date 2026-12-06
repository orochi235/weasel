## Invalid toast TTL warnings retain every distinct value for the life of the module
- where: packages/ui/src/components/Toast/queue.ts:83 (defaultTtl)
- scenario: In development, an app previews a continuously adjustable numeric toast TTL setting and adds a toast after each invalid negative value. Every distinct value leaves a string in the module-level Set, even after the region unmounts and the queue is collected. Warning suppression should use bounded storage.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unbounded module-level warning deduplication
- confidence: sure

## Unmounting an older refusal region can change which mounted region receives refusals
- where: packages/ui/src/components/Toast/refusals.ts:24 (holdRefusals)
- scenario: Mount refusal regions for queues A, B, and A in that order. Unmount the first region. The cleanup removes the last A registration, so the next refusal goes to B even though the newest region, on A, is still mounted.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: registrations identified by queue rather than by mount
- confidence: sure

## Numeric and string chip values can share a React key
- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:55 (ToggleChips)
- scenario: A ToggleChips<string | number> shows chips for 1 and '1', which are distinct selection values. Both children have key '1'. Inserting another chip ahead of them sends reconciliation through its keyed lookup with duplicate identities, so React can reuse the wrong chip or leave an obsolete child. The two values need independent keys.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: string conversion erases the value type
- confidence: sure

## Keyboard navigation and pointer reordering stop working at the TokenField minimum
- where: packages/ui/src/components/TokenField/TokenChip.tsx:44 (TokenChip)
- scenario: With reorder enabled, two tokens and minItems={2}, focus the first chip and press Right or Alt+Right, or drag it to the right. Nothing moves. At the minimum there is no remove button, so Badge renders a native button and drops labelProps, which carry both the keyboard and pointer handlers.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: label event props are forwarded only to a split badge
- confidence: sure

## Focus requests miss tokens rendered as native buttons
- where: packages/ui/src/components/TokenField/tokenFocus.ts:9 (labelOf)
- scenario: With two tokens and minItems={1}, delete the second by keyboard. The remaining chip becomes a native button. The focus effect searches its descendants for a role or explicit tab index, misses the button itself, and focuses the text field instead of the remaining chip.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: focus lookup assumes the target is a descendant with explicit attributes
- confidence: sure

## A TokenField editor stays writable after the field becomes read-only
- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open a token editor, then switch the field to readOnly or disabled while keeping its value. The editor stays open and typing still calls onChange. A token that becomes locked after opening has the same problem. The current hold and lock should govern an already open editor.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: edit permission checked only when opening
- confidence: sure

## A removed token's editor can reopen on a later addition
- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open the last chip's editor in a controlled field, then have the host remove that last chip. The dialog disappears, but editing retains the index. When the host appends a different token at that index, the editor opens on it without a press.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: an invalid edit index is hidden without clearing edit state
- confidence: sure

## Removing an earlier token can make the editor overwrite a neighboring token
- where: packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)
- scenario: Open 'b' in ['a', 'b', 'c'], then have the host remove 'a'. The dialog retargets to 'c' at index 1, and the default editor retains the draft for 'b'. The next keystroke writes that draft over 'c'. A list update that invalidates the edited position should close the editor or preserve its target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenEditor.tsx
- size: function
- cause: editor identity follows the array index and its draft survives retargeting
- confidence: sure

## The add input treats IME preedit commas as committed delimiters
- where: packages/ui/src/components/TokenField/tokenDraft.ts:38 (useTokenDraft)
- scenario: An input method emits an intermediate input value containing an ASCII comma while composing. TokenField ignores the composition state on change, so the text before the comma immediately becomes a token, even if the user cancels or replaces the composition. Only committed text should be split.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenField/TokenField.tsx
- size: function
- cause: composition state is checked for keydown only
- confidence: likely

## The TokenField input overflows a field narrower than seven rem
- where: packages/ui/src/components/TokenField/TokenField.module.css:59 (.input)
- scenario: Put a TokenField in a sidebar grid cell with 100px of available width at a 16px root font size. The add input has a 112px minimum and a zero flex shrink factor. Even after wrapping to its own line it extends past the field's right edge.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: fixed minimum and nonshrinking flex basis
- confidence: sure

## A ToolGroup grid can resolve to a flex column
- where: packages/ui/src/components/ToolGroup/ToolGroup.module.css:2 (.group)
- scenario: Render a ToolGroup with columns={2} and four buttons in a build that emits tiling.module.css before ToolGroup.module.css, as suggested by the component's import order. The group and tiles selectors have equal specificity, so the later display:flex wins and the buttons remain in one column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolGroup/ToolGroup.tsx
- size: line
- cause: unconditional flex display competes with the grid display
- confidence: likely

## Explicitly clearing the tools source falls back to unrelated scoped tools
- where: packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:25 (ActiveToolOptionsBar)
- scenario: A host renders the options bar under a provider with Paint active and supplies tools={selectedCanvasTools}, which becomes null when its selected canvas closes. The bar shows the provider's Paint controls and edits their store entries. The prop contract reserves scoped lookup for omission, so an explicitly absent tools source should leave only any supplied children.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: nullish fallback conflates explicit null with an omitted prop
- confidence: sure

## Disabled sweep chip sets still block touch scrolling
- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:51 (ToggleChips)
- scenario: Start a vertical scroll on a disabled or read-only ToggleChips with sweep enabled inside a scrolling inspector. Every chip fails usable, so the gesture cannot sweep, but the group's sweep class still sets touch-action:none and prevents the inspector from scrolling.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: touch gesture reservation ignores whether the set accepts input
- confidence: sure

## An Alt-sweep can turn off a chip that became disabled during the drag
- where: packages/ui/src/components/ToggleChips/ToggleChips.tsx:81 (ToggleChips)
- scenario: Start an Alt-sweep on A when A alone is selected and B and C are enabled. Once the first step turns all three on, have the host disable C in response, then continue the drag onto B. The next solo step turns C off even though it is now disabled. Hit testing consults current usability, but the write still includes every chip that was usable at the press.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx, packages/ui-input/src/selection.ts
- size: function
- cause: solo sweep write set freezes item eligibility at pointer-down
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

<!-- done: 14 findings, files read: 25 -->
