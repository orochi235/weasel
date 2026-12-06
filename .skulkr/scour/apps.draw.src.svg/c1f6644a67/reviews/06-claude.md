## A text with `overflow: 'clip'` and no background exports its `wd:` attributes on a plain clip group, so it reopens as a clipped group around a fresh text
- where: apps/draw/src/svgInterop.ts:183 (objToSvgNode)
- scenario: a text node with `overflow: 'clip'` and no `background`, or a note whose background was set to no paint while it still clips. `svgLeafFromKit` (packages/svg/src/fromKit.ts:116) returns `{ kind: 'group', children: [text], clip }` with no `textFrame` mark. `objToSvgNode` sets `node.meta` (tool, `leaf-id`, note attrs) on that group, and `sceneToSvgNodes`'s `named` adds `label`/`locked` to it too. On import, `unpack` reads a non-`textFrame` group as a container (unpack.ts:155): `idOf` gives the group the text's `leaf-id` (`group-id ?? leaf-id`), the label and lock go to the group, and the inner `<text>` has no `meta`, so it gets a fresh id and no tool or note attributes. `overflow` is not restored. The file reopens as a group with an outline clip holding a text with a new id. Any effect whose `wd:depends-on` names that text's id now resolves to the group. It should reopen as the same clipping text with its id, label and lock.
- evidence: read
- severity: medium
- fix: apps/draw/src/svgInterop.ts, packages/svg/src/fromKit.ts, packages/svg/src/unpack.ts
- size: function
- cause: meta put on the wrapper group, which import doesn't read as a text
- confidence: likely

## A corner spec whose expanded outline is a plain axis-aligned rectangle is lost on import
- where: apps/draw/src/svgCorners.ts:58 (pathWithCorners)
- scenario: a 4-anchor polygon traced clockwise from the top-left (a rectangle converted to a polygon for corner editing) with corner specs that cut nothing, e.g. radius 0 after dragging the radius to zero. `cornerAttrs` still writes `wd:corners` (it keeps every non-null spec), but the written `d` is `M L L L Z`, which `polygonToRectIfAxisAligned` (packages/svg/src/lowerLeaf.ts:128) parses back as `kind: 'rect'`. `pathWithCorners` returns `drawn` unchanged for anything but `polygon`, so the specs (their shapes, kept for a later radius drag) are dropped and the shape reopens as a plain rect.
- evidence: read
- severity: low
- fix: apps/draw/src/svgCorners.ts
- size: line
- cause: `drawn.kind !== 'polygon'` guard ignores the rect-detector
- confidence: likely

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 2 findings, files read: 5 -->
