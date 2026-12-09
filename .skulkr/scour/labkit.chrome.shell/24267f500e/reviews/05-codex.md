## A lab header contribution prevents server rendering
- where: packages/labkit/src/chrome/LabChrome.tsx:116 (useBoundShortcuts)
- scenario: Render the lab header with React DOM's server renderer → useSyncExternalStore throws because it has no getServerSnapshot, even when the action registry is absent. The header can render its declared shortcut until the client registry is live.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot callback
- confidence: sure

## The chrome-region stories advertise tool shortcuts they never bind
- where: packages/labkit/src/chrome/ChromeRegions.stories.tsx:31 (FullInstrument)
- scenario: Open Every Region, focus the trial, and press H or M → the readout stays on Draw despite the tooltips advertising those keys. The story supplies display-only shortcut metadata and never registers the corresponding keystrokes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display metadata without tool bindings
- confidence: sure

## Orbit trials lose the viewport controls for their registered zoom
- where: packages/labkit/src/chrome/builtins.tsx:191 (zoomContributions)
- scenario: Open an orbit instrument after its camera registers → the trial context has numeric magnification and can set the orbit distance, but the viewport omits zoom in, zoom out, actual size and the zoom field. The orbit zoom adapter explicitly exposes those operations for the same controls used by a 2D trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: camera detection ignores orbit
- confidence: sure

## Folding a settings group can fold a separate sidebar contribution
- where: packages/labkit/src/chrome/builtins.tsx:344 (builtinContributions)
- scenario: Add a Settings group labeled Display and a custom sidebar section with id settings/Display → folding either writes the same collapsedSections key and folds both. Their fold state should be independent.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/SidebarPanes.tsx, packages/labkit/src/chrome/regions/SidebarRegion.tsx
- size: design
- cause: group keys share the section id namespace
- confidence: sure

## Files read
packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts
<!-- done: 4 findings, files read: 6 -->
