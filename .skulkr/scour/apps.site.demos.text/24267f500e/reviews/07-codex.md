## SVG preview ignores the source viewBox
- where: apps/site/demos/SvgDemo.tsx:176 (SvgRoundTrip)
- scenario: Paste an SVG with viewBox="500 500 100 100" containing a rectangle at (510, 510). Export preserves the viewBox, while the preview stays at the default origin and the rectangle is off canvas. The preview should frame the source coordinate window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source viewBox only feeds serialization
- confidence: sure

## SVG import silently removes the locked state
- where: apps/site/demos/SvgDemo.tsx:84 (lower)
- scenario: Paste Weasel SVG exported with a locked node. The demo lowers it with svgDraftSpecs and adds the specs directly, so the lock never reaches the scene and the round trip loses it. The scene-level import helper applies the locks after insertion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spec-only import skips scene-level metadata
- confidence: sure

## Editing another symmetry setting can undo a small handle adjustment
- where: apps/site/demos/SymmetryLabDemo.tsx:156 (SymmetryTrial)
- scenario: With Repeat spacing at 120, use its step handle to set the spacing to 120.3. The panel skips the update because the difference is under 0.5. Change Count and the handler spreads all panel fields into the spec, restoring spacing to 120 even though only Count was edited.
- evidence: read
- severity: low
- fix:
- size: function
- cause: approximate display comparison combined with whole-spec writeback
- confidence: sure

## The smallest outline sample leaves the viewport before it can switch tiers
- where: apps/site/demos/TextOutlinesDemo.tsx:140 (TextOutlinesDemo)
- scenario: Increase Zoom to 3.75× to bring the 13 px sample above the 48 px threshold. Its top has moved from y=228 to y=855 on the default 300 px stage, and the demo provides no pan control to bring it back. The zoom interaction should let readers inspect that sample crossing the threshold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom fixed at the world origin
- confidence: sure

## Hot reload accumulates duplicate demo font faces and registration holds
- where: apps/site/demos/TextOutlinesDemo.tsx:35 (loadDemoFace)
- scenario: Edit the demo during Vite development and remount it after each hot update. Each module evaluation starts with a fresh facePromise, adds another FontFace to document.fonts, and acquires another canvas font hold. No path removes the faces or releases the holds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-local cache with no disposal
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

<!-- done: 5 findings, files read: 9 -->
