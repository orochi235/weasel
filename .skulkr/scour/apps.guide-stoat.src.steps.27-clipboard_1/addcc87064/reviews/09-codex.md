## Escaping a stencil carry leaves a pointer session behind when the palette unmounts
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:79 (press)
- scenario: Drag a stencil, press Escape while holding the pointer, then leave the guide step before releasing. The carry removes itself from the tracked set and creates an untracked pointer session. Unmount cancels only the carries in that set, so the replacement session keeps its document and window listeners and can still suppress a click after the palette is gone.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
- size: function
- cause: Escape replacement session bypasses unmount tracking
- confidence: sure

## Releasing just outside a stencil button can still insert its box
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:63 (press)
- scenario: Press a stencil button just inside its edge, move the mouse two CSS pixels across that edge, and release. The carry captures the press immediately, so the browser targets the resulting click at the button. The movement is below the four-pixel threshold and the handler lets that click insert a stencil. Releasing outside before a carry begins should cancel the button activation.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
- size: function
- cause: capture is acquired before click and carry are distinguished
- confidence: sure

## Start's color slider exposes the old color while previewing a new one
- where: apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag the Start slider from blue toward red without releasing. The slider changes the thumb's numeric value by copying its other fields, which keeps the blue aria-valuetext while the thumb and the canvas preview show red. A drag starting at a gradient similarly keeps announcing a fill outside the palette at a valid swatch.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx
- size: function
- cause: value text is attached to the committed thumb instead of derived from its live value
- confidence: sure

## The last-operation panel covers the Arrange hint on a narrow stage
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.css:177 (.stoat-last-operation)
- scenario: In a narrow guide frame with a stage around 250 CSS pixels wide, draw a box and open Arrange with A while the Draw box operation panel is still visible. The 260-pixel panel is clamped to nearly the entire stage width and shares the hint's bottom edge. Its opaque surface paints over the shortcut rows, so the user cannot read the active bindings.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: design
- cause: independently docked overlays share the same space
- confidence: likely

## Files read

apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx
apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx
apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
apps/guide-stoat/src/steps/27-clipboard/Stoat.css
apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx

<!-- done: 4 findings, files read: 7 -->
