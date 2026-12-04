## A contained Dialog's `isEntering` sets `data-entering` but the overlay never fades: `[data-contained]` forces opacity 1
- where: packages/ui/src/components/Dialog/Dialog.module.css:24 (.overlay[data-contained])
- scenario: `<Dialog isEntering>` inside a contained portal → ContainedModal renders `data-entering` on the overlay (ContainedModal.tsx:134), but `.overlay[data-contained] { opacity: 1 }` has the same specificity as `.overlay[data-entering] { opacity: 0 }` and comes later, so the entering state has no effect. The prop is silently dropped, and Dialog.tsx does not warn about it either: `CONTAINED_UNHELD_OVERLAY_PROPS` lists only onEnter/onExit/UNSTABLE_deferUntilEntered/render. It should either fade like the portal path or be in the warned list.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Dialog/Dialog.module.css, packages/ui/src/overlays/portalHost.tsx
- size: line
- cause: equal-specificity override wins by order
- confidence: likely

## `columns="auto"` puts the list in an inline-size container, so it collapses to zero width in any shrink-to-fit parent
- where: packages/ui/src/components/DetailList/DetailList.module.css:15 (.frame)
- scenario: `<DetailList columns="auto">` inside a popover, a tooltip, an `inline-block`, an absolutely placed HUD, or a `width: max-content` cell → `container-type: inline-size` makes `.frame` size as if it had no content, so the list renders 0 px wide and its values overflow or wrap one character per line. With `columns={1}` the same content sizes normally. Nothing documents that `auto` needs a parent with a definite width.
- evidence: read (CSS containment semantics; not run)
- severity: low
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: line
- cause: size containment on an intrinsically sized wrapper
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

<!-- done: 2 findings, files read: 13 -->
