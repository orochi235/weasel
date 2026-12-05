## A hold tooltip ignores a control that was already focused when it became held
- where: packages/ui/src/components/Disabled/HoldReason.tsx:36 (useHoldReason)
- scenario: Focus an input and turn on read-only with a reason while it retains focus → the description updates, but the tooltip stays closed until another focus or pointer event. Changing a reason while its tooltip is open also closes it with focus still inside.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listeners require a new focus event
- confidence: sure

## Pointer exit closes a hold tooltip while its control still has focus
- where: packages/ui/src/components/Disabled/HoldReason.tsx:68 (follow)
- scenario: Tab to a held control, move the pointer over it, then out while keeping keyboard focus → the reason disappears even though focus still calls for the tooltip. Likewise tabbing away closes a reason over which the pointer remains.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hover and focus share an unconditional close handler
- confidence: sure

## Shared hold tests miss a broken edit path on an enabled control
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:57 (describeHold)
- scenario: A composite control stops drag editing when enabled while its keyboard path still calls onChange → the enabled fixture passes because its single changed flag only proves that at least one attempted path worked.
- evidence: read
- severity: low
- fix:
- size: design
- cause: aggregate assertion across input paths
- confidence: sure

## The facet-tree story points closed disclosures at missing panels
- where: packages/ui/src/components/Disclosure/Disclosure.stories.tsx:57 (FacetTree)
- scenario: Open the story with Plates shut, or close Brackets → the button exposes an aria-controls ID whose element is absent. The relationship should continue to identify its hidden panel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: controlled element unmounted on collapse
- confidence: sure

## A drag ghost can add invisible controls to the tab order
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:36 (DragGhost)
- scenario: Supply a copy of a dragged row with its focusable action button, as the children prop permits → pointer-events and aria-hidden leave the button keyboard-focusable while hiding it from assistive technology.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: visual ghost subtree remains focusable
- confidence: sure

## The easing plot clips overshoot from built-in Back curves
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:43 (EasingPicker)
- scenario: Select easeOutBack or easeInBack → samples outside the unit interval are mapped outside the SVG viewport and clipped, hiding the overshoot or anticipation the preview is meant to show.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed unit-range SVG viewport
- confidence: sure

## Disabling an effect list during a pending press still opens its card
- where: packages/ui/src/components/EffectList/EffectList.tsx:91 (EffectList)
- scenario: Press an enabled card number, disable the list before releasing, then release without dragging → the drag hook calls the latest onPress and selection changes even though the disabled number refuses a direct click.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pending press callback skips disabled check
- confidence: sure

## Effect-list switch soloing can lose Alt on a label click
- where: packages/ui/src/components/EffectList/EffectCard.tsx:60 (EffectCard)
- scenario: Alt-click the painted switch track rather than the hidden input → the track click reaches the containing label, then label activation forwards a click to the input. If that forwarded click has no Alt modifier, its capture overwrites the stored modifier before onChange, and the card toggles instead of soloing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unfiltered label activation overwrites gesture modifiers
- confidence: likely

## A held nested effect list forwards reorder keys to its editable parent
- where: packages/ui/src/components/EffectList/EffectList.tsx:110 (EffectList)
- scenario: Focus a name or number in a read-only inner list inside an editable outer card and press Alt+Down → the inner list returns without consuming the key and the outer card moves. The shortcut is aimed at the containing inner list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held check runs before shortcut ownership
- confidence: sure

## Read-only fill and stroke buttons announce themselves as disabled while still changing target
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:130 (FillStrokeSwatch)
- scenario: Tab to or activate the Stroke chip on a read-only swatch → the chip reports aria-disabled even though it can and does set the active slot. It also advertises a dialog that cannot open in this state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint-editor hold attributes applied to slot selection
- confidence: sure

## A pointer press can report a fill or stroke target change twice
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:82 (Chip)
- scenario: Click an unfocused Stroke chip while Fill is the target in a browser that focuses clicked buttons → onFocus reports Stroke and onClick reports Stroke again. A consumer that records target changes runs its side effects twice for the single change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus and click independently report the same target
- confidence: sure

## A removed effect card can still cause a reorder callback
- where: packages/ui/src/components/EffectList/EffectList.tsx:89 (EffectList)
- scenario: Drag B, have the controlled owner remove B before release, and drop → the list reports onChange with a new array containing the same remaining items in the same order. The reorder hook treats an empty set of surviving indices as a non-noop, and moveItems silently discards the missing index. No item moved.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reorder callback does not require a surviving source
- confidence: sure

