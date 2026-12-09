## Every Region advertises tool shortcuts that the instrument never handles
- where: packages/labkit/src/chrome/ChromeRegions.stories.tsx:31 (FullInstrument)
- scenario: Open Every Region and press H with the trial focused. The Pan button advertises H, but the story never binds H to the tool slot, so the active tool and its readout stay unchanged. The advertised key should select Pan.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display-only tool shortcuts declared without an instrument keymap
- confidence: sure

## Orbit trials lose the viewport zoom controls despite reporting a camera zoom
- where: packages/labkit/src/chrome/builtins.tsx:191 (zoomContributions)
- scenario: Open an instrument with an orbit camera and a measured view. The orbit adapter exposes magnification and supports zooming, but the no-canvas/no-stage DOM check omits the trial's zoom buttons and percentage control. The orbit adapter is expressly designed to drive those controls by changing camera distance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM classification used to gate camera controls
- confidence: sure

## The trial zoom slider and percentage field ignore the camera's zoom limits
- where: packages/labkit/src/chrome/builtins.tsx:224 (zoomContributions)
- scenario: Give a canvas maxZoom of 16 and enter 1200% in its trial zoom field. ZoomControl clamps the input to 800% using its own default, though the camera and the lab-level zoom support 1200%. With maxZoom of 2 the same error leaves the slider offering an unusable range above 200%.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/types.ts, packages/labkit/src/trial/useTrialChromeContext.ts
- size: function
- cause: camera zoom range omitted from trial chrome context
- confidence: sure

## A Settings group can collapse a separate contribution
- where: packages/labkit/src/chrome/builtins.tsx:344 (builtinContributions)
- scenario: Declare a Settings group labeled Appearance and a custom sidebar contribution with id settings/Appearance. Collapsing either changes the same persisted boolean and folds both. Distinct ids pass merge validation and should keep independent fold states.
- evidence: read
- severity: low
- fix:
- size: function
- cause: group and section folds share an unescaped key space
- confidence: sure

## The lab header shortcut hook throws during server rendering
- where: packages/labkit/src/chrome/LabChrome.tsx:116 (useBoundShortcuts)
- scenario: Server-render a lab header, even with an empty contribution list. React requires a third snapshot callback in useSyncExternalStore and throws before the header can render. The server should be able to render the declared shortcuts before client command registration.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot callback
- confidence: sure

## Header key documentation promises activation from editable fields
- where: packages/labkit/src/chrome/labTypes.ts:38 (LabHeaderItem.keys)
- scenario: Bind a header command to Mod+J and focus a text input in the lab. The key runs the command from the page body, but does nothing in the input despite the promise that it works wherever focus is in the lab. The editable-field exception is intentional and covered by LabCommands.test.tsx, so the public property documentation should state it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: key scope documentation omits the editable-field exception
- confidence: sure

## Files read

packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts
<!-- done: 6 findings, files read: 6 -->
