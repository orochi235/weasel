## SVG preview ignores the imported viewBox
- where: apps/site/demos/SvgDemo.tsx:176 (SvgRoundTrip)
- scenario: Paste an SVG with viewBox="1000 1000 100 100" and a rectangle at (1010, 1010). The output retains that viewBox and displays the rectangle when opened as SVG, but the demo canvas uses its default view and the rectangle is offscreen and unavailable for the advertised drag edit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: imported viewport is used only for export
- confidence: sure

## SVG without a viewBox exports in the demo's coordinate window
- where: apps/site/demos/SvgDemo.tsx:136 (SvgRoundTrip)
- scenario: Paste an SVG with width="800" height="600", no viewBox, and a rectangle at (600, 400). The export uses a 420 by 320 viewBox and clips the originally visible rectangle. The parser exposes the source width and height for deriving the source viewport.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: fallback ignores parsed root dimensions
- confidence: sure

## SVG export drops recognized root metadata
- where: apps/site/demos/SvgDemo.tsx:145 (SvgRoundTrip)
- scenario: Paste SVG previously exported with a registered scene metadata namespace and root metadata. parseSvg retains the root metadata in documentMeta, but the demo omits that serializer option and the exported root loses it even before any edits.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: parsed document metadata is never forwarded
- confidence: sure

## Editing a panel field can undo part of a symmetry handle drag
- where: apps/site/demos/SymmetryLabDemo.tsx:156 (SymmetryTrial)
- scenario: In Wallpaper mode, drag the row handle so its length changes from 120 to 120.3 while its angle changes enough to publish. The panel can keep displaying 120 because the numeric comparison ignores differences below 0.5. Now change Extent width. The handler sends the entire panel spec and writes the stale row length of 120, even though the user edited only the extent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tolerant synchronization followed by full-spec writes
- confidence: sure

## Zoom clips the small samples before their outlines can be seen
- where: apps/site/demos/TextOutlinesDemo.tsx:140 (TextOutlinesDemo)
- scenario: On the default 600 by 300 stage, turn on Stroke and increase Zoom to 4×. The 13px sample passes the 48px threshold, but its top at world y=228 is now at screen y=912. The 28px sample is also already offscreen at its first selectable zoom above the threshold. The demo offers no pan control to bring either sample into view and demonstrate the advertised transition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-origin zoom excludes the samples it is meant to demonstrate
- confidence: sure

## Hot reload accumulates font faces and canvas font holds
- where: apps/site/demos/TextOutlinesDemo.tsx:90 (TextOutlinesDemo)
- scenario: While developing with the demo mounted, save an edit to its module repeatedly. Fast Refresh re-evaluates the module and reruns the loading effect with a fresh facePromise. Each successful load adds a distinct FontFace and acquires another registration hold. The prior face stays in document.fonts and its hold is never released, so repeated reloads accumulate both until page reload.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-local promise caches registrations without a release path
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
