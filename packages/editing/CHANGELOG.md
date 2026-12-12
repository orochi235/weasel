# @weasel-js/editing

## 2.1.0

### Major Changes

- a23fdb3: A clipboard dep's `copy` returns whether it copied anything, and Cut deletes only when it returns `true`.
  
  A clipboard written by hand rather than through `useClipboard` or `useClipboardOps` returns the answer:
  
  ```ts
  const clipboard: ClipboardDep = {
    copy: (ids) => { const items = take(ids ?? selected()); held = items; return items.length > 0; },
    paste, isEmpty,
  };
  ```
  
  <!-- entry: breaking api -->
- c31eb8e: A `LayoutStrategy` sees a drag of several children as one drop, in one call to `getDropTargets`, `reflowPoses`, `commitDrop` and `acceptsDrop`.
  
  Breaking for anyone implementing `LayoutStrategy`: those hooks take a `LayoutDrop` (`{ members }`, every dragged child in drag order, each with a `probe`) in place of one `LayoutDragged`, and `children` is the container without any member. A drop target says where the first member lands, and the snap picks one at its probe; `reflowPoses` returns every member's landing beside the children it moves. `dropOpsFor` turns those poses into a drop's ops.
  
  ```ts
  // before
  getDropTargets(container, children, dragged) { /* one child */ },
  commitDrop(container, children, dragged, target) { return [ops.setPose({ id: dragged.id, from: dragged.originPose, to: target.pose })]; },
  // after
  getDropTargets(container, children, drop) { const lead = drop.members[0]; /* … */ },
  reflowPoses: landed,
  commitDrop: (container, children, drop, target) =>
    dropOpsFor(children, drop, landed(container, children, drop, target), { drop: 'Drop', shift: 'Shift' }),
  ```
  
  <!-- entry: rank=10 breaking api -->

### Minor Changes

- 70bc6cc: Asking whether Make Boolean Group can run no longer spends an id from the scene, so the group's id no longer depends on how often a menu polled it. `booleanGroupOps` takes an optional fifth argument, the id the new group takes.
  
  <!-- entry: fix api -->
- 83c3026: The Pathfinder takes text as an operand with no adapter of the app's own: `presets.booleans` reads any leaf whose painter gives an outline.
  
  The adapter it publishes is now `createSceneBooleansAdapter(reads)`, exported with `createScenePiece`, which mints a path node standing in for a source leaf, and `useSceneLeafReads`, which builds the reads from a canvas's scene, operands, and applier. An app that published its own `booleansAdapter` only to add `getOutline` can drop it.
  
  <!-- entry: rank=5 new api -->
- 430b1bc: The clipboard's `copy` takes the ids to copy, and copies the selection when given none.
  
  ```ts
  clipboard.copy(['a', 'b']);
  ```
  
  <!-- entry: api -->
- 3a913ab: A selection's `initial` takes plain strings as node ids, so `selection={{ initial: ['a'] }}` needs no `asNodeId`.
  
  This holds for `<SceneCanvas selection>` and editing's `useSelection`.
  
  <!-- entry: api -->
- 630ef93: `createClipboardCutAction({ commit })` builds Cut over the same removal a host gives `createDeleteAction`, so Cmd+X removes the way Delete does.
  
  ```ts
  const commit = (ids, deps) => softDelete(ids, deps);
  const actions = { delete: createDeleteAction({ commit }), 'clipboard.cut': createClipboardCutAction({ commit }) };
  ```
  
  <!-- entry: api -->
- 88846bc: Editing has active fill and stroke paints, with color keys to reset (D), swap (X), swap focus (Shift+X), and toggle none (/).
  
  `createActivePaints({ values })` keeps the fill and stroke as the shared `fill` and `stroke` tool options, so every shape tool draws with them, and holds which of the two has focus. `<ActivePaintsProvider>` and `useActivePaints()` share them in React. `createActivePaintsContribution(read, paint)` puts the `color.reset`, `color.swap`, `color.swapFocus`, `color.toggleNone`, and `color.focus` actions on a canvas, with the `activePaints` and `paintSelection` deps they read. `usePaintSelection(scene)` paints the selection through `setFill` and `setStroke` as one undo entry.
  
  ```tsx
  <ActivePaintsProvider values={toolOptionValues} initialFill={{ kind: 'solid', color: '#7ab8d4' }}>
    <Editor />
  </ActivePaintsProvider>
  ```
  
  <!-- entry: rank=5 new api -->
- 63ae732: `clipboardSnapshotRootIds(items)` gives a copied snapshot's selected roots, so an export of the copy writes each node once.
  
  <!-- entry: api -->
- 5bae645: Hold O and turn the wheel to scrub the selection's fill and stroke opacity, with `useOpacityScrubTool`.
  
  `useOpacityScrubTool({ scene, selection, hotkey? })` returns `{ tool, percent }`: a spring-loaded tool to pass in
  `<SceneCanvas tools>`, and the opacity a hold is scrubbing to, as a whole percent, for a readout. Every node scales
  by one ratio, Shift steps finer, a run of turns is one undo entry, and locked nodes are left alone.
  
  <!-- entry: rank=5 new api -->
- 1b0cfd9: A shape-following selection outline is drawn on the GPU from the ink itself: selecting or moving many curved paths no longer stalls.
  
  The outline follows every miter, cap and arrowhead as the canvas draws them. Where selected nodes overlap, they share one outline, which no longer crosses the ink of another selected node. An outline stroke with a `dash` or an `align` other than `'outer'` is still traced along each node's edge.
  
  <!-- entry: rank=10 behavior visual perf pick -->
- 1a4ceaf: The `insert` dep's `build` hands back a node factory's `batch` options and `inserted` hook, and the pen's join honors both.
  
  `build` now returns `{ id, ops, batch?, inserted? }`. A caller applying the ops runs them inside `scene.batch(label, apply, batch)` when `batch` is set, and calls `inserted()` once they have applied.
  
  <!-- entry: api fix -->
- bc6dd0c: `UseLassoSelectOptions` declares `mode`, the hit mode the `lassoSelect` action reads from its binding's params.
  
  <!-- entry: api -->
- 96c2df2: A masked selection outline can show through what covers it: `outline: { follow: 'shape', mask: { hidden: 0.35 } }` draws the covered part at that opacity instead of hiding it.
  
  `mask: true` still hides the covered part. Use `hidden` when the nodes in front are translucent, such as raised cells in a 3D treemap, so a selection behind them still reads.
  
  <!-- entry: rank=20 new api -->
- 2d9b391: A shape-following selection outline can hide under the nodes painted in front of the selected one: `outline: { follow: 'shape', mask: true }`.
  
  Each node after the outlined one in paint order covers the outline with the region its ink reaches, filled or not; nodes painted before it, its own children, hidden nodes and layers the view does not paint cover nothing. The mask is rebuilt when the scene's version or override generation moves, so an edit or a drag costs one rebuild per frame: about 3 ms for an outline under 200 overlapping rects and 15 ms under 200 ellipses, measured on an M5 Max. `mask` needs `follow: 'shape'` and a shapes scene that answers `renderOrderNodes()` and `getVersion()`, as a `Scene` and the canvas's own do; the layer throws without them.
  
  ```tsx
  <SceneCanvas layers={{ selectionOverlay: { outline: { follow: 'shape', width: 2, mask: true } } }} />
  ```
  
  <!-- entry: rank=5 new api visual -->
- f3580d5: The selection overlay takes `shapes`, the nodes `outline.follow: 'shape'` traces, apart from `scene`, so silhouettes can be traced while boxes and handles stay on the pose.
  
  <!-- entry: api -->

### Patch Changes

- 94c0a61: Toggling a paint to none and back (`color.toggleNone`, `/`) restores the paint it had, rather than the default white fill or black stroke; a paint that was already none when toggled still takes its default.
  
  <!-- entry: fix behavior -->
- 06eae90: A subscriber to active paints (`useActivePaints` among them) hears a swap or reset once, with both paints already set, rather than once between the fill and the stroke.
  
  <!-- entry: fix -->
- 9d4b198: The first shape drawn under active paints takes the fill and stroke their swatches show: `createActivePaints` writes its initial paints into the shared tool options that hold none.
  
  <!-- entry: fix behavior -->
- c8fa54d: `setFill`, `setStroke` and `setFocused` on active paints store a solid color in the same spelling the color setters do, a 6-digit color with its alpha as `opacity`.
  
  <!-- entry: fix -->
- 4220ba5: When a behavior's `onStart` throws, the gesture cancels and settles the behaviors that already started. This holds for move, resize, rotate, clone, lasso, and insert, before the error propagates; `runBehaviorStart` runs starts this way.
  
  <!-- entry: fix api -->
- 66eda7d: A Pathfinder operation counting strokes leaves out an outlined node that inks nothing, such as text holding only spaces.
  
  <!-- entry: fix -->
- 67daf6f: Make Boolean Group is disabled as locked while a node it would rewrite is locked, as Group is, and `makeBooleanGroup` returns `null` there.
  
  <!-- entry: fix -->
- 68b7b8d: `makeBooleanGroup` returns null when the scene refuses the batch, instead of the id of a group that was never made.
  
  <!-- entry: fix -->
- ee8db5c: A Pathfinder result on a canvas is plain geometry, with no star or polygon generator and no per-vertex colors or widths. It also drops the source's skin, constraints, warp, and the form it was drawn from.
  
  <!-- entry: fix -->
- 917e654: `useBooleansAdapter` does nothing outside a `<DepRegistryProvider>`, as its documentation says, rather than throwing.
  
  <!-- entry: fix -->
- 3bb708c: A `clampMinSize` resize constraint keeps the aspect Shift holds: a 100×50 box Shift-dragged under a 40-wide minimum stops at 40×20, not 40×10.
  
  <!-- entry: rank=-5 fix -->
- d589c25: `clampMove` keeps an Alt-drag clone's copies inside its bounds, as it does a move.
  
  <!-- entry: fix -->
- 5934c41: `clampMove` keeps dragged nodes inside its bounds as drawn, rotated and transformed, measuring each node by the box it draws.
  
  <!-- entry: fix -->
- 0c59294: An Alt-drag clone whose behavior claims the commit without making copies leaves Transform Again nothing to repeat, instead of a duplicate of the originals.
  
  <!-- entry: fix -->
- 0c59294: Transform Again after an Alt-drag clone a behavior placed elsewhere repeats the offset the copies actually moved, and repeats nothing when the copies moved by different offsets.
  
  <!-- entry: fix -->
- ab8b9c5: Copy and Cut show as disabled on a canvas with no clipboard wired, as Paste already did, instead of enabled and doing nothing.
  
  <!-- entry: fix -->
- 430b1bc: Cut puts on the clipboard only what it removes, so a selected page no longer comes back on paste after a cut that left it in place.
  
  <!-- entry: fix -->
- a23fdb3: Cut leaves the selection in place when nothing could be copied, as on an adapter without `snapshotSelection`, rather than deleting it.
  
  <!-- entry: fix -->
- 4c1cd59: The `useDistribute` and `DistributeMode` docs say which items stay put: the first and last by center for `'centers'`, and the first and last to start for `'gaps'`.
  
  <!-- entry: fix -->
- 4888a13: Distributing by gaps leaves boxes where they are when they overlap too much to space evenly in their order, so distributing again no longer moves a different box each time.
  
  <!-- entry: fix -->
- a2e9909: A double-click enters the group its press landed on, even when the release drifts just outside it.
  
  <!-- entry: fix -->
- 3b7ffce: A node dropped back into the parent it already has, by `reparentOnDrop: 'into'` or a page drop, keeps its place in the paint order.
  
  <!-- entry: fix -->
- 9060e5f: The eyedropper waits for a `colorAt` promise made in another realm, such as a same-origin iframe, and picks the color it resolves to.
  
  <!-- entry: fix -->
- 9060e5f: The eyedropper hands a pixel sample that arrives late to the `onPick` of the click that asked for it, not to one the host passed since.
  
  <!-- entry: fix -->
- 9060e5f: The eyedropper drops a pixel sample that arrives after the tool unmounts, rather than calling `onPick` on a torn-down consumer.
  
  <!-- entry: fix -->
- 5f2cabd: Flip mirrors a shape's data-held geometry across the right line inside a container whose `transform` shears or scales its children unevenly.
  
  <!-- entry: fix -->
- af73b05: Flipping a lone path-effect node with `pivot: 'union'` mirrors it about the box its selection chrome draws, as `pivot: 'each'` does.
  
  <!-- entry: fix -->
- 314bcb9: Flip mirrors the data-held geometry of a node far from the origin exactly, where it used to skew it or leave the node out of the flip.
  
  <!-- entry: fix -->
- 24814b1: Flip and its menu availability no longer slow quadratically with the size of the selection.
  
  <!-- entry: perf -->
- 27c9b4d: Double-clicking into a group picks with the select tool's own `pickBest` where the host gives one, so it enters the group the press selected.
  
  <!-- entry: fix -->
- b9cdca8: Group is disabled as locked while a selected node, or the container it would group into, is locked. Running it no longer throws from the scene.
  
  <!-- entry: fix -->
- f41abaa: A dragged child reaches a layout strategy with its scene node, so a sequence layout that sizes children from node data previews a drag at the size it lands.
  
  `LayoutDragged` has an optional `node`, filled by editing's move action as `LayoutChild.node` is.
  
  <!-- entry: fix api -->
- 2746743: Importing a glyph table alone, such as `@weasel-js/ui/icons`, makes its qualified names, such as `'ui:close'`, known to TypeScript.
  
  <!-- entry: fix -->
- dfff567: An insert behavior's `onMove` is handed the box the shape is drawn in, its `minSize` and a from-center line's mirrored end included.
  
  <!-- entry: fix -->
- 8bda079: An insert behavior whose ops select what it made leaves that selection standing, and undoing it restores the selection the draw cleared.
  
  <!-- entry: fix -->
- ac59117: Canceling an insert puts back the selection its press cleared even when a behavior's `onCancel` throws.
  
  <!-- entry: fix -->
- 5a3dfa1: A shape moved with Space mid-draw no longer jumps a step ahead of the pointer after a move an insert behavior dropped.
  
  <!-- entry: fix -->
- 10bcfda: An insert whose behavior answers the release with no ops puts back the selection its press cleared.
  
  Its behaviors' `onSettled` hears that nothing committed.
  
  <!-- entry: fix -->
- 627d71a: A shape drawn by dragging lands where the pointer is let go, even when the release comes at a point past the last move.
  
  <!-- entry: fix -->
- 8890a4f: An insert's preview shows where a quantize rule that changes only a node's data lands it. It does so when the `poseDescriptor` dep measures that node from its data.
  
  <!-- entry: fix visual -->
- 243f1ba: A line drawn from its center with Alt hands the `insert` dep the box its two ends span, not one twice as wide.
  
  <!-- entry: fix -->
- f902f55: A polygon or star drawn with a binding's `minSize` turns the way the pointer went; the minimum now grows only its size.
  
  <!-- entry: fix visual -->
- 4feb843: An insert behavior whose `onStart` throws no longer leaves the selection cleared or the start's snap marks drawn.
  
  <!-- entry: fix -->
- e0116f3: A draw whose press throws from an `insertInto`, `canDropInto` or `snap` dep puts back the selection it cleared and ends its snap session.
  
  <!-- entry: fix -->
- f7788ac: Shift+wheel turns a polygon or star being drawn on browsers that deliver the wheel as horizontal scroll.
  
  <!-- entry: fix -->
- 10bcfda: An insert on a canvas with no scene hands a behavior's ops to `applyOps`, and warns when there is no `applyOps` to take them.
  
  <!-- entry: fix -->
- f356044: When an insert behavior's `onStart` throws, the behaviors that had already started get `onCancel` and `onSettled(false)`.
  
  <!-- entry: fix -->
- 681aff4: Several nodes dropped just above one node, by reparent-on-drop or onto a page, stack in selection order, as nodes landing at the top do.
  
  <!-- entry: fix -->
- 5ab5778: A group that is its members, grabbed mid-glide and then dropped into a layout or a snap slot, lands its members where it lands rather than off by how far the glide had carried it.
  
  <!-- entry: fix -->
- 5ab5778: A group that is its members, landed or shifted by a layout or a behavior inside a turned or scaled container, takes its members with it in that container's frame, so they stay inside it on release.
  
  <!-- entry: fix -->
- 4a56277: A drop that resizes a node, such as a layout fitting it to a slot, scales the geometry it holds in its data, such as a path, to the new size.
  
  <!-- entry: fix visual -->
- 063c723: With a `geometryProjection` wired, a move that lands a node somewhere new (a reparent-on-drop, a page drop, a layout drop or exit, or a snap into a container) moves its data-held geometry with its pose, as a plain drag does.
  
  <!-- entry: fix -->
- e4f93e4: `selectFromLasso` selects by the lasso's bounds through `hitTestArea` when its adapter has no `hitTestLasso`, and still clears on a tiny lasso.
  
  <!-- entry: fix -->
- 03794c8: Lasso Select's behaviors get the gesture's `plane` and the canvas's `kitSettings`, as rotate and clone behaviors do. The plane is read again on every move.
  
  <!-- entry: fix -->
- 31c8667: The lasso selects through the outline it drew up to the pointer's last position, including the final stretch shorter than its vertex spacing.
  
  <!-- entry: fix -->
- 8a05256: A lasso dragged flat along one axis selects what it crosses, as a flat marquee does.
  
  <!-- entry: fix -->
- 50db634: `selectFromLasso` on an adapter with no `getSelection` leaves the lasso to the next behavior and the default selection instead of canceling it.
  
  <!-- entry: fix -->
- 3f28b3a: A lasso drag that reports a single move selects what it swept rather than clearing the selection as a click; only a press that never leaves its vertex spacing reads as a click.
  
  <!-- entry: fix -->
- b8e47bf: The lasso spaces its vertices in screen pixels and reads as a click only below two spacings, so it selects the same at every zoom.
  
  <!-- entry: fix -->
- 21a2b7c: A node dropped into a layout container on another layer moves onto that container's layer, instead of throwing or staying on its old layer.
  
  <!-- entry: fix -->
- 97a5ad0: Releasing a layout drop no longer throws when its container, a dragged node, or a reflowed sibling was removed during the drag.
  
  <!-- entry: fix -->
- e4f3f37: A move no longer drops the selection into a layout container on a layer the view it is dragged in does not paint.
  
  <!-- entry: fix -->
- 2b56fe5: A layout drop over two overlapping containers at one depth goes into the one painted on top, across layers too.
  
  <!-- entry: fix -->
- d6f5cb5: Undoing a layout drop puts each node back at the pose it had stored, including one dropped from a parallax layer.
  
  <!-- entry: fix -->
- 1186453: A layout child let go outside its container over a container or page that `canDropInto` refuses with a reason moves nothing, as any other refused drop does.
  
  <!-- entry: fix -->
- b62b6e8: In a paged scene, a layout child let go outside its container lands on the page under it, or, off every page with the pasteboard off, stays on its own page with part of it showing.
  
  <!-- entry: fix -->
- a8c7f63: A child dragged out of a page with a layout and kept on that page keeps its place in the page's stacking order.
  
  <!-- entry: fix -->
- 1186453: A layout child let go outside its container in a paged scene lands on the page its box overlaps most, as a page drop does, including when the pointer is between pages.
  
  <!-- entry: fix -->
- c31eb8e: Several children dragged into a layout container land together, in drag order, against the container as it was before the drag.
  
  This holds for `slots`, `pack`, `tileGrid`, `quadtree`, `snapPoint` and the diagram lane stack.
  
  <!-- entry: fix -->
- e6a146c: A move's layout drop preview places the dragged nodes where a snap landing puts them, so the container it shows is the one the release lands in.
  
  <!-- entry: fix -->
- 7d67440: A marquee or lasso selection reaches to where the pointer was released, so an object it covers only at the release is selected.
  
  <!-- entry: fix -->
- 57eaed3: A Shift edge resize that collapses a flipped shape grows it back to its minimum still flipped.
  
  <!-- entry: fix -->
- d9aef2a: Dragging or Alt-dragging an unselected node under a tool that does not select on press, such as the eyedropper, moves or clones that node rather than the existing selection.
  
  <!-- entry: fix -->
- a759718: A node dragged out of a layout container together with nodes outside any layout no longer pins those others to their old parent: they move to the page or the group they are let go over, as they would when dragged alone.
  
  <!-- entry: fix -->
- 514cb0b: A move over a layout container that `canDropInto` refuses with a reason draws the refused outline and the reason once when `reparentOnDrop` is on too.
  
  <!-- entry: fix visual -->
- bbf0e39: A move released at a point past its last pointer move lands where it was let go, and every drop behavior judges that same point.
  
  <!-- entry: fix -->
- e46610b: A move released at a point that is not a finite number tells its drop behaviors the last point it moved to, where the selection lands, rather than the point it refused.
  
  <!-- entry: fix rank=-5 -->
- 06aabbd: A move whose release throws cancels its behaviors, and no dwell timer left over from a move or a clone repaints the finished drag.
  
  <!-- entry: fix -->
- d87fe5c: "Transform again" repeats a move only when it translated the selection, not after a swap, a delete, or a slot, page, or container drop.
  
  <!-- entry: fix behavior -->
- 2380585: A move no longer throws when a layout container it leaves or crosses is scaled to nothing; that container's layout sits the drag out.
  
  <!-- entry: fix -->
- 1186453: A move tests whether a turned container holds the drop against the box it draws, both for a layout drop and for a child let go outside its layout container, when the layout gives no `contains`.
  
  <!-- entry: fix -->
- bb67350: A move asks `canDropInto` about the dragged nodes that land on their own, not the ones riding inside another, so a selected child no longer gets its group's drop refused.
  
  <!-- entry: fix -->
- 02fbccd: Changing fill or stroke opacity on a shape whose fill or stroke is set to None leaves it None, rather than painting it in the default color.
  
  <!-- entry: fix -->
- 1817cc2: An opacity scrub ends when the host replaces its scene mid-hold, rather than editing whatever nodes in the new scene share the old selection's ids.
  
  <!-- entry: fix -->
- 1817cc2: The opacity scrub leaves hidden nodes inside a selected group alone: they no longer set its readout or have their paint scaled.
  
  <!-- entry: fix -->
- 04ef222: With `outline.mask`, a shape in front that has a stroke and no fill hides a selection outline only where its stroke crosses it, not across its empty interior.
  
  <!-- entry: fix visual -->
- c3681f4: A node dropped onto a page just above another lands directly above it when another dragged node leaves that page in the same move.
  
  <!-- entry: fix -->
