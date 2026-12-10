# core.domains.paths_2 review

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`.

## Pass 1

Reviewed path overlay and rendering, path node construction and representations, path snap sources and indexing, shape generation, stroke geometry, and path edit hooks. One finding from static inspection.

### Medium — Scrolling a container leaves its cached path snap targets behind

`packages/core/src/domains/paths/pathSnap/sceneIndex.ts:44` reuses an index keyed by scene version, pose overrides, painter geometry, layers, and auxiliary geometry. The indexed positions at line 58 use the view-side parent frame, which includes scroll offsets. A scroll-only change advances the scroll store's own generation. With the other keys unchanged, the next query can reuse targets at the old positions, allowing a drag to snap away from the visible path or miss the visible target.
