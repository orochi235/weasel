## The Snap to Shapes guide loses two dash gaps at the box outlines
- where: apps/chart/icons/actions.mjs:13 (ACTIONS.snapShapes)
- scenario: When Chart draws the Snap to Shapes icon with the standard 1.5-unit stroke, the boxes' left edges at x=1.875 and x=11.875 fill the guide's 1.25-unit dash gaps at those positions. Each wall joins the two adjacent dashes into a solid run three pixels long at 16px. The right edges land inside dashes, so equivalent box crossings render differently.
- evidence: read
- severity: low
- fix: apps/chart/src/icons.table.json (regenerate)
- size: line
- cause: alternating dash phase at box edges
- confidence: sure

## Files read

apps/chart/icons/actions.mjs
apps/chart/icons/index.mjs
apps/chart/vite.config.ts

<!-- done: 1 findings, files read: 3 -->
