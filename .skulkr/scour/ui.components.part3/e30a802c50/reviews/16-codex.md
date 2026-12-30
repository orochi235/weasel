## Trigger-controlled overlays drop their own open-change callback
- where: packages/ui/src/components/Dialog/useOpenState.ts:33 (useOpenState)
- scenario: Mount a ContainedModal under a DialogTrigger with onOpenChange on the modal to observe dismissal. Dismissing closes the trigger through its state, but the modal callback never runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trigger state returned without composing the callback
- confidence: sure

## Drag copies can show a selection in a cleared single-select
- where: packages/ui/src/components/DragGhost/ghostCopy.ts:36 (copyLiveState)
- scenario: Drag a DataGrid row containing a native single-select cleared with selectedIndex = -1, as a form reset or clear action can do. Copying selected flags onto the cloned select invokes its default-selection behavior and can leave the first enabled option visibly selected while the original is blank.
- evidence: read
- severity: low
- fix:
- size: line
- cause: per-option writes trigger single-select normalization
- confidence: likely

## A held EffectList can resume a drag that began before the hold
- where: packages/ui/src/components/EffectList/EffectList.tsx:112 (EffectList)
- scenario: Start dragging a card, make the list read-only, then make it editable again before releasing. The drop preview remains active during the hold and the release can reorder the cards. The shared reorder hook supports canceling the current press for the rest of its lifetime through reorderRefused, which this list omits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold status is supplied to new handles but omitted from the active drag
- confidence: sure

## A canceled Alt press can make the next assistive click solo a card
- where: packages/ui/src/components/EffectList/EffectCard.tsx:67 (EffectCard)
- scenario: Alt-press a card's switch, drag off it, and release without activating it. A subsequent unmodified click dispatched directly by assistive technology or by HTMLInputElement.click() has no pointerdown or keydown to clear the stored Alt state, so it solos the card instead of toggling it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: modifier state survives a canceled press
- confidence: sure

## Replacing a loaded font with another can leave a scale member stale
- where: packages/ui/src/components/FitLabel/fitScale.ts:261 (ScaleStage.fontsLoaded)
- scenario: Swap one loaded FontFace for another while a scale member's fixed cell box stays the same. A member using the supported measure callback to read text widths without a probe misses the replacement when the new face finishes loading, because the number of loaded faces is again identical. Its shared scale can remain too large and clip the new text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: loaded face count is used as a font identity
- confidence: sure

## A fit scope suppresses a genuine size change after a font measurement
- where: packages/ui/src/components/FitLabel/fitScale.ts:286 (ScaleStage.resized)
- scenario: A scale member measures a fractional content-box dimension with getBoundingClientRect in an untransformed fixed cell. A web font finishes loading and the stage measures, then the cell changes from 100.4px to 100.2px before the re-armed observer delivers. Both widths round to the same clientWidth, so the observer drops the real resize and the measure callback keeps the scale for the wider box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: integer client size stands in for the observed size
- confidence: sure

## A floating panel tracks stale coordinates when its separate container moves
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:100 (useFloatingBoxes)
- scenario: Use the exported hook with a containerRef pointing to a workspace inside a scrollable area and an absolutely positioned panel outside the scroller. Scroll the workspace while its size stays the same. The floating panel stays at the old position because the origin is only recomputed when an observed box resizes, the element identities change, or a drag begins.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize observations do not track container position
- confidence: sure

## FloatingPanel blocks touch scrolling in its interactive children
- where: packages/ui/src/components/FloatingPanel/FloatingPanel.module.css:11 (.panel)
- scenario: Place a FloatingPanel inside a scrollable host and swipe on a link or a `data-no-drag` help paragraph in the panel on a touch device. The panel declines to drag, but its touch-action:none still blocks the host's native scrolling. The same swipe immediately beside the panel scrolls the host.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
- size: design
- cause: touch suppression is applied to the entire panel
- confidence: likely

