## Split chrome lists the right side first after switching through Swap
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:82 (LensChrome)
- scenario: With differently labeled base and comparison captures, switch Split → Swap → Split. The compared cell survives under its side key, and the newly mounted base label is appended to the cell store, so chrome lists compared before base while base is on the left.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/lensCells.ts, packages/labkit/src/loupe/lens/LensSlot.tsx
- size: design
- cause: labels follow registration order
- confidence: sure

## Grid disappears on a continuously repainting canvas
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:90 (GridCanvas)
- scenario: Park an 8× Pixels lens on the Trial Clock demo's Orbit canvas at DPR 1, enable Grid, and play the clock. Stack paint notifications increment tick every frame. Each tick invalidates the drawn grid and restarts the 250 ms capture timer, so the stationary lens cannot keep a grid visible while playback continues.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame notifications restart the movement debounce
- confidence: sure

## Difference freezes on a continuously repainting canvas
- where: packages/labkit/src/loupe/lens/LensSlot.tsx:225 (LensDifference)
- scenario: Keep a Split/Swap comparison over a playing timed CanvasStack and switch to Difference. Even with a stationary reticle, each stack paint replaces the capture timer before the 250 ms delay elapses. The canvas stays blank or shows its last completed comparison until playback pauses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame notifications restart the movement debounce
- confidence: sure

## A chrome press can leave the action target on a different lens
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:345 (LensOverlay)
- scenario: Select lens A, then press the label on lens B's chrome. The overlay promises a focus report for presses on chrome, but its press reporter only recognizes .lk-lens-hit and the chrome calls onFocus only when a registered toggle fires. A following Loupe keymap action can still target A after the press on B.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensChrome.tsx, packages/labkit/src/loupe/lens/useFocusReports.ts
- size: function
- cause: chrome focus is reported only on action activation
- confidence: sure

## Parking lenses bypasses the eight-lens limit
- where: packages/labkit/src/loupe/lens/LabLoupe.tsx:53 (createParkedScene)
- scenario: Pass nine distinct parked lenses to createFullLoupe. All nine bodies are inserted when the lab opens, though the loupe guide sets a maximum of eight and the interactive add path enforces it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parked initialization bypasses the count limit
- confidence: sure

## Clone removes IDs that its SVG still references
- where: packages/labkit/src/loupe/lens/cloneSource.ts:146 (stillCopy)
- scenario: Aim a Live clone at an inline SVG with a local gradient or clip path. The copy retains url(#…) but drops the referenced ID. A reference resolved against another trial's definition, or against the source definition after it goes away, cannot reproduce the copied SVG. The cloned reference and definition need to stay paired.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: IDs stripped without rewriting references
- confidence: likely

## Open popovers in a Live clone lose their displayed position
- where: packages/labkit/src/loupe/lens/cloneSource.ts:104 (mirrorState)
- scenario: Inspect an open native popover with no author positioning, such as a trial using a button with popovertarget. The original sits in the viewport's top layer, centered by user-agent popover layout. The clone removes popover and only applies display:block, so the copy lays out at its normal DOM position and the lens aimed at the original popover can show other content.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/Lens.less
- size: design
- cause: visibility is mirrored without top-layer geometry
- confidence: sure

## A stationary standalone lens loses alignment when its container scrolls
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:340 (LensOverlay)
- scenario: Put the WithoutALab story's positioned host in a scrolling page. Scrolling moves the canvas and the reticle by the same amount, so the lens should still show the same canvas patch. The overlay only recalculates the reticle's client point on render and its size observer does not detect position-only changes. The Pixels source measures the canvas at its current position against the old client point, shifting the displayed patch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: client coordinates are cached across container movement
- confidence: sure

## A beneath probe can hit pointer-enabled content inside the lens
- where: packages/labkit/src/loupe/lens/Lens.less:45 (beneath probe styles)
- scenario: A host uses the documented LensRegion render API to display a stage with a control that explicitly sets pointer-events:auto. When a routed source looks beneath a lens at a point covered by that control's magnified copy, the probe suppresses the hit boxes, chrome and zoom, but leaves the slot's descendant eligible. The probe can return the lens's own content instead of the underlying trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: probe suppression omits source content
- confidence: sure

## Files read

packages/labkit/src/loupe/lens/GridCanvas.tsx
packages/labkit/src/loupe/lens/LabLoupe.tsx
packages/labkit/src/loupe/lens/Lens.less
packages/labkit/src/loupe/lens/LensActions.tsx
packages/labkit/src/loupe/lens/LensChrome.tsx
packages/labkit/src/loupe/lens/LensOverlay.stories.tsx
packages/labkit/src/loupe/lens/LensOverlay.tsx
packages/labkit/src/loupe/lens/LensSlot.tsx
packages/labkit/src/loupe/lens/LensZoom.tsx
packages/labkit/src/loupe/lens/ScopeOf.tsx
packages/labkit/src/loupe/lens/cloneSource.ts
packages/labkit/src/loupe/lens/compare.ts
<!-- done: 9 findings, files read: 12 -->
