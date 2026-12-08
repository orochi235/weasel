## A stored lab takes a replacement clock while its records are loading
- where: packages/labkit/src/lab/Lab.tsx:111 (Lab)
- scenario: Mount with a storage adapter that is still loading and clock A, then rerender with clock B before opening completes. The runtime mounts with B and useLabClocks captures it permanently, although the clock is documented as read at Lab mount and Lab warns that B was ignored.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: mount-only clock captured by the late-mounting runtime
- confidence: sure

## A color-mode update during storage loading is skipped
- where: packages/labkit/src/lab/Lab.tsx:135 (useHeldProps)
- scenario: Mount a stored lab in light mode and rerender with dark mode before storage opens. The fallback shows dark, but the runtime is initialized from the original open and may show light. The runtime initializes its comparison ref with dark and skips applying it, although a later change to the mode prop should switch the lab.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: mode comparison starts after the asynchronous open
- confidence: sure

## An inline presentation resets the surrounding page's body margin
- where: packages/labkit/src/lab/Lab.less:5 (body selector)
- scenario: Mount a bare presenting lab with header={false} inside a host page that uses an 8 px body margin. The .lk-lab--present selector clears that margin across the whole page, although an inline presentation and a bare shell are meant to leave the host's page framing in place.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: global margin reset matches inline presentations
- confidence: sure

## Closing a trial in the TwoTrials story immediately opens another one
- where: packages/labkit/src/lab/Lab.stories.tsx:38 (AddSecondTrial)
- scenario: Open TwoTrials and close either trial. The context update reruns the seeding effect and adds a replacement Stub. The close control should leave the remaining trial open by itself after the initial pair has been seeded.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: initialization effect runs on every trial count change
- confidence: sure

## Lab context menus open outside the lab theme
- where: packages/labkit/src/lab/LabActions.tsx:94 (LabContextMenus)
- scenario: Render a dark or custom-themed Lab on an unthemed or differently themed page and open a trial camera's context menu. The menu host's portal anchor is a sibling of the LabTheme subtree. Its nearest themed ancestor is therefore the host page's theme, if any, so the menu gets the page's tokens or none instead of the lab's.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabPage.tsx
- size: function
- cause: menu portal anchor is outside the themed subtree
- confidence: sure

## The sweep story retains one abort listener for every completed wait
- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:42 (wait)
- scenario: Let a Spectrometer sweep finish normally. All 24 waits resolve through their timers, leaving all 24 abort callbacks attached for as long as the signal is retained. Each wait should detach its callback as it settles. If a sweep calls wait with an already-aborted signal, it also waits out the whole delay because adding a listener does not replay the abort event.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: timer completion does not clean up the abort listener
- confidence: sure

## A presented embed displays storage maintenance notices
- where: packages/labkit/src/lab/LabPage.tsx:191 (LabContent)
- scenario: Reopen a stored presentation whose presentation namespace contains an unreadable trial or snapshot. The warning and Discard button render above the presented trial and consume part of the embed's height because they are outside the lab surface where presentation hides adjacent chrome. A presentation is meant to show the trial without lab chrome.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: storage notices render independently of presentation
- confidence: sure

## An abandoned Lab render leaves a stored lab open
- where: packages/labkit/src/lab/Lab.tsx:84 (Lab)
- scenario: Render a stored Lab inside a Suspense boundary before a sibling that suspends on its first render, then replace the suspended tree before it commits. useOpenOnce has already started opening storage from render, but its cleanup is installed only by the commit effect. Once the open succeeds, its record subscriptions and openLabs entry have no owner to close them.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts
- size: design
- cause: resource acquisition precedes commit and cleanup registration
- confidence: sure

## Two labs can route the same shortcut to the wrong workspace
- where: packages/labkit/src/lab/LabActions.tsx:66 (LabKeys)
- scenario: Mount two Labs on one page, each with a camera, and use Mod+= with focus in the second trial. Each LabKeys dispatcher listens on the document with no canvas or lab element to scope the event. Each independent registry's root counts as active, so the earlier listener can consume the chord and zoom its own trial even though focus is in the other lab.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx
- size: design
- cause: document-level dispatcher lacks lab ownership
- confidence: sure

## A built-in menu key collision disconnects a custom setting from its value
- where: packages/labkit/src/lab/LabMenuBar.tsx:35 (LabMenuBar)
- scenario: Extend View with a boolean leaf at view.zoom and supply its value and change handler under that declared path. With header zoom enabled, the built-in group occupies view.zoom and the merge renames the boolean to view.zoom~1. LabMenuBar passes values and onChange through unchanged, so the leaf displays its default and reports edits under the renamed path. Turning off header zoom gives the same setting its original path again.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts
- size: function
- cause: merged paths do not map back to consumer paths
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

<!-- done: 10 findings, files read: 12 -->