## Font family options conceal a different weight or style used within the same family
- where: packages/ui/src/components/FontOptions/fontOptions.ts:30 (currentLabel)
- scenario: Select 700 italic for a family with only a 400 normal atlas. The resolver can serve the family's own atlas as a stand-in, reporting that variant in resolved with substituted unset. The picker shows only the family name even though its contract says a listed value with a missing variant names what paints.
- evidence: read
- severity: low
- fix:
- size: function
- cause: same-family fallback ignores the resolved variant
- confidence: sure

## The Colors gallery's headers drift from their swatches in a narrow pane
- where: packages/ui/src/components/Foundations/Foundations.module.css:244 (.colorsRow)
- scenario: Narrow the Colors story until the swatches wrap. The two swatch columns have min-content floors calculated separately for each row, so a row containing a translucent eight-digit hex value can size its columns differently from an opaque row and from the Night and Day headers. The columns should remain aligned while the token text ellipsizes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent grids resolve column minima from each row
- confidence: sure

## A fit room stays marked spent after a resize that gives content enough room on the other axis
- where: packages/ui/src/components/FitLabel/fitRoom.ts:92 (settleSpent)
- scenario: Use the documented custom overflows predicate for content laid out on a curve, where increasing the height at a fixed width gives the curve more usable space. After the room was spent at the shortest forms, increase its height until its content fits. The resize rechecks the room, but the old spent mark remains because inline width did not grow. A host using the mark to show overflow UI can still show it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx
- size: design
- cause: only inline growth can clear spent state on the resize path
- confidence: sure

## Files read

packages/ui/src/components/Dialog/useOpenState.ts
packages/ui/src/components/Disclosure/Disclosure.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.tsx
packages/ui/src/components/Disclosure/Disclosure.tsx
packages/ui/src/components/Disclosure/index.ts
packages/ui/src/components/DragGhost/DragGhost.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.tsx
packages/ui/src/components/DragGhost/DragGhost.tsx
packages/ui/src/components/DragGhost/ghostCopy.ts
packages/ui/src/components/DragGhost/index.ts
packages/ui/src/components/DragGrip/DragGrip.stories.module.css
packages/ui/src/components/DragGrip/DragGrip.stories.tsx
packages/ui/src/components/DragGrip/DragGrip.tsx
packages/ui/src/components/DragGrip/index.ts
packages/ui/src/components/EasingPicker/EasingPicker.module.css
packages/ui/src/components/EasingPicker/EasingPicker.stories.tsx
packages/ui/src/components/EasingPicker/EasingPicker.tsx
packages/ui/src/components/EasingPicker/index.ts
packages/ui/src/components/EffectList/EffectCard.tsx
packages/ui/src/components/EffectList/EffectList.module.css
packages/ui/src/components/EffectList/EffectList.stories.module.css
packages/ui/src/components/EffectList/EffectList.stories.tsx
packages/ui/src/components/EffectList/EffectList.tsx
packages/ui/src/components/EffectList/index.ts
packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.module.css
packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.stories.tsx
packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx
packages/ui/src/components/FillStrokeSwatch/index.ts
packages/ui/src/components/FitLabel/FitLabel.stories.module.css
packages/ui/src/components/FitLabel/FitLabel.stories.tsx
packages/ui/src/components/FitLabel/FitLabel.tsx
packages/ui/src/components/FitLabel/fitRoom.ts
packages/ui/src/components/FitLabel/fitScale.ts
packages/ui/src/components/FitLabel/index.ts
packages/ui/src/components/FloatingPanel/FloatingPanel.module.css
packages/ui/src/components/FloatingPanel/FloatingPanel.stories.module.css
packages/ui/src/components/FloatingPanel/FloatingPanel.stories.tsx
packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
packages/ui/src/components/FloatingPanel/dragPlacement.ts
packages/ui/src/components/FloatingPanel/floatingBoxes.ts
packages/ui/src/components/FloatingPanel/index.ts
packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
packages/ui/src/components/FontOptions/fontOptions.ts
packages/ui/src/components/FontOptions/index.ts
packages/ui/src/components/Foundations/Foundations.module.css
packages/ui/src/components/Foundations/Foundations.stories.tsx
packages/ui/src/components/Foundations/colors.story.tsx
packages/ui/src/components/Foundations/fontFamilies.story.tsx

<!-- done: 11 findings, files read: 50 -->
