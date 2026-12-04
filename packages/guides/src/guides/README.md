# guides

User-placed guide lines (the ones you drag off a ruler — see [`../rulers`](../rulers)), plus the alignment
machinery under [`alignment/`](./alignment).

## Guides proper

| File | Role |
| --- | --- |
| `types.ts` | The `Guide` shape. |
| `useGuides.ts` | State: `addGuide` / `removeGuide` / `clearGuides`, and `subscribe` to hear each change. |
| `ops.ts` | `createAddGuideOp` / `createRemoveGuideOp` / `createReplaceGuideOp`: a change to a guide store as an undoable op. |
| `layer.ts` | `createGuidesLayer` — draws them: a guide with a `span` as a ticked segment (`extent: 'full'` for a canvas-long line), one without across the canvas, plus any `SpacingGap`s from `getGaps` with size labels. |

`useGuides` returns **both** a live `guides` array and a stable `getGuides()`
getter. That's not redundancy:

- `guides` is React state — use it to render a guide list in your UI.
- `getGuides()` is the stable getter — pass it to `guideSnapSource` and
  `createGuidesLayer`, which are constructed once and run per frame. Handing
  them the array captures whatever existed at construction time and they'll
  never see a guide you add later.

`addGuide` replaces on id collision rather than duplicating, so re-adding a
guide with a known id is an update.

## `alignment/` — the *derived* guides

Same `Guide` type, opposite origin: these aren't placed by the user, they're
computed from the scene while a gesture is in flight: drag a box near its
neighbor's edge and a line snaps into view. The snapping itself is
`alignmentSnapSource` and `spacingSnapSource` in [`../sources`](../sources);
this module is the geometry they read.

| File | Role |
| --- | --- |
| `derive.ts` | `deriveAlignmentGuides` — candidate lines from sibling AABBs plus an optional page box. Each box contributes up to 3 guides per axis (two edges + center); overlapping offsets collapse to one candidate, first writer wins for a stable id. |
| `match.ts` | `stretchSpan` — a matched guide's `span` stretched to reach the snapped box. |
| `spacing.ts` | `measureGaps` / `matchSpacing` — equal spacing: where a box's gap to a neighbor in its row or column equals a gap already between two other boxes, or where it sits centered between its two neighbors. Returns the equal gaps as `SpacingGap`s to draw. `spacingSnapSource` is built from the same offers. |
| `sceneBounds.ts` | `worldBoundsOf` / `worldUnionOf` / `siblingBounds` — world drawn boxes, stroke included, read off a scene: `siblingBounds` is the boxes equal spacing measures while some ids move. |

Because both halves produce `Guide`s, `createGuidesLayer` draws user-placed and
derived guides through the same path — the user can't tell which is which, and
neither can the renderer.

## Related

Snapping to *user-placed* guides during a drag is `guideSnapSource`, and to
*derived* ones `alignmentSnapSource`, both in [`../sources`](../sources). This
module owns guide data and rendering. Same data-vs-gesture split as
[`../grid`](../grid/README.md).
