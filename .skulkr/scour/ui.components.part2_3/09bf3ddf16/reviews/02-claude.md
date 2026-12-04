## A contained modal traps focus for the whole document while inerting only its root, so controls outside the root can be clicked but never keep focus
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:134 (ContainedModal)
- scenario: a `Dialog` opens in a contained portal (an `OverlayPortalProvider contained` around one panel). `inertOutside` makes inert only what `root` holds, which leaves the rest of the page live on purpose. But `<FocusScope contain>` has no scope: React Aria's containment listens for focus on the document and moves focus back into the modal whenever it lands anywhere outside the scope. So a text field elsewhere on the page takes the click and then loses focus straight away, and typing into it is impossible while the modal is open. Buttons outside still fire their clicks. Pointer input and keyboard focus end up disagreeing about where the modal's reach ends. Containment should stop at `root`: drop `contain` and keep Tab cycling inside the modal with a key handler, or bring focus back only when it leaves for somewhere inside `root`.
- evidence: read (ContainedModal; the behavior of React Aria's `FocusScope contain` is from memory of its source)
- severity: medium
- size: function
- cause: focus containment scoped to the document, not to the root
- confidence: likely

## In a contained portal, `isEntering`/`isExiting` set the data attributes, but the stylesheet's fade never runs
- where: packages/ui/src/components/Dialog/Dialog.module.css:23 (.overlay[data-contained])
- scenario: `Dialog` passes `isEntering`/`isExiting` through to `ContainedModal`, which sets `data-entering`/`data-exiting` on the overlay. docs/unruled.md (2026-11-20) records that this is done so those props work. But `.overlay[data-contained] { opacity: 1 }` has the same specificity as `.overlay[data-entering], .overlay[data-exiting] { opacity: 0 }` and comes later in the file, so it wins. A contained overlay given `isEntering` shows at full opacity, not at 0 as the non-contained overlay does. The props are effectively dropped on this path, with no warning.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Dialog/Dialog.module.css
- size: line
- cause: rule order at equal specificity
- confidence: sure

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
