## Undo immediately recreates the FullChrome story's opening marks
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:102 (SeedMarks)
- scenario: Undo the opening edit in an AllChrome trial before its first sample arrives. Undo restores the empty marks array and seeded=false. The effect sees seeded=false and writes the two peaks back, so the edit cannot be undone and the new write can replace the redo history.
- evidence: read
- severity: medium
- size: function
- cause: the reseeding guard is itself in the undo snapshot
- confidence: sure

## FullChrome exposes scan settings that have no effect on the scan
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:48 (scanSchema)
- scenario: Change Integration from 250 ms to 1000 ms and restart the Spectrometer job. The run always uses its closed-over SweepSpec and the same fixed 1200 ms cadence and sample formula. Source, Channel, and Auto baseline are also accepted as editable settings but never read by the job or drawing layers.
- evidence: read
- severity: low
- size: design
- cause: scan inputs are disconnected from the job and plot
- confidence: sure

## LabBoundary shares the enclosing trial's pointer store
- where: packages/labkit/src/lab/LabBoundary.tsx:138 (LabBoundary)
- scenario: Render a workshop preview of a camera instrument inside a trial using LabBoundary. The inner camera sees the enclosing trial's PointerContext, so cameraScope skips creating its own pointer provider. Pointer publications and usePointerPosition readers in the preview and the host use the same store. On a bare page the preview camera owns its pointer store.
- evidence: read
- severity: medium
- size: function
- cause: the boundary isolates actions and deps but leaves the pointer context inherited
- confidence: sure

## Exiting a presentation started at mount replaces the running trial's canvas
- where: packages/labkit/src/lab/LabPage.tsx:217 (LabContent)
- scenario: Mount a lab with present and a canvas instrument whose stage calls usePresentation().exit(). On exit, the workspace moves from a fragment into LabPanes and two Split components, tearing down the trial and its canvas. Stage-local React state is reset and an auto job is canceled and restarted. The presentation guide describes a single tree that keeps its canvases and contexts.
- evidence: read
- severity: medium
- size: design
- cause: enabling panes reparents the workspace in the React tree
- confidence: sure

## A header command can still run after its header is removed
- where: packages/labkit/src/lab/Lab.tsx:261 (LabRuntime)
- scenario: Give a header contribution an onActivate handler and a key, then set header={false}. The button and menu disappear, but LabCommands still registers that contribution with its key on the enabled lab dispatcher. Pressing the key during the embedded view still invokes the removed control. The same path lets a hidden header command run during presentation.
- evidence: read
- severity: medium
- size: function
- cause: header command registration ignores header and presentation state
- confidence: sure

## Shrinking the header discards keyboard focus on the control it hides
- where: packages/labkit/src/lab/LabHeader.tsx:60 (InMenus)
- scenario: Tab to Add trial or Theme at a desktop width, then resize the lab below the menu threshold, for example by resizing a pane. The span receives display:none from the container rule, so the focused button loses focus and the browser has no handoff to its Lab or View menu. Keeping the React child mounted alone does not preserve keyboard focus.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.less
- size: function
- cause: responsive control hiding has no focus handoff
- confidence: sure

## Header menu commands lose the original row's keyboard and selection behavior
- where: packages/labkit/src/lab/LabCommands.tsx:142 (MenuEntryCommand)
- scenario: Give an instrument chooser in a header menu a radio row with an access letter and keepOpen=true. In the header dropdown the letter chooses the row, it is announced as a radio item, and the menu stays open. The mirrored Lab menu converts the same row to a plain action carrying only its checked state, so the access letter stops working, it is announced as a checkbox, and choosing it dismisses the menu.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/labMenus.ts, packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: menu entry metadata is lost in the action round trip
- confidence: sure

## The lab resets the host body's margin when a viewport-sized shell sits below host content
- where: packages/labkit/src/lab/Lab.less:6 (body margin rule)
- scenario: Render a normal page heading above a full-width Lab with its default viewport height. LabShell's page detection compares only height and width, so the shell below the heading still gets lk-shell--page. The selector removes the host body's margin, shifting the heading and the rest of the page even though the lab is only one section of it.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.tsx
- size: function
- cause: page detection checks dimensions without checking the shell's position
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

<!-- done: 8 findings, files read: 13 -->
