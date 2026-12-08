## Mode changes during storage loading are lost
- where: packages/labkit/src/lab/Lab.tsx:136 (useHeldProps)
- scenario: Mount a stored lab with mode light and change it to dark while its storage read is pending. The store opens using the captured light prop or its saved mode. The runtime initializes its comparison ref to dark and skips the effect, so the later prop change never reaches the store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison starts at runtime mount instead of lab open
- confidence: sure

## Completed sweep delays retain abort listeners
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:39 (wait)
- scenario: Let the Spectrometer complete all 24 frames. Every completed delay leaves its abort callback attached to the run signal until abort or collection. Each delay should release its callback when it settles. An already-aborted signal also waits the full delay because registering a listener does not replay abort.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing listener cleanup and abort precheck
- confidence: sure

## Closing a trial in Two Trials immediately opens another
- where: packages/labkit/src/lab/Lab.stories.tsx:37 (AddSecondTrial)
- scenario: Open the Two Trials story and close either trial. The lab context updates to one trial, the seeding effect runs again, and a new Stub trial takes focus. Closing should leave the remaining trial on screen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mount seeding runs on every context update
- confidence: sure

## Lab keyboard shortcuts listen in the wrong document when mounted into an iframe
- where: packages/labkit/src/lab/LabActions.tsx:67 (LabKeys)
- scenario: Render a lab into a same-origin iframe container from the parent React tree, as the presentation tests do. Keydown inside the iframe never reaches the parent document listener, so lab shortcuts such as Escape to leave a workspace presentation do nothing there. The dispatcher should listen in the lab element's owner document.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/lab/LabProviders.tsx
- size: function
- cause: null dispatcher element selects the script window
- confidence: sure

## The Marks menu cannot turn on the switch while marks are held
- where: packages/labkit/src/lab/LabCommands.tsx:65 (MarksCommand)
- scenario: Start with marks off, then temporarily show them with useHoldMarks. View → Marks appears checked and selecting it writes false every time. When the hold ends, the marks disappear despite the user's attempt to enable them. The menu should display and toggle the saved switch while the hold independently keeps the overlays visible.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/labMarks.ts, packages/labkit/src/lab/storeCommands.ts, packages/labkit/src/lab/LabContext.ts
- size: design
- cause: switch command reads effective visibility
- confidence: sure

## The shared clock takes prop changes that occur during storage loading
- where: packages/labkit/src/lab/Lab.tsx:174 (LabRuntime)
- scenario: Mount a stored lab with a one-minute clock and replace that declaration with a two-minute clock while the storage adapter is still reading. Lab warns that the change is ignored, but the clock initializes from the new declaration after the read. The clock should use the declaration from the lab's mount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clock captured after asynchronous open
- confidence: sure

## Shift+/ can open the lab shortcut sheet over a presentation
- where: packages/labkit/src/lab/LabPage.tsx:192 (LabContent)
- scenario: Open an ordinary lab with present or still enabled and press Shift+/ while focus is on the page. The lab's shortcut command remains registered and opens its sheet over the presented trial. The presentation should keep the lab's chrome out of the trial view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shortcut sheet gating ignores presentation state
- confidence: sure

## A sibling lab can take shortcuts intended for the focused lab
- where: packages/labkit/src/lab/LabActions.tsx:66 (LabKeys)
- scenario: Mount two labs in one document, each with a camera, and click a trial in the second lab. Press Mod+=. Both labs have independent root action registries and document listeners with no target element. The first listener can zoom its own focused trial and prevent the second listener from zooming the trial the user clicked.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/lab/LabProviders.tsx
- size: design
- cause: page keyboard dispatch has no lab ownership check
- confidence: sure

## A headerless inline presentation removes the host page's body margin
- where: packages/labkit/src/lab/Lab.less:5 (body margin rule)
- scenario: Embed a headerless lab in an article whose body uses the browser's default margin, then start that lab in presentation mode. The presentation class matches the global body selector and pulls the whole article flush to its viewport. A lab framed by its host page should leave that page's margin in place.
- evidence: read
- severity: low
- fix:
- size: line
- cause: presentation class treated as a fullscreen shell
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
<!-- done: 9 findings, files read: 12 -->
