## A custom loading fallback delays the lab's document title
- where: packages/labkit/src/lab/Lab.tsx:112 (Lab)
- scenario: Mount a stored lab with documentTitle and a loading spinner as fallback. The default fallback shell sets the title during loading, but a custom fallback returns directly and leaves the previous page's title in place until storage opens. The prop promises the lab's title for its mounted lifetime.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabPage.tsx
- size: function
- cause: title ownership delegated to an optional fallback shell
- confidence: sure

## A disabled header dropdown can still run its actions from the Lab menu
- where: packages/labkit/src/lab/LabCommands.tsx:102 (HeaderMenuCommands)
- scenario: A header dropdown sets disabled while its ordinary action rows remain enabled, such as while a job runs. The toolbar's MenuButton blocks access, but the duplicate rows under Lab still run because registration checks each row's disabled flag alone.
- evidence: read
- severity: medium
- size: function
- cause: parent disabled state dropped when registering menu commands
- confidence: sure

## A lab in a fixed-size panel removes its host page's body margin
- where: packages/labkit/src/lab/Lab.less:6
- scenario: Embed a lab with its normal header in a sized panel, as MenusInHeaderNarrow does. The shell fits the panel width, but its presence matches the global body selector and removes the margin around unrelated host content. The reset is intended for viewport-filling shells.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.tsx
- size: design
- cause: header presence used as a proxy for fullscreen layout
- confidence: sure

## A conditional menu bar can remove the narrow header's only controls
- where: packages/labkit/src/lab/LabHeader.tsx:81 (labBar)
- scenario: An app gives its declared menu schema a root showIf condition, then turns that condition off in a narrow lab. MenuBar honors the condition for the merged Lab and View menus. The header still hides Add trial, zoom and the theme switch because menuBar is true, leaving neither route to those controls.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx, packages/labkit/src/lab/LabShell.less
- size: function
- cause: responsive fallback follows menu configuration instead of menu visibility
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

<!-- done: 4 findings, files read: 12 -->
