## Disabled header menus still run through the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:103 (HeaderMenuCommands)
- scenario: A header menu contribution sets disabled while a trial is busy and has an otherwise enabled Reset row. Its header trigger is disabled, but opening the same submenu through Lab and choosing Reset runs the row. The disabled state should also block the alternate entry point.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts
- size: function
- cause: parent menu disablement is dropped when registering row commands and projecting the submenu
- confidence: sure

## Hiding the menu bar through its schema also strands the narrow-header controls
- where: packages/labkit/src/lab/LabHeader.tsx:81 (labBar)
- scenario: Give the declared menu schema root a showIf condition and switch that condition off in a narrow lab. MenuBar removes all titles, but Add trial, Zoom and Theme remain inside wrappers CSS hides at that width. Those controls should stay available while their menu alternatives are hidden.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx, packages/labkit/src/lab/labMenus.ts
- size: design
- cause: responsive control visibility uses the menu bar prop instead of the corresponding menu's availability
- confidence: sure

## Header menu links lose their destination in the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:114 (MenuEntryCommand)
- scenario: Add a header menu row with href set to /reports and a run callback that records the selection. Choosing the row from the header menu records the selection and navigates. Choosing its duplicate under Lab only records the selection because the projection turns it into an action that calls run alone.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts
- size: design
- cause: menu item navigation metadata is lost in the action projection
- confidence: sure

## A lab that starts presenting never restores its sidebar or aside
- where: packages/labkit/src/lab/LabPage.tsx:157 (LabPage)
- scenario: Start a lab with present enabled and a labChrome sidebar. Call exit() through usePresentation from a control in the trial. The header and workspace return, but the sidebar never mounts because presentation.embed stays true for the lifetime of the lab. Once presentation ends the workspace should include its declared panes.
- evidence: read
- severity: medium
- size: line
- cause: the pane omission checks the mount-time presentation flag without checking whether presentation is still active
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

<!-- done: 4 findings, files read: 12 -->
