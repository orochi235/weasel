## Undo immediately restores the opening marks in the FullChrome story

- where: packages/labkit/src/lab/LabFullChrome.stories.tsx:105 (SeedMarks)
- scenario: Open AllChrome and undo its opening marks edit before making any other edit. Undo restores both the empty marks array and `seeded: false`. The effect then adds both marks again through an undoable write, so the user cannot leave the edit undone or redo it.
- evidence: read
- severity: low
- size: function
- cause: one-time initialization flag is part of undoable state
- confidence: sure

## A lab rendered into an iframe changes the parent document's title

- where: packages/labkit/src/lab/Lab.tsx:113 (Lab)
- scenario: Mount a lab into a same-origin iframe's document from the parent, as in the framed presentation test, and pass `documentTitle="Preview"`. The title claim uses the module's global document, so the parent tab changes title and the frame's document title stays as it was. A titled lab in each document also ends up sharing the same title stack.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/lab/useDocumentTitle.ts
- size: function
- cause: title claims use the script document instead of the mount document
- confidence: sure

## A late storage read can undo a live mode prop change

- where: packages/labkit/src/lab/Lab.tsx:167 (useHeldProps)
- scenario: Open a stored lab whose saved mode is dark, with the storage read slow enough to render the provisional lab. Change the mounted `mode` prop to light while that read is pending. The lab switches to light, then `mergeLate` overwrites it with dark. The held prop is already marked as applied, so the documented live change is lost.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/state/openLabStore.ts
- size: design
- cause: the late merge cannot distinguish an initial mode from a later write
- confidence: sure

## A lab nested in a trial keys its page preferences by the outer trial

- where: packages/labkit/src/lab/Lab.tsx:254 (LabRuntime)
- scenario: Render a trialless lab with its own storage key inside an instrument and use `usePersistedState('tab', 'overview')` in the inner lab's page. The inner page writes to the inner lab's record cache under the outer trial ID. Opening that same inner lab under a replacement outer trial, or on a standalone page, loses the saved tab. The inner page is outside its own trials and should use its own lab-scoped key.
- evidence: read
- severity: medium
- size: line
- cause: the lab switches record caches without resetting the inherited trial ID
- confidence: sure

## An open Lab menu can keep displaying stale command availability

- where: packages/labkit/src/lab/LabMenuBar.tsx:51 (LabMenuBar)
- scenario: A header menu contribution derives a row's disabled state from its trial, for example enabling Export once a sweep has produced samples. Open that contribution's copy in the Lab menu before the first sample arrives. The next trial update changes the row's enabled callback and rebuilds the schema, but `useCommand` retains the registered action and `MenuBar` redraws open entries only on a values change, menu write, or registry notification. Export stays visibly disabled and cannot be chosen until reopening the menu.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx, packages/ui/src/components/MenuBar/MenuBar.tsx, packages/ui/src/components/Bar/useRedrawOnChange.ts
- size: function
- cause: open rows do not refresh when their schema and live command state change
- confidence: sure

## A header menu row loses its keep-open behavior in the Lab menu

- where: packages/labkit/src/lab/LabCommands.tsx:143 (MenuEntryCommand)
- scenario: Add a header menu item such as a visibility toggle with `keepOpen: true`. Choosing it from the header menu leaves the menu open. Choosing the same item under Lab runs it but closes the menu, preventing a second toggle without reopening it. Conversion into a command-backed preference action drops the row's keep-open setting.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/labMenus.ts, packages/routing/src/menus/resolveMenu.ts, packages/prefs/src
- size: design
- cause: the menu entry is flattened to a command without its activation policy
- confidence: sure

## A disabled menu bar still makes narrow headers hide their controls

- where: packages/labkit/src/lab/LabMenuBar.tsx:38 (useOfferedLabMenus)
- scenario: Wrap a phone-width lab in the UI's Disabled scope, such as while a host operation is pending. `MenuBar` disables its titles through `useDisabled()`, but `useOfferedLabMenus` sees the declarative conditions alone and still marks Add trial, Zoom, and Theme as available via those titles. The header hides those controls even though the menus cannot open.
- evidence: read
- severity: low
- size: line
- cause: the header and menu bar use different disabled state
- confidence: sure

## A footer contribution that draws nothing still takes up space

- where: packages/labkit/src/lab/LabPage.tsx:170 (labFooter)
- scenario: Supply a footer renderer that returns null when there is no status to show, and omit the footer prop. The shell receives a fragment containing `LabFooterRegion`, so it renders a footer with padding and a border even though that region resolves to null. The empty footer reduces the workspace height.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabPage.tsx, packages/labkit/src/chrome/LabChrome.tsx
- size: function
- cause: footer visibility is computed from contribution presence before rendering
- confidence: sure

## A presentation still opens the lab's editing context menu

- where: packages/labkit/src/lab/LabPage.tsx:211 (LabContent)
- scenario: Give a lab the context-menu definition from `Lab.contextMenu.test.tsx`, start it with `present`, and right-click the presented trial's camera. The camera still opens the lab host, and the host portals its menu outside the presentation's hidden elements. A viewer sees lab chrome and can execute its commands, such as changing the lab mode, during the chrome-free presentation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Lab.tsx, packages/labkit/src/lab/LabPage.tsx
- size: function
- cause: lab context-menu routing and rendering ignore presentation state
- confidence: sure

## The context provider can publish two different modes for one lab

- where: packages/labkit/src/lab/LabContextProvider.tsx:24 (LabContextProvider)
- scenario: A host supplies `value` and memoizes the optional `commands` to keep command-only readers stable across trial updates. When its theme toggle changes `value.mode` and the memo still holds the previous mode, the call typechecks and `useLabContext().mode` and `useLabCommands().mode` disagree under the same provider. The same split can make the two hooks invoke different trial operations.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabContextProvider.tsx, packages/labkit/src/lab/LabProviders.tsx
- size: design
- cause: two independently supplied sources for the same fields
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

<!-- done: 10 findings, files read: 13 -->
