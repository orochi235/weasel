## Undo immediately recreates the FullChrome story's opening marks
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:105 (SeedMarks)
- scenario: Open AllChrome and undo the initial mark insertion before the first sample arrives. The state snapshot restores both an empty marks array and seeded=false, so the effect inserts the same marks again and records another edit. The marks should stay removed and the insertion should remain redoable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seeding guard stored in undoable state
- confidence: sure

## Header menu rows lose their icons when mirrored into the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:143 (MenuEntryCommand)
- scenario: Give a header menu item an icon spec such as the labkit add glyph and open that menu from the header, then open the same item under Lab. The header path draws the icon, but the command used by the Lab menu carries no icon. The same item should retain its identifying icon in both menus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon omitted from command registration
- confidence: sure

## Mirrored header menu rows close even when configured to stay open
- where: packages/labkit/src/lab/LabCommands.tsx:143 (MenuEntryCommand)
- scenario: Use a header menu item with keepOpen: true to let the user repeatedly apply an operation or toggle several settings. Selecting it in the header menu leaves that menu open. Selecting the copy under Lab runs the command and dismisses the menu, forcing the user to reopen it.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/labMenus.ts, packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: preference action projection loses row behavior
- confidence: sure

## Hidden header content can replace the trial a lab was asked to present
- where: packages/labkit/src/lab/LabPage.tsx:129 (LabPage)
- scenario: Load the AllChrome story with the documented ?present flag. The opener seeds Spectrometer, then the CSS-hidden header still mounts SeedTrials. Its effect opens Beam profile and Thermal drift, and addTrial focuses each new trial. The presentation follows that focus to Thermal drift instead of keeping the one seeded trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabHeader.tsx
- size: function
- cause: initial presentation mounts hidden consumer chrome
- confidence: sure

## A lab mounted into an iframe changes its parent document's title
- where: packages/labkit/src/lab/Lab.tsx:113 (Lab)
- scenario: Use the iframe-container setup from Lab.presentation.test.tsx and give the lab documentTitle="Bench". The title hook writes to the global document and joins the parent's title stack. The iframe's title should change while the parent keeps its own title.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/useDocumentTitle.ts
- size: function
- cause: title claim uses the executing document
- confidence: sure

## A full-page lab in a shadow root leaves the document's default margin
- where: packages/labkit/src/lab/Lab.less:6 (body margin rule)
- scenario: Mount a lab in a shadow root under a block host that fills the body's content width and is 100vh tall. LabShell detects the page-sized box and assigns lk-shell--page, but the document's body:has selector cannot match descendants across the shadow boundary. The default margin offsets the lab and makes the viewport-height layout scroll.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.tsx
- size: function
- cause: page marker is inside a shadow tree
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
packages/labkit/src/lab/LabContextProvider.tsx
packages/labkit/src/lab/LabFullChrome.stories.tsx
packages/labkit/src/lab/LabHeader.tsx
packages/labkit/src/lab/LabMenuBar.tsx
packages/labkit/src/lab/LabPage.tsx

<!-- done: 6 findings, files read: 13 -->
