# Findings: ui.components.BandEditor

## A held (read-only or disabled) BandEditor keeps its drag cursors, and disabled dims only the strip
- where: packages/ui/src/components/BandEditor/BandEditor.module.css:100 (.band), :41 (.ruler), and the `.seam` / `.edge` rules
- scenario: `<BandEditor readOnly … />` or `disabled`. The root gets `data-held`, but this stylesheet has no `[data-held]` rule. Bands still show `cursor: grab` (and `grabbing` on :active), the ruler `crosshair`, and range edges `ew-resize`, though the gates refuse every drag, split and lock. Disabled, only the inner `Slider`'s root dims (its own `.root[data-held='disabled'] { opacity: .5 }`), so the bands fade while the label, the ruler with its tick and end labels, and the range-edge handles stay at full strength, and none of them shows `not-allowed`. Slider, CurveEditor and Timeline each reset cursors and dim the whole root under `data-held`; BandEditor should do the same.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/BandEditor.module.css
- size: function
- cause: no `[data-held]` rules in the editor's stylesheet
- confidence: sure

## A seam drags (or Home/End steps) onto its neighbor, leaving a zero-width band nothing can click or split
- where: packages/ui/src/components/BandEditor/BandStrip.tsx:57 (neighbors bounds)
- scenario: Four bands. Focus seam 2 and press Home, or drag it left past seam 1. `neighbors` returns the neighboring seam's value as an inclusive bound (`resolveBounds` passes the tuple through), so seam 2 lands exactly on seam 1 and band 1 becomes `[x, x]`. Its button is now 0px wide, so it can't be clicked or right-click-locked. `splitBands` needs `from < at < to`, so the ruler and `s` can't split it. The two seams' 11px hit areas stack, and the one on top (the right one, later in the DOM) can't move left because the other seam bounds it. The range ends follow the opposite rule: they stop one `KEY_STEP` short of collapsing (ruled in unruled.md, 2026-11-20, "so Home and End have somewhere to go short of collapsing"). So the same question, how close a boundary may come to its neighbor, gets one answer for edges and another for seams.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/BandStrip.tsx
- size: function
- cause: inclusive neighbor bounds with no minimum gap
- confidence: likely

## Band buttons carry `aria-readonly`, which the button role does not support
- where: packages/ui/src/components/BandEditor/BandStrip.tsx:81 (renderRegion, `{...hold.focus}`)
- scenario: `<BandEditor readOnly />`. `useControlHold(props)` defaults to `readonlyRole: true`, so `hold.focus` includes `aria-readonly: true`, and that is spread onto every band `<button>`. ARIA doesn't allow `aria-readonly` on a button: axe reports `aria-allowed-attr`, and screen readers ignore it or announce it inconsistently. It belongs on the `role="slider"` edges, where it is valid, but not on the bands.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandStrip.tsx, packages/ui/src/components/BandEditor/BandEditor.tsx
- size: line
- cause: one focus-attr bag shared across roles
- confidence: sure

## A touch long-press on a band toggles its lock
- where: packages/ui/src/components/BandEditor/bandCommands.ts:83 (onBandContextMenu)
- scenario: With `onRangeChange` set, on Android Chrome (or any browser that fires `contextmenu` on a long touch), a user holds a finger on a band for about half a second before dragging its body, or just to select it. `contextmenu` fires, `onBandContextMenu` calls `preventDefault` and `lockAt`, and the band's lock flips without the user asking. The handler never checks `pointerType`, and `touch-action: none` on the root does not stop long-press `contextmenu`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandStrip.tsx
- size: function
- cause: contextmenu treated as a right-click whatever the input
- confidence: likely

## A Mac Ctrl+click (a secondary click) on the ruler splits a band
- where: packages/ui/src/components/BandEditor/bandCommands.ts:55 (onTrackPointerDown)
- scenario: On macOS, Ctrl+click on the ruler is a right-click. `pointerdown` arrives with `button: 0` and `ctrlKey: true`; `isPrimaryPress` reads only `button`, so `splitAt` runs and the band underneath is split, and then the native context menu opens over it. The same press on a band selects it before its `contextmenu` locks it.
- evidence: read
- severity: low
- size: line
- cause: ctrlKey not excluded from a primary press on Apple platforms
- confidence: likely

## A ruler-click split ignores tick snapping, which seam and edge drags apply
- where: packages/ui/src/components/BandEditor/bandCommands.ts:58 (onTrackPointerDown)
- scenario: `snap` defaults to true, ticks at 1/12 and so on. Clicking right on the 1/12 notch of the ruler, which is itself the tick strip, splits at the raw pointer value (say 0.0829…), because `splitAt(fromUnit(unitAt(clientX)))` uses the clamped, unsnapped `unitAt`. Dragging a seam to the same spot snaps to 1/12 (Slider `stops` with `stopSnapPx`), and so does an edge drag (`pointerUnit` → `attract`). So pointer → value has a snapped path and an unsnapped one, and a split never lands on the tick the user clicked unless they drag the new seam afterward.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/useTrackPointer.ts
- size: function
- cause: split reads `unitAt`, not the snapped pointer position
- confidence: likely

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

<!-- done: 6 findings, files read: 16 -->
