## SVG preview ignores the imported viewport
- where: apps/site/demos/SvgDemo.tsx:176 (SvgRoundTrip)
- scenario: Paste an SVG with viewBox="1000 1000 100 100" and a rectangle at (1010, 1010). The export uses the imported viewBox, but the preview puts the rectangle outside the stage because the canvas has no corresponding view transform. The preview should show the imported viewport so its contents can be edited.
- evidence: read
- severity: medium
- fix: apps/site/demos/SvgDemo.tsx
- size: function
- cause: imported viewBox used only for serialization
- confidence: likely

## Undo restores wallpaper geometry without restoring the group selector
- where: apps/site/demos/SymmetryLabDemo.tsx:167 (SymmetryTrial)
- scenario: Switch to Wallpaper, choose p6m after p4m, then undo the preset change. The scene restores the p4m fields and the panel reflects those fields, but the group selector still shows p6m because pattern never participates in scene-to-panel synchronization.
- evidence: read
- severity: medium
- fix: apps/site/demos/SymmetryLabDemo.tsx
- size: design
- cause: preset identity stored only in panel config
- confidence: likely

## Zoom clips the smallest text before its outline transition is visible
- where: apps/site/demos/TextOutlinesDemo.tsx:140 (TextOutlinesDemo)
- scenario: Leave Outline tier and Fill on and raise Zoom to 3.75× to watch the 13px sample cross the 48px threshold. Its top is already at 855px because zoom scales its world y of 228 from the canvas origin. The 300px stage clips it, so the transition advertised in the demo hint cannot be seen at the default stage size.
- evidence: read
- severity: medium
- fix: apps/site/demos/TextOutlinesDemo.tsx
- size: function
- cause: origin-anchored zoom with fixed sample positions
- confidence: sure

## Hot reload accumulates registrations of the demo font
- where: apps/site/demos/TextOutlinesDemo.tsx:36 (loadDemoFace)
- scenario: With the outline demo open, repeatedly edit the demo module during development. Each module evaluation resets facePromise, so the next effect registers another FontFace and another canvas-font hold. The old face remains in document.fonts and the hold remains in the font registry. Repeated reloads should reuse or release the previous registration.
- evidence: read
- severity: low
- fix: apps/site/demos/TextOutlinesDemo.tsx
- size: function
- cause: module-local promise and discarded registration cleanup
- confidence: likely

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

<!-- done: 4 findings, files read: 9 -->
