# Findings: ui.components.part2_3

## A contained Dialog focuses its first button on open, where the portaled Dialog focuses the dialog itself
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:133 (ContainedModal)
- scenario: open a `<Dialog onOpenChange>` inside a contained portal root. `<FocusScope contain restoreFocus autoFocus>` focuses the first tabbable element in a layout effect, which is the built-in Close button (or the first footer button), before `useDialog`'s effect checks whether focus is already inside. The same Dialog outside a contained root goes through React Aria's `ModalOverlay`/`Overlay`, whose FocusScope has no `autoFocus`, so `useDialog` focuses the dialog element instead. The open dialog therefore starts on a different element depending on where it is portaled. In the contained case an Enter or Space keypress that immediately follows closes it through the focused Close button, and a screen reader announces the button instead of the dialog. The fix is to drop `autoFocus` and let `RACDialog` place focus, as the portaled path does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Dialog/ContainedModal.tsx
- size: line
- cause: extra autoFocus on the contained FocusScope
- confidence: likely

## A contained Dialog drops `isEntering`/`isExiting` without warning: the CSS pins its opacity at 1
- where: packages/ui/src/components/Dialog/Dialog.module.css:24 (.overlay[data-contained])
- scenario: `<Dialog isEntering>` in a contained root. ContainedModal sets `data-entering` on the overlay. `.overlay[data-entering]` (opacity 0) and `.overlay[data-contained]` (opacity 1) have equal specificity, and the contained rule comes later, so the scrim never starts at 0 and never fades in or out. The portaled path does fade, through `[data-rac]:not([data-entering])`. Dialog.tsx:96 warns about the props a contained overlay cannot honor (`CONTAINED_UNHELD_OVERLAY_PROPS`), but `isEntering`/`isExiting` are passed through as if they were honored, so they are silently dropped on this path. The fix is either to scope the contained `opacity: 1` to `:not([data-entering]):not([data-exiting])`, or to add both props to the warning list.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Dialog/Dialog.module.css, packages/ui/src/overlays/portalHost.tsx
- size: line
- cause: selector order at equal specificity
- confidence: likely

## `columns="auto"` collapses the list to zero width inside any shrink-to-fit parent
- where: packages/ui/src/components/DetailList/DetailList.module.css:15 (.frame)
- scenario: `<DetailList columns="auto">` inside a box sized by its content: a popover or tooltip, an `inline-block`, a flex item with `flex: none`, or an `auto` grid track. `container-type: inline-size` makes the frame's inline size ignore its content, so the frame shrinks to 0 width, the `@container (min-width: 20rem)` query never matches, and the rows are squeezed or overflow. With `columns={1}` (no frame) the same list sizes itself to its content. The component's docs present `auto` as a drop-in choice and never mention that its parent must have a definite width.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: function
- cause: size containment on a content-sized wrapper
- confidence: likely

## Files read
packages/ui/src/components/DataGrid/index.ts
packages/ui/src/components/DataGrid/rowSort.ts
packages/ui/src/components/DetailList/DetailList.module.css
packages/ui/src/components/DetailList/DetailList.stories.module.css
packages/ui/src/components/DetailList/DetailList.stories.tsx
packages/ui/src/components/DetailList/DetailList.tsx
packages/ui/src/components/DetailList/index.ts
packages/ui/src/components/Dialog/ContainedModal.tsx
packages/ui/src/components/Dialog/Dialog.module.css
packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts
packages/ui/src/components/Disabled/Disabled.stories.tsx

<!-- done: 3 findings, files read: 13 -->
