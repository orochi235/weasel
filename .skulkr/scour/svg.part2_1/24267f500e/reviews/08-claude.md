## A `<circle>`, `<ellipse>` or `<rect>` whose size is zero or negative is lowered as a drawn shape, where SVG draws nothing
- where: packages/svg/src/lowerLeaf.ts:89 (shapePath)
- scenario: `<circle cx="10" cy="10" r="0" stroke="black" stroke-linecap="round"/>` (a d3 chart's entering dots start this way) lowers through `circleToPath` to a degenerate closed four-curve path, which the kit strokes as a dot; `<circle r="-5">` lowers to a full circle of radius 5 (the curves just run mirrored), and `<rect width="0" height="20" stroke="…">` lowers to a zero-width `RectPath` the kit strokes as a line. SVG says a `r`, `width` or `height` of 0 disables rendering and a negative one is an error, so all of these should draw nothing (`shapePath` returns `null`, as its doc promises "where it draws nothing"). Ellipse `rx="0"` explicitly given also goes through `autoRadii` as a valid 0 and lowers to a flat ellipse that strokes as a line.
- evidence: read (shapes.ts `ellipseToPath`/`rectElementToPath` have no size guard; `shapePath` passes the values straight in)
- severity: medium
- fix: packages/svg/src/lowerLeaf.ts, packages/svg/src/shapes.ts
- size: function
- cause: no zero/negative size check before lowering
- confidence: likely

## A hidden `<text>` whose visible run is a `<textPath>` (or a run under an `<a>`) is dropped whole
- where: packages/svg/src/hiddenElement.ts:22 (showsRun)
- scenario: `<text visibility="hidden"><textPath href="#p" visibility="visible">label</textPath></text>` — `showsRun` only looks at `tspan` children, so it finds no visible run and `isHiddenElement` returns true; the text is skipped though SVG draws the textPath's run. Same for `<text visibility="hidden"><a><tspan visibility="visible">…</tspan></a></text>`, since recursion only descends through `tspan`s.
- evidence: read
- severity: low
- size: line
- cause: run test limited to `tspan` tag
- confidence: likely

## A percentage inside a `<symbol>` or `<marker>` with a `viewBox` resolves against the outer `<svg>`'s viewport, not the symbol's
- where: packages/svg/src/lengths.ts:22 (viewportOf)
- scenario: `<symbol id="i" viewBox="0 0 24 24"><rect width="100%" height="50%"/></symbol><use href="#i"/>` inside a 300×150 document: `viewportOf` walks `parentElement` looking only for `svg` tags, so the rect reads 300×75 instead of 24×12. SVG has a `symbol` (instanced through `<use>`) and a `marker` establish a viewport whose percentages are of their `viewBox`. `readMarkers.ts` lowers marker content through the same `lowerLeaf` → `readLength` path.
- evidence: read
- severity: low
- size: function
- cause: viewport search knows only `<svg>`
- confidence: likely

## A marker key used as its def id verbatim can collide with a scene node's id written on another element
- where: packages/svg/src/markerDefs.ts:76 (idOfKey)
- scenario: a scene whose node has id `arrow` (written by `serializeSvg` as `id="arrow"` on its element) and whose stroke uses the registered marker `arrow`: both elements get `id="arrow"`, the document holds a duplicate id, and `marker-end="url(#arrow)"` resolves to whichever comes first in document order — the node's path when the defs follow it, so the head is not drawn. `idOfKey` guards only against `PaintServerRegistry`'s minted ids (`MINTED_ID`), not node ids.
- evidence: read (serialize.ts:153 writes `node.id` as the element id unchanged)
- severity: low
- fix: packages/svg/src/markerDefs.ts, packages/svg/src/serialize.ts
- size: function
- cause: marker id namespace shared with node ids
- confidence: likely

## Files read
packages/svg/src/groupBox.ts
packages/svg/src/groupPaint.ts
packages/svg/src/groupPaintXml.ts
packages/svg/src/hiddenElement.ts
packages/svg/src/hugeStrokeBounds.bench.ts
packages/svg/src/index.ts
packages/svg/src/internal.ts
packages/svg/src/kitInherits.ts
packages/svg/src/kitPaint.ts
packages/svg/src/laidLines.ts
packages/svg/src/lengths.ts
packages/svg/src/lowerLeaf.ts
packages/svg/src/markerDefs.ts
packages/svg/src/media.ts

<!-- done: 4 findings, files read: 14 -->
