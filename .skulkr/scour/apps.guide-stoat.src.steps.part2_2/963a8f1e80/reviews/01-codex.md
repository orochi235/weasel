## The overview is clipped at supported sidebar widths
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:178 (StoatEditor)
- scenario: Drag the sidebar to its 200px minimum or open the demo with a body just above the 364px stacking breakpoint → the 240px overview canvas exceeds the sidebar's available width and its right edge is outside the visible panel. The split layout should reserve enough width for the overview, including sidebar chrome.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx, apps/guide-stoat/src/steps/15-keys/Stoat.css
- size: function
- cause: Sidebar width and stacking threshold omit overview width
- confidence: sure

## An incompatible scene file can replace the document and break Stoat rendering
- where: apps/guide-stoat/src/steps/15-keys/file.ts:36 (openFromFile)
- scenario: Open a kit scene-document export containing a mark with null app data → the envelope and scene loaders validate snapshot structure, then Stoat installs the scene and reports success. Its registered painters read node.data.role directly, so rendering the new scene can throw. The incompatible file should be rejected before replacing the document.
- evidence: read
- severity: medium
- size: function
- cause: Unvalidated application data asserted to be StoatData
- confidence: sure

## A horizontal or vertical box drag records an insert its preview cannot draw
- where: apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx:31 (BoxInsert)
- scenario: Drag the box tool horizontally for more than the drag threshold while keeping the same y coordinate → the kit sends a zero-height bounds to the custom insert dep, which creates a box, a label and a history entry despite the empty box preview. The same happens for zero width, including when Chapter 19 snapping lands both ends on the same grid line. The three custom deps should decline undrawn box drags.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx, apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx, apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx
- size: line
- cause: Custom insert commits without checking the preview extent
- confidence: sure

## Chapter 19 draws new boxes outside the entered group
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:29 (BoxInsert)
- scenario: Double-click to enter the Work and Done group, then draw a box inside it → Chapter 19 retains presets.draw and therefore group entry, but the new box is rooted directly on the boxes layer. Leaving the group and moving it leaves the new box behind. Drawing in the entered group should preserve Chapter 17's placement behavior.
- evidence: read
- severity: medium
- size: function
- cause: Hard-coded root parent and world pose bypass insertSite
- confidence: sure

## A connect drag can attach to a replacement source box
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:62 (connectAction)
- scenario: While a connection drag is held from Start, finish opening a saved file that also contains Start with the same ID, then release over Work → the drag treats the new document's Start as the original source and connects it. Chapter 18's ruled behavior discards a connection once the source incarnation has left the scene, while still following moves of the original source.
- evidence: read
- severity: medium
- size: function
- cause: Live source lookup checks role and ID without checking incarnation
- confidence: sure

## The connector advertises centers it cannot finish on
- where: apps/guide-stoat/src/steps/19-snapping/centers.ts:20 (BOX_CENTERS.collect)
- scenario: Enter the Work and Done group on the main canvas, select Work, then drag its handle near the center of Start outside the entered group → the center source walks all scene nodes and offers Start even though the group's active pick scope can exclude it at release. The marker and preview can promise a connection that the release picker refuses. Snap candidates should satisfy the same target rules as the release pick.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts, apps/guide-stoat/src/steps/19-snapping/connect.ts
- size: function
- cause: Center collection and release picking use different target eligibility
- confidence: likely

## A missed pointer release can move boxes to the pointer's return location
- where: apps/guide-stoat/src/steps/15-keys/move.ts:45 (moveBoxesAction)
- scenario: With Boxes' own move active, drag a selected box, release where the page does not receive the pointer-up, then bring the pointer back at a different location → the dispatcher can commit with unseenRelease marked on the return sample. The action replaces its last drag delta with that sample and writes the box at the return location. It should commit the movement last observed while the button was down. Chapter 19's connect action likewise calls follow on the unseen sample and can connect to a box under the returning pointer.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/move.ts, apps/guide-stoat/src/steps/19-snapping/connect.ts
- size: function
- cause: Move and end callbacks accept an unseen release as a position sample
- confidence: sure

## Chapter 19 attempts to insert a box into a locked layer
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:28 (BoxInsert)
- scenario: Lock the Boxes layer from Paint order, then use the box tool to draw on the workspace → the custom dep submits ops.insert for the locked layer. Scene insertion throws on that layer, whereas the adjacent chapters decline the insert by returning null and let the action settle normally.
- evidence: read
- severity: medium
- size: line
- cause: The custom commit omits the destination layer lock check
- confidence: sure

## Files read
apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx
apps/guide-stoat/src/steps/22-editing/Preferences.tsx
apps/guide-stoat/src/steps/22-editing/Stoat.css

<!-- done: 8 findings, files read: 24 -->
