## Canceling a stencil carry can leave its replacement pointer session alive after unmount
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:117 (StencilPalette)
- scenario: Start dragging a stencil, switch windows with the mouse held, release outside the browser, then close or switch away from the guide using the keyboard. Blur ends the carry and opens a follow-up session, but unmount only cancels entries in the carry set. The follow-up can retain the removed row and document listeners indefinitely if the browser sees no further events from that pointer. Unmount should close the follow-up too.
- evidence: read
- severity: medium
- size: function
- cause: release-tracking session omitted from cleanup
- confidence: sure

## Long page names push box names out of the Boxes list
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:224 (.stoat-list-page)
- scenario: Open a document with a page named “Customer onboarding and account recovery workflow” and show Boxes with the sidebar at its minimum width. The page name cannot shrink and inherits the row's nowrap, so the box name collapses and the row clips the page name. The row should retain a readable box name and truncate the page name within the available width.
- evidence: read
- severity: medium
- size: line
- cause: unbounded non-shrinking page label
- confidence: sure

## The stacked overview is cut off in a narrow frame
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:95 (.stoat-body[data-stacked] .stoat-side > *)
- scenario: Embed Stoat in a 240px-wide frame. Its padding and the sidebar's border and gutter leave under 240px for the overview. The stacked rules make the section fit the sidebar, but Panels supplies the fixed-width 240px overview canvas from Stoat. The result overflows the panel and requires horizontal scrolling to see the whole overview.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: fixed overview width below the stacked breakpoint
- confidence: sure

## Page captions disappear when the canvas view is mirrored
- where: apps/guide-stoat/src/steps/30-kit/PageCaption.tsx:13 (PageCaption)
- scenario: Mount PageCaption with a SceneCanvas showing a Y-up view, the negative-Y scale exercised by the core canvas's insert preview tests. The projected world origin of the page is its screen bottom edge and the computed paper height is negative. The caption collapses instead of appearing at the screen top-left of the paper.
- evidence: read
- severity: low
- size: line
- cause: projected corners treated as ordered bounds
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/ActionButton.tsx
apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx
apps/guide-stoat/src/steps/30-kit/CommandDialogs.tsx
apps/guide-stoat/src/steps/30-kit/PageCaption.tsx
apps/guide-stoat/src/steps/30-kit/Panels.tsx
apps/guide-stoat/src/steps/30-kit/Preferences.tsx
apps/guide-stoat/src/steps/30-kit/SelectionList.tsx
apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
apps/guide-stoat/src/steps/30-kit/Stoat.css
apps/guide-stoat/src/steps/30-kit/Stoat.fixture.tsx

<!-- done: 4 findings, files read: 10 -->
