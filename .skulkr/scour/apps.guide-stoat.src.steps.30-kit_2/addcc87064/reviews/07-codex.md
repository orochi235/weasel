## Fit page and Next page can navigate to hidden pages
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:163 (StoatEditor)
- scenario: Add a second page, hide it using the Paint order panel, then invoke Next page from the first page. Stoat removes the second page's paper and caption but still passes it to the navigation commands. Next page fits the hidden page's blank area, and Fit page there chooses the hidden page again. Page navigation should use the displayed pages.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: navigation receives the unfiltered page list
- confidence: sure

## The main camera strands content beyond the page margins
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:105 (StoatEditor)
- scenario: Select Start and use the inspector to set its X to 2000 px. The inspector commits the pose directly, and Stoat supports pasteboard content, but the main camera's pan bounds still end 200 units past the second page. At normal editing zoom, the box is offscreen and panning cannot reach it. The camera envelope should include content the editor allows the user to place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pan bounds use only page geometry
- confidence: sure

## Adding ordinary pages makes the overview crop the page run
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:167 (StoatEditor)
- scenario: Use Add page three times to make five 600 px wide pages. The 240 px wide overview needs a scale below 0.08 to show the complete run with its inset, but fitViewToBounds defaults to a 0.1 minimum. The centered overview crops both outer pages even immediately after its automatic fit. It should fit the whole run as advertised.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overview fit inherits the default minimum zoom
- confidence: sure

## A connection can commit after its source box is removed
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:88 (connectAction)
- scenario: Begin a connection from a newly drawn box while Open is still reading an earlier save. If that save replaces the scene before release, the source id is gone but the drop can still pick a surviving box such as Work. Stoat adds a Connect history entry with a dangling dependency, and the link derives no path. The release should decline once its source disappears.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the release validates only the destination
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/connect.ts

<!-- done: 4 findings, files read: 3 -->
