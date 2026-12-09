## Lab headers throw during server rendering
- where: packages/labkit/src/chrome/LabChrome.tsx:116 (useBoundShortcuts)
- scenario: Server-render a Lab with its header, even with zero custom header items. LabHeaderRegion calls useSyncExternalStore with only two arguments, so React's server renderer throws for the missing getServerSnapshot. The header can render its declared shortcuts before commands register.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot
- confidence: sure

## The trial zoom slider cannot reach zoom levels its camera allows
- where: packages/labkit/src/chrome/builtins.tsx:224 (zoomContributions)
- scenario: Give a canvas maxZoom 16 and start at 100%. The zoom-in button can take the camera beyond 800%, but the percentage field clamps a typed 1200% to 800% and the slider saturates at 800%. With maxZoom 2, the slider still offers an 800% range, leaving most of its travel clamped at 200%. The continuous control should use the same range as the camera.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/types.ts, packages/labkit/src/trial/useTrialChromeContext.ts
- size: design
- cause: camera range omitted from ZoomControl props
- confidence: sure

## A custom sidebar section can share a fold flag with a Settings group
- where: packages/labkit/src/chrome/builtins.tsx:344 (builtinContributions)
- scenario: Declare a Settings group labeled Display and a custom sidebar contribution with id settings/Display. The ids pass contribution merge because the built-in section id is settings. Folding the custom section writes settings/Display, which groupFolds reads as Display, so it also folds the Settings group. Toggling the group writes the same flag and folds the custom section.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/types.ts, packages/labkit/src/trial/useTrialChromeContext.ts
- size: design
- cause: Settings groups and arbitrary section ids share string keys
- confidence: sure

## The chrome stories advertise tool shortcuts that do nothing
- where: packages/labkit/src/chrome/ChromeRegions.stories.tsx:31 (FullInstrument)
- scenario: Open EveryRegion, hover Pan to see H, then press H with focus in the trial. The tool remains Draw. The instrument supplies display-only D, H and M shortcuts but never binds them. The displayed keys should select the corresponding tools.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tool tooltip shortcuts declared without an instrument keymap
- confidence: sure

## Files read

packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts

<!-- done: 4 findings, files read: 6 -->
