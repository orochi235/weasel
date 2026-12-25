## Header menu rows with distinct key paths can claim the same command
- where: packages/labkit/src/chrome/headerMenuEntries.ts:6 (labMenuEntryCommandId)
- scenario: A header menu contains a top-level action keyed `export/pdf` and an Export submenu keyed `export` with a PDF action keyed `pdf`. Both rows get the same action ID, so their command registrations and shortcut preference references cannot address the two actions independently. Each key path should identify its own command.
- evidence: read
- severity: medium
- size: function
- cause: unescaped path separator
- confidence: sure

## A sidebar seam drag can lose one of its two persisted height changes
- where: packages/labkit/src/chrome/LabChrome.tsx:155 (LabSections)
- scenario: Put three open sections in a lab sidebar, with the third filling. Drag the seam between the first two from heights of 160 and 160 to 184 and 136. Windease can deliver both placement notices before React renders again. SidebarPanes builds both height maps from the same rendered props, and LabSections replaces the persisted map on each notice. The second write loses the first section's new height, so the next layout or reload cannot recover both sizes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/SidebarPanes.tsx
- size: function
- cause: whole-map replacement from a shared render snapshot
- confidence: sure

## Files read

packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/headerMenuEntries.ts
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts

<!-- done: 2 findings, files read: 7 -->