- bee0f49: Dragging over a page that refuses the drop with a reason outlines the page and shows the reason, as a refusing container does.
  
  <!-- entry: fix visual -->
- 2060e5f: Ending a fill or stroke gesture, such as a stroke-opacity drag, keeps a change made to the same fill or stroke while it was open, such as a new stroke width.
  
  <!-- entry: fix -->
- 72e6302: A paint action given `ids` that name no node in the scene is disabled as not applicable. Its preview lists only the named nodes the scene holds.
  
  <!-- entry: fix -->
- 3f9c12b: `setFill` and `setStroke` ignore a `color` that is not a string and a `paint` that is not a paint or `null`.
  
  <!-- entry: fix -->
- ace853d: A paint action run on a group and its `'inherit'` child together leaves the child inheriting the group's new paint.
  
  <!-- entry: fix -->
- 4fe7cd3: A paint action that would give an `'inherit'` fill or stroke the paint it already inherits leaves the node inheriting. It records no undo entry.
  
  <!-- entry: fix -->
- c7fb40b: `setFill` and `setStroke` paint an invocation's `color` when the binding names a `paint`, as a later color in the same gesture does.
  
  <!-- entry: fix -->
- 2e422ca: A paint action is disabled as locked while a node it would paint is locked, and no longer throws from the scene when run.
  
  <!-- entry: fix -->
- fe2b35d: `setFill` or `setStroke` set to None on a node with no fill or stroke leaves it as it is, and records no undo entry.
  
  <!-- entry: fix -->
- 139214a: Pasting again after a paste into a page or a moved container steps on from where the last copies landed, also with an adapter whose state updates after the paste returns.
  
  <!-- entry: fix -->
- c4cba45: A Pathfinder action is disabled with `NotApplicable` where it would make nothing, such as Intersect over two shapes that do not overlap.
  
  <!-- entry: fix -->
- 26a108a: The Pathfinder actions are enabled by the same operands they act on, those of the `booleansAdapter`, when a consumer's adapter selects differently from the `operands` dep.
  
  <!-- entry: fix -->
- c4cba45: The Pathfinder actions are disabled with `Locked` while an operand is locked, and running one then changes nothing.
  
  <!-- entry: fix -->
- 9ec2d9f: `createPickerSelectTool`'s docs say its empty-canvas click and marquee need the dispatcher's `classifyTarget` to report `'empty'` where `pickEvery` finds nothing.
  
  <!-- entry: fix -->
- 0488005: Click-to-place puts the node where the click went down, so drift before release no longer moves where it lands.
  
  <!-- entry: fix -->
- 791a810: A node placed by a click no longer hands its `insert` dep the click's client point, hit target, or view id among its extras.
  
  <!-- entry: fix -->
- 4c8b75e: A polygon or star placed by a click fits inside the binding's `size`, unturned unless the binding gives a `rotation`.
  
  <!-- entry: fix visual -->
- 5025866: The Place action places nothing when its binding's `size` or `minSize` is infinite, as it already did for a zero size.
  
  <!-- entry: fix -->
- a9cb495: Click-to-place and drag-to-draw refuse the same degenerate shapes, so a click no longer commits a pencil stroke with no samples.
  
  <!-- entry: fix -->
- e2dd9a1: `createPointerFollower`'s `follow` stops following its store when handed no pointer, so a tool whose deps lose the `pointer` dep no longer trails the old one.
  
  <!-- entry: fix -->
- 0da1772: The polygon and star tools' docs say a drag spans the shape's box from the press, and Alt draws it from the center.
  
  <!-- entry: fix -->
- 0c34cb6: The polygon and star tools step their count on the wheel, and rotate on Shift+wheel, while Alt is held to draw from the center.
  
  <!-- entry: fix -->
- 136466a: A range click after the selection is replaced from outside, such as `selection.set([a, b])`, ranges from the new selection's last item rather than the item clicked before it.
  
  <!-- entry: fix -->
- fa56aab: A move over a refused container on a parallax layer outlines the container where it is drawn, beside the reason.
  
  <!-- entry: fix visual -->
- 3ff9f2a: Bring Forward, Send Backward, and their to-front and to-back variants show as disabled where no scene is wired, since they cannot run there.
  
  <!-- entry: fix -->
- a2767bc: The stacking commands (Bring Forward, Send Backward and the rest) leave selected pages in place, and are off when only pages are selected.
  
  Pages are reordered through the page API; the stacking commands move the selected content around them.
  
  <!-- entry: fix -->
- 7ea6629: The members of a group dropped into a turned container, by reparent-on-drop, a page drop or a layout exit, keep the world pose the drag showed instead of turning with the container.
  
  <!-- entry: fix -->
- 3bb708c: A Shift-held resize grows an axis a policy constraint left under the node's `data.minSize`, rather than committing it under the minimum.
  
  <!-- entry: rank=-5 fix -->
- 2fb7319: A resize constraint's `ctx.origin` and `ctx.current` measure a lone node through its pose descriptor, as the resize does.
  
  <!-- entry: fix -->
- 293781b: A resize constraint's `onMove` is proposed a pose carrying the rotation and transform of the box being resized.
  
  <!-- entry: fix -->
- e8d4a96: Resizing a selection stretches a member turned through its pose descriptor's `getRotation` along the axis it is drawn on.
  
  <!-- entry: fix -->
- 6890d4a: Resizing a lone node turns its handles with the rotation and transform its pose descriptor's bounds report. Resizing several custom poses no longer asks their descriptor for the rotation of the plain box around them.
  
  <!-- entry: fix -->
- c2b3561: A resize on a scene with an output grid never commits a node below its `data.minSize`. A size the minimum stops is rounded up to the next grid step that meets it.
  
  <!-- entry: fix -->
- 82c3672: Resizing a group that holds a rotated member scales the box its handles sit on, the union of what its members draw, so the dragged corner stays under the pointer as it does for the same members selected together.
  
  <!-- entry: rank=-5 fix -->
- e6514d2: A resize committed through `createResizeAction({ commit })` clears what Transform Again would repeat, so it no longer repeats the transform before the resize.
  
  <!-- entry: rank=-5 fix -->
- e6514d2: A resize whose `createResizeAction({ commit })` callback throws is reported to the resize policy's `onRunEnd` as not committed.
  
  <!-- entry: rank=-5 fix -->
- 9afcbdb: A Shift resize of a stroked shape stops at its minimum still holding the aspect it was drawn at.
  
  <!-- entry: fix -->
- 487eea7: Resize and rotate on a canvas with a parallax layer measure boxes with the canvas's own `boundsIncludeStroke` and `drawnBoxes`. `drawnBoxesIn(scene, deps)` builds those boxes from an action's deps.
  
  <!-- entry: fix api -->
- f0021d0: A geometry projection called by a resize that flips a node receives the normalized pose the resize commits.
  
  <!-- entry: fix -->
- 114dbf8: A resize frame refused as nonfinite leaves `ctx.current` at the last box the drag showed.
  
  <!-- entry: fix -->
- f07c975: A resize released with Shift pressed after its last move holds the aspect.
  
  <!-- entry: fix -->
- 02b0ebe: A resize whose release frame throws cancels its constraints before settling them.
  
  <!-- entry: fix -->
- efefd4e: A node resized flat, to zero width or height, can be pulled open again from its resize handle.
  
  <!-- entry: fix -->
- 674be81: On an output grid, a resize shows constraints, and records for Transform Again, the box its poses land in.
  
  <!-- entry: fix -->
- d92eb30: Resizing a frame selected with a node inside it scales that node with the selection's box.
  
  <!-- entry: fix -->
- 444e715: A resize whose snap session throws as it ends still drops its preview and settles its run.
  
  <!-- entry: fix -->
- b5ef87c: Resizing a selection that still lists a deleted node resizes what is left as it would alone, so a lone rotated node keeps to its own handle instead of scaling as an unturned box.
  
  <!-- entry: rank=-5 fix -->
- af8879a: A resize whose start throws ends its snap session and settles its constraints and run.
  
  <!-- entry: fix -->
- 64425af: Dragging a stroked shape's resize handle past its opposite edge keeps the stroke's outer edge under the pointer.
  
  <!-- entry: fix -->
- a671b15: A Shift corner resize holds the aspect of a shape however small it is, rather than only of one larger than a billionth of a unit.
  
  <!-- entry: fix -->
- 586cacf: Rotate behaviors after one that answers with a pose see the selection at the turn that will commit. `gctx.current` and the proposed pose follow that answer.
  
  <!-- entry: fix -->
- 17cb6ab: Transform Again no longer repeats a rotation after a rotate whose behavior committed its own ops; the rotate clears what it would have repeated, as clone and resize do.
  
  <!-- entry: fix -->
- 3dd3de2: A rotate behavior that answers with a pose keeps the proposed angle when the canvas's pose descriptor has no `getRotation`, instead of turning the selection back to 0.
  
  <!-- entry: fix -->
- cc07df2: Rotating with `pivot: 'each'` turns a selected derived group about its own center, keeping its layout whole. Flip already did this.
  
  <!-- entry: fix -->
- 04c9047: A shape whose ink reaches past its box unevenly, such as a path with an arrowhead on one end, turns about the center of what it draws, the point the rotate handle measures the pointer's angle around, so it no longer drifts against its selection chrome.
  
  <!-- entry: fix -->
- 3058ba5: Select All selects a group by itself, as a click would, rather than the group along with every node inside it.
  
  <!-- entry: fix -->
- 660d10a: One select tool installed in several canvases keeps each canvas's held-back click apart, so a release no longer applies another canvas's node to its selection.
  
  <!-- entry: fix -->
- 5f578f3: `selectFromLasso` answers `null` for a Shift-click, so the lasso reports it as not committed, as it does without the behavior.
  
  <!-- entry: fix -->
- aa97377: The select tool's `pickBest` docs say it chooses only among the nodes the hit test puts under the pointer, and to widen the hit test for bigger targets.
  
  <!-- entry: fix -->
- b8a8f1c: The select tool's `pickEvery` docs say to list hits bottom first: an adapter with no `compareZ` or `getZIndex` takes the last as topmost.
  
  <!-- entry: fix -->
- 87ed528: The select tool's default picker hits a rotated shape where it is drawn, rather than across its unrotated box.
  
  <!-- entry: fix -->
- c201068: The select tool's default range over a bare adapter reads `getView`, so it boxes a node on a parallax layer where it is painted, as a click picks it.
  
  <!-- entry: fix -->
- 87ed528: Under `leafPicking: 'silhouette'`, the select tool's default picker hits a stroke where it reaches past the shape's box.
  
  <!-- entry: fix -->
- f959dc2: A toggle press on a selected node, such as Shift-press where Shift toggles, takes it out of the selection on release, so a constrained drag from it moves the whole selection it pressed.
  
  <!-- entry: fix -->
- 34de239: The select tool's `Tool.def` lists its press, click, and marquee bindings, as every other kit tool's does.
  
  <!-- entry: fix -->
- 4a4349c: `useSelection` seeds its `initial` selection into each scene once, so switching back to a scene whose selection was cleared leaves it cleared.
  
  <!-- entry: fix -->
- d28eb80: Dragging many stroked paths under `outline: { follow: 'shape' }` stays fast: each outline moves with its path rather than being traced again.
  
  <!-- entry: rank=10 perf -->
- 851410d: A `snapBackOrDelete` drag released far away deletes a dragged node inside another dragged node once, with its ancestor, so undo restores both in order.
  
  <!-- entry: fix -->
- 9da7843: Undoing a `snapBackOrDelete` delete puts a nested node back at its place among its siblings.
  
  <!-- entry: fix -->
- e9eb643: `snapBackOrDelete` measures a release on a dragged node no other dragged node carries, in world units, so dragging a group with one of its children selected deletes past the radius.
  
  <!-- entry: fix -->
- 8149d61: `snapToContainer` puts the first dragged node in the slot under the pointer, not the slot where the drag entered the container.
  
  <!-- entry: fix -->
- 3bb86b7: Undoing a `snapToContainer` drop of a node caught mid-reflow returns it to its document pose, not the pose the glide was showing.
  
  <!-- entry: fix -->
- b86e687: A node that follows one dropped by `snapToContainer` into a group on the same page stays on that page.
  
  <!-- entry: fix -->
- 8362f5f: While `snapToContainer`, or any behavior that poses a dragged root, moves a root off the drag, what rides that root is previewed with it, where the release lands it.
  
  <!-- entry: fix visual -->
- b0c70d8: `snapToContainer` moves a node dropped into a container on another layer onto that layer, rather than failing the move.
  
  <!-- entry: fix -->
- ae88b1d: When a node is dragged out of a layout container whose strategy turns a remaining child in place, the turn shows in the drag's preview and lands with the drop.
  
  <!-- entry: fix visual -->
- 2b898bd: `setStrokeOpacity` on a stroke with neither a paint nor a width gives it a 1-unit width, as `setStroke` does, so the stroke it paints shows.
  
  <!-- entry: fix -->
- c94daf5: `setStrokeWidth` ignores a `vertexWidths` param that is not a list of widths of zero or more, as it ignores such a `width`. It no longer throws or writes it.
  
  <!-- entry: fix -->
- 4c30ec7: Setting the stroke width on a shape whose stroke is set to None keeps it None, rather than giving it a stroke in the default color.
  
  <!-- entry: fix -->
- cbeb3f6: `setStrokeWidth` run with no usable width leaves a node without a stroke as it is, rather than giving it a default one.
  
  <!-- entry: fix -->
- 5450db4: A swap drop stops previewing a target that can no longer trade places with the dragged node, such as one just locked, on the next move.
  
  <!-- entry: fix -->
- 78af5cc: A swap drop over a node on a parallax layer outlines and holds it where it is drawn, and previews its slide across planes.
  
  <!-- entry: fix visual -->
- 5c6fad1: Swapping two nodes on one page leaves a node that follows either of them on that page.
  
  <!-- entry: fix -->
- f5039b4: Transform Again repeats a Shift resize with its aspect held, so a minimum size it meets keeps the proportions. `RepeatableTransform`'s `scale` carries `aspect: true` for one.
  
  <!-- entry: fix api -->
- 14bd2fc: Transform Again over a locked node after a rotate or a resize is disabled as locked, as it is after a move, rather than as having nothing to do.
  
  <!-- entry: fix -->
- 72fe624: Transform Again and a rotate drag leave a selected page or page run where it is and transform only the content, as a nudge or a move does.
  
  <!-- entry: fix -->
- 202752b: Align, Distribute, Flip, Swap, and Nudge are disabled when a transform follower refuses the change or would rewrite a locked node.
  
  <!-- entry: fix -->
- a1f3a96: An Alt-drag clone, a rotate, and a resize land where the pointer was released when that is past the last move, as a move already did.
  
  <!-- entry: fix -->
- 202752b: `transformSelection` returns `false` instead of throwing when a transform follower would rewrite a locked node.
  
  <!-- entry: fix -->
- 6da25e9: `setVertexColor` clamps each RGBA channel to 0..1 before writing it, as the opacity actions clamp alpha.
  
  <!-- entry: fix -->
- 72a0c13: `setVertexColor` ignores an `rgba` with a missing entry, and `setStrokeWidth` a `vertexWidths` with one, rather than writing an undefined channel or width.
  
  <!-- entry: fix rank=-5 -->
- 5a7a956: A weasel copy whose paste makes nothing, being unreadable or wholly left out, no longer pastes its SVG flavor as an image.
  
  <!-- entry: fix -->
