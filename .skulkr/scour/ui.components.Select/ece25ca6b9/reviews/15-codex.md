## An open Select stops realigning after four corrections
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:78 (AlignOverTrigger)
- scenario: Hold a controlled Select open and cycle its selected key through short rows at mid-viewport. Each change needs a different vertical offset, but the popover's text stays identical. After four corrections the effect returns before measuring the new selected row, so the popup sticks at an earlier row's offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifetime pass counter keyed only by list text
- confidence: sure

## Trigger press listeners can survive teardown and accumulate
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:230 (useTriggerPress)
- scenario: Press the trigger, leave the browser window and release elsewhere without a pointerup or pointercancel reaching that window. Both window listeners stay installed, even if the Select unmounts. Repeated presses with missed releases accumulate independent listener pairs. The outstanding press should be cleared on loss of the pointer sequence or teardown.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-press global listeners only clean up on matching events
- confidence: sure

## A parent render moves a settled popup after the user scrolls
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:109 (AlignOverTrigger)
- scenario: Open a long list with its selected option near the middle of the viewport, scroll the list down one row, then let an unrelated parent state update rerender Select. The settled flag prevents scrolling the row back into view, but the effect measures its new scrolled position and increases the popup offset. The popup jumps down even though the trigger and options stayed put.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settled alignment still derives placement from live scroll position
- confidence: sure

## Cancelling the opening press can swallow a later click
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:210 (useKeepOpeningRelease)
- scenario: Open the popup on mouse-down, cancel that pointer sequence while the popup remains open, then quickly click the row at the opening point with the same mouse. The document listener retains the cancelled press and swallows the new pointerup when it falls within the original time and distance limits. Cancelling the opening press should disarm the listener immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the release guard ignores pointercancel
- confidence: sure

## A conditional false icon reserves space and switches the whole popup to icon layout
- where: packages/ui/src/components/Select/optionLabels.tsx:49 (withIcon)
- scenario: Pass `icon={showIcon && <Icon />}` to SelectItem with showIcon false, or use the same expression on an options entry. React draws no icon, but the helper emits an empty span with an inline margin. The list detects that span as an icon and switches every row to the grid layout, even disabling requested center alignment for an over popup.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: absent icon check omits boolean React nodes
- confidence: sure

## Icon labels unfold in the opposite direction when the popup portals out of an RTL subtree
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:92 (AlignOverTrigger)
- scenario: Open a selected icon row from a Select inside a local `dir="rtl"` subtree of an LTR page, using a portal outside that subtree. The trigger shows the icon on the right of its text. The popup positions using an icon edge, but the icon table still uses the portal's LTR direction, so its text appears on the right of the icon and cannot line up with the trigger text.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: popup grid inherits portal direction instead of trigger direction
- confidence: likely

## Long option labels can push the popup wider than the viewport
- where: packages/ui/src/components/Select/Select.module.css:115 (popover sizing)
- scenario: Put a fill-width Select on a narrow screen and give it an option containing a long filename. The trigger truncates the name, but the portaled popup has only a minimum width and the option label is nowrap. The popup can size to the unbroken label and overrun the viewport, so the row's ellipsis has no usable width constraint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no viewport-relative inline size limit on the popup
- confidence: likely

## Resizing the window leaves the over popup clamped to its old viewport
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:57 (AlignOverTrigger)
- scenario: Open an over popup near the bottom of the window with enough room for the full list, then reduce the window height while the popup stays open. React Aria can update its positioning, but the over offset was computed against the old viewport and flipping is disabled. The popup can lose visible rows even when there is room to move it up, since the alignment effect has no viewport resize subscription.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport-dependent nudge measured only on component renders
- confidence: likely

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
<!-- done: 8 findings, files read: 11 -->
