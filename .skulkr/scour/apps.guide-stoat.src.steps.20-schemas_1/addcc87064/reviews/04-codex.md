## The color slider reports blue when Start has a gradient
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:223 (StoatEditor)
- scenario: Choose Recolor on the initial document. Done's gradient wraps to Start and colorIndexOf returns -1. The slider announces the first palette color and places its thumb there, although Start has a gradient. The control should distinguish a fill outside its palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown color index clamped to the first swatch
- confidence: sure

## The color slider stays active after Start is deleted
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:220 (StoatEditor)
- scenario: Select Start and delete it, then move Start's color slider. It still accepts input, but setBoxColor returns immediately because Start is absent. The slider should be unavailable while its target is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target availability check
- confidence: sure

## The panel layout overflows ordinary narrow viewports
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.css:49 (.stoat-body)
- scenario: Open the chapter in a 768px-wide frame, or increase the sidebar to 480px in a 1024px-wide frame. The 560px canvas and nonshrinking sidebar stay on one flex row, forcing the panels past the frame edge. The layout should keep the panels reachable within the frame, for example by stacking them when their combined widths exceed it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-width children in an unwrapped flex row
- confidence: sure

## A canceled color drag can replace Start's gradient
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:224 (StoatEditor)
- scenario: Use Recolor to give Start Done's gradient, drag Start's color thumb, then press Escape. The slider rolls back through onInput with its original numeric thumb value, zero. Stoat writes blue because that value encoded a fallback, so Escape leaves a different fill instead of restoring the gradient. Live changes also enter document history before the drag is accepted.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/edits.ts
- size: function
- cause: document writes during preview and rollback through a lossy palette index
- confidence: sure

## Start's color slider attempts to update a locked node
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:224 (StoatEditor)
- scenario: Lock Start or the boxes layer in Paint order, then move Start's color slider. The slider still calls setBoxColor, which passes the locked target to scene.update inside a batch. The scene rejects edits to locked nodes, so the user can reach a rejected mutation from an enabled control.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/edits.ts
- size: line
- cause: missing lock check before editing
- confidence: sure

## The Overview bypasses the main canvas's minimum box size
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:274 (StoatEditor)
- scenario: Select Start and drag its resize handle inward in the Overview. The Overview can commit a width below 60 or height below 40 to the shared scene, while the main canvas clamps that same resize. Both editing surfaces should apply the same size policy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize constraints supplied only to the main canvas
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/ActionButton.tsx
apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/HistoryPanel.tsx
apps/guide-stoat/src/steps/20-schemas/PageCaption.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/SelectionList.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 6 findings, files read: 10 -->
