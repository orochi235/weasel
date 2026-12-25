## Overlapping labs restore stale document titles
- where: packages/labkit/src/lab/LabPage.tsx:150 (LabPage)
- scenario: Mount a lab with documentTitle "Bench A", then a second with "Bench B". Remove A while B stays mounted and the shell restores the pre-A title over B. Removing B then restores "Bench A" even though both labs are gone. Title ownership needs to survive removal in either order.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.tsx
- size: design
- cause: independent save-and-restore effects on one document property
- confidence: sure

## Disabled header menus still expose executable commands
- where: packages/labkit/src/lab/LabCommands.tsx:102 (HeaderMenuCommands)
- scenario: Declare a header menu with disabled: true and an enabled "Clear results" child, or put that child inside a disabled submenu. The header popup blocks access, but the mirrored Lab menu can still run the child because command registration uses only the leaf's disabled flag. The disabled ancestor should prevent execution through both paths.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/headerMenuEntries.ts, packages/labkit/src/lab/labMenus.ts
- size: function
- cause: flattening discards disabled ancestors
- confidence: sure

## A slash in a header menu key can make two rows share a command
- where: packages/labkit/src/lab/LabCommands.tsx:105 (HeaderMenuCommands)
- scenario: Use a file path such as "runs/today" for a direct item key and also include a "runs" submenu with a "today" item. Both distinct rows get the command suffix /runs/today and resolve through the same registry id. Each row should invoke its own handler.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/headerMenuEntries.ts
- size: line
- cause: joining unescaped path segments
- confidence: sure

## Cloning the full-chrome story duplicates its seeded marks
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:89 (SeedMarks)
- scenario: Use Duplicate on a trial after the story has added the marks at 64 and 152. The cloned state already contains those marks. Its new SeedMarks instance appends the same pair and introduces an extra undo step before any user edit in the clone. The clone should retain the copied marks as they were.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mount-local ref assumes fresh trial state
- confidence: likely

## Conditional menus can leave narrow labs without their header controls
- where: packages/labkit/src/lab/LabHeader.tsx:94 (labBar)
- scenario: Supply a declared menu schema whose root condition hides the menu bar, then resize the lab below the header's 39.98rem threshold. The menu titles disappear, and the wrappers still hide Add trial, Zoom, and Theme because they check only the menuBar prop. Those controls should stay accessible while their menu counterparts are unavailable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx, packages/labkit/src/lab/LabShell.less
- size: design
- cause: responsive fallback checks configuration instead of menu availability
- confidence: sure

## Files read

packages/labkit/src/lab/Lab.less
packages/labkit/src/lab/Lab.stories.less
packages/labkit/src/lab/Lab.stories.tsx
packages/labkit/src/lab/Lab.tsx
packages/labkit/src/lab/LabActions.tsx
packages/labkit/src/lab/LabBoundary.tsx
packages/labkit/src/lab/LabCommands.tsx
packages/labkit/src/lab/LabContext.ts
packages/labkit/src/lab/LabFullChrome.stories.tsx
packages/labkit/src/lab/LabHeader.tsx
packages/labkit/src/lab/LabMenuBar.tsx
packages/labkit/src/lab/LabPage.tsx

<!-- done: 5 findings, files read: 12 -->
