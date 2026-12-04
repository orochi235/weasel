## A ruler split left of the focused band moves the selection but leaves focus on the old DOM slot, so focus and selection land on different bands
- where: packages/ui/src/components/BandEditor/bandCommands.ts:46 (createBandCommands → splitAt, reached from onTrackPointerDown at :55)
- scenario: four bands. Click band 2: it gets focus and the selection. Then click the ruler over band 0. `onTrackPointerDown` calls `preventDefault()`, so focus stays on the band button. `splitAt` inserts a band at index 1 and calls `onSelectionChange(3)`, so the selection follows the band that was band 2. But Slider keys its regions by index (`region-${i}`, SliderRegion.tsx:46). The focused `<button>` at index 2 now draws the band that used to be band 1, and it keeps focus. The focus ring and the screen reader's focus are on one band, the selected highlight is on another, and `x` merges a band that isn't focused. A split should move focus to the selected band's new slot when a band to its right held focus, the way `mergeSelected` hands focus over.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: index-keyed band elements keep focus while indices shift
- confidence: likely

## Band buttons carry `aria-readonly`, which the button role doesn't take
- where: packages/ui/src/components/BandEditor/BandStrip.tsx:78 (renderRegion, `{...hold.focus}`); the hold is built at packages/ui/src/components/BandEditor/BandEditor.tsx:122
- scenario: a read-only `BandEditor`, set through `readOnly` or `<ReadOnly>`. `useControlHold(props)` runs with the default `readonlyRole: true`, so `hold.focus` holds `aria-readonly="true"`. That gets spread onto every band `<button>`. ARIA doesn't allow `aria-readonly` on role button, and the hold fixture says such a target "must not carry it" (holdCases.fixtures.tsx:44). axe reports it as aria-allowed-attr. The range edges (role slider) may carry it; the bands should drop it. BandEditor.hold.test.tsx:31 includes the bodies in `targets`, so the test currently asserts the wrong attribute on them.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandStrip.tsx, packages/ui/src/components/BandEditor/BandEditor.hold.test.tsx
- size: line
- cause: role-blind hold attrs spread onto buttons
- confidence: sure

## The docs say a band-body drag preserves the band's span, but on the default log scale it keeps the band's ratio, not its span
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:95 (BandEditor docblock gesture table); packages/ui/src/components/BandEditor/BandEditor.stories.tsx:101 (DragABandBody label)
- scenario: default `scale: 'log'`, bands `[1/64, 1/24, 1/12, 1/4]`. Drag band 1 to the right. Slider's region drag moves both thumbs by the same track fraction (useRegionDrag.ts:31–37, measured with `valueToFraction`). So `to/from` stays fixed while `to − from` grows. The table says "preserving its span", and the story says "the span is preserved". RangeEdgeHandle's own doc draws exactly this distinction ("on a log scale a locked band keeps its ratio, on a linear one its span"). A consumer who relies on the documented domain span gets a different value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/BandEditor.stories.tsx
- size: line
- cause: doc describes linear behavior only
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
