## Add box remains enabled on a locked boxes layer
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:142 (StoatEditor)
- scenario: Lock the boxes layer in Paint order with a free slot and press B or click Add box. The slot-count predicate enables the command and scene.add rejects insertion onto the locked layer. The action should refuse before attempting the edit.
- evidence: read
- severity: medium
- size: line
- cause: missing layer-lock gate
- confidence: sure

## The Start color slider attempts to edit locked boxes
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:196 (StoatEditor)
- scenario: Lock Start or the boxes layer in Paint order and drag Start’s color slider. The control remains interactive and calls scene.update, which throws on the locked box. It should be disabled while Start cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx, apps/guide-stoat/src/steps/17-presets/edits.ts
- size: function
- cause: slider ignores scene editability
- confidence: sure

## Start’s color slider announces blue for a gradient
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:199 (StoatEditor)
- scenario: In the opening document invoke Recolor. The gradient from Done moves to Start, but the slider displays and announces the first blue swatch because colorIndexOf returns -1. It should communicate that the current fill is outside the palette.
- evidence: read
- severity: low
- size: function
- cause: out-of-palette fill mapped to a real swatch
- confidence: sure

## Recolor attempts to update locked boxes
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:49 (recolor)
- scenario: Lock Done individually or lock its parent group, then choose Edit → Recolor. The command still builds a setData operation for Done and sends it through an adapter that calls scene.update, which rejects writes to locked nodes. The command should account for lock state before constructing its batch and expose the refusal if the full rotation cannot run.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/edits.ts, apps/guide-stoat/src/steps/17-presets/commands.ts
- size: function
- cause: recolor traverses all boxes without checking editability
- confidence: sure

## Open accepts scene documents whose data Stoat cannot render
- where: apps/guide-stoat/src/steps/17-presets/file.ts:29 (openFromFile)
- scenario: Open a valid kit scene document exported from a scene with null node data. The decoder validates the kit envelope and snapshot structure, then the generic type arguments cast the payload to StoatData without validating it. Open replaces the current scene, after which the box painter or the Boxes list reads role on null and throws. Stoat should reject the incompatible file before replacing the current scene.
- evidence: read
- severity: medium
- size: function
- cause: generic document decode treated as application data validation
- confidence: sure

## Narrow frames push the panels outside the editor
- where: apps/guide-stoat/src/steps/17-presets/Stoat.css:49 (.stoat-body)
- scenario: Render the guide in a 700px-wide frame, or expand the sidebar in a frame smaller than the combined canvas and panel widths. The fixed 560px canvas remains at its intrinsic width, while the sidebar cannot shrink below its assigned width and the body has no horizontal scrolling. The panels extend beyond the editor frame and its vertical panel scrollbar can sit beyond the visible area. The layout should keep the controls reachable within the assigned frame.
- evidence: read
- severity: medium
- size: function
- cause: fixed-width canvas and nonshrinking sidebar in an unscrollable row
- confidence: sure

## Draw box ignores the active insertion container
- where: apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx:24 (BoxInsert)
- scenario: Enter the opening group and draw with the Box tool. The kit insert session resolves the active insertion parent for its preview and supplies the insertion site at commit, but the custom commit always inserts a root on boxes at the world bounds. Moving or turning the group afterward leaves the newly drawn box behind. The box should land in the resolved container with the corresponding local pose.
- evidence: read
- severity: medium
- size: function
- cause: custom commit hardcodes a root and discards placement context
- confidence: sure

## Files read

apps/guide-stoat/src/steps/17-presets/ActionButton.tsx
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/HistoryPanel.tsx
apps/guide-stoat/src/steps/17-presets/PageCaption.tsx
apps/guide-stoat/src/steps/17-presets/SelectionList.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.css
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/TreePanel.tsx
apps/guide-stoat/src/steps/17-presets/arrange.ts
apps/guide-stoat/src/steps/17-presets/commands.ts
apps/guide-stoat/src/steps/17-presets/drawBox.ts
apps/guide-stoat/src/steps/17-presets/edits.ts
apps/guide-stoat/src/steps/17-presets/file.ts
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/paint.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts
<!-- done: 7 findings, files read: 18 -->
