## Tearing out the last docked section leaves an empty resizable sidebar
- where: packages/labkit/src/trial/TrialChrome.tsx:238 (TrialChrome)
- scenario: Undock the sole sidebar section in a trial using the default dock layout. SidebarRegion skips the undocked section and Undocked renders into the workspace host, but TrialChrome still passes a sidebar array to TrialBody. The empty dock pane and resize seam continue taking space from the instrument.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/SidebarRegion.tsx
- size: function
- cause: dock presence counts undocked contributions
- confidence: sure

## Standalone chrome silently drops a supplied draft writer
- where: packages/labkit/src/trial/TrialChrome.tsx:166 (TrialChrome)
- scenario: Mount the exported TrialChrome with a draftConfig callback and omit setConfig to use the default commit writer. A settings slider calls the internal draft writer and never reaches the supplied callback. If supplying a draft writer requires a matching commit writer, the props should reject this combination.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/index.ts
- size: design
- cause: independent optional props encode dependent writers
- confidence: sure

## Wheel input over an annotation can zoom another camera in the same trial
- where: packages/labkit/src/trial/TrialContexts.tsx:64 (TrialContexts)
- scenario: An instrument mounts two camera surfaces with a mark on the first. Interact with the second camera, then wheel over the first camera's annotation input. The input forwards through the trial-wide slot, whose active claimant is the second camera. The camera underneath the mark should receive that event.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraWheelContext.ts, packages/labkit/src/annotations/wheelScroll.ts
- size: design
- cause: wheel forwarding keyed by trial instead of target surface
- confidence: sure

## An instrument cannot hide its visible title by returning null
- where: packages/labkit/src/trial/TrialTitleBar.tsx:23 (TrialTitleBar)
- scenario: An instrument implements renderTitle and returns null for a configuration where its title should be visually absent. TrialTitleBar substitutes the bare title, even though renderTitle supplies the title-bar content and the surrounding trial already carries its textual name.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/TrialChrome.tsx
- size: line
- cause: null replacement treated as an omitted renderer
- confidence: sure

## Invalid combinations of camera capabilities typecheck and crash trial creation
- where: packages/labkit/src/trial/homeView.ts:24 (cameraOf)
- scenario: Convert a canvas instrument with a drag-and-drop palette to a stage instrument and leave its dragDrop declaration in place. Instrument accepts the declaration, but adding its trial throws while computing the initial view. The same mismatch permits an orbit declaration beside canvas or stage. The declared camera variants should reject these configurations.
- evidence: read
- severity: low
- fix: packages/labkit/src/instrument/types.ts, packages/labkit/src/instrument/defineInstrument.ts
- size: design
- cause: independent capability fields admit incompatible combinations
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

<!-- done: 5 findings, files read: 12 -->
