## A stencil shows a drop preview even when the boxes layer is locked
- where: apps/guide-stoat/src/steps/31-themes/stencilDrop.ts:24 (dropStencilAction)
- scenario: Lock the boxes layer in Paint order, then carry Note over the main canvas. The action continues to show the outline of a box that will land. On release, BoxInsert refuses the locked destination and creates nothing. The preview should be suppressed when the destination cannot take a box, including if it becomes locked during the carry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
- size: function
- cause: preview skips the commit's destination check
- confidence: sure

## File errors disappear into the closed toolbar overflow
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:132 (FileBar)
- scenario: Use File → Open on a malformed JSON file in a narrow workspace. The long error is the last cell of the File toolbar and folds into More when it exceeds the bar's available width. With More closed, the only copy of the output is in BarLane, which is hidden and inert. The failed Open should give visible and accessible feedback as soon as it finishes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx
- size: function
- cause: operation feedback is an overflowable toolbar cell
- confidence: sure

## Start's connection handle captures presses on Work in the overview
- where: apps/guide-stoat/src/steps/31-themes/handle.ts:43 (connectAffordance)
- scenario: Open the default two-page document and select Start. The overview fits both 600-unit pages inside at most 208 CSS pixels of usable width. Start's right edge and Work's center are about 120 world units apart, so Start's 20 CSS-pixel standoff places its handle over Work near the center. A click there is consumed by the exclusive handle's grab action instead of letting the overview pick the body underneath. Connection chrome should preserve a usable body hit in the overview.
- evidence: read
- severity: low
- size: function
- cause: fixed screen standoff with no clearance check for neighboring bodies
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/handle.ts
apps/guide-stoat/src/steps/31-themes/menus.ts
apps/guide-stoat/src/steps/31-themes/prefs.ts
apps/guide-stoat/src/steps/31-themes/preset.ts
apps/guide-stoat/src/steps/31-themes/shell.ts
apps/guide-stoat/src/steps/31-themes/stencilDrop.ts
apps/guide-stoat/src/steps/31-themes/stencilHandler.ts
apps/guide-stoat/src/steps/31-themes/stencils.ts
apps/guide-stoat/src/steps/31-themes/theme.ts
apps/guide-stoat/src/steps/31-themes/toolbars.tsx
apps/guide-stoat/src/steps/31-themes/tools.ts

<!-- done: 3 findings, files read: 11 -->
