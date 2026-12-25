## A disabled submenu's commands remain runnable from the Lab menu
- where: packages/labkit/src/chrome/headerMenuEntries.ts:31 (headerMenuRows)
- scenario: A header menu disables its Export submenu while an export is in progress and leaves its PNG row enabled. The header menu blocks entry to Export, but the Lab menu mirrors Export and invokes PNG because the flattened row lost the parent's disabled state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor availability discarded during traversal
- confidence: sure

## A menu row with a slash in its key can share a command with a nested row
- where: packages/labkit/src/chrome/headerMenuEntries.ts:7 (labMenuEntryCommandId)
- scenario: A header menu has a flat action keyed export/png and an Export submenu keyed export with a child keyed png. Both rows are distinct in the header menu but get the same command ID and React key, so the Lab menu cannot dispatch them independently.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unescaped path separator
- confidence: sure

## A disabled header menu still exposes runnable commands in the Lab menu
- where: packages/labkit/src/chrome/headerMenuEntries.ts:14 (headerMenuEntries)
- scenario: A lab sets disabled on a header menu while a trial is busy. The toolbar blocks opening that menu, but the Lab menu still copies its enabled rows and runs their handlers because the shared entry reader drops the menu-level availability.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: menu availability discarded when resolving entries
- confidence: sure

## Scene-backed trials lose their own viewport zoom controls
- where: packages/labkit/src/chrome/builtins.tsx:193 (zoomContributions)
- scenario: The TrialSceneCanvas story declares an instrument with a render callback and no canvas, stage, or orbit capability. TrialSceneCanvas publishes its scene camera and the trial context can report its zoom, but the viewport zoom buttons and percentage control are omitted because the chrome checks the instrument declaration as well as the reported zoom.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: camera detection tied to instrument declaration
- confidence: sure

## Files read
packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/headerMenuEntries.ts
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts

<!-- done: 4 findings, files read: 7 -->
