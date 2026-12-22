## Kind and blend-space switches skip the preview callback
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:102 (switchKind)
- scenario: Connect onInput to live artwork and onChange to recording finished edits. A kind switch or blend-space switch calls only onChange, whereas the one-step stop edits send the new value to onInput before onChange. The artwork preview never receives the switched value through its callback.
- evidence: read
- severity: medium
- size: function
- cause: direct commit bypasses the edit protocol
- confidence: sure

## The position field can commit while another pointer holds a drag
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:180 (GradientStops)
- scenario: Hold the opacity slider with a stationary pointer, keyboard-tab back to the stop position, type a value, and press Enter. The opacity press is registered in pressedRangeIn, but it has yet to open the outer color edit. The position callback calls edits.step anyway and commits during the drag, where the edit protocol requires the key edit to be refused.
- evidence: read
- severity: medium
- size: function
- cause: typed position bypasses the pressed-range guard
- confidence: likely

## A replacement stop at the same index and list length inherits the old drag
- where: packages/ui/src/components/GradientEditor/stopParts.ts:13 (stopPart)
- scenario: Start dragging the middle stop of red/green/blue, then apply an undo or external value that replaces green with a new yellow stop while retaining three stops. The part still resolves, so the next drag move sets yellow's offset and Escape can restore green's starting offset onto yellow. A removed target should end the old edit without writing into its replacement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: design
- cause: list length and index serve as stop identity
- confidence: sure

## A zero-radius gradient cannot grow via its radius keys under a rotated view
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:150 (renderForKind)
- scenario: Import an SVG radial gradient with r="0" (readRadialGradient retains zero), then show its handles with an isotropic 90-degree view rotation. Center and edge coincide, so the radius axis falls back to screen +x, which maps to local y. The Right and Up keys cannot grow the radius beyond the floor because every key step remains at the center's local x. The key direction should follow transformed local +x even when the radius is zero.
- evidence: read
- severity: low
- size: line
- cause: keyboard axis is derived from coincident points
- confidence: sure

## Coincident linear endpoints can escape by less than the promised one pixel
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:104 (renderForKind)
- scenario: Import an SVG with coincident linear gradient endpoints and display it with toScreen mapping (x,y) to (-10y,0.1x). Move an endpoint away and return to the starting pixel. At coincidence the floor is measured along screen +x, equivalent to 0.1 local units along y, but separation is applied along local +x, producing only 0.01 screen pixels. The same direction should be used for the measurement and the displacement.
- evidence: read
- severity: low
- size: function
- cause: screen and local fallback directions differ
- confidence: sure

## Selected stops have the same stacking level as ordinary stops
- where: packages/ui/src/components/GradientEditor/GradientStops.module.css:30 (selected thumb rule)
- scenario: Render two stops at the same offset for a hard edge with the earlier stop selected programmatically and neither handle focused. Slider.module.css also gives every ordinary thumb z-index 1, so the later thumb paints on top and gets pointer hits at the common center. The selected stop should be on top as the rule's comment promises.
- evidence: read
- severity: low
- size: line
- cause: selected and unselected stacking levels tie
- confidence: sure

## Deferred normalization loses selection and focus after adding a stop
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:51 (useFocusAfterCommit)
- scenario: A controlled editor applies commits in a later render after quantizing offsets to hundredths. Add at 0.375 and leave focus inside the editor. The stored addition has offset 0.38 and the expected extra stop, but the delayed path rejects it by deep equality and never selects or focuses the new stop. Applying the same quantization synchronously lands the selection because that branch checks only the count.
- evidence: read
- severity: medium
- size: design
- cause: synchronous and deferred commits use different arrival criteria
- confidence: sure

## A coincident conic angle gesture can commit a full-turn representation change
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:189 (renderForKind)
- scenario: Start with a conic angle of 3π/2, drag its angle handle away, then return it to its starting pixel and release. atan2 returns -π/2 at that direction, so the edit compares a different number and commits even though the gesture returned to its start. The edit should preserve the original angle on returning to the start.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: angle reconstruction discards the original turn
- confidence: sure

## Files read

packages/ui/src/components/GradientEditor/GradientEditor.module.css
packages/ui/src/components/GradientEditor/GradientEditor.stories.tsx
packages/ui/src/components/GradientEditor/GradientEditor.tsx
packages/ui/src/components/GradientEditor/GradientHandles.stories.module.css
packages/ui/src/components/GradientEditor/GradientHandles.stories.tsx
packages/ui/src/components/GradientEditor/GradientHandles.tsx
packages/ui/src/components/GradientEditor/GradientStops.module.css
packages/ui/src/components/GradientEditor/GradientStops.tsx
packages/ui/src/components/GradientEditor/StopEditor.tsx
packages/ui/src/components/GradientEditor/handleOverlay.module.css
packages/ui/src/components/GradientEditor/handleOverlay.tsx
packages/ui/src/components/GradientEditor/index.ts
packages/ui/src/components/GradientEditor/stopParts.ts
packages/ui/src/components/GradientEditor/stopTrack.module.css
packages/ui/src/components/GradientEditor/stopTrack.tsx
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts
packages/ui/src/components/GradientEditor/useTrackEdit.ts

<!-- done: 8 findings, files read: 18 -->