- Updated dependencies [bc35378]
- Updated dependencies [438a8c1]
- Updated dependencies [a1d98a0]
- Updated dependencies [3e8fc21]
- Updated dependencies [e523976]
- Updated dependencies [3e8fc21]
- Updated dependencies [b7f7302]
- Updated dependencies [a7e7688]
- Updated dependencies [3e8fc21]
- Updated dependencies [8397c59]
- Updated dependencies [a7e7688]
- Updated dependencies [f4282a3]
- Updated dependencies [1efdcd2]
- Updated dependencies [42c7ed4]
- Updated dependencies [6d16142]
- Updated dependencies [0878cc2]
- Updated dependencies [31a6ec9]
- Updated dependencies [0b72737]
- Updated dependencies [5070bce]
- Updated dependencies [d7e6ec9]
- Updated dependencies [1a3ff23]
- Updated dependencies [9465e57]
- Updated dependencies [cc6dfac]
- Updated dependencies [046ad24]
- Updated dependencies [88c228a]
- Updated dependencies [ffa1c8f]
- Updated dependencies [72a19a3]
- Updated dependencies [cf95c74]
- Updated dependencies [9ae01f9]
- Updated dependencies [9ae01f9]
- Updated dependencies [5e8f382]
- Updated dependencies [c7a2957]
- Updated dependencies [d8c1fed]
- Updated dependencies [dce572c]
- Updated dependencies [811538f]
- Updated dependencies [c485cfe]
- Updated dependencies [86209b8]
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [849b1bb]
- Updated dependencies [b4fe694]
- Updated dependencies [fc04068]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [bef097d]
- Updated dependencies [4a2ed88]
- Updated dependencies [666d237]
- Updated dependencies [a590073]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [0b2ffb4]
- Updated dependencies [8d63757]
- Updated dependencies [151f135]
- Updated dependencies [1037ed5]
- Updated dependencies [87c726d]
- Updated dependencies [c41cea8]
- Updated dependencies [2fd4ab0]
- Updated dependencies [fedb4f9]
- Updated dependencies [308279c]
- Updated dependencies [00532a8]
- Updated dependencies [411d777]
- Updated dependencies [3ee2605]
- Updated dependencies [3dc80cc]
- Updated dependencies [4220ba5]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [27761ce]
- Updated dependencies [9115654]
- Updated dependencies [d1649b8]
- Updated dependencies [aff6e6d]
- Updated dependencies [a30751b]
- Updated dependencies [6b596e9]
- Updated dependencies [6b596e9]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [6676d49]
- Updated dependencies [b805f82]
- Updated dependencies [ee8db5c]
- Updated dependencies [48f7804]
- Updated dependencies [bd76124]
- Updated dependencies [baa213e]
- Updated dependencies [69eb32b]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [302faa9]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [4409b34]
- Updated dependencies [6db7ed9]
- Updated dependencies [4e3210b]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [ba8d7c3]
- Updated dependencies [4ca5c5f]
- Updated dependencies [d5cb06c]
- Updated dependencies [4d10546]
- Updated dependencies [9ff3a3e]
- Updated dependencies [928bd5d]
- Updated dependencies [3f83ef0]
- Updated dependencies [e740fa6]
- Updated dependencies [5fd2d09]
- Updated dependencies [e7e3ca5]
- Updated dependencies [f20d270]
- Updated dependencies [335a399]
- Updated dependencies [93eccb6]
- Updated dependencies [4624ff8]
- Updated dependencies [f79f779]
- Updated dependencies [f858800]
- Updated dependencies [b0c456e]
- Updated dependencies [6233580]
- Updated dependencies [2325859]
- Updated dependencies [bb7f5c5]
- Updated dependencies [95f36a7]
- Updated dependencies [26174dc]
- Updated dependencies [bf7a63d]
- Updated dependencies [dab0c2f]
- Updated dependencies [5a9f38a]
- Updated dependencies [168b9ca]
- Updated dependencies [5aba3e7]
- Updated dependencies [d8a8c4c]
- Updated dependencies [10bd659]
- Updated dependencies [4624ff8]
- Updated dependencies [40de5b4]
- Updated dependencies [e3725d2]
- Updated dependencies [3ee731c]
- Updated dependencies [abfb703]
- Updated dependencies [da33fbb]
- Updated dependencies [b26dcba]
- Updated dependencies [3b3f702]
- Updated dependencies [38be96f]
- Updated dependencies [38be96f]
- Updated dependencies [68a3993]
- Updated dependencies [9f4df09]
- Updated dependencies [9f4df09]
- Updated dependencies [ee83f5d]
- Updated dependencies [a91bb6d]
- Updated dependencies [d6aaf2e]
- Updated dependencies [1b473de]
- Updated dependencies [3eb5dc0]
- Updated dependencies [aa5cb94]
- Updated dependencies [3fb8e95]
- Updated dependencies [e32081e]
- Updated dependencies [fedb4f9]
- Updated dependencies [df11d3a]
- Updated dependencies [a5bc9d3]
- Updated dependencies [9eab198]
- Updated dependencies [59e4f64]
- Updated dependencies [b3ee98e]
- Updated dependencies [29dbc06]
- Updated dependencies [65b1f63]
- Updated dependencies [defb1e8]
- Updated dependencies [bfccc24]
- Updated dependencies [7933981]
- Updated dependencies [735787e]
- Updated dependencies [041ce18]
- Updated dependencies [8bdd6f8]
- Updated dependencies [fd3ae6d]
- Updated dependencies [430b1bc]
- Updated dependencies [a23fdb3]
- Updated dependencies [43d0401]
- Updated dependencies [b29f53b]
- Updated dependencies [067d3d0]
- Updated dependencies [08efae5]
- Updated dependencies [a3f33dd]
- Updated dependencies [04f12a4]
- Updated dependencies [2c35445]
- Updated dependencies [e9d6d17]
- Updated dependencies [7b08c24]
- Updated dependencies [7b08c24]
- Updated dependencies [28ea14a]
- Updated dependencies [af5107d]
- Updated dependencies [483e992]
- Updated dependencies [4908451]
- Updated dependencies [00efc8b]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [336ce67]
- Updated dependencies [e656855]
- Updated dependencies [f9410cb]
- Updated dependencies [aa72563]
- Updated dependencies [610ea19]
- Updated dependencies [5c0d3ec]
- Updated dependencies [d8aa140]
- Updated dependencies [0201499]
- Updated dependencies [0201499]
- Updated dependencies [f31c2f6]
- Updated dependencies [ede6285]
- Updated dependencies [6476bac]
- Updated dependencies [3c8bd0a]
- Updated dependencies [c1c5b39]
- Updated dependencies [6568d5f]
- Updated dependencies [ff1e0a6]
- Updated dependencies [c3d6d7a]
- Updated dependencies [eedb0a1]
- Updated dependencies [87895ba]
- Updated dependencies [ecd2f96]
- Updated dependencies [e4e6b02]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [6906ac1]
- Updated dependencies [231b4d1]
- Updated dependencies [72f85e3]
- Updated dependencies [dd9d327]
- Updated dependencies [e6c6dbe]
- Updated dependencies [8076873]
- Updated dependencies [5de4459]
- Updated dependencies [40dcf8a]
- Updated dependencies [baa213e]
- Updated dependencies [cbef73d]
- Updated dependencies [ad4d6b7]
- Updated dependencies [f998f22]
- Updated dependencies [8bec8e8]
- Updated dependencies [398c051]
- Updated dependencies [b6bfd02]
- Updated dependencies [5a05dc6]
- Updated dependencies [ff26c2b]
- Updated dependencies [7abad11]
- Updated dependencies [8824371]
- Updated dependencies [c6d5510]
- Updated dependencies [d79661e]
- Updated dependencies [b5984cb]
- Updated dependencies [b5984cb]
- Updated dependencies [e1b402f]
- Updated dependencies [79a0d80]
- Updated dependencies [52b21c2]
- Updated dependencies [6b9b809]
- Updated dependencies [686dc45]
- Updated dependencies [9bd340e]
- Updated dependencies [4b276ee]
- Updated dependencies [8614bae]
- Updated dependencies [ecfb9ef]
- Updated dependencies [cedc7f4]
- Updated dependencies [52a2e7a]
- Updated dependencies [bbc0e03]
- Updated dependencies [4d5e307]
- Updated dependencies [6e1eabc]
- Updated dependencies [6095ff4]
- Updated dependencies [7c53362]
- Updated dependencies [cf99830]
- Updated dependencies [6469cf7]
- Updated dependencies [3a913ab]
- Updated dependencies [a330f21]
- Updated dependencies [7985c0e]
- Updated dependencies [690051a]
- Updated dependencies [b29c1b5]
- Updated dependencies [71c9ea8]
- Updated dependencies [a0cfddf]
- Updated dependencies [6e1eabc]
- Updated dependencies [6e1eabc]
- Updated dependencies [97abf23]
- Updated dependencies [06adf72]
- Updated dependencies [c9e1e27]
- Updated dependencies [3baffa4]
- Updated dependencies [bee2a8d]
- Updated dependencies [691626e]
- Updated dependencies [f0236d6]
- Updated dependencies [4de1754]
- Updated dependencies [356ee6b]
- Updated dependencies [5e5440a]
- Updated dependencies [833ede6]
- Updated dependencies [2b80b1c]
- Updated dependencies [f3328b8]
- Updated dependencies [abf3eaf]
- Updated dependencies [b346254]
- Updated dependencies [30b40b5]
- Updated dependencies [df82527]
- Updated dependencies [26d9acd]
- Updated dependencies [346835b]
- Updated dependencies [cdda202]
- Updated dependencies [c193288]
- Updated dependencies [f94e33b]
- Updated dependencies [1b087cb]
- Updated dependencies [13e9c2e]
- Updated dependencies [484efdc]
- Updated dependencies [09fbbb4]
- Updated dependencies [9cd7fb4]
- Updated dependencies [373d169]
- Updated dependencies [aba901e]
- Updated dependencies [cca4e1b]
- Updated dependencies [6d46564]
- Updated dependencies [48ec7b7]
- Updated dependencies [04a8af5]
- Updated dependencies [4f3bad3]
- Updated dependencies [36c02f3]
- Updated dependencies [4bfbd4f]
- Updated dependencies [fe8fa63]
- Updated dependencies [f1aa9e1]
- Updated dependencies [39d2790]
- Updated dependencies [76e2c16]
- Updated dependencies [9d0c3b1]
- Updated dependencies [05aaf5b]
- Updated dependencies [49651db]
- Updated dependencies [9f118e3]
- Updated dependencies [1764394]
- Updated dependencies [9ccf207]
- Updated dependencies [ed1c6ab]
- Updated dependencies [f3f5de7]
- Updated dependencies [7e351d6]
- Updated dependencies [4fb2c3f]
- Updated dependencies [4ddd970]
- Updated dependencies [bdfce39]
- Updated dependencies [b259cf4]
- Updated dependencies [69ebdf4]
- Updated dependencies [34ed71f]
- Updated dependencies [06e9b38]
- Updated dependencies [47813e7]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [3c63025]
- Updated dependencies [2071ff7]
- Updated dependencies [f06144c]
- Updated dependencies [7677c3d]
- Updated dependencies [ad83ec8]
- Updated dependencies [87648e4]
- Updated dependencies [ae0146a]
- Updated dependencies [9259e31]
- Updated dependencies [e2d3cda]
- Updated dependencies [51e28af]
- Updated dependencies [a107245]
- Updated dependencies [7f08c95]
- Updated dependencies [257c586]
- Updated dependencies [f3e546f]
- Updated dependencies [7340865]
- Updated dependencies [03ca649]
- Updated dependencies [986d80f]
- Updated dependencies [439c435]
- Updated dependencies [afd054a]
- Updated dependencies [9258526]
- Updated dependencies [06772ad]
- Updated dependencies [06772ad]
- Updated dependencies [63397f2]
- Updated dependencies [19592d9]
- Updated dependencies [db89f15]
- Updated dependencies [e3170b6]
- Updated dependencies [711cc95]
- Updated dependencies [bef3d75]
- Updated dependencies [3f63990]
- Updated dependencies [ed5a9d9]
- Updated dependencies [e56adaa]
- Updated dependencies [76131cb]
- Updated dependencies [84f7050]
- Updated dependencies [1769baa]
- Updated dependencies [8109259]
- Updated dependencies [dbd2a72]
- Updated dependencies [6a25861]
- Updated dependencies [31a2a2f]
- Updated dependencies [0fe4bda]
- Updated dependencies [b1929ae]
- Updated dependencies [fedb4f9]
- Updated dependencies [e1bf87d]
- Updated dependencies [3bcef0c]
- Updated dependencies [faa0284]
- Updated dependencies [2de1f8c]
- Updated dependencies [3a4da7f]
- Updated dependencies [d58ee06]
- Updated dependencies [bd9aef0]
- Updated dependencies [660a027]
- Updated dependencies [94d162d]
- Updated dependencies [2664f99]
- Updated dependencies [522edd7]
- Updated dependencies [bf0e6c7]
- Updated dependencies [a2e9909]
- Updated dependencies [dd90579]
- Updated dependencies [5f748e0]
- Updated dependencies [03d5beb]
- Updated dependencies [42d6f6c]
- Updated dependencies [d16ef7f]
- Updated dependencies [715fd54]
- Updated dependencies [b0dfead]
- Updated dependencies [f3b2880]
- Updated dependencies [eb3852e]
- Updated dependencies [ba05ebc]
- Updated dependencies [430ffc6]
- Updated dependencies [8a87d65]
- Updated dependencies [c75b9b3]
- Updated dependencies [dba851b]
- Updated dependencies [12715e0]
- Updated dependencies [2f47363]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [5855bcb]
- Updated dependencies [7183b23]
- Updated dependencies [59dc058]
- Updated dependencies [e1c0732]
- Updated dependencies [2d9b391]
- Updated dependencies [66671b3]
- Updated dependencies [cc1b667]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [bbf3c4f]
- Updated dependencies [f64af0e]
- Updated dependencies [5855bcb]
- Updated dependencies [fc36f80]
- Updated dependencies [ea4a417]
- Updated dependencies [116dc39]
- Updated dependencies [89c2a72]
- Updated dependencies [dd17172]
- Updated dependencies [5a6ed70]
- Updated dependencies [3a7a107]
- Updated dependencies [2e833ea]
- Updated dependencies [4aec249]
- Updated dependencies [1edba2b]
- Updated dependencies [c0691a3]
- Updated dependencies [ccd69c6]
- Updated dependencies [4e6783a]
- Updated dependencies [4776375]
- Updated dependencies [c4a6968]
- Updated dependencies [35b6e32]
- Updated dependencies [150c07a]
- Updated dependencies [150c07a]
- Updated dependencies [9eeda8b]
- Updated dependencies [fe7bbd5]
- Updated dependencies [91a7794]
- Updated dependencies [ba260f9]
- Updated dependencies [6fa569f]
- Updated dependencies [1f12425]
- Updated dependencies [452d863]
- Updated dependencies [fac8426]
- Updated dependencies [af6af1d]
- Updated dependencies [e16feba]
- Updated dependencies [e1fec2f]
- Updated dependencies [280658c]
- Updated dependencies [a356a62]
- Updated dependencies [1c0f492]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [279f6ab]
- Updated dependencies [72a45ff]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [352bf28]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [64b1eff]
- Updated dependencies [42bfd37]
- Updated dependencies [8e28a3d]
- Updated dependencies [fc57a09]
- Updated dependencies [9c9a951]
- Updated dependencies [a9cb52f]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [7aaecfc]
- Updated dependencies [09c5357]
- Updated dependencies [d921b66]
- Updated dependencies [15b61ea]
- Updated dependencies [6ac470b]
- Updated dependencies [888d68b]
- Updated dependencies [ea5fb2c]
- Updated dependencies [2e1bdf4]
- Updated dependencies [34c975f]
- Updated dependencies [20ad0f4]
- Updated dependencies [2e1bdf4]
- Updated dependencies [20ad0f4]
- Updated dependencies [7890516]
- Updated dependencies [2e1bdf4]
- Updated dependencies [b736596]
- Updated dependencies [2e1bdf4]
- Updated dependencies [0bbc3ab]
- Updated dependencies [5c8e300]
- Updated dependencies [74097b7]
- Updated dependencies [e348298]
- Updated dependencies [fca1ef6]
- Updated dependencies [e9b419a]
- Updated dependencies [807627b]
- Updated dependencies [9fc597e]
- Updated dependencies [8cdf53b]
- Updated dependencies [95793e7]
- Updated dependencies [be6893a]
- Updated dependencies [ba1cf99]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [243a007]
- Updated dependencies [3973fd7]
- Updated dependencies [c5c76dd]
- Updated dependencies [093b3c0]
- Updated dependencies [2a8d1e7]
- Updated dependencies [2cb98b8]
- Updated dependencies [b1129b8]
- Updated dependencies [aeebe62]
- Updated dependencies [138828c]
- Updated dependencies [b0bf962]
- Updated dependencies [0caef9f]
- Updated dependencies [0e5217a]
- Updated dependencies [566c85d]
- Updated dependencies [150089a]
- Updated dependencies [7615d58]
- Updated dependencies [b6a597a]
- Updated dependencies [3999f17]
- Updated dependencies [e883100]
- Updated dependencies [1d47ef7]
- Updated dependencies [f2adf53]
- Updated dependencies [fe2bdbc]
- Updated dependencies [8e99083]
- Updated dependencies [d8c7eaf]
- Updated dependencies [fe1d140]
- Updated dependencies [07d7525]
- Updated dependencies [36139b4]
- Updated dependencies [83e2f66]
- Updated dependencies [c2bdd08]
- Updated dependencies [9f09179]
- Updated dependencies [9e75cd0]
- Updated dependencies [63e9b90]
- Updated dependencies [63d92a9]
- Updated dependencies [f25cff4]
- Updated dependencies [4c36e2c]
- Updated dependencies [7e019d2]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [ab4415d]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [f41abaa]
- Updated dependencies [290a71a]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [1c7c242]
- Updated dependencies [36e6a79]
- Updated dependencies [eca0ef3]
- Updated dependencies [32db8cc]
- Updated dependencies [eca0ef3]
- Updated dependencies [6ed87e1]
- Updated dependencies [4ca3c1d]
- Updated dependencies [a848396]
- Updated dependencies [7aa7bf3]
- Updated dependencies [5f4f934]
- Updated dependencies [31fc236]
- Updated dependencies [00556e4]
- Updated dependencies [45edc9c]
- Updated dependencies [6ed87e1]
- Updated dependencies [64141b1]
- Updated dependencies [31ba52e]
- Updated dependencies [da59512]
- Updated dependencies [3da3bea]
- Updated dependencies [198ebe0]
- Updated dependencies [fe83c8b]
- Updated dependencies [3091697]
- Updated dependencies [3beaf1a]
- Updated dependencies [76886ea]
- Updated dependencies [b9c3143]
- Updated dependencies [5442e80]
- Updated dependencies [7b4dd58]
- Updated dependencies [46dfacc]
- Updated dependencies [f904ab1]
- Updated dependencies [be88ae0]
- Updated dependencies [5702f86]
- Updated dependencies [6c51d35]
- Updated dependencies [e691582]
- Updated dependencies [57edf5b]
- Updated dependencies [3d212e7]
- Updated dependencies [db18382]
- Updated dependencies [f15ef23]
- Updated dependencies [4cfe641]
- Updated dependencies [2f2dfef]
- Updated dependencies [317c5a3]
- Updated dependencies [81851f3]
- Updated dependencies [c576765]
- Updated dependencies [d569941]
- Updated dependencies [2d08c65]
- Updated dependencies [d472122]
- Updated dependencies [34d2ed3]
- Updated dependencies [fea6083]
- Updated dependencies [f06631c]
- Updated dependencies [1405335]
- Updated dependencies [e28d547]
- Updated dependencies [e28d547]
- Updated dependencies [8fc6ed9]
- Updated dependencies [8d803e8]
- Updated dependencies [eb77a8e]
- Updated dependencies [aebfad7]
- Updated dependencies [1d86910]
- Updated dependencies [8d803e8]
- Updated dependencies [aacc0b5]
- Updated dependencies [8d803e8]
- Updated dependencies [34a3d4f]
- Updated dependencies [8d803e8]
- Updated dependencies [1d070db]
- Updated dependencies [919ef35]
- Updated dependencies [998efdf]
- Updated dependencies [4a25339]
- Updated dependencies [311eef2]
- Updated dependencies [3b20bd6]
- Updated dependencies [709cb48]
- Updated dependencies [59d2a1d]
- Updated dependencies [2746743]
- Updated dependencies [91055b6]
- Updated dependencies [26341fa]
- Updated dependencies [cad98c3]
- Updated dependencies [cb7ad80]
- Updated dependencies [801204f]
- Updated dependencies [48ccdb1]
- Updated dependencies [e285ec7]
- Updated dependencies [61f2528]
- Updated dependencies [b7ea457]
- Updated dependencies [8b6bba6]
- Updated dependencies [8e3527b]
- Updated dependencies [a76c483]
- Updated dependencies [18b1cb6]
- Updated dependencies [8098bd1]
- Updated dependencies [23c85f6]
- Updated dependencies [68701aa]
- Updated dependencies [577704c]
- Updated dependencies [85891f4]
- Updated dependencies [9fa3600]
- Updated dependencies [70b51b4]
- Updated dependencies [79a0def]
- Updated dependencies [241cbf4]
- Updated dependencies [b22955a]
- Updated dependencies [8387b47]
- Updated dependencies [b2333f8]
- Updated dependencies [1d267a8]
- Updated dependencies [6415227]
- Updated dependencies [f3369ab]
- Updated dependencies [8d7f1f8]
- Updated dependencies [3452541]
- Updated dependencies [f3369ab]
- Updated dependencies [a741c01]
- Updated dependencies [1cd9e8e]
- Updated dependencies [fafaa80]
- Updated dependencies [32311f6]
- Updated dependencies [1a4ceaf]
- Updated dependencies [a10bdb9]
- Updated dependencies [fafe457]
- Updated dependencies [865e971]
- Updated dependencies [44f995d]
- Updated dependencies [816388d]
- Updated dependencies [57af500]
- Updated dependencies [9f2af3d]
- Updated dependencies [f7788ac]
- Updated dependencies [18d337f]
- Updated dependencies [475f423]
- Updated dependencies [d225f9f]
- Updated dependencies [e55fc41]
- Updated dependencies [8074684]
- Updated dependencies [a2f3c59]
- Updated dependencies [2709c5b]
- Updated dependencies [a1462fc]
- Updated dependencies [34f0286]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [ab9eae6]
- Updated dependencies [c135dc7]
- Updated dependencies [3b0d769]
- Updated dependencies [b940cc7]
- Updated dependencies [3d3edb8]
- Updated dependencies [7744250]
- Updated dependencies [d89a3d1]
- Updated dependencies [f7accd2]
- Updated dependencies [3d3edb8]
- Updated dependencies [a30fffd]
- Updated dependencies [e886470]
- Updated dependencies [e886470]
- Updated dependencies [d12920d]
- Updated dependencies [ec933af]
- Updated dependencies [b65b4ac]
- Updated dependencies [90a0780]
- Updated dependencies [ad5473e]
- Updated dependencies [fb4091b]
- Updated dependencies [fcdb1fd]
- Updated dependencies [dcbb85b]
- Updated dependencies [91016ed]
- Updated dependencies [32f8ebb]
- Updated dependencies [86f1d48]
- Updated dependencies [13673c3]
- Updated dependencies [b51140d]
- Updated dependencies [67e79b1]
- Updated dependencies [f99789c]
- Updated dependencies [1ddac59]
- Updated dependencies [ec6e979]
- Updated dependencies [37e0fec]
- Updated dependencies [b0115cb]
- Updated dependencies [d4a7cf3]
- Updated dependencies [13cd957]
- Updated dependencies [0c0ed8e]
- Updated dependencies [fb843a6]
- Updated dependencies [77d3208]
- Updated dependencies [7d1e130]
- Updated dependencies [583ef61]
- Updated dependencies [aab42f7]
- Updated dependencies [dc3859d]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [68bfe52]
- Updated dependencies [0e44845]
- Updated dependencies [9d663b9]
- Updated dependencies [26f8259]
- Updated dependencies [68efa74]
- Updated dependencies [f7e1f23]
- Updated dependencies [6286a4b]
- Updated dependencies [e96fec8]
- Updated dependencies [c1ae300]
- Updated dependencies [b9108ff]
- Updated dependencies [ee8b84b]
- Updated dependencies [d0d0d60]
- Updated dependencies [a54d1a2]
- Updated dependencies [4d7bb30]
- Updated dependencies [d0d0d60]
- Updated dependencies [d0d0d60]
- Updated dependencies [4e22380]
- Updated dependencies [a34b020]
- Updated dependencies [d978050]
- Updated dependencies [b609d5d]
- Updated dependencies [c31eb8e]
- Updated dependencies [e4dd209]
- Updated dependencies [c7bc205]
- Updated dependencies [94ae89b]
- Updated dependencies [d29661c]
- Updated dependencies [15acb02]
- Updated dependencies [a6fed08]
- Updated dependencies [e963b0c]
- Updated dependencies [e963b0c]
- Updated dependencies [a785cf3]
- Updated dependencies [446e7e6]
- Updated dependencies [6911948]
- Updated dependencies [17bbaae]
- Updated dependencies [099ab7e]
- Updated dependencies [469e3a3]
- Updated dependencies [c198fa3]
- Updated dependencies [f4d11b1]
- Updated dependencies [afcf645]
- Updated dependencies [9aaf6f1]
- Updated dependencies [9084747]
- Updated dependencies [124b74f]
- Updated dependencies [ec06b8f]
- Updated dependencies [23c8ec1]
- Updated dependencies [bb4ac34]
- Updated dependencies [9c1e57d]
- Updated dependencies [5397eed]
- Updated dependencies [2c91d39]
- Updated dependencies [711a3dd]
- Updated dependencies [3539c28]
- Updated dependencies [29c5220]
- Updated dependencies [e524a09]
- Updated dependencies [378db2d]
- Updated dependencies [34be5e9]
- Updated dependencies [5dd4229]
- Updated dependencies [82c4a6e]
- Updated dependencies [ac85b8a]
- Updated dependencies [a54361b]
- Updated dependencies [e76b71b]
- Updated dependencies [0a4a1a1]
- Updated dependencies [8322259]
- Updated dependencies [d118a8a]
- Updated dependencies [673a617]
- Updated dependencies [c337e60]
- Updated dependencies [8c917fd]
- Updated dependencies [8466b4a]
- Updated dependencies [67ef941]
- Updated dependencies [c429751]
- Updated dependencies [2024225]
- Updated dependencies [9df77fc]
- Updated dependencies [c51f7f7]
- Updated dependencies [6797283]
- Updated dependencies [b44d7f2]
- Updated dependencies [7dfbc56]
- Updated dependencies [3687f34]
- Updated dependencies [9324515]
- Updated dependencies [8ddae34]
- Updated dependencies [4526714]
- Updated dependencies [47d6c8d]
- Updated dependencies [762e90f]
- Updated dependencies [b332bc0]
- Updated dependencies [7e2a7c9]
- Updated dependencies [27ca0cf]
- Updated dependencies [7efe4b8]
- Updated dependencies [84d0a31]
- Updated dependencies [84d0a31]
- Updated dependencies [3201910]
- Updated dependencies [a0c6c51]
- Updated dependencies [083a89c]
- Updated dependencies [f7ecbdc]
- Updated dependencies [1f3a9b7]
- Updated dependencies [f7ecbdc]
- Updated dependencies [6e7d7c7]
- Updated dependencies [8210d1c]
- Updated dependencies [e87ba13]
- Updated dependencies [662ccea]
- Updated dependencies [9172db6]
- Updated dependencies [f0e0c67]
- Updated dependencies [a0c6c51]
- Updated dependencies [c0b2599]
- Updated dependencies [87e3f78]
- Updated dependencies [94f4a56]
- Updated dependencies [083a89c]
- Updated dependencies [3201910]
- Updated dependencies [8e2970c]
- Updated dependencies [65656fe]
- Updated dependencies [65656fe]
- Updated dependencies [bfa4453]
- Updated dependencies [a821104]
- Updated dependencies [d0468a5]
- Updated dependencies [d52f2a3]
- Updated dependencies [eff7169]
- Updated dependencies [1ca7274]
- Updated dependencies [eff7169]
- Updated dependencies [914c624]
- Updated dependencies [eccecda]
- Updated dependencies [7a2a159]
- Updated dependencies [7d7a4c0]
- Updated dependencies [bd3d0c5]
- Updated dependencies [ec78172]
- Updated dependencies [e1de3bb]
- Updated dependencies [373be76]
- Updated dependencies [ed6db69]
- Updated dependencies [2d1d69c]
- Updated dependencies [34034be]
- Updated dependencies [0732adb]
- Updated dependencies [7636f69]
- Updated dependencies [fdf9bf0]
- Updated dependencies [04493d2]
- Updated dependencies [8c64aa9]
- Updated dependencies [6314f2e]
- Updated dependencies [2afbe49]
- Updated dependencies [d94359d]
- Updated dependencies [d653ba1]
- Updated dependencies [e1ae5cc]
- Updated dependencies [451ae80]
- Updated dependencies [196a677]
- Updated dependencies [196a677]
- Updated dependencies [6415095]
- Updated dependencies [0de5903]
- Updated dependencies [68af064]
- Updated dependencies [04f12a4]
- Updated dependencies [fb38dfd]
- Updated dependencies [52c02bc]
- Updated dependencies [28e3e6b]
- Updated dependencies [c230d03]
- Updated dependencies [6259627]
- Updated dependencies [1a8174d]
- Updated dependencies [65cc38f]
- Updated dependencies [e60bdc2]
- Updated dependencies [ca583f3]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [67428c7]
- Updated dependencies [db569e8]
- Updated dependencies [a2205cb]
- Updated dependencies [2869b03]
- Updated dependencies [9c7cbf0]
- Updated dependencies [498a0aa]
- Updated dependencies [3687f34]
- Updated dependencies [efb56ef]
- Updated dependencies [18ad12d]
- Updated dependencies [215a7b5]
- Updated dependencies [58be1d6]
- Updated dependencies [96c2df2]
- Updated dependencies [2d9b391]
- Updated dependencies [f6184e0]
- Updated dependencies [1712039]
- Updated dependencies [b403047]
- Updated dependencies [3de6d45]
- Updated dependencies [cf9af86]
- Updated dependencies [2a184a7]
- Updated dependencies [4531393]
- Updated dependencies [2c15b71]
- Updated dependencies [65e2fd0]
- Updated dependencies [02614ac]
- Updated dependencies [48a52dd]
- Updated dependencies [fba4895]
- Updated dependencies [f9d1cf2]
- Updated dependencies [3d1009d]
- Updated dependencies [60baef2]
- Updated dependencies [f5de4b6]
- Updated dependencies [468da7c]
- Updated dependencies [aeff3af]
- Updated dependencies [4d081c6]
- Updated dependencies [19c6df6]
- Updated dependencies [f1362e2]
- Updated dependencies [0e88d3b]
- Updated dependencies [12579ce]
- Updated dependencies [889ebc8]
- Updated dependencies [f1362e2]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [115db86]
- Updated dependencies [115db86]
- Updated dependencies [115db86]
- Updated dependencies [d1274f2]
- Updated dependencies [115db86]
- Updated dependencies [2eac252]
- Updated dependencies [7d42728]
- Updated dependencies [115db86]
- Updated dependencies [8e2970c]
- Updated dependencies [b3b10f0]
- Updated dependencies [d813eee]
- Updated dependencies [fe38ed1]
- Updated dependencies [5bbf26c]
- Updated dependencies [5cbbf01]
- Updated dependencies [46a1b48]
- Updated dependencies [968e030]
- Updated dependencies [9d6399f]
- Updated dependencies [d1dc4fb]
- Updated dependencies [3cc8485]
- Updated dependencies [fec2de5]
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [5b9392c]
- Updated dependencies [e7ed81c]
- Updated dependencies [884adb4]
- Updated dependencies [7413d5a]
- Updated dependencies [af3ffbc]
- Updated dependencies [83c3026]
- Updated dependencies [22807a1]
- Updated dependencies [5b5bb70]
- Updated dependencies [2b71b1a]
- Updated dependencies [eeaebeb]
- Updated dependencies [b841367]
- Updated dependencies [9c8b2c8]
- Updated dependencies [a5bff4a]
- Updated dependencies [7fa88c9]
- Updated dependencies [8e274b8]
- Updated dependencies [cd96528]
- Updated dependencies [01ab777]
- Updated dependencies [300a74a]
- Updated dependencies [52b5884]
- Updated dependencies [300a74a]
- Updated dependencies [e7bde2f]
- Updated dependencies [d35ead7]
- Updated dependencies [324c853]
- Updated dependencies [4a3f65d]
- Updated dependencies [c179bb1]
- Updated dependencies [18b4be3]
- Updated dependencies [f54d558]
- Updated dependencies [1d6346d]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [36d71f0]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [50fa287]
- Updated dependencies [c2ec2a0]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [d819693]
- Updated dependencies [97eb15e]
- Updated dependencies [a7b61a2]
- Updated dependencies [a7b61a2]
- Updated dependencies [413aef2]
- Updated dependencies [028928e]
- Updated dependencies [8c17d53]
- Updated dependencies [36d62f8]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [8224a4a]
- Updated dependencies [c9842f1]
- Updated dependencies [39f28e8]
- Updated dependencies [c8cc1da]
- Updated dependencies [5db16af]
- Updated dependencies [ef771f1]
- Updated dependencies [e8d03ed]
- Updated dependencies [91ed314]
- Updated dependencies [ec36391]
- Updated dependencies [100f041]
- Updated dependencies [3fefd5a]
- Updated dependencies [100f041]
- Updated dependencies [ec36391]
- Updated dependencies [60e0445]
- Updated dependencies [2de1f8c]
- Updated dependencies [68af064]
- Updated dependencies [69ce6a3]
- Updated dependencies [a2a53ee]
- Updated dependencies [9ce386e]
- Updated dependencies [28c0879]
- Updated dependencies [2de1f8c]
- Updated dependencies [a6b68f2]
- Updated dependencies [a50281b]
- Updated dependencies [5a55c53]
- Updated dependencies [b45faba]
- Updated dependencies [43aa673]
- Updated dependencies [d037e05]
- Updated dependencies [0472055]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [0750caf]
- Updated dependencies [55a7833]
- Updated dependencies [5403fec]
- Updated dependencies [aaeefb2]
- Updated dependencies [0760628]
- Updated dependencies [7e6c9d3]
- Updated dependencies [b2ac409]
- Updated dependencies [423212d]
- Updated dependencies [9907122]
- Updated dependencies [eba19a9]
- Updated dependencies [7a89e7c]
- Updated dependencies [8466b4a]
- Updated dependencies [ec447bb]
- Updated dependencies [c91fc30]
- Updated dependencies [72f5778]
- Updated dependencies [d0e93de]
- Updated dependencies [5cb0c37]
- Updated dependencies [bc2c543]
- Updated dependencies [816f139]
- Updated dependencies [c38fe9f]
- Updated dependencies [b3a99c5]
- Updated dependencies [d8b9fbd]
- Updated dependencies [93e54b8]
- Updated dependencies [31cc3ed]
- Updated dependencies [559832b]
- Updated dependencies [7a89d33]
- Updated dependencies [9a0f9f5]
- Updated dependencies [f00693b]
- Updated dependencies [7032e87]
- Updated dependencies [da7f28d]
- Updated dependencies [5fe275b]
- Updated dependencies [b6f79b9]
- Updated dependencies [448936c]
- Updated dependencies [a7138a3]
- Updated dependencies [9c64ba1]
- Updated dependencies [6a16ff7]
- Updated dependencies [28cf904]
- Updated dependencies [6f60f27]
- Updated dependencies [ceafadf]
- Updated dependencies [b859989]
- Updated dependencies [1d4c591]
- Updated dependencies [22ae261]
- Updated dependencies [e0442f9]
- Updated dependencies [8199441]
- Updated dependencies [7043d95]
- Updated dependencies [dcb8e73]
- Updated dependencies [f7f83ed]
- Updated dependencies [83c813c]
- Updated dependencies [2047256]
- Updated dependencies [e315ad7]
- Updated dependencies [d05fc2e]
- Updated dependencies [6cc9adf]
- Updated dependencies [5b37029]
- Updated dependencies [59d65b8]
- Updated dependencies [6b22a97]
- Updated dependencies [e7c1475]
- Updated dependencies [4020ef0]
- Updated dependencies [98f566f]
- Updated dependencies [e78bc09]
- Updated dependencies [2f41a72]
- Updated dependencies [e245e8c]
- Updated dependencies [d7c9dcd]
- Updated dependencies [88f93fa]
- Updated dependencies [69c09b7]
- Updated dependencies [02a2376]
- Updated dependencies [104d5e9]
- Updated dependencies [5b1f4b4]
- Updated dependencies [dbc4b2e]
- Updated dependencies [80fcc86]
- Updated dependencies [b5c0034]
- Updated dependencies [78f5094]
- Updated dependencies [4767214]
- Updated dependencies [2e40a39]
- Updated dependencies [42781b6]
- Updated dependencies [5fc12ae]
- Updated dependencies [bad773c]
- Updated dependencies [0dbfda2]
- Updated dependencies [1bee2a8]
- Updated dependencies [e74e060]
- Updated dependencies [ebff051]
- Updated dependencies [724529e]
- Updated dependencies [ee76792]
- Updated dependencies [528eb65]
- Updated dependencies [459917e]
- Updated dependencies [fcdd932]
- Updated dependencies [133c8ae]
- Updated dependencies [a6f504a]
- Updated dependencies [f75201f]
- Updated dependencies [b13b028]
- Updated dependencies [4b6cde3]
- Updated dependencies [24c5451]
- Updated dependencies [2ed7a07]
- Updated dependencies [cc51145]
- Updated dependencies [3276981]
- Updated dependencies [4a7de56]
- Updated dependencies [d385601]
- Updated dependencies [9eb82d9]
- Updated dependencies [b7d8fc7]
- Updated dependencies [0f21cb0]
- Updated dependencies [9115d35]
- Updated dependencies [6e1ed1e]
- Updated dependencies [12602ac]
- Updated dependencies [99e248e]
- Updated dependencies [25a9317]
- Updated dependencies [47357a4]
- Updated dependencies [084e5d4]
- Updated dependencies [b5d0371]
- Updated dependencies [aa991ac]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [e20af40]
- Updated dependencies [8a58dcd]
- Updated dependencies [e47d83a]
- Updated dependencies [21ec5dc]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [fead99f]
- Updated dependencies [a463da7]
- Updated dependencies [e212dfd]
- Updated dependencies [c165f68]
- Updated dependencies [94cee00]
- Updated dependencies [e83a409]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [b488045]
- Updated dependencies [675ad6e]
- Updated dependencies [33cce02]
- Updated dependencies [6ba27c8]
- Updated dependencies [398c296]
- Updated dependencies [4655dce]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [6f778ef]
- Updated dependencies [c92a311]
- Updated dependencies [1d920bc]
- Updated dependencies [de3542d]
- Updated dependencies [ca5c93a]
- Updated dependencies [f4f4040]
- Updated dependencies [1eae5ad]
- Updated dependencies [73c0571]
- Updated dependencies [a7d6443]
- Updated dependencies [8c64aa9]
- Updated dependencies [9813e6b]
- Updated dependencies [5bd5b97]
- Updated dependencies [2a1082d]
- Updated dependencies [e9d6588]
- Updated dependencies [92dcc39]
- Updated dependencies [3b0f654]
- Updated dependencies [b37ce1a]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [1ae6367]
- Updated dependencies [fae727c]
- Updated dependencies [69785dc]
- Updated dependencies [b8a10b7]
- Updated dependencies [a49dc43]
- Updated dependencies [4ba7425]
- Updated dependencies [e65570e]
- Updated dependencies [690cade]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [68fc045]
- Updated dependencies [2826a9e]
- Updated dependencies [2826a9e]
- Updated dependencies [1d250da]
- Updated dependencies [b16c3e1]
- Updated dependencies [9d33d66]
- Updated dependencies [4af8a41]
- Updated dependencies [67f039f]
- Updated dependencies [9dcf36f]
- Updated dependencies [638dcb0]
- Updated dependencies [4af8a41]
- Updated dependencies [375e578]
- Updated dependencies [c6605d7]
- Updated dependencies [4e631e7]
- Updated dependencies [f01809e]
- Updated dependencies [638dcb0]
- Updated dependencies [f771b37]
- Updated dependencies [4afc556]
- Updated dependencies [681d7b2]
- Updated dependencies [ad496e5]
- Updated dependencies [0bf436f]
- Updated dependencies [912003a]
- Updated dependencies [eed4fe7]
- Updated dependencies [6926c49]
- Updated dependencies [8c08954]
- Updated dependencies [b200219]
- Updated dependencies [94bed61]
- Updated dependencies [0b4b704]
- Updated dependencies [4af8a41]
- Updated dependencies [dd7cec5]
- Updated dependencies [a14c79f]
- Updated dependencies [5c9378e]
- Updated dependencies [4af8a41]
- Updated dependencies [4af8a41]
- Updated dependencies [b764e17]
- Updated dependencies [d5eb75f]
- Updated dependencies [fe7e3cb]
- Updated dependencies [e8a3239]
- Updated dependencies [4af8a41]
- Updated dependencies [4af8a41]
- Updated dependencies [4af8a41]
- Updated dependencies [4e631e7]
- Updated dependencies [5117871]
- Updated dependencies [2a75d7b]
- Updated dependencies [d29fb5f]
- Updated dependencies [4af8a41]
- Updated dependencies [cd2b3c0]
- Updated dependencies [92de610]
- Updated dependencies [da99fd9]
- Updated dependencies [7dc39e7]
- Updated dependencies [f34752c]
- Updated dependencies [b04418e]
- Updated dependencies [bbfe2fc]
- Updated dependencies [102a17e]
- Updated dependencies [5abdf31]
- Updated dependencies [06adf72]
- Updated dependencies [115e03f]
- Updated dependencies [c571784]
- Updated dependencies [613c6cc]
- Updated dependencies [613c6cc]
- Updated dependencies [a6aeb1f]
- Updated dependencies [c95d948]
- Updated dependencies [245d2b2]
- Updated dependencies [c571784]
- Updated dependencies [1a5f5de]
- Updated dependencies [a42186a]
- Updated dependencies [2ff43ac]
- Updated dependencies [63de226]
- Updated dependencies [7aacd24]
- Updated dependencies [14ed520]
- Updated dependencies [2585044]
- Updated dependencies [d9988e1]
- Updated dependencies [99abd16]
- Updated dependencies [dc4bf36]
- Updated dependencies [985a9d3]
- Updated dependencies [83dcc78]
- Updated dependencies [d8bbd06]
- Updated dependencies [3c96ddd]
- Updated dependencies [cf09749]
- Updated dependencies [9d6c510]
- Updated dependencies [32fa845]
- Updated dependencies [b0312b4]
- Updated dependencies [487eea7]
- Updated dependencies [3bb708c]
- Updated dependencies [7bbfee4]
- Updated dependencies [9907122]
- Updated dependencies [9f7c1e9]
- Updated dependencies [4cae1e4]
- Updated dependencies [ef91194]
- Updated dependencies [af1294b]
- Updated dependencies [dd17172]
- Updated dependencies [e0c9d1d]
- Updated dependencies [5bafe8a]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [93288d6]
- Updated dependencies [c6f2d39]
- Updated dependencies [4e700d2]
- Updated dependencies [d7f4ebd]
- Updated dependencies [ab02858]
- Updated dependencies [aa2d584]
- Updated dependencies [e811dfe]
- Updated dependencies [b3ed4ef]
- Updated dependencies [8067449]
- Updated dependencies [9b5fa58]
- Updated dependencies [e2284f4]
- Updated dependencies [5aec88a]
- Updated dependencies [3380c01]
- Updated dependencies [68fc045]
- Updated dependencies [5df1c40]
- Updated dependencies [03ee301]
- Updated dependencies [d275861]
- Updated dependencies [2650658]
- Updated dependencies [188ddea]
- Updated dependencies [e9cc383]
- Updated dependencies [54619ab]
- Updated dependencies [9cdfd0b]
- Updated dependencies [22eea53]
- Updated dependencies [51c4e41]
- Updated dependencies [7a49c76]
- Updated dependencies [2b6af27]
- Updated dependencies [ef684e9]
- Updated dependencies [2b6af27]
- Updated dependencies [5b1150d]
- Updated dependencies [4e03d7c]
- Updated dependencies [2663bcf]
- Updated dependencies [786cd8f]
- Updated dependencies [9934102]
- Updated dependencies [c2ec8fd]
- Updated dependencies [7b55df5]
- Updated dependencies [a2dc5d1]
- Updated dependencies [d5d3e3f]
- Updated dependencies [121acbe]
- Updated dependencies [4177e96]
- Updated dependencies [8004e60]
- Updated dependencies [5a2097d]
- Updated dependencies [7c7d350]
- Updated dependencies [dd9359b]
- Updated dependencies [769f807]
- Updated dependencies [2996c33]
- Updated dependencies [47cccb4]
- Updated dependencies [8004e60]
- Updated dependencies [a76a632]
- Updated dependencies [69fd765]
- Updated dependencies [4009610]
- Updated dependencies [a300dc5]
- Updated dependencies [dbba793]
- Updated dependencies [085fca5]
- Updated dependencies [7ed9659]
- Updated dependencies [fe31692]
- Updated dependencies [1769baa]
- Updated dependencies [df80a47]
- Updated dependencies [605e816]
- Updated dependencies [242590b]
- Updated dependencies [5eeed64]
- Updated dependencies [2273217]
- Updated dependencies [2ec7846]
- Updated dependencies [7e7be98]
- Updated dependencies [c3231e3]
- Updated dependencies [f1a31e9]
- Updated dependencies [a725bbc]
- Updated dependencies [f46b9a1]
- Updated dependencies [882a157]
- Updated dependencies [ce2eb22]
- Updated dependencies [cee0202]
- Updated dependencies [1a3c3ab]
- Updated dependencies [a4dbbae]
- Updated dependencies [73dc93e]
- Updated dependencies [eb6aab2]
- Updated dependencies [90cce4a]
- Updated dependencies [0bd315e]
- Updated dependencies [caf119c]
- Updated dependencies [55053f9]
- Updated dependencies [99b792a]
- Updated dependencies [4d8fde3]
- Updated dependencies [bf9bc92]
- Updated dependencies [1c68158]
- Updated dependencies [886559a]
- Updated dependencies [faed744]
- Updated dependencies [897383e]
- Updated dependencies [b6a597a]
- Updated dependencies [967f70e]
- Updated dependencies [25aa636]
- Updated dependencies [4f8e84b]
- Updated dependencies [2a9686c]
- Updated dependencies [3999f17]
- Updated dependencies [c926fcc]
- Updated dependencies [7545bdd]
- Updated dependencies [dfb93af]
- Updated dependencies [828e4a8]
- Updated dependencies [e5a32c3]
- Updated dependencies [60129bf]
- Updated dependencies [1fd1e33]
- Updated dependencies [300a5dd]
- Updated dependencies [3e18794]
- Updated dependencies [3bec5a3]
- Updated dependencies [c78ef51]
- Updated dependencies [bb8349d]
- Updated dependencies [4645640]
- Updated dependencies [6baef1e]
- Updated dependencies [e587dbb]
- Updated dependencies [f158d03]
- Updated dependencies [3540ff5]
- Updated dependencies [d839555]
- Updated dependencies [6de0b1b]
- Updated dependencies [7615d58]
- Updated dependencies [8e5121b]
- Updated dependencies [9e36002]
- Updated dependencies [730f8d6]
- Updated dependencies [eb3b256]
- Updated dependencies [81cc6ec]
- Updated dependencies [3ac5327]
- Updated dependencies [a725bbc]
- Updated dependencies [d723079]
- Updated dependencies [90ebe52]
- Updated dependencies [b30de45]
- Updated dependencies [859db6c]
- Updated dependencies [2083702]
- Updated dependencies [42c4272]
- Updated dependencies [97bb8dc]
- Updated dependencies [cfdcc27]
- Updated dependencies [3a87847]
- Updated dependencies [b51c044]
- Updated dependencies [0dc563f]
- Updated dependencies [9233f02]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [018275c]
- Updated dependencies [34fdea2]
- Updated dependencies [29ef58f]
- Updated dependencies [7117895]
- Updated dependencies [0ad94fe]
- Updated dependencies [23a3383]
- Updated dependencies [e2c6710]
- Updated dependencies [9aeda6d]
- Updated dependencies [552796b]
- Updated dependencies [95700c5]
- Updated dependencies [82e446b]
- Updated dependencies [0975428]
- Updated dependencies [2d9b391]
- Updated dependencies [08d52d7]
- Updated dependencies [00f104d]
- Updated dependencies [2258027]
- Updated dependencies [c9d70b1]
- Updated dependencies [8294bbe]
- Updated dependencies [c904e59]
- Updated dependencies [cdff2ea]
- Updated dependencies [1cd384a]
- Updated dependencies [ebee34a]
- Updated dependencies [19d68d6]
- Updated dependencies [5e4004f]
- Updated dependencies [bdba010]
- Updated dependencies [bdba010]
- Updated dependencies [bdba010]
- Updated dependencies [53380f1]
- Updated dependencies [75fc08a]
- Updated dependencies [6cdac59]
- Updated dependencies [f7cd8c2]
- Updated dependencies [7d3da7f]
- Updated dependencies [2275081]
- Updated dependencies [5dfb000]
- Updated dependencies [3948fd9]
- Updated dependencies [e9f920e]
- Updated dependencies [242d89d]
- Updated dependencies [25dedaf]
- Updated dependencies [d0600f9]
- Updated dependencies [91016ed]
- Updated dependencies [3de55fc]
- Updated dependencies [1a2af10]
- Updated dependencies [b39769d]
- Updated dependencies [b39769d]
- Updated dependencies [ddbbc6c]
- Updated dependencies [53a50e8]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [69c0d83]
- Updated dependencies [aa97377]
- Updated dependencies [a13b296]
- Updated dependencies [dd8f9a0]
- Updated dependencies [9e33ab3]
- Updated dependencies [435e9be]
- Updated dependencies [15abc73]
- Updated dependencies [a36eacb]
- Updated dependencies [f3580d5]
- Updated dependencies [635fab5]
- Updated dependencies [29a43e4]
- Updated dependencies [f3580d5]
- Updated dependencies [435e9be]
- Updated dependencies [6315c8e]
- Updated dependencies [db8719d]
- Updated dependencies [316d2db]
- Updated dependencies [316d2db]
- Updated dependencies [7364ab0]
- Updated dependencies [f851c32]
- Updated dependencies [9cda601]
- Updated dependencies [890a9ce]
- Updated dependencies [6386aa4]
- Updated dependencies [91a7794]
- Updated dependencies [107f384]
- Updated dependencies [7f54f70]
- Updated dependencies [897da19]
- Updated dependencies [dc5b60e]
- Updated dependencies [2b3945f]
- Updated dependencies [b3ef6e6]
- Updated dependencies [5af3ebd]
- Updated dependencies [2354abf]
- Updated dependencies [6138ebb]
- Updated dependencies [1691d92]
- Updated dependencies [2e15f9e]
- Updated dependencies [4e41816]
- Updated dependencies [c89cf17]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [81c3e8c]
- Updated dependencies [ecbdeae]
- Updated dependencies [81c3e8c]
- Updated dependencies [b786ceb]
- Updated dependencies [f23162a]
- Updated dependencies [a94c7c6]
- Updated dependencies [b16f1ac]
- Updated dependencies [721708a]
- Updated dependencies [fb4ded0]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [1a16594]
- Updated dependencies [6c45542]
- Updated dependencies [a41cc5d]
- Updated dependencies [a12cd65]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [594d3ea]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [4ea81e1]
- Updated dependencies [54d4d2c]
- Updated dependencies [8d37c7e]
- Updated dependencies [e83408c]
- Updated dependencies [3dfd686]
- Updated dependencies [b97115d]
- Updated dependencies [3d12306]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [9c47bb6]
- Updated dependencies [1e8ec00]
- Updated dependencies [723caa5]
- Updated dependencies [1e8ec00]
- Updated dependencies [d660274]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [af5107d]
- Updated dependencies [cb82759]
- Updated dependencies [cb8e106]
- Updated dependencies [e8c3fb6]
- Updated dependencies [bdb82d1]
- Updated dependencies [c776ca6]
- Updated dependencies [01f463f]
- Updated dependencies [ff76640]
- Updated dependencies [0fa9e19]
- Updated dependencies [7b6884b]
- Updated dependencies [ebf5c71]
- Updated dependencies [23f84e7]
- Updated dependencies [f8ddac2]
- Updated dependencies [c0691a3]
- Updated dependencies [f8aacd4]
- Updated dependencies [4deaaa5]
- Updated dependencies [b892588]
- Updated dependencies [86f1474]
- Updated dependencies [4744b67]
- Updated dependencies [251a3d6]
- Updated dependencies [168689e]
- Updated dependencies [027523f]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [ce220be]
- Updated dependencies [210db8e]
- Updated dependencies [eaca6c2]
- Updated dependencies [8b50e76]
- Updated dependencies [f5e2b00]
- Updated dependencies [6c7fb1c]
- Updated dependencies [346fd10]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [92f7d3a]
- Updated dependencies [cf4e445]
- Updated dependencies [b16a0cd]
- Updated dependencies [63084a6]
- Updated dependencies [8a87d65]
- Updated dependencies [71368f9]
- Updated dependencies [b33dbce]
- Updated dependencies [86017db]
- Updated dependencies [7002258]
- Updated dependencies [f19d22b]
- Updated dependencies [cc55030]
- Updated dependencies [9af578f]
- Updated dependencies [9184474]
- Updated dependencies [8d4393f]
- Updated dependencies [2f93fdf]
- Updated dependencies [a9a2cd3]
- Updated dependencies [a4ef8eb]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [93a1c20]
- Updated dependencies [39c2acf]
- Updated dependencies [62072ec]
- Updated dependencies [aa6572e]
- Updated dependencies [29cfb29]
- Updated dependencies [2b528dd]
- Updated dependencies [0106266]
- Updated dependencies [23a2a7e]
- Updated dependencies [d090c03]
- Updated dependencies [2dfb385]
- Updated dependencies [cb7acd4]
- Updated dependencies [d076d54]
- Updated dependencies [d076d54]
- Updated dependencies [de981cb]
- Updated dependencies [d076d54]
- Updated dependencies [d41c4c1]
- Updated dependencies [2f5bc56]
- Updated dependencies [de981cb]
- Updated dependencies [17fd22d]
- Updated dependencies [30f662d]
- Updated dependencies [7a181ff]
- Updated dependencies [fb239e0]
- Updated dependencies [51f9995]
- Updated dependencies [35d7c1c]
- Updated dependencies [207ec06]
- Updated dependencies [b89f426]
- Updated dependencies [efbbdf7]
- Updated dependencies [08dd3f3]
- Updated dependencies [86f9cf2]
- Updated dependencies [b354456]
- Updated dependencies [5966e71]
- Updated dependencies [c82db21]
- Updated dependencies [63deb14]
- Updated dependencies [63deb14]
- Updated dependencies [f34752c]
- Updated dependencies [f7848eb]
- Updated dependencies [9672d52]
- Updated dependencies [2ce4ffe]
- Updated dependencies [5a3e6ef]
- Updated dependencies [6322a0c]
- Updated dependencies [c2dc6d4]
- Updated dependencies [2545710]
- Updated dependencies [4a6b3b4]
- Updated dependencies [e5f2a45]
- Updated dependencies [5efd718]
- Updated dependencies [19bb9c4]
- Updated dependencies [1c35337]
- Updated dependencies [0a25ca3]
- Updated dependencies [0147fce]
- Updated dependencies [713195b]
- Updated dependencies [e0468ef]
- Updated dependencies [f45b6f9]
- Updated dependencies [2434aa8]
- Updated dependencies [2434aa8]
- Updated dependencies [de500b5]
- Updated dependencies [ecf07b4]
- Updated dependencies [97715e0]
- Updated dependencies [189db8b]
- Updated dependencies [185de64]
- Updated dependencies [7ee813a]
- Updated dependencies [c4f4109]
- Updated dependencies [fead99f]
- Updated dependencies [46b4145]
- Updated dependencies [bd2dfdf]
- Updated dependencies [d855ae4]
- Updated dependencies [56938f0]
- Updated dependencies [c07152d]
- Updated dependencies [ad9fca4]
- Updated dependencies [e635102]
- Updated dependencies [464df0c]
- Updated dependencies [d1a1db8]
- Updated dependencies [a65b5de]
- Updated dependencies [1672e93]
- Updated dependencies [d79ba2f]
- Updated dependencies [3a50c17]
- Updated dependencies [8c42317]
- Updated dependencies [bcfcf1a]
- Updated dependencies [d0474b9]
- Updated dependencies [ee75f77]
- Updated dependencies [7eaeb27]
- Updated dependencies [c0e22dc]
- Updated dependencies [20ed1ed]
- Updated dependencies [32918d6]
- Updated dependencies [457fe08]
- Updated dependencies [37611c6]
- Updated dependencies [fec653d]
- Updated dependencies [9dda4e6]
- Updated dependencies [224b810]
- Updated dependencies [b82ed10]
- Updated dependencies [77b1cb6]
- Updated dependencies [ba69d7a]
- Updated dependencies [aa23550]
- Updated dependencies [3879545]
- Updated dependencies [c50e6dd]
- Updated dependencies [b7c23ea]
- Updated dependencies [ceab712]
- Updated dependencies [fd6d58a]
- Updated dependencies [7f9ec2e]
- Updated dependencies [578bcc3]
- Updated dependencies [f9750c5]
- Updated dependencies [a0073bc]
- Updated dependencies [05cd613]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [f5039b4]
- Updated dependencies [a41cc5d]
- Updated dependencies [3affb43]
- Updated dependencies [068921e]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [e2eb688]
- Updated dependencies [cb1d041]
- Updated dependencies [f8191a3]
- Updated dependencies [ed60de1]
- Updated dependencies [ed60de1]
- Updated dependencies [19d0920]
- Updated dependencies [fc85057]
- Updated dependencies [89127ff]
- Updated dependencies [df85dec]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [da9ed90]
- Updated dependencies [c8a7baf]
- Updated dependencies [aeb8e1e]
- Updated dependencies [1d6ba03]
- Updated dependencies [c4c15dc]
- Updated dependencies [39c59b7]
- Updated dependencies [8a2a494]
- Updated dependencies [ed8a80e]
- Updated dependencies [7db275f]
- Updated dependencies [25c65f0]
- Updated dependencies [93fcc94]
- Updated dependencies [357e8d7]
- Updated dependencies [69b57c0]
- Updated dependencies [a60d266]
- Updated dependencies [47d5cd8]
- Updated dependencies [5330101]
- Updated dependencies [d52f8e7]
- Updated dependencies [ac38920]
- Updated dependencies [5186e6c]
- Updated dependencies [afaeb50]
- Updated dependencies [1d86910]
- Updated dependencies [7ed9659]
- Updated dependencies [e974e91]
- Updated dependencies [77da655]
- Updated dependencies [33fe189]
- Updated dependencies [568f98b]
- Updated dependencies [55e4d4e]
- Updated dependencies [58a6562]
- Updated dependencies [b88ba60]
- Updated dependencies [eb8dfc6]
- Updated dependencies [c0555ee]
- Updated dependencies [9314f28]
- Updated dependencies [1f03ca0]
- Updated dependencies [63adffb]
- Updated dependencies [3bace4d]
- Updated dependencies [ae38258]
- Updated dependencies [4223ad5]
- Updated dependencies [cab96c3]
- Updated dependencies [319e930]
- Updated dependencies [5d46712]
- Updated dependencies [ba7b0c8]
- Updated dependencies [690cade]
- Updated dependencies [690cade]
- Updated dependencies [15ff04b]
- Updated dependencies [15ff04b]
- Updated dependencies [16e2ddb]
- Updated dependencies [1b0cc27]
- Updated dependencies [4558e76]
- Updated dependencies [13884fb]
- Updated dependencies [a690072]
- Updated dependencies [b39769d]
- Updated dependencies [6c76314]
- Updated dependencies [05e1e7d]
- Updated dependencies [126eaa7]
- Updated dependencies [d41d15d]
- Updated dependencies [5d13b9f]
- Updated dependencies [fe10851]
- Updated dependencies [1325949]
- Updated dependencies [422a5a1]
- Updated dependencies [f92f73b]
- Updated dependencies [3a64b08]
- Updated dependencies [e0b1fcb]
- Updated dependencies [d892ef9]
- Updated dependencies [bdd0fd3]
- Updated dependencies [1321cd4]
- Updated dependencies [a588ad5]
- Updated dependencies [f96575a]
- Updated dependencies [5a7a956]
- Updated dependencies [74570bc]
- Updated dependencies [db93532]
- Updated dependencies [47fc20a]
- Updated dependencies [828e3c4]
- Updated dependencies [ceb2c5d]
- Updated dependencies [271865e]
- Updated dependencies [d944d7f]
- Updated dependencies [925f8c5]
- Updated dependencies [f631fdd]
- Updated dependencies [219ff37]
- Updated dependencies [954de3e]
- Updated dependencies [2b4cbfd]
- Updated dependencies [e6f20ae]
- Updated dependencies [139fd3e]
- Updated dependencies [7a3b8fb]
- Updated dependencies [ec34f47]
- Updated dependencies [19f1ea4]
- Updated dependencies [77b1bd7]
- Updated dependencies [1bd0af2]
- Updated dependencies [fe2bdbc]
- Updated dependencies [b5ac805]
- Updated dependencies [7c01eb4]
- Updated dependencies [5c558d9]
- Updated dependencies [784093b]
- Updated dependencies [a23f9eb]
- Updated dependencies [135947f]
- Updated dependencies [184968a]
- Updated dependencies [184968a]
- Updated dependencies [51b6d6b]
- Updated dependencies [67059a7]
- Updated dependencies [9c67a73]
- Updated dependencies [c18ced7]
- Updated dependencies [7d2972b]
- Updated dependencies [6f9da96]
- Updated dependencies [c74aa5e]
- Updated dependencies [11d7acb]
- Updated dependencies [e4798cc]
- Updated dependencies [5f14400]
- Updated dependencies [e408dcb]
- Updated dependencies [0556141]
- Updated dependencies [95e220e]
- Updated dependencies [9f5855d]
- Updated dependencies [eefc296]
- Updated dependencies [aefed28]
- Updated dependencies [94ae1eb]
- Updated dependencies [3392502]
- Updated dependencies [cb0d2c4]
- Updated dependencies [ba793cf]
- Updated dependencies [1c157ed]
- Updated dependencies [ce1d7ec]
- Updated dependencies [c8c7484]
- Updated dependencies [c8c7484]
- Updated dependencies [788f80d]
- Updated dependencies [cce6a90]
- Updated dependencies [c5acac9]
- Updated dependencies [94ae1eb]
- Updated dependencies [44c1fb9]
- Updated dependencies [a44ebc0]
- Updated dependencies [94ae1eb]
- Updated dependencies [c5e140e]
- Updated dependencies [7adef30]
- Updated dependencies [dc13755]
- Updated dependencies [8ad14c1]
- Updated dependencies [30447b6]
- Updated dependencies [b50d549]
- Updated dependencies [9b8a8ac]
- Updated dependencies [6f70a51]
- Updated dependencies [f654d63]
- Updated dependencies [77b8ee3]
- Updated dependencies [eef5bee]
- Updated dependencies [055c845]
- Updated dependencies [373745e]
- Updated dependencies [be37ffd]
- Updated dependencies [a818957]
- Updated dependencies [8c08954]
- Updated dependencies [d04e3aa]
- Updated dependencies [78093bb]
- Updated dependencies [cd46f1d]
- Updated dependencies [48d8bd1]
- Updated dependencies [c9950db]
- Updated dependencies [53f0517]
- Updated dependencies [990d972]
- Updated dependencies [53f0517]
- Updated dependencies [a0e4f55]
- Updated dependencies [ab1df64]
- Updated dependencies [b891245]
- Updated dependencies [a26a66b]
- Updated dependencies [84010df]
- Updated dependencies [b065d6f]
- Updated dependencies [1a0fcb9]
  - @weasel-js/routing@2.1.0
  - @weasel-js/core@2.1.0
  - @weasel-js/prefs-schema@2.1.0
  - @weasel-js/renderer@2.1.0
  - @weasel-js/stroke@2.1.0
  - @weasel-js/geom@2.1.0
  - @weasel-js/gestures@2.1.0
  - @weasel-js/react@2.1.0
  - @weasel-js/cursor@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0
  - @weasel-js/icons@2.1.0
  - @weasel-js/select@2.1.0

