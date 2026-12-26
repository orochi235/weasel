## A Shift-constrained connector changes angle on release
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:83 (connectAction)
- scenario: With the source centered at (50, 50), draw toward a box centered at (350, 100) whose interior intersects y=50. Hold Shift and drop at (320, 50), away from the target's center snap. The preview runs horizontally into the target, but releasing creates a line to (350, 100) at about 9.5°, outside the 15° steps. The action should resolve the target and constraint consistently in the preview and on release.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: commit uses a center the constrained preview never accepted
- confidence: sure

## The sidebar width calculation leaves one pixel less canvas than promised
- where: apps/guide-stoat/src/steps/20-schemas/sideFit.ts:34 (useSideFit)
- scenario: In Stoat's default content-box styling, the resize handle occupies 5 CSS pixels because its 4px width excludes the 1px left border. With a 600px measured body, pressing End on the seam sets the sidebar to 436px and leaves 159px for the canvas column. The fit should reserve the handle's full width and leave at least 160px, including at the stacking threshold.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.css
- size: line
- cause: seam width budget excludes the border
- confidence: sure

## Files read
apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/sideFit.ts

<!-- done: 2 findings, files read: 5 -->
