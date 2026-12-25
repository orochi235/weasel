## Distinct header menu rows can register the same command
- where: packages/labkit/src/chrome/headerMenuEntries.ts:6 (labMenuEntryCommandId)
- scenario: A header menu has a direct row keyed "file/open" and a submenu keyed "file" with a row keyed "open". The toolbar renders two distinct rows, but both Lab menu actions reference the same command ID and the registrations also share a React key. Each row should dispatch its own action.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/headerMenuEntries.ts
- size: line
- cause: unescaped path separator in command IDs
- confidence: sure

## Disabled header submenus still register enabled child commands
- where: packages/labkit/src/chrome/headerMenuEntries.ts:31 (headerMenuRows)
- scenario: A header menu disables its Export submenu until a document is open, leaving its individual format rows enabled. The toolbar blocks opening Export, but the traversal drops the ancestor's disabled state. LabCommands registers enabled format actions, and the mirrored Lab menu can run them while Export is disabled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabCommands.tsx, packages/labkit/src/lab/labMenus.ts
- size: function
- cause: submenu eligibility lost during traversal
- confidence: sure

## Resizing two lab sidebar panes in one drag can lose one height
- where: packages/labkit/src/chrome/LabChrome.tsx:155 (LabSections)
- scenario: Drag the seam between two non-filling panes above a third pane that fills the sidebar. Windease can deliver both placement changes before another render. SidebarPanes builds each replacement map from the same previous heights, and LabSections persists each map wholesale, so the second write discards the first pane's new height. Both heights should survive the resize and reload.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/SidebarPanes.tsx
- size: function
- cause: batched replacements from a stale height map
- confidence: sure

## The Marks panel disagrees with the overlay on reported Auto values
- where: packages/labkit/src/chrome/builtins.tsx:333 (builtinContributions)
- scenario: An instrument uses an instrument-resolved Auto scale, reports its current numeric scale, and declares that scale in a target's positionDependsOn. A mark records the reported scale through the overlay's config. The Marks panel resolves the stored config without applying reports, sees the scale as missing, and can flag the just-created mark as stale while the overlay considers it current.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/builtins.tsx
- size: line
- cause: reported Auto values omitted from staleness input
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
