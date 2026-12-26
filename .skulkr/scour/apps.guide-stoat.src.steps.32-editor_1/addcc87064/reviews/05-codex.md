## Unmounting the stencil palette after Escape leaves a pointer session registered
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:112 (StencilPalette)
- scenario: Press a stencil, hit Escape while holding the pointer, then unmount the editor before releasing. Escape removes the carry from `live` and opens a replacement session that unmount never cancels. The document keeps its pointer listeners and retains the detached row until a later pointer event or blur, and a later release can arm click suppression after the editor is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked replacement pointer session
- confidence: sure

## Hiding the boxes layer lets stencil insertion silently create invisible boxes
- where: apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:55 (BoxInsert)
- scenario: Hide the boxes layer in Paint order and click Note. The hidden pages refuse a child, so `insertSite` gives the new box no parent. The commit still writes both the box and its label to the hidden boxes layer. The insert succeeds and adds history, but nothing appears. Showing the layer again reveals the box outside the page tree. With its required layer hidden, the stencil should refuse the edit before changing the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed insert layer bypasses visibility check
- confidence: sure

## Releasing one stencil pointer can swallow another pointer's tap
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:105 (StencilPalette)
- scenario: Hold a mouse press on Note, then use a touch pointer to carry Risk and release it in a sequence where the browser emits no click for that touch drag. Release the mouse on Note within 500 ms. The touch release armed a window-wide click listener after the mouse press, so the next click is the mouse's and gets swallowed. The Note tap should still insert its box.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/pointerSession/swallowClick.ts
- size: function
- cause: click suppression ignores pointer identity
- confidence: likely

## The resize handle lets the sidebar get narrower than its overview
- where: apps/guide-stoat/src/steps/32-editor/Panels.tsx:39 (Panels)
- scenario: Drag the seam to its allowed 200 px minimum. The overview canvas passed by Stoat is still 240 CSS px wide, while the sidebar's vertical scroll container also becomes a horizontal scroll container. The overview's right edge is out of view, including any page or node painted there. Resizing the panel should keep the entire overview visible.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/prefs.ts, apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: independent sidebar and overview sizing
- confidence: sure

## The editor's sidebar sits offscreen in narrow frames
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:65 (.stoat-body)
- scenario: Open the guide's editor embed in a 600 px wide mobile or split-screen window. The stage alone occupies 560 px and cannot shrink, the sidebar occupies another 260 px at its default width and cannot shrink, and the seam takes additional room. The frame scrolls horizontally, so the inspector and history are offscreen while the user works on the canvas. A narrow frame needs a layout that keeps the panels reachable within its width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: design
- cause: fixed-width children in a single flex row
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx
apps/guide-stoat/src/steps/32-editor/Panels.tsx
apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
apps/guide-stoat/src/steps/32-editor/Stoat.css
<!-- done: 5 findings, files read: 5 -->
