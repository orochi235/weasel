## DetailRow shows its placeholder only for null/undefined, so `false`, `''` or an empty array leaves a blank value
- where: packages/ui/src/components/DetailList/DetailList.tsx:96 (DetailRow)
- scenario: `<DetailRow label="requires">{deps.map(d => <Code>{d}</Code>)}</DetailRow>` with `deps = []` (the story's own pattern), or `{value && <X/>}` with a falsy value → `children == null` is false, so the `<dd>` renders nothing: no en dash, no `data-empty` muted color. The row should show `placeholder` as it does for a value that "goes", which is what the prop doc promises ("a list whose values come and go").
- evidence: read
- severity: low
- size: line
- cause: emptiness tested as `== null` only, not as "renders nothing"
- confidence: sure

## A dismissable contained Dialog closes on a press anywhere outside its root, and that press still lands on the live page
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:112 (ContainedModal, useOverlay)
- scenario: Dialog under `<OverlayPortalProvider contained>` with `dismissable`. The user clicks a control in the page outside the container (the workshop's sidebar, a toolbar). Nothing covers it, since the scrim covers only the root, so the click both activates that control and, through useOverlay's interact-outside, closes the dialog. With React Aria's modal the underlay takes that press. The container is meant to stand in for the viewport, so a press outside it should leave the dialog alone (or be judged by `shouldCloseOnInteractOutside` defaulting to "inside root only").
- evidence: read
- severity: low
- fix: packages/ui/src/components/Dialog/ContainedModal.tsx
- size: line
- cause: interact-outside not scoped to `root`
- confidence: likely

## `.overlay[data-contained]` forces opacity 1 over `[data-entering]`/`[data-exiting]`, so a contained Dialog's `isEntering`/`isExiting` does nothing visible
- where: packages/ui/src/components/Dialog/Dialog.module.css:24 (.overlay[data-contained])
- scenario: Dialog in a contained portal given `isEntering` (passed through to `data-entering` on its overlay, per the unruled 2026-11-20 call). `.overlay[data-entering]` (0,2,0) sets opacity 0, but `.overlay[data-contained]` (0,2,0) comes later and sets opacity 1, so the overlay never shows its entering/exiting state, unlike the non-contained path where the same attribute fades it.
- evidence: read
- severity: low
- size: line
- cause: equal-specificity rule ordered after the state rules
- confidence: sure

## `--wzl-dialog-left` is applied as `inset-inline-start`, so in a right-to-left page it offsets the box from the right
- where: packages/ui/src/components/Dialog/Dialog.module.css:34 (.overlay > .modal)
- scenario: a consumer sets `--wzl-dialog-left: 120px` (named and documented in the commit as the left edge) in a `dir="rtl"` document → the modal sits 120px from the right edge instead. Either the property should be `left` or the variable should be named for the inline start.
- evidence: read
- severity: low
- size: line
- cause: physical name, logical property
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

<!-- done: 4 findings, files read: 13 -->
