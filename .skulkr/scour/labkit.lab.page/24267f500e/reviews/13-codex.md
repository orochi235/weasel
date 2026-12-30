## Undo immediately restores the opening marks in the FullChrome story
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:105 (SeedMarks)
- scenario: Open AllChrome and click Undo on the seeded marks edit. Undo restores the original state with no marks and seeded=false, which triggers the effect to insert both marks again. The marks should stay removed until Redo or another edit adds them.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: initialization guard is part of the history snapshot
- confidence: sure

## A lab mounted into another window changes the opener's title
- where: packages/labkit/src/lab/Lab.tsx:113 (Lab)
- scenario: Portal a lab with documentTitle="Bench" into a same-origin iframe, using the cross-document setup in Lab.presentation.test.tsx. The opener document gets "Bench" and the frame retains its old title. The title claim and its cleanup should belong to the document containing the lab.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/useDocumentTitle.ts, packages/labkit/src/lab/LabShell.tsx
- size: design
- cause: title claim has no owning document input
- confidence: sure

## A viewport-height lab below other page content resets the host's margins
- where: packages/labkit/src/lab/Lab.less:6 (body margin rule)
- scenario: Place a lab in a full-width 100dvh section after an introductory heading. LabShell's fillsPage tests its width and height alone, so it marks the section as the page and the selector removes the body's margin around the introduction too. An embedded lab below page content should leave the host margin in place.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabShell.tsx
- size: function
- cause: size-only page detection
- confidence: sure

## Narrow headers yield their controls to disabled menus
- where: packages/labkit/src/lab/LabMenuBar.tsx:38 (useOfferedLabMenus)
- scenario: Place a phone-width Lab inside the UI package's Disabled scope. MenuBar reads that scope and disables Lab and View, but useOfferedLabMenus still lists them as enabled when their schema conditions pass. The Add trial, zoom and theme controls disappear, including the zoom readout, even though the menus cannot be opened. The controls should stay visible in their disabled state.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: offered titles ignore the surrounding Disabled scope
- confidence: sure

## Header menu commands lose the row's glyph
- where: packages/labkit/src/lab/LabCommands.tsx:142 (MenuEntryCommand)
- scenario: Give a header menu's Export item an icon supported by the DOM menu renderer. The header menu displays it, but Lab → the same submenu resolves its row through this command, which forwards shortcut, grade and description without the icon. The corresponding row should carry the glyph in both places.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: incomplete row-to-command metadata forwarding
- confidence: likely

## Presentation flags are read from the wrong URL for a lab rendered into another document
- where: packages/labkit/src/lab/Lab.tsx:86 (Lab)
- scenario: Render a Lab from the parent React app into a same-origin frame whose URL ends in ?present, using the cross-document rendering pattern in Lab.presentation.test.tsx. With no present prop and no flag in the parent URL, it opens the ordinary workspace and uses the ordinary storage key. It should present the selected trial and, if stored, use the separate presentation records. The reverse mismatch also happens when the flag is only in the parent URL.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/presentation.tsx
- size: design
- cause: URL-dependent initialization precedes discovery of the target document
- confidence: sure

## Adding the first footer contribution can reset the consumer's footer state
- where: packages/labkit/src/lab/LabPage.tsx:171 (labFooter)
- scenario: Supply footer={<><EditableNote /><Counter /></>} and enter a note. Then add the first footer contribution through labChrome. Before the update the consumer's unkeyed fragment is the footer's top-level child and React reconciles its contents directly. After the update that fragment becomes a nested child of the new wrapper fragment, so React remounts those components and loses the draft and counter. Adding or removing a sibling contribution should preserve the existing footer components.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: footer nesting depends on contribution presence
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

<!-- done: 7 findings, files read: 13 -->
