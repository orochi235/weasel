## Shift leaves the connection drag unconstrained
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:69 (connectAction)
- scenario: Drag Start's connection handle diagonally into blank space with Shift held and watch the preview. It follows the free pointer angle instead of constraining the line about Start's center. The action declares the Shift role and forwards it, but the request supplies no `constrain`, so `inputFlat` returns the entire plane.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing point constraint in the snap request
- confidence: sure

## Next page navigates to a hidden page
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:163 (StoatEditor)
- scenario: Hide page 2 with its checkbox in Paint order while viewing page 1, then choose View → Next page. Paper and captions use `shownPages`, but the page command receives all `pages` and fits the hidden second page. It should skip the hidden page and keep the only visible page in view. Fit page can likewise fit the hidden page once the camera is there.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: navigation receives the unfiltered page list
- confidence: sure

## The overview clips the outer pages after two uses of Add page
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:167 (StoatEditor)
- scenario: Start with the two default pages and use Add page twice. Four 600-unit pages and three 40-unit gaps span 2520 units. The overview is 240 CSS pixels wide and the fit's default minimum scale is 0.1, so the centered run spans 252 pixels and clips both outer edges. The overview should scale down enough to show every page.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: overview fit inherits the general-purpose zoom floor
- confidence: sure

## Releasing over the sidebar can connect to a box outside the main canvas
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:86 (connectAction)
- scenario: At 100% with a main canvas about 650 CSS pixels wide and the sidebar alongside it, start a connection from Start and release at canvas-relative client coordinates (740, 80), over the sidebar. The captured drag's coordinates still map through the main canvas, where that point is the center of Later on page 2. The world picker can return Later without checking whether the release was inside the canvas, so the action commits a link to a box the user could not drop on there. Releasing outside the originating canvas should end without creating a link.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: commit uses a world pick without checking the release against the canvas
- confidence: likely

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/connect.ts

<!-- done: 4 findings, files read: 3 -->