## 2.0.0

### Major Changes

- 398b575: `escapeAction` is `deselectAction`, with id `deselect` and binding `deselect.key`, after what it does; it is still bound to Escape.
  
  ```tsx
  // before
  <SceneCanvas actions={{ escape: null }} bindingOverrides={{ 'escape.key': unbound() }} />
  // after
  <SceneCanvas actions={{ deselect: null }} bindingOverrides={{ 'deselect.key': unbound() }} />
  ```
  
  <!-- entry: breaking api -->
- 040af35: `useBooleansAdapterSource` is `useBooleansAdapterDepSource`, named like the other hooks that publish a dep.
  
  ```ts
  // before
  useBooleansAdapterSource(scene, operands, adapter);
  // after
  useBooleansAdapterDepSource(scene, operands, adapter);
  ```
  
  <!-- entry: breaking api -->
- 51376ec: `clipboardPasteEventAction` is `clipboardPasteCopiedAction`, named for what it pastes: nodes a kit canvas copied.
  
  Its id is still `clipboard.pasteEvent`.
  
  ```ts
  // before
  useAction(clipboardPasteEventAction);
  // after
  useAction(clipboardPasteCopiedAction);
  ```
  
  <!-- entry: breaking api -->
- e7c03a3: Editing's contribution factories are spelled `create…Contribution`.
  
  `selectionMoveContribution`, `selectionTransformContribution`, `selectionResizeContribution`, `selectionRotateContribution` and `areaSelectContribution` are renamed; their arguments are unchanged.
  
  ```ts
  // before
  const ambient = [selectionMoveContribution(), areaSelectContribution()];
  // after
  const ambient = [createSelectionMoveContribution(), createAreaSelectContribution()];
  ```
  
  <!-- entry: breaking api -->
