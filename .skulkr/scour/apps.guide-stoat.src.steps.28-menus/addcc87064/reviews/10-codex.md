## Escape leaves a stencil release listener alive after the palette unmounts
- where: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:78 (StencilPalette)
- scenario: Start a stencil carry, press Escape while holding the pointer down, then switch guide steps with the keyboard before releasing. The canceled carry is removed from the teardown set, and the replacement session stays registered on the document. Its eventual release still arms a window-wide click suppressor from the unmounted palette. The replacement session should end with the palette.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
- size: function
- cause: untracked replacement pointer session
- confidence: sure

## Alternating toolbar Paste and Cmd+V stacks copies at the same offset
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:142 (StoatEditor)
- scenario: Copy Start, click the toolbar Paste with the pointer off the canvas, then move the pointer onto the same canvas and press Cmd+V without copying again. The toolbar path starts the in-memory clipboard's cascade, and the system paste handler starts a separate cascade at the same first offset, so the two copies coincide. The second paste of that copy should step beyond the first.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/clipboard.ts, packages/editing/src/clipboard/clipboardOps.ts, packages/editing/src/ingest/weaselJsonHandler.ts
- size: design
- cause: separate cascade state for the two paste paths
- confidence: sure

## Stencil carries preview a box even when the Boxes layer refuses it
- where: apps/guide-stoat/src/steps/28-menus/stencilDrop.ts:32 (dropStencilAction)
- scenario: Lock the Boxes layer in Paint order, then drag Note over a page. The action shows its usual landing outline and takes the release, but BoxInsert refuses the commit on the locked layer. The target preview should communicate the refusal or disappear when the box cannot land.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: design
- cause: preview ignores insert-site eligibility
- confidence: sure

## Files read

apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
<!-- done: 3 findings, files read: 10 -->
