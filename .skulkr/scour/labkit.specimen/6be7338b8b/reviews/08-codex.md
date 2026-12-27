## Text-style undo history grows without a limit
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:40 (useStyleHistory)
- scenario: Leave the theme preview mounted and keep pressing Bold or Italic while comparing themes. Each press retains another snapshot and copies the entire past array, so both retained memory and the cost of toggling keep increasing. The preview should keep a bounded undo history.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: uncapped history array
- confidence: sure

## The right sidebar moves to the left in an RTL specimen
- where: packages/labkit/src/specimen/PanelsAndRows.tsx:49 (PanelsAndRows)
- scenario: Mount the public Specimen under a host with dir="rtl". The flex row puts its second child at physical left, while Sidebar's side="right" applies a border on physical left. The supposed right sidebar lands on the left with its divider on the outer edge. It should stay on the physical right with the divider between it and the main area.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/Specimen.less
- size: line
- cause: direction-dependent flex order paired with a physical edge
- confidence: sure

## The Callout trigger cannot dismiss its own open callout
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:28 (OverlaysAndFeedback)
- scenario: Tab to Callout and press Enter to open it, then press Enter again or press Escape without moving focus. The nonmodal callout leaves focus on the trigger. The trigger only sets open to true, and Callout's Escape handler runs within the popover, so neither key dismisses it from the trigger. The plain trigger also never announces its expanded state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open-only trigger with no expanded state or Escape handler
- confidence: sure

## Palette shortcuts bypass the disabled scope
- where: packages/labkit/src/specimen/ToolChrome.tsx:35 (useToolKeys)
- scenario: Wrap Specimen in the UI library's Disabled scope with a reason, which keeps held ActionButtons focusable. Clicking Rect is refused, but pressing R while any of those buttons has focus selects Rect because the listener calls setTool directly. The shortcut should respect the same disabled state as a press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shortcut bypasses the control's disabled check
- confidence: sure

## Resizing the pane can cover the content in a narrow preview
- where: packages/labkit/src/specimen/ToolChrome.tsx:96 (ToolChrome)
- scenario: In a preview whose inner resize box is 240px wide, increase the pane to 220px. The fixed pane and 4px handle leave at most 16px for the main area including its padding. The unbreakable content label crosses the seam. In a narrower box the pane itself is clipped. The pane's maximum should leave usable room for the main area at the current box width.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/Specimen.less
- size: function
- cause: fixed resize bounds ignore the available width
- confidence: sure

## Focus falls out of the specimen when a control replaces itself inside a shadow root
- where: packages/labkit/src/specimen/focusHandoff.ts:22 (useFocusHandoff)
- scenario: Render the public Specimen in a themed component's shadow root and press Enter on the focused Cancel job button. Document.activeElement is the shadow host, so the containment check fails and the replacement Start job button never receives focus. The same happens with Hide panel and Show panel. The focus check should use the root that contains the outgoing control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: focus check reads the document outside the control's shadow root
- confidence: sure

## Undo, Redo, and Save can drop keyboard focus when they disable themselves
- where: packages/labkit/src/specimen/LabChrome.tsx:79 (LabChrome)
- scenario: Tab to Undo in the initial My Trial bar and press Enter. Undo becomes natively disabled and loses focus. The roving toolbar updates its tab stop but does not focus Redo, so the next arrow key cannot navigate the bar. Save does the same after saving. The Text style history also strands focus on its last Undo or Redo. Focus should stay in the toolbar on a control that can still act.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/ButtonsAndToggles.tsx
- size: function
- cause: the focused button disables itself without a focus transfer
- confidence: sure

## The Button specimen presents enabled actions that do nothing
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:79 (ButtonsAndToggles)
- scenario: Activate Save, Cancel, Ghost, or the icon-only Add button by mouse or keyboard. They look enabled and take focus, but dispatch no action and show no result. The specimen's working-state example should give these actions an observable effect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enabled specimen buttons have no handlers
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
<!-- done: 8 findings, files read: 19 -->
