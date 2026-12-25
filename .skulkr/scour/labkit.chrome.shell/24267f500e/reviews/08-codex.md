## Disabled submenus leave their child commands enabled

- where: packages/labkit/src/chrome/headerMenuEntries.ts:31 (headerMenuRows)
- scenario: A header menu disables its Export submenu while a document is loading. The toolbar menu blocks entry into Export, but headerMenuRows registers its child actions with their own enabled states, and the Lab menu rebuilds Export without the disabled state. Choosing its child from the Lab menu still exports.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts
- size: function
- cause: disabled state is discarded when descending into a submenu
- confidence: sure

## A slash in a header menu key can alias a submenu command

- where: packages/labkit/src/chrome/headerMenuEntries.ts:6 (labMenuEntryCommandId)
- scenario: A header menu uses the resource key `reports/monthly` for a direct action and contains a `reports` submenu with a `monthly` action. The rows have distinct paths in the toolbar menu, but both register and reference the same command in the Lab menu, so they cannot invoke their two distinct handlers.
- evidence: read
- severity: low
- size: function
- cause: unescaped path delimiters in command IDs
- confidence: sure

## A disabled header menu still exposes runnable commands in the Lab menu

- where: packages/labkit/src/chrome/labTypes.ts:56 (LabContribution)
- scenario: A lab declares a header menu with `disabled: true` and an enabled child action. The header button cannot open, but the same menu opens from the Lab menu and runs its child. The header declaration accepts the disabled state on the trigger while the generated command tree receives only the entries.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabCommands.tsx, packages/labkit/src/lab/labMenus.ts
- size: function
- cause: menu trigger eligibility is omitted when projecting a header contribution into commands
- confidence: sure

## Files read

packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/headerMenuEntries.ts
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts

<!-- done: 3 findings, files read: 7 -->
