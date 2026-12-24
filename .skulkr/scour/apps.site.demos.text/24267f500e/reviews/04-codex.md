## The SVG preview ignores the imported viewBox
- where: apps/site/demos/SvgDemo.tsx:176 (SvgRoundTrip)
- scenario: Paste an SVG with viewBox="1000 1000 100 100" and a rectangle at (1010, 1010). The serializer preserves the viewBox, so the exported SVG shows the rectangle, but the preview uses the canvas's default view and the rectangle is offscreen. The preview should frame the same source viewport as the export.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: imported viewport used only for export
- confidence: sure

## Wallpaper preset selection can disagree with the scene after undo
- where: apps/site/demos/SymmetryLabDemo.tsx:168 (SymmetryTrial)
- scenario: Enter Wallpaper with p4m, then choose p6m and undo the scene edit. The scene and its mirrored geometry fields revert to p4m values, but the panel's Wallpaper group still says p6m because the scene-to-panel projection omits the preset. Selecting the displayed preset again cannot reliably reapply it because application depends on a change to the field.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: preset identity exists only in panel config
- confidence: likely

## SVG export drops explicit root dimensions
- where: apps/site/demos/SvgDemo.tsx:145 (SvgRoundTrip)
- scenario: Paste an SVG with width="100" height="50" and viewBox="0 0 100 50". The output retains the viewBox but drops the explicit dimensions, so embedding it no longer preserves the original intrinsic size. Both dimensions are available in the parsed result.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: incomplete serializer options
- confidence: sure

## The outline demo zooms small text offscreen before it can switch tiers
- where: apps/site/demos/TextOutlinesDemo.tsx:140 (TextOutlinesDemo)
- scenario: Increase Zoom to watch the 13px sample cross the labeled 48px threshold. It needs at least 3.75× on the slider, but its world y of 228 then maps to 855px on a 300px stage. The 28px sample's top also passes the bottom of the default stage at the first slider step where it crosses the threshold. With the camera fixed at the origin and no pan controls, the samples disappear instead of showing the transition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom anchored at the scene origin
- confidence: sure

## Committed text can extend beyond the demo's canvas
- where: apps/site/demos/TextDomDemo.tsx:45 (TextDomDemo)
- scenario: Open the editor, paste a long ordinary sentence, and commit. The editor uses a bounded box, but the canvas command uses neither a wrap width nor a height and the text draws as a single long line past the backing store. The committed preview loses the end of the sentence until the editor reopens. The editor and preview need a shared layout or a way to reveal overflowing text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview layout omits editor bounds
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
