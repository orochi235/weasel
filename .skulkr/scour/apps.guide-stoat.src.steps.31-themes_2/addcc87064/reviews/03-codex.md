## The overview allows box sizes the main canvas prevents
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:263 (StoatEditor)
- scenario: Select an 80-unit-tall box in the overview and resize it below 40 world units. The overview has no minimum-size behavior and writes the smaller pose to the shared scene. The same resize in the main canvas stops at 40.
- evidence: read
- severity: medium
- size: line
- cause: shared editing surfaces use different resize behaviors
- confidence: sure

## Hiding a page in the paint-order panel leaves its paper visible
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:127 (StoatEditor)
- scenario: Uncheck the first page's visibility in the paint-order panel. The page's scene content disappears, while the white sheet remains visible on both canvases. The paper layer draws every placed page, and placement still includes hidden pages.
- evidence: read
- severity: medium
- size: function
- cause: paper rendering reads page placement without effective visibility
- confidence: sure

## A hidden box can still attract the connector endpoint
- where: apps/guide-stoat/src/steps/31-themes/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Done through the paint-order panel, then drag Start's connector near Done's former center with snapping on. The hidden box still offers its center and can capture the endpoint and show a snap mark, although releasing there cannot pick Done. A hidden target should offer no snap point.
- evidence: read
- severity: medium
- size: line
- cause: the center source iterates the structural render order without testing visibility
- confidence: sure

## A picture over a box can turn a center snap into a failed connection
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:64 (connectAction)
- scenario: Drop a picture over the center of Done while leaving part of Done exposed. Drag Start's connector over the exposed part close enough to snap to Done's center. The preview shows the endpoint snapped to Done, but release picks the picture at that center and discards the connection. The preview and commit should agree on whether this is a valid target.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/centers.ts
- size: function
- cause: the snap source offers box centers independently of drop eligibility
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/StylePanel.tsx
apps/guide-stoat/src/steps/31-themes/TreePanel.tsx
apps/guide-stoat/src/steps/31-themes/arrange.ts
apps/guide-stoat/src/steps/31-themes/centers.ts
apps/guide-stoat/src/steps/31-themes/clipboard.ts
apps/guide-stoat/src/steps/31-themes/commands.ts
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts
apps/guide-stoat/src/steps/31-themes/document.ts
apps/guide-stoat/src/steps/31-themes/drawBox.ts

<!-- done: 4 findings, files read: 12 -->
