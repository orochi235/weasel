## A Chapter 46 document with a link fails to open
- where: apps/guide-stoat/src/steps/47-diagram/document.ts:119 (createBlankScene)
- scenario: Connect two boxes in Chapter 46, save, and open that JSON in Chapter 47. Chapter 46 saves both derivations under `stoat:link`. Chapter 47 installs the diagram registry and lane layout, and its Open migration only upgrades text. The missing registry key causes loadState to throw before replacing the current document. The saved document and its connection should open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/file.ts
- size: design
- cause: missing migration for the previous connector representation
- confidence: sure

## A file picker opened before New can still replace the new document
- where: apps/guide-stoat/src/steps/47-diagram/file.ts:43 (openFromFile)
- scenario: Start Open, then invoke New or Open large document before the browser delivers the picker result, such as after focus returns but before a slow file handoff. The newer command invalidates reads that already have a token. When the older picker delivers its file, it acquires a fresh token and loads over the newer document. The newer document should stay.
- evidence: read
- severity: medium
- size: function
- cause: supersession starts after the asynchronous picker
- confidence: sure

## PDF export stays enabled for documents with no pages
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:76 (useCommands)
- scenario: Open a saved unpaged Stoat document from an earlier chapter, then choose Pages as PDF. The command passes an empty region list to the exporter, which rejects it and raises a failure toast. The command should be disabled until the document has a page, as SVG and PNG already are.
- evidence: read
- severity: low
- size: line
- cause: missing page count check
- confidence: sure

## Grouping a connector bypasses the one-connector rule
- where: apps/guide-stoat/src/steps/47-diagram/diagram.ts:36 (canConnectIn)
- scenario: Select the opening Start-to-Work connector and group it on its current page, then connect Start to Work again. Group reparents the connector under the new group, and the follower placement rule leaves followers on their current page alone. The duplicate check searches only direct children of the page, so it misses the grouped connector and accepts a second one between the same endpoints.
- evidence: read
- severity: medium
- size: function
- cause: duplicate lookup assumes direct parentage
- confidence: sure

## Connector previews in the overview omit obstacle rerouting
- where: apps/guide-stoat/src/steps/47-diagram/diagram.ts:89 (AvoidRouting)
- scenario: In the editable overview, drag an obstacle into the path of a connector whose avoid route has been computed. The overview runs its own transform follower deps, and only the main canvas registers the avoid follower. The connector keeps its cached route through the moving box until the release triggers the shared scene's edit pass. The overview should preview the reroute just as the main canvas does.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/Stoat.tsx
- size: design
- cause: scene edit pass and canvas-local preview installed together
- confidence: sure

## Boxes from older saved documents cannot be connected
- where: apps/guide-stoat/src/steps/47-diagram/file.ts:50 (openFromFile)
- scenario: Save the untouched Chapter 46 document and open it in Chapter 47. Its Start and Work boxes still draw, but their data lacks the diagram participant trait. The diagram package provides no ports for them, so a user must redraw the boxes to connect them even though newly drawn Chapter 47 boxes connect.
- evidence: read
- severity: medium
- size: function
- cause: missing migration for legacy box data
- confidence: sure

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/47-diagram/document.ts:71 (label)
- scenario: Select Start and drag its bottom-right resize handle to make it wider. The resize writes the box's pose, while the text child keeps its authored 120-by-80 layout rectangle. Start remains centered over the old rectangle instead of the resized box. Shrinking can put the text outside the box. Add box creates the same fixed child rectangle.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/edits.ts, apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx
- size: design
- cause: child label dimensions are authored once
- confidence: sure

## Files read

apps/guide-stoat/src/steps/47-diagram/commands.ts
apps/guide-stoat/src/steps/47-diagram/cursors.ts
apps/guide-stoat/src/steps/47-diagram/diagram.ts
apps/guide-stoat/src/steps/47-diagram/document.ts
apps/guide-stoat/src/steps/47-diagram/drawBox.ts
apps/guide-stoat/src/steps/47-diagram/edits.ts
apps/guide-stoat/src/steps/47-diagram/exporting.ts
apps/guide-stoat/src/steps/47-diagram/file.ts
apps/guide-stoat/src/steps/47-diagram/large.ts
apps/guide-stoat/src/steps/47-diagram/menus.ts
apps/guide-stoat/src/steps/47-diagram/model.ts
apps/guide-stoat/src/steps/47-diagram/paint.ts
apps/guide-stoat/src/steps/47-diagram/preset.ts
apps/guide-stoat/src/steps/47-diagram/sideFit.ts
apps/guide-stoat/src/steps/47-diagram/theme.ts
apps/guide-stoat/src/steps/47-diagram/toolbars.tsx
<!-- done: 7 findings, files read: 16 -->
