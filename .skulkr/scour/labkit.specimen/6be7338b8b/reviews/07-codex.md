## Text style keeps an unbounded undo history
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:40 (useStyleHistory)
- scenario: Leave the theme preview mounted and repeatedly toggle Bold or Italic. Each press retains another style object and copies the entire past array. Memory and the cost of a press keep growing for a two-toggle sample that needs only a bounded undo history.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unbounded snapshot list
- confidence: sure

## Returning to the saved trial through history reports it as unsaved
- where: packages/labkit/src/specimen/LabChrome.tsx:60 (useTrialEdits)
- scenario: Save the initial one-edit trial, Undo, then Redo. Redo restores the exact edit that was saved, but the readout says “1 edit, unsaved” and enables Save again. Undo and Redo should compare the current history position to the saved one.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/cells.test.tsx
- size: function
- cause: saved flag loses the saved history position
- confidence: sure

## Escape leaves the Callout open immediately after keyboard activation
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:28 (OverlaysAndFeedback)
- scenario: Tab to Callout and press Enter, then Escape without moving focus. The nonmodal callout leaves focus on the trigger, while its Escape handler listens inside the popup and the underlying Popover's Escape handler is disabled. The trigger also always sets open to true, so activating it again cannot close the popup.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: opening trigger has no dismissal path
- confidence: sure

## The sidebar docks left in RTL while demonstrating right-side chrome
- where: packages/labkit/src/specimen/PanelsAndRows.tsx:49 (PanelsAndRows)
- scenario: Render the specimen under dir="rtl". The flex row puts the trailing Sidebar on the physical left, but side="right" still gives it a physical left border. The border ends up against the outer box edge instead of between the sidebar and the main area.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/Specimen.less
- size: function
- cause: physical side paired with direction-dependent flex order
- confidence: sure

## Resizing the specimen pane clips it in the narrow preview
- where: packages/labkit/src/specimen/ToolChrome.tsx:96 (ToolChrome)
- scenario: Use the repository's 240px-wide preview and press End on the resize separator. The handle reports 220px, but the specimen's horizontal padding alone leaves only 208px for the box. The pane does not shrink, the main area and handle also take up space, and the box clips the pane. The handle should report and stop at a size the box can actually show.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/Specimen.less
- size: function
- cause: resize maximum ignores available width
- confidence: sure

## Keyboard focus is lost when a specimen control replaces itself inside a shadow root
- where: packages/labkit/src/specimen/focusHandoff.ts:22 (useFocusHandoff)
- scenario: Mount the preview in a shadow root, as labkit supports for embedded surfaces. Focus Cancel and activate it with Enter. The document's activeElement is the shadow host, so the job box fails the containment check. Cancel unmounts and Start job never gets focus. Hide panel and Show panel use the same check.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: focus lookup uses the document instead of the control's root
- confidence: sure

## The demo toast can cover the host application's toast and dismiss button
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:67 (OverlaysAndFeedback)
- scenario: In a host with its own default ToastRegion, keep a host notification visible and press the specimen's Toast button. Both regions place their independent stacks at the bottom-right viewport corner. The new stack can cover the previous toast and its dismiss button even though the specimen queue has refusals disabled. Two mounted specimens can overlap in the same way.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/Specimen.less
- size: function
- cause: independent queues use the same viewport position
- confidence: sure

## An enclosing portal provider can render preview overlays in a different theme
- where: packages/labkit/src/specimen/Specimen.tsx:20 (Specimen)
- scenario: Place a locally themed Specimen inside a host using OverlayPortalProvider with a container outside that theme. Opening its Dialog uses the provider's container, since the portal resolver checks the provider before looking for data-wzl-portal-host. The dialog then inherits the host tokens instead of the specimen's tokens, contrary to the component's preview contract.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: implicit host marker loses to explicit provider
- confidence: sure

## Undo and Redo can eject keyboard focus from both specimen toolbars
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:163 (ButtonsAndToggles), packages/labkit/src/specimen/LabChrome.tsx:79 (LabChrome)
- scenario: Toggle Italic once, tab into History, and activate Undo. That disables the focused button natively and enables Redo. The roving helper moves the tab stop but does not focus the new stop, so the next arrow key cannot reach Redo from the lost focus. The My Trial bar has the same transition on its last Undo or Redo and when Save disables itself.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: focused action becomes natively disabled without handing off focus
- confidence: sure

## Files read

packages/labkit/src/specimen/ButtonsAndToggles.tsx
packages/labkit/src/specimen/Cell.tsx
packages/labkit/src/specimen/Dot.tsx
packages/labkit/src/specimen/EditorsAndPlots.tsx
packages/labkit/src/specimen/FieldsAndPickers.tsx
packages/labkit/src/specimen/LabChrome.tsx
packages/labkit/src/specimen/ListsAndData.tsx
packages/labkit/src/specimen/OverlaysAndFeedback.tsx
packages/labkit/src/specimen/PanelsAndRows.tsx
packages/labkit/src/specimen/PrefsCell.tsx
packages/labkit/src/specimen/Section.tsx
packages/labkit/src/specimen/ShapePanelCell.tsx
packages/labkit/src/specimen/SliderCells.tsx
packages/labkit/src/specimen/Specimen.less
packages/labkit/src/specimen/Specimen.stories.tsx
packages/labkit/src/specimen/Specimen.tsx
packages/labkit/src/specimen/ToolChrome.tsx
packages/labkit/src/specimen/alignItems.tsx
packages/labkit/src/specimen/focusHandoff.ts

<!-- done: 9 findings, files read: 19 -->
