## EasingPicker loses a property row's accessible label when the label contains markup
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:47 (EasingPicker)
- scenario: Put the picker in a group PropertyRow with label={<span>Fade ease</span>}. The picker hides its own label and names its select “Easing”, although the row renders “Fade ease” and the picker documents that the row supplies its name.
- evidence: read
- severity: low
- size: function
- cause: string-only row label lookup
- confidence: sure

## Renaming a generic EffectList item can violate its caller's item type
- where: packages/ui/src/components/EffectList/EffectList.tsx:128 (patch)
- scenario: An EffectList accepts items of a discriminated union where one kind has a fixed name, such as {kind: 'source', name: 'Source'}, and onChange stores the returned items as that union. Typing into the default rename field emits an item of kind source with an arbitrary name. The declared T[] result must preserve the caller's item invariants.
- evidence: read
- severity: medium
- size: design
- cause: merging base-type patches into arbitrary subtypes
- confidence: sure

## The None button stays enabled when the swatch is read-only
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:165 (FillStrokeSwatch)
- scenario: Render a read-only swatch with all three action callbacks. Swap and Default are disabled, but None is presented as an actionable toggle and accepts keyboard activation even though its gated callback ignores the action.
- evidence: read
- severity: low
- size: line
- cause: omitted read-only button attributes
- confidence: sure

## FitLabel keeps the old fit when a same-depth JSX label changes
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:224 (FitLabel)
- scenario: A constrained status line shows the abbreviated form of a label whose full and short forms are spans. Change the full span's text to a shorter string that fits in the same room. With the same form count and box size the label keeps showing the abbreviation because the new full form is never tried.
- evidence: read
- severity: medium
- size: design
- cause: JSX label registrations keyed only by form count
- confidence: sure

## A scale stage loses its scale when the scope host element is replaced
- where: packages/ui/src/components/FitLabel/fitScale.ts:224 (useScaleStage)
- scenario: Keep useFitScope mounted with the same scale options while switching its ref from one host element to another. If the cells still need the same 0.75 scale, the new host has no shared custom property and its cells render at their fallback scale. The stage stays attached and its equal-scale check skips writing the replacement host.
- evidence: read
- severity: medium
- size: function
- cause: cached scale is independent of publication host
- confidence: sure

## Fit rooms stay marked spent after overflow stops at the same width
- where: packages/ui/src/components/FitLabel/fitRoom.ts:65 (settleSpent)
- scenario: A fixed-width scope with a single label reaches its last form, while a sibling icon group inside the room contributes to overflow. Hide the icon group on a scope rerender and the remaining content fits. Even if the room is rechecked, the spent attribute persists because the client width did not increase.
- evidence: read
- severity: low
- size: function
- cause: spent invalidation checks width alone
- confidence: sure

## Drag travel uses the wrong scale when a custom container is transformed separately
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:114 (begin)
- scenario: Render a panel and a separately scaled 2× workspace as siblings inside a positioned wrapper. Pass the workspace as containerRef. The panel's left and top are in the wrapper's unscaled coordinate system, but dragging 40 client pixels moves it 20 CSS pixels. Away from snaps and edges the panel should follow all 40 client pixels.
- evidence: read
- severity: medium
- size: function
- cause: drag delta converted in the container's coordinate space
- confidence: sure

## A changed containing block leaves an explicit container's origin stale
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:103 (useFloatingBoxes)
- scenario: Use containerRef and change a static wrapper around the panel to position: relative during a React render. The panel and explicit container keep their identities and sizes. The new offset parent shifts the origin of left and top, but the layout effect skips measuring it and neither ResizeObserver has a size change to report, so the panel jumps away from its anchor.
- evidence: read
- severity: medium
- size: function
- cause: measurement identity omits the containing block
- confidence: sure

## Files read

packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts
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
packages/ui/src/components/FloatingPanel/floatingBoxes.ts
packages/ui/src/components/FloatingPanel/index.ts
packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
packages/ui/src/components/FontOptions/fontOptions.ts
<!-- done: 8 findings, files read: 46 -->
