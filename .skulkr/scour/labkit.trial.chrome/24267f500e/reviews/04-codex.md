## Tearing out the last docked section leaves an empty sidebar and resize seam
- where: packages/labkit/src/trial/TrialChrome.tsx:238 (TrialChrome)
- scenario: In the default dock layout, tear out the only section of a trial with one sidebar section. The section moves to the workspace panel, but the original sidebar still takes space and has a resize seam. The trial body should fill the pane once there are no docked sections.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/SidebarRegion.tsx
- size: function
- cause: split visibility includes torn-out sections, and their portal is mounted inside the split sidebar
- confidence: sure

## Hiding an already torn-out section leaves a blank workspace panel with no Dock button
- where: packages/labkit/src/trial/TrialChrome.tsx:204 (TrialChrome)
- scenario: Tear out the Settings section, then rerender the lab with `hide={['settings']}`. The filtered contributions stop rendering the section and its Dock button, but the workspace still allocates a panel from the stored undock record. Hiding Settings should also release its workspace space.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/TrialWorkspace.tsx, packages/labkit/src/trial/useTrialPanels.ts
- size: design
- cause: workspace panel descriptors ignore contribution visibility
- confidence: sure

## TrialChrome accepts a draft writer that it can silently discard
- where: packages/labkit/src/trial/TrialChrome.tsx:166 (TrialChrome)
- scenario: A standalone chrome supplies `draftConfig` to observe slider previews and leaves `setConfig` omitted to use the built-in commit writer. The props type permits this, but the slider drafts go to `ownWrites.draftConfig` and the supplied writer never runs. The props should require the two writers to be supplied as a pair when overriding drafts.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: independent optional props for dependent writers
- confidence: sure

## Camera declarations that abort trial creation pass instrument typechecking
- where: packages/labkit/src/trial/homeView.ts:22 (cameraOf)
- scenario: Add an orbit capability to an existing staged instrument and leave its stage capability in place. The instrument still typechecks, but opening it runs `homeView` and throws before creating a trial. Declaring drag-and-drop on a stage without a canvas has the same failure. The instrument type should enforce these capability combinations.
- evidence: read
- severity: medium
- fix: packages/labkit/src/instrument/types.ts
- size: design
- cause: camera and drop capabilities are independent optional fields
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

<!-- done: 4 findings, files read: 12 -->
