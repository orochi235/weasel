## A clock prop change during storage loading changes which clock opens
- where: packages/labkit/src/lab/Lab.tsx:174 (LabRuntime)
- scenario: Mount a stored lab with a shared clock and remove that prop while the storage adapter is still loading. LabRuntime first mounts with the new value and useLabClocks creates no shared clock, although the public prop is read once at Lab mount and the warning says the change was ignored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clock captured at runtime mount
- confidence: sure

## A mode change during storage loading is lost
- where: packages/labkit/src/lab/Lab.tsx:136 (useHeldProps)
- scenario: Mount a stored lab with mode light and no saved mode, then change the prop to dark while the adapter is still opening. The store opens in light and the first useHeldProps call initializes its comparison ref to dark, so the lab stays light even though later prop changes are supposed to switch it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison starts after the async open
- confidence: sure

## Two Trials adds a third trial in Strict Mode
- where: packages/labkit/src/lab/Lab.stories.tsx:37 (AddSecondTrial)
- scenario: Render TwoTrials under React StrictMode. Both executions of the mount effect see the initial one-trial context, and each calls addTrial against the live store. The story shows three trials instead of two.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mount effect uses a stale trial count
- confidence: sure

## An abandoned Lab render leaves an open record cache behind
- where: packages/labkit/src/lab/Lab.tsx:84 (Lab)
- scenario: Start rendering a stored Lab inside a Suspense boundary, let a sibling suspend before the boundary commits, then navigate away while it is suspended. Lab has already called openStoredLab from render, but useOpenOnce installs its cleanup only in a committed effect. The abandoned cache can finish opening and retain its storage subscription and page-leave listener.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts
- size: design
- cause: resource opened before a lifetime is established
- confidence: sure

## Unbroken record names and errors overlap the Discard control
- where: packages/labkit/src/lab/Lab.less:32 (.lk-unreadable__what)
- scenario: On a phone-width lab, load an unreadable snapshot with a long unbroken label or serializer error token. The flex item shrinks, but its text can still paint beyond the item into the adjacent Discard control instead of wrapping inside the notice.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flex shrinking without text wrapping
- confidence: sure

## Lab-wide shortcuts listen in the wrong document when the Lab mounts into an iframe
- where: packages/labkit/src/lab/LabActions.tsx:67 (LabKeys)
- scenario: From a parent window render a Lab into a same-origin iframe document, then enter presentation and press Escape inside the iframe. The lab dispatcher receives a permanently null element ref, so attachInput listens on the script window's document. The iframe keystroke never reaches the exit command.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/lab/LabProviders.tsx, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: page key listeners lack the lab's document
- confidence: sure

## LabBoundary leaves the enclosing lab's ambient canvas contributions in scope
- where: packages/labkit/src/lab/LabBoundary.tsx:118 (LabBoundary)
- scenario: Mount a workshop canvas beneath LabBoundary inside a Lab with devtools explicitly enabled in a production build. The new registries and reset labkit contexts leave core's ambient contributions provider in scope, so the workshop canvas inherits the enclosing Lab's devtools attachment even though the same canvas on a bare page would not register.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/ambientContributions.tsx
- size: function
- cause: missing ambient contributions reset
- confidence: sure

## View → Marks reflects a temporary hold instead of the saved switch
- where: packages/labkit/src/lab/LabCommands.tsx:65 (MarksCommand)
- scenario: Turn Marks off, hold marks on with useHoldMarks, and open the View menu. Its Marks row reads checked. Clicking it repeatedly always writes false because the hold keeps lab.marks true, so there is no way to switch marks back on until the hold ends.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/labMarks.ts, packages/labkit/src/lab/storeCommands.ts, packages/labkit/src/lab/LabContext.ts
- size: function
- cause: effective visibility used as toggle state
- confidence: sure

## The sweep keeps abort listeners after each timer completes
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:39 (wait)
- scenario: Leave Spectrometer running normally. Every completed delay leaves its abort handler on the job signal until abort or collection, accumulating up to 24 handlers in the run. If the generator is resumed with a signal already aborted, the next wait also takes the full delay because adding an abort listener then cannot observe the event that already fired.
- evidence: read
- severity: low
- fix:
- size: function
- cause: abort subscription survives normal completion
- confidence: sure

## Dropped sweep frames shift subsequent samples to earlier positions
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:131 (scanInstrument)
- scenario: Run Beam profile, whose frames 4 and 9 fail. The generated signal is a function of the original frame index, but the trace uses the dense array index of successful samples, so frame 5 appears at x=40 instead of x=50 and later frames shift by two positions after the second drop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sample frame index discarded
- confidence: sure

## Stored-record notices take space above a presented trial
- where: packages/labkit/src/lab/LabPage.tsx:191 (LabContent)
- scenario: Present a valid trial from a stored workspace that also has a snapshot whose serializer failed. UnreadableRecords stays mounted in the shell body outside the lab body targeted by the presentation selectors. Its warning and Discard control remain visible and reduce the trial's available height.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/presentation.less
- size: line
- cause: notice outside presentation visibility rules
- confidence: sure

## Lab overlay contributions remain visible in presentation
- where: packages/labkit/src/lab/LabPage.tsx:194 (LabContent)
- scenario: Contribute a visible DOM overlay to the lab, then present a trial. LabSurface renders it as a direct child of the lab body beside the workspace. The presentation rules hide siblings farther down the trial's ancestor chain and special-case the palette, leaving this overlay visible over the presented trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabSurface.tsx, packages/labkit/src/lab/presentation.less
- size: function
- cause: overlay outside presentation visibility rules
- confidence: sure

## An inline presenting lab removes its host page's body margin
- where: packages/labkit/src/lab/Lab.less:5 (body margin rule)
- scenario: Place a lab with header={false} and present inside an existing same-document page with an 8px body margin. Its bare shell would leave the host layout alone, but the presence of lk-lab--present matches the document-wide selector and shifts page content outside the embedded lab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: body reset matches inline presentation
- confidence: sure

## View offers zoom steps the header already disables
- where: packages/labkit/src/lab/LabMenuBar.tsx:28 (LabMenuBar)
- scenario: Zoom the focused trial to its camera maximum. The header's Zoom in button disables, but View → Zoom in stays enabled because the menu resolves lab.zoom variants using an enabled predicate that only checks for a camera. Selecting it runs a step the camera clamps back to its current zoom.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabZoom.tsx
- size: function
- cause: variant command and button use different enablement rules
- confidence: sure

## The shortcut sheet still opens over a presented trial
- where: packages/labkit/src/lab/LabPage.tsx:192 (LabContent)
- scenario: Open a lab with present={true} and default shortcuts, focus its stage, and press Shift+/. LabContent still mounts the sheet and its lab-wide command. The dialog opens over the trial even though the lab is presenting without its chrome.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shortcut sheet ignores presentation state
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

<!-- done: 15 findings, files read: 12 -->
