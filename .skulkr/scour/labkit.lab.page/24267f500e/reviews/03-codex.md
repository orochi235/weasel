## A color-mode change during stored startup is lost
- where: packages/labkit/src/lab/Lab.tsx:135 (useHeldProps)
- scenario: Mount a stored lab with mode="light", then change it to "dark" while storage is loading. The store opens with the original props or its saved mode, and the runtime initializes its comparison ref to "dark", so it skips the update when it first mounts. A later change to the mode prop should switch the lab even if it arrives before loading completes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mode comparison starts after asynchronous opening
- confidence: sure

## Discarded renders leave lab stores open
- where: packages/labkit/src/lab/Lab.tsx:84 (Lab)
- scenario: Mount a lab under development StrictMode or in a render that React discards before commit. The render invokes the store opener, which installs a record-cache page-leave listener even for an unstored lab. A discarded hook instance never runs its cleanup effect. Repeated mounts can accumulate listeners, and stored labs can retain live record caches and storage subscriptions too.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts
- size: design
- cause: resource acquisition during render with effect-only cleanup
- confidence: sure

## Closing a trial immediately opens another in the TwoTrials story
- where: packages/labkit/src/lab/Lab.stories.tsx:37 (AddSecondTrial)
- scenario: Open TwoTrials and use either trial's Close button. The context updates to one trial, triggering the seeding effect again and opening a fresh Stub. The story should seed two trials on opening and let Close work thereafter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initialization runs on every trial-list change
- confidence: sure

## Completed sweep delays retain their abort handlers
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:39 (wait)
- scenario: Let the Spectrometer sweep advance through its 24 samples. Each successful delay leaves its abort handler on the run's signal, retaining the timer closure and causing all earlier handlers to run if the sweep is canceled later. Each delay should remove its handler as soon as it settles. A delay entered with an already-aborted signal also waits for the timer before the sweep can exit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: abort listener removed only when abort fires
- confidence: sure

## Lab context menus miss the lab's theme
- where: packages/labkit/src/lab/LabActions.tsx:94 (LabContextMenus)
- scenario: Mount a dark lab on a light page and open a context menu declared for a trial camera. The menu host's portal anchor is a sibling of the lab's themed subtree, so its panels go to the enclosing app's portal host or document.body and inherit that surface's tokens. The menu opened from the lab should use the lab's theme.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabPage.tsx
- size: function
- cause: portal anchor outside the themed shell
- confidence: sure

## A temporary marks hold prevents the Marks menu from turning the switch on
- where: packages/labkit/src/lab/LabCommands.tsx:65 (MarksCommand)
- scenario: Start with Marks off, show marks temporarily with useHoldMarks, then click View → Marks to keep them visible. The command reports the row as active and writes false because it reads effective visibility, which is true during the hold. When the hold ends, marks disappear. The menu should read and toggle the switch itself while the hold independently keeps marks visible.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/labMarks.ts, packages/labkit/src/lab/LabContext.ts, packages/labkit/src/lab/storeCommands.ts
- size: function
- cause: effective visibility used as persisted switch state
- confidence: sure

## Merged menu rows can lose their controlled values
- where: packages/labkit/src/lab/LabMenuBar.tsx:35 (LabMenuBar)
- scenario: Add a boolean named theme to the declared View menu and supply its controlled value at view.theme. The built-in View menu already uses theme, so merging renames the declared row to theme~1. The row reads its default and calls onChange with view.theme~1 even though the caller declared view.theme. The row should read and write the path from the caller's schema.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts
- size: function
- cause: schema keys remapped without remapping value paths
- confidence: sure

## Unreadable-record controls remain visible in presentation mode
- where: packages/labkit/src/lab/LabPage.tsx:191 (LabContent)
- scenario: Open a stored lab with one readable trial and an unreadable snapshot, then present the trial. The unreadable-record strip and its Discard button remain above the lab surface because the notice is outside the subtree presentation CSS collapses. Presentation should give the trial the whole body and leave that management control for the workspace.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/presentation.less
- size: line
- cause: notice lies outside the presentation hiding selectors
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