- 75f0443: Editing's tool sets of every kit tool are `KIT_TOOLS`, `KIT_TOOL_GROUPS` and `KIT_TOOL_IDS`; "builtin" is left to core's own tools.
  
  `BUILTIN_TOOLS`, `BUILTIN_TOOL_GROUPS` and `BUILTIN_TOOL_IDS` are renamed, and `KIT_TOOLS`'s set id is `'kit'`. Core's `BUILTIN_TOOL_IDS` (the hand) keeps its name.
  
  ```ts
  // before
  import { BUILTIN_TOOLS, BUILTIN_TOOL_GROUPS, BUILTIN_TOOL_IDS } from '@weasel-js/editing';
  // after
  import { KIT_TOOLS, KIT_TOOL_GROUPS, KIT_TOOL_IDS } from '@weasel-js/editing';
  ```
  
  <!-- entry: breaking api -->
- f1a886d: Editing's hit predicates `onEmptyCanvas` and `onBody` are `isEmptyOffChrome` and `isBodyOffChrome`.
  
  ```ts
  // before
  { kind: 'drag', target: { kindOf: onEmptyCanvas } }
  // after
  { kind: 'drag', target: { kindOf: isEmptyOffChrome } }
  ```
  
  <!-- entry: breaking api -->
- c70da31: `useSelectToolWith` and `createSelectToolWith`, the select tool over a host's picker, are `usePickerSelectTool` and `createPickerSelectTool`.
  
  Both are also renamed in `@weasel-js/editing/engine`; their arguments are unchanged.
  
  ```ts
  // before
  const select = useSelectToolWith(selectAdapter, { pickEvery, pickBest });
  // after
  const select = usePickerSelectTool(selectAdapter, { pickEvery, pickBest });
  ```
  
  <!-- entry: breaking api -->
- 17e237b: Editing's presets are on `@weasel-js/editing/presets` only; the main entry no longer exports `drawPreset`, `pickPreset` or any other `…Preset`.
  
  Import the entry as a namespace and use each preset's short name: `drawPreset` is `presets.draw`, `selectToolsPreset` is `presets.selectTools`, and so on for all of them. `FEATURE_PRESETS`, `namedFeatures` and the rest stay on the main entry.
  
  ```tsx
  // before
  import { drawPreset, useSelection } from '@weasel-js/editing';
  <SceneCanvas features={[drawPreset]} />;
  
  // after
  import { useSelection } from '@weasel-js/editing';
  import * as presets from '@weasel-js/editing/presets';
  <SceneCanvas features={[presets.draw]} />;
  ```
  
  <!-- entry: rank=20 breaking api -->
- 2b283ed: `useResizePolicy` is `useResizePolicyDepSource`, like the other hooks that publish a dep, and takes `UseResizePolicyDepSourceOptions`.
  
  ```ts
  // before
  useResizePolicy({ constraints });
  // after
  useResizePolicyDepSource({ constraints });
  ```
  
  <!-- entry: breaking api -->
- f37a70e: `selectToolKitPreset` and `shapeToolKitPreset`, which offer tools unmounted, are `presets.selectToolsOffered` and `presets.shapeToolsOffered`.
  
  ```tsx
  // before
  <SceneCanvas features={[shapeToolKitPreset]} defaultTools={['rect']} … />
  // after
  <SceneCanvas features={[presets.shapeToolsOffered]} defaultTools={['rect']} … />
  ```
  
  <!-- entry: breaking api -->
- 0618a25: `useImageTool` no longer accepts `share`, which it ignored: the image tool has no options for a share to lay over.
  
  Code passing it stops compiling; drop the option, since it never did anything.
  
  ```ts
  // before
  useImageTool({ src, share: { fill: null } });
  // after
  useImageTool({ src });
  ```
  
  <!-- entry: rank=-5 breaking fix -->
- ea0eef2: The insert gesture's wheel-rotate action has the id `insert.rotate`, matching `insertRotateAction` and its sibling `insert.reposition`.
  
  ```ts
  // before
  { spec: { kind: 'wheel', phase: 'engaged', mods: { shift: true } }, actionId: 'insert.adjustRotation' }
  // after
  { spec: { kind: 'wheel', phase: 'engaged', mods: { shift: true } }, actionId: 'insert.rotate' }
  ```
  
  <!-- entry: breaking api -->
- 36dc93a: Which layout container takes a drop is `move`'s `layoutDropTarget` param, set through `tune`, not `<SceneCanvas layoutDropTarget>`.
  
  This is breaking. The `<SceneCanvas>` prop and `LayoutDep.dropTarget` are gone, and `useLayoutDepSource` takes `(scene, reflow?)`. The modes and the `'innermost'` default are unchanged, and the param decides both the drag-time reflow preview and the commit.
  
  ```tsx
  // before
  <SceneCanvas layoutDropTarget="topmost" />
  // after
  <SceneCanvas tune={{ move: { params: { layoutDropTarget: 'topmost' } } }} />
  ```
  
  <!-- entry: breaking api -->
- b835405: The move, resize and rotate options' `onGestureStart` and `onGestureEnd` are `onRunStart` and `onRunEnd`.
  
  `GestureLifecycleOptions` is `RunLifecycleOptions`: the lifecycle is the action run's, not a gesture's.
  
  The helpers follow: `readGestureLifecycle`, `gestureLifecycleParams`, `commitGestureOps` and `closeGesture` are `readRunLifecycle`, `runLifecycleParams`, `commitRunOps` and `closeRun`.
  
  ```ts
  // before
  <SceneCanvas selectTool={{ move: { onGestureStart: save, onGestureEnd: done } }} />
  // after
  <SceneCanvas selectTool={{ move: { onRunStart: save, onRunEnd: done } }} />
  ```
  
  <!-- entry: breaking api -->
