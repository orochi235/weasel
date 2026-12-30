## Undoing the opening marks reapplies them immediately
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:105 (SeedMarks)
- scenario: Open WithFooter and click Undo as soon as the seeded edit is available. Undo restores the initial state with no marks and seeded=false, so the effect runs again, restores the marks and writes a new edit. The first undo should remove the markers and let Redo bring them back.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabFullChrome.stories.tsx
- size: function
- cause: one-time effect gated by an undoable state field
- confidence: sure

## The SingleInstrument story still renders Undo and Redo
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:261 (runLog)
- scenario: Open SingleInstrument. Its description promises an instrument without undo, but runLog omits the option. undoCapability supplies default undo and builtinContributions renders Undo and Redo. The story should explicitly disable undo to demonstrate the toolbar described.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabFullChrome.stories.tsx
- size: line
- cause: omitted capability enables default undo
- confidence: sure

## A header menu row loses its keep-open behavior in the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:142 (MenuEntryCommand)
- scenario: Declare a header menu item with keepOpen: true so users can toggle several overlays without repeatedly opening the menu. The header menu honors keepOpen, but choosing its mirror under Lab closes the menu. MenuEntryCommand registers only the callback and action metadata, and labMenus converts the mirror to a plain action leaf whose resolved row has no keepOpen.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabCommands.tsx, packages/labkit/src/lab/labMenus.ts, packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: menu-entry behavior lost in conversion to an action
- confidence: sure

## Narrowing the header can drop keyboard focus from its controls
- where: packages/labkit/src/lab/LabHeader.tsx:64 (InMenus)
- scenario: Tab to Add trial or Theme in a wide lab and narrow its container below 39.98rem. The in-menus wrapper becomes display:none. The focused button stays mounted but loses focus, and no equivalent menu title receives it. Focus should move to the Lab or View title that now offers the same control.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabHeader.tsx, packages/labkit/src/lab/LabShell.less
- size: function
- cause: focused controls hidden without transferring focus
- confidence: sure

## A lab rendered in another document reads presentation flags from the script's URL
- where: packages/labkit/src/lab/Lab.tsx:86 (Lab)
- scenario: Render a lab into a same-origin iframe whose URL has ?present while the parent URL has no presentation flag, using the cross-document mount exercised in Lab.presentation.test.tsx. presentationStart reads the script's location before the lab has an element. The lab opens its workspace and, if stored, opens its normal key, although the framed page requested a presentation and its separate store.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/lab/presentation.tsx, packages/labkit/src/lab/bare.ts
- size: design
- cause: presentation startup uses global location
- confidence: sure

## A framed lab changes the parent document's title
- where: packages/labkit/src/lab/Lab.tsx:113 (Lab)
- scenario: Render a lab with documentTitle into a same-origin iframe from the parent React tree. The hook claims the script's document, changing the parent's title and leaving the frame's title alone. The claim and its restoration should apply to the document containing the lab.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/lab/useDocumentTitle.ts
- size: function
- cause: title claim uses the global document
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
