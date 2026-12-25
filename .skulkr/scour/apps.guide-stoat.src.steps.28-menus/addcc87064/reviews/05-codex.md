## Drawing a box inside an entered group inserts it outside the group
- where: apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box. The insert session resolves its parent from the active insertion scope, but the custom commit supplies only the world point to insertSite, making the new box a child of the page. It should land in the entered group and move with it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active insertion scope dropped at commit
- confidence: sure

## Start's color slider announces blue for gradients and custom colors
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)
- scenario: Paint Start pink or use Recolor to give it a fill outside the slider's palette. The slider displays its first stop and supplies blue as its accessible value even though Start has a different fill. The control should communicate that the current fill is outside its palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: out-of-palette sentinel mapped to first color
- confidence: sure

## Resizing through the overview bypasses Stoat's minimum box size
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:301 (StoatEditor)
- scenario: Select the same box in the two editable canvases. Drag its resize handle toward a size below 60 by 40 in the overview. Only the main canvas receives Stoat's clamp behavior, so the overview can commit sizes the main canvas refuses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize behavior attached to one canvas
- confidence: sure

## Open accepts node data that crashes the Stoat renderer
- where: apps/guide-stoat/src/steps/28-menus/file.ts:28 (openFromFile)
- scenario: Open a Stoat save whose Start node has lost its fill record during a JSON edit. The generic scene decoder validates the envelope and graph, but the type arguments do not validate application data. The load replaces the working document and the box painter subsequently reads the missing fill. Open should reject the incompatible document before replacing the working scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked application data at the file boundary
- confidence: sure

## A connector reverses direction when its boxes partially overlap
- where: apps/guide-stoat/src/steps/28-menus/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes with the same vertical center, then move them until their horizontal centers are 90 units apart. Both centers are still outside the opposite box, so the source edge is 60 units from the source center and the target edge is 30 units from it. The arrow is drawn backward through the overlap. With no gap between the facing edges, the connector should suppress that segment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: facing edges are used without checking their order
- confidence: sure

## Files read

apps/guide-stoat/src/steps/28-menus/ActionButton.tsx
apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx
apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
apps/guide-stoat/src/steps/28-menus/DispatchLog.tsx
apps/guide-stoat/src/steps/28-menus/GridField.tsx
apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx
apps/guide-stoat/src/steps/28-menus/PageCaption.tsx
apps/guide-stoat/src/steps/28-menus/Preferences.tsx
apps/guide-stoat/src/steps/28-menus/SelectionList.tsx
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/Stoat.css
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/StylePanel.tsx
apps/guide-stoat/src/steps/28-menus/TreePanel.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/centers.ts
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/commands.ts
apps/guide-stoat/src/steps/28-menus/connect.ts
apps/guide-stoat/src/steps/28-menus/document.ts
apps/guide-stoat/src/steps/28-menus/drawBox.ts
apps/guide-stoat/src/steps/28-menus/edits.ts
apps/guide-stoat/src/steps/28-menus/file.ts
apps/guide-stoat/src/steps/28-menus/fonts.ts
apps/guide-stoat/src/steps/28-menus/handle.ts
apps/guide-stoat/src/steps/28-menus/label.ts
apps/guide-stoat/src/steps/28-menus/lane.ts
apps/guide-stoat/src/steps/28-menus/link.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/pages.ts
apps/guide-stoat/src/steps/28-menus/paint.ts
apps/guide-stoat/src/steps/28-menus/prefs.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/properties.ts
apps/guide-stoat/src/steps/28-menus/rulers.ts
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
apps/guide-stoat/src/steps/28-menus/stencils.ts
apps/guide-stoat/src/steps/28-menus/tools.ts
<!-- done: 5 findings, files read: 40 -->
