## SVG preview ignores the imported viewBox origin and scale
- where: apps/site/demos/SvgDemo.tsx:173 (SvgRoundTrip)
- scenario: Paste an SVG with viewBox="1000 1000 100 100" and a rect inside that box at x="1010" y="1010". The exported SVG retains the viewBox and displays the rect in an SVG viewer, while the demo draws the scene at its default camera and the rect is offstage.
- evidence: read
- severity: medium
- size: function
- cause: imported viewport only reaches serialization
- confidence: sure

## SVGs with intrinsic dimensions can be cropped on export
- where: apps/site/demos/SvgDemo.tsx:136 (SvgRoundTrip)
- scenario: Paste an SVG with width="800" height="600", no viewBox, and a rect at x="500" y="400". The source displays the rect, but substituting the demo's 420-by-320 viewBox on export leaves it outside the output viewport.
- evidence: read
- severity: medium
- size: function
- cause: fixed fallback export viewport
- confidence: likely

## Turning off drawing into the symmetry group also removes its edit handles
- where: apps/site/demos/SymmetryLabDemo.tsx:140 (SymmetryTrial)
- scenario: Turn off “Draw into the group” to draw an independent shape and then try to drag the existing group's center or angle. Both handles disappear. The controller uses the active group to resolve both insertion parent and guide, so the insertion option also prevents editing the group via its handles.
- evidence: read
- severity: medium
- fix: apps/site/demos/SymmetryLabDemo.tsx, packages/symmetry/src/controller.ts
- size: design
- cause: insertion and handle target share active state
- confidence: sure

## Text editor extends past the resized canvas
- where: apps/site/demos/TextDomDemo.tsx:14 (TextDomDemo)
- scenario: Drag the stage's right edge to make it 200 pixels wide, then click Edit. The editor still occupies a box starting at x=24 and 472 pixels wide, so it accepts and shows text beyond the stage's right edge. On commit, the canvas clips that same text at its right edge.
- evidence: read
- severity: medium
- size: function
- cause: editor bounds use initial stage width
- confidence: likely

## Zoom hides both samples that are meant to demonstrate the outline threshold
- where: apps/site/demos/TextOutlinesDemo.tsx:140 (TextOutlinesDemo)
- scenario: On the default 300-pixel-tall stage, raise zoom from 1× to 1.75× to see the 28px sample cross the 48px threshold. Its y=170 position scales to almost the bottom edge before any glyph ink is drawn. At the 13px sample's first qualifying zoom of 3.75×, its y=228 position is already below the stage. The camera stays at the origin and the demo offers no pan control.
- evidence: read
- severity: medium
- size: function
- cause: scaling sample positions around a fixed origin
- confidence: sure

## Leaving the outline demo retains its canvas-font enrollment
- where: apps/site/demos/TextOutlinesDemo.tsx:38 (loadDemoFace)
- scenario: Open the demo and leave after its face loads, or leave while the load is pending. The document keeps the added FontFace and the shared font registry keeps the explicit dynamic-atlas hold. Re-evaluating the module during HMR resets the promise and can add further faces and holds.
- evidence: read
- severity: low
- size: function
- cause: font registration has no matching release
- confidence: sure

## Files read
apps/site/demos/SvgDemo.module.css
apps/site/demos/SvgDemo.tsx
apps/site/demos/SwapDemo.tsx
apps/site/demos/SymmetryLabDemo.tsx
apps/site/demos/TextDemo.tsx
apps/site/demos/TextDomDemo.module.css
apps/site/demos/TextDomDemo.tsx
apps/site/demos/TextOutlinesDemo.module.css
apps/site/demos/TextOutlinesDemo.tsx

<!-- done: 6 findings, files read: 9 -->
