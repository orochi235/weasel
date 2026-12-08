## Unmounting a pressed Select leaves window listeners behind
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:241 (useTriggerPress)
- scenario: Press a Select in an iframe or a conditional toolbar, then remove it while the mouse is held. Both window listeners survive unmount and retain the hook's press state. If release occurs in another document and the original window receives no matching event, neither listener is removed. Unmount should release both listeners immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listener cleanup depends entirely on a matching pointer event
- confidence: sure

## A canceled opening press can swallow the next pointer release
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:210 (useKeepOpeningRelease)
- scenario: Open an over-trigger menu with a mouse press, then cancel the pointer before releasing it while the menu stays open. The window clears the live press ref, but the menu's capture listener still holds the canceled press. A quick new mouse click at the same position reuses the mouse pointer ID and has its release swallowed as if it ended the opening click. Canceling should disarm the opening-release guard.
- evidence: read
- severity: low
- fix:
- size: function
- cause: capture listener keeps a canceled press
- confidence: sure

## An open popup can stop realigning after a few changes to its selected key
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:61 (AlignOverTrigger)
- scenario: Keep a controlled Select open while changing its selected key several times among visible options. The selected row moves but the popover's textContent stays identical. Each nontrivial correction spends a pass from the same counter. Once the counter passes the cap, subsequent selections keep the previous offset and the selected row no longer lands over the trigger.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: correction budget keyed only by concatenated row text
- confidence: sure

## A settled popup can jump when its parent rerenders after scrolling
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:109 (AlignOverTrigger)
- scenario: Open a long list around its selected row, scroll the list, and trigger an unrelated parent render while it stays open. The settled flag suppresses revealRow but the measurement still uses the selected row's new scroll-relative position. Provided there is room before the viewport clamp, it moves the whole popup by the scroll delta. The list should keep the position the user scrolled it within.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settled alignment still incorporates user scroll
- confidence: sure

## A held Select's trigger is announced as enabled
- where: packages/ui/src/components/Select/Select.tsx:198 (Select)
- scenario: Tab to a Select with disabled and disabledReason set. Its list and changes are blocked and the reason can be announced, but its focusable button has no disabled semantics. A screen reader therefore presents an enabled button that cannot activate. The trigger should expose its disabled state while remaining focusable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forced closed state replaces native disabled without marking the trigger
- confidence: sure

## Re-enabling an uncontrolled Select can reopen its previous popup
- where: packages/ui/src/components/Select/Select.tsx:182 (Select)
- scenario: Open an uncontrolled Select, make it read-only with a reason while open, then remove the hold. The held render temporarily overrides React Aria's open state with false and suppresses onOpenChange. On release of the hold it hands control back to the internal state that opened the list, which can reopen it without a fresh gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary controlled override leaves the uncontrolled open state behind
- confidence: likely

## A narrow selected icon displaces the popup label from the trigger's text column
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:114 (AlignOverTrigger)
- scenario: Select an option with a 12 px icon when another row has a 24 px icon. The trigger's label follows its own 12 px icon, but the list reserves 24 px for all icons. Alignment matches the icons and leaves the selected label displaced by 12 px, despite the over-trigger popup's text-column contract.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/listbox.module.css
- size: function
- cause: measuring the first cell instead of the label column
- confidence: sure

## CSS right-to-left direction puts the trigger's larger inset on the wrong side
- where: packages/ui/src/components/Select/Select.module.css:29 (.trigger:dir(rtl))
- scenario: Render a Select inside a pane that sets direction: rtl in its stylesheet while the document remains semantically LTR. Flex layout puts the value on the right and the caret on the left, but :dir(rtl) looks at HTML directionality and leaves the physical padding at its LTR values. The caret gets the larger inset that belongs to the value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: physical padding reversal follows HTML directionality instead of computed direction
- confidence: sure

## The fallback can stay unflippable after the selected row disappears
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:74 (AlignOverTrigger)
- scenario: Open a selected menu whose trigger bottom is 4 px into the overlay viewport and whose left alignment needs zero cross offset. The top clamp can produce an over-row nudge of {offset: 8, crossOffset: 0}. Clear selection while the list is still open. The fallback recognizes equal numbers and keeps the over-row object, so Select's identity check never enables flipping for the placeholder list.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: fallback comparison uses coordinate equality while flip mode uses object identity
- confidence: sure

## Files read

packages/ui/src/components/Select/Select.fontOptions.stories.module.css
packages/ui/src/components/Select/Select.fontOptions.stories.tsx
packages/ui/src/components/Select/Select.module.css
packages/ui/src/components/Select/Select.stories.module.css
packages/ui/src/components/Select/Select.stories.tsx
packages/ui/src/components/Select/Select.tsx
packages/ui/src/components/Select/alignOverTrigger.tsx
packages/ui/src/components/Select/index.ts
packages/ui/src/components/Select/listbox.module.css
packages/ui/src/components/Select/optionLabels.tsx
packages/ui/src/components/Select/selectItem.tsx
<!-- done: 9 findings, files read: 11 -->
