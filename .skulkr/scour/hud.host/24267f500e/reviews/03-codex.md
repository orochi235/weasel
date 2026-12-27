## Reusing an old detach callback unbinds the HUD from its new canvas
- where: packages/hud/src/attach.ts:223 (bindHud)
- scenario: Attach a HUD to canvas A, detach, attach it to canvas B, then invoke A's cleanup again. The stale callback clears B's HUD focus and unbinds B's host, leaving B's layer installed with redraw and frame delivery severed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: detach lacks a once-only guard
- confidence: sure

## HUD accessibility references cross a shadow-root boundary
- where: packages/hud/src/accessibleMirror.ts:118 (mirrorFocusedTree)
- scenario: Focus a HUD list on a canvas hosted inside a shadow root. Its mirror goes in the document body, so the canvas's string ARIA ID references cannot resolve the mirror or active option in its own tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mirror mounted outside the canvas's tree
- confidence: sure

## The accessibility mirror can overwrite and lose a host's updated active descendant
- where: packages/hud/src/accessibleMirror.ts:88 (mirrorFocusedTree)
- scenario: While a focused list is mirrored, the host updates the canvas's active descendant. Move the list highlight, then blur it. The mirror overwrites the update and restores the value from before the host's update, despite the documented preservation of host changes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: saved host ID is refreshed only on the first write
- confidence: sure

## Lazy default-font registration retains every detached text-free canvas
- where: packages/hud/src/attach.ts:118 (loadDefaultFont)
- scenario: Repeatedly mount and unmount a default HUD containing only rectangles. The font registry keeps a shared lazy promise pending until some text asks for the font. Each attach adds a reaction capturing the canvas API, and detach only flips a flag. With no text, every detached canvas remains reachable through the pending promise.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uncancellable per-attachment reactions on a shared lazy promise
- confidence: sure

## Hover can deliver an event to a widget disposed by the preceding leave callback
- where: packages/hud/src/hover.ts:36 (createHover)
- scenario: A custom popup's hoverleave removes its sibling widget B from the HUD. Move directly from the popup onto B. The hit was resolved before the leave callback, so the HUD still delivers hovermove to B after its disposal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: next hit is not revalidated after the leave callback
- confidence: sure

## A blur callback can tell a superseded widget it has focus
- where: packages/hud/src/hud.ts:125 (setFocus)
- scenario: A composite widget A redirects focus to C from its onFocusChange(false) callback, while the caller is moving focus from A to B. The nested transition focuses C, then the outer transition still sends B onFocusChange(true) and focus(B) returns true. B can start focused state or scrolling even though keyboard input goes to C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus transition continues after a reentrant focus change
- confidence: sure

## Tab can restart the HUD traversal when the focused widget is hidden
- where: packages/hud/src/domFocus.ts:43 (wireFocus)
- scenario: Focus B in a row of buttons A, B, C, then hide B and press Tab before the next paint. liveFocused clears B before moveFocus can step from its position, so Tab goes to A rather than C. Shift+Tab can leave the canvas instead of reaching A.
- evidence: read
- severity: low
- fix:
- size: function
- cause: key handling discards the traversal origin before stepping
- confidence: sure

## A secondary-button press changes keyboard focus even when HUD press routing declines it
- where: packages/hud/src/domFocus.ts:27 (wireFocus)
- scenario: With a HUD button focused, right-click a different button or empty canvas. The raw pointer listener moves or clears focus using the pointer claimant, even though the HUD's ordinary press binding is for the primary button. A widget can lose its editing or keyboard state just from opening a context menu elsewhere.
- evidence: read
- severity: low
- fix:
- size: line
- cause: focus routing ignores the press button
- confidence: sure

## Replacing the HUD layer between paints can draw commands from the old HUD
- where: packages/hud/src/layerDeps.ts:18 (createLayerDeps)
- scenario: Paint a HUD containing one cacheable rectangle, detach it, and attach a different HUD with a different rectangle before the next paint. Both attachments share the same layer ID and start their first dependency revision at 1. The layer cache sees an equal dependency array and can reuse the first HUD's commands while hit-testing the second HUD's geometry.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dependency revision repeats across attachments using the same cache key
- confidence: sure

## A dashed SVG glyph loses its dash phase on the HUD
- where: packages/hud/src/glyph.ts:109 (shapeCommands)
- scenario: Register a dashed glyph with stroke-dasharray="4 4" and stroke-dashoffset="2" and show it in the DOM and on a HUD. The HUD sends the dash pattern but leaves the renderer's offset at zero, so the dashes and gaps start at different points.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stroke dash offset is omitted from inherited attributes and draw commands
- confidence: sure

## Inset shadow commands drop ordinary CSS blur
- where: packages/hud/src/boxShadow.ts:18 (inset)
- scenario: Pass the parsed layers for inset 0 0 6px #0008 to boxShadowCommands. With zero offset and spread, its cutout exactly covers the clip, so the HUD draws no visible shadow. The corresponding CSS box shadow shades the inner edge.
- evidence: read
- severity: low
- fix:
- size: design
- cause: inset rendering implements only a hard-edged cutout
- confidence: sure

## A hidden HUD layer still accepts keyboard focus and activation
- where: packages/hud/src/attach.ts:218 (bindHud)
- scenario: Hide the HUD through SceneCanvas layerVisibility, leaving its button widgets mounted. Tab on the canvas still reaches those buttons, and Enter can invoke them. The same layer is excluded from the canvas's pointer hit-testing.
- evidence: read
- severity: medium
- fix: packages/hud/src/domFocus.ts, packages/core/src/canvas/canvasExtension.ts
- size: design
- cause: focus wiring bypasses the canvas layer visibility gate
- confidence: sure

## Files read

packages/hud/src/accessibleMirror.ts
packages/hud/src/actionParamSchema.ts
packages/hud/src/attach.ts
packages/hud/src/boxShadow.ts
packages/hud/src/colors.ts
packages/hud/src/domFocus.ts
packages/hud/src/fonts/registerDefaultFont.ts
packages/hud/src/glyph.ts
packages/hud/src/host.ts
packages/hud/src/hover.ts
packages/hud/src/hud.ts
packages/hud/src/hudCanvas.fixture.tsx
packages/hud/src/hudEdits.fixture.tsx
packages/hud/src/index.ts
packages/hud/src/layerDeps.ts

<!-- done: 12 findings, files read: 15 -->
