## Lab-wide shortcuts can run in the wrong lab inside a shadow root
- where: packages/labkit/src/lab/LabActions.tsx:72 (LabKeys)
- scenario: Mount two labs in the same shadow root and Tab from the second lab into a control in the first. The dispatcher gates page keys through useOwnsPageKeys, whose focus check sees the shadow host as document.activeElement. The focused lab cannot be identified and both labs can accept the shortcut. Focus inside the first lab should assign the key to that lab.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labKeyOwner.ts
- size: function
- cause: focus ownership uses the outer document's active element
- confidence: sure

## Removing menus remounts the zoom and add-trial controls
- where: packages/labkit/src/lab/LabHeader.tsx:58 (InMenus)
- scenario: Keyboard-focus the zoom control in a wide lab and switch menuBar from true to false while it remains mounted. InMenus replaces its span with its children, which remounts the controls, drops keyboard focus, and unregisters and registers the zoom action. Both layouts offer the control, so it should retain focus.
- evidence: read
- severity: low
- size: line
- cause: conditional wrapper changes the React tree
- confidence: sure

## The Lab menu can run rows from a disabled header menu
- where: packages/labkit/src/lab/LabCommands.tsx:102 (HeaderMenuCommands)
- scenario: Give a header menu a disabled state while a job is running, with an individually enabled Reset row. The toolbar rejects opening that menu, but the mirrored Lab menu still opens the submenu and runs Reset. The same bypass occurs if a nested submenu is disabled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/headerMenuEntries.ts, packages/labkit/src/lab/labMenus.ts
- size: function
- cause: command registration checks only the leaf's disabled state
- confidence: sure

## Header menu links lose their destination in the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:113 (MenuEntryCommand)
- scenario: Add a header menu row with href pointing to the lab's help page and a run callback for telemetry. The toolbar menu logs the selection and navigates. Selecting its copy under Lab logs the selection and leaves the visitor on the current page.
- evidence: read
- severity: low
- size: function
- cause: the command runs the callback without the menu's link handling
- confidence: sure

## An inline presentation clears the host page's body margin
- where: packages/labkit/src/lab/Lab.less:6 (body margin rule)
- scenario: Embed a presenting Lab in an article with the default header prop. The presentation CSS hides the header, yet LabPage passes bar=true and the shell lacks lk-shell--bare. The global body selector then clears the article's margin even though the lab is inline and unframed.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabPage.tsx
- size: line
- cause: the global margin rule treats class state as visible chrome
- confidence: sure

## Cloning a FullChrome trial adds two duplicate marks and an undo entry
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:92 (SeedMarks)
- scenario: Use Clone in the optics bench after the original trial has mounted. The clone starts with the original marks, but its new SeedMarks instance appends 64 and 152 again and records an edit. The clone should preserve the source's marks and start without this artificial edit.
- evidence: read
- severity: low
- size: function
- cause: mount-local guard seeds already populated trial state
- confidence: sure

## The lab's document title is skipped while a custom loading screen is visible
- where: packages/labkit/src/lab/Lab.tsx:114 (Lab)
- scenario: Mount a stored lab with documentTitle and a custom fallback while the adapter is still reading. The early return bypasses LabShell, which is the only component applying the title. The browser tab keeps the previous page's title until the store opens despite documentTitle applying while the lab is mounted.
- evidence: read
- severity: low
- size: function
- cause: document title lifecycle depends on rendering the shell
- confidence: sure

## A nearer bare lab provider can return commands from the outer lab
- where: packages/labkit/src/lab/LabContext.ts:66 (useLabCommandsOptional)
- scenario: A host uses the documented bare LabContext.Provider to supply commands for an embedded lab interface inside another Lab. useLabContext reads the inner provider, while useLabCommands reads the outer LabCommandsContext and actions can target the outer trial. Both hooks should resolve the inner lab.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabProviders.tsx
- size: design
- cause: precedence across two contexts ignores provider proximity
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

<!-- done: 8 findings, files read: 12 -->
