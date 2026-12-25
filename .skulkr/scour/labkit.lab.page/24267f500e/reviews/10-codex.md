## An inline presented lab removes the host page's body margin
- where: packages/labkit/src/lab/Lab.less:6 (body selector)
- scenario: Put a Lab with present and the default header setting into a sized container on an ordinary host page. LabPage passes the default true header to LabShell, so the shell keeps its non-bare class even though presentation CSS hides the header. The global selector resets the host page's body margin, shifting content outside the lab. Inline presentation should leave the host page's margin in place.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabPage.tsx
- size: line
- cause: fullscreen selector also matches inline presentations
- confidence: sure

## Header menu links stop navigating when selected through the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:113 (MenuEntryCommand)
- scenario: Declare a header menu with an item whose href is a help page and whose run callback does nothing, as supported by MenuItemEntry. Choosing it from the header button follows the link through the shared menu panels. Choosing the same item under the built-in Lab menu invokes only run and stays on the current page.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts, packages/labkit/src/chrome/headerMenuEntries.ts
- size: design
- cause: menu rows projected to commands lose navigation
- confidence: sure

## A removed lab can keep ownership of the remaining lab's page shortcuts
- where: packages/labkit/src/lab/LabActions.tsx:84 (LabKeys)
- scenario: Mount two labs, click a non-focusable part of the first lab, then close that lab from an application control that leaves focus on the body. The last pressed element still has the detached lab root as its closest .lk-lab. The remaining lab's dispatcher stays disabled until another press or focus change inside it, even though no mounted lab owns the key.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labKeyOwner.ts
- size: function
- cause: last press can point into a detached lab and unmount does not notify ownership subscribers
- confidence: sure

## Two Lab document titles restore in the wrong order
- where: packages/labkit/src/lab/LabPage.tsx:147 (LabPage)
- scenario: Mount Lab A with documentTitle A, then mount Lab B with documentTitle B in the same document. Unmount A while B stays mounted. The shell's cleanup restores the original host title immediately, and later unmounting B leaves A as the title. B should retain its title until it unmounts, after which the host title should return.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabShell.tsx
- size: design
- cause: independent title effects restore stale snapshots
- confidence: sure

## Footer content equal to zero renders outside the footer
- where: packages/labkit/src/lab/LabPage.tsx:170 (labFooter)
- scenario: Pass a live numeric readout as footer and let it reach zero. With no footer contributions, labFooter returns 0, so LabShell's footer && expression inserts a bare zero below the workspace without the footer styling or landmark. With a footer contribution the fragment is truthy and the same zero appears in the footer.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.tsx
- size: line
- cause: truthiness used to test ReactNode presence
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

<!-- done: 5 findings, files read: 12 -->