- 97cce9d: The many-at-once selection mode is `'multiple'` everywhere, as React Aria spells it, and a mode prop is `selectionMode`.
  
  `SelectionMode` is `'single' | 'multiple'`, so `useSelection`'s `mode`, `selectionOptions` and `<SceneCanvas selectionMode>` take `'multiple'` in place of `'multi'`. `<ItemList>`'s `selection` prop, `ListModeInput.selection` and the HUD list's `selection` option are `selectionMode`.
  
  ```tsx
  // before
  useSelection({ scene, mode: 'multi' });
  <ItemList rows={rows} selection="multi" />
  // after
  useSelection({ scene, mode: 'multiple' });
  <ItemList rows={rows} selectionMode="multiple" />
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 74e52e2: `@weasel-js/core/groups` and `@weasel-js/editing/groups` name the kit's action groups, for `<ActionBar group>`
  
  ```tsx
  import * as groups from '@weasel-js/editing/groups';
  <ActionBar group={groups.history} />
  <ActionBar group={groups.align} />
  ```
  
  Core's entry has `history`, `viewport`, `presentation`, `anchors`, `path` and `tool`. Editing's re-exports those beside its own `clipboard`, `edit`, `structure`, `nudge`, `insert`, `align`, `distribute`, `flip`, `reorder` and `pathfinder`; a package that does not use editing imports `@weasel-js/core/groups`. Each is the string its actions already carried, so `<ActionBar group="history" />` still works.
  
  <!-- entry: api -->
- 643c699: A move behavior can set the cursor a drag shows, by returning `cursor` from `onMove`.
  
  The latest behavior to name one wins, and the drag falls back to the move action's own cursor when none does. The cursor follows a change a behavior makes with the pointer held still, such as a dwell timer arming, as soon as the gesture's handle says it changed.
  
  <!-- entry: api new -->
- 3f23bc8: The Boolean path ops and the `booleansAdapter` dep move from `@weasel-js/core` to `@weasel-js/editing`, and `presets.booleans` publishes the dep.
  
  This is breaking. These are editing's now, under the same names: `useBooleans`, `useBooleansAdapter`, `applyBooleanOp`, `previewBooleanOp`, `resolveBooleanOperands`, `commitBooleanPieces`, `useBooleansAdapterDepSource`, and the types `BooleanOp`, `BooleansAdapter`, `BooleanOpPreview`, `BooleanOpResult`, `BooleanPreviewPiece`, `BooleanOpOptions`, `BooleanStrokes`, `BooleanSource`, `BooleanOperands`, `BooleanCommitPiece`, `UseBooleansOptions` and `UseBooleansReturn`. `usePathLeafDepSources` is gone; `useSliceDepSource` stays in core.
  
  `<SceneCanvas>` no longer publishes a `booleansAdapter` over its path leaves. `presets.booleans` does, and `presets.pathfinder` (so `presets.draw`) and path-tools' `pathTools.pathTools` include it. A canvas that runs the shape builder or reads the dep without either names it:
  
  ```tsx
  // before
  import { useBooleansAdapter } from '@weasel-js/core';
  <SceneCanvas features={[presets.pick]} tools={{ shapeBuilder }} />
  // after
  import { useBooleansAdapter } from '@weasel-js/editing';
  import * as presets from '@weasel-js/editing/presets';
  <SceneCanvas features={[presets.pick, presets.booleans]} tools={{ shapeBuilder }} />
  ```
  
  <!-- entry: rank=10 breaking api -->
- f5058e3: The clipboard ops and wire format move from `@weasel-js/core` to `@weasel-js/editing`, retiring `@weasel-js/core/clipboard`.
  
  This is breaking. These are editing's now, under the same names: `useClipboard`, `useClipboardOps`, `WEASEL_CLIPBOARD_MIME`, `WEASEL_CLIPBOARD_MIME_WEB`, `buildWeaselClipboardText`, `sniffWeaselClipboardText`, `parseWeaselClipboardText`, `embedWeaselMetadataInSvg`, `extractWeaselClipboardFromSvg`, and the types `ClipboardFlavors`, `PastedItems`, `UseClipboardOptions`, `UseClipboardOpsOptions` and `UseClipboardOpsReturn`. `materializePaste` is no longer exported. The clipboard contract types (`ClipboardSnapshot`, `PasteCtx`, `PasteOmission`, `ClipboardDep`) stay in core. `@weasel-js/editor` now depends on `@weasel-js/editing`, whose `useClipboard` its `useDocClipboard` runs on.
  
  ```ts
  // before
  import { useClipboardOps } from '@weasel-js/core';
  import { buildWeaselClipboardText } from '@weasel-js/core/clipboard';
  // after
  import { buildWeaselClipboardText, useClipboardOps } from '@weasel-js/editing';
  ```
  
  <!-- entry: rank=10 breaking api -->
- 8764186: `deleteAction`, `createDeleteAction` and their helpers move from `@weasel-js/core` to `@weasel-js/editing`.
  
  This is breaking: import `deleteAction`, `createDeleteAction`, `DeleteActionOptions`, `commitDeleteToScene` and `hiddenSourceDeleteOps` from `@weasel-js/editing`. `presets.delete` and the standard edit presets carry the action as before.
  
  <!-- entry: rank=20 breaking api -->
- 8c58288: The edit, clipboard, Transform Again and Pathfinder actions move from `@weasel-js/core` to `@weasel-js/editing`.
  
  This is breaking. These exports are editing's now, under the same names: `deselectAction`, `selectAllAction`, `duplicateAction` (with `duplicateSelection`), `groupAction`, `ungroupAction`, the `nudge*Action`s, `setFillAction`, `setFillOpacityAction`, `setStrokeAction`, `setStrokeOpacityAction`, `setStrokeWidthAction`, `setVertexColorAction`, `ingestAction`, `transformAgainAction`, `transformSelection` and `SelectionTransform`, the `clipboard*Action`s, the `pathfinder*Action`s and `PATHFINDER_STROKES`, `makeBooleanGroupAction`, `booleanGroupOps` and `makeBooleanGroup`, `PATHFINDER_KEYMAP`, `PATHFINDER_KEYMAP_ID` and `PATHFINDER_LEADER`, and `ENGINE_STANDARD_ACTIONS`, which leaves `@weasel-js/core/engine`.
  
  ```ts
  // before
  import { ENGINE_STANDARD_ACTIONS, useActionSet } from '@weasel-js/core/engine';
  // after
  import { useActionSet } from '@weasel-js/core/engine';
  import { ENGINE_STANDARD_ACTIONS } from '@weasel-js/editing';
  ```
  
  Core keeps `deleteAction` and `DUPLICATE_OFFSET`, the offset a paste shares with a duplicate. Measure's Move by and Rotate by read `transformSelection` from editing.
  
  <!-- entry: rank=10 breaking api -->
- 64fed84: Editing's tools and commands draw their glyphs from editing's own `editing` icon namespace, so `core:rect` and the others are `editing:rect`.
  
  This is breaking for code that names one of these glyphs: write `icon('editing:rect')` where it wrote `icon('core:rect')`. They move: `alignBottom`, `alignCenterX`, `alignCenterY`, `alignLeft`, `alignRight`, `alignTop`, `booleanGroup`, `bringForward`, `bringToFront`, `crop`, `divide`, `duplicate`, `ellipse`, `eyedropper`, `flipX`, `flipY`, `group`, `lasso`, `line`, `merge`, `polygon`, `rect`, `select`, `sendBackward`, `sendToBack`, `star`, `transformAgain`, `trim`, `ungroup`. Core keeps the hand, history, cut, copy and paste, the booleans its own nodes name (union, intersect, subtract, exclude), and the path, text and paint glyphs. `@weasel-js/editing/icons` exports editing's table, and its `weaselIcons` field points the build plugin at it.
  
  <!-- entry: rank=5 breaking -->
- bbbe801: `icon('editing:…')` type-checks in a package that builds against editing's published types, which now carry its glyph names (`EditingIconName`).
  
  <!-- entry: fix api -->
- 33ddb2e: `@weasel-js/editing/presets` names every kit preset by its short name
  
  ```tsx
  import * as presets from '@weasel-js/editing/presets';
  <SceneCanvas features={[presets.view, presets.pick, presets.move, presets.delete]} />
  ```
  
  Core's `view` and `viewTools` are among them, the same objects `@weasel-js/core/presets` exports.
  
  <!-- entry: api -->
- 964a242: The editing presets, preset names, `useStandardActions`, and align, distribute, flip and reorder move to the new `@weasel-js/editing`.
  
  This is breaking. Core keeps its view presets, `view` and `viewTools` on `@weasel-js/core/presets`, so a canvas given only those draws, pans and zooms. Everything else a canvas got from core's presets now comes from editing's `@weasel-js/editing/presets` entry: `presets.draw`, `presets.pick`, `presets.transform`, `presets.select`, `presets.outline`, `presets.move`, `presets.resize`, `presets.rotate`, `presets.edit` and its parts (`presets.escape`, `presets.contextMenu`, `presets.selectAll`, `presets.duplicate`, `presets.delete`, `presets.group`, `presets.nudge`, `presets.style`, `presets.clipboard`), `presets.arrange` and its parts (`presets.flip`, `presets.reorder`, `presets.align`, `presets.distribute`), `presets.pathfinder`, `presets.ingest`, `presets.selectTools` and `presets.shapeTools`.
  
  ```tsx
  // before
  import { drawPreset, SceneCanvas } from '@weasel-js/core';
  import { namedFeatures } from '@weasel-js/core/named-features';
  
  // after
  import { SceneCanvas } from '@weasel-js/core';
  import { namedFeatures } from '@weasel-js/editing';
  import * as presets from '@weasel-js/editing/presets';
  ```
  
  The `@weasel-js/core/named-features` entry is gone: `namedFeatures`, `FEATURE_NAMES`, `FEATURE_PRESETS`, `FEATURE_ACTION_IDS` and `FeatureName` are editing's, and name core's view presets as well as editing's. `useStandardActions`, `UseStandardActionsOptions` and `KIT_STANDARD_ACTION_IDS` move with them; core keeps `useActionSet` and `useStandardDeps`. `flipAction`, `useAlign`, `alignDeltaFor`, `alignTargetBounds`, `useDistribute`, their option and adapter types, `FlipAxis`, `FlipPivot`, and the `AlignParams`, `DistributeParams`, `FlipParams` and `ReorderParams` param types are editing's, which also exports the align, distribute and reorder actions by name.
  
  <!-- entry: rank=20 breaking api pick -->
- d074d01: `selectionTransformAnswer` says whether a move, turn or resize of the selection would change anything, and why not.
  
  It returns `true`, `NotApplicable` when the finished batch changes nothing, or `Locked` when it would rewrite a locked node: the answer Transform Again gives, for a command's `enabled`.
  
  <!-- entry: api -->
- 8764186: The group enter and leave actions, `createEnterGroupAction` and `createLeaveGroupAction`, move to `@weasel-js/editing`.
  
  This is breaking: import them and their `EnterGroupOptions` and `LeaveGroupOptions` from `@weasel-js/editing`, beside the group-entry contribution that binds them. Core now exports `isEnterable`, which says whether a node is a group a press can enter, and the `AdapterPickGates` and `PickSource` types its pick helpers already took.
  
  <!-- entry: rank=20 breaking api -->
- 9566a40: `presets.insert` turns on drag-to-insert and click-to-place: the `insert` dep, and the actions a tool that makes a node binds.
  
  Its `insert`, `place`, `insert.rotate` and `insert.reposition` actions register once a tool or binding on the canvas names them, and its dep builds the kit's kinds (`KIT_INSERT_KINDS`) without a factory. The shape tool kit, `presets.clipboard` and `presets.ingest` include it. `useInsertDepSource` publishes the same dep on a host that builds its own.
  
  <!-- entry: new api -->
- 8e6f5d2: The kit's paste and drop handlers for images, SVG and copied nodes move to `@weasel-js/editing`, and `presets.ingest` brings them.
  
  This is breaking. A canvas without `presets.ingest` (or `presets.draw`, which includes it) routes a paste or drop through only its own `ingestion.handlers` and its presets'. `ingestion.kitHandlers` now turns off the kit handlers a preset brings, by their `kit:` ids, as before. Core keeps the mechanism: `registerContentHandler`, `runIngest`, `handlersFor`, the `ingestion` prop and dep, and `SceneCanvasApi.ingest`. `KIT_CONTENT_HANDLERS` comes from editing, and `@weasel-js/editing/test-seams` holds the image and SVG measuring stubs a jsdom test needs.
  
  <!-- entry: rank=5 breaking api -->
- d73bd9f: `setFill`, `setStroke`, and the other paint actions take an `ids` param naming the nodes to paint in place of the selection.
  
  ```ts
  registry.begin('setFill', { paint, ids: ['node-1'] });
  ```
  
  <!-- entry: new api -->
- 52e0851: `resolveBooleanOperands` takes the ids to resolve as an optional third argument, defaulting to the selection.
  
  <!-- entry: api -->
- a23923e: The select tool, group entry and the selection's move, resize and rotate contributions move to `@weasel-js/editing`, with an `./engine` entry.
  
  This is breaking. `<SceneCanvas>` no longer builds a select tool: editing's `presets.selectToolsOffered` offers one by id, built over the canvas's pickers and its `selectTool` options, and `presets.select` (in `presets.pick` and `presets.draw`) mounts it and installs the group entry (double-click to enter, Escape to leave). Under `actions={null}` that group entry stays, as the rest of the preset does. Core's `BuiltinToolId` is now `'hand'`.
  
  From editing: `useSelectTool`, `usePickerSelectTool` and their plain factories `createSelectTool` and `createPickerSelectTool`, `SelectAdapter`, `UseSelectToolOptions`, `createSelectionMoveContribution`, `createSelectionResizeContribution`, `createSelectionRotateContribution`, `createSelectionTransformContribution` and their `*Bindings`, `createAreaSelectContribution`, `isBodyOffChrome`, `isEmptyOffChrome`, the `SELECTION_*_ID`s and `AREA_SELECT_ID`, `createGroupEntryContribution`, `useGroupEntryContribution`, `GROUP_ENTRY_ID` and `GROUP_LEAVE_PRESS_BINDING`. A host of another dimension imports `usePickerSelectTool`, `createSelectionMoveContribution`, `useGroupEntryContribution` and `ENGINE_STANDARD_ACTIONS` from `@weasel-js/editing/engine`, which loads none of editing's presets.
  
  ```ts
  // before
  import { createSelectionMoveContribution, usePickerSelectTool } from '@weasel-js/core/engine';
  // after
  import { createSelectionMoveContribution, usePickerSelectTool } from '@weasel-js/editing/engine';
  ```
  
  <!-- entry: rank=10 breaking api -->
- 9246f97: The selection chrome moves to `@weasel-js/editing`: the outline, resize handles and rotate badge it paints, and the handles a press grabs.
  
  This is breaking. A canvas with no editing preset paints nothing in the `selectionOverlay` slot and grabs no resize or rotate handle; a layer of the consumer's own in that slot still paints. `presets.outline`, `presets.resize` and `presets.rotate` include the new `presets.selectionChrome`, which hands the canvas `SELECTION_CHROME` through the new `FeaturePreset.selectionChrome` role, so a canvas using them changes nothing.
  
  From editing, under the same names: `createSelectionOverlayLayer`, `createSelectionOutlineLayer`, `createSelectionHandlesLayer`, `composeSelectionPose`, `ComposeSelectionPoseOptions`, `createCornerResizeAffordance`, `CornerResizeAffordanceOptions`, `CornerResizeScratch`, `createRotationAffordance`, `RotationAffordanceOptions`, `RotationScratch`, `rotationHandle`, `hitRotationHandle`, `DEFAULT_ROTATION_HANDLE_DISTANCE` and `RotationHandle`. Core keeps the slot's option types (`SelectionOverlayLayerOptions` and the rest), the affordance mechanism, the path-anchor affordances and chrome-caps, and adds `SelectionChrome` and `SelectionChromeSizes` for a preset drawing chrome of its own.
  
  <!-- entry: rank=10 breaking api -->
- 843859b: `useSelection` moves to `@weasel-js/editing`, and a canvas with no editing preset keeps a selection nothing it runs writes.
  
  This is breaking. Editing's presets include `presets.selection`, whose `createSelection` factory builds the selection a canvas writes through, answering clicks by `selectionOptions`. Without one, the canvas's selection is core's `viewerSelection`: it reads the scene's selection and ignores every write the canvas's tools, actions and adapter make, while the app, undo and redo still move it. `selectionOptions.initial` seeds an empty scene either way, and `<SceneCanvas selection>` still takes any `SelectionApi`.
  
  ```ts
  // before
  import { useSelection } from '@weasel-js/core';
  // after
  import { useSelection } from '@weasel-js/editing';
  ```
  
  `useSelection`, `createSelection` and `UseSelectionOptions` are editing's, on its main entry and `./engine`. Core keeps the contract: `SelectionApi` (from `@weasel-js/routing`), `SelectionOptions`, `SelectionFactory`, `SelectionStore`, and `viewerSelection`.
  
  <!-- entry: rank=10 breaking api behavior -->
- 670aeb3: The shape, lasso, image and eyedropper tools and the kit's tool sets move to `@weasel-js/editing`, which offers them by id.
  
  This is breaking. `<SceneCanvas>` no longer builds rect, ellipse, line, polygon, star or lasso in: a preset offers them, and `defaultTools`, a preset's `tools` or a `tools` patch mounts one by id only when an enabled preset offers it. `presets.draw` offers every one; a canvas without it adds `presets.shapeToolsOffered` (or `presets.shapeTools`, which also mounts them) for the shapes and `presets.selectToolsOffered` for the lasso.
  
  ```tsx
  // before
  <SceneCanvas scene={scene} features={[presets.pick]} defaultTools={['rect']} />
  
  // after
  import * as presets from '@weasel-js/editing/presets';
  <SceneCanvas scene={scene} features={[presets.pick, presets.shapeToolsOffered]} defaultTools={['rect']} />
  ```
  
  From editing, under the same names: `useRectTool`, `useEllipseTool`, `useLineTool`, `usePolygonTool`, `useStarTool`, `useLassoTool`, `useImageTool`, `useEyedropperTool`, their `*_TOOL_OPTIONS` and option types, `shapeToolOptions`, `styleOptionLeaves`, `toolOptionPaint`, `DEFAULT_SHAPE_PAINT`, `insertBindingBehaviors`, `InsertToolOptions`, `createPointerFollower`, `SELECT_TOOLS`, `SHAPE_TOOLS`, `KIT_TOOLS`, `KIT_TOOL_GROUPS`, `KIT_TOOL_IDS` and `TOOL_GROUP_ORDER`. Each hook has a plain factory beside it (`createRectTool`, …). Core keeps `VIEW_TOOLS`, the hand, and `BuiltinToolId`, now `'select' | 'hand'`; editing's `KitToolId` names every kit tool. `BuiltinToolOptions` is gone: `toolOptions` is `SceneCanvasToolOptions`, whose `lasso` and `insert` keys editing adds.
  
  <!-- entry: rank=10 breaking api -->
- 78dd590: Two same-size nodes can trade places: hold one still over the other while dragging it, or select both and run the `swap` command.
  
  Turn the drop on with the move's `swapOnDrop: 'dwell'` param (`<SceneCanvas tune={{ move: { params: { swapOnDrop: 'dwell' } } }}>`). Resting a single dragged node over another for a second arms the swap: the other slides into the dragged one's starting place, is outlined, and the cursor shows the swap glyph. Released there, the two trade places, parents and stacking order as one undo step, "Swap". A binding that wants another wait or its own target passes `swapOnDrop({ dwellMs, targetAt })` from `@weasel-js/editing` in its `behaviors`.
  
  The `swap` action (in the `arrange` preset, and `presets.swap`) does the same for exactly two selected nodes. Which nodes may swap is the new `canSwap` dep's to say; without one, two nodes of one `kind` and one size do. `swappable` asks that rule, and `swapOps` builds the commit both use.
  
  <!-- entry: rank=10 new api -->
- 9566a40: The move, resize, rotate, clone, insert, marquee, lasso and clear-selection actions move to `@weasel-js/editing`, with the deps they read.
  
  This is breaking. A bare `<SceneCanvas>` no longer publishes the `insert`, `insertLive`, `areaSelect`, `lassoSelect` or `resizePolicy` deps, and a tool binding `insert` or `areaSelect` no longer brings the action with it: an editing preset does. `presets.draw` has them all; a canvas mounting a tool that inserts (a shape tool, `@weasel-js/path-tools`' pen or pencil, a `@weasel-js/diagram` stencil) without it adds `presets.insert`. `textTools.textTools` includes it.
  
  ```tsx
  // before
  <SceneCanvas scene={scene} tools={useDiagramTools({ connector })} />
  
  // after
  import * as presets from '@weasel-js/editing/presets';
  <SceneCanvas scene={scene} features={[presets.insert]} tools={useDiagramTools({ connector })} />
  ```
  
  From editing, under the same names: `moveAction`, `cloneAction`, `resizeAction`, `createResizeAction`, `ResizeActionOptions`, `rotateAction`, `areaSelectAction`, `clearSelectionAction`, `lassoSelectAction`, `UseLassoSelectOptions`, `selectFromLasso`, `SelectFromLassoOptions`, `insertAction`, `INSERT_DRAG_MODS`, `insertParams`, `POLYGON_INSERT_PARAMS`, `STAR_INSERT_PARAMS`, `placeAction`, `insertRepositionAction`, `INSERT_REPOSITION_BINDING`, `insertRotateAction`, `insertStyleOf`, `DEFAULT_STROKE_WIDTH`, `STYLE_OPTION_KEYS`, `InsertStyle`, `StyleOptionKey`, `useResizePolicyDepSource` and `UseResizePolicyDepSourceOptions`; `moveAction`, `insertAction` and `areaSelectAction` also from `@weasel-js/editing/engine`. The `@weasel-js/core/move`, `/resize` and `/clone` entries are gone: `snapToContainer`, `snapBackOrDelete`, `clampMove`, `ClampMoveOptions` and `clampMinSize` come from `@weasel-js/editing`, and the pose descriptors, handle geometry, `MoveOptions` and `CloneBehavior` from `@weasel-js/core`. `toolDrivenActions` and `TOOL_DRIVEN_ACTION_IDS` are gone; a preset's `toolActions` say the same. Core keeps the option types (`MoveOptions`, `ResizeOptions`, `RotateOptions`), the dep types and `DepSchema` entries, `InsertNodeFactories`, and the action params.
  
  <!-- entry: rank=10 breaking api -->

### Patch Changes

- e468edc: Make Boolean Group is disabled wherever running it would make nothing, such as a selection spanning layers.
  
  <!-- entry: fix -->
- 6355d18: A Pathfinder op over many shapes in a large drawing no longer stalls sorting its operands by paint order.
  
  <!-- entry: perf -->
- 691b592: A Pathfinder operation counting strokes outlines a skewed or unevenly stretched path's stroke as it is drawn.
  
  <!-- entry: fix -->
- e8df1fc: The clipboard logs a `console.error` when your `produceFlavors` or paste `reviver` throws, instead of failing quietly.
  
  The copy stays in memory and the paste is declined, as before; a browser without clipboard access, or another app's malformed text, is still only noted in the debug log.
  
  <!-- entry: fix -->
- cf2a57b: An Alt-drag that clones the selection waits for `move.dragThresholdPx`, as a plain drag that moves it does.
  
  <!-- entry: fix -->
- 7a5e072: An Alt-drag clone of a boolean group dropped into a container lands where it was dropped, its children stored in the container's frame.
  
  <!-- entry: fix -->
- bb5880a: An Alt-drag clone of a node inside a group scaled flat previews no copy for it, rather than throwing out of a scene's quantize rule.
  
  <!-- entry: fix -->
- a63b723: Pressing Cmd+V again on a canvas steps each paste on from the last one, as the Paste button does, instead of stacking them on one spot.
  
  <!-- entry: fix -->
- 929a2d2: Clicking a member of a multi-selection collapses the selection to it even when Shift or Cmd goes down between the press and the release.
  
  <!-- entry: fix -->
- e000f0a: Dragging a child out of a layout container previews its siblings where the drop will leave them.
  
  The preview runs the container's `depart` when its strategy has one, as the commit does.
  
  <!-- entry: fix -->
- 62aede0: An install that nests `@weasel-js/geom` under editing now resolves `polygon-clipping`, which editing depends on.
  
  geom's `./booleans` loads it, and geom lists it only as an optional peer.
  
  <!-- entry: fix -->
- 43fb985: An insert of a kind named `constructor` or `toString` finds no factory and inserts nothing, rather than calling a built-in as the node factory.
  
  <!-- entry: fix -->
- 8c17e91: Flip measures and mirrors each node through the pose descriptor its `forNode` resolves for it, as rotate and clone do.
  
  <!-- entry: fix -->
- 4bb7f17: Group keeps a container where its members are drawn when they have no drawn bounds and sit inside a moved or turned container.
  
  <!-- entry: fix -->
- 9606e24: Group sizes its container to each member's bounds as the member's own `forNode` descriptor reads them.
  
  <!-- entry: fix -->
- 8a24c29: SVG and raster files dropped together cascade from the drop point instead of landing one on top of another.
  
  <!-- entry: fix -->
- e4f2133: Several items dropped or pasted at once step 24 screen px down and right of each other at every zoom, the drop ghost too.
  
  <!-- entry: fix -->
- 7cace1d: A start an insert behavior shaped is the one a Shift-held line turns about, and it keeps that shaping when Space moves the shape.
  
  <!-- entry: fix -->
- 60b38f5: A line drawn from its center lands in the container under the press, and its `ends.start` is that center, as a centered box's is.
  
  <!-- entry: fix -->
- 74261df: A polygon or star drawn from its center by a level or plumb drag commits the shape its preview showed.
  
  <!-- entry: fix -->
- d059b75: An insert's preview under a quantize rule shows where the node lands when it is drawn into a turned or scaled container.
  
  <!-- entry: fix visual -->
- a86bd34: An insert lands in the container its snap and preview copies were for: the one under the press, or the one Space carried the shape into.
  
  <!-- entry: fix -->
- 37daa58: A lasso too thin to enclose anything clears the selection like a click (or keeps it, with Shift), with or without `selectFromLasso`.
  
  <!-- entry: fix -->
- 1526249: A group whose pose is its members, dragged out of a layout container, lands its members where the drag showed them.
  
  <!-- entry: fix -->
- 3e89500: Dragging a child out of a scrolled layout container leaves the children behind where they are shown.
  
  <!-- entry: fix -->
- 7f35ade: Transforms that would rewrite a locked node inside a selected boolean group are disabled as locked, rather than throwing.
  
  That covers Flip, Align, Distribute, Nudge, Swap (and a swap drop), and Transform Again; a rotate drag over such a group does not start.
  
  <!-- entry: fix -->
- 597f68d: While `extendClickLocked` holds, a Shift-click on a member of a multi-selection leaves the node selection alone on release too.
  
  <!-- entry: fix -->
- 921e20e: A move starts on a layer whose view answers an identity plane map, rather than throwing at press.
  
  <!-- entry: fix -->
- 2202a32: A move held still while the snap's landing changes, as when snapping is turned off, commits the new landing.
  
  <!-- entry: fix -->
- 36b25c8: A move measures each node by its own pose descriptor, so a node kind with one of its own lands with its members.
  
  This holds where a move carries a placed node's members along, reflows a layout's leftovers, picks the drop container, and catches a gliding node.
  
  <!-- entry: fix -->
- 87f3d38: A group dropped into a layout container, or snapped into one, keeps its selected child inside it.
  
  This covers `snapToContainer` as well as a layout drop and a release out of a layout container.
  
  <!-- entry: fix -->
- df97f39: `setFillOpacity` and `setStrokeOpacity` ignore an `alpha01` that is not a finite number, rather than writing a `NaN` opacity.
  
  <!-- entry: fix -->
- 6661cbf: A copy on a page with no async clipboard API no longer reports an unhandled rejection when a promised flavor fails.
  
  <!-- entry: fix -->
- a37a658: The fill and stroke actions on a node whose paint is `'inherit'` start from the paint it inherits, and write that paint with the change.
  
  <!-- entry: fix -->
- 9d4db71: The fill, stroke and vertex color actions leave a selected page unpainted, and are disabled when only page structure is selected.
  
  Nudge reports `SelectionRequired` rather than `NotApplicable` with only page structure selected.
  
  <!-- entry: fix -->
- 3d5d715: `useSelectTool`'s `pickTolerance` docs say the default `'aabb'` picker reads it around a derived route's box.
  
  A straight route's box has no area, so it is hit only with `pickTolerance` set.
  
  <!-- entry: rank=-5 fix -->
- 1fbfa96: Click-to-place hands the dep the extras a drag out from the click would: a line's two ends, a polygon's or star's center and rotation.
  
  Style params reach the dep only as `extras.style`, and a custom kind's extras carry `originMode: 'center'`, as a centered drag's do.
  
  <!-- entry: fix -->
- 9aa8036: A click-to-place whose node factory or snap throws puts back the selection it cleared and closes its snap session, as a drawn insert does.
  
  <!-- entry: fix -->
- 76c5562: Click-to-place suspends snapping on whichever key `snap.suspend` is bound to, as a drawn insert does.
  
  <!-- entry: fix -->
- 32356ff: A resize whose constraint commits its own ops at release leaves Transform Again nothing to repeat.
  
  <!-- entry: fix behavior -->
- 34b8a3f: Resizing a path effect measures from its own box, where its handles sit, so the corner opposite the dragged handle stays put.
  
  <!-- entry: fix -->
- df73bc8: A frame whose data takes a resize dragged past its far edge leaves its contents where they drew once the resize commits.
  
  <!-- entry: fix -->
- 261488b: A resize flips a node through its anchor on an axis its `data.minSize` leaves at 0, rather than collapsing it to nothing.
  
  <!-- entry: fix -->
- 55ab2c6: A Shift resize held to a node's `data.minSize` keeps the aspect it locks, growing both axes until each meets the minimum.
  
  <!-- entry: fix -->
- 7e1ab6c: A node stored flipped keeps its flip when a resize holds it to its `data.minSize`, alone or resized with others.
  
  <!-- entry: fix -->
- 34b8a3f: A resize no longer snaps to the nodes it is resizing on the selection's behalf, such as a path effect's sources.
  
  <!-- entry: fix -->
- b0bc4cd: The selection overlay paints no rotate badge on a node that cannot rotate, or on a multi-selection holding one.
  
  <!-- entry: fix visual -->
- c23c975: Rotating a lone path-effect node turns its source about the effect's own box, where its rotate chrome is, not about the source's center.
  
  <!-- entry: fix -->
- 34b8a3f: Rotating a path effect turns its sources about the center of the effect's own box, not the center of its sources.
  
  <!-- entry: fix -->
- 814994a: Flip, Nudge, and Transform Again report themselves not applicable where operands are supplied without a scene; Flip used to throw there.
  
  <!-- entry: fix -->
- 9217b8a: Selection boxes and resize handles fit a node drawn by a painter registered on the scene's own shapes.
  
  <!-- entry: fix visual -->
- deda510: The selection outline draws with every field of its `outline` stroke, so `dashOffset`, `miterLimit`, `trim` and markers take effect.
  
  <!-- entry: fix visual -->
- 091bd67: A shape-following selection outline on an open path that inherits its stroke redraws when the container's cap or markers change.
  
  <!-- entry: fix visual -->
- c6b831f: Two `snapToContainer` behaviors on one binding each keep their own dwell, so one finishing over its container no longer depends on the other.
  
  <!-- entry: fix -->
- a8ae2f7: `setStrokeWidth` ignores a `width` that is negative or not a finite number, rather than writing it to the stroke.
  
  <!-- entry: fix -->
- 555bd8d: An SVG file that arrives with its markup as plain text beside it is inserted once, not twice.
  
  <!-- entry: fix -->
- ae6b2a5: Nodes whose text holds `</metadata>` paste back as nodes from a copy's SVG flavor, rather than as one SVG image.
  
  <!-- entry: fix -->
- 5b0df8a: A swap drop trades the node the drag moves, so selecting a node whose pose derives from another swaps that other node.
  
  A drag that moves several nodes never swaps.
  
  <!-- entry: fix -->
- d7a156b: While a swap drop is armed, a layout container under the drag stops making room for it, so the preview shows the swap the release will make.
  
  <!-- entry: fix visual -->
- d3f717d: A swap between two parents is refused when either parent would refuse the other node as a drop.
  
  <!-- entry: fix -->
- f57aa89: Transform Again repeating a resize leaves a resized frame's contents where they draw, as the drag does.
  
  <!-- entry: fix -->
- a453821: Transform Again repeating a resize puts the result on the document's output grid holding the anchored side, as the drag does.
  
  <!-- entry: fix -->
- bdc9108: `useSelection` seeds `initial` into a new `scene` store it is handed when that store has no selection yet, not only into the first.
  
  <!-- entry: fix -->
- de9d942: `setVertexColor` ignores an `rgba` that is not four finite numbers, so the anchors after the one it names keep their colors.
  
  <!-- entry: fix -->
- cdede50: `setVertexColor` is disabled with `NotApplicable` while no selected node has vertex colors.
  
  <!-- entry: fix -->
- fca9c3c: Nodes copied from a weasel canvas and dropped on another land where they were dropped, under the drop's ghost.
  
  <!-- entry: fix -->
- Updated dependencies [5099ca3]
- Updated dependencies [e5f53c6]
- Updated dependencies [74e52e2]
- Updated dependencies [617fd6c]
- Updated dependencies [03c5f2f]
- Updated dependencies [fe3c2df]
- Updated dependencies [cd84e27]
- Updated dependencies [8d7296a]
- Updated dependencies [33d9b95]
- Updated dependencies [2a3a075]
- Updated dependencies [5ad99b6]
- Updated dependencies [4204bdb]
- Updated dependencies [e4b8859]
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [9c88969]
- Updated dependencies [d764d06]
- Updated dependencies [f1bc116]
- Updated dependencies [effe879]
- Updated dependencies [db9988a]
- Updated dependencies [a98ad34]
- Updated dependencies [7f25db9]
- Updated dependencies [c3a8dea]
- Updated dependencies [c7e5656]
- Updated dependencies [2c2ab71]
- Updated dependencies [e6b28fe]
- Updated dependencies [e72e26a]
- Updated dependencies [0090147]
- Updated dependencies [643c699]
- Updated dependencies [ca5bcb0]
- Updated dependencies [f4d8b83]
- Updated dependencies [6da5a3b]
- Updated dependencies [4fb8cbf]
- Updated dependencies [a7dab9f]
- Updated dependencies [63fbbdf]
- Updated dependencies [3f23bc8]
- Updated dependencies [4a642f5]
- Updated dependencies [3b803d7]
- Updated dependencies [9249b26]
- Updated dependencies [f20931c]
- Updated dependencies [44848fe]
- Updated dependencies [9a3bf41]
- Updated dependencies [3bf5d6c]
- Updated dependencies [315f5ee]
- Updated dependencies [97f1f86]
- Updated dependencies [1566d81]
- Updated dependencies [6bbc0e5]
- Updated dependencies [33c1e37]
- Updated dependencies [62f5560]
- Updated dependencies [7199e23]
- Updated dependencies [88f90f5]
- Updated dependencies [df7ba95]
- Updated dependencies [da5f6da]
- Updated dependencies [ec44e4c]
- Updated dependencies [063b00c]
- Updated dependencies [174d6ef]
- Updated dependencies [bfc8672]
- Updated dependencies [8dd351a]
- Updated dependencies [8a1c306]
- Updated dependencies [c4cb671]
- Updated dependencies [defc1cd]
- Updated dependencies [840a01b]
- Updated dependencies [f172abc]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [7b0562e]
- Updated dependencies [39fd347]
- Updated dependencies [f5058e3]
- Updated dependencies [29d293c]
- Updated dependencies [0c07b8d]
- Updated dependencies [6cef61c]
- Updated dependencies [76a1854]
- Updated dependencies [fcc5602]
- Updated dependencies [aaa6a30]
- Updated dependencies [1857565]
- Updated dependencies [41c0399]
- Updated dependencies [269320b]
- Updated dependencies [d07c5f1]
- Updated dependencies [26b779a]
- Updated dependencies [c3935f7]
- Updated dependencies [fcc31eb]
- Updated dependencies [8bc6d64]
- Updated dependencies [c3da788]
- Updated dependencies [9621063]
- Updated dependencies [869d865]
- Updated dependencies [42aab0c]
- Updated dependencies [d3d65f1]
- Updated dependencies [3a00602]
- Updated dependencies [ab7f613]
- Updated dependencies [95ddf7a]
- Updated dependencies [daa7a4d]
- Updated dependencies [9f5155f]
- Updated dependencies [86e1580]
- Updated dependencies [06303a3]
- Updated dependencies [8278212]
- Updated dependencies [1b27b2f]
- Updated dependencies [2a0b5f3]
- Updated dependencies [a529c26]
- Updated dependencies [f44131a]
- Updated dependencies [394cc06]
- Updated dependencies [a4e0df7]
- Updated dependencies [bfef616]
- Updated dependencies [d0ec6bd]
- Updated dependencies [3742696]
- Updated dependencies [fd63c16]
- Updated dependencies [8c58288]
- Updated dependencies [964a242]
- Updated dependencies [7cfda30]
- Updated dependencies [93b6009]
- Updated dependencies [37baa8c]
- Updated dependencies [e8e7f2f]
- Updated dependencies [e8e7f2f]
- Updated dependencies [e8e7f2f]
- Updated dependencies [5a8ac8c]
- Updated dependencies [e8e7f2f]
- Updated dependencies [963f8fd]
- Updated dependencies [5c345b8]
- Updated dependencies [b0905a2]
- Updated dependencies [1c9986a]
- Updated dependencies [1c9986a]
- Updated dependencies [83ad38f]
- Updated dependencies [0200213]
- Updated dependencies [e8e7f2f]
- Updated dependencies [b05583a]
- Updated dependencies [77bfacf]
- Updated dependencies [f585154]
- Updated dependencies [15a05d9]
- Updated dependencies [74202d3]
- Updated dependencies [c30911d]
- Updated dependencies [c569caf]
- Updated dependencies [280f9fc]
- Updated dependencies [4844d4d]
- Updated dependencies [43fb985]
- Updated dependencies [59944c1]
- Updated dependencies [6d2bb1e]
- Updated dependencies [106749f]
- Updated dependencies [e9897c7]
- Updated dependencies [075971c]
- Updated dependencies [04cd5f3]
- Updated dependencies [2940a77]
- Updated dependencies [2ab2678]
- Updated dependencies [93a7c62]
- Updated dependencies [b05583a]
- Updated dependencies [6f94fe3]
- Updated dependencies [0a2be4b]
- Updated dependencies [5477214]
- Updated dependencies [5f6ebf3]
- Updated dependencies [b76c25e]
- Updated dependencies [5614b4e]
- Updated dependencies [e21ec2d]
- Updated dependencies [386bbfc]
- Updated dependencies [ac792e8]
- Updated dependencies [3fdbc32]
- Updated dependencies [9430cf9]
- Updated dependencies [5f6ebf3]
- Updated dependencies [95d06c3]
- Updated dependencies [3e32141]
- Updated dependencies [9231556]
- Updated dependencies [63c1844]
- Updated dependencies [fd2cbc8]
- Updated dependencies [fd2cbc8]
- Updated dependencies [b0905a2]
- Updated dependencies [a8d34ac]
- Updated dependencies [66e447b]
- Updated dependencies [e9f7adf]
- Updated dependencies [bfb8442]
- Updated dependencies [4a2b3cc]
- Updated dependencies [1bd148d]
- Updated dependencies [7064286]
- Updated dependencies [e67d322]
- Updated dependencies [6316070]
- Updated dependencies [0d810a1]
- Updated dependencies [ece64a6]
- Updated dependencies [9249b26]
- Updated dependencies [d8007e8]
- Updated dependencies [d917fd4]
- Updated dependencies [b4acc4d]
- Updated dependencies [37c0385]
- Updated dependencies [fcc5602]
- Updated dependencies [794862e]
- Updated dependencies [5cf9f61]
- Updated dependencies [5db5049]
- Updated dependencies [656a653]
- Updated dependencies [42d49af]
- Updated dependencies [94c8e4c]
- Updated dependencies [4a93e4b]
- Updated dependencies [eca2b03]
- Updated dependencies [fcfefd4]
- Updated dependencies [7252e96]
- Updated dependencies [f4ac9bc]
- Updated dependencies [81b7535]
- Updated dependencies [bfc26b4]
- Updated dependencies [2503372]
- Updated dependencies [bde7b24]
- Updated dependencies [53ba27c]
- Updated dependencies [de462a6]
- Updated dependencies [03c5f2f]
- Updated dependencies [8764186]
- Updated dependencies [f3c2f12]
- Updated dependencies [81f2080]
- Updated dependencies [84a4212]
- Updated dependencies [47fa777]
- Updated dependencies [7542fc9]
- Updated dependencies [319879e]
- Updated dependencies [8d7296a]
- Updated dependencies [e6ec996]
- Updated dependencies [9a3bf41]
- Updated dependencies [d3d3973]
- Updated dependencies [22c6086]
- Updated dependencies [df9dba4]
- Updated dependencies [3833307]
- Updated dependencies [2729716]
- Updated dependencies [966b087]
- Updated dependencies [2f56e64]
- Updated dependencies [85fd57d]
- Updated dependencies [2f7e04a]
- Updated dependencies [a5bed98]
- Updated dependencies [9b8f83b]
- Updated dependencies [143e763]
- Updated dependencies [746912f]
- Updated dependencies [3a0b3b7]
- Updated dependencies [b667930]
- Updated dependencies [dc92ea4]
- Updated dependencies [15328d8]
- Updated dependencies [ebd0424]
- Updated dependencies [0046729]
- Updated dependencies [6babdc5]
- Updated dependencies [2ee9af5]
- Updated dependencies [cfc0732]
- Updated dependencies [711be7d]
- Updated dependencies [3a8b706]
- Updated dependencies [15d434b]
- Updated dependencies [60ca157]
- Updated dependencies [15a08cc]
- Updated dependencies [5a805e9]
- Updated dependencies [81f2080]
- Updated dependencies [fcc5602]
- Updated dependencies [8c58288]
- Updated dependencies [084198c]
- Updated dependencies [b0d7740]
- Updated dependencies [df9a774]
- Updated dependencies [a639e4d]
- Updated dependencies [64fed84]
- Updated dependencies [964a242]
- Updated dependencies [1566d81]
- Updated dependencies [2755b11]
- Updated dependencies [49aa4d8]
- Updated dependencies [dc881e4]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [b6863aa]
- Updated dependencies [95ca540]
- Updated dependencies [180ec74]
- Updated dependencies [36dac61]
- Updated dependencies [b85869b]
- Updated dependencies [9787bca]
- Updated dependencies [16a2eed]
- Updated dependencies [3eb3209]
- Updated dependencies [2ac34a7]
- Updated dependencies [7e60049]
- Updated dependencies [c7db707]
- Updated dependencies [d26152c]
- Updated dependencies [a3136aa]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [7f49a0e]
- Updated dependencies [cde17d1]
- Updated dependencies [3b37bd1]
- Updated dependencies [cbd9a26]
- Updated dependencies [c3da9af]
- Updated dependencies [6bb95ac]
- Updated dependencies [6619ff1]
- Updated dependencies [3c212ef]
- Updated dependencies [23d94db]
- Updated dependencies [ac8e807]
- Updated dependencies [fb47e9b]
- Updated dependencies [50900c3]
- Updated dependencies [cc5b0c3]
- Updated dependencies [b1cfa76]
- Updated dependencies [4be1a3f]
- Updated dependencies [896cfc6]
- Updated dependencies [8c2d558]
- Updated dependencies [2ddb6a5]
- Updated dependencies [4e54b4e]
- Updated dependencies [1bf22f4]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [79d4797]
- Updated dependencies [a947127]
- Updated dependencies [7e5b389]
- Updated dependencies [cf24657]
- Updated dependencies [1d5a968]
- Updated dependencies [95bd84c]
- Updated dependencies [b7e560b]
- Updated dependencies [174d6ef]
- Updated dependencies [cfbecdb]
- Updated dependencies [9c2b3d6]
- Updated dependencies [03f84f2]
- Updated dependencies [8457029]
- Updated dependencies [22eec46]
- Updated dependencies [8fd3d6d]
- Updated dependencies [5b84825]
- Updated dependencies [516bc59]
- Updated dependencies [2338cee]
- Updated dependencies [034f292]
- Updated dependencies [1d207f7]
- Updated dependencies [eeef48a]
- Updated dependencies [736df4e]
- Updated dependencies [6aedb33]
- Updated dependencies [3dc96c8]
- Updated dependencies [972a96c]
- Updated dependencies [94ea28e]
- Updated dependencies [4f7976e]
- Updated dependencies [ed0fff4]
- Updated dependencies [8764186]
- Updated dependencies [a7dab9f]
- Updated dependencies [3a1bfaa]
- Updated dependencies [42f1123]
- Updated dependencies [57a59be]
- Updated dependencies [6416860]
- Updated dependencies [6943c8d]
- Updated dependencies [9b7e01c]
- Updated dependencies [aedb49f]
- Updated dependencies [0aa5132]
- Updated dependencies [7ba3e69]
- Updated dependencies [e044df2]
- Updated dependencies [4a18e17]
- Updated dependencies [67968c3]
- Updated dependencies [27649f2]
- Updated dependencies [5117a3c]
- Updated dependencies [a0f437e]
- Updated dependencies [158f868]
- Updated dependencies [ffcde61]
- Updated dependencies [19f8e39]
- Updated dependencies [c57e67c]
- Updated dependencies [201d32f]
- Updated dependencies [8e43f3f]
- Updated dependencies [5ffc43b]
- Updated dependencies [813a306]
- Updated dependencies [e0f4c91]
- Updated dependencies [df2ae04]
- Updated dependencies [d22292c]
- Updated dependencies [7d89cf6]
- Updated dependencies [8882b53]
- Updated dependencies [c7db707]
- Updated dependencies [452e669]
- Updated dependencies [e7561c7]
- Updated dependencies [76c5562]
- Updated dependencies [477eb15]
- Updated dependencies [8649268]
- Updated dependencies [e4f2133]
- Updated dependencies [e4f2133]
- Updated dependencies [4e9c237]
- Updated dependencies [a86bd34]
- Updated dependencies [fd2cbc8]
- Updated dependencies [7165e31]
- Updated dependencies [e5e7aef]
- Updated dependencies [3fe1323]
- Updated dependencies [22a1496]
- Updated dependencies [c3bcbf9]
- Updated dependencies [ea0eef2]
- Updated dependencies [d061e79]
- Updated dependencies [b44408d]
- Updated dependencies [51dc6ab]
- Updated dependencies [f9ab55b]
- Updated dependencies [e70f4da]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [1026606]
- Updated dependencies [5ddbb1f]
- Updated dependencies [38e795b]
- Updated dependencies [aa1dfd3]
- Updated dependencies [e6871f1]
- Updated dependencies [daf6f2e]
- Updated dependencies [595b596]
- Updated dependencies [10e17bb]
- Updated dependencies [8e6f5d2]
- Updated dependencies [9236a1e]
- Updated dependencies [7e5b389]
- Updated dependencies [7e5b389]
- Updated dependencies [fd2cbc8]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [01b8a73]
- Updated dependencies [6eefcb6]
- Updated dependencies [7863d23]
- Updated dependencies [6b7317b]
- Updated dependencies [181fbb3]
- Updated dependencies [24fe665]
- Updated dependencies [082dd1d]
- Updated dependencies [79bd6cc]
- Updated dependencies [5886c61]
- Updated dependencies [a34b3fc]
- Updated dependencies [e7d5f5a]
- Updated dependencies [0b82615]
- Updated dependencies [a0070e8]
- Updated dependencies [b584cc5]
- Updated dependencies [4d469aa]
- Updated dependencies [5886c61]
- Updated dependencies [0b29cea]
- Updated dependencies [c22c9a6]
- Updated dependencies [2dd5e34]
- Updated dependencies [0ac8104]
- Updated dependencies [b1e9d32]
- Updated dependencies [de8f61d]
- Updated dependencies [a5166b0]
- Updated dependencies [8b65c38]
- Updated dependencies [56784d5]
- Updated dependencies [033c46f]
- Updated dependencies [4cc61de]
- Updated dependencies [f219a71]
- Updated dependencies [812c469]
- Updated dependencies [b54ab5f]
- Updated dependencies [3c8e227]
- Updated dependencies [8c7d44b]
- Updated dependencies [b2b79f1]
- Updated dependencies [ec23b4e]
- Updated dependencies [d2002e0]
- Updated dependencies [34090f0]
- Updated dependencies [0ecff6a]
- Updated dependencies [b0905a2]
- Updated dependencies [bfc31d6]
- Updated dependencies [de8f61d]
- Updated dependencies [a23ebea]
- Updated dependencies [b10e05f]
- Updated dependencies [44148c3]
- Updated dependencies [e72e26a]
- Updated dependencies [b9f3a12]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [1aa0af1]
- Updated dependencies [f88fa83]
- Updated dependencies [9eb084a]
- Updated dependencies [066e590]
- Updated dependencies [7c01199]
- Updated dependencies [5792fce]
- Updated dependencies [b3b9f5e]
- Updated dependencies [1ba9061]
- Updated dependencies [dc710e2]
- Updated dependencies [0c1b6a6]
- Updated dependencies [b6ae714]
- Updated dependencies [a64cc29]
- Updated dependencies [e737c0f]
- Updated dependencies [69399bc]
- Updated dependencies [d9c51c0]
- Updated dependencies [d19f8cc]
- Updated dependencies [717a531]
- Updated dependencies [3a50e80]
- Updated dependencies [f522122]
- Updated dependencies [36dc93a]
- Updated dependencies [11b0336]
- Updated dependencies [fa288ff]
- Updated dependencies [02087eb]
- Updated dependencies [75ef9fb]
- Updated dependencies [85f85ba]
- Updated dependencies [e549ad3]
- Updated dependencies [fd2cbc8]
- Updated dependencies [dc881e4]
- Updated dependencies [fb4710c]
- Updated dependencies [46440b6]
- Updated dependencies [db54baf]
- Updated dependencies [bbf58f0]
- Updated dependencies [65703dc]
- Updated dependencies [42aab0c]
- Updated dependencies [ac18636]
- Updated dependencies [5d3b9b7]
- Updated dependencies [adb1290]
- Updated dependencies [3f575e2]
- Updated dependencies [a0bb229]
- Updated dependencies [aedb49f]
- Updated dependencies [9a3e262]
- Updated dependencies [067cf55]
- Updated dependencies [b750660]
- Updated dependencies [5b5d307]
- Updated dependencies [dc881e4]
- Updated dependencies [9c4c2ff]
- Updated dependencies [0a05da3]
- Updated dependencies [3e108b4]
- Updated dependencies [f4e98a4]
- Updated dependencies [b323f97]
- Updated dependencies [0bb71da]
- Updated dependencies [fa5c2d9]
- Updated dependencies [4810ef4]
- Updated dependencies [4bda721]
- Updated dependencies [b29a94e]
- Updated dependencies [5531792]
- Updated dependencies [c129ce1]
- Updated dependencies [43bf365]
- Updated dependencies [c8f84f3]
- Updated dependencies [c0d43ee]
- Updated dependencies [d73bd9f]
- Updated dependencies [4ee45ab]
- Updated dependencies [b98bad7]
- Updated dependencies [0d377ec]
- Updated dependencies [435c248]
- Updated dependencies [e1e7241]
- Updated dependencies [977164c]
- Updated dependencies [9aed377]
- Updated dependencies [c491f93]
- Updated dependencies [aadb086]
- Updated dependencies [b1bbd39]
- Updated dependencies [8934e48]
- Updated dependencies [e4a8c4f]
- Updated dependencies [aeda396]
- Updated dependencies [c1da54a]
- Updated dependencies [aeda396]
- Updated dependencies [e30b99b]
- Updated dependencies [d8dc6bf]
- Updated dependencies [e4a8c4f]
- Updated dependencies [a791e92]
- Updated dependencies [09f0c86]
- Updated dependencies [d11dc30]
- Updated dependencies [5ad7bc0]
- Updated dependencies [481218b]
- Updated dependencies [f8172cf]
- Updated dependencies [e5395a6]
- Updated dependencies [cd7ffdb]
- Updated dependencies [8ced7e2]
- Updated dependencies [5ed6215]
- Updated dependencies [9cacd4b]
- Updated dependencies [f95e342]
- Updated dependencies [d6ba47e]
- Updated dependencies [fcc5602]
- Updated dependencies [fcc5602]
- Updated dependencies [880cbbf]
- Updated dependencies [2932eb2]
- Updated dependencies [c1a3072]
- Updated dependencies [968362b]
- Updated dependencies [fd2cbc8]
- Updated dependencies [f4bfab5]
- Updated dependencies [e6c888e]
- Updated dependencies [fcc5602]
- Updated dependencies [3cf6a17]
- Updated dependencies [c5e5476]
- Updated dependencies [56089ae]
- Updated dependencies [d7de41f]
- Updated dependencies [f544aeb]
- Updated dependencies [c8b8348]
- Updated dependencies [1e1d4c6]
- Updated dependencies [33b9074]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [ccd6f25]
- Updated dependencies [527f214]
- Updated dependencies [42169f9]
- Updated dependencies [6d2bb1e]
- Updated dependencies [c4304d4]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [edfe71a]
- Updated dependencies [1a03017]
- Updated dependencies [6a9cd12]
- Updated dependencies [be3711c]
- Updated dependencies [4f03b5d]
- Updated dependencies [c0555fb]
- Updated dependencies [094ba4d]
- Updated dependencies [7d598c5]
- Updated dependencies [6d2bb1e]
- Updated dependencies [cff801a]
- Updated dependencies [ff4504e]
- Updated dependencies [cbb78ec]
- Updated dependencies [0ae8b0c]
- Updated dependencies [d897c83]
- Updated dependencies [8078d25]
- Updated dependencies [c428e9e]
- Updated dependencies [bf94421]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [7645aaa]
- Updated dependencies [7dd8e23]
- Updated dependencies [e265bdc]
- Updated dependencies [24bca7a]
- Updated dependencies [0f60e3d]
- Updated dependencies [768acf7]
- Updated dependencies [4bf376e]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [45e100f]
- Updated dependencies [6ab962a]
- Updated dependencies [6ab962a]
- Updated dependencies [0e01d7f]
- Updated dependencies [70076bc]
- Updated dependencies [f8f4954]
- Updated dependencies [b1c09d3]
- Updated dependencies [fa9657c]
- Updated dependencies [f5b75cb]
- Updated dependencies [f41f7ed]
- Updated dependencies [4b3a525]
- Updated dependencies [15e923d]
- Updated dependencies [4c8749c]
- Updated dependencies [9057ecb]
- Updated dependencies [2823dca]
- Updated dependencies [1c43dbf]
- Updated dependencies [a3b1735]
- Updated dependencies [d01d5a2]
- Updated dependencies [bcc5c05]
- Updated dependencies [e11a52e]
- Updated dependencies [3744131]
- Updated dependencies [5477214]
- Updated dependencies [594d4ce]
- Updated dependencies [7e5b389]
- Updated dependencies [2e7bd80]
- Updated dependencies [6c3e486]
- Updated dependencies [e7bee92]
- Updated dependencies [7affd45]
- Updated dependencies [bef9c67]
- Updated dependencies [470d4be]
- Updated dependencies [2668893]
- Updated dependencies [7e5b389]
- Updated dependencies [1e9c740]
- Updated dependencies [586b6c1]
- Updated dependencies [53fb0eb]
- Updated dependencies [47fa777]
- Updated dependencies [47fa777]
- Updated dependencies [fd2cbc8]
- Updated dependencies [9566a40]
- Updated dependencies [9566a40]
- Updated dependencies [68d5da4]
- Updated dependencies [7d67497]
- Updated dependencies [5fa6d0a]
- Updated dependencies [fc665a9]
- Updated dependencies [bb8b8cb]
- Updated dependencies [5fa6d0a]
- Updated dependencies [9566a40]
- Updated dependencies [68d5da4]
- Updated dependencies [914ba92]
- Updated dependencies [6a9a3dc]
- Updated dependencies [4d469aa]
- Updated dependencies [419b1f1]
- Updated dependencies [a3136aa]
- Updated dependencies [5b156c6]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [f976095]
- Updated dependencies [4d31cf0]
- Updated dependencies [af132bc]
- Updated dependencies [2d57c94]
- Updated dependencies [f004638]
- Updated dependencies [3c27e36]
- Updated dependencies [3c27e36]
- Updated dependencies [ce5d609]
- Updated dependencies [9333b1a]
- Updated dependencies [fc62432]
- Updated dependencies [dd5a540]
- Updated dependencies [85d3d17]
- Updated dependencies [921d4f8]
- Updated dependencies [4a4d7c9]
- Updated dependencies [305f0ce]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [8602bbc]
- Updated dependencies [a3958dc]
- Updated dependencies [6fcc7aa]
- Updated dependencies [0e80f73]
- Updated dependencies [c873b55]
- Updated dependencies [aedb49f]
- Updated dependencies [31cd706]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [d58694b]
- Updated dependencies [74e37d7]
- Updated dependencies [8f61f88]
- Updated dependencies [231eec5]
- Updated dependencies [6355d18]
- Updated dependencies [fcfefd4]
- Updated dependencies [eeb7c5a]
- Updated dependencies [44848fe]
- Updated dependencies [c4d5642]
- Updated dependencies [aba9531]
- Updated dependencies [c25237f]
- Updated dependencies [b934739]
- Updated dependencies [f1e9773]
- Updated dependencies [b822d40]
- Updated dependencies [88a19c0]
- Updated dependencies [44848fe]
- Updated dependencies [48e0ecd]
- Updated dependencies [c8ed2ce]
- Updated dependencies [f5e0446]
- Updated dependencies [62aede0]
- Updated dependencies [dc3eb53]
- Updated dependencies [f6c305d]
- Updated dependencies [2a7e9e0]
- Updated dependencies [139f3f0]
- Updated dependencies [e0f4c91]
- Updated dependencies [00a1f20]
- Updated dependencies [9c46d22]
- Updated dependencies [6451f0c]
- Updated dependencies [3dab4ca]
- Updated dependencies [c8ed2ce]
- Updated dependencies [f3a1232]
- Updated dependencies [d55c488]
- Updated dependencies [56fda8d]
- Updated dependencies [e04e543]
- Updated dependencies [5c778a0]
- Updated dependencies [162f816]
- Updated dependencies [f88d616]
- Updated dependencies [3cb3a67]
- Updated dependencies [a97fe65]
- Updated dependencies [c60fc3d]
- Updated dependencies [1c2c1ac]
- Updated dependencies [834d2ca]
- Updated dependencies [457fbc3]
- Updated dependencies [1e80440]
- Updated dependencies [d3b20b9]
- Updated dependencies [86b5903]
- Updated dependencies [647b21c]
- Updated dependencies
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [2076b1b]
- Updated dependencies [429e80c]
- Updated dependencies [49b3b13]
- Updated dependencies [bd25e62]
- Updated dependencies [b425d50]
- Updated dependencies [d962a91]
- Updated dependencies [46ec294]
- Updated dependencies [17d184b]
- Updated dependencies [19387a6]
- Updated dependencies [cabffe5]
- Updated dependencies [f92300d]
- Updated dependencies [07f5db2]
- Updated dependencies [16eca51]
- Updated dependencies [08512ea]
- Updated dependencies [e0bea5a]
- Updated dependencies [82f3868]
- Updated dependencies [6c1ea88]
- Updated dependencies [83ad38f]
- Updated dependencies [82e481d]
- Updated dependencies [87a8b06]
- Updated dependencies [bfc26b4]
- Updated dependencies [d569abf]
- Updated dependencies [36a20d4]
- Updated dependencies [410ba5e]
- Updated dependencies [4e4ddb5]
- Updated dependencies [9d459cd]
- Updated dependencies [76ca845]
- Updated dependencies [b835405]
- Updated dependencies [bf1cf7b]
- Updated dependencies [c3e773c]
- Updated dependencies [8558f40]
- Updated dependencies [fa8902c]
- Updated dependencies [96de590]
- Updated dependencies [0ac8104]
- Updated dependencies [9bbe3e4]
- Updated dependencies [0c77c8d]
- Updated dependencies [fd2cbc8]
- Updated dependencies [56f8264]
- Updated dependencies [1c6f913]
- Updated dependencies [f20931c]
- Updated dependencies [2241860]
- Updated dependencies [5d7b7b8]
- Updated dependencies [447f742]
- Updated dependencies [0fe19aa]
- Updated dependencies [5339aec]
- Updated dependencies [3a71a1a]
- Updated dependencies [a979682]
- Updated dependencies [d8c22e6]
- Updated dependencies [f11549d]
- Updated dependencies [ab56471]
- Updated dependencies [86b43d1]
- Updated dependencies [eaefc65]
- Updated dependencies [8cce06e]
- Updated dependencies [16d4fab]
- Updated dependencies [edcc040]
- Updated dependencies [1ceadbf]
- Updated dependencies [a47e5ed]
- Updated dependencies [6829ab9]
- Updated dependencies [865ccae]
- Updated dependencies [a47e5ed]
- Updated dependencies [eb82ac9]
- Updated dependencies [795f517]
- Updated dependencies [a26f70d]
- Updated dependencies [aedb49f]
- Updated dependencies [95da921]
- Updated dependencies [6ac9c99]
- Updated dependencies [f39b469]
- Updated dependencies [e752074]
- Updated dependencies [8b73d9a]
- Updated dependencies [002ff57]
- Updated dependencies [31dd479]
- Updated dependencies [2557ab3]
- Updated dependencies [7a7ea82]
- Updated dependencies [df1d23c]
- Updated dependencies [ca663c7]
- Updated dependencies [e01f958]
- Updated dependencies [a23923e]
- Updated dependencies [9246f97]
- Updated dependencies [843859b]
- Updated dependencies [4816dc3]
- Updated dependencies [97cce9d]
- Updated dependencies [6bfce5e]
- Updated dependencies [9f9a61a]
- Updated dependencies [b646c27]
- Updated dependencies [850db0a]
- Updated dependencies [ef3ebdd]
- Updated dependencies [0828a03]
- Updated dependencies [b92bf56]
- Updated dependencies [0828a03]
- Updated dependencies [f23829c]
- Updated dependencies [7dadcf2]
- Updated dependencies [87e8475]
- Updated dependencies [9521334]
- Updated dependencies [0177219]
- Updated dependencies [670aeb3]
- Updated dependencies [6a9b37e]
- Updated dependencies [12cfcfc]
- Updated dependencies [f86aaa2]
- Updated dependencies [415e5b8]
- Updated dependencies [033c46f]
- Updated dependencies [e68cb62]
- Updated dependencies [29135cb]
- Updated dependencies [4e54b4e]
- Updated dependencies [4e54b4e]
- Updated dependencies [4e54b4e]
- Updated dependencies [16e4b0b]
- Updated dependencies [7bc2c18]
- Updated dependencies [fb69a95]
- Updated dependencies [a45338c]
- Updated dependencies [fb69a95]
- Updated dependencies [3f575e2]
- Updated dependencies [4f9848f]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [7cace1d]
- Updated dependencies [a86bd34]
- Updated dependencies [c11f37e]
- Updated dependencies [cb6e47b]
- Updated dependencies [e39dbc5]
- Updated dependencies [1c0046a]
- Updated dependencies [a34f319]
- Updated dependencies [cbcd314]
- Updated dependencies [9e23aea]
- Updated dependencies [dee342f]
- Updated dependencies [98d2f9a]
- Updated dependencies [cf2ad81]
- Updated dependencies [e0f4c91]
- Updated dependencies [d455bd2]
- Updated dependencies [12df18a]
- Updated dependencies [62aede0]
- Updated dependencies [bda75b2]
- Updated dependencies [5bf7f01]
- Updated dependencies [7293e22]
- Updated dependencies [6bdf14d]
- Updated dependencies [bfc26b4]
- Updated dependencies [2f2e3ca]
- Updated dependencies [a9a0abc]
- Updated dependencies [880ed50]
- Updated dependencies [6975d7b]
- Updated dependencies [6bea0c5]
- Updated dependencies [8635c1a]
- Updated dependencies [7e90922]
- Updated dependencies [78dd590]
- Updated dependencies [d3f717d]
- Updated dependencies [1a9548b]
- Updated dependencies [27704ec]
- Updated dependencies [60c082d]
- Updated dependencies [46ec294]
- Updated dependencies [ae15ab8]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [4c592ae]
- Updated dependencies [6153ae7]
- Updated dependencies [3551ece]
- Updated dependencies [fd2cbc8]
- Updated dependencies [959f804]
- Updated dependencies [6b5336b]
- Updated dependencies [dc881e4]
- Updated dependencies [4aaefe7]
- Updated dependencies [f3130d5]
- Updated dependencies [95b6eb4]
- Updated dependencies [5a94e2b]
- Updated dependencies [3871e2f]
- Updated dependencies [4377fe2]
- Updated dependencies [685bc3d]
- Updated dependencies [4b0b9df]
- Updated dependencies [a23ebea]
- Updated dependencies [fd2cbc8]
- Updated dependencies [c62a3d3]
- Updated dependencies [67cb364]
- Updated dependencies [f9427e6]
- Updated dependencies [02f9570]
- Updated dependencies [8fda190]
- Updated dependencies [368fb5f]
- Updated dependencies [dd7e196]
- Updated dependencies [8ec6662]
- Updated dependencies [963f8fd]
- Updated dependencies [ba59515]
- Updated dependencies [7a75fd1]
- Updated dependencies [e063817]
- Updated dependencies [de71f7d]
- Updated dependencies [b2d7ddb]
- Updated dependencies [87d7436]
- Updated dependencies [ae7d97c]
- Updated dependencies [95ca540]
- Updated dependencies [8d7296a]
- Updated dependencies [d6f8aac]
- Updated dependencies [1f05956]
- Updated dependencies [c4f5447]
- Updated dependencies [c4f5447]
- Updated dependencies [9566a40]
- Updated dependencies [129da4b]
- Updated dependencies [cd410a7]
- Updated dependencies [29f3da2]
- Updated dependencies [b70bc7f]
- Updated dependencies [a8efdf5]
- Updated dependencies [6a423ea]
- Updated dependencies [774e9cc]
- Updated dependencies [9e8b91e]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [4c6e74f]
- Updated dependencies [34b8a3f]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [a0d7dfc]
- Updated dependencies [7d77794]
- Updated dependencies [a5c1865]
- Updated dependencies [0d977b8]
- Updated dependencies [01d3e39]
- Updated dependencies [6494d25]
- Updated dependencies [30bf620]
- Updated dependencies [41f0773]
- Updated dependencies [371b695]
- Updated dependencies [0c18df0]
- Updated dependencies [d268d21]
- Updated dependencies [95cd658]
- Updated dependencies [c4783b4]
- Updated dependencies [ce8655e]
- Updated dependencies [edcb456]
- Updated dependencies [f2b94bc]
- Updated dependencies [4198fea]
- Updated dependencies [0ac8104]
- Updated dependencies [475c725]
- Updated dependencies [adca5ed]
- Updated dependencies [5dd240d]
- Updated dependencies [8b01b26]
- Updated dependencies [2c0f2fe]
- Updated dependencies [c7db707]
- Updated dependencies [ca65c7b]
- Updated dependencies [987dd51]
- Updated dependencies [d2002e0]
- Updated dependencies [904ff6b]
- Updated dependencies [812c469]
- Updated dependencies [f71667e]
- Updated dependencies [12816b7]
- Updated dependencies [6803209]
- Updated dependencies [f857c86]
- Updated dependencies [5b8e066]
- Updated dependencies [f62be4d]
- Updated dependencies [f776161]
- Updated dependencies [087e02c]
- Updated dependencies [f873d0e]
- Updated dependencies [5046776]
- Updated dependencies [232d77f]
- Updated dependencies [0f2cc79]
- Updated dependencies [542e4e2]
- Updated dependencies [abdc064]
- Updated dependencies [5b08bd0]
- Updated dependencies [2eb84fc]
- Updated dependencies [413e38c]
- Updated dependencies [55fd480]
- Updated dependencies [aec0cec]
- Updated dependencies [3e39fea]
- Updated dependencies [eb070dc]
- Updated dependencies [42ec713]
- Updated dependencies [a9b8fbb]
- Updated dependencies [73f1cf1]
- Updated dependencies [cbc7e4b]
- Updated dependencies [0d0c238]
- Updated dependencies [5354da3]
- Updated dependencies [787ca7b]
- Updated dependencies [721585e]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/routing@2.0.0
  - @weasel-js/core@2.0.0
  - @weasel-js/stroke@2.0.0
  - @weasel-js/geom@2.0.0
  - @weasel-js/gestures@2.0.0
  - @weasel-js/renderer@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0
  - @weasel-js/cursor@2.0.0
  - @weasel-js/react@2.0.0
  - @weasel-js/icons@2.0.0
  - @weasel-js/prefs-schema@2.0.0
  - @weasel-js/select@2.0.0