## An effect-list keyboard reorder can steal focus on a later unrelated render
- where: packages/ui/src/components/EffectList/EffectList.tsx:105 (EffectList)
- scenario: Press Alt+Down in a name field with a controlled owner that defers or ignores the requested move, then Tab away before the next list render → that render focuses the old name field even if no reorder occurred.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: refocus marker survives without a matching committed move
- confidence: sure

## FitLabel does not refit when replacement forms have the same count
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:217 (FitLabel)
- scenario: Fit Uppercase / AA in a room narrow enough to show AA, then change the same label to Bold / B in that fixed-width room, where Bold fits → the label still shows B because registration never changes and the room never resizes. A longer replacement can likewise overflow at the full form without triggering a refit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fit registrations track form count alone
- confidence: sure

## Fit scope measurements stay attached to a replaced element
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:74 (useRoomObserver)
- scenario: Keep the scope hook and labels mounted while a forwarded ref switches from one wrapper element to another of different width → the observer remains attached to the old wrapper when the ref object and registration depth stay the same, so later resizing the new wrapper does not refit it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observation keyed to ref identity instead of its target
- confidence: sure

## Nested fit scopes can publish a natural width measured from shortened text
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:181 (useFitScope)
- scenario: Mount an inner scope inside an already-shortened outer scope → the inner scope's own step is zero while the displayed step is positive, so it caches a shortened width as the full width. When the outer scope later expands, the inner floor is still too small.
- evidence: read
- severity: low
- fix:
- size: function
- cause: natural measurement uses local step rather than rendered step
- confidence: sure

## A formerly measurable scale member can keep all its peers shrunk
- where: packages/ui/src/components/FitLabel/fitScale.ts:161 (ScaleStage.flush)
- scenario: A shared member needs scale 0.5, then hides without leaving the scope and returns null on its resize measurement → its old 0.5 remains in the shared minimum and visible peers stay shrunk.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: null measurements do not invalidate previous fits
- confidence: sure

## ScaleStage can miss a resize before the first observer delivery
- where: packages/ui/src/components/FitLabel/fitScale.ts:199 (ScaleStage.resized)
- scenario: Join and measure a member in a layout effect, then have another layout effect narrow it before the first ResizeObserver delivery → the first reported size is taken as a baseline without a measurement, so its stale scale survives until another resize or font load.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first observation assumes the measured and reported sizes match
- confidence: sure

## A floating panel suppresses text selection in content that opts out of dragging
- where: packages/ui/src/components/FloatingPanel/FloatingPanel.module.css:4 (.panel)
- scenario: Put a readout in a span marked data-no-drag and drag across it to copy its text → the drag handler correctly leaves the press alone, but the panel's user-select rule still blocks text selection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: selection suppression also covers opted-out content
- confidence: sure

## The drag ghost story starts a drag on a right-button press
- where: packages/ui/src/components/DragGhost/DragGhost.stories.tsx:25 (Chip)
- scenario: Hold the secondary mouse button on the story chip and move past the drag threshold → the story displays a drag ghost because neither its handler nor startThresholdDrag filters the initiating button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing primary-press check
- confidence: sure

## The stroke chip captures clicks through its transparent center
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.module.css:100 (.trigger)
- scenario: Click the fill paint visible in the part of the stroke frame's hole that overlaps the fill chip → the stroke's full-square invisible button receives the click and opens the stroke editor. The mask only affects the painted well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit area ignores the stroke well's mask
- confidence: sure

## Files read

packages/ui/src/components/Disabled/Disabled.tsx
packages/ui/src/components/Disabled/HoldReason.tsx
packages/ui/src/components/Disabled/controlHold.tsx
packages/ui/src/components/Disabled/index.ts
packages/ui/src/components/Disabled/nativeHold.ts
packages/ui/src/components/Disabled/racHold.ts
packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx
packages/ui/src/components/Disclosure/Disclosure.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.tsx
packages/ui/src/components/Disclosure/Disclosure.tsx
packages/ui/src/components/Disclosure/index.ts
packages/ui/src/components/DragGhost/DragGhost.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.tsx
packages/ui/src/components/DragGhost/DragGhost.tsx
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

<!-- done: 21 findings, files read: 46 -->
