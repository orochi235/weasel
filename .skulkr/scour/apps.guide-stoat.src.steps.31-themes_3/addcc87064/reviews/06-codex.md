## A connection handle can steal presses on another box in the overview
- where: apps/guide-stoat/src/steps/31-themes/handle.ts:53 (connectAffordance)
- scenario: Select Start in the opening document, then press Work in the overview where Start's handle crosses it. The overview fits both 600-unit pages into 240 CSS pixels, so moving 20 screen pixels right from Start's right edge at world x=160 places the handle inside Work's x=220–340 span at y=80. The exclusive region consumes the click or starts a connection from Start, blocking ordinary selection or dragging of Work at that point.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: exclusive handle placement ignores overlapping scene targets
- confidence: sure

## Stencil carry shows a landing preview when the boxes layer is locked
- where: apps/guide-stoat/src/steps/31-themes/stencilDrop.ts:32 (dropStencilAction)
- scenario: Lock the boxes layer in Paint order and carry Note over a page. The action displays its normal box outline, but release creates nothing. BoxInsert refuses the locked destination layer and the action ignores the null result. The carry should indicate that the drop is refused.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
- size: function
- cause: unconditional preview without destination eligibility
- confidence: sure

## File errors disappear into toolbar overflow
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:133 (FileBar)
- scenario: In a narrow Stoat frame, use File → Open and choose invalid document JSON. The error is delivered only to the last cell of the File bar. When it does not fit, the bar moves it into its closed More popover and renders its measurement copy inert and aria-hidden. The user gets no visible or announced result from Open until they discover and expand More.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx
- size: function
- cause: the only operation feedback is a foldable toolbar item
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
