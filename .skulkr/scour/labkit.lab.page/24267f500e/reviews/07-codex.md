## A disabled header submenu can still run its actions from the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:103 (HeaderMenuCommands)
- scenario: A header toolbar menu returns a disabled submenu containing an enabled Run item. The original menu blocks opening the submenu, but the Lab menu rebuilds it as an unconditional prefs group and the registered Run command checks only the leaf's disabled flag. Choosing Run through the Lab menu bypasses the disabled parent.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/headerMenuEntries.ts, packages/labkit/src/lab/labMenus.ts
- size: function
- cause: ancestor availability is discarded when projecting menu rows
- confidence: sure

## Header menu links lose navigation in the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:113 (MenuEntryCommand)
- scenario: A typed toolbar menu item supplies an href and a no-op run callback. The header menu's OpenPanels applies withLinks and navigates when the item is chosen. Choosing the same row under Lab calls only run and leaves the current page open.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts
- size: design
- cause: link entries are projected as callback-only actions
- confidence: sure

## Narrow labs hide controls even when the declared menu hides their replacements
- where: packages/labkit/src/lab/LabHeader.tsx:81 (labBar)
- scenario: Embed a lab at phone width and pass a menus schema whose root condition evaluates to false. The schema condition applies to the whole menu bar. labBar still wraps Add trial, Zoom and Theme in the narrow-header hiding class, leaving no visible way to reach those operations through either surface.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx
- size: function
- cause: responsive hiding uses the menu prop instead of actual menu visibility
- confidence: likely

## Disabling the header menu button leaves its commands available under Lab
- where: packages/labkit/src/lab/LabCommands.tsx:102 (HeaderMenuCommands)
- scenario: A lab sets its Export toolbar menu's item.disabled while a job is running. The toolbar button respects the flag, but the built-in Lab menu still opens Export and runs any otherwise enabled row within it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts
- size: function
- cause: toolbar menu availability is dropped when mirroring the menu
- confidence: sure

## Unmounting one of two labs can overwrite the surviving lab's document title
- where: packages/labkit/src/lab/LabPage.tsx:147 (LabPage)
- scenario: Mount lab A with documentTitle A, mount lab B with documentTitle B, then close A while B remains visible. A's shell restores the pre-A document title and B's effect does not run again. Closing B later restores A even though A is gone.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabShell.tsx
- size: design
- cause: each shell restores a stale snapshot of the same document property
- confidence: sure

## The full-chrome story's three drop tools all create the same mark
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:176 (scanInstrument)
- scenario: Drop Peak marker, Baseline point and Integration window at the same position. Each appends only worldPos.x to the same marks array, so the three advertised tools all draw the same vertical line and the window tool never creates a window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the drop handler discards the selected palette item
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

<!-- done: 6 findings, files read: 12 -->
