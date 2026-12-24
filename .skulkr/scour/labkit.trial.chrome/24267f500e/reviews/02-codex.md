## Tearing out the last sidebar section leaves an empty split pane

- where: packages/labkit/src/trial/TrialChrome.tsx:238 (TrialChrome)
- scenario: With the default docked layout and one undockable section, tear that section out into a workspace tile. SidebarRegion skips it, and Undocked portals it outside the split, but the nonempty sections array still makes TrialBody reserve the old sidebar width and render its resize seam. The trial content should fill the freed pane.
- evidence: read
- severity: medium
- size: function
- cause: pane presence counts contributions rendered outside the pane
- confidence: sure

## Hiding a torn-out section leaves a workspace tile with no way to dock it

- where: packages/labkit/src/trial/TrialChrome.tsx:204 (TrialChrome)
- scenario: Tear out Notes, then reopen the persisted workspace with Notes in the lab's hide list. TrialWorkspace still creates a tile from the persisted undocked record, while TrialChrome filters Notes out before creating the portal. The empty tile consumes workspace space and loses the Dock Notes button. A hidden section should have no visible tile and should be recoverable when shown again.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/TrialWorkspace.tsx
- size: design
- cause: workspace panel presence and portal presence use different sources
- confidence: sure

## TrialChrome accepts a draft writer that it silently ignores

- where: packages/labkit/src/trial/TrialChrome.tsx:166 (TrialChrome)
- scenario: A standalone TrialChrome supplies draftConfig to handle slider previews and leaves settled writes on the built-in writer. Its props type accepts that combination, but the settings slider calls ownWrites.draftConfig and the supplied callback never sees a preview. The props should enforce the documented pairing if the override requires a custom settled writer.
- evidence: read
- severity: low
- size: design
- cause: separate optional props encode a dependent override
- confidence: sure

## Files read

packages/labkit/src/trial/TrialChrome.tsx
packages/labkit/src/trial/TrialContexts.tsx
packages/labkit/src/trial/TrialDragContext.ts
packages/labkit/src/trial/TrialLayerList.tsx
packages/labkit/src/trial/TrialMarkOverlays.tsx
packages/labkit/src/trial/TrialScope.tsx
packages/labkit/src/trial/TrialTheme.tsx
packages/labkit/src/trial/TrialTitleBar.tsx
packages/labkit/src/trial/UndockedSections.tsx
packages/labkit/src/trial/dropperPick.ts
packages/labkit/src/trial/homeView.ts
packages/labkit/src/trial/index.ts

<!-- done: 3 findings, files read: 12 -->
