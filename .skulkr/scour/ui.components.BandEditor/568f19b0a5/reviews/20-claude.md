# Findings: ui.components.BandEditor

## A ruler split left of the focused band moves the selection but leaves focus on the old index, now another band
- where: packages/ui/src/components/BandEditor/bandCommands.ts:51 (createBandCommands, splitAt)
- scenario: Four bands. Click band 2: it takes focus and the selection (`onBandFocus` → `select(2)`). Then click the ruler inside band 0. The ruler's `pointerdown` calls `preventDefault`, so focus stays on the band button. `splitAt` inserts a band at index 1 and moves the selection to 3, so it stays on the same band. But the Slider keys its regions by index (`SliderRegion.tsx:46`, `key={`region-${i}`}`), so the focused DOM button is still region 2, which now draws the old band 1. The focus ring and a screen reader's focused button are now on a band that isn't selected (`aria-pressed=false`), while the highlight and the `x`/`l`/`s` keys act on band 3. Expected: focus and selection stay together, as `mergeSelected` already arranges ("a merged band that held focus hands over both at once"). That means moving focus to `selected + 1` when the focused band is right of the split.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: index-keyed regions; split shifts the selection but not focus
- confidence: likely

## A key edit made during a drag is silently undone when the drag commits
- where: packages/ui/src/components/BandEditor/useBandDraft.ts:94 (seamCommit); packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx:91 (onPointerDown end)
- scenario: Hold a seam drag with the mouse (a band or seam has focus, so keys reach the root's `onKeyDown`) and press `l`, `x` or `s`. `onRootKeyDown` is not gated on a drag, so `lockAt`, `mergeSelected` or `splitAt` commits an edit to `committed` through `onChange`. On release, `seamCommit` rebuilds from `draftRef.current.from`, the band list from before the key, using the Slider's seam values captured at press. `withSeams` copies each band's `locked` and payload from that old list. The commit therefore drops the lock, or restores the merged band, or removes the split, without any message. An edge drag does the same thing: `latest` was fitted from the press-time `committed`, so `onRangeChange` sends the old band list. Expected: band keys are refused while a draft or edge session is active (the root already carries `data-dragging`), or the drag's commit is rebased onto the edited list.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts, packages/ui/src/components/BandEditor/BandEditor.tsx
- size: function
- cause: one-shot key edits are not gated on an active drag
- confidence: likely

## The EditATonesRamp story shows controls it ignores
- where: packages/ui/src/components/BandEditor/BandEditor.stories.tsx:209 (EditATonesRamp)
- scenario: The story inherits meta `args`, so forge offers controls for `min`, `max`, `scale`, `snap`, `ticks` and `display`. Its `render` passes only `args.label` to `TonesWrapper`, which hard-codes `min={0} max={1} scale="linear" display={percent()}` and passes no ticks. Changing any of those controls does nothing. Expected: the story forwards the args it shows, or disables those controls in its `argTypes`.
- evidence: read
- severity: low
- size: function
- cause: render drops story args
- confidence: sure

## Files read
packages/ui/src/components/BandEditor/BandEditor.module.css
packages/ui/src/components/BandEditor/BandEditor.stories.tsx
packages/ui/src/components/BandEditor/BandEditor.tsx
packages/ui/src/components/BandEditor/BandRuler.tsx
packages/ui/src/components/BandEditor/BandStrip.tsx
packages/ui/src/components/BandEditor/DraftGhost.tsx
packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx
packages/ui/src/components/BandEditor/bandCommands.ts
packages/ui/src/components/BandEditor/bands.ts
packages/ui/src/components/BandEditor/index.ts
packages/ui/src/components/BandEditor/retag.ts
packages/ui/src/components/BandEditor/scale.ts
packages/ui/src/components/BandEditor/seamGhost.ts
packages/ui/src/components/BandEditor/track.ts
packages/ui/src/components/BandEditor/useBandDraft.ts
packages/ui/src/components/BandEditor/useTrackPointer.ts

<!-- done: 3 findings, files read: 16 -->
