## Next page can navigate to paper the editor has hidden
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:185 (StoatEditor)
- scenario: Hide the second page in the Order tab, fit the first page, then choose View → Next page. The command receives all placed pages and fits the hidden second page, whose paper and contents are absent. Navigation should choose among the shown pages.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: navigation bypasses the filtered page list
- confidence: sure

## Shift has no effect on a connection drag
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:76 (connectAction)
- scenario: Start dragging a box's connection handle, hold Shift, and move diagonally at an angle between the expected constraint directions. The endpoint behaves exactly as it did without Shift. The action advertises the Constrain modifier and passes it to the snap session, but omits the constraint configuration, so the resolver leaves the pointer free.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing snap constraint configuration
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts

<!-- done: 2 findings, files read: 4 -->
