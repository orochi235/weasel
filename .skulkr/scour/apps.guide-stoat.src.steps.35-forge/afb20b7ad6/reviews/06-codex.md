## Canceling a stencil carry can leave document listeners behind after the palette unmounts
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:112 (StencilPalette)
- scenario: Press a stencil, switch to another browser window while holding the pointer, release outside the original document, then unmount the chapter using the keyboard. The blur callback removes the carry from the tracked set and opens a second pointer session with blur and Escape disabled. If the original document sees no release or further events from that pointer, the replacement session keeps its document listeners and the detached stencil alive. Unmount should cancel both sessions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked replacement pointer session
- confidence: sure

## A box drag with no height or width creates an invisible box
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:48 (BoxInsert)
- scenario: Drag the box tool horizontally with both ends on the same snapped grid row. The insert preview suppresses this zero-height rectangle, but release creates a box and label, changes the selection, and adds a history entry. A box drag with no area should decline the insert, as the covered kit dep does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing extent validation in custom insert dep
- confidence: sure

## The inspector stories have different IDs from the chapter's example URLs
- where: apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx:51 (meta)
- scenario: Open the chapter's example route #/stoat-inspector--mixed-selection?startFill=%23fd8d3c. Forge derives boxes-inspector--mixed-selection from the title boxes/Inspector, so the route does not open the configured trial. The same prefix mismatch breaks the example index route.
- evidence: read
- severity: low
- fix: docs/guide/content/35-forge.md
- size: line
- cause: documented routes use a stale title prefix
- confidence: sure

## Long box labels push the page name out of the Boxes list
- where: apps/guide-stoat/src/steps/35-forge/Stoat.css:195 (.stoat-list-row)
- scenario: Open a document with Start renamed to a long sentence, or edit its label on the canvas, then open Boxes at the default sidebar width. The nonwrapping name span retains its intrinsic minimum width as a flex item and pushes Page 1 past the clipped row. Chapter 32's existing state test exercises this same list and expects the box name to shorten while the page name stays in view.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing shrink and overflow rules on label spans
- confidence: sure

## The wheel and Zoom In command enforce different maximum scales
- where: apps/guide-stoat/src/steps/35-forge/Stoat.tsx:252 (StoatEditor)
- scenario: Wheel-zoom the main canvas past 400%, then press Zoom In. SceneCanvas uses the kit's 800% maximum because Stoat supplies no viewport zoom options. The command clamps the existing scale down to 400%, visibly zooming out. Wheel, keyboard, and toolbar zoom should use the same bounds, as Chapter 32's existing zoom state test expects.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: line
- cause: command zoom limits missing from canvas input configuration
- confidence: sure

## Connection drags still snap to boxes with Snap to other boxes turned off
- where: apps/guide-stoat/src/steps/35-forge/connect.ts:81 (connectAction)
- scenario: Leave Snap on, uncheck Snap to other boxes in the View menu, and drag a connection end within reach of another box's center. The preference drops ALIGNMENT, but Connect passes BOX_CENTERS directly to its snap session and still jumps onto the other box. The View menu switch should also govern this box target, or identify its narrower scope.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/Stoat.tsx, apps/guide-stoat/src/steps/35-forge/preset.ts
- size: function
- cause: connection snap source bypasses preference
- confidence: sure

## Holding Enter or Space on a stencil inserts boxes repeatedly
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:72 (StencilPalette)
- scenario: Focus Note and hold Space through the keyboard repeat delay. Each repeated keydown takes the activate branch and ingests another stencil, creating overlapping boxes and undo entries at the same spot. One physical key press should insert one stencil.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: activation processes repeated keydowns
- confidence: sure

## Stencil arrow navigation runs backward in a right-to-left frame
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:67 (StencilPalette)
- scenario: Mount the chapter in a right-to-left frame, focus Note at the right of Step, and press Left. The row helper gets horizontal orientation with its default left-to-right direction, so Left tries to go to the previous item instead of focusing Step, which is visibly to the left.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted row direction
- confidence: sure

## The sidebar seam resizes in the opposite direction in a right-to-left frame
- where: apps/guide-stoat/src/steps/35-forge/Panels.tsx:38 (Panels)
- scenario: Mount the chapter in a right-to-left frame wide enough for side-by-side layout. The sidebar sits to the left of the seam. Drag the seam to the right to widen the sidebar and the fixed invert prop reduces its width, moving the seam away from the pointer. The drag sign should follow the layout direction, as in Chapter 30.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/Stoat.tsx
- size: function
- cause: fixed resize sign in a directional flex row
- confidence: sure

## Files read

apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/sideFit.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx

<!-- done: 9 findings, files read: 21 -->
