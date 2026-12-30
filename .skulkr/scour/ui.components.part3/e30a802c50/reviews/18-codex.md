## Read-only effect cards cannot be opened with the pointer
- where: packages/ui/src/components/EffectList/EffectList.tsx:186 (EffectList)
- scenario: Set readOnly on an EffectList with onSelectionChange and click a closed card number. The list removes the drag press handler, while ReorderHandle only forwards clicks with detail zero to onToggleOpen. The keyboard still opens the card, and the documented read-only behavior says the cards still open and close.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx
- size: function
- cause: pointer activation requires a drag handler
- confidence: sure

## Renaming or toggling a class-based effect strips its methods
- where: packages/ui/src/components/EffectList/EffectList.tsx:31 (edited)
- scenario: Supply items from a class implementing EffectListItem with a prototype method such as describe(), and call that method from renderHeaderEnd. Reordering preserves the instances. Renaming or toggling one passes a spread object to onChange, and the next render throws when it calls the method that EffectListEdited<T> still declares.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: structural cast after a shallow spread
- confidence: sure

## Copied SVG paint servers lose the IDs that their own shapes reference
- where: packages/ui/src/components/DragGhost/ghostCopy.ts:13 (ghostCopy)
- scenario: Drag a DataGrid row whose custom cell draws an inline SVG preview with a local gradient referenced by fill="url(#preview-gradient)". The copy drops the gradient ID without remapping its reference. If the source defines the reference in a shadow root and the ghost is portaled outside it, the ghost cannot resolve the original either, so the preview loses its fill instead of showing the row as drawn.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cloned IDs removed without remapping references
- confidence: likely

## An inline font-size change can leave a FitLabel clipped at its long form
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:239 (useFitScope)
- scenario: In a fixed-size single-line fit room, give the label long and short forms and put the label inside a span whose inline font-size changes using an already loaded face. The long form initially fits, then overflows once the span's font size grows. The room's observed dimensions and the forms stay the same, and the mutation filter omits style, so no shortening pass runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline style changes do not invalidate fit
- confidence: sure

## A hidden fit room records zero as the natural width of its full forms
- where: packages/ui/src/components/FitLabel/fitRoom.ts:60 (prepareRoom)
- scenario: Mount an intrinsic-width fit room inside an inactive tab with display:none on the tab, then show it at a width that needs its short forms. The hidden layout was measured as zero and marked measured. The resize retry can shorten the labels while leaving --fit-natural at zero, so the room loses the width floor the documented CSS needs to keep the box stable as its labels shorten.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx
- size: function
- cause: hidden measurements treated as valid
- confidence: sure

## Floating panels honor drag opt-outs outside the panel
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:53 (isInteractive)
- scenario: Put a FloatingPanel inside a page region marked data-no-drag to opt that region out of its own surrounding draggable surface. Press plain text in the panel. The scan finds the attribute above the panel and refuses to move it even though no child opted out.
- evidence: read
- severity: low
- fix:
- size: line
- cause: composed path scan is not bounded by the panel
- confidence: sure

## Floating panels reject presses on slotted drag surfaces
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:178 (startDrag)
- scenario: Render a panel and a slot in an open shadow root, then supply the panel's drag surface through the slot as light DOM. The native press path contains the panel, but panel.contains(target) is false for the assigned light-DOM node. The portal guard discards the press even though it landed inside the panel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical DOM containment used for a composed press
- confidence: sure

## The Foundations text samples overflow narrow preview panes
- where: packages/ui/src/components/Foundations/Foundations.module.css:61 (.textRow)
- scenario: Open the Text story with about 260px of content width. The fixed 200px token column and 16px gap leave 44px for the text. The auto minimum of the sample track is wider than that for the provided text, so rows overflow the pane instead of keeping their labels and samples visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed token column and intrinsic sample minimum
- confidence: sure

## A separate floating workspace can zoom while its snapped panel stays behind
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:132 (useFloatingBoxes)
- scenario: Use the Workspace setup from FloatingPanel.browser.test.tsx with an explicit containerRef and a bottom-right anchor. Change its scale prop from 1 to 2 without resizing either layout box. The workspace's visual right and bottom edges move, but the observer effect stays attached to the same elements and a CSS transform produces no resize notification. The panel stays at the old corner until another measurement, such as starting a drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transformed geometry invalidated only on box resize
- confidence: sure

## Scale members can miss a replacement web font with the same loaded-face count
- where: packages/ui/src/components/FitLabel/fitScale.ts:257 (fontsLoaded)
- scenario: Fit text with a programmatically loaded FontFace, then replace that face with one whose glyphs have different widths. If the member observes a fixed-size cell and has no probe, as in the ScaleStage story, the cell does not resize. Once the replacement loads, the count of loaded faces equals the last measured count, so the font event is skipped and the old scale remains.
- evidence: read
- severity: low
- fix:
- size: function
- cause: loaded-face count used as a font identity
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

<!-- done: 10 findings, files read: 50 -->
