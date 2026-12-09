## Rendering the lab header on the server throws
- where: packages/labkit/src/chrome/LabChrome.tsx:116 (useBoundShortcuts)
- scenario: Server-render a lab header under its normal providers, even with an empty contribution list. The shortcut subscription omits the server snapshot argument, so React throws during server rendering. It should be able to render the header with its declared shortcuts before any commands mount.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot
- confidence: sure

## Orbit trials lose their per-trial zoom controls after the camera reports a valid zoom
- where: packages/labkit/src/chrome/builtins.tsx:191 (zoomContributions)
- scenario: Open an instrument using `orbit`. Its registered camera reports a numeric zoom and supports the same zoom operations as a 2D camera, but the trial omits the viewport zoom buttons and percentage control because `drawsDom` classifies the orbit as ordinary DOM. The per-trial controls should be available for the orbit camera once it can answer zoom requests.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render-mode check used for camera capability
- confidence: sure

## The viewport zoom field cannot select magnifications the camera supports
- where: packages/labkit/src/chrome/builtins.tsx:224 (zoomContributions)
- scenario: Declare a canvas with `maxZoom: 16`. The camera allows zoom above 800% through the step buttons and camera gestures, but typing 1200% into the trial's viewport field commits 800% and the slider ends there. The viewport control should use the same bounds as the registered camera.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/types.ts, packages/labkit/src/trial/useTrialChromeContext.ts
- size: function
- cause: camera range omitted from viewport zoom control
- confidence: sure

## Conditional built-in ids can collide only after a trial is already in use
- where: packages/labkit/src/chrome/merge.ts:17 (mergeContributions)
- scenario: A trial declares a custom action with id `snapshot-load` and starts without saved snapshots. The merge accepts it. Saving the first snapshot adds the built-in under the same id and the next render throws, even if the lab already lists `snapshot-load` in `suppress`. The namespace check should reject the conflicting declaration before the user can reach that state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialContributions.ts
- size: function
- cause: duplicate validation sees only currently mounted built-ins
- confidence: sure

## A Settings group's fold state can also fold a custom sidebar section
- where: packages/labkit/src/chrome/builtins.tsx:344 (builtinContributions)
- scenario: Declare a Settings group labeled `Display` and a custom sidebar section with id `settings/Display`. The merge accepts both. Folding either one writes the same key in `collapsedSections`, so the other folds too. Their independently declared fold controls should have independent state.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/useTrialChromeContext.ts
- size: design
- cause: group fold keys share the section id namespace
- confidence: sure

## The Chrome Regions stories advertise keyboard shortcuts that do nothing
- where: packages/labkit/src/chrome/ChromeRegions.stories.tsx:31 (FullInstrument)
- scenario: Open Every Region, hover Pan to see H, then press H with focus in the trial. The tool readout stays on Draw. The same applies to Draw and Measure's advertised keys and to the other stories reusing the instrument. The instrument declares tooltip text but supplies no binding for any of those keys.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbound shortcuts advertised by the demo
- confidence: sure

## Files read

packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts
<!-- done: 6 findings, files read: 6 -->
