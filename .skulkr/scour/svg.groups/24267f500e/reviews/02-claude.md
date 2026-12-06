# Findings: svg.part2_1

No defect I would defend to the fixer turned up in the listed files. Leads checked and dropped:

- A percentage under an unsized outermost `<svg>` reading as its number while media use 300 × 150: ruled in `docs/unruled.md` (line 915).
- A `<text>` hidden by `visibility` whose visible run sits under a `<textPath>` or `<a>`, which `showsRun` (`hiddenElement.ts`) skips: the parser reads only `<tspan>` runs (`readRuns.ts`, `nestedTspans.ts`), so nothing is lost.
- `kitInherits.carries` checks only for a solid paint, not an aligned, outlined, or pieced stroke: `serialize.ts` `leafInherits` and `resolvedDashes.ts` take back the leaf's stroke inheritance in those cases.
- The stroke opacity in `svgStrokeFromKit` held both on the stroke and on its paint: `strokeAttrs.ts` writes `stroke.opacity ?? paint opacity` once.
- `paintBelow` treating a container with no data as having no paint: it matches core's `inheritedPaintOf`.
- `storedFinite` when the `Path` kind has no `coords`: `Path` is `PolygonPath | RectPath`, and both kinds are handled.
- A `<path>` rebuilt as a rect losing its markers: the serializer writes every shape as a `<path>`.
- A `<symbol>` viewBox ignored for percentages: `use.ts` already warns that it is not modeled, and that code is outside this area.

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

<!-- done: 0 findings, files read: 14 -->
