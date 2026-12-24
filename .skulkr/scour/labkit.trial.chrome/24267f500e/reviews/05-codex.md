## Tearing out the last docked section leaves an empty pane and resize seam
- where: packages/labkit/src/trial/TrialChrome.tsx:238 (TrialChrome)
- scenario: In dock mode, undock the only sidebar section. SidebarRegion skips the torn-out section and its replacement is portalled to the workspace, but sections.length still includes it. TrialBody receives a non-null sidebar, so the trial continues reserving space for an empty pane instead of letting the content fill it.
- evidence: read
- severity: medium
- size: function
- cause: split visibility counts undocked contributions
- confidence: sure

## Supplying a draft config writer alone silently ignores it
- where: packages/labkit/src/trial/TrialChrome.tsx:166 (TrialChrome)
- scenario: A standalone TrialChrome caller leaves setConfig absent to use the built-in commit writer and supplies draftConfig to observe or handle slider drafts. The public props accept this, but every slider draft goes to ownWrites.draftConfig and the supplied function is never called. If the writers must be paired, the props should reject this combination.
- evidence: read
- severity: low
- size: design
- cause: optional writer props allow an ignored combination
- confidence: sure

## A custom title renderer cannot hide the title by returning null
- where: packages/labkit/src/trial/TrialTitleBar.tsx:23 (TrialTitleBar)
- scenario: An instrument conditionally renders a title link and returns null while the link is unavailable. The renderer's ReactNode result permits null, but the title bar substitutes bare title text. A renderer that supplies null as its replacement should leave the visual title empty while the underlying title still labels the trial.
- evidence: read
- severity: low
- size: line
- cause: null replacement treated as absent renderer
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
