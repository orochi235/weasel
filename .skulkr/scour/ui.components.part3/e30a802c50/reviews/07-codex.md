## A held control loses its reason tooltip when either hover or focus ends
- where: packages/ui/src/components/Disabled/HoldReason.tsx:68 (follow)
- scenario: Tab into a disabled-for-a-reason button, move the mouse over it, then move the pointer away while keyboard focus remains on the button → the tooltip closes even though the control is still focused. Tabbing away while the pointer stays over it also closes it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: shared leave handler with no independent hover and focus state
- confidence: sure

## DisclosureRow's disabled prop leaves its child controls enabled
- where: packages/ui/src/components/Disclosure/Disclosure.tsx:120 (DisclosureRow)
- scenario: Render the facet-tree pattern with disabled on DisclosureRow and a Checkbox as its child → the twisty refuses presses while the checkbox still changes. DisableableProps documents that a container disables everything inside it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: row forwards the hold only to its twisty
- confidence: sure

## DragGhost can put supposedly hidden controls into the tab order
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:36 (DragGhost)
- scenario: Pass a copy of a dragged row containing its reorder button as children, as the component permits → the ghost's button can take keyboard focus despite the ancestor's aria-hidden and pointer-events: none.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: no inert attribute on the ghost subtree
- confidence: sure

## Held easing menus still open and let users attempt changes
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:49 (EasingPicker)
- scenario: Press Space or click a read-only picker or a picker disabled for a reason → the native select still opens and accepts a choice, then React restores the controlled value because the callback is gated. The read-only ARIA attribute does not block native selection.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: hold is enforced after the native select handles input
- confidence: sure

## Easing previews clip curves that overshoot their endpoints
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:43 (EasingPicker)
- scenario: Pick easeOutBack or supply a cubic-bezier with an overshooting y control point → samples above 1 map outside the SVG's fixed 0–100 viewBox and are clipped, hiding the part of the curve that shows the overshoot.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: plot bounds assume normalized output
- confidence: sure

## A pending EffectList press can open a card after the list is disabled
- where: packages/ui/src/components/EffectList/EffectList.tsx:91 (EffectList)
- scenario: Hold down a card number, let a parent disable the list before release, then release without dragging → the existing drag session invokes the current onPress and changes the open card even though disabled presses should be ignored.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: unguarded callback from a pointer session started before the hold
- confidence: sure

## Read-only swatch chips announce disabled paint editors even though the chips still act
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:130 (FillStrokeSwatch)
- scenario: Reach the Stroke chip in a read-only swatch → assistive technology gets an aria-disabled button with a dialog popup, though focusing or activating it still selects Stroke and it can never open the dialog in this state.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: trigger semantics describe the held editing action instead of the available target selection
- confidence: sure

## Clicking fill through the stroke chip's visible hole activates stroke
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.module.css:100 (trigger)
- scenario: Click the upper-left part of the stroke ring's hole where the fill chip shows through → the invisible rectangular stroke button covers the hole and opens the Stroke editor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx
- size: function
- cause: visual ring mask covers the well only
- confidence: sure

## Changing the reason while a control is focused hides the tooltip
- where: packages/ui/src/components/Disabled/HoldReason.tsx:33 (useHoldReason)
- scenario: Focus a disabled button whose reason is "Saving", then update its reason to "Offline" while it remains focused → the old binding closes the tooltip and the new binding waits for another focus or pointer event. It should show the new reason at the existing focus target.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: rebinding clears visibility without restoring current interaction state
- confidence: sure

## A padded DragGhost renders wider than its supplied row width
- where: packages/ui/src/components/DragGhost/DragGhost.module.css:7 (ghost)
- scenario: Pass a dragged row's 160px client rect width in a host with default content-box sizing → the ghost sets width to 160px and adds 2px of horizontal padding, so its visible edges do not match the grabbed row.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: content-box sizing on a ghost with padding
- confidence: sure

## The next EffectList card can hand removal focus to a nested list
- where: packages/ui/src/components/EffectList/EffectList.tsx:97 (EffectList)
- scenario: An outer list has removable=false and the card that will inherit focus is open with a removable nested EffectList in its body. The owner removes a different, focused outer card → the descendant query targets the nested remove button before falling back to the surviving outer card's number.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: focus search includes nested cards
- confidence: sure

## FitLabel does not refit after text changes at the same form count
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:217 (FitLabel)
- scenario: Localize a label from a two-form English label to a two-form translation in a fixed-width scope → even if the new full label overflows, only text changes and the scope sees neither a new registration nor a box resize. Likewise, a shorter replacement can stay stuck displaying its abbreviation.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: label registration invalidates only on form count
- confidence: sure

## A fit scope can keep observing its old DOM element
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:87 (useRoomObserver)
- scenario: A component keeps its ref and useFitScope hook while rendering a new keyed host around the same number of forms → until another dependency changes, the resize effect listens to the old detached element, and resizing the new host does not drive fitting.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: observer follows ref identity instead of the committed element
- confidence: likely

## The last measurable scale remains in force after its member becomes unmeasurable
- where: packages/ui/src/components/FitLabel/fitScale.ts:161 (ScaleStage.flush)
- scenario: A shared member needs 0.5, then is hidden and measures null on the resulting resize while the remaining visible members need 1 → the hidden member's old 0.5 fit still participates, so the visible text stays unnecessarily shrunk.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: a null measurement leaves the previous fit cached
- confidence: sure

## FitScale can round the published scale above the largest fitting value
- where: packages/ui/src/components/FitLabel/fitScale.ts:168 (ScaleStage.resolve)
- scenario: A 500px-wide label fitting a 333.4px room measures 0.6668 → publication rounds it up to 0.667 and produces 333.5px of text, clipping the edge of a tightly fitted label. An arbitrary minimum can also be rounded below the promised floor.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: rounding runs after fitting and clamping
- confidence: sure

## FloatingPanel prevents selecting text in children that opt out of dragging
- where: packages/ui/src/components/FloatingPanel/FloatingPanel.module.css:4 (panel)
- scenario: Render a readout inside the panel with data-no-drag so users can select and copy its text → the drag handler respects the opt-out, but the panel's user-select:none still suppresses selection on that child.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
- size: design
- cause: panel-wide selection suppression ignores the drag opt-out
- confidence: sure

## Removing a fit scope leaves its sizing marks on a separately owned host
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:168 (useFitScope)
- scenario: Mount a fitting controller for an existing host element, then unmount the controller while keeping that host for a replacement view → data-fit-room, data-fit-spent when present, and --fit-natural can survive and keep affecting the replacement view's CSS.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FitLabel/fitRoom.ts
- size: function
- cause: fit room DOM mutations have no teardown
- confidence: sure

## FitScale can miss a resize before its first observer delivery
- where: packages/ui/src/components/FitLabel/fitScale.ts:199 (ScaleStage.resized)
- scenario: A member is measured on join and its room gets narrower before ResizeObserver delivers its initial entry → the first entry records the new size without requesting a fit, leaving the old scale published until a second resize or a font load.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: initial observer entry is assumed to match the earlier synchronous measurement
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

<!-- done: 17 findings, files read: 46 -->
