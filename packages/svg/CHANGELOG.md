# @weasel-js/svg

## 2.1.0

### Minor Changes

- 3e993a6: `parseSvg` carries `animation-composition: add` and `accumulate` onto an element's own value, for numeric properties and `transform`.
  
  An animation that composites onto another animation of the same property still replaces it, with a warning: a clip cannot stack two tracks on one target by addition.
  
  <!-- entry: new -->
- 3e993a6: `parseSvg` imports a CSS `transform` animation of several functions, interpolated as a browser interpolates it.
  
  Neighboring keyframes that list the same primitives go function by function; others go through a decomposed matrix. The track names `<id>.transform.css:<schema>` and moves the element's whole transform, and `svgClipBinder` binds it. A CSS transform animation no longer imports as `<id>.transform.rotate` and the other SMIL-type names, and it starts or ends at the element's own `transform` where its keyframes give none.
  
  <!-- entry: rank=10 new data -->
- 3e993a6: `parseSvg` places a CSS animation's `transform-origin` in the box its `transform-box` names, percentages and keywords included.
  
  `fill-box`, `stroke-box` and `view-box` are read, and `content-box` and `border-box` as an SVG element reads them. Scales and skews turn about the origin as rotations do.
  
  <!-- entry: new -->
- bb7282a: An imported CSS animation whose `animation-composition` is `add` or `accumulate` adds onto an earlier animation of the same number, opacity or list property, rather than replacing it.
  
  <!-- entry: new fix -->
- 251e205: Imported SMIL `<animateMotion>` moves its element along its `path`, `<mpath>` or `values` at one speed, as a
  browser plays it, where it used to be dropped with a warning. The move applies in the element's parent's space,
  outside its own `transform`, through the binder's `<id>.transform.motion` track. `rotate` and `keyPoints` are
  still warned and left out.
  
  <!-- entry: new fix -->
- 91409bd: An imported SMIL animation with several times in its `begin` list plays again at each, restarting as `restart` says, rather than once at the earliest.
  
  <!-- entry: new fix -->
- 91409bd: An imported SMIL animation of a number or a list that repeats for good with `accumulate="sum"` adds each pass onto the one before, as a browser plays it.
  
  <!-- entry: new fix -->
- be5c669: `svgClipBinder` scales a group's animated stroke lengths on an unanimated child by the transform baked into it.
  
  `SvgAnimatedFrom`'s `stroke` and stroke-length entries carry `scale`, how much the parse scaled the node's lengths.
  
  <!-- entry: fix visual api -->
- 91409bd: Imported SMIL plays two animations of one attribute as a browser does: the later begin stands over the earlier, frozen or not, and an additive one adds onto what the other shows.
  
  <!-- entry: new fix -->
- 63ae732: `addSvgDrafts` opens a file's drafts into a scene, each root on its saved page, locks restored, and path effects live.
  
  ```ts
  const drafts = svgNodesToKitDrafts(parseSvg(text), () => scene.mintId());
  scene.batch('Open', () => addSvgDrafts(scene, drafts, { layer: 'main', pages: true }));
  ```
  
  `svgDraftSpecs` takes `pathEffects` (a scene's `registeredPathEffects`) to do the same for a caller adding specs itself; an effect whose sources the file does not hold opens as the paths it shows. Its specs' type is exported as `SvgDraftSpec`.
  
  <!-- entry: rank=10 new api -->
- bb8edda: `@weasel-js/svg/animate` writes a clip out as an SVG animated by CSS keyframes or by SMIL.
  
  `serializeCssAnimatedSvg(nodes, clip)` and `serializeSmilAnimatedSvg(nodes, clip)` take the same arguments. Each sampled track named `<id>.<property>`, as the SVG import names them, runs on the node with that id: as one `@keyframes`, or as one `<animate>` inside the node's element; a property the element cannot take is skipped with a warning. Either file parses back to a clip that plays the same, with a trim read back as the dash it is drawn with. A trim is drawn as one dash on `pathLength="1"` across every subpath, hidden while the trimmed span is empty; an edge with no track rests at the node's own trim. `dashTracksOf(clip)` gives that lowering on its own.
  
  `serializeCssAnimatedSvg(nodes, clip, { reducedMotion: 'end' })` shows a viewer who asks for reduced motion the clip's last frame, with no animation; the default, `'animate'`, plays it for everyone.
  
  <!-- entry: rank=10 new api -->
- f49bc07: `svgClipBinder` resolves `<id>.display`, which shows an element at 1 and hides it at 0, as a nested timeline's `shown` needs.
  
  `SvgClipScene` now asks for `isHidden` and `setHidden`, which a core `Scene` has: a committed 0 hides the element's node, and a shown one hides each leaf under it for that frame.
  
  <!-- entry: api new -->
- f49bc07: `svgClipBinder` binds `<id>.trim.start` and `<id>.trim.end` to the stroke of element `id` when given `trims`.
  
  ```ts
  const binder = svgClipBinder(scene, parsed, drafts, { trims: animator.trimOverrides });
  ```
  
  <!-- entry: api -->
- fb4ded0: `svgClipBinder` plays an imported SVG's SMIL on the scene nodes it was unpacked into.
  
  It binds `ParseResult.clip`'s tracks to the nodes `svgNodesToKitDrafts` drafted from the same parse: an element's `opacity` fades every leaf under it, `fill`, `stroke` and their opacities repaint the element and every node taking that paint from it, `stroke-width` and the dash attributes move a shape's stroke, geometry attributes (`r`, `cx`, `width`, `points`, `d`, …) are lowered again each frame, and `<animateTransform>` moves the pose of every leaf the element reaches, nested animated transforms composing. Drafts now carry `source`, the id of the element each came from, a leaf an animated opacity reaches carries `fade`, and a node whose paint an animated element moves carries `animatedFrom`, which `parseSvg` also sets on its nodes.
  
  ```ts
  const parsed = parseSvg(text);
  const drafts = svgNodesToKitDrafts(parsed, () => scene.mintId());
  for (const spec of svgDraftSpecs(drafts, { layer, composition: scene.composition })) scene.add(spec);
  animator.timeline(bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)));
  ```
  
  <!-- entry: rank=10 new api -->
- 63ae732: `exportDocumentSvg` writes a whole document as an SVG file weasel reopens as the scene it was, every page clipped to itself.
  
  ```ts
  const svg = await exportDocumentSvg(scene, { title: 'Poster', background: '#ffffcc' });
  // A selection, fitted to its ink, read when called so a Cut right after does not empty it:
  const copied = await exportDocumentSvg(scene, { roots: selection.current });
  ```
  
  `documentSvgNodes` is the node tree it writes, for a caller serializing on its own. `namespaces` and `documentMeta` add an app's own vocabulary beside the scene's.
  
  <!-- entry: rank=20 api new data pick -->
- de0d29a: A SMIL `fill-opacity` or `stroke-opacity` animation that starts at 0 keeps a translucent color's own alpha, rather than ending fully opaque.
  
  `SvgAnimatedFrom`'s `fill-opacity` and `stroke-opacity` entries carry `alpha`, the color's own, and a draft's `fade.unfaded` paints are without the animated opacity.
  
  <!-- entry: fix visual api -->
- 63ae732: `svgNodesFromKit` takes `stamp(id, written)` to decorate the element a node writes as itself, apart from its children's group.
  
  <!-- entry: api -->
- dc0642f: `parseSvg` carries a CSS animation's `linear()` timing function into the clip, where it used to warn and play the span straight.
  
  <!-- entry: new data -->
- dc0642f: `parseSvg` carries a CSS animation's `steps(n, jump-both)` and `steps(n, jump-none)` into the clip, and runs them backward on an alternate pass, where it used to read them as `steps(n, end)`.
  
  <!-- entry: new data -->
- e305a48: `parseSvg` keeps each element's `id` on its node, and `serializeSvg` writes it back, so an animation or a stylesheet can name the node.
  
  A copy a `<use>` draws takes the `<use>`'s own `id`, never the copied element's.
  
  <!-- entry: new api data -->
- 4fde1b4: Declared namespace metadata keeps text between child elements, and the order of sibling elements, through `parseSvg` and `serializeSvg`.
  
  `NamespacedElement` and each `NamespaceMeta` bucket gain an optional `content`, the element's text pieces and child references (`{ text }` or `{ child, index }`, exported as `NamespacedContent`) in document order. `parseSvg` sets it only where grouping by name would lose the order, and `serializeSvg` follows it when present; readers by tag keep working.
  
  <!-- entry: fix api data -->
- dacede5: `parseSvg` reads an SVG's CSS animations (`@keyframes` and `animation`) into `ParseResult.clip`, beside its SMIL.
  
  Each property an animation moves becomes a track named as SMIL's are, `<id>.<property>` or `<id>.transform.<type>`, so `svgClipBinder` plays them the same way. Iteration count, direction, delay, fill mode and timing functions are laid out as keys. A transform of one function throughout imports, with a `transform-origin` in px. `linear()` easing, `steps()` that jump at both ends or neither, a percentage origin, and a transform of several functions are each reported in `warnings` rather than carried.
  
  <!-- entry: rank=5 new -->
- a485517: `parseSvg` reads a document's SMIL animation into `clip`, an animator clip naming each node and attribute it moves.
  
  `<animate>`, `<set>` and `<animateTransform>` become sampled tracks named `<node id>.<attribute>` or `<node id>.transform.<type>`, with `begin` (offsets and other animations' begins and ends), `dur`, `repeatCount`, `repeatDur`, `end`, `fill`, `values`, `from`/`to`/`by`, `keyTimes`, `keySplines` and every `calcMode` mapped. What the clip cannot carry, such as an event-timed begin, `animateMotion` or an additive animation, is listed in `warnings`. `@weasel-js/animator` is now a peer dependency.
  
  <!-- entry: rank=5 new api -->
- 63ae732: An SVG file keeps names, locks, generators, corners, text frames, pages, and backgrounds under the `wzs:` namespace, read back by default.
  
  `parseSvg` always collects `wzs:`; `svgDocumentPages(parsed)` and `svgDocumentBackground(parsed)` read a file's page list and background color. `SCENE_META_NAMESPACES`, `sceneMetaOf`, `withSceneMeta`, and `generatorAttrs` read and write the vocabulary on a node.
  
  <!-- entry: rank=10 new api data -->
- bb8edda: `serializeSvg` takes `decorate`, which adds a `<style>` to the document and, per node id, attributes and children to that node's element.
  
  ```ts
  serializeSvg(nodes, {
    decorate: {
      style: '#a { opacity: 0.5 }',
      attrsOf: (id) => (id === 'a' ? { pathLength: '1' } : undefined),
      childrenOf: (id) => (id === 'a' ? '<animate attributeName="opacity" values="0;1" dur="1s"/>' : undefined),
    },
  });
  ```
  
  `style` and `childrenOf` are written as given; attribute values are escaped, and replace an attribute of the same name the element already has.
  
  <!-- entry: api -->
- 70d85c6: An imported SMIL animation with `accumulate="sum"` starts each repeat where the one before it ended.
  
  One that repeats forever still plays each repeat from its first value, with a warning.
  
  <!-- entry: new data -->
- 70d85c6: An imported SMIL animation with `additive="sum"` adds to the attribute, and an `<animateTransform>` with it composes onto the element's own transform.
  
  A later `<animateTransform>` that does not add replaces what comes before it, as a browser shows it. An additive animation of an attribute another animation already moves is still warned: it is imported adding to the attribute, not to that animation's value.
  
  <!-- entry: new data -->
- 1728567: An imported SMIL animation repeating forever on its own period keeps repeating, as a nested timeline looping its pass, and the clip plays for good.
  
  Where every animation repeats forever from 0 on one period the clip still loops on it, as before. A SMIL loop beside CSS animations that do not share its period now nests the same way rather than playing once.
  
  <!-- entry: new data -->
- d838011: An imported SMIL animation can begin or end on another's repeat, `begin="a.repeat(2)+100ms"`.
  
  <!-- entry: new data -->
- 4cca181: `@weasel-js/svg` exports `TextLayoutOf`, the type of `svgBoundsOf`'s `layoutOf` argument: the lines a text node lays out into, as `SerializeOptions.textLayout` gives them.
  
  <!-- entry: api -->

### Patch Changes

- 803aeac: The CSS, SMIL and Lottie writers write `easeInBounce`, `easeOutBounce` and `easeInOutBounce` exactly, as a key at each contact and peak eased by a quadratic bezier, rather than as `linear()` points within 0.001.
  
  <!-- entry: behavior data -->
- 3e993a6: `parseSvg` lets the later of the `animation` shorthand and an `animation-*` longhand win, by the cascade's order, as a browser does.
  
  <!-- entry: fix -->
- 94f4a56: A mesh gradient fixed to the screen, or to its node, stays that way through an SVG export and import.
  
  <!-- entry: fix data -->
- 13eac61: `parseSvg` adds a SMIL `by` animation with `additive="sum"` onto the element's own value once, so it moves from that value by `by`.
  
  <!-- entry: fix -->
- 4ecedc4: A SMIL path morph reads an arc's flags written together with its next number, as in `A10 10 0 0120 0`.
  
  <!-- entry: fix visual -->
- 2616acb: A SMIL path morph between arcs whose flags differ writes each flag as 0 or 1, never a fraction.
  
  <!-- entry: fix visual -->
- 50c4cb0: `svgClipBinder` moves a clipped group's clip with its artwork when the group's transform animates.
  
  <!-- entry: fix visual -->
- ba58272: `svgClipBinder` paints an animated `fill` or `stroke` at each sampled color's own alpha, not the first color's as well.
  
  An animation from `rgba(255,0,0,0.5)` to blue ends opaque.
  
  `SvgAnimatedFrom`'s `fill` and `stroke` entries now carry `alpha`, their color's own.
  
  <!-- entry: fix visual -->
- 13f3f9c: A SMIL spline animation that ends partway through a pass eases into the value it ends on along its own curve, rather than straight.
  
  <!-- entry: fix visual -->
- 40d0ebd: `parseSvg` places a SMIL animation timed through a chain that comes back to another, once that other has a time.
  
  <!-- entry: fix -->
- 864167a: A SMIL or CSS `stroke-dasharray` animation between patterns of different lengths interpolates, as browsers animate one.
  
  Each pattern is repeated out to a common length, which draws the same dashes.
  
  <!-- entry: fix visual -->
- 4322e6c: `parseSvg` reads a SMIL `display` animation as 1 or 0, so `svgClipBinder` plays it rather than throwing between keys.
  
  <!-- entry: fix -->
- d39d617: `parseSvg` orders SMIL animations as the document does, so the later of an overlapping `<set>` and `<animate>` wins.
  
  <!-- entry: fix -->
- 494d0a2: `parseSvg` imports nothing for a SMIL animation whose `end` is at or before its `begin`.
  
  Of several ends, it takes the first at or after the begin.
  
  <!-- entry: fix -->
- 6187028: `parseSvg` loops a finitely repeated SMIL pass in a nested timeline, so a short cycle repeated for hours makes few keys.
  
  An animation that accumulates is still laid out pass by pass, up to 10,000 keys; past that it is imported without accumulating, with a warning.
  
  <!-- entry: fix perf data -->
- e828934: `parseSvg` warns and leaves out a SMIL animation whose `href` names another document, rather than animating its parent.
  
  <!-- entry: fix -->
- 019b15e: A SMIL animation with no `dur`, such as a `<set>`, holds its value from its begin until its end, or for good where it has none.
  
  <!-- entry: fix visual -->
- 1f440d2: `parseSvg` leaves out, warned, a SMIL animation that begins at the end of one that never ends, rather than scheduling it at infinity.
  
  <!-- entry: fix -->
- a0e849c: `parseSvg` warns and leaves out SMIL `keyTimes` that do not start at 0, rise, and end at 1 where the values interpolate.
  
  <!-- entry: fix -->
- c4a846d: `parseSvg` ends a SMIL animation's active duration at its `max`, and warns of a `min` it would need to lengthen one.
  
  <!-- entry: fix -->
- cfbbca2: A looping SMIL path morph whose shapes differ in commands from the path's own `d` no longer keeps every frame's path.
  
  <!-- entry: fix perf -->
- 0b922eb: `svgClipBinder` keeps a non-scaling stroke's animated dashes and dash offset in the stroke's own units.
  
  <!-- entry: fix visual -->
- 639c264: `parseSvg` times a SMIL animation with `calcMode="paced"` by the distances between its values, ignoring any `keyTimes`, as SMIL does.
  
  <!-- entry: fix -->
- 1fd92b6: A SMIL path morph interpolates two paths when one repeats a command implicitly and the other writes it out.
  
  <!-- entry: fix visual -->
- f3deaeb: A SMIL path morph that ends partway through a pass ends on the shape it has reached there, rather than on the last key before it.
  
  <!-- entry: fix visual -->
- 370c0ec: A SMIL path morph keeps coordinates smaller than a millionth, which a small viewBox magnifies, rather than rounding them to zero.
  
  <!-- entry: fix visual -->
- 7825a1d: `svgClipBinder` shows a SMIL `points` value with another count of points than the shape started with.
  
  <!-- entry: fix visual -->
- dc5be33: svg's Chromium comparison of a repeat-timed SMIL begin allows for Chromium handling the repeat event a frame late.
  
  <!-- entry: internal -->
- e109ea4: `parseSvg` leaves out, warned, a SMIL animation that begins at another's `repeat(0)`, an event that never fires.
  
  <!-- entry: fix -->
- ff48790: An `evenodd` shape whose own transform starts singular, such as `scale(0)`, keeps its fill rule as it grows.
  
  <!-- entry: fix visual -->
- a438f71: `parseSvg` imports an `<animateTransform>` given only `by`, moving the element by `by` from its own transform.
  
  <!-- entry: fix -->
- bc449f7: `svgClipBinder`'s transform targets keep an edit made to a node after binding, such as a resize, when they commit.
  
  <!-- entry: fix -->
- 754f36b: An `<animateTransform>` without `fill="freeze"` returns the element to its own transform at its end.
  
  <!-- entry: fix visual -->
- e5078bb: Of two `animateTransform`s on one element, the import gives the later-beginning one priority, as SMIL does.
  
  <!-- entry: fix visual -->
- a438f71: `parseSvg` starts an `<animateTransform>` given only `to` from the element's own transform of that type.
  
  <!-- entry: fix -->
- eb8c46b: `parseSvg` leaves out, with a warning, a SMIL animation whose `from` it cannot read, rather than starting it from the element's own value.
  
  <!-- entry: fix -->
- 7ed4203: `svgClipBinder` moves every shape a `<use>` of a group draws with an animated paint the `<use>` inherits.
  
  <!-- entry: fix visual -->
- 7ed4203: `svgClipBinder` leaves a `<use>`'s referenced shape's own paint alone when a paint around the `<use>` animates.
  
  <!-- entry: fix visual -->
- 462c916: `svgClipBinder` scales a shape with no size when bound, such as an `r="0"` circle, as the import scaled the rest.
  
  <!-- entry: fix visual -->
- 50ec7ed: A saved path stroke aligned inside or outside its edge with a `{ px }` width keeps that screen width at any display size. One with per-vertex widths, a nib, a trim, or a marker is still written as its outline, with a warning that its width scales with the SVG.
  
  <!-- entry: fix visual -->
- defe8ae: An imported SMIL or CSS animation of `stroke-dasharray` reads `none` in any case, as a static `stroke-dasharray` does.
  
  <!-- entry: fix -->
- 7b37ddc: An imported SMIL or CSS animation that sets `display` to `NONE`, in any case, hides the element.
  
  <!-- entry: fix -->
- defe8ae: An imported dash animation from an odd to an even dash list, such as `4` to `8 8`, interpolates, the odd list repeated as SVG draws it.
  
  <!-- entry: fix visual -->
- defe8ae: Imported stroke width, dash, and dash offset animations read every length a static stroke takes, `em` included.
  
  <!-- entry: fix -->
- f7748c1: A CSS or SMIL animation of a paint set to `currentColor` starts and rests at the color it computes to.
  
  <!-- entry: fix -->
- f7748c1: A CSS or SMIL animation of a stroke length set in `em` or `ex`, on the element or a group above it, starts and rests at the length it computes to.
  
  <!-- entry: fix -->
- f7748c1: A CSS animation imported by `parseSvg` starts from a property's initial value where author CSS sets it to `revert`, not from the presentation attribute it reverts.
  
  <!-- entry: fix -->
- b0a0685: An invalid `animation-*` longhand, such as `animation-iteration-count: auto`, is ignored on import and the `animation` shorthand's value kept, rather than importing an endless loop or a default.
  
  <!-- entry: fix data -->
- 349c005: An `animation` shorthand such as `spin 1s none` imports the `spin` animation, reading `none` as its fill mode, as a browser does.
  
  <!-- entry: fix data -->
- fc53c44: `parseSvg` imports a SMIL or CSS animation of a shape's length written in percentages or units, such as a `to` animation of a `width="50%"` rect, reading each value as the shape reads it.
  
  <!-- entry: fix -->
- 24a3fc7: SVG export without a text layout anchors each paragraph of auto-direction text at the edge its own direction gives it, so a right-to-left paragraph after a left-to-right one lands on the right as on the canvas.
  
  <!-- entry: fix -->
- 4bbe6c5: `svgDocumentBackground` folds the background path's own `opacity` into the color it reads, beside its fill's opacity.
  
  <!-- entry: fix -->
- 19865a1: `parseSvg` mirrors and turns a box-relative gradient or pattern with the shape a group's transform is baked into.
  
  <!-- entry: fix visual -->
- 0254bb5: A stroke with different widths on each side keeps its broad side where it was drawn when an SVG import bakes a mirror into its shape.
  
  <!-- entry: fix visual -->
- b0d38c2: A broad-nib stroke turns its nib with its shape when a rotation is baked into the shape's geometry.
  
  <!-- entry: fix visual -->
- fdd8207: A stroke trimmed to a length keeps ending at the same point along its path when an SVG import scales the path.
  
  <!-- entry: fix visual -->
- a7aceb1: SVG export writes a run of more than 10,000 blank lines as several tspans each stating at most 10,000, so weasel reads every one back.
  
  <!-- entry: fix -->
- 91408b1: An exported document with no `viewBox` given frames only what each group's clip leaves visible.
  
  <!-- entry: fix data -->
- 91408b1: An exported document with no `viewBox` given takes in a non-scaling stroke at its full width under a group that scales its path down.
  
  <!-- entry: fix data -->
- 26d0789: `parseSvg` reads a `<tspan>`'s `data-weasel-lines` count above 10,000 as one line, with a warning.
  
  <!-- entry: fix behavior -->
- d4ae333: SVG import leaves a `<clipPath>` shape with `display: none`, or hidden by an inherited `visibility`, out of the clip, as SVG does.
  
  <!-- entry: fix visual -->
- 77da6ae: SVG import cuts a `<clipPath>` to the clip named by a `clip-path` set on it or on its shape, as SVG does, and gives clips that name each other no clip area.
  
  <!-- entry: fix visual -->
- 5ad6cc9: SVG import honors `clip-path: inherit`, clipping the element by its parent's clip reference in its own user space, and `@supports (clip-path: inherit)` holds.
  
  <!-- entry: fix visual -->
- 7b57dc7: SVG import no longer warns when `clip-path` is set to `initial` or `unset`, which clear the clip.
  
  <!-- entry: fix -->
- bdb8f1a: SVG import warns and leaves an element unclipped when its `<clipPath>` holds a `<use>` or `<text>`, rather than clipping to part of the outline.
  
  <!-- entry: fix -->
- e94b7ea: A clipped shape keeps its own `id` inside its clip group, so a SMIL animation of its geometry or color moves the shape, not the clip.
  
  <!-- entry: fix -->
- b58787a: A `container` shorthand that names no type resets an earlier `container-type` on the root `<svg>`. `@container` rules then no longer apply to a root that is not a size container, as in CSS.
  
  <!-- entry: fix data -->
- 5d9c3e3: A rectangle with corners that cut nothing reopens with its corners still editable, rather than as a plain rect. A `corners` entry naming no anchor of its path, or with no index, leaves the path as drawn, rather than filling a list as long as the index says.
  
  <!-- entry: fix -->
- 7ad6e11: `parseSvg` keeps a `clip-path` on the group around a cropped image weasel wrote, which it used to drop.
  
  <!-- entry: fix visual -->
- 271537e: SVG import keeps artwork added beside a cropped image's viewport, reading the edited group as an ordinary group rather than as one image.
  
  <!-- entry: fix -->
- 876e661: SVG import reads a cropped-image group as an ordinary group when its inner viewport or image is hidden, faded, clipped, or moved, so that content draws as SVG draws it.
  
  <!-- entry: fix visual -->
- 282086a: An imported selector with an escaped semicolon or comma, such as `.a\;b` or `.icon\,large`, selects its element.
  
  <!-- entry: fix -->
- c59b798: An escaped pseudo-class name in an imported stylesheet, such as `:w\68 ere()`, weighs as the name it spells.
  
  <!-- entry: fix -->
- 90a8d34: A branch of an imported `:is()` selector that the parser drops adds nothing to the rule's specificity.
  
  <!-- entry: fix visual -->
- 90a8d34: An imported style rule whose selector list holds an invalid selector, such as `rect, :unknown-pseudo`, is dropped whole.
  
  <!-- entry: fix visual -->
- 1afe6fe: An imported CSS animation eases a segment linearly where its keyframe asks for `linear`, not by the animation's easing.
  
  <!-- entry: fix data -->
- 7e571f4: An imported `@layer` takes any CSS identifier as a name, `--theme` and escaped spellings included.
  
  <!-- entry: fix -->
- 1afe6fe: An infinite CSS animation that moves several properties imports as a looping clip.
  
  <!-- entry: fix data -->
- 282086a: An imported stylesheet keeps `<!--`, `-->`, `<![CDATA[`, and `]]>` inside a quoted string, so an attribute selector matches that text.
  
  <!-- entry: fix -->
- 1afe6fe: An imported CSS or SMIL animation with no start or end value starts or ends at the element's computed value. That is its own value, its parent's for an inherited property, or the property's initial value.
  
  <!-- entry: fix data -->
- 1afe6fe: An imported CSS animation with a negative delay starts partway into its first pass at 0, and one that runs forever loops from 0.
  
  <!-- entry: fix data -->
- 1afe6fe: An imported CSS rotation whose `transform-origin` has a component the import cannot read turns about 0 0, as its warning says.
  
  <!-- entry: fix data -->
- bd4ebde: `parseSvg` honors `revert` and `revert-layer`. `revert` drops every author declaration of the property, so an inherited one such as `fill` takes the parent's value, and `revert-layer` takes the value the layers below it give.
  
  <!-- entry: fix data -->
- 7dd820e: The CSS animation writer keeps two keys apart whose offsets differ only below the four decimals it writes, so neither is lost.
  
  <!-- entry: fix data -->
- 1afe6fe: Importing a CSS animation of zero iterations after a delay no longer throws.
  
  <!-- entry: fix data -->
- 001536d: A child that sets its own `color` under a group's `fill="currentColor"` or `stroke="currentColor"` now imports with that paint resolved against its own color, rather than inheriting the group's.
  
  <!-- entry: fix -->
- aa3ee0d: SVG import drops a `stroke-dasharray` with an empty entry, such as `8,,3`, so a lower-ranked dash pattern stands.
  
  <!-- entry: fix -->
- 867a4e1: SVG export keeps or drops a very fine dash by the length of line its arrowheads leave, as the canvas does.
  
  <!-- entry: fix visual -->
- dca765d: A `stroke-dasharray` length in a unit the SVG reader does not convert is read as its number, as `stroke-width` reads it. It warns, as before, and no longer drops the whole declaration.
  
  <!-- entry: fix -->
- 663d69e: A saved stroke with a dash offset and no dash writes `stroke-dashoffset`, so a dash pattern an animation supplies starts at that offset.
  
  <!-- entry: fix data -->
- 21d674e: `serializeSvg` writes a hidden node whose `decorate.attrsOf` sets `display` with that one `display`, so the document parses.
  
  <!-- entry: fix data -->
- a94bc48: `serializeSvg` keeps a node's own id when `decorate.attrsOf` returns another, and warns, so references to the node still resolve.
  
  <!-- entry: fix data behavior -->
- 617369b: SVG import drops a `text-decoration` that puts `none` beside another line or repeats one, such as `none underline`, so a lower-ranked decoration stands.
  
  <!-- entry: fix -->
- 3025bda: `parseSvg` keeps declared metadata only to 512 levels deep and warns about what is deeper, as it does for drawn elements, rather than throwing on a stack overflow.
  
  <!-- entry: fix -->
- d5a89ac: Export no longer gives a gradient, pattern, clip path, text stroke cut, or marker def an id one of the nodes already carries; it takes the next free id instead.
  
  <!-- entry: fix -->
- 37393ad: The automatic `viewBox` of SVG export takes in live text lines that run past a narrow box even without a `textLayout`, measuring them with whatever faces have loaded.
  
  <!-- entry: fix -->
- c180f30: Parsing an SVG no longer warns of a `<title>`, `<desc>`, or `<metadata>` inside `<defs>` as an unsupported child.
  
  <!-- entry: fix -->
- 1383cff: SVG import paints a linear gradient of zero length, or a radial one of zero radius, in its last stop's color, as SVG does.
  
  <!-- entry: fix visual -->
- c8c597c: An SVG scene export turns a connector or other derived mark by its own rotation and transform, as the canvas draws it.
  
  <!-- entry: fix visual -->
- 3378847: An SVG scene export reports a derived mark's vertex colors it cannot write, so a strict export fails rather than writing the wrong paint.
  
  <!-- entry: fix -->
- 85ee9b4: SVG import drops an unknown `display` value, so an element a lower-ranked `display: none` hides stays hidden.
  
  <!-- entry: fix -->
- 1b07feb: `exportDocumentSvg` frames a selection with no pages by what it draws: a trimmed stroke by the span it strokes, and live text by the lines it lays out into.
  
  <!-- entry: fix data -->
- a4b7dcd: `parseSvg` warns of a `dominant-baseline` it places as `alphabetic`, such as `mathematical`, and `@supports` answers false for one.
  
  <!-- entry: fix -->
- 334d602: A dropped SVG file is decoded in the encoding its XML declaration or byte-order mark names, so an ISO-8859-1 file's accented text arrives intact.
  
  <!-- entry: fix -->
- 334d602: A dropped SVG whose drafts make no node, such as a path effect with nothing to derive from, is skipped with a warning and takes no place in the drop cascade.
  
  <!-- entry: fix -->
- 334d602: Fitting a dropped SVG to the viewport scales a text frame's edge width, shadow offset and blur, and minimum size with the rest of it.
  
  <!-- entry: fix visual -->
- 334d602: Fitting and centering a dropped SVG measures everything it draws, including a mark's children outside the mark's own shape.
  
  <!-- entry: fix visual -->
- bb0beb4: Dropping an SVG onto the canvas keeps the locks it saved: a node written locked arrives locked, in the same undo step as the insert.
  
  <!-- entry: fix -->
- b24776f: `parseSvg` keeps the first `dx` value on text whose white space collapses. A pretty-printed `<text dx="10">` keeps its shift, as `dy` already did.
  
  <!-- entry: fix data -->
- b1de0c2: A saved path effect whose source is another live effect, such as a zigzag over a roughened shape, reopens live rather than as flat paths.
  
  <!-- entry: fix data -->
- d3e9169: A saved path effect naming the wrong number of sources for its kind reopens as the paths it was written as.
  
  <!-- entry: fix data -->
- c78c5b4: SVG export with `text: 'embed'` declares an embedded face under a name the text's `font-family` reaches: a list's first family, or for a generic such as `sans-serif` the drawn face's own family, written at the head of the list.
  
  <!-- entry: fix -->
- bb7d849: SVG export with `text: 'embed'` declares a face standing in for a missing bold or italic at its own weight and style, so readers synthesize the bold or slant the canvas draws.
  
  <!-- entry: fix -->
- dd34f9e: SVG import hides an element whose `<clipPath>` has no geometry, such as an empty path or no shape at all, rather than showing it unclipped.
  
  <!-- entry: fix visual -->
- ec021c8: SVG import no longer breaks a line at an empty `<tspan>` with its own position: it positions no character, so the text after it stays on the same line.
  
  <!-- entry: fix -->
- a870030: SVG export without a text layout breaks lines at CR LF, CR, and the Unicode line and paragraph separators, as text layout does, not only at LF.
  
  <!-- entry: fix -->
- a55abd6: SVG export writes an override of a built-in paint kind that has its own `toSvg` through that def and fallback color, as the renderer draws it.
  
  <!-- entry: fix data -->
- 8402171: `svgNodesFromKit` gives a root below the scene's top the fill and stroke its ancestors hand it. A node whose paint is `'inherit'` is written as the canvas draws it, rather than unpainted.
  
  <!-- entry: fix data -->
- 8db4899: An imported opacity fade shows its last value after a seek past its last key, rather than the value shown before the seek.
  
  <!-- entry: fix -->
- 0289f35: `parseSvg` starts a `<text>` where its first `<tspan>` places it with an `x` of its own, rather than at the text's `x`.
  
  <!-- entry: fix visual -->
- 24fadfe: SVG export seats a fixed-angle arrowhead on the line where the canvas draws it, and reads it back with its tip in place.
  
  <!-- entry: fix visual data -->
- a78ae15: SVG import drops an unknown `font-style`, such as `itallic`, so a lower-ranked style stands, and reads `oblique` with an angle as italic.
  
  <!-- entry: fix -->
- a4b7dcd: `parseSvg` drops a `font-variant` shorthand CSS rejects, such as `small-caps normal`, so a lower-ranked `small-caps` still applies.
  
  <!-- entry: fix -->
- c6fdbf9: `parseSvg` estimates a fontless `<text>` width at each tspan's own size, so its box and anchor fit the text.
  
  <!-- entry: fix visual -->
- 961a9cb: `parseSvg` reads a bounding-box gradient coordinate with trailing junk, such as `50oops`, as its default.
  
  <!-- entry: fix visual -->
- 961a9cb: `parseSvg` follows a gradient template chain of any length rather than throwing `RangeError` on one longer than the call stack.
  
  <!-- entry: fix -->
- 961a9cb: `parseSvg` resolves a `userSpaceOnUse` gradient's percentages in the viewport of the element it paints, a nested `<svg>`'s included.
  
  <!-- entry: fix visual -->
- 5af12c4: SVG export draws only the heads of a line too short for its arrowheads' insets, as the canvas does, rather than the whole line under them.
  
  <!-- entry: fix visual -->
- 6155320: An imported text hidden by `visibility` keeps a run turned back on in a tspan nested inside another tspan, rather than being dropped whole.
  
  <!-- entry: fix data -->
- 961a9cb: `parseSvg` resolves a gradient template, `<use>`, or animation `href` with white space around its `#id`.
  
  <!-- entry: fix -->
- 226279e: Parsing an `<image>` whose `width` or `height` is absent or `auto` warns that it reads as 0. The reader does not decode the bitmap for its own size.
  
  <!-- entry: fix -->
- edb498e: SVG import warns that an `<image>` with no `preserveAspectRatio` is stretched to its box, since SVG's default fits it inside instead; a cropped image warns likewise.
  
  <!-- entry: fix -->
- 83b11f5: `parseSvg` warns that an image pattern's picture reads stretched when its `<image>` leaves `preserveAspectRatio` at the default.
  
  <!-- entry: fix -->
- 3ecd8db: `parseSvg` reads an image pattern's tile and picture sizes as SVG lengths, so a tile written in `in`, `mm`, or `px` imports at its true size.
  
  <!-- entry: fix -->
- 99a4b8e: `parseSvg` keeps an image pattern's picture opacity, and reads a picture not displayed or hidden as a tile painting nothing.
  
  <!-- entry: fix visual -->
- d52f8e7: SVG import keeps the marker heads of a path whose `stroke` is `none`, and SVG export writes them back under `stroke="none"`.
  
  <!-- entry: fix data -->
- c87a712: SVG import reads a `<tspan>` nested in another with its own fill, weight, size, position, and rotation over its parent's.
  
  <!-- entry: fix data -->
- 65ddd95: SVG import reads a gradient's interpolation space under any prefix bound to weasel's namespace, on the gradient itself before the one it references.
  
  <!-- entry: fix -->
- 00613cd: Text exported to SVG reads back with the line break characters it was written with: a carriage return, CR LF, vertical tab, form feed, or Unicode line or paragraph separator no longer comes back as a plain newline.
  
  <!-- entry: fix -->
- bc00d7d: `parseSvg` with `keepHidden` keeps a `<use>` instance of a `display="none"` `<symbol>`, marked hidden, as it does one of a hidden group.
  
  <!-- entry: fix -->
- adc6753: `parseSvg` keeps a shape's own paint where it differs from its group's: a scaled or non-scaling stroke, or a moved user-space gradient.
  
  <!-- entry: fix visual -->
- 93d72fd: An imported `<line>` carries `openFill: 'close'` like an imported open `<path>` or `<polyline>`, so a line reads back the same after a round trip through SVG export.
  
  <!-- entry: fix -->
- f3bc700: The SVG import ignores and warns of a length attribute with text after its number, such as `width="10px garbage"`.
  
  <!-- entry: fix data -->
- e021b50: `parseSvg` reads a nested `<svg>` or a stylesheet holding hundreds of thousands of elements or rules, which it refused as nesting too deeply.
  
  <!-- entry: fix -->
- 963d4bd: SVG export with an automatic `viewBox` no longer throws for live text holding hundreds of thousands of styled runs.
  
  <!-- entry: fix -->
- 8965818: `parseSvg` reads a marker's `context-stroke` or `context-fill` drawn at 0 opacity as no paint, and warns of a partial one.
  
  <!-- entry: fix visual -->
- 8965818: `parseSvg` keeps a marker part's `fill-rule`, so an `evenodd` head keeps its hole.
  
  <!-- entry: fix visual -->
- b87755b: A marker keyed like a generated def id, such as `grad0`, keeps its arrowhead in an exported SVG. Its def no longer shares an id with the document's gradient, pattern, clip, or aligned text stroke.
  
  <!-- entry: fix data -->
- 8965818: `parseSvg` reads a marker `orient` with a plus sign, such as `+45`, rather than pointing it at 0 degrees.
  
  <!-- entry: fix visual -->
- 8965818: `parseSvg` scales a marker part's outline width by the part's own transforms, as it scales its shape.
  
  <!-- entry: fix visual -->
- 8965818: `parseSvg` fades a marker's paint by the `opacity` of its part and the groups around it.
  
  <!-- entry: fix visual -->
- 8965818: `parseSvg` places a marker's percentage `refX` or `refY` across its viewBox, rather than reading the number as a coordinate.
  
  <!-- entry: fix visual -->
- 8965818: `parseSvg` converts a marker's `markerWidth` and `markerHeight` units, so `6pt` sizes it at 8 user units.
  
  <!-- entry: fix visual -->
- 8965818: `parseSvg` drops a marker whose `markerWidth` or `markerHeight` is 0, which SVG draws nothing for.
  
  <!-- entry: fix visual -->
- 235dfc2: SVG import keeps a `calc()` opacity, miter limit, or font weight in its place in the cascade, rather than letting a lower-ranked value win.
  
  <!-- entry: fix -->
- d91667e: SVG export keeps a small scale in a written `matrix(...)` to six significant digits, so artwork drawn in huge coordinates under a tiny scale no longer collapses to nothing.
  
  <!-- entry: fix data -->
- b0f0a1c: Media queries now answer `forced-colors`, `prefers-contrast`, `prefers-reduced-transparency`, `inverted-colors`, `color-gamut`, `dynamic-range`, `video-dynamic-range`, and `scripting`, from new optional `SvgMediaEnvironment` fields that default to no forced colors, no preference, sRGB, standard range, and no scripting.
  
  <!-- entry: fix -->
- 461b7d4: The media environment now sizes an `em` root by a `font-size` in the root's `style` attribute, so `@media` width queries match the size the document renders at.
  
  <!-- entry: fix -->
- 99ceee7: SVG import reads a declared namespace metadata element's text from that element alone, keeping text that is only whitespace and taking none from a child in an undeclared namespace.
  
  <!-- entry: fix data -->
- e7fc246: SVG import keeps an attribute of declared namespace metadata whose name begins with `xmlns`, such as `xmlnsVersion`, and leaves out only namespace declarations.
  
  <!-- entry: fix data -->
- fd619af: SVG export keeps a mid marker on a corner that an end arrowhead's inset cuts away, drawing it where the canvas does.
  
  <!-- entry: fix visual -->
- 1fefad4: A stylesheet selector's namespace prefix (`svg|rect`) adds no specificity, as Selectors 4 says.
  
  <!-- entry: fix -->
- 0dac90f: `parseSvg` keeps a text's slightly uneven scale, such as `scale(2 2.0002)`, as the node's transform, so its glyphs stretch with its box.
  
  <!-- entry: fix visual -->
- f4a6c72: SVG import keeps a scale near 1 on a wide shape, such as `scale(1.00004)` on a 100,000-unit rect, rather than reading it as a rotation and dropping it.
  
  <!-- entry: fix -->
- 660ffa9: SVG import drops an `<image>` with a negative width or height, as SVG renders none, rather than drawing it once a transform applies.
  
  <!-- entry: fix -->
- 4bad33f: An SVG `viewBox` with a negative width or height is ignored, as SVG says.
  
  <!-- entry: fix -->
- f49bc07: An opacity track inside a clip's nested timeline fades what it names, as one at the clip's top level does.
  
  <!-- entry: fix -->
- 933c052: `serializeSvg` leaves out an attribute or element nested in metadata whose namespace it was not given, which it wrote with an unbound prefix that made the whole document unreadable.
  
  <!-- entry: fix data -->
- d1b1d63: `parseSvg` reads a nested `<svg>` sized `auto` as 100% of its viewport. Percentage lengths inside it resolve rather than warn.
  
  <!-- entry: fix data -->
- bbd50d3: An SVG `<tspan>` with a baseline shift inside a sized `<tspan>` imports raised or lowered by the distance it states.
  
  <!-- entry: fix visual -->
- bbd50d3: An SVG `<tspan>` with a relative font size inside a sized `<tspan>` imports at that size of the tspan around it, not of the text.
  
  <!-- entry: fix visual -->
- 0a575d3: `parseSvg` gives white space SVG collapses no place in a nested `<tspan>`'s position and rotate lists.
  
  <!-- entry: fix visual -->
- 419e42c: `svgClipBinder` binds a SMIL `<animateTransform>` on a nested `<svg>`, moving the shapes inside it.
  
  <!-- entry: fix -->
- 0426686: `parseSvg` reads a nested `<svg>` with an `id` as a group carrying that id, rather than putting it on its one child or dropping it.
  
  <!-- entry: fix data -->
- e60fbdb: An open path left unfilled exports with `fill="none"` even when its group sets a fill, so SVG no longer fills it.
  
  <!-- entry: fix visual -->
- 90d57f4: A saved variable-width or aligned stroke paints each marker head registered with its own paint in that paint, not the shaft's.
  
  <!-- entry: fix visual -->
- 0c75e57: A marker drawn into a saved stroke's outline is handed the stroke's paint in its `path` callback's `ctx.stroke`, as on the canvas.
  
  <!-- entry: fix -->
- 9d2e3de: A saved stroke whose dash draws no line, such as `[Infinity, 4]`, reopens drawing only its marker heads rather than a solid line.
  
  <!-- entry: fix data -->
- 06677cc: A saved aligned or variable-width stroke that paints no line but draws a marker reopens with its marker, rather than losing the stroke.
  
  <!-- entry: fix data -->
- 0c75e57: A saved stroke whose per-vertex widths leave an entry unset reopens with each later width on its own anchor.
  
  <!-- entry: fix data -->
- 0c75e57: A trimmed variable-width or aligned stroke keeps its trim when the saved SVG is reopened.
  
  <!-- entry: fix data -->
- 86acbf1: `serializeSvg` paints a stroke written as an outline with its box-relative gradient placed on the path's box, so the gradient lines up as the canvas draws it.
  
  <!-- entry: fix visual data -->
- 6869ea1: A trimmed stroke SVG export writes as its outline, such as a variable-width one, reads back with its trim, rather than showing the whole stroke again.
  
  <!-- entry: fix -->
- bca0aa5: SVG export that writes text as outlines, or falls back to them under `text: 'embed'`, keeps the text's `id` on the outline group, so animations and `decorate` entries naming it still apply.
  
  <!-- entry: fix -->
- 26e3176: A trimmed variable-width or aligned stroke with markers, on a path of several subpaths, exports trimmed across the whole path as the canvas draws it, rather than each subpath trimmed afresh.
  
  <!-- entry: fix -->
- 54ff8d0: `svgNodesToKitDrafts` leaves out a page background inside a page's group, as it does one at the top of the document, rather than drafting it as a shape.
  
  <!-- entry: fix -->
- cea020f: A document saved to SVG keeps each page's `meta`, what other packages store on the page, and reads it back on open.
  
  <!-- entry: fix data -->
- 3672a7c: SVG import drops a paint reference whose fallback is not a color or `none`, such as `url(#g) bogus`, so a lower-ranked paint stands.
  
  <!-- entry: fix -->
- 47503e7: An SVG scene export draws a derived node with an app painter that claims it, handing it the derived path, as the canvas does.
  
  <!-- entry: fix visual -->
- 08d6e80: A custom painter's group that fades its draws without isolating them exports with each path faded on its own, so overlaps match the canvas.
  
  <!-- entry: fix visual -->
- e0dd7ab: `parseSvg` reads a document holding its own element named `parsererror` in a metadata namespace, rather than refusing it as malformed.
  
  <!-- entry: fix -->
- b942c0c: `svgNodesFromKit` with `roots` below the top writes an `'inherit'` paint on the first node it walks. The shape takes its ancestors' paint, not black.
  
  <!-- entry: fix data -->
- 9d89f10: A `<pattern>`'s `x` and `y` are read as SVG lengths, so a unit or percentage resolves. An empty or unreadable one reads as 0 instead of a `NaN` origin.
  
  <!-- entry: fix -->
- 017135f: SVG import draws a `<polygon>` or `<polyline>` whose `points` list goes wrong only up to the error, as SVG does, and warns.
  
  <!-- entry: fix visual -->
- 3a4584a: `parseSvg` reads SVG elements written with a prefix bound to the SVG namespace (`<s:svg xmlns:s="http://www.w3.org/2000/svg">`), which it refused at the root and dropped below it.
  
  <!-- entry: fix -->
- cbafd3c: `serializeSvg` with `pretty` keeps CDATA, comments, and `xml:space="preserve"` content as the compact output writes them.
  
  <!-- entry: fix data -->
- 5f4dd43: Pretty SVG export preserves empty metadata elements.
  
  <!-- entry: fix -->
- 5f4dd43: Pretty SVG export preserves mixed text and element content.
  
  <!-- entry: fix -->
- 6721789: An imported SVG reads weasel's private elements, such as a conic gradient, under whatever prefix binds their namespace, not only `wzl`.
  
  <!-- entry: fix -->
- b4efd05: A trimmed, dashed pixel-width stroke under a scaled group exports with its dashes starting where the canvas starts them, measuring the trim's dash phase in the document's units.
  
  <!-- entry: fix -->
- 63ae732: An SVG export of a page writes a boolean group as its result alone, with the shapes it combines hidden under it.
  
  <!-- entry: fix visual -->
- 23a32fb: `exportRegionSvg` keeps a node whose copy, drawn by a container above it, lands in the region though the node does not.
  
  <!-- entry: fix visual -->
- 195e11b: An SVG scene export hands a `copiesFromPose` callback the scene node, with its id and layer, as the canvas does.
  
  <!-- entry: fix -->
- e3d68dd: A region export draws nothing for a derived mark that currently derives no path, as the canvas does, rather than its stored path.
  
  <!-- entry: fix visual -->
- 63ae732: An SVG export draws a path effect inside a group that is a frame where the canvas draws it.
  
  <!-- entry: fix visual -->
- 3f830d2: `exportRegionSvg` keeps a node that a painter passed in `painters` draws into the region, measuring it by that painter's bounds.
  
  <!-- entry: fix visual -->
- f3bc700: The SVG import reads `rem` in a font size or a length as 16 px each, rather than as a bare number of user units.
  
  <!-- entry: fix data visual -->
- db577a2: `parseSvg` clips a document's content by a `clip-path` on its outermost `<svg>`, as it does one on a `<g>`.
  
  <!-- entry: fix visual -->
- 09686d2: `parseSvg` draws nothing from a document whose outermost `<svg>` has `display: none`, and marks its content hidden under `keepHidden`.
  
  <!-- entry: fix -->
- 3b5e02c: The SVG import applies an `opacity` on the root `<svg>` to its content as one group, as it does for a nested `<svg>`.
  
  <!-- entry: fix data visual -->
- 78ed1b4: `parseSvg` applies a `transform` on the outermost `<svg>` to everything it draws, as it does one on a nested `<svg>`.
  
  <!-- entry: fix -->
- aeeb1bc: `parseSvg` sizes a root `<svg>` one way for percentages and `@media` queries. An `em` size and a root giving one side are read alike by both.
  
  <!-- entry: fix data -->
- b900739: A `<use>`, nested `<svg>`, or `<g>` whose transform scales a stroke it takes from the group around it keeps the scaled width through export and import.
  
  <!-- entry: fix visual data -->
- d509d20: SVG export keeps a box-relative stroke gradient on the whole line when arrowheads cut the line back, as the canvas draws it.
  
  <!-- entry: fix visual -->
- 8531f31: Exporting a selection writes a selected node with the fill or stroke it inherits from the group it sits in.
  
  <!-- entry: fix visual -->
- 2a54cad: SVG export scales a shrink-to-fit text's own stroke with its fitted glyphs, in live text and in outlines, as the canvas draws it.
  
  <!-- entry: fix -->
- 0dac90f: `parseSvg` keeps a slight shear on a large image, text, or path, where it used to drop one that moved the far edge visibly.
  
  <!-- entry: fix visual -->
- 3ab9bc1: SVG import keeps a small skew on a wide image or text box as its transform, rather than flattening the box to zero height.
  
  <!-- entry: fix -->
- ef70cd7: An imported SMIL animation reads a compact number list like `10-5` as two numbers. This covers `points`, `stroke-dasharray`, and transforms, as the static import reads points.
  
  <!-- entry: fix -->
- 1b2b6bf: A solid stroke whose dash an imported SVG animation moves plays dashed and is drawn solid again once the animation lets go.
  
  <!-- entry: fix visual -->
- 75cc096: `svgClipBinder` finds an element whose id holds `.transform.`, such as `logo.transform.highlight`. Its opacity, paint, and geometry tracks no longer read as a transform of `logo`.
  
  <!-- entry: fix -->
- 087cb6e: An imported SMIL animation that sets a path's `d` to empty draws nothing there. A `d` with other commands than the first is stepped to rather than throwing.
  
  <!-- entry: fix visual -->
- 1224d11: An imported SMIL animation of an `evenodd` path's `d` keeps its fill rule, so a hole cut by a same-winding contour stays open as it moves.
  
  <!-- entry: fix visual -->
- d838011: A SMIL animation timed by an event, an access key, a wall clock or `indefinite` is warned naming the element and the time, and so is one timed by an animation that has no time.
  
  <!-- entry: fix -->
- 06afbfe: A SMIL animation of `opacity` on an element whose `opacity` is `inherit` starts from its parent's opacity, as a browser starts it.
  
  <!-- entry: fix data -->
- 4e0d6f1: An imported opacity animation over a text keeps edits made to its runs, fading the runs the text holds now.
  
  <!-- entry: fix -->
- 4e0d6f1: An imported animation of a group's `fill-opacity` or `stroke-opacity` leaves the images in it at full strength, as a browser does.
  
  <!-- entry: fix visual -->
- cb9d444: An imported SMIL animation of a group's stroke width or dashes reaches every child that takes them. A translucent child holding its own copy of the stroke moves with the rest.
  
  <!-- entry: fix visual -->
- 96b4fc4: A SMIL animation of an inherited `fill-opacity` or `stroke-opacity` plays at the opacities it names, not scaled by the group's.
  
  <!-- entry: fix visual -->
- 93c92cc: Importing a SMIL animation with very long number lists, such as a generated polygon's points, no longer throws a range error.
  
  <!-- entry: fix -->
- 1afe6fe: A looping SMIL animation beside CSS animations keeps its loop when they share its period, and warns when they do not.
  
  <!-- entry: fix data -->
- 9e7d0bd: An imported SMIL `stroke-width` animation keeps a non-scaling stroke in screen pixels. It no longer changes size with zoom.
  
  <!-- entry: fix visual -->
- 222758e: An imported SMIL `by` animation whose sum overflows to infinity is dropped with a warning rather than imported with an infinite key.
  
  <!-- entry: fix -->
- 772ed50: An imported SMIL animation of `fill` or `stroke` paints a shape whose own is `none`, a new stroke taking SVG's initial width of 1.
  
  <!-- entry: fix visual -->
- d4a2877: An imported SMIL path morph interpolates `d` values written with different separators. Compact coordinates like `M1.0.2` stay apart as it moves them.
  
  <!-- entry: fix visual -->
- e6bf9ec: `parseSvg` imports a SMIL or CSS animation of an opacity written in percentages, such as `values="0%;100%"`, which it dropped as unreadable.
  
  <!-- entry: fix -->
- 9b17633: `parseSvg` drops a SMIL animation with a value past the finite range, such as `1e999`, with a warning, rather than animating to infinity.
  
  <!-- entry: fix -->
- 21f416e: An imported SMIL `animateTransform` draws a shape whose own transform is singular, such as `scale(0)`. It still draws nothing at rest.
  
  <!-- entry: fix visual -->
- 6fdafd6: An imported SMIL animation of a gradient stop's `offset` reads percentage values, so `values="0%;100%"` moves the stop from 0 to 1.
  
  <!-- entry: fix -->
- 57ef1cc: An imported SVG transform animation keeps moving the nodes still in the scene after one it reaches is deleted, rather than throwing.
  
  <!-- entry: fix -->
- 7cf3943: An `<animateTransform>` the SVG import leaves out, such as one that begins on a click, no longer changes how the element's imported transform animations stack.
  
  <!-- entry: fix -->
- 7cf3943: Each `<animateTransform>` of an imported SVG stacks on its own: a replacing animation replaces and a later additive one of the same type adds onto it. An element's second and later animation of one type moves under `<id>.transform.<type>.<n>`.
  
  <!-- entry: fix data -->
- 11d3bba: A warning about a SMIL animation with no `id` names what it animates and on which element, `<animate attributeName="x"> on #r`, rather than only its tag.
  
  <!-- entry: fix -->
- 4be94fe: The SMIL writer writes a bezier easing that overshoots, such as `easeOutBack`, as points. SMIL refuses a `keySplines` value outside 0..1.
  
  <!-- entry: fix data -->
- 470b594: The SMIL writer warns when it writes steps or a sampled easing between values it cannot blend, such as two strings, as a linear tween.
  
  <!-- entry: fix data -->
- bdc1b60: An imported SMIL animation of a shape's size to zero or below draws nothing there, as SVG does. This covers a `<rect>`'s width or height and a `<circle>`'s or `<ellipse>`'s radius.
  
  <!-- entry: fix visual -->
- 3b8900a: An attribute selector holding an escaped bracket, such as `[data-name=a\]b]`, ranks as one attribute on import.
  
  <!-- entry: fix data -->
- 3b8900a: A selector with a hexadecimal escape, such as `.\31 foo`, ranks as one class on import, as a browser ranks it.
  
  <!-- entry: fix data -->
- 8d76ed0: A box-relative gradient or pattern on a path that SVG export splits into parts keeps spanning the whole path's box.
  
  <!-- entry: fix visual -->
- 10ecf8a: A path SVG export splits into parts keeps its subpaths' strokes and markers overlapping in the order the path draws them.
  
  <!-- entry: fix visual -->
- 67243b7: A variable-width stroke on a path that SVG export splits into parts keeps each anchor's width on that anchor.
  
  <!-- entry: fix visual -->
- 7683307: A shaft exported with its path as authored (`wzl:d`) now also carries a `wzl:cut` stamp of the `d` it wrote, and import takes `wzl:d` only while `d` still matches, so another editor's change to `d` is no longer lost.
  
  <!-- entry: fix -->
- aa2e60d: Blank lines in exported SVG text survive re-import when their pitch writes as 0, and so do the line breaks ending text exported with a layout.
  
  <!-- entry: fix -->
- 2d72bd0: `serializeSvg` escapes `]]>` in `decorate.style`, so a stylesheet holding it no longer makes the document malformed.
  
  <!-- entry: fix data -->
- 9d9ef6c: `@supports` in an SVG stylesheet answers true for `initial` and `unset` on every property, and for `vector-effect: inherit`, which `parseSvg` applies.
  
  <!-- entry: fix -->
- 6f54ed4: An imported `@supports` test of a CSS-wide keyword, such as `(fill: initial)`, holds, as the cascade applies that keyword.
  
  <!-- entry: fix -->
- 0c3f418: `@supports (stop-color: currentColor)` holds in SVG import, which resolves a gradient stop's `currentColor` against its `color`.
  
  <!-- entry: fix -->
- 5ff3774: An imported `@supports` or `@media` condition with an unclosed parenthesis is false, so its rules do not apply.
  
  <!-- entry: fix -->
- b900739: `parseSvg` leaves out a `<symbol>` drawn by `<use>` whose `systemLanguage` or `requiredExtensions` fails, as it does any other element.
  
  <!-- entry: fix visual -->
- 7b8e67b: A percentage length inside a `<symbol>` or `<marker>` now resolves against that element's own viewBox, or a marker's `markerWidth` and `markerHeight`, rather than the outer `<svg>`'s viewport.
  
  <!-- entry: fix -->
- b900739: `parseSvg` draws a `<symbol>` instanced by `<use>` under the symbol's own `opacity`, as one group.
  
  <!-- entry: fix visual -->
- b900739: A `<symbol>` that sets its own `fill` or `stroke` keeps it on its children through export and import, rather than taking the paint of the group around its `<use>`.
  
  <!-- entry: fix visual data -->
- b900739: `parseSvg` draws a `<symbol>` instanced by `<use>` through the symbol's own `transform`.
  
  <!-- entry: fix visual -->
- 23bc236: `parseSvg` reads CDATA inside a `<text>` or a `<tspan>` holding other tspans as text, where it used to drop it.
  
  <!-- entry: fix -->
- a4b7dcd: `parseSvg` drops a `text-decoration` with a word CSS does not have, so a lower-ranked `underline` still applies.
  
  <!-- entry: fix -->
- 7688300: Exported text that sets no font family states the canvas's `sans-serif`, so a viewer no longer draws it in its own default face.
  
  <!-- entry: fix visual data -->
- 132708a: `parseSvg` leaves a `<tspan>` under `display: none` out of its text, and its characters take no place in the positions around it.
  
  <!-- entry: fix visual -->
- 008ad6c: With a `textLayout`, the automatic `viewBox` of SVG export takes in glyph ink past the line box, such as a slanted glyph's overhang, wherever the face's outlines are loaded.
  
  <!-- entry: fix -->
- 1baa3d1: Exported text that opens with blank lines keeps its font's half-leading above its first painted line, where it lays out on the canvas.
  
  <!-- entry: fix visual -->
- c6fdbf9: `parseSvg` measures an imported `<text>` in the direction and tab size it is drawn with, so a centered or end-anchored box stays on its anchor.
  
  <!-- entry: fix visual -->
- 30a825b: SVG export writes a text run whose dash has a non-finite entry unstroked, as the canvas draws it. The same goes for a text inheriting such a stroke from its group.
  
  <!-- entry: fix visual -->
- 5779d01: The automatic `viewBox` of SVG export allows a live text's pixel-width outline its full reach under a scaled group, rather than scaling the allowance down with the text.
  
  <!-- entry: fix -->
- 90e3b36: The automatic `viewBox` of SVG export takes in the corners of square dash caps on a live text's outline, which a tight box used to crop.
  
  <!-- entry: fix -->
- 0427ced: A saved text stroke with a calligraphic nib keeps the nib when the SVG is reopened. The export warns that viewers other than weasel draw that stroke uniform.
  
  <!-- entry: fix data -->
- 529abe3: SVG import drops an unknown `text-transform`, such as `upper-case`, so a lower-ranked transform stands, and reads the case out of `full-width uppercase`.
  
  <!-- entry: fix -->
- 1c64418: SVG import breaks a line at a `<tspan>` that moves to a new baseline where the `<text>`'s own `x` list places its first glyph, as it does for a tspan with its own `x`.
  
  <!-- entry: fix -->
- 6032728: `parseSvg` drops a `data-weasel-tile` pattern whose optional fields have the wrong types, so exporting it no longer throws.
  
  <!-- entry: fix -->
- 2434aa8: SVG export warns and leaves out a tile pattern whose size holds no whole pixel or is infinite.
  
  <!-- entry: fix data -->
- 52fb32a: SVG import ignores a `transform` whose function name is miscapitalized (`Scale(2)`), with a warning, as browsers do.
  
  <!-- entry: fix -->
- 264ab72: SVG import ignores a `transform` list whose functions compose into a matrix that is not finite, with a warning, rather than placing geometry at infinity.
  
  <!-- entry: fix -->
- bca0eec: A `transform` list that starts or ends with a comma, such as `scale(2),`, is ignored on import with a warning, as a browser ignores it.
  
  <!-- entry: fix data -->
- 3c046b1: A shape with a trimmed stroke keeps its `id` in SVG export, on the group its fill and stroke are written as.
  
  <!-- entry: fix -->
- 1fd44c0: `parseSvg` adds a nested `<tspan>`'s baseline shift to the shifts of the tspans around it, as a browser draws it: a `sub` inside a `super` sits back near the baseline, and a `baseline` (or `0`) inside a `super` stays raised at full size, where the inner shift used to replace the outer one.
  
  <!-- entry: fix visual -->
- f6f7e9a: An SVG `<tspan baseline-shift="inherit">` imports with its `<text>`'s baseline shift.
  
  <!-- entry: fix visual -->
- fc4a553: An SVG `<tspan>` setting its own `color` under a `currentColor` fill or stroke imports painted in that color.
  
  <!-- entry: fix visual -->
- 669cccd: `parseSvg` reads an `em` or `ex` in a `<tspan>`'s own `x`, `y`, `dx` or `dy` at that tspan's font size, including one a `<use>` gives it, and keeps each nested tspan's own size when their lists merge.
  
  <!-- entry: fix visual -->
- 591d191: An SVG `<tspan>` setting `font-weight`, `font-style`, `font-size`, `letter-spacing`, `text-transform`, or `font-variant` to `initial` imports at that property's initial value rather than the text's.
  
  <!-- entry: fix visual -->
- 0959f13: An SVG `<tspan letter-spacing="normal">` imports with no tracking, inside text or a tspan that sets some.
  
  <!-- entry: fix visual -->
- 3f6ab6a: An SVG `<tspan vector-effect="non-scaling-stroke">` under a stroked `<text>` imports with that stroke at a width in pixels.
  
  <!-- entry: fix visual -->
- 00df5de: An SVG `<tspan>` with an `opacity` imports painted at that opacity, times any around it, keeping its place on the line.
  
  <!-- entry: fix visual -->
- e42ff0f: `parseSvg` counts the glyphs an `x`, `y`, `dx`, `dy` or `rotate` list reaches in each nested `<tspan>`'s own `xml:space`, so a list over a tspan whose white space mode differs from its text's lands on the glyphs a browser places.
  
  <!-- entry: fix visual -->
- 8b8ee18: An SVG `<tspan>` with its own `xml:space` imports with its white space kept or collapsed as that attribute says, whatever the `<text>` around it says.
  
  <!-- entry: fix -->
- dbc7641: SVG import reads unevenly pitched lines at the line height that keeps the span from the first baseline to the last, counting a step over several lines once per line.
  
  <!-- entry: fix -->
- dad49e8: SVG import ignores a length with a unit CSS does not have, such as `20xp`, so a lower-ranked value stands.
  
  <!-- entry: fix -->
- 1028bd2: Unpacking an SVG keeps the markers of a `stroke="none"` path, on a stroke with no paint, so its arrowheads arrive in the scene.
  
  <!-- entry: fix data -->
- ca179fb: An SVG fill or stroke the reader cannot read takes the parent's paint instead of painting black. A `fill`, `stroke`, or `color` written as an unknown function (`var()`, `color-mix()`, a malformed `rgb(`) reads as `unset`, with a warning.
  
  <!-- entry: fix visual -->
- 3f0e074: A filled, unstroked path's unfilled open subpaths are left out of SVG export. The path is written, and reads back, as one `<path>` of its closed subpaths rather than a group with an extra path.
  
  <!-- entry: fix data -->
- b900739: Once `parseSvg` has refused a `<use>` for drawing more than `USE_ELEMENT_BUDGET` elements, it refuses the rest without counting what their targets hold.
  
  <!-- entry: fix perf -->
- db632fb: A SMIL animation of a shape that a `<use>` also draws moves the shape in its own place, not in the copy's.
  
  <!-- entry: fix -->
- a4e8d0b: Under `keepHidden`, a `<use>` of a `display="none"` element arrives as a hidden node, as the element itself does, instead of being left out.
  
  <!-- entry: fix data -->
- b900739: `parseSvg` resolves a percentage length in a `<use>`'s target against the viewport the `<use>` sits in, not the one the target is defined in.
  
  <!-- entry: fix visual -->
- 2977302: `parseSvg` keeps declared namespace metadata on a `<use>` and a nested `<svg>`, on a group holding what they draw, so it is written back out.
  
  <!-- entry: fix data -->
- 8860105: An SVG `<text>` drawn by a `<use>` that sets its font size imports with the `em` lengths of its `x`, `y`, `dx`, and `dy` taken of that size.
  
  <!-- entry: fix visual -->
- 7b7bdbf: A variable-width stroke keeps its `varyingWidthJoinThreshold` through SVG export and import. Its outline in the SVG is drawn with it, so its joins match the canvas.
  
  <!-- entry: fix data visual -->
- 76b8830: An SVG element with `vector-effect="inherit"` imports with its parent's non-scaling stroke.
  
  <!-- entry: fix visual -->
- 7b7bdbf: `svgNodesFromKit` warns when it leaves out a path's per-anchor `vertexColors`. It reports through `onWarn` for a fill's or a stroke's, rather than dropping them silently.
  
  <!-- entry: fix -->
- 24ebe7b: `serializeSvg`'s automatic `viewBox` frames what the document draws: a trimmed stroke by the span it strokes, and text written as outlines by its glyphs.
  
  <!-- entry: fix data -->
- b5201ba: `serializeSvg`'s automatic `viewBox` takes in each line `textLayout` lays live text out into, so an unwrapped line running past its box is no longer cropped.
  
  <!-- entry: fix data -->
- 81f0977: `serializeSvg`'s automatic `viewBox` takes in the outline of live text that reaches past its box.
  
  <!-- entry: fix data -->
- 296c3cd: A geometry length in `vw`, `vh`, `vmin`, or `vmax` now resolves against the viewport the document's media queries read, rather than being read as its bare number; on the root's own `width` or `height` it gives no viewport, as a percentage does.
  
  <!-- entry: fix -->
- 1181ebf: `svgNeeds` and `warmSvg` include each text node's own face, unless it is a generic family such as `sans-serif`, so live text exported after warming sits on the same first baseline every time.
  
  <!-- entry: fix -->
- 1181ebf: `svgNeeds` and `warmSvg` skip the paint of a stroke the export drops, such as one whose dash has a non-finite entry, so its loader cannot fail the warm.
  
  <!-- entry: fix -->
- 1181ebf: `warmSvg` outlining text reports a registered outline face that fails to load as a font diagnostic, and without `report` rejects, as it does for any other failed load.
  
  <!-- entry: fix -->
- 961a9cb: `parseSvg` reads weasel's conic and mesh gradients under any prefix bound to weasel's namespace, not only `wzl`.
  
  <!-- entry: fix -->
- 415e67a: A `'world'` or `'screen'` gradient or pattern on a turned or skewed shape or text exports where the canvas draws it. It no longer turns with the node.
  
  <!-- entry: fix data visual -->
- 4db95ae: The CSS and SMIL writers skip, with a warning, a fill or stroke track on text with an inner or outer stroke. Opacity still animates.
  
  <!-- entry: fix data -->
- 97009f1: A key eased by a named curve writes out in CSS, SMIL and Lottie as the curve's cubic-bezier or `linear()` points, not 25 samples.
  
  <!-- entry: behavior data -->
- a45d7eb: SVG import keeps a `<tspan>` that only resets its `x` after a raised or lowered one on the same line, rather than breaking a line before it.
  
  <!-- entry: fix -->
- adf2a92: A `<rect>`, `<circle>`, or `<ellipse>` whose width, height, or radius is zero or negative now imports as nothing, as SVG draws it, unless SMIL animates that size.
  
  <!-- entry: fix -->
- 1fd44c0: `parseSvg` reads a `<text font-size="0">` holding sized tspans at a finite size, where a px shift imported as Infinity.
  
  <!-- entry: fix -->
- 80c8768: On export, a child inheriting a container's zero-width stroke now writes `stroke="none"` instead of being left to inherit, in SVG, a stroke from a group further up.
  
  <!-- entry: fix -->
- Updated dependencies [438a8c1]
- Updated dependencies [a1d98a0]
- Updated dependencies [3e8fc21]
- Updated dependencies [e523976]
- Updated dependencies [3e8fc21]
- Updated dependencies [b7f7302]
- Updated dependencies [a7e7688]
- Updated dependencies [3e8fc21]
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
- Updated dependencies [9ae01f9]
- Updated dependencies [c7a2957]
- Updated dependencies [d8c1fed]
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
- Updated dependencies [1dc354d]
- Updated dependencies [f497833]
- Updated dependencies [73ac02e]
- Updated dependencies [fdad37d]
- Updated dependencies [90e58b3]
- Updated dependencies [033e4d8]
- Updated dependencies [53d057e]
- Updated dependencies [53d057e]
- Updated dependencies [c99c4ba]
- Updated dependencies [f1956d2]
- Updated dependencies [a68be5a]
- Updated dependencies [4d5a28f]
- Updated dependencies [389a9a4]
- Updated dependencies [2932bdf]
- Updated dependencies [e00e444]
- Updated dependencies [04bee87]
- Updated dependencies [7446396]
- Updated dependencies [df7beed]
- Updated dependencies [1e6aa72]
- Updated dependencies [5f25115]
- Updated dependencies [7dc66ab]
- Updated dependencies [813df82]
- Updated dependencies [f2fdf4e]
- Updated dependencies [c0455a4]
- Updated dependencies [6ba706a]
- Updated dependencies [7b43f65]
- Updated dependencies [f9261df]
- Updated dependencies [5a77631]
- Updated dependencies [878966d]
- Updated dependencies [107b6d8]
- Updated dependencies [73d0ad5]
- Updated dependencies [87acc49]
- Updated dependencies [e557fee]
- Updated dependencies [20ff5cd]
- Updated dependencies [698f298]
- Updated dependencies [cb51e5d]
- Updated dependencies [ee04d3b]
- Updated dependencies [224a2bd]
- Updated dependencies [ca5df16]
- Updated dependencies [d8d1e38]
- Updated dependencies [db69730]
- Updated dependencies [6de1f32]
- Updated dependencies [7c07f44]
- Updated dependencies [98fcbb2]
- Updated dependencies [15a1a3b]
- Updated dependencies [48aaa89]
- Updated dependencies [1848ed4]
- Updated dependencies [8d8edee]
- Updated dependencies [8138b6f]
- Updated dependencies [bb79bcc]
- Updated dependencies [69785dc]
- Updated dependencies [84c1001]
- Updated dependencies [4ce27ec]
- Updated dependencies [fe91b3b]
- Updated dependencies [1f42131]
- Updated dependencies [c21af55]
- Updated dependencies [042605e]
- Updated dependencies [f3e770d]
- Updated dependencies [a91ad6f]
- Updated dependencies [de066c2]
- Updated dependencies [16cde31]
- Updated dependencies [00e4a90]
- Updated dependencies [12b9443]
- Updated dependencies [0ab644c]
- Updated dependencies [39657ef]
- Updated dependencies [d8be1f3]
- Updated dependencies [15be3a4]
- Updated dependencies [16188b6]
- Updated dependencies [4266c99]
- Updated dependencies [73112fc]
- Updated dependencies [4c8e068]
- Updated dependencies [3ab703b]
- Updated dependencies [90e9caf]
- Updated dependencies [25b98ca]
- Updated dependencies [b922d0c]
- Updated dependencies [f67161e]
- Updated dependencies [59bd31d]
- Updated dependencies [4c65703]
- Updated dependencies [f70b5cd]
- Updated dependencies [e5ec8fb]
- Updated dependencies [593853e]
- Updated dependencies [3615e43]
- Updated dependencies [7736050]
- Updated dependencies [11c604c]
- Updated dependencies [d22f042]
- Updated dependencies [d217f63]
- Updated dependencies [0760628]
- Updated dependencies [bb020df]
- Updated dependencies [0af8cd5]
- Updated dependencies [f0df3ca]
- Updated dependencies [71a3462]
- Updated dependencies [7148d06]
- Updated dependencies [1cd18a9]
- Updated dependencies [eb728a6]
- Updated dependencies [927cc1e]
- Updated dependencies [8f60875]
- Updated dependencies [1c29a81]
- Updated dependencies [135885b]
- Updated dependencies [c075a3d]
- Updated dependencies [48c5b03]
- Updated dependencies [2f7053c]
- Updated dependencies [2fd23a4]
- Updated dependencies [b6f9118]
- Updated dependencies [5325f1f]
- Updated dependencies [593ac2a]
- Updated dependencies [b3f18d6]
- Updated dependencies [4d24fc6]
- Updated dependencies [9c75e72]
- Updated dependencies [44729bb]
- Updated dependencies [2db45af]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [0b2ffb4]
- Updated dependencies [151f135]
- Updated dependencies [1037ed5]
- Updated dependencies [87c726d]
- Updated dependencies [c41cea8]
- Updated dependencies [2fd4ab0]
- Updated dependencies [fedb4f9]
- Updated dependencies [308279c]
- Updated dependencies [c548ce2]
- Updated dependencies [0d047f2]
- Updated dependencies [31a3d8b]
- Updated dependencies [290f25d]
- Updated dependencies [6452970]
- Updated dependencies [4220ba5]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [27761ce]
- Updated dependencies [a30751b]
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
- Updated dependencies [6db7ed9]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [59b317d]
- Updated dependencies [4ca5c5f]
- Updated dependencies [6af1787]
- Updated dependencies [ca37798]
- Updated dependencies [4d10546]
- Updated dependencies [4d86107]
- Updated dependencies [928bd5d]
- Updated dependencies [3f83ef0]
- Updated dependencies [e740fa6]
- Updated dependencies [e7e3ca5]
- Updated dependencies [f20d270]
- Updated dependencies [335a399]
- Updated dependencies [5aba3e7]
- Updated dependencies [10bd659]
- Updated dependencies [fe1bbf6]
- Updated dependencies [5c2ce58]
- Updated dependencies [621d6c9]
- Updated dependencies [38be96f]
- Updated dependencies [38be96f]
- Updated dependencies [68a3993]
- Updated dependencies [0abc627]
- Updated dependencies [eb84643]
- Updated dependencies [9f4df09]
- Updated dependencies [9f4df09]
- Updated dependencies [ee83f5d]
- Updated dependencies [a91bb6d]
- Updated dependencies [d6aaf2e]
- Updated dependencies [1b473de]
- Updated dependencies [3eb5dc0]
- Updated dependencies [fedb4f9]
- Updated dependencies [a5bc9d3]
- Updated dependencies [9ee4d27]
- Updated dependencies [8f59182]
- Updated dependencies [8b96cb7]
- Updated dependencies [2802a12]
- Updated dependencies [a85ad72]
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
- Updated dependencies [04f12a4]
- Updated dependencies [7b08c24]
- Updated dependencies [7b08c24]
- Updated dependencies [28ea14a]
- Updated dependencies [af5107d]
- Updated dependencies [483e992]
- Updated dependencies [00efc8b]
- Updated dependencies [2aa343e]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [336ce67]
- Updated dependencies [46c1467]
- Updated dependencies [3c4bc97]
- Updated dependencies [dccd3ed]
- Updated dependencies [dccd3ed]
- Updated dependencies [653f1e0]
- Updated dependencies [d0c5a1a]
- Updated dependencies [285a0ac]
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
- Updated dependencies [dd9d327]
- Updated dependencies [e6c6dbe]
- Updated dependencies [8076873]
- Updated dependencies [5de4459]
- Updated dependencies [40dcf8a]
- Updated dependencies [baa213e]
- Updated dependencies [ad4d6b7]
- Updated dependencies [f998f22]
- Updated dependencies [8bec8e8]
- Updated dependencies [398c051]
- Updated dependencies [b6bfd02]
- Updated dependencies [5a05dc6]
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
- Updated dependencies [ac0af96]
- Updated dependencies [e517eed]
- Updated dependencies [f1aa9e1]
- Updated dependencies [1764394]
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
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [3c63025]
- Updated dependencies [2071ff7]
- Updated dependencies [f06144c]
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
- Updated dependencies [6a25861]
- Updated dependencies [31a2a2f]
- Updated dependencies [0fe4bda]
- Updated dependencies [cba4607]
- Updated dependencies [fedb4f9]
- Updated dependencies [d58ee06]
- Updated dependencies [522edd7]
- Updated dependencies [879cd9e]
- Updated dependencies [a2e9909]
- Updated dependencies [5f748e0]
- Updated dependencies [03d5beb]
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
- Updated dependencies [2e833ea]
- Updated dependencies [4aec249]
- Updated dependencies [1edba2b]
- Updated dependencies [c0691a3]
- Updated dependencies [ccd69c6]
- Updated dependencies [4776375]
- Updated dependencies [c4a6968]
- Updated dependencies [6fa569f]
- Updated dependencies [452d863]
- Updated dependencies [49a3761]
- Updated dependencies [e5d583a]
- Updated dependencies [f4c4937]
- Updated dependencies [af6af1d]
- Updated dependencies [e16feba]
- Updated dependencies [1c0f492]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [279f6ab]
- Updated dependencies [cf99830]
- Updated dependencies [0a7ac87]
- Updated dependencies [72a45ff]
- Updated dependencies [52b21c2]
- Updated dependencies [52b21c2]
- Updated dependencies [52b21c2]
- Updated dependencies [c666cc5]
- Updated dependencies [52b21c2]
- Updated dependencies [52b21c2]
- Updated dependencies [6c97221]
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
- Updated dependencies [e306828]
- Updated dependencies [42bfd37]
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
- Updated dependencies [0bbc3ab]
- Updated dependencies [5c8e300]
- Updated dependencies [2f57773]
- Updated dependencies [73a3d73]
- Updated dependencies [192c8d4]
- Updated dependencies [174d2dc]
- Updated dependencies [553dc09]
- Updated dependencies [b606900]
- Updated dependencies [eac918b]
- Updated dependencies [60a2a3b]
- Updated dependencies [3d830ce]
- Updated dependencies [622ce5c]
- Updated dependencies [904c681]
- Updated dependencies [a29c207]
- Updated dependencies [53906fd]
- Updated dependencies [b33bfce]
- Updated dependencies [bff6820]
- Updated dependencies [1926a01]
- Updated dependencies [d1a0a9b]
- Updated dependencies [9a846f9]
- Updated dependencies [b8656b2]
- Updated dependencies [df8f65d]
- Updated dependencies [bf97886]
- Updated dependencies [4c16afa]
- Updated dependencies [c5016f3]
- Updated dependencies [5dddcab]
- Updated dependencies [2e22b60]
- Updated dependencies [1711772]
- Updated dependencies [5f185cf]
- Updated dependencies [6c0ffad]
- Updated dependencies [be2bdfe]
- Updated dependencies [910e48c]
- Updated dependencies [5a3c617]
- Updated dependencies [ab725ed]
- Updated dependencies [1566eb9]
- Updated dependencies [e2a9fc9]
- Updated dependencies [622ce5c]
- Updated dependencies [6b0fa8a]
- Updated dependencies [aca6464]
- Updated dependencies [2f325a7]
- Updated dependencies [2ec9936]
- Updated dependencies [1596deb]
- Updated dependencies [4852863]
- Updated dependencies [48b15e2]
- Updated dependencies [19af685]
- Updated dependencies [ca5003a]
- Updated dependencies [36e9728]
- Updated dependencies [74097b7]
- Updated dependencies [e348298]
- Updated dependencies [fca1ef6]
- Updated dependencies [807627b]
- Updated dependencies [9fc597e]
- Updated dependencies [94aa219]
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
- Updated dependencies [2cb98b8]
- Updated dependencies [b1129b8]
- Updated dependencies [aeebe62]
- Updated dependencies [138828c]
- Updated dependencies [b0bf962]
- Updated dependencies [1d47ef7]
- Updated dependencies [03c775e]
- Updated dependencies [4c54a3b]
- Updated dependencies [8ecc416]
- Updated dependencies [77c9f68]
- Updated dependencies [1017c16]
- Updated dependencies [03f96a0]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [4c36e2c]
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
- Updated dependencies [76886ea]
- Updated dependencies [b9c3143]
- Updated dependencies [5442e80]
- Updated dependencies [c576765]
- Updated dependencies [e47c86c]
- Updated dependencies [2037678]
- Updated dependencies [026fcf0]
- Updated dependencies [430691a]
- Updated dependencies [16c72b9]
- Updated dependencies [5083e48]
- Updated dependencies [1405335]
- Updated dependencies [e28d547]
- Updated dependencies [e28d547]
- Updated dependencies [4a25339]
- Updated dependencies [3b20bd6]
- Updated dependencies [709cb48]
- Updated dependencies [2746743]
- Updated dependencies [156b598]
- Updated dependencies [704c0c8]
- Updated dependencies [0afaadf]
- Updated dependencies [0ecdd5b]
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
- Updated dependencies [8b3fb93]
- Updated dependencies [f7416f9]
- Updated dependencies [616974e]
- Updated dependencies [be21bde]
- Updated dependencies [d225f9f]
- Updated dependencies [e55fc41]
- Updated dependencies [4bddb6a]
- Updated dependencies [8074684]
- Updated dependencies [2709c5b]
- Updated dependencies [7abc027]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [db5da03]
- Updated dependencies [ab9eae6]
- Updated dependencies [c135dc7]
- Updated dependencies [dcbb85b]
- Updated dependencies [86f1d48]
- Updated dependencies [13673c3]
- Updated dependencies [aab42f7]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [8c0bde8]
- Updated dependencies [de642c9]
- Updated dependencies [a34b020]
- Updated dependencies [d978050]
- Updated dependencies [c31eb8e]
- Updated dependencies [0af29a1]
- Updated dependencies [c7bc205]
- Updated dependencies [94ae89b]
- Updated dependencies [d29661c]
- Updated dependencies [053cdee]
- Updated dependencies [15acb02]
- Updated dependencies [a6fed08]
- Updated dependencies [9137c07]
- Updated dependencies [42ae311]
- Updated dependencies [92c3a06]
- Updated dependencies [e963b0c]
- Updated dependencies [e963b0c]
- Updated dependencies [a785cf3]
- Updated dependencies [446e7e6]
- Updated dependencies [1df1630]
- Updated dependencies [f899a26]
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
- Updated dependencies [95f2eb3]
- Updated dependencies [caef83f]
- Updated dependencies [4400749]
- Updated dependencies [2c91d39]
- Updated dependencies [9913899]
- Updated dependencies [8530e0c]
- Updated dependencies [f6cae4a]
- Updated dependencies [c5c9bdc]
- Updated dependencies [afda321]
- Updated dependencies [82ba60f]
- Updated dependencies [2b3f812]
- Updated dependencies [29c5220]
- Updated dependencies [e524a09]
- Updated dependencies [34be5e9]
- Updated dependencies [5dd4229]
- Updated dependencies [a340f60]
- Updated dependencies [e4485a2]
- Updated dependencies [0eeb9b0]
- Updated dependencies [e181664]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [84d0a31]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [a821104]
- Updated dependencies [d0468a5]
- Updated dependencies [914c624]
- Updated dependencies [bd3d0c5]
- Updated dependencies [ec78172]
- Updated dependencies [e1de3bb]
- Updated dependencies [373be76]
- Updated dependencies [ed6db69]
- Updated dependencies [04493d2]
- Updated dependencies [6314f2e]
- Updated dependencies [103ba16]
- Updated dependencies [196a677]
- Updated dependencies [196a677]
- Updated dependencies [6415095]
- Updated dependencies [0de5903]
- Updated dependencies [a85ad72]
- Updated dependencies [81a83a1]
- Updated dependencies [04f12a4]
- Updated dependencies [fb38dfd]
- Updated dependencies [52c02bc]
- Updated dependencies [28e3e6b]
- Updated dependencies [c230d03]
- Updated dependencies [6259627]
- Updated dependencies [b2da06e]
- Updated dependencies [1a8174d]
- Updated dependencies [65cc38f]
- Updated dependencies [e60bdc2]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [db569e8]
- Updated dependencies [18ad12d]
- Updated dependencies [58be1d6]
- Updated dependencies [7e97135]
- Updated dependencies [0a1ec83]
- Updated dependencies [1200ec0]
- Updated dependencies [d0611f4]
- Updated dependencies [80c9491]
- Updated dependencies [96c2df2]
- Updated dependencies [2d9b391]
- Updated dependencies [51b313b]
- Updated dependencies [3de6d45]
- Updated dependencies [cf9af86]
- Updated dependencies [4531393]
- Updated dependencies [3d1009d]
- Updated dependencies [60baef2]
- Updated dependencies [f5de4b6]
- Updated dependencies [468da7c]
- Updated dependencies [aeff3af]
- Updated dependencies [19c6df6]
- Updated dependencies [f1362e2]
- Updated dependencies [12579ce]
- Updated dependencies [889ebc8]
- Updated dependencies [f1362e2]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [e8c620e]
- Updated dependencies [5710e91]
- Updated dependencies [83c70ab]
- Updated dependencies [d92d978]
- Updated dependencies [1438143]
- Updated dependencies [83dd37b]
- Updated dependencies [15ac7f1]
- Updated dependencies [cd90d02]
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
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [5b9392c]
- Updated dependencies [83c3026]
- Updated dependencies [22807a1]
- Updated dependencies [5b5bb70]
- Updated dependencies [2b71b1a]
- Updated dependencies [b97f636]
- Updated dependencies [476e28f]
- Updated dependencies [2bdceae]
- Updated dependencies [5ba1220]
- Updated dependencies [595b4b3]
- Updated dependencies [7fa88c9]
- Updated dependencies [8e274b8]
- Updated dependencies [01ab777]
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
- Updated dependencies [9f88bd7]
- Updated dependencies [8c17d53]
- Updated dependencies [36d62f8]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [c8cc1da]
- Updated dependencies [5db16af]
- Updated dependencies [ef771f1]
- Updated dependencies [e8d03ed]
- Updated dependencies [91ed314]
- Updated dependencies [1275adb]
- Updated dependencies [ec36391]
- Updated dependencies [100f041]
- Updated dependencies [3fefd5a]
- Updated dependencies [100f041]
- Updated dependencies [ec36391]
- Updated dependencies [b9b9dfb]
- Updated dependencies [60e0445]
- Updated dependencies [2de1f8c]
- Updated dependencies [a2a53ee]
- Updated dependencies [43aa673]
- Updated dependencies [d037e05]
- Updated dependencies [0472055]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [55a7833]
- Updated dependencies [5403fec]
- Updated dependencies [aaeefb2]
- Updated dependencies [0760628]
- Updated dependencies [7e6c9d3]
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
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [6c93143]
- Updated dependencies [b779df7]
- Updated dependencies [1191132]
- Updated dependencies [cc32dcd]
- Updated dependencies [7d31830]
- Updated dependencies [f16d8f5]
- Updated dependencies [cdc4940]
- Updated dependencies [1191132]
- Updated dependencies [910e1df]
- Updated dependencies [1191132]
- Updated dependencies [6c93143]
- Updated dependencies [1191132]
- Updated dependencies [8e20368]
- Updated dependencies [a341702]
- Updated dependencies [4e31b07]
- Updated dependencies [db7d8b3]
- Updated dependencies [e2e1f08]
- Updated dependencies [b3ea49b]
- Updated dependencies [7b1cc95]
- Updated dependencies [da80f9c]
- Updated dependencies [1202cc6]
- Updated dependencies [81cd8a4]
- Updated dependencies [cc40cf2]
- Updated dependencies [6c93143]
- Updated dependencies [e542335]
- Updated dependencies [2bae56a]
- Updated dependencies [f36b246]
- Updated dependencies [6c93143]
- Updated dependencies [9447ff0]
- Updated dependencies [83f84a2]
- Updated dependencies [78abb06]
- Updated dependencies [9917583]
- Updated dependencies [ff28f05]
- Updated dependencies [e337b45]
- Updated dependencies [58028ea]
- Updated dependencies [96829bd]
- Updated dependencies [956f3fa]
- Updated dependencies [d5336a6]
- Updated dependencies [c8e6c24]
- Updated dependencies [4fb88ff]
- Updated dependencies [e744e61]
- Updated dependencies [baeddbd]
- Updated dependencies [f2b7a6a]
- Updated dependencies [96c1cfd]
- Updated dependencies [4be4131]
- Updated dependencies [3079ea4]
- Updated dependencies [8a58dcd]
- Updated dependencies [75cb1f5]
- Updated dependencies [21ec5dc]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [fead99f]
- Updated dependencies [a463da7]
- Updated dependencies [e212dfd]
- Updated dependencies [c165f68]
- Updated dependencies [de3542d]
- Updated dependencies [f4f4040]
- Updated dependencies [1eae5ad]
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
- Updated dependencies [a29c207]
- Updated dependencies [7a1afa6]
- Updated dependencies [4ba7425]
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
- Updated dependencies [b09b4ad]
- Updated dependencies [0ae884f]
- Updated dependencies [fedd01b]
- Updated dependencies [5fbb30f]
- Updated dependencies [c00325a]
- Updated dependencies [1d250da]
- Updated dependencies [1a5f5de]
- Updated dependencies [63de226]
- Updated dependencies [cf09749]
- Updated dependencies [9d6c510]
- Updated dependencies [32fa845]
- Updated dependencies [b0312b4]
- Updated dependencies [487eea7]
- Updated dependencies [3bb708c]
- Updated dependencies [e0c9d1d]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [93288d6]
- Updated dependencies [6e41119]
- Updated dependencies [ead7dcf]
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
- Updated dependencies [5b1150d]
- Updated dependencies [4e03d7c]
- Updated dependencies [2663bcf]
- Updated dependencies [786cd8f]
- Updated dependencies [9934102]
- Updated dependencies [c2ec8fd]
- Updated dependencies [2ec7846]
- Updated dependencies [90cce4a]
- Updated dependencies [c78ef51]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [8b78157]
- Updated dependencies [018275c]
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
- Updated dependencies [3de55fc]
- Updated dependencies [1a2af10]
- Updated dependencies [b39769d]
- Updated dependencies [b39769d]
- Updated dependencies [ddbbc6c]
- Updated dependencies [5a449cb]
- Updated dependencies [cc9177b]
- Updated dependencies [1496de1]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [aa97377]
- Updated dependencies [15abc73]
- Updated dependencies [a36eacb]
- Updated dependencies [f3580d5]
- Updated dependencies [29a43e4]
- Updated dependencies [f3580d5]
- Updated dependencies [6315c8e]
- Updated dependencies [db8719d]
- Updated dependencies [851cea6]
- Updated dependencies [0a97f50]
- Updated dependencies [316d2db]
- Updated dependencies [316d2db]
- Updated dependencies [6386aa4]
- Updated dependencies [7f54f70]
- Updated dependencies [dc5b60e]
- Updated dependencies [2b3945f]
- Updated dependencies [b3ef6e6]
- Updated dependencies [c89cf17]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [fb4ded0]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [e0f3706]
- Updated dependencies [bbc2170]
- Updated dependencies [c95fc3e]
- Updated dependencies [7ffc9b1]
- Updated dependencies [1a16594]
- Updated dependencies [cdfa316]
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
- Updated dependencies [52c1d0b]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [9571a47]
- Updated dependencies [4536309]
- Updated dependencies [a15b69e]
- Updated dependencies [3bb44c5]
- Updated dependencies [31cb21b]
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
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [d4df8c5]
- Updated dependencies [989359c]
- Updated dependencies [b85e6b1]
- Updated dependencies [af5107d]
- Updated dependencies [edbbbbf]
- Updated dependencies [035e6d5]
- Updated dependencies [2f5a302]
- Updated dependencies [cb82759]
- Updated dependencies [cb8e106]
- Updated dependencies [e8c3fb6]
- Updated dependencies [bdb82d1]
- Updated dependencies [c776ca6]
- Updated dependencies [1da247a]
- Updated dependencies [e2a8132]
- Updated dependencies [ea4a67d]
- Updated dependencies [4c5ddf4]
- Updated dependencies [a319aaf]
- Updated dependencies [15d356f]
- Updated dependencies [ff76640]
- Updated dependencies [0fa9e19]
- Updated dependencies [3c23ded]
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
- Updated dependencies [cf4e445]
- Updated dependencies [b16a0cd]
- Updated dependencies [a55abd6]
- Updated dependencies [c41bd75]
- Updated dependencies [8d4393f]
- Updated dependencies [f82ab6c]
- Updated dependencies [f90e523]
- Updated dependencies [42ca4a5]
- Updated dependencies [37a9aa7]
- Updated dependencies [c84ada6]
- Updated dependencies [eebdae7]
- Updated dependencies [163d03e]
- Updated dependencies [76f96ed]
- Updated dependencies [728b9da]
- Updated dependencies [a6c79ff]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [313f45a]
- Updated dependencies [b2ba0ee]
- Updated dependencies [1e51dbb]
- Updated dependencies [7ae21b5]
- Updated dependencies [16e3812]
- Updated dependencies [59120df]
- Updated dependencies [2dba446]
- Updated dependencies [cfa025c]
- Updated dependencies [d5643e3]
- Updated dependencies [1c66079]
- Updated dependencies [7d3a7bf]
- Updated dependencies [57244e6]
- Updated dependencies [6a8bf22]
- Updated dependencies [1923001]
- Updated dependencies [1923001]
- Updated dependencies [2f81750]
- Updated dependencies [3359e58]
- Updated dependencies [249a148]
- Updated dependencies [93e4539]
- Updated dependencies [06897e5]
- Updated dependencies [08af9c8]
- Updated dependencies [072f983]
- Updated dependencies [00bf9b5]
- Updated dependencies [dd3303c]
- Updated dependencies [25a46dc]
- Updated dependencies [df04456]
- Updated dependencies [eae7b12]
- Updated dependencies [2ccfd32]
- Updated dependencies [2f325a7]
- Updated dependencies [ed88b25]
- Updated dependencies [5cac98d]
- Updated dependencies [c099842]
- Updated dependencies [a886338]
- Updated dependencies [bd9031a]
- Updated dependencies [16aac98]
- Updated dependencies [51883bb]
- Updated dependencies [0964a9a]
- Updated dependencies [a7c6a16]
- Updated dependencies [cbf2cea]
- Updated dependencies [ca70627]
- Updated dependencies [d13346b]
- Updated dependencies [ca1cbbe]
- Updated dependencies [49c1546]
- Updated dependencies [8998d27]
- Updated dependencies [9d5e972]
- Updated dependencies [97b653e]
- Updated dependencies [74ae825]
- Updated dependencies [e5b3269]
- Updated dependencies [7048ab1]
- Updated dependencies [a25a05a]
- Updated dependencies [8ca2291]
- Updated dependencies [f1f004f]
- Updated dependencies [ca1cbbe]
- Updated dependencies [d577463]
- Updated dependencies [b498f1f]
- Updated dependencies [6a3ea1c]
- Updated dependencies [dac6e04]
- Updated dependencies [e3e09aa]
- Updated dependencies [ede6784]
- Updated dependencies [487c7ae]
- Updated dependencies [6af78f6]
- Updated dependencies [f8b1d7b]
- Updated dependencies [e235c84]
- Updated dependencies [b06fdfc]
- Updated dependencies [d076d54]
- Updated dependencies [d076d54]
- Updated dependencies [de981cb]
- Updated dependencies [d076d54]
- Updated dependencies [d41c4c1]
- Updated dependencies [2f5bc56]
- Updated dependencies [de981cb]
- Updated dependencies [08dd3f3]
- Updated dependencies [f34752c]
- Updated dependencies [f7848eb]
- Updated dependencies [9672d52]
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
- Updated dependencies [97715e0]
- Updated dependencies [185de64]
- Updated dependencies [c4f4109]
- Updated dependencies [fead99f]
- Updated dependencies [46b4145]
- Updated dependencies [bd2dfdf]
- Updated dependencies [d855ae4]
- Updated dependencies [56938f0]
- Updated dependencies [c07152d]
- Updated dependencies [ad9fca4]
- Updated dependencies [e635102]
- Updated dependencies [802cc4e]
- Updated dependencies [0dbf5a4]
- Updated dependencies [4370c50]
- Updated dependencies [2de431e]
- Updated dependencies [b83bcd6]
- Updated dependencies [290c0a7]
- Updated dependencies [464df0c]
- Updated dependencies [6500d7b]
- Updated dependencies [698f11a]
- Updated dependencies [8f59182]
- Updated dependencies [880d21b]
- Updated dependencies [d9f8d96]
- Updated dependencies [4f4f629]
- Updated dependencies [d742cf3]
- Updated dependencies [62b3d80]
- Updated dependencies [e670604]
- Updated dependencies [36ef796]
- Updated dependencies [3e1930a]
- Updated dependencies [36b1e3e]
- Updated dependencies [372a210]
- Updated dependencies [9f180b5]
- Updated dependencies [4e75e67]
- Updated dependencies [fdb3c3e]
- Updated dependencies [f4b8dbd]
- Updated dependencies [d1a1db8]
- Updated dependencies [d79ba2f]
- Updated dependencies [32918d6]
- Updated dependencies [b82ed10]
- Updated dependencies [77b1cb6]
- Updated dependencies [c50e6dd]
- Updated dependencies [fd6d58a]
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
- Updated dependencies [f49bc07]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [e2eb688]
- Updated dependencies [aad3042]
- Updated dependencies [cb1d041]
- Updated dependencies [994cefd]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [ed8a80e]
- Updated dependencies [9f88bd7]
- Updated dependencies [7db275f]
- Updated dependencies [25c65f0]
- Updated dependencies [93fcc94]
- Updated dependencies [357e8d7]
- Updated dependencies [69b57c0]
- Updated dependencies [a60d266]
- Updated dependencies [47d5cd8]
- Updated dependencies [c3f4933]
- Updated dependencies [6fd967f]
- Updated dependencies [dd7e02e]
- Updated dependencies [5b28246]
- Updated dependencies [d52f8e7]
- Updated dependencies [33fe189]
- Updated dependencies [58a6562]
- Updated dependencies [b88ba60]
- Updated dependencies [9314f28]
- Updated dependencies [1f03ca0]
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
- Updated dependencies [b39769d]
- Updated dependencies [6c76314]
- Updated dependencies [05e1e7d]
- Updated dependencies [126eaa7]
- Updated dependencies [d41d15d]
- Updated dependencies [5d13b9f]
- Updated dependencies [fe10851]
- Updated dependencies [1325949]
- Updated dependencies [f96575a]
- Updated dependencies [5a7a956]
- Updated dependencies [9c67a73]
- Updated dependencies [7d2972b]
- Updated dependencies [c5acac9]
- Updated dependencies [8ad14c1]
- Updated dependencies [30447b6]
- Updated dependencies [9b8a8ac]
- Updated dependencies [2c0c1b7]
- Updated dependencies [30b0171]
- Updated dependencies [69c479c]
- Updated dependencies [adc3189]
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
- Updated dependencies [d8bff94]
- Updated dependencies [a26a66b]
- Updated dependencies [84010df]
- Updated dependencies [1a0fcb9]
  - @weasel-js/core@2.1.0
  - @weasel-js/stroke@2.1.0
  - @weasel-js/geom@2.1.0
  - @weasel-js/animator@2.1.0
  - @weasel-js/font@2.1.0
  - @weasel-js/quantity@2.1.0
  - @weasel-js/text-tools@2.1.0
  - @weasel-js/text@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0
  - @weasel-js/export@2.1.0
  - @weasel-js/paint-kinds@2.1.0

## 2.0.0

### Major Changes

- c7db707: Every export reports what it drew without, a PNG's included, to `onDiagnostic`, and `strict: true` writes nothing then.
  
  `onWarn(message)` is gone from `ExportOptions`, `exportRegionSvg` and the diagram page exports. `onDiagnostic` hears each loss once as an `ExportDiagnostic`, `{ kind, subject, message }`: a picture or face that failed to load, a paint kind nothing registered, a shader with no GLSL, or what the format cannot hold. With `strict: true` the export rejects with `ExportIncompleteError`, whose `diagnostics` lists them.
  
  ```ts
  // before
  await exportRegions(scene, regions, 'svg', { onWarn: (m) => said.push(m) });
  // after
  await exportRegions(scene, regions, 'svg', { onDiagnostic: (d) => said.push(d.message) });
  ```
  
  <!-- entry: rank=5 breaking api fix -->
- a3136aa: PNG, PDF and SVG exports draw one revision of the document, pages and bounds included, even when it is edited while fonts or pictures load.
  
  Each export now reads through `captureExport(scene, regions, { warm, read })`: an edit while it loads starts it again, and after `EXPORT_CAPTURE_ATTEMPTS` tries it rejects with `ExportRevisionError`. Regions may be a function of the document, read again each attempt; `exportPages` places its pages so, by id, and fails for a page the document no longer holds. `ExportFormat.export` is handed these `ExportRegions`, so a format of your own reads them through `captureExport` or `exportRegionsOf`:
  
  ```ts
  // before
  export: async (scene, regions, opts) => write(scene, regions[0]!)
  // after
  export: (scene, regions, opts) => captureExport(scene, regions, {
    warm: (doc, [region]) => warmWhatItNeeds(doc, region!),
    read: (doc, [region]) => write(doc, region!),
  })
  ```
  
  <!-- entry: rank=5 breaking api fix -->
- fd2cbc8: `@weasel-js/diagram`, `plot`, `labkit`, `svg` and `editor` need `@weasel-js/text-tools` installed beside them.
  
  This is breaking: add `@weasel-js/text-tools` to an app using any of them. Diagram and plot canvases turn on `textTools.text` themselves, so their labels paint and edit as before; labkit's annotation layer mounts text-tools' text tool.
  
  <!-- entry: breaking -->
- ca0cf36: `@weasel-js/svg` no longer re-exports `pathToD` under a second name, `serializePathD`; import `pathToD` from `@weasel-js/geom`.
  
  ```ts
  // before
  import { serializePathD } from '@weasel-js/svg';
  // after
  import { pathToD } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking -->
- 5202a9f: `tilePreviewSvg`, `tilePreviewCssUrl`, `nativeSvgKind` and `nativeSvgSpace` move from `@weasel-js/svg` to `@weasel-js/paint-kinds`.
  
  This is breaking: import them from `@weasel-js/paint-kinds`, which also exports `tileShapeXml`, one tile shape as SVG markup, which svg's `<pattern>` export and a swatch preview share.
  
  <!-- entry: breaking api -->
- 5202a9f: `escapeAttr` and `escapeText` move from `@weasel-js/svg` to `@weasel-js/registry`, with `holdsNonXmlChar` beside them.
  
  This is breaking: import them from `@weasel-js/registry`. They escape the same.
  
  <!-- entry: breaking api -->

### Minor Changes

- 31c843e: A region export's `background` may be a function of the document drawn, so a color read from it matches the revision of the shapes.
  
  ```ts
  exportRegionSvg(scene, region, { background: (doc) => pageColorOf(doc) });
  ```
  
  <!-- entry: api -->
- 592a789: `exportRegions` warns in development about an option the chosen format does not read, such as `compres` for `'pdf'` or `lang` for `'svg'`.
  
  An `ExportFormat` lists the options it reads beyond the shared ones in `options`; png, svg and pdf do. A format that leaves it out is not checked. `pickExportOptions(format, opts)` picks what a format reads.
  
  <!-- entry: api new -->
- d26152c: svg, pdf and diagram-formats take `@weasel-js/export` as a peer, and the svg and pdf formats register in its registry.
  
  `registerSvgExport()` and `registerPdfExport()` register with `@weasel-js/export`'s registry; the packages' own exports are unchanged. For `@weasel-js/pdf` the peer is optional, as core is: only the `./export` entry reads it.
  
  <!-- entry: api -->
- 86c3dda: New `svgBoundsOf(nodes)`: the box an `SvgNode` tree's ink covers, strokes and marker heads included.
  
  It is the `viewBox` `serializeSvg` writes when given none.
  
  Pass it as `viewBox`, `width` and `height` to fit a document to what it draws.
  
  <!-- entry: api -->
- 3b772e0: `svgNodesFromKit` writes a node a painter of your own draws (`registerNodeShape`) from the commands that painter returns, with no `leaf`.
  
  Its path commands keep their fill, stroke and gradients, and its group commands their transform, opacity and clip, inside a `<g>` carrying the pose's rotation and `transform`. Text, image and shader commands are left out, each kind said once to the new `onWarn` option, or with `console.warn` without one. `leaf` still wins where it returns a node.
  
  <!-- entry: rank=5 new api data -->
- d552c5c: An SVG export writes a group's `background` and `border` as a box under its content, and an import reads that box back onto the group.
  
  `svgNodesFromKit` writes such a group as a `<g data-weasel-group-box="true">` holding the box as a path, then a `<g>` of the group's content carrying its clip, so the clip does not cut the border and any SVG reader draws what the canvas does. `svgNodesToKitDrafts` reads that shape back as one group with `data.background`, `data.border`, and the box as its pose; a marked `<g>` edited out of that shape reads as the group it now is. `SvgKitLeafData` gains `border`, and `SvgGroupNode` gains `groupBox`.
  
  <!-- entry: api new data -->
- bfc26b4: `SvgInherits` and `SvgKitInherited` are exported, the types of a node's `inherits` and of the paint a `leaf` callback is handed.
  
  <!-- entry: api -->
- 91e0203: `svgNodesFromKit`'s `leaf` option can return `undefined` to write a node the default way, so a custom leaf can handle one kind of node alone.
  
  <!-- entry: api -->
- 42f9cce: A text node with a background, such as a sticky note, reads back from SVG as one text node instead of a rectangle and a separate text.
  
  `svgLeafFromKit` marks the group it writes for one (`data-weasel-text-frame`, the new `SvgGroupNode.textFrame`), and `svgNodesToKitDrafts` drafts that group as a single text leaf carrying `background`, `padding`, and `overflow: 'clip'` where it clips. The edge and shadow are drawn shapes SVG has no attribute for; a `leaf` callback gets the text with the group's `meta`, so a document that writes them into its own namespace can read them back.
  
  <!-- entry: api data -->
- b5046e5: `exportRegionSvg` writes any region of a scene as an SVG document, and `registerSvgExport()` makes it core's `svg` export format.
  
  It draws a node a consumer painter claims (`painters`, else `registerNodeShape`) from that painter's paths, and a node that derives its path along it. `text` sets how text is written: `'live'` (the default), `'outline'` or `'embed'`. `title` defaults to the region's `name`, and no background is painted unless given. `regionSvgNodes` is the walk alone.
  
  ```ts
  registerSvgExport();
  const blob = await exportRegions(scene, [region], 'svg', { background: '#ffffff' });
  ```
  
  <!-- entry: rank=5 new api -->
- 5d3b9b7: `svgNodesFromKit` and region exports write a node with the painters of the scene it belongs to, including those a canvas's presets installed.
  
  `svgNodesFromKit` reads `nodeShapesOf(tree)` by default; its new `shapes` option names another registry.
  
  <!-- entry: new api -->
- 6e1cc34: SVG export can write text as its glyph outlines, or embed the faces it is set in, so another renderer draws it in the face the canvas does.
  
  `serializeSvg(nodes, { text })` takes `'live'` (the default, a `<text>` as before), `'outline'` (each text node as one filled path per paint, placed as the canvas places it) or `'embed'` (live text, with an `@font-face` rule per face holding the font file as a data URL). Under `'embed'`, text set in a face whose license forbids embedding, or that has no font file behind it, is written as outlines and `onWarn` names the face. Load the outlines first with `await warmSvg(nodes, { text })`.
  
  `svgTextOutlines(node)` is the outline lowering on its own.
  
  <!-- entry: rank=10 api new data -->
- a23ebea: A text node with `fit: 'shrink'` sets its text at the largest size, never above its own, whose lines fit its box.
  
  `TextPose.fit` and `kit:text`'s `data.fit` take `'none'` (the default) or `'shrink'`. `layoutTextPose` resolves it, so the painter, picking, `caretIndexAt`, `textToPath` and the edit overlay all set the text at the fitted size; the overlay edits it at its own size under a zoom smaller by the fit, so the sizes written back are the authored ones. The property panel offers it as "Shrink to fit". `textFitScale(pose)` reads the factor, `bakeTextFit(pose)` writes the fitted sizes out, and SVG export writes the text at its fitted size in every `text` mode. The search is a binary search to `TEXT_FIT_TOLERANCE` of the scale, cached per layout input.
  
  <!-- entry: rank=10 api new -->

### Patch Changes

- bfc26b4: Every type a public signature names can now be written down by a consumer.
  
  Types the declarations named through private aliases are written out, or are geom's `Point` and `Rect`.
  
  <!-- entry: internal -->
- 3a8b706: A blurred drop shadow fills its interior with its full color, as an unblurred one does. This holds for HUD box shadows and text shadows too, on canvas and in SVG export.
  
  `dropShadowLayers` returns `alphas`, the opacity of each path, and `TextFrame.shadow` carries the same; the single `alpha` and `opacity` they replace are deprecated.
  
  <!-- entry: fix visual api deprecates -->
- 5792fce: Mesh gradients with `rgb(…)`, `hsl(…)` or `oklch(…)` corner colors survive SVG export and import. A patch's colors are now written `;`-separated, and files with space-separated colors still read.
  
  <!-- entry: fix data -->
- 4bda721: Own-key lookups go through registry's `getOwn` and `hasOwnKey` rather than hand-written `Object.hasOwn` checks.
  
  <!-- entry: internal -->
- 5c089e8: `exportRegionSvg` places a turned or skewed node where the canvas draws it, painter paths and their gradients included.
  
  <!-- entry: fix data -->
- e58f9c3: A `baseline-shift` given in an absolute unit, such as `4px` or `3pt`, shifts the text by that length.
  
  <!-- entry: fix visual -->
- 6b738ad: A `<tspan>` that sets its own `font-size` beside a `baseline-shift` length, such as `5px` or `0.5em`, rises by that length on SVG import.
  
  <!-- entry: fix visual -->
- cb268d7: `serializeSvg` warns when it writes a pattern fill in `'bounds'` units, which SVG places at the user-space origin, not on the shape's box.
  
  Resolve such a paint with `paintToLocalUnits` before serializing it; the kit's own SVG export already does.
  
  <!-- entry: fix -->
- e0f4c91: Registering an `svg` export format of your own replaces the one `registerSvgExport` added without a development warning.
  
  <!-- entry: behavior -->
- 0dbf7f0: SVG import reads a percentage center on a user-space conic gradient against the viewport, as for linear and radial ones.
  
  <!-- entry: fix data -->
- 406612a: Importing SVG applies an `@container` rule whose prelude is a comma-separated list of queries when any one of them holds, not only the first.
  
  <!-- entry: fix visual -->
- 9e1a07c: `parseSvg` paints a `currentColor` fallback after an unresolved `url()` paint in the `color` in effect, rather than black.
  
  <!-- entry: fix visual -->
- 20053ab: `parseSvg` reads a `stroke-dashoffset` in `em` or `ex` against the element's font size, as it does the dash array and stroke width.
  
  <!-- entry: fix visual -->
- b261adb: `serializeSvg` says each `<defs>` warning once per call, as it does the rest, rather than once per texture fill or marker.
  
  <!-- entry: fix -->
- fc3aeaf: SVG import draws a document's own `<marker>` even when its id is a kit marker's key, such as `arrow`.
  
  A document this package wrote still reads its markers back as kit markers: SVG export now declares the `wzl` namespace whenever it writes a marker.
  
  <!-- entry: fix data -->
- a50e75e: A `dominant-baseline` set on an ancestor, in a stylesheet, or in `style=""` places a `<text>` as it does on the element itself.
  
  <!-- entry: fix visual -->
- 482acd3: SVG import places text set with `dominant-baseline="text-top"` with its top at `y`, and text set `middle` or `central` with its middle at `y`.
  
  <!-- entry: fix data -->
- 8f72646: An SVG dropped at a reduced size scales a group's stroke and border with its contents, and its shapes keep inheriting that stroke.
  
  <!-- entry: fix visual -->
- bc8577d: A text with a background in an SVG dropped at a reduced size keeps its inset from the box's edge in proportion.
  
  <!-- entry: fix visual -->
- 23fe5e7: An SVG written with `text: 'embed'` declares a substituted face under the family its text names. A reader then sets the text in the face the canvas drew.
  
  <!-- entry: fix -->
- 6606d90: An SVG exported with embedded faces reads back the family of a face whose name holds a line break or a control character.
  
  The `@font-face` rule writes each such character as a CSS escape, so the document still parses as XML and the rule keeps the name it was given.
  
  <!-- entry: fix data -->
- b9a8c22: An SVG shape that sets only `fill-opacity` inside a filled `<g>` keeps its translucent fill.
  
  <!-- entry: fix visual data -->
- c201aeb: SVG import reads `font-weight="lighter"`, and computes `bolder` and `lighter` over the inherited weight.
  
  A weight CSS rejects leaves the inherited one standing.
  
  <!-- entry: fix data -->
- ce87000: Importing SVG reads the markers a `<g>` sets. A shape that takes the group's stroke keeps its marker when exported again.
  
  <!-- entry: fix visual data -->
- 2e9f432: `serializeSvg` writes well-formed XML for a path or text inside a painted group when one of its attribute values holds a `>`.
  
  <!-- entry: fix data -->
- 62ce053: SVG import warns about an image pattern's `patternTransform` it cannot read, as it already did for a tile pattern's.
  
  <!-- entry: fix -->
- c6d7970: Exporting a path that takes its group's stroke draws no end marker on a closed path, and strokes a path drawn in pieces only once.
  
  <!-- entry: fix visual -->
- 9eddc4c: SVG import ignores a `stroke-width`, `font-size`, dash, `letter-spacing`, marker, or `clip-path` value CSS rejects. The value beneath it stands, as in a browser, so `stroke-width: thick` over `stroke-width="5"` strokes 5 wide.
  
  <!-- entry: fix visual -->
- 2b30093: SVG properties read keywords in any case, as CSS does. `stroke-linejoin: Round`, `fill-rule: EvenOdd`, and `display="None"` now take effect.
  
  <!-- entry: fix visual -->
- ab421aa: The SVG importer reads a very long length attribute, such as a page of digits or of spaces, in time linear in its length.
  
  <!-- entry: fix perf -->
- 05571fd: `serializeSvg` gives a sized or unseated marker def an id no marker key can spell, so each stroke keeps its own head.
  
  Derived ids are now written with `--` (`arrow--s2`, `arrow--tip`), and a key holding `--` is written under a hashed id; files written before still read back.
  
  <!-- entry: fix data -->
- 93da482: SVG import leaves a `<marker>`'s `display="none"` or hidden parts out of the head it draws.
  
  <!-- entry: fix visual -->
- 3d4a54b: A `<marker>` whose outline width has a unit, such as `stroke-width="0.5mm"`, draws its outline at that width.
  
  <!-- entry: fix visual -->
- 0b0d423: Reading a marker whose parts take the same paint from different elements no longer warns that it paints its parts differently.
  
  <!-- entry: fix -->
- 89b9241: SVG import anchors a `<marker>` with no `viewBox` at its `refX` and `refY` keywords. `center`, `right`, and `bottom` resolve against the marker's own width and height.
  
  <!-- entry: fix visual -->
- e4dc16a: `parseSvg` keeps an element's markers when its stroke is `none` or unset, as SVG draws them. They sit on an `SvgStroke` with a `none` paint, the shape `serializeSvg` already wrote back.
  
  <!-- entry: fix data -->
- f1caee8: A `media` override given as `undefined` keeps that feature's default rather than failing every query on it.
  
  <!-- entry: fix visual -->
- 1aa0af1: Importing a mesh gradient drops a patch whose color does not parse, with a warning. A patch with the wrong number of points or colors was already dropped that way.
  
  <!-- entry: fix data -->
- acff6d2: SVG import drops a mesh gradient patch with a point missing a coordinate, such as `10,`, with a warning. It had read the missing one as 0.
  
  <!-- entry: fix -->
- 7b062ca: A namespaced metadata element's child in another declared namespace keeps it through SVG import and export. `NamespacedElement.children` keys such a child `prefix:local`.
  
  <!-- entry: fix data -->
- eb89dc5: `parseSvg` keeps namespaced elements and attributes named `constructor` or `__proto__` as data, where one used to throw.
  
  `serializeSvg` likewise reads only the namespace meta a document holds.
  
  <!-- entry: fix data -->
- 265137c: A namespaced element kept through SVG import keeps `id` and `foo:id` as two attributes, writing each back under its own name.
  
  An attribute of it in an undeclared namespace, such as `xlink:href`, is dropped, as an undeclared child element already was.
  
  <!-- entry: fix data -->
- 2c93ce3: SVG import ignores a negative `stroke-width` or `font-size`, with a warning, so the value below it or the inherited one stands, as in a browser.
  
  <!-- entry: fix data -->
- 7124255: `parseSvg` keeps a nested `<svg>`'s `opacity`, reading the element as a group that carries it, and moves its children by its `transform`.
  
  <!-- entry: fix visual -->
- 0080be9: SVG import warns when it flattens a `<tspan>` nested in another into its parent's text, dropping the inner one's styling.
  
  <!-- entry: fix -->
- 8bd989e: `parseSvg` resolves a percentage inside a nested `<svg>` sized in percent, or not sized at all, against the viewport around it.
  
  <!-- entry: fix visual -->
- ba05af9: An SVG media query or `transform` naming a feature, unit or function `constructor` reads it as unknown instead of throwing.
  
  <!-- entry: fix -->
- caecf8f: Exporting a custom painter's node places its `'world'` pattern where the canvas draws it. This holds when the node is turned or transformed.
  
  <!-- entry: fix visual -->
- 3d6ca96: `parseSvg` keeps a rectangular `<path>` drawn from another corner or counterclockwise as a path, so its dashes start where written.
  
  <!-- entry: fix visual -->
- bbbadfb: A `<pattern>` image with a `preserveAspectRatio` other than `none` warns that its tile is filled stretched, as a bare `<image>` does.
  
  <!-- entry: fix -->
- bbbadfb: A `<pattern>` whose `<image>` is transformed is dropped as an unsupported pattern, with a warning, instead of read as an upright image fill.
  
  <!-- entry: fix -->
- 9d24719: `parseSvg` moves and scales a pattern fill's tile with the transforms of the shape it fills, as a browser draws it.
  
  An imported pattern is now placed in the user space of the shape it fills, so it travels with the imported node.
  
  <!-- entry: fix data visual -->
- 04d45ec: `exportRegionSvg` keeps a node whose drawn box meets the region, so a turned node or a stroke reaching in is written as PNG and PDF draw it.
  
  <!-- entry: fix -->
- b4e4fa4: In exported SVG, a text run whose own fill or stroke is opaque stays opaque under text whose fill or stroke is translucent.
  
  <!-- entry: fix visual -->
- 8f2eb10: `serializeSvg` writes `stroke="none"` on a text run whose stroke draws nothing, such as one of zero width. Its `<tspan>` no longer takes its text's stroke.
  
  <!-- entry: fix visual data -->
- 1e4dc77: A text run's stroke is written so its `<tspan>` draws as the run does. A cap, join, dash, miter limit, or opacity the node's stroke sets and the run's leaves out is written at its initial value.
  
  <!-- entry: fix data -->
- c8d95f5: Exporting a text run whose stroke paints nothing writes `stroke="none"` on its `<tspan>`, so it no longer takes the text node's stroke.
  
  <!-- entry: fix visual -->
- f8b78a3: A stroke with no `width` scales from its default of 1 when an SVG import fits or bakes a scale. Its width keeps pace with its dashes and heads.
  
  <!-- entry: fix visual -->
- cc7b4de: A gradient stop read with `stop-opacity` packs its alpha into the color with paint's `byteHex`.
  
  <!-- entry: internal -->
- faa4c8d: Importing SVG resolves a gradient stop's `stop-color: currentColor` against the `color` in effect on the stop, instead of reading it as black.
  
  <!-- entry: fix visual -->
- e331441: `parseSvg` draws a `<use>` that is the first child of a `<switch>` whose conditions hold, rather than the alternative after it.
  
  <!-- entry: fix visual -->
- f602e56: `svgLeafFromKit` writes a framed text node's shadow and edge where the canvas draws them, not stretched onto its box.
  
  <!-- entry: fix visual -->
- 5a4f81e: Exporting a text node with an inner or outer stroke draws that stroke on runs that set no stroke of their own, as the canvas does.
  
  <!-- entry: fix visual -->
- e200728: A `baseline-shift` on a `<text>` reaches each `<tspan>` in it that names none of its own. Subscript or superscript text with styled runs keeps its shift through an SVG round trip.
  
  <!-- entry: fix visual -->
- 9b8fcab: Importing SVG draws a `<tspan>` that turns `visibility` back on inside a hidden `<text>`. A hidden `<tspan>` keeps its place but paints nothing.
  
  <!-- entry: fix visual -->
- a82e65b: A `<tspan font-style="normal">` inside italic SVG text imports upright, and exports that way again.
  
  <!-- entry: fix data -->
- 1e4dc77: A `<tspan>` that sets only part of a stroke, such as its width or dash, keeps the rest of the stroke it inherits from its `<text>`.
  
  <!-- entry: fix visual -->
- 66824dc: A `<tspan>`'s user-space stroke gradient follows a transform on its `<text>`, as its fill gradient already did.
  
  <!-- entry: fix visual -->
- 1e4dc77: A `<tspan stroke="inherit">` or `stroke="unset"` draws with its text's stroke instead of a black one, and no longer warns.
  
  <!-- entry: fix visual -->
- 90ba557: A `<tspan stroke="none">` inside stroked text draws unstroked on SVG import.
  
  <!-- entry: fix visual -->
- 7950ee6: Importing SVG places a `<tspan>` with its own `x` on the current line where the `x` says. It warns where no loaded face can measure the gap.
  
  <!-- entry: fix visual -->
- e6c3bdd: A `<style>` rule left unclosed at the end of the sheet, such as `rect{fill:red`, applies in full, as in a browser.
  
  <!-- entry: fix data -->
- 25b8182: A shape whose stroke is drawn inside or outside its edge keeps that alignment when SVG is unpacked into a scene.
  
  <!-- entry: fix visual -->
- bbb2875: SVG import paints a fill or stroke whose `url(#…)` it cannot resolve, with no fallback color, as `none`. Browsers do the same; the import still warns.
  
  <!-- entry: fix visual -->
- 80940a2: Importing SVG reads an `em` or `ex` length on a shape, image, or text drawn by a `<use>` against the font size the `<use>` gives it, as browsers do.
  
  <!-- entry: fix visual -->
- c859cb8: `parseSvg` leaves out a hidden or condition-failing `<symbol>` child, or hidden `<use>` target, as it does any other element.
  
  A foreign-namespace child of a `<symbol>` is skipped without a warning, and `keepHidden` keeps hidden ones marked hidden.
  
  <!-- entry: fix visual -->
- 64e4aaf: Importing SVG draws a shape that sets `visibility="visible"` inside a `<use>` whose own visibility is hidden.
  
  <!-- entry: fix visual -->
- 3072890: Importing SVG counts each `<use>` reference toward the nesting limit. A long chain of references leaves the rest of the document drawn.
  
  <!-- entry: fix data -->
- 905e345: Importing SVG keeps the `opacity` and `clip-path` of a `<use>` on what it draws.
  
  <!-- entry: fix visual -->
- 152cc89: Importing SVG keeps a fill or stroke a `<use>` sets as its shape's own.
  
  <!-- entry: fix data visual -->
- 7dd6c75: SVG import reads a minified `viewBox` or `rotate` list whose numbers abut, such as `viewBox="0-10 100 100"`.
  
  A `viewBox` with a unit or other trailing text in it is dropped, as browsers drop it.
  
  <!-- entry: fix data -->
- d9eb095: A texture fill exported to SVG carries a `none` fallback after its reference, which points at nothing.
  
  `nativeSvgKind('texture')` now answers `false`.
  
  <!-- entry: fix data -->
- Updated dependencies [5099ca3]
- Updated dependencies [e5f53c6]
- Updated dependencies [74e52e2]
- Updated dependencies [617fd6c]
- Updated dependencies [03c5f2f]
- Updated dependencies [fe3c2df]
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
- Updated dependencies [643c699]
- Updated dependencies [0dc7968]
- Updated dependencies [ca5bcb0]
- Updated dependencies [6da5a3b]
- Updated dependencies [4fb8cbf]
- Updated dependencies [a7dab9f]
- Updated dependencies [63fbbdf]
- Updated dependencies [3f23bc8]
- Updated dependencies [9249b26]
- Updated dependencies [f20931c]
- Updated dependencies [15072f4]
- Updated dependencies [44848fe]
- Updated dependencies [9a3bf41]
- Updated dependencies [edcd3a6]
- Updated dependencies [3bf5d6c]
- Updated dependencies [b5d4882]
- Updated dependencies [21d7e6b]
- Updated dependencies [ff7314a]
- Updated dependencies [315f5ee]
- Updated dependencies [97f1f86]
- Updated dependencies [1566d81]
- Updated dependencies [6bbc0e5]
- Updated dependencies [33c1e37]
- Updated dependencies [62f5560]
- Updated dependencies [6fb8869]
- Updated dependencies [ec44e4c]
- Updated dependencies [063b00c]
- Updated dependencies [bfc8672]
- Updated dependencies [8dd351a]
- Updated dependencies [8a1c306]
- Updated dependencies [c4cb671]
- Updated dependencies [840a01b]
- Updated dependencies [f172abc]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [7b0562e]
- Updated dependencies [39fd347]
- Updated dependencies [f5058e3]
- Updated dependencies [7f1cc2d]
- Updated dependencies [29d293c]
- Updated dependencies [0c07b8d]
- Updated dependencies [6cef61c]
- Updated dependencies [76a1854]
- Updated dependencies [fcc5602]
- Updated dependencies [aaa6a30]
- Updated dependencies [1857565]
- Updated dependencies [41c0399]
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
- Updated dependencies [d917fd4]
- Updated dependencies [37c0385]
- Updated dependencies [fcc5602]
- Updated dependencies [a2df698]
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
- Updated dependencies [03c5f2f]
- Updated dependencies [8764186]
- Updated dependencies [f3c2f12]
- Updated dependencies [81f2080]
- Updated dependencies [84a4212]
- Updated dependencies [7542fc9]
- Updated dependencies [319879e]
- Updated dependencies [8d7296a]
- Updated dependencies [e6ec996]
- Updated dependencies [9a3bf41]
- Updated dependencies [d3d3973]
- Updated dependencies [22c6086]
- Updated dependencies [df9dba4]
- Updated dependencies [2729716]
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
- Updated dependencies [cfc0732]
- Updated dependencies [3a8b706]
- Updated dependencies [471581b]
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
- Updated dependencies [f9b150c]
- Updated dependencies [583bd6d]
- Updated dependencies [d353c85]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [95ca540]
- Updated dependencies [180ec74]
- Updated dependencies [36dac61]
- Updated dependencies [4674f07]
- Updated dependencies [9787bca]
- Updated dependencies [16a2eed]
- Updated dependencies [3eb3209]
- Updated dependencies [2ac34a7]
- Updated dependencies [7e60049]
- Updated dependencies [31c843e]
- Updated dependencies [c7db707]
- Updated dependencies [e0f4c91]
- Updated dependencies [592a789]
- Updated dependencies [3130e99]
- Updated dependencies [f7d0cda]
- Updated dependencies [d26152c]
- Updated dependencies [d26152c]
- Updated dependencies [6ee98b4]
- Updated dependencies [a3136aa]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [824eca6]
- Updated dependencies [6bb95ac]
- Updated dependencies [6619ff1]
- Updated dependencies [3c212ef]
- Updated dependencies [23d94db]
- Updated dependencies [50900c3]
- Updated dependencies [d916cae]
- Updated dependencies [98df398]
- Updated dependencies [77670c1]
- Updated dependencies [c131bff]
- Updated dependencies [c117e62]
- Updated dependencies [89f4197]
- Updated dependencies [95a1a63]
- Updated dependencies [a343f1b]
- Updated dependencies [221fe20]
- Updated dependencies [cc5b0c3]
- Updated dependencies [9455fc1]
- Updated dependencies [6606d90]
- Updated dependencies [5879169]
- Updated dependencies [959af37]
- Updated dependencies [890ce71]
- Updated dependencies [5e44587]
- Updated dependencies [da15963]
- Updated dependencies [e95a396]
- Updated dependencies [8e5f1cf]
- Updated dependencies [57df97b]
- Updated dependencies [4daf896]
- Updated dependencies [dbf591e]
- Updated dependencies [d4a593d]
- Updated dependencies [662f94f]
- Updated dependencies [956a71a]
- Updated dependencies [7001f43]
- Updated dependencies [558f742]
- Updated dependencies [39422f9]
- Updated dependencies [b1cfa76]
- Updated dependencies [bb7be0b]
- Updated dependencies [1cee200]
- Updated dependencies [9339b45]
- Updated dependencies [4be1a3f]
- Updated dependencies [787c496]
- Updated dependencies [37514fc]
- Updated dependencies [bebd64f]
- Updated dependencies [4baee32]
- Updated dependencies [8745b50]
- Updated dependencies [df2ae04]
- Updated dependencies [7dbeddb]
- Updated dependencies [dbf591e]
- Updated dependencies [839a4b2]
- Updated dependencies [1810479]
- Updated dependencies [d598b83]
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
- Updated dependencies [cf24657]
- Updated dependencies [1d5a968]
- Updated dependencies [95bd84c]
- Updated dependencies [2338cee]
- Updated dependencies [034f292]
- Updated dependencies [1d207f7]
- Updated dependencies [dcdff5d]
- Updated dependencies [f6d2a19]
- Updated dependencies [ed0fff4]
- Updated dependencies [8764186]
- Updated dependencies [a7dab9f]
- Updated dependencies [3a1bfaa]
- Updated dependencies [42f1123]
- Updated dependencies [6943c8d]
- Updated dependencies [9b7e01c]
- Updated dependencies [aedb49f]
- Updated dependencies [e044df2]
- Updated dependencies [4a18e17]
- Updated dependencies [27649f2]
- Updated dependencies [5117a3c]
- Updated dependencies [a0f437e]
- Updated dependencies [19f8e39]
- Updated dependencies [8882b53]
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
- Updated dependencies [8c63002]
- Updated dependencies [1026606]
- Updated dependencies [5ddbb1f]
- Updated dependencies [aa1dfd3]
- Updated dependencies [e6871f1]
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
- Updated dependencies [8c7d44b]
- Updated dependencies [b2b79f1]
- Updated dependencies [ea36901]
- Updated dependencies [65ac904]
- Updated dependencies [ec23b4e]
- Updated dependencies [d2002e0]
- Updated dependencies [34090f0]
- Updated dependencies [b0905a2]
- Updated dependencies [bfc31d6]
- Updated dependencies [de8f61d]
- Updated dependencies [a23ebea]
- Updated dependencies [b10e05f]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [b3b9f5e]
- Updated dependencies [1ba9061]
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
- Updated dependencies [75ef9fb]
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
- Updated dependencies [9204311]
- Updated dependencies [a0bb229]
- Updated dependencies [aedb49f]
- Updated dependencies [0bb9ac6]
- Updated dependencies [067cf55]
- Updated dependencies [b750660]
- Updated dependencies [5b5d307]
- Updated dependencies [dc881e4]
- Updated dependencies [7b298cb]
- Updated dependencies [0a05da3]
- Updated dependencies [3e108b4]
- Updated dependencies [f4e98a4]
- Updated dependencies [b323f97]
- Updated dependencies [0bb71da]
- Updated dependencies [4bda721]
- Updated dependencies [744fbce]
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
- Updated dependencies [e4a8c4f]
- Updated dependencies [aeda396]
- Updated dependencies [2ee9af5]
- Updated dependencies [c1da54a]
- Updated dependencies [aeda396]
- Updated dependencies [e30b99b]
- Updated dependencies [e4a8c4f]
- Updated dependencies [e0f4c91]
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
- Updated dependencies [f544aeb]
- Updated dependencies [c8b8348]
- Updated dependencies [1e1d4c6]
- Updated dependencies [33b9074]
- Updated dependencies [dd3fdb0]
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
- Updated dependencies [7dd8e23]
- Updated dependencies [e265bdc]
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
- Updated dependencies [af132bc]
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
- Updated dependencies [a3958dc]
- Updated dependencies [75634a6]
- Updated dependencies [6fcc7aa]
- Updated dependencies [59e80c0]
- Updated dependencies [0e80f73]
- Updated dependencies [c873b55]
- Updated dependencies [aedb49f]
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
- Updated dependencies [f5e0446]
- Updated dependencies [f6c305d]
- Updated dependencies [00a1f20]
- Updated dependencies [6451f0c]
- Updated dependencies [f3a1232]
- Updated dependencies [d55c488]
- Updated dependencies [56fda8d]
- Updated dependencies [5c778a0]
- Updated dependencies [162f816]
- Updated dependencies [f88d616]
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
- Updated dependencies [fd6c009]
- Updated dependencies [2076b1b]
- Updated dependencies [429e80c]
- Updated dependencies [49b3b13]
- Updated dependencies [17d184b]
- Updated dependencies [cabffe5]
- Updated dependencies [f92300d]
- Updated dependencies [d569abf]
- Updated dependencies [76ca845]
- Updated dependencies [431aa8e]
- Updated dependencies [1ac16c5]
- Updated dependencies [a82e65b]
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
- Updated dependencies [2557ab3]
- Updated dependencies [7a7ea82]
- Updated dependencies [a23923e]
- Updated dependencies [9246f97]
- Updated dependencies [843859b]
- Updated dependencies [4816dc3]
- Updated dependencies [97cce9d]
- Updated dependencies [6bfce5e]
- Updated dependencies [4ae3b06]
- Updated dependencies [fbb5fcd]
- Updated dependencies [24ac265]
- Updated dependencies [9f9a61a]
- Updated dependencies [b646c27]
- Updated dependencies [850db0a]
- Updated dependencies [ef3ebdd]
- Updated dependencies [0828a03]
- Updated dependencies [b92bf56]
- Updated dependencies [0828a03]
- Updated dependencies [f23829c]
- Updated dependencies [9521334]
- Updated dependencies [0177219]
- Updated dependencies [670aeb3]
- Updated dependencies [12cfcfc]
- Updated dependencies [f86aaa2]
- Updated dependencies [6222db5]
- Updated dependencies [cfebac4]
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
- Updated dependencies [4069e86]
- Updated dependencies [201717b]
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
- Updated dependencies [5202a9f]
- Updated dependencies [78dd590]
- Updated dependencies [d3f717d]
- Updated dependencies [27704ec]
- Updated dependencies [60c082d]
- Updated dependencies [46ec294]
- Updated dependencies [ae15ab8]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [42af0bf]
- Updated dependencies [de2d442]
- Updated dependencies [4c592ae]
- Updated dependencies [3a28bbb]
- Updated dependencies [6fb8869]
- Updated dependencies [a0d5f84]
- Updated dependencies [6153ae7]
- Updated dependencies [6a06f54]
- Updated dependencies [3551ece]
- Updated dependencies [fd2cbc8]
- Updated dependencies [959f804]
- Updated dependencies [6b5336b]
- Updated dependencies [e970fad]
- Updated dependencies [dc881e4]
- Updated dependencies [30e2485]
- Updated dependencies [95083bc]
- Updated dependencies [cbaa22a]
- Updated dependencies [bb03b55]
- Updated dependencies [1377fab]
- Updated dependencies [9199cb5]
- Updated dependencies [8ac8a64]
- Updated dependencies [de1e1c0]
- Updated dependencies [4aaefe7]
- Updated dependencies [c356829]
- Updated dependencies [fcc5602]
- Updated dependencies [cbf500e]
- Updated dependencies [c5a7102]
- Updated dependencies [3871e2f]
- Updated dependencies [c3f3d9a]
- Updated dependencies [5548d73]
- Updated dependencies [e824816]
- Updated dependencies [3871e2f]
- Updated dependencies [4377fe2]
- Updated dependencies [45559fc]
- Updated dependencies [685bc3d]
- Updated dependencies [6111c56]
- Updated dependencies [bce203a]
- Updated dependencies [accc590]
- Updated dependencies [4b0b9df]
- Updated dependencies [f9ed89f]
- Updated dependencies [cea89d2]
- Updated dependencies [a23ebea]
- Updated dependencies [8d3c536]
- Updated dependencies [62aede0]
- Updated dependencies [e3a1721]
- Updated dependencies [72544b9]
- Updated dependencies [0cc203a]
- Updated dependencies
- Updated dependencies [86019a4]
- Updated dependencies [fd2cbc8]
- Updated dependencies [4bee28f]
- Updated dependencies [50cf32b]
- Updated dependencies [9d1f28d]
- Updated dependencies [f4115e7]
- Updated dependencies [d9eb095]
- Updated dependencies [c62a3d3]
- Updated dependencies [f9427e6]
- Updated dependencies [02f9570]
- Updated dependencies [368fb5f]
- Updated dependencies [dd7e196]
- Updated dependencies [963f8fd]
- Updated dependencies [ba59515]
- Updated dependencies [de71f7d]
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
- Updated dependencies [a5c1865]
- Updated dependencies [0d977b8]
- Updated dependencies [6494d25]
- Updated dependencies [30bf620]
- Updated dependencies [41f0773]
- Updated dependencies [c4783b4]
- Updated dependencies [edcb456]
- Updated dependencies [f2b94bc]
- Updated dependencies [4198fea]
- Updated dependencies [0ac8104]
- Updated dependencies [475c725]
- Updated dependencies [adca5ed]
- Updated dependencies [793ac72]
- Updated dependencies [c7db707]
- Updated dependencies [ca65c7b]
- Updated dependencies [987dd51]
- Updated dependencies [d2002e0]
- Updated dependencies [812c469]
- Updated dependencies [f71667e]
- Updated dependencies [12816b7]
- Updated dependencies [5b8e066]
- Updated dependencies [087e02c]
- Updated dependencies [413e38c]
- Updated dependencies [55fd480]
- Updated dependencies [aec0cec]
- Updated dependencies [f98f4f3]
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
  - @weasel-js/core@2.0.0
  - @weasel-js/stroke@2.0.0
  - @weasel-js/geom@2.0.0
  - @weasel-js/text@2.0.0
  - @weasel-js/font@2.0.0
  - @weasel-js/text-tools@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0
  - @weasel-js/export@2.0.0
  - @weasel-js/paint-kinds@2.0.0

## 1.19.1

### Minor Changes

- d66e90e: `svgDraftSpecs` turns `svgNodesToKitDrafts`'s drafts into the node specs a scene adds. Poses come out local to their frames, and boolean groups rebuilt.
  
  ```ts
  const drafts = svgNodesToKitDrafts(parseSvg(text), () => scene.mintId());
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition })) scene.add(spec);
  ```
  
  <!-- entry: api -->

### Patch Changes

- d66e90e: A boolean group dropped or pasted as SVG keeps its operands where the file drew them, rather than shifted by the group's own position.
  
  <!-- entry: fix -->
- fb9e364: `unpackSvgFiles` warns that a dropped file that is not an SVG document failed to parse, and why, not that it held nothing.
  
  <!-- entry: fix -->
- 8ea61a3: SVG export writes a rect, ellipse, polygon or star shape node as the outline the canvas draws instead of leaving it out.
  
  <!-- entry: rank=5 fix data -->
- Updated dependencies [c91c39c]
- Updated dependencies [d65a34b]
- Updated dependencies [c93b396]
- Updated dependencies [687501a]
- Updated dependencies [3e8a149]
- Updated dependencies [b1fdbf3]
- Updated dependencies [687501a]
- Updated dependencies [de8f829]
- Updated dependencies [e8de9c3]
- Updated dependencies [e17dbd6]
- Updated dependencies [2bb5cde]
- Updated dependencies [1f42c0c]
- Updated dependencies [34e40b2]
- Updated dependencies [d9a7171]
- Updated dependencies [f0ef9ba]
- Updated dependencies [9b03a7b]
- Updated dependencies [e17dbd6]
- Updated dependencies [a2627b8]
- Updated dependencies [2a32658]
- Updated dependencies [dbbca9f]
- Updated dependencies [3cd42d9]
- Updated dependencies [913a468]
- Updated dependencies [eb6276d]
- Updated dependencies [34dfc04]
- Updated dependencies [ef4ff01]
- Updated dependencies [5e0f965]
- Updated dependencies [c3c9f05]
- Updated dependencies [7f2951f]
- Updated dependencies [a760b7b]
- Updated dependencies [d11f1df]
- Updated dependencies [baa3137]
- Updated dependencies [c12b7a7]
- Updated dependencies [1ba8505]
- Updated dependencies [500c153]
- Updated dependencies [661582d]
- Updated dependencies [5b509a7]
- Updated dependencies [c3c9f05]
- Updated dependencies [73bdfc7]
- Updated dependencies [b39b992]
- Updated dependencies [b39b992]
- Updated dependencies [8ea61a3]
- Updated dependencies [59a1c5f]
- Updated dependencies [5c1d019]
- Updated dependencies [f0946c4]
- Updated dependencies [1f55652]
- Updated dependencies [d3a8b36]
- Updated dependencies [635431c]
- Updated dependencies [60d4ba5]
- Updated dependencies [f6a2555]
- Updated dependencies [9a0d9d1]
- Updated dependencies [e45b7e4]
- Updated dependencies [9bd6635]
- Updated dependencies [2a03672]
- Updated dependencies [7036750]
- Updated dependencies [58298fa]
- Updated dependencies [71c3f85]
- Updated dependencies [7e954c5]
- Updated dependencies [8cd600b]
- Updated dependencies [57c0cf0]
- Updated dependencies [f58d2be]
- Updated dependencies [216d193]
- Updated dependencies [e20a471]
- Updated dependencies [b62d643]
- Updated dependencies [36b51a0]
- Updated dependencies [ce1f1a7]
- Updated dependencies [e0e1f22]
- Updated dependencies [0cbbb94]
- Updated dependencies [6d1a52e]
- Updated dependencies [ca3a89a]
- Updated dependencies [5461e84]
- Updated dependencies [5c64825]
- Updated dependencies [8941d77]
- Updated dependencies [f611d11]
- Updated dependencies [e6959cc]
- Updated dependencies [59485d4]
- Updated dependencies [141697f]
- Updated dependencies [28404b3]
- Updated dependencies [b4e8f97]
- Updated dependencies [3fd5c6f]
- Updated dependencies [16900c1]
- Updated dependencies [98243b2]
- Updated dependencies [184acd6]
  - @weasel-js/core@1.19.1
  - @weasel-js/geom@1.19.1
  - @weasel-js/stroke@1.19.1

## 1.19.0

### Patch Changes

- 65ee9a0: Layouts, bounds, legends and reports over hundreds of thousands of items no longer overflow the call stack. This covers, for example, a grid of a million nodes, a million pages, a polyline of a million points and a store of a million prefs records.
  
  <!-- entry: fix -->
- 741b33c: `serializeSvg` no longer fades a shape inheriting its paint from a group when a group further out set an opacity for that paint.
  
  A group writing its own fill or stroke states every attribute of it that an outer group set, `fill-opacity="1"` included.
  
  <!-- entry: fix visual -->
- 5f50ea6: An imported `userSpaceOnUse` marker, or a head written with a size, scales with its stroke under a scaling transform, as a browser draws it.
  
  <!-- entry: fix visual -->
- 37e387f: An imported `<text>` without `xml:space="preserve"` reads a newline as a space, as browsers draw it, rather than joining the words.
  
  <!-- entry: fix -->
- 741b33c: `serializeSvg`, `escapeText` and `escapeAttr` write a character XML cannot hold as U+FFFD instead of dropping it.
  
  That covers control characters, U+FFFE, U+FFFF and half a surrogate pair; `serializeSvg` warns once through `onWarn` when its input held one.
  
  <!-- entry: fix -->
- 3a1b492: A stylesheet rule using `:nth-child(… of S)` or `:nth-last-child(… of S)` ranks with S's specificity added, as CSS Selectors 4 has it.
  
  <!-- entry: rank=-5 fix -->
- 4606941: `parseSvg` sets `ParseResult.error` when the text is not an SVG document, so a caller can tell an unreadable file from an empty drawing.
  
  That means malformed XML or a root that is not `<svg>`; the message is still its one warning.
  
  <!-- entry: api -->
- aa46f79: `parseSvg` releases the document it parsed, so thousands of calls under jsdom no longer run out of memory.
  
  <!-- entry: fix perf -->
- 43755f1: A marker head sized in world units scales with its stroke when a transform is baked into a node or an import is fit to its viewport. A `{ px }` head keeps its screen size.
  
  <!-- entry: fix visual -->
- cfc03c6: A `transform` whose numbers abut as minifiers write them (`translate(10-20)`, `scale(.5.5)`) is read as browsers read it, not ignored.
  
  <!-- entry: fix -->
- 57e12cb: `parseSvg` drops a shape whose coordinates reach past what a path can store, with a warning, rather than keeping `Infinity` and `NaN` coordinates.
  
  The limit is float32's range from the path's origin: a `<line x2="6.8e38">`, or a `<rect>` under `transform="scale(1e308)"`.
  
  <!-- entry: fix -->
- 741b33c: `parseSvg` no longer hangs on `<use>` references that multiply, or throws on elements nested thousands deep.
  
  It draws at most 100,000 elements through `<use>` references per document and walks elements at most 512 deep, warning once when either limit stops it.
  
  <!-- entry: fix -->
- 12f254e: A text node with a `background` can draw an `edge` and a `shadow`, and sticky notes have both by default.
  
  `edge` (`{ width, shade }`) is a rule just inside the box in the background's color mixed toward black, keeping the background's hue when it changes; `shadow` (`{ x, y, blur, alpha }`) draws under it. `textFrameOf` describes the frame once, and the canvas painter and the SVG export both draw from it. The renderer's new `dropShadowLayers` and `dropShadowCommand` build a shadow as stacked translucent shapes with no blur pass, and hud's `box-shadow` now draws through them.
  
  <!-- entry: rank=10 new api visual -->
- Updated dependencies [0896b71]
- Updated dependencies [aaeec8d]
- Updated dependencies [bbfb059]
- Updated dependencies [65ee9a0]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [6ff27f5]
- Updated dependencies [b5303e3]
- Updated dependencies [b1309b2]
- Updated dependencies [b5303e3]
- Updated dependencies [b5303e3]
- Updated dependencies [4977d31]
- Updated dependencies [2cc9303]
- Updated dependencies [b1309b2]
- Updated dependencies [ca65cf7]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
- Updated dependencies [056d901]
- Updated dependencies [42e088a]
- Updated dependencies [214a57e]
- Updated dependencies [8a41dc2]
- Updated dependencies [433a5ad]
- Updated dependencies [b1309b2]
- Updated dependencies [01e5634]
- Updated dependencies [4ecaf12]
- Updated dependencies [3ed07dc]
- Updated dependencies [25b09cf]
- Updated dependencies [867f10c]
- Updated dependencies [d5a83f9]
- Updated dependencies [799636f]
- Updated dependencies [c09afdf]
- Updated dependencies [e36ca03]
- Updated dependencies [3feac74]
- Updated dependencies [b8ea958]
- Updated dependencies [b8ea958]
- Updated dependencies [a98d4ee]
- Updated dependencies [a74983a]
- Updated dependencies [a43fd34]
- Updated dependencies [d83feb6]
- Updated dependencies [14398f2]
- Updated dependencies [39c0d34]
- Updated dependencies [63edf95]
- Updated dependencies [7620d78]
- Updated dependencies [5f06b1f]
- Updated dependencies [b8ea958]
- Updated dependencies [1fc9a81]
- Updated dependencies [e913291]
- Updated dependencies [44999ca]
- Updated dependencies [faaeb54]
- Updated dependencies [0e8df4d]
- Updated dependencies [adc2756]
- Updated dependencies [4be628a]
- Updated dependencies [7a7c2ef]
- Updated dependencies [fef31b7]
- Updated dependencies [2bde466]
- Updated dependencies [f718790]
- Updated dependencies [f137f48]
- Updated dependencies [f0c159d]
- Updated dependencies [caffe33]
- Updated dependencies [18122f9]
- Updated dependencies [4bbda04]
- Updated dependencies [886642a]
- Updated dependencies [b1309b2]
- Updated dependencies [7b9e651]
- Updated dependencies [efac12a]
- Updated dependencies [ebab03f]
- Updated dependencies [92adc08]
- Updated dependencies [0a82772]
- Updated dependencies [eaff448]
- Updated dependencies [acba0d3]
- Updated dependencies [436e3d2]
- Updated dependencies [caffe33]
- Updated dependencies [025711f]
- Updated dependencies [65ae35d]
- Updated dependencies [77cc6e1]
- Updated dependencies [afa1429]
- Updated dependencies [582dfcb]
- Updated dependencies [12f254e]
- Updated dependencies [0866208]
- Updated dependencies [96bbb4a]
- Updated dependencies [3643214]
- Updated dependencies [b8ea958]
- Updated dependencies [b1309b2]
- Updated dependencies [b80eae4]
- Updated dependencies [b1309b2]
- Updated dependencies [73fd11f]
- Updated dependencies [5bc9b94]
- Updated dependencies [038a0da]
- Updated dependencies [38223ed]
- Updated dependencies [0a6a876]
- Updated dependencies [faaeb54]
  - @weasel-js/core@1.19.0
  - @weasel-js/geom@1.19.0
  - @weasel-js/stroke@1.19.0

## 1.18.2

### Patch Changes

- 30dd2dc: Fixes to PDF texture fills, retained bounds, canvas readback, SVG lengths and runtime bitmaps, hex colors and pattern tiles.
  
  - `writePdf` looks a texture paint up as the renderer does, so an image paint (`{ kind: 'image', src }`) the renderer has not drawn yet, and a tile pattern evicted from its cache, export instead of being skipped. A texture paint's `width` and `height` set the tile's size in the PDF, as they do on the canvas; it used to tile at the texture's pixel size. `getTexture` and `tileExtent` are exported from `@weasel-js/renderer` for this.
  - A path with no points and a sprites run of no sprites bound as empty, so neither stretches a retained surface, or a PDF group rasterized for its effects, to the whole buffer.
  - `WeaselRenderer.readPixels` and `readPixelsSync` throw a `RangeError` for a rect that is not whole device pixels. Such a rect used to come back with its rows misplaced.
  - `parseSvg` reads a length too large to hold (`width="1e400"`, `letter-spacing="1e400"`, `stroke-width="1e400"`) as unset, where it read an infinity.
  - `byteHex`, and every hex color written through it (`rgbaToHex`, `lerpPaint`, `colorLiteralToHex`), writes a NaN channel as `00`. It used to write the letters `NaN`, which nothing parses back.
  - A tile pattern whose `size` holds no whole pixel (0, a fraction below 1, negative, NaN, infinite) resolves no texture and draws nothing. In Chromium it used to throw out of the painter that resolved it.
  - `serializeSvg` writes an image, or an image pattern, drawn from a `bitmapSrc` bitmap (a canvas snapshot, a video frame) as a PNG data URL, so the exported file shows it. It used to write the bitmap's runtime name, which no other document can load. Where no 2D canvas can draw the bitmap (no DOM, a closed bitmap) it keeps the name and warns. `isBitmapSrc` is exported from `@weasel-js/core` alongside `bitmapSrc`.
- Updated dependencies [8048831]
- Updated dependencies [e4b64b6]
- Updated dependencies [895ed9b]
- Updated dependencies [0c77d00]
- Updated dependencies [fc38c90]
- Updated dependencies [389a7f9]
- Updated dependencies [7457319]
- Updated dependencies [0e5661d]
- Updated dependencies [707636a]
- Updated dependencies [30dd2dc]
- Updated dependencies [d16f1ca]
- Updated dependencies [cd61bfa]
- Updated dependencies [d373a31]
- Updated dependencies [07205dd]
- Updated dependencies [5d2451b]
- Updated dependencies [800c96b]
- Updated dependencies [8d97dd3]
  - @weasel-js/core@1.18.2
  - @weasel-js/stroke@1.18.2
  - @weasel-js/geom@1.18.2

## 1.18.1

### Patch Changes

- dd5b82a: Fixes to PDF output, SVG transform reading, the Mermaid and draw.io round trips, and the d3 binding's docs.
  
  - `writePdf` writes no fill for a path whose fill covers nothing (no commands, or only open subpaths under `openFill: 'none'`), and clips such a path to an empty rectangle. Before, it wrote a painting or clipping operator with no path, which PDF has no meaning for.
  - Mermaid text reads `&` only as the start of an HTML reference (`&amp;`, `&#65;`) and `#` only as the start of Mermaid's (`#quot;`, `#65;`). Text such as `&65;` or `&x41;` no longer reads back as `A`, and `##65;` keeps its first `#`.
  - Mermaid sequence text escapes an `&` before a `#`, so a message reading `&#65;` reads back as written instead of as `#65;`.
  - A Mermaid quadrant chart point named like a statement (`title Outlier`, `x-axis drift`, `accTitle`, `%% note`) is written quoted, so it reads back as a point instead of as a title, an axis, accessibility text or a comment. A quoted quadrant name or label is escaped like other Mermaid text, so one holding a literal `#35;` or `#quot;` reads back as written.
  - draw.io end labels are written as plain text (`html=0`), so a label holding `<b>` or `&amp;` reads back, and draws in draw.io, as written instead of as markup.
  - Mermaid pie, packet and xychart labels and titles are escaped like every other Mermaid text, so a label holding a literal `#quot;`, `#35;` or `<b>` reads back as written. Reading their quoted text now decodes every Mermaid and HTML reference, not only `#quot;`.
  - `parseSvg` ignores a `transform` list that does not parse whole, as browsers do: an unknown function, a function with the wrong number of arguments (`matrix()` short of six, `rotate(30 5)`), an argument that is not a plain number (`translate(10px)`), or text between functions. Before, it applied the functions it could read. The warning now says which of these it was; only an unknown function is reported as unsupported.
  - `BindOptions.layer` documents its default as the first of `scene.layers`, which is what `join()` uses, rather than the first system layer.
- Updated dependencies [7a33153]
- Updated dependencies [f2a1845]
- Updated dependencies [7537af5]
- Updated dependencies [f4d2261]
- Updated dependencies [112f6bb]
- Updated dependencies [860ab3b]
  - @weasel-js/core@1.18.1
  - @weasel-js/geom@1.18.1
  - @weasel-js/stroke@1.18.1

## 1.18.0

### Patch Changes

- fe6a382: Stroke, paint and alignment fixes:
  
  - A closed zero-length subpath (`M5 5Z`, `M5 5L5 5Z`) draws its round or square cap as a dot, as SVG strokes it.
  - A closed subpath's last vertex takes a mid marker.
  - An inner stroke at least as wide as a rect's narrower side fills the rect, as it does the same polygon, instead of turning the rect inside out and drawing outside it. `ribbonAligns` (stroke) and `alignedStrokeRectHolds` (paint) say when a rect's aligned ribbon is built in place.
  - An upright selection outline and the selection handles' outlines are aligned once; they were shifted for `align` and then shifted again by the renderer.
  - SVG export writes gradient stops in offset order, and a stop past 0..1 as the color the ramp has there, so the file reads back as the gradient the kit paints.
  - Interpolating two gradients pairs their stops by offset, not by list position.
- b7ef242: Fix SVG import and PDF path output found in an audit.
  
  - `writePdf` places a path measured from an origin (far from 0) at its own coordinates instead of offset by the origin.
  - `parseSvg` reads `<rect>` `rx`/`ry` as SVG 2 does: a missing or negative radius takes the other's value, the two stay independent, each is clamped to half its own side, and either one at 0 gives square corners.
  - `parseSvg` gives an `<ellipse>` radius left out the other's value.
  - `pathFromD` reads a form feed between arc arguments as whitespace.
  - `parseSvg` multiplies a color's own alpha by `fill-opacity` / `stroke-opacity` rather than replacing it.
  - `parseSvg` reads `fill-opacity` and a color's alpha on `<text>` and `<tspan>`, and `serializeSvg` writes a run's fill opacity.
  - `serializeSvg`'s default `viewBox` boxes each path's stroke and marker heads, not just its geometry, so a stroked shape at the edge keeps the outer half of its stroke. Core exports `strokedBounds`, the box a stroke covers along a path, which it measures with.
- f148cf9: SVG import fixes:
  
  - A declaration CSS rejects (`style="fill: bogus"`, an invalid presentation attribute) no longer wins the cascade and paints black; the declaration below it, or inheritance, stands. `unset` and `initial` are read.
  - `url('#id')` and `url("#id")` references resolve in paints and markers, a paint's `none` fallback is taken, and `none` is read in any case.
  - A `<clipPath>`'s own `transform` is applied, and `clip-rule` is read and written back.
  - `<a>` is read as a group, and `<switch>` draws its first child whose `requiredExtensions` and `systemLanguage` hold and that the parser can draw.
  - `<use>` draws the element it references, `<symbol>` included; a reference cycle is reported and drawn as nothing.
- b93c1dd: Fixes from an audit of ui-logic, editor and the icon packages, and one definition each for decisions several packages answered separately:
  
  - The icons plugin reads the namespace of an `icons.gen` compiled to JavaScript, so its `icon()` calls are rewritten as a TypeScript one's are.
  - Releasing an icon table a second time no longer bumps the registry's version and notifies its subscribers.
  - `envPx` reads a token set to a bare `0` as 0px, as CSS does, instead of using its fallback or throwing.
  - New in geom: `trimNumber(n, places = 6)`, which pathToD, svg and the renderer's mesh writer now share. The mesh writer kept four decimal places where its comment said it matched svg's six; it now writes six.
  - New in geom: `rectBetween(ax, ay, bx, by)`, the rect two corners span, used by core's drag rect, marquee, area select, anchor marquee, insert extent, measurement and parallax, and by diagram's segment boxes.
  - New in registry: `freshId(base, taken, opts)`, the first free numbered id, used by core's `nextPageId`, diagram's stage, wire, group and sequence ids, and labkit's snapshot names.
  - paint exports `byteHex` and `lerpHueDeg`. core's `withAlpha01` and p-touch's lbx colors write hex through the first. theme's ramps blend hues through the second, so two anchors exactly opposite now blend the positive way round, as CSS's `shorter` does, where before they went the negative way.
  - gestures' `matchKey` takes a readonly key list, and routing's key bindings match through it.
  - ui-logic's `clampTo` is now geom's `clamp` under another name, and is deprecated.
- Updated dependencies [4161bcd]
- Updated dependencies [fe6a382]
- Updated dependencies [b7ef242]
- Updated dependencies [c7e8680]
- Updated dependencies [c148384]
- Updated dependencies [206b78d]
- Updated dependencies [e405e70]
- Updated dependencies [a78c393]
- Updated dependencies [c02f028]
- Updated dependencies [0f72734]
- Updated dependencies [cfe8a8a]
- Updated dependencies [082fa2f]
- Updated dependencies [324322e]
- Updated dependencies [b93c1dd]
- Updated dependencies [12c538a]
- Updated dependencies [14aa7a8]
- Updated dependencies [b53a3ef]
- Updated dependencies [67d207f]
- Updated dependencies [bdf1a62]
- Updated dependencies [b616cad]
- Updated dependencies [89b2c65]
- Updated dependencies [27d8adb]
- Updated dependencies [02eb957]
- Updated dependencies [5dbf225]
- Updated dependencies [2455bb4]
- Updated dependencies [e3ce292]
- Updated dependencies [a1f2242]
  - @weasel-js/core@1.18.0
  - @weasel-js/stroke@1.18.0
  - @weasel-js/geom@1.18.0

## 1.17.3

### Patch Changes

- Updated dependencies [f9e1b14]
- Updated dependencies [49cd9bb]
- Updated dependencies [13c6f66]
- Updated dependencies [778f26d]
- Updated dependencies [56446ad]
  - @weasel-js/core@1.17.3
  - @weasel-js/geom@1.17.3
  - @weasel-js/stroke@1.17.3

## 1.17.2

### Patch Changes

- 35c291a: SVG export and PDF read a stroke's `dash` through `dashPattern`, the rule the canvas uses, so the three draw the same thing:
  
  - `serializeSvg` strokes solid a dash too fine for its path's whole, untrimmed length, and an all-zero or negative one, where it used to write the `stroke-dasharray` as given. A leaf whose group's dash it would otherwise inherit states `stroke-dasharray="none"`.
  - A dash with a non-finite entry draws no line in either writer, and its marker heads still draw. The PDF writer used to drop the whole path, its fill included, and report a skip. `serializeSvg` used to write NaN as `0`, a solid line. A text run's stroke with such a dash draws nothing.
  
  `dashPattern` is now exported from `@weasel-js/core` as well as `@weasel-js/paint`.
- 33c0cbd: `Stroke.dashOffset` sets how far into `dash` each subpath starts, as SVG's `stroke-dashoffset` and Canvas2D's `lineDashOffset` do. A negative offset starts before the pattern's beginning, and a non-finite one reads as 0. The canvas, `writePdf` and `serializeSvg` all draw it. `parseSvg` reads `stroke-dashoffset`, which it used to drop with no warning, and `svgNodesToKitDrafts` and `svgStrokeFromKit` carry it. A `{ px }` stroke resolves the offset with its dash, `lerpStroke` interpolates it, and a stroke-mesh cache entry is keyed on it.
  
  New in `@weasel-js/paint`, and re-exported from `@weasel-js/core`: `dashPhase(pattern, phase)` wraps a phase into one cycle of a pattern, and `scaledDash(stroke, k)` scales a dash and its offset together. A trimmed stroke's PDF dash phase is now written wrapped into one cycle (`[4 2] 4 d` where it used to write `[4 2] 10 d`), which draws the same.
- c5325ff: `serializeSvg` draws an inner- or outer-aligned stroke on text, or on a text run, on its own side of the glyph edges, as the canvas and `writePdf` do. It used to write the stroke centered and warn. The text is written with that stroke at `stroke-width="0"`, followed by a copy stroking it at twice the width: clipped to the glyphs for an inner stroke, masked to outside them for an outer one. The text, its copies, and their clip or mask sit in one `<g>` that holds the node's rotation and opacity. `parseSvg` drops the copies and reads the stroke's width and alignment back.
- 08a964d: `svgNodesToKitDrafts` honors an `SvgGroupNode`'s `transform`, as `svgNodesFromKit` writes one for a node's copies. It bakes the transform into the group's paths, paints, stroke widths and clip, and places its text and image boxes, the way `parseSvg` bakes one at parse time. Before, it ignored the transform and drafted every copy on top of the original.
- fb36b4f: `parseSvg` clips a `<path>`, shape, `<text>` or `<image>` that carries `clip-path`, by wrapping it in a `<g>` node holding the clip, read in the leaf's own user space (its `transform` included). It used to draw such a leaf unclipped and warn. A `clip-path` on a nested `<svg>` still warns.
- cb57c41: `serializeSvg` writes a marker whose registry key an attribute or `url(#…)` cannot hold as written (a key with a space, a quote, `&`, `<`, a bracket or `#`) under a safe id of its own, with the key kept in `wzl:key` for `parseSvg` to read back. It used to write the key as the `<marker id>` and in `url(#…)` unescaped, so such a key produced a document no XML parser accepts, or a reference nothing resolves.
- 2e36630: A path whose inner- or outer-aligned (or variable-width) stroke it takes from its group, as `svgNodesFromKit` writes a `'inherit'` stroke, no longer draws a centered stroke under its outline in exported SVG. The path left out its `stroke-width="0"` to inherit the group's stroke, and so picked up the group's real width.
- 10f448b: `serializeSvg` reports through `onWarn` when a stroke names a marker the marker registry does not know, which it writes without that `marker-*` attribute. It used to leave the head out silently, so `serializeSvg(parseSvg(svg).nodes)` lost a document's own markers with no word unless `parsed.markers` had been registered first.
- Updated dependencies [d15e917]
- Updated dependencies [32e0dd5]
- Updated dependencies [3dfa153]
- Updated dependencies [36a16c0]
- Updated dependencies [2e4ad49]
- Updated dependencies [883dfcd]
- Updated dependencies [54dc458]
- Updated dependencies [dd926dc]
- Updated dependencies [cda0a20]
- Updated dependencies [d162fbb]
- Updated dependencies [f15f881]
- Updated dependencies [35c291a]
- Updated dependencies [e13e539]
- Updated dependencies [2121adb]
- Updated dependencies [b81f560]
- Updated dependencies [060b0ee]
- Updated dependencies [caf38d2]
- Updated dependencies [33c0cbd]
- Updated dependencies [90024bc]
- Updated dependencies [f6e234a]
- Updated dependencies [03f87f4]
- Updated dependencies [2af51ff]
  - @weasel-js/core@1.17.2
  - @weasel-js/stroke@1.17.2
  - @weasel-js/geom@1.17.2

## 1.17.1

### Patch Changes

- Updated dependencies [f45b9b5]
- Updated dependencies [629d02b]
  - @weasel-js/core@1.17.1
  - @weasel-js/geom@1.17.1
  - @weasel-js/stroke@1.17.1

## 1.17.0

### Patch Changes

- 4298e0d: A percentage length inside an `<svg>` sized in `em` or `ex` with no `viewBox` resolved against the bare number (`10em` as 10) while the document's own `width` read the same attribute as 10 × its font size. The viewport now reads its size through the same length reader, so `width="50%"` inside `<svg width="10em" font-size="20">` is 100.
- 73b1dc5: A marker's solid fill or stroke and a pattern tile's line stroke wrote their color into the attribute unescaped, where every other color writer escapes it.
- a14eca6: A user-space gradient carried through a transform it could not hold stayed wrong without a word. A linear gradient under a skew or a non-uniform scale mapped its end point through the transform, which tilts its bands; it now ends where the transformed bands put it. A conic gradient under a rotation kept its start angle; it now turns with the rotation. A radial gradient under a skew or a non-uniform scale, and a conic one under those or a mirror, are still painted as the model can, and `parseSvg` now warns that they are.
- 3ea2786: A nested `<svg>`'s `x` and `y` were read as bare numbers, so `x="1in"` placed its content at 1 and `y="50%"` at 50 whatever the viewport. They are now read as lengths, units and percentages converted as on any shape. The root's `width` and `height` go through the same reader.
- 953361f: An imported gradient kept each `<stop>`'s `offset` as written. SVG clamps an offset to 0..1 and raises one below an earlier stop's to that offset, so `0.5 red, 0.2 blue` is a hard edge at 0.5; the kit sorts stops by offset, so it painted blue first and red second, the gradient reversed. `parseSvg` now resolves offsets as SVG does.
- Updated dependencies [d28ff77]
- Updated dependencies [217246e]
- Updated dependencies [a161c0b]
- Updated dependencies [34f7531]
- Updated dependencies [bf27898]
- Updated dependencies [533bb6a]
- Updated dependencies [436da9e]
- Updated dependencies [3c517d9]
- Updated dependencies [7e3d359]
- Updated dependencies [6539d70]
- Updated dependencies [c5f7685]
- Updated dependencies [7c26f2b]
- Updated dependencies [ce7e8b5]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [d5cc782]
- Updated dependencies [ee9bc7f]
- Updated dependencies [0af766f]
- Updated dependencies [e989ef7]
- Updated dependencies [e6cf896]
- Updated dependencies [2ebc73f]
- Updated dependencies [b606ef9]
- Updated dependencies [8e888a9]
- Updated dependencies [5f43e16]
- Updated dependencies [71f0ad6]
- Updated dependencies [c29b1f7]
- Updated dependencies [454e8e1]
- Updated dependencies [e78e03c]
- Updated dependencies [70113d3]
- Updated dependencies [8fd23c2]
- Updated dependencies [9f29268]
- Updated dependencies [d90931a]
- Updated dependencies [84a8be0]
- Updated dependencies [59ddef2]
- Updated dependencies [df080bc]
- Updated dependencies [305c461]
- Updated dependencies [a3ff22a]
- Updated dependencies [15a5e1d]
  - @weasel-js/core@1.17.0
  - @weasel-js/geom@1.17.0
  - @weasel-js/stroke@1.17.0

## 1.16.2

### Patch Changes

- f285e56: `svgNodesFromKit` writes a node with a `clipFromPose`, as every page has, as a group clipped to what that returns,
  ahead of `clip: 'outline'`, so an SVG export of a tree that walks its pages cuts what overhangs a page at its edge as
  the canvas does. `placeOnPages` and `addOnPages` take a `pageOf` option naming the page a root was on where it was
  read from: that root goes on that page where it is, unmoved, rather than on the page holding most of it.
- Updated dependencies [65d2e7c]
- Updated dependencies [db1eb4e]
- Updated dependencies [944faa2]
- Updated dependencies [6c0b311]
- Updated dependencies [f6f69c8]
- Updated dependencies [8f2e1e1]
- Updated dependencies [12d3c17]
- Updated dependencies [6e3b081]
- Updated dependencies [847875c]
- Updated dependencies [12caf33]
- Updated dependencies [f285e56]
- Updated dependencies [6ecee1a]
  - @weasel-js/core@1.16.2
  - @weasel-js/geom@1.16.2
  - @weasel-js/stroke@1.16.2

## 1.16.1

### Patch Changes

- 6b503a5: Seat a marker head the line stops short of on the shaft's cut end. The head's back now sits on the end of the shortened shaft and points along the shaft there, so a curving shaft enters the back of an arrowhead square instead of poking out its side; the tip lands the head's inset past the cut. The canvas, PDF, and outlined strokes place heads through `markerHeads`, and `markerSites` takes the insets as a new optional argument.
  
  SVG export follows the same rule: it cuts the stroked shaft back by each start and end head's inset and moves the head's `<marker>` reference point back to match, so any viewer's `orient="auto"` draws the head the way the canvas does. The element keeps its path as authored in `wzl:d`, and import reads it back, along with the kit marker it references. A mid marker, or an end too short to cut, references an unseated `-tip` def.
  
  PDF export strokes an inset-headed shaft natively, cut back by exact arc length, instead of filling a flattened outline, which showed facets on curves when zoomed. The cut is the new `insetPath` from `@weasel-js/stroke`, which the SVG writer uses too.
  
  A `TrialSceneCanvas` is now its trial's camera, so the lab header's zoom buttons, readout, and zoom keys drive a scene lab's view.
- Fixes to the stroke trim that shipped in 1.16.0, and a Trim row for the stroke panel.
  
  - Text ignores its stroke's trim everywhere now, not just on canvas. A trimmed text stroke used to cut each glyph's outline in PDF export (whenever a glyph was drawn as an outline), in Outline Stroke, and in Create Outlines. `resolveRuns` (text) now drops the trim, and `ResolvedRun.stroke` is typed without one.
  - SVG export writes a path stroke aligned `inner` or `outer` as its filled outline, the way it writes a variable-width stroke. It used to write it centered with a warning, so the SVG disagreed with the canvas and the PDF, trimmed or not. The path keeps its stroke at `stroke-width="0"` and records the alignment as `wzl:stroke-align`, which import reads back. Text strokes still warn.
  - An `object` pref leaf's dotted field (`'nib.angle'`) now reads and writes a field of a field. It used to read nothing and write a flat key named `nib.angle`, so the stroke panel's nib Angle and Thinnest rows never took effect. `prefObjectField` (prefs) reads one, and `prefObjectWithField` sets one, making the objects on the way and dropping one a cleared field leaves empty.
  - The stroke properties schema (core's default node properties, which draw's sidebar shows) has a Trim row after the markers: Start and End as fractions, and Pace once either is set. An edge held as a length, anchor or subpath disables its slider rather than being rewritten.
- Updated dependencies [3afef45]
- Updated dependencies [071906a]
- Updated dependencies [214d5d5]
- Updated dependencies [9533421]
- Updated dependencies [6b9d157]
- Updated dependencies [603dbc3]
- Updated dependencies [5a2e82a]
- Updated dependencies [07a8387]
- Updated dependencies [72330bf]
- Updated dependencies [3905b08]
- Updated dependencies [25a1ff7]
- Updated dependencies [6b503a5]
- Updated dependencies
- Updated dependencies [b45f2cc]
  - @weasel-js/geom@1.16.1
  - @weasel-js/core@1.16.1
  - @weasel-js/stroke@1.16.1

## 1.16.0

### Patch Changes

- 63056ee: A stroke can now draw only part of its path. `Stroke.trim` is a `StrokeTrim`, `{ start?, end?, pace? }`, and the stroke draws the stretch between `start` and `end` in the order the path was authored. Each edge is a `TrimAt`: a bare number is a fraction of the whole path, `{ length }` an absolute distance, `{ anchor }` a vertex index (`2.5` is halfway along the segment after anchor 2) and `{ subpath }` a subpath index. `pace` (`TrimPace`) says what a fraction is a fraction of: `'length'` (the default) moves at constant speed, and `'anchor'` gives every segment an equal share. An edge omitted is the path's start or end, and a window whose start is at or past its end draws nothing. Lengths are exact arc lengths in the path's own space, so the cut doesn't move with zoom or flattening tolerance. Tween `end` from 0 to 1 to draw a line on, then `start` after it to draw it off.
  
  `markerStart` and `markerEnd` sit at each visible run's ends, so an end arrow rides the growing line; a run cut from a closed subpath takes neither. `markerMid` shows on the vertices inside the window. Dashes keep the pattern the untrimmed stroke has, so drawing on reveals the pattern rather than sliding it. Picking hits only the visible part of the stored trim. SVG and PDF export write the visible geometry, with curves split rather than flattened. SVG also writes `stroke-dashoffset` where a run starts mid-pattern. Import recovers no trim. Outlined text ignores its stroke's trim, since each glyph is stroked on its own.
  
  To animate a trim without ops or undo, `Animator.trimOverrides` is a `TrimOverrideRegistry` (with `TrimOverride` and `TrimEdge`), read at draw time the way vertex-color overrides are. `<SceneCanvas animator>`, `<SceneViewCanvas animator>` and `MinimapCanvas` paint it and repaint when an override is set or cleared. `renderSceneToCanvas`, `renderSceneToPixels` and `createPathLayer` take `trimOverrides` beside `colorOverrides`. core exports both as one `PaintOverrides` type, which each of those argument types extends. `NodePaintCtx.trim` and `NodeInk.trim` carry a node's trim to its painter. In diagrams, `EdgeStyle.trim` trims an edge, and `DiagramViewProps.animator` animates it by the edge's scene node id. The draw.io, Mermaid and DOT writers warn when they drop a trim, and the scene reader reads it back.
  
  New exports:
  
  - paint: `StrokeTrim`, `TrimAt`, `TrimPace` and `strokeTrimKey`, a stable cache key per trim. core re-exports the three types.
  - geom: `lengthTable`, `pathLengthTable`, `LengthTable`, `LengthRun`, `LengthSpan`, `lengthAtAnchor`, `anchorAtLength`, `lengthAtSubpath`, `lengthAtSegmentFraction`, `closingAnchor` and `pointAtLength`: exact pen-order arc length over 2D or 3D runs of lines and Bézier curves. Also `curveSpan`, `lengthAtCurve`, `runSegments`, `CurvePosition` and `CurveSpan`, which name a place on a path as a segment and curve parameter so every flattening cuts at the same point. Also `segmentLength(coords, dim, a?, b?)` and `segmentTAtLength(coords, dim, length, total?)` over flat control points, and the new fields `StrokeHitTestOptions.span` and `Polyline.closeAnchor`. In `geom/tessellate`: `polylineAtCurve` and `PolylinePlace`. In `geom/3d`: `pointAtLength3`.
  - stroke: `resolveTrim`, `trimSpan`, `trimmedPath`, `TrimmedPath`, `trimmedRuns` and `TrimmedRun`. `splitForDash` takes an optional `phase`.
  - animator: `ColorOverrideRegistry.subscribe`.
  - svg: `SvgStroke.trim` and `SvgStroke.dashOffset`. svg now depends on `@weasel-js/stroke`.
  
  Breaking and behavior changes:
  
  - `buildSceneViewCommands` (core) takes a `PaintOverrides` object as its seventh argument instead of a `ColorOverrideRegistry`. Pass `{ colorOverrides }` where you passed the registry.
  - `ColorOverrideRegistry.has(id)` (animator) no longer counts a target that was asked for and never moved. It is true only for an override from `set`, or for a target an animation has committed.
  - `measurePath` and `pointAlongPath` (geom) now measure exact arc length rather than a flattening. Lengths and points move by up to a few hundredths of a unit on curved paths, and a label at 0.5 now sits where a trim at 0.5 cuts. `flattenTolerance` now affects only the headings and the `nearest` search.
  - Rounded corners are measured by their exact arc length rather than by a fixed 32-step table, so corner segment lengths change slightly.
  - `pathThroughPoseFrame` (geom) rounds a path's `corners` before applying a stretch or skew, as the renderer does, and returns them already rounded. A uniform frame still keeps them as corners.
  - `extractPolylines` records, in `closeAnchor`, the anchor of a closing point it drops as a duplicate of the first.
  - Diagram edges whose style sets no width now draw at `EDGE_STROKE_WIDTH`, 1.5, instead of 2 (`DEFAULT_EDGE_STROKE` and `themeEdgeStroke`).
  - `svgPaintFromKit`, `svgStrokeFromKit` and `SvgKitPose` moved to their own module in svg; they are still exported from the package root.
- f9cfd00: Degree and radian conversions in these packages use geom's `DEG_TO_RAD` and `RAD_TO_DEG` instead of
  writing `Math.PI / 180` out by hand. Results are unchanged up to floating-point rounding.
- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/geom@1.16.0
  - @weasel-js/stroke@1.16.0
  - @weasel-js/core@1.16.0

## 1.15.2

### Patch Changes

- Updated dependencies [946faff]
- Updated dependencies [507f539]
- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [f1906a8]
- Updated dependencies [e804540]
- Updated dependencies [2f6b10d]
- Updated dependencies [5f6111b]
  - @weasel-js/core@1.15.2
  - @weasel-js/geom@1.15.2

## 1.15.1

### Patch Changes

- Updated dependencies [424ba52]
- Updated dependencies [9515681]
- Updated dependencies [5e66a10]
- Updated dependencies [2992b55]
- Updated dependencies [8ad43af]
- Updated dependencies [120420a]
- Updated dependencies [e982d8a]
  - @weasel-js/core@1.15.1
  - @weasel-js/geom@1.15.1

## 1.15.0

### Patch Changes

- Updated dependencies [8461e7b]
- Updated dependencies [70a64a3]
- Updated dependencies [f77e789]
- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [30bf607]
- Updated dependencies [0e60598]
- Updated dependencies [48b6c4c]
- Updated dependencies [a1cb281]
- Updated dependencies [c41c917]
- Updated dependencies [d25ad30]
- Updated dependencies [1de1aab]
- Updated dependencies [fce0494]
- Updated dependencies [746fab0]
  - @weasel-js/core@1.15.0
  - @weasel-js/geom@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [012cae5]
- Updated dependencies [ae38d2e]
- Updated dependencies [4bba14d]
- Updated dependencies [d05de93]
  - @weasel-js/core@1.14.2
  - @weasel-js/geom@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/core@1.14.1
  - @weasel-js/geom@1.14.1

## 1.14.0

### Patch Changes

- 2f3d924: Text runs can turn their glyphs. A `StyledRun`'s new `rotate` turns each of its glyphs that many degrees, clockwise, each about its own pen on the baseline, as SVG's `rotate` does; the glyphs keep their places along the line. Layout carries it on each `PlacedGlyph` as `rotate`, and the renderer draws it on every tier: atlas and canvas quads, color glyphs and outline glyphs, with painted bounds grown to hold the turned glyph. `textToPath`, `textClusters` and PDF export turn the glyphs the same way.
  
  SVG import reads `rotate` on a `<text>` or `<tspan>` instead of warning: each value turns one glyph, a glyph past the end of a list takes its last value, and a `<tspan>`'s own list wins over the text's. A list naming different angles over white space SVG collapses is reported and not read. Export writes a run's turn as `rotate` on its `<tspan>`.
  
  This adds API: `StyledRun.rotate`, `ResolvedRun.rotate`, `PlacedGlyph.rotate`, `LaidOutOutlineGlyph.rotate`, `glyphTurn`, and `penX` and `rotate` on `LaidOutQuad`. `QUAD_STRIDE` is now 11: each packed quad in `LaidOutGroup.quadData` gains its pen and its turn after `baselineY`, so code reading `quadData` by a hard-coded stride of 9 breaks.
- b0a55a6: A fill or stroke can now tile a picture: `{ kind: 'image', src, width, height }`, a new pattern paint kind beside the built-in tiles. `src` is anything an `<img>` loads, and a `data:` URI makes the paint carry the picture itself, so it saves, copies and exports with nothing stored beside the document. `width` and `height` are the tile's size in paint units; left out, the picture's pixel size is used. The fill draws nothing until the picture has decoded, then repaints.
  
  This adds API. `@weasel-js/paint` exports `ImagePatternPaint`, `TileExtent`, `ResolvablePatternKind` and `isImagePatternPaint`, and `isPatternPaint` now answers true for an image paint. `TexturePaint` takes an optional `width` and `height`, which set its tile size in place of the texture's pixel size. `resolveFillPattern` resolves an image paint to a `texture` paint. Code that switches over every `Paint` kind meets a new member.
  
  `@weasel-js/svg` writes an image paint as a `<pattern>` holding one `<image>` that fills the tile, and reads that structure back from any editor's SVG, `xlink:href` included. An image paint with no `width` and `height` cannot be sized as an SVG pattern and is left out with a warning.
  
  `PatternPicker` gains an image swatch after the tiles that opens a file picker. The picked file is stored as a `data:` URI, re-encoded down to 1024 px on its longest side if larger (an SVG is kept as it is), and the size switch then sets the tile's longest side to 32, 64, 128 or 256 units. A new `readImage` prop replaces that step for an app that stores images elsewhere. `readImageFile`, `seedImagePattern` and `MAX_STORED_IMAGE_SIDE` are exported.
- a58fb4f: Every reader of a `PolygonPath`'s coords now reads them where its `origin` puts them: hit-testing and marquee/lasso picking, distance, anchors (`pathToAnchors`, anchor editing, corner expansion and restore), the booleans, `pathToD` and SVG export, cubic contours, puppet meshes, pose interpolation, derived parts, path warps, diagram connectors, and skinning. `translatePath` and `rotatePathAround` move the origin rather than the coords, and `anchorsToPath` given `like` writes back from its origin. This adds API: `worldCoords`, `pathPoint`, `originOf`, `addOrigin` and `coordsFrom` read and write coords in a path's own space.
  
  Paths far from 0 now get an origin where they are made: past `ORIGIN_THRESHOLD` (16,384), `anchorsToPath` without `like` (the pen tool), `pathFromD`, the booleans, and SVG import measure the path from `originFor`, the rounded center of its points. `PathBuilder.autoOrigin()` and `transformPath`'s `{ autoOrigin: true }` opt a producer in. A path near 0 is built as before.
- a80f8be: A scene composes poses by default. A child's stored pose is now relative to the frame of the nearest container above it that defines one (`RIGID_POSE_COMPOSITION`), so moving a container writes one pose, rotating it rotates its contents, and resizing it leaves them where they draw. A container whose pose derives from its children (`dependsOn: 'children'` with a `derivePose`) is an envelope, not a frame: its children share the frame above it.
  
  **This breaks a consumer that stores absolute child poses.** To migrate:
  
  - A scene whose `TPose` is not a rect pose must name its composition: `useScene` and `createScene` require `composition` in the type unless `TPose` is a `RectPose`. `IDENTITY_POSE_COMPOSITION` keeps every pose world; under it a container groups its children and never carries them. kernel3d's scenes name it.
  - Saves: `toJSON` writes version 3, whose child poses are local. `sceneFromJSON`, `Scene.loadState`, and `specsFromSerialized` read a version 1 or 2 save as world and make each pose local as it loads, under the scene's composition (`SpecsFromSerializedOptions.composition`). A recorded history from before is not restored: `SCENE_HISTORY_FORM` is 4.
  - Specs or ops you build with world poses for children: put them through `localizeWorldPoses(specs, composition)`, or `localizeInScene(scene, specs)` when they land under a container already in the scene. `worldPosesOf(specs, composition)` reads them back as world, and `heldInFrame(scene, id)` names what a container's frame holds.
  - `sceneToAdapter`'s `setPose` no longer moves a container's descendants by the same delta, and a container's pose target no longer shows them traveling beside it: the frame carries them. `PoseCascade` and the `cascade` argument of `scenePoseTarget` and `sceneClipTargets` are gone.
  - The group action makes a frame group, whose pose is authored, under any composition; it no longer derives an envelope's pose from its members under the identity strategy.
  - `resolvePreviews` answers each entry's pose in world, and a previewed frame brings the children it carries.
  - `SnapTarget.slotPose` is world, as documented; `snapToContainer` stores it in the target's frame.
  - `diagramScene` returns each spec's pose in its container's frame (`composition`, default `RIGID_POSE_COMPOSITION`; pass `IDENTITY_POSE_COMPOSITION` to read the layout in world). Body rows, container titles, lanes, and members are stored relative to what holds them; `DiagramView`'s reports, `diagramLayoutOf`, and `documentFromScene` stay in world.
  - `svgNodesFromKit` folds a tree's `composition` when it has one, and `unpackSvgFiles` stores each imported node in its container's frame.
- 7e4c7c4: A boolean group now exports as what it draws. `svgNodesFromKit` writes the path the group derives, in its own paint, then a `<g data-weasel-boolean="<op>" display="none">` holding its children, where it used to write the children as separate visible shapes. Another reader draws the result alone; `parseSvg` keeps that `<g>`, hidden, even without `keepHidden`, and `svgNodesToKitDrafts` drafts it back as a mark with `boolean` set and its children under it, shown. `unpackSvgFiles` inserts such a draft as a boolean group.
  
  This adds API: `SvgGroupNode.boolean`, `SvgKitTreeNode.consumesChildren`, `SvgKitTree.derivedPathOf` (a kit `Scene` needs none) and the mark draft's `boolean`.
- 5967c5c: A boolean group whose result is empty now survives an SVG round trip. `svgNodesFromKit` writes it as its hidden operands with no path before them, rather than a `<path d="">` that `parseSvg` warned about and dropped, and `svgNodesToKitDrafts` reads that back as a boolean group (`boolean` on the mark draft) in the group's own paint, posed over its operands, instead of a plain hidden group.
- 0dd5658: SVG import reads a `dx`, `x`, `dy`, `y` or `rotate` list over white space that `xml:space="preserve"` keeps. Before, it reported such a list as moved by collapsing white space and left it unread, though under `preserve` nothing collapses and every character stays one glyph.
- 2bdc135: SVG import reads glyphs moved up or down off their line: a `dy` or `y` list on a `<text>` or `<tspan>`, and a `<tspan>` moved by `dy` or `y` without an `x`. Each stretch of glyphs at one height becomes a run raised or lowered by `baselineShift`, on top of any `baseline-shift` it already had, and the move carries on to the text after it until a new line or another move, as SVG places it. These used to be reported and dropped. A new line's pitch is now measured from the last line's baseline rather than from wherever the last glyph sat, and a `<tspan>` with an `x` that lands back on its line's baseline stays on that line.
- a4b6c5b: svg import reads an `x` list that places each glyph of a `<tspan>`, or of a `<text>` holding only text, as letter spacing, where a loaded face measures the glyphs: kerned text exported with an `x` per glyph no longer imports run together. A `dx` list on the same element adds on top. With no face to measure them, or in right-to-left text, the list is still reported and only its first value read.
- 16f7828: `serializeSvg` writes a text node's `lineHeight` as `data-weasel-line-height` whenever the style sets one, and import reads it back. A single line used to lose it, since only the pitch between lines stated it. Where the lines' pitch disagrees with the attribute, as after another editor moved them, the pitch wins.
- 0ac4e47: A marker drawn in several parts is joined with geom's `joinPaths`, the same join text and derived paths use.
- 8c7fb03: SVG import reads a `dx` list on a `<text>` that holds `<tspan>`s as letter spacing, handing each value to the glyph it counts to through the text and every tspan; a tspan's own values replace the text's where it has them. A `dx` or `x` list in right-to-left text is read too, as spacing that narrows the gap a `dx` toward +x closes, where a registered bidi engine says every glyph of the run reads right to left; otherwise it is reported unread, as before. The warning for an unread `rotate` no longer mentions advance.
- 3b25c35: SVG import places a `<text>`'s box by where its first glyph lands, not by the `<text>`'s own `y`. A `<tspan>` with its own `x` and `y` that opens a `<text>` with no `y` used to put the box top a line above `y="0"`: `<text><tspan x="10" y="20">A</tspan></text>` now gets its top at 4, not -16.
  
  Another writer's `dy` on `<text>` now moves the first glyph, as SVG says, where it used to be dropped without a warning. Text weasel wrote, which puts the half leading in that `dy`, is told apart by its `data-weasel-width`, and its `dy` stays unread.
- 058fcdf: `serializeSvg` without a `textLayout` now writes a text node's lines where weasel lays them out, for any face the font registry has measured. `dominant-baseline="text-before-edge"` sets the face's ascent on the box top, where weasel's layout first puts half the leading, so every line sat that far off (Inter at 24px: 2.3 up at line height 1.4, 2.5 down at 1.0); a `dy` on the `<text>` now moves them by it. A face nothing measured is written as before. New in `@weasel-js/text`, re-exported by core: `halfLeadingFor(family, weight, style, fontSize, lineHeight)`.
- 1a64358: SVG import reads a `<text>`'s `x` list past its first value when the `<text>` holds `<tspan>` children, where it used to warn and drop it. Each position becomes the letter spacing that puts the glyph there, measured across runs of different styles, as it already was for a list on a `<tspan>` or on a `<text>` holding only text. It is read only where a loaded face measures the glyphs it reaches and no `<tspan>` among them has its own `x` or `dx`; otherwise the warning now says which.
- 99a8383: SVG import now reads a `<text>`'s per-glyph `x` list through a `<tspan>` that has its own `x` or `dx`. Each glyph takes its value from its own `<tspan>` where that list has one, and from the `<text>` otherwise, as SVG does. Before, such a list was reported and only its first value read. A `<tspan>` it reaches that opens a new line with an `x` and a `y` or `dy` starts a new measurement, so the list is read on every line it spans. Like every `x` list, it is read only where a loaded face measures the glyphs.
- 4a8b5be: A laid-out cell's `advance`, and a placed glyph's `step`, now include the kerning before the glyph to its right, so a cell ends at its right neighbor's `x` and the cells tile the line, as `LaidOutCell`'s doc already said. They used to leave it out, so a kerned pair's cells overlapped or left a gap. A combining mark that takes no room keeps an advance of 0, and the glyph it sits on takes the kerning. Caret snapping, text along a path, and two decoration rules meeting at a run boundary now follow the painted glyphs. A consumer that added the kerning back itself will now count it twice.
  
  svg import's right-to-left glyph lists now read each glyph's right edge from the glyph's own advance, so they place glyphs where they did before.
- 1fb8193: A text's `lang` now reaches more than the shaper. `textTransform` and synthesized small caps map case in the run's language, so `i` uppercases to `İ` under `tr`; `transformRunTexts` takes the languages as an optional third argument, `smallCapsText` as a third and `isSmallCapsLetter` as a second, and a tag `Intl` rejects maps as no language. The edit overlay sets the `lang` attribute from the node's style, and each run span from its run, and reads a pasted span's `lang` back as the run's. SVG export writes `xml:lang` on `<text>` and `<tspan>`; import reads `xml:lang` or `lang`, inherited from any ancestor onto the node and a `<tspan>`'s own onto its run. This adds API.
- 9adc0cd: `transformPath` now gives a polygon that lands past `ORIGIN_THRESHOLD` (2^14) with no origin one of its own by default, so resizing a path, `pathInWorld`, and an SVG element's own skew or scale baked in on import keep their fractions far from 0. A rect it promotes to a polygon under rotation is measured from an origin too. Pass `{ autoOrigin: false }` for the old float32-only result. A caller that read a far-out result's `coords` without its `origin` now has to read through `worldCoords`.
- Updated dependencies [d8fbd3d]
- Updated dependencies [b4cc0d7]
- Updated dependencies [575e470]
- Updated dependencies [47656e3]
- Updated dependencies [ad58b32]
- Updated dependencies [f045da7]
- Updated dependencies [ac7aa31]
- Updated dependencies [a1b06d8]
- Updated dependencies [9725598]
- Updated dependencies [592b6e5]
- Updated dependencies [41a013b]
- Updated dependencies [965e698]
- Updated dependencies [fda48f1]
- Updated dependencies [070f3d0]
- Updated dependencies [f2188ba]
- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [8b14236]
- Updated dependencies [61e07e5]
- Updated dependencies [88573be]
- Updated dependencies [b142892]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [e7f4305]
- Updated dependencies [c01c5f0]
- Updated dependencies [23bb196]
- Updated dependencies [783756a]
- Updated dependencies [2692828]
- Updated dependencies [767713e]
- Updated dependencies [6a69c27]
- Updated dependencies [b0a55a6]
- Updated dependencies [5b7d0ac]
- Updated dependencies [930f2fa]
- Updated dependencies [edc7324]
- Updated dependencies [e7fca17]
- Updated dependencies [1d39cf6]
- Updated dependencies [e5ea7e8]
- Updated dependencies [22472a1]
- Updated dependencies [ec6d7d3]
- Updated dependencies [80789ff]
- Updated dependencies [f695cff]
- Updated dependencies [b1b16ce]
- Updated dependencies [b15704a]
- Updated dependencies [81d08f7]
- Updated dependencies [a29d2df]
- Updated dependencies [4aa9b8b]
- Updated dependencies [39cb8ed]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [18c96c3]
- Updated dependencies [f30c624]
- Updated dependencies [b06e2b9]
- Updated dependencies [9ef7751]
- Updated dependencies [34a364e]
- Updated dependencies [4c0141f]
- Updated dependencies [f9282f7]
- Updated dependencies [01b103e]
- Updated dependencies [2e4943e]
- Updated dependencies [19e4c11]
- Updated dependencies [a80f8be]
- Updated dependencies [6940f43]
- Updated dependencies [8e2c8c8]
- Updated dependencies [ebe1f55]
- Updated dependencies [0fc0e50]
- Updated dependencies [3401898]
- Updated dependencies [058fcdf]
- Updated dependencies [dc6f83a]
- Updated dependencies [880f2b0]
- Updated dependencies [871a56b]
- Updated dependencies [f645651]
- Updated dependencies [1e54d33]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [ca31c35]
- Updated dependencies [69d6ede]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
- Updated dependencies [7a6f462]
- Updated dependencies [de97d4d]
- Updated dependencies [9abd787]
- Updated dependencies [09442dc]
- Updated dependencies [fceb8c5]
  - @weasel-js/core@1.14.0
  - @weasel-js/geom@1.14.0

## 1.13.0

### Patch Changes

- ed89d42: A node clips its children only when it declares a clip. Breaking: a group no longer clips its children to its outline by default, and nothing else does either. A node clips its children to its `clipFromPose` when it has one, or to its outline when it sets the new `clip: 'outline'` field. Its own paint, under its children or over them, is not clipped by its own clip. That outline is the silhouette of whichever painter claims the node, the rect fallback's box included, read by the new `clipOutline(node, pose)`. `clip` is saved and loaded, copied, pasted and undone like the node's other fields, and `NodeClip` names its type.
  
  Scenes saved at version 1 keep their look: a version 1 container that loads as a group, as it does by default, gets `clip: 'outline'` when it has no clip function or a load skips its clip key. One that `classifyV1` makes a mark gets no implicit clip, since the loader cannot know which painter will claim it; set `clip` on it where it should clip. Version 2 scenes saved by builds between the version 2 format and this change are read as written, so a group there that relied on the old default clip draws its children unclipped.
  
  - `clipNothing` and symmetry's `SYMMETRY_CLIP_KEY` stay registered so saves naming them load; diagram bodies and symmetry groups no longer set a clip, and `@weasel-js/diagram`'s `BodyNodeSpec` drops its `clipFromPose` field.
  - Baking a symmetry group carries each copied node's pose through the copy's transform, its clip with it, and copies a mark's children and every node's stated fields (`pickable`, `hidden`, `units`, `clip`). A mirrored copy of a clipping group used to clip its content away.
  - `statedFields(node)` and `StatedNodeFields` are exported: the plain optional fields a copy of a node carries.
  - `@weasel-js/svg`: an imported `<g clip-path>` is a group with `clip: 'outline'` (`SvgSceneDraft` carries `clip` on a group). The export writes a clip only for a node that declares one, clipped to the same `clipOutline` the canvas uses; a group holding `data.path` without `clip` exports unclipped. A mark with children now exports as a `<g>` holding its own element and then its children, which were left out before; its declared clip and copies apply to its children only. `SvgKitTreeNode` takes `clip`.
  - `@weasel-js/diagram-formats`: a page export writes a diagram box as its outline followed by its rows, with no special case for diagram nodes.
  - `specsFromSerialized` is exported, with `SpecsFromSerializedOptions`. Its `unknownKeys: 'skip'` loads a node whose registry key is unknown without that function instead of throwing, and `onSkip` hears each key left out as a `SkippedKey`. `sceneFromJSON` takes both options, and `scene.loadState(json, opts)` takes them as a second argument.
- 04b862d: Scene node kinds are now `mark` and `group`, replacing `leaf` and `container`, and any node may have children. `ContainerNode` and `LeafNode` are now `GroupNode` and `MarkNode`; `AddNodeSpec.kind` is `'mark' | 'group'`, and `isLeaf(node)` and `hasChildren(node)` ask whether a node has children. This breaks code that names the old kinds. Scenes save as version 2, and a version 1 save still loads: its leaves become marks and its containers become groups, unless the `classifyV1` option of `sceneFromJSON(json, { classifyV1 })` says otherwise. `V1Classifier` and `nodeKindOf` are exported from `@weasel-js/core`. `@weasel-js/svg`'s `SvgSceneDraft.kind` changed from `'container' | 'leaf'` to `'group' | 'mark'`.
- ceae749: A mark with children can survive a round trip through SVG. `svgNodesFromKit` takes a `mark` decorator beside `group`: given one, it writes such a mark as a `<g>` holding the mark's own element, then one `<g>` of its children carrying the mark's clip, then a transformed `<g>` of that for each copy, and hands the outer `<g>` to the decorator to tag; a mark whose children are all left out holds its own element alone. `svgNodesToKitDrafts` takes a matching `mark` predicate, and reads a `<g>` it claims as a mark drafted from its first element, with the children of the `<g>` after it as the mark's (hidden where that `<g>` is), that `<g>`'s clip as its `clip: 'outline'`, and baked copies as further children. A clip on the claimed `<g>` itself becomes a clipping group around the mark; a mark draft can now carry `clip`, and `unpackSvgFiles` inserts it. Without either option both walks behave as before. `unpackSvgFiles` moved to its own module and is exported from the same place.
- Updated dependencies [b1c691a]
- Updated dependencies [16464c5]
- Updated dependencies [9a76fb5]
- Updated dependencies [7e5f9e3]
- Updated dependencies [38d5ad1]
- Updated dependencies [7edd3be]
- Updated dependencies [cbb16ca]
- Updated dependencies [5f28e9c]
- Updated dependencies [e70d2cd]
- Updated dependencies [ed89d42]
- Updated dependencies [04b862d]
- Updated dependencies [7e7549c]
- Updated dependencies [d5a9a80]
- Updated dependencies [3519c96]
- Updated dependencies [c7516cd]
- Updated dependencies [773f9c8]
- Updated dependencies [39c72a4]
- Updated dependencies [8c39126]
- Updated dependencies [1322310]
- Updated dependencies [769eef8]
- Updated dependencies [bbee4df]
- Updated dependencies [4c113da]
  - @weasel-js/core@1.13.0
  - @weasel-js/geom@1.13.0

## 1.13.0-rc.0

### Patch Changes

- ed89d42: A node clips its children only when it declares a clip. Breaking: a group no longer clips its children to its outline by default, and nothing else does either. A node clips its children to its `clipFromPose` when it has one, or to its outline when it sets the new `clip: 'outline'` field. Its own paint, under its children or over them, is not clipped by its own clip. That outline is the silhouette of whichever painter claims the node, the rect fallback's box included, read by the new `clipOutline(node, pose)`. `clip` is saved and loaded, copied, pasted and undone like the node's other fields, and `NodeClip` names its type.
  
  Scenes saved at version 1 keep their look: a version 1 container that loads as a group, as it does by default, gets `clip: 'outline'` when it has no clip function or a load skips its clip key. One that `classifyV1` makes a mark gets no implicit clip, since the loader cannot know which painter will claim it; set `clip` on it where it should clip. Version 2 scenes saved by builds between the version 2 format and this change are read as written, so a group there that relied on the old default clip draws its children unclipped.
  
  - `clipNothing` and symmetry's `SYMMETRY_CLIP_KEY` stay registered so saves naming them load; diagram bodies and symmetry groups no longer set a clip, and `@weasel-js/diagram`'s `BodyNodeSpec` drops its `clipFromPose` field.
  - Baking a symmetry group carries each copied node's pose through the copy's transform, its clip with it, and copies a mark's children and every node's stated fields (`pickable`, `hidden`, `units`, `clip`). A mirrored copy of a clipping group used to clip its content away.
  - `statedFields(node)` and `StatedNodeFields` are exported: the plain optional fields a copy of a node carries.
  - `@weasel-js/svg`: an imported `<g clip-path>` is a group with `clip: 'outline'` (`SvgSceneDraft` carries `clip` on a group). The export writes a clip only for a node that declares one, clipped to the same `clipOutline` the canvas uses; a group holding `data.path` without `clip` exports unclipped. A mark with children now exports as a `<g>` holding its own element and then its children, which were left out before; its declared clip and copies apply to its children only. `SvgKitTreeNode` takes `clip`.
  - `@weasel-js/diagram-formats`: a page export writes a diagram box as its outline followed by its rows, with no special case for diagram nodes.
  - `specsFromSerialized` is exported, with `SpecsFromSerializedOptions`. Its `unknownKeys: 'skip'` loads a node whose registry key is unknown without that function instead of throwing, and `onSkip` hears each key left out as a `SkippedKey`. `sceneFromJSON` takes both options, and `scene.loadState(json, opts)` takes them as a second argument.
- 04b862d: Scene node kinds are now `mark` and `group`, replacing `leaf` and `container`, and any node may have children. `ContainerNode` and `LeafNode` are now `GroupNode` and `MarkNode`; `AddNodeSpec.kind` is `'mark' | 'group'`, and `isLeaf(node)` and `hasChildren(node)` ask whether a node has children. This breaks code that names the old kinds. Scenes save as version 2, and a version 1 save still loads: its leaves become marks and its containers become groups, unless the `classifyV1` option of `sceneFromJSON(json, { classifyV1 })` says otherwise. `V1Classifier` and `nodeKindOf` are exported from `@weasel-js/core`. `@weasel-js/svg`'s `SvgSceneDraft.kind` changed from `'container' | 'leaf'` to `'group' | 'mark'`.
- ceae749: A mark with children can survive a round trip through SVG. `svgNodesFromKit` takes a `mark` decorator beside `group`: given one, it writes such a mark as a `<g>` holding the mark's own element, then one `<g>` of its children carrying the mark's clip, then a transformed `<g>` of that for each copy, and hands the outer `<g>` to the decorator to tag; a mark whose children are all left out holds its own element alone. `svgNodesToKitDrafts` takes a matching `mark` predicate, and reads a `<g>` it claims as a mark drafted from its first element, with the children of the `<g>` after it as the mark's (hidden where that `<g>` is), that `<g>`'s clip as its `clip: 'outline'`, and baked copies as further children. A clip on the claimed `<g>` itself becomes a clipping group around the mark; a mark draft can now carry `clip`, and `unpackSvgFiles` inserts it. Without either option both walks behave as before. `unpackSvgFiles` moved to its own module and is exported from the same place.
- Updated dependencies [7e5f9e3]
- Updated dependencies [38d5ad1]
- Updated dependencies [7edd3be]
- Updated dependencies [cbb16ca]
- Updated dependencies [5f28e9c]
- Updated dependencies [e70d2cd]
- Updated dependencies [ed89d42]
- Updated dependencies [04b862d]
- Updated dependencies [7e7549c]
- Updated dependencies [d5a9a80]
- Updated dependencies [3519c96]
- Updated dependencies [c7516cd]
- Updated dependencies [773f9c8]
- Updated dependencies [39c72a4]
- Updated dependencies [8c39126]
- Updated dependencies [1322310]
- Updated dependencies [769eef8]
- Updated dependencies [bbee4df]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0-rc.0
  - @weasel-js/core@1.13.0-rc.0

## 1.12.0

### Patch Changes

- b571ad6: A node's `fill: 'inherit'` or `stroke: 'inherit'` now takes its nearest enclosing container's fill or stroke whole. If that container inherits too, the lookup keeps going up, and at the root it is none. A container's fill and stroke are only a source: the built-in `kit:shape` and `kit:path` painters no longer paint a container's own fill or stroke, and its interior is no longer hit for picking.
  
  The scene's draw wrapper passes the resolved paint to painters as `ctx.inherited` on `NodePaintCtx`, and pickers pass it on `NodeInkCtx`. A painter's memo has to key on it: `nodeMemo` takes an extra reference-compared key for this, and the paint stays the same object while its sources are unchanged. **A custom painter that does not read `ctx.inherited` paints an `'inherit'` field as none.** Pass the field and `ctx?.inherited?.fill` to `resolveFill` (or `resolveStroke`) to pick it up. `diagram:shape` reads it. Readers outside a painter can use `inheritedPaintIn(scene, node)` and `withInheritedPaint(data, inherited)`, and `paintAbove(scene, node)` says what inheriting would paint.
  
  SVG import turns a `<g>`'s fill and stroke into its container's, and a child that sets none of them gets `'inherit'`. A gradient, or a child faded further than its group, is still copied onto the child. Export writes a container's paint on its `<g>` and leaves the attribute off a child that inherits a solid one.
  
  `SelectionPanel` adds an Inherit choice beside None for a node's fill and stroke, showing the paint it would take. `PaintField` and `PaintInput` offer it when given `inherit` (`{ paint, onInherit }`); their `value` may be `'inherit'`, and `onChange` is unchanged.
- 78f29de: Lenses in weaselforge. Alt+L opens the Loupe keymap, and `l` adds a lens: a bubble showing the patch
  of a story under its reticle, magnified, or rendered with a comparison such as the opposite mode, an
  arg or a DPR, as Swap, Split or Difference. A lens shows a Live second render or, from the dev
  server, Pixels captured in headless Chromium; Playwright is a new optional peer of
  `@weasel-js/forge`, and without it a lens offers Live only. Token, Contrast and pixel-grid readouts
  sit in the lens chrome, and Alt+Slash opens a panel listing every key binding the workshop
  registers.
  
  Everything below is additive.
  
  forge: the shell config takes `capture.allowOrigins`, naming what a capture page may load besides
  the dev server, and `loupe.modeGlobal`, the global an opposite-mode comparison flips. A global
  declaration may give `opposite(value, globals)`, the value that comparison flips it to.
  `<TrialHost>` takes a `copy` prop, which makes the host a second copy of a trial's story, under
  globals of its own. `@weasel-js/forge/shell` exports `followEdits`, and `@weasel-js/forge/frame`
  exports `mountCapture`, which mounts a capture page.
  
  labkit: the loupe entry gains `<LensOverlay>` (whose `renderReadouts` is handed `LensReadoutProps`),
  `<LensActions>`, the lens scene and its ops, the `LensSource` contract, `createLoupeKeymap`,
  `probeUnderLens` and `LENS_REST_MS`. A lab has an `overlay` chrome region, rendered over the trials
  inside the lab surface, and `useLabEntries` reads the ambient entries installed on the lab, its
  keymaps among them. Each lab surface gains a `'top'` canvas layer for one tenant above `'over'`,
  made only while a tenant asks for it; a surface owner offers it by publishing `top` and `claimTop`
  in its `SurfaceCanvases`. `surface.scope()` takes a list of elements as well as one
  (`SurfaceScope`).
  
  Elsewhere: `@weasel-js/core/json` exports `stableStringify` for Node; paint exports `contrastRatio`
  and `wcagLevels`; svg exports `specificity`, `compareSpecificity` and `splitTopLevel`; an action's
  `enabled` may return a reason as text (`ActionUnavailable` in routing, re-exported by core), which
  the command palette shows as written.
- 24f2495: An absent fill or stroke now means none everywhere, read through `resolveFill` and `resolveStroke`. This breaks three things that used to fill in a default:
  
  - **A text node built without a `fill` now draws no glyphs.** Write `fill: { paint: solid('#000') }`, or `DEFAULT_TEXT_FILL`, now exported from `@weasel-js/text` and `@weasel-js/core`. `DEFAULT_TEXT_STYLE.fill` is `null`. The text insert, the sticky note and SVG import write black themselves.
  - **A derived part with no `fill` or `stroke` no longer takes its node's.** Write `INHERIT` (`'inherit'`) for that; `DerivedPart` allows it, and `resolvePartPaint` is the one reading of a part's paint.
  - **`diagramShape` drops its `defaultFill` and `defaultStroke` options.** An outline paints what its data names; `diagramScene` already writes the default style onto every node. SVG import writes SVG's initial black onto text that names no fill, and SVG export writes `fill="none"` for text that has none.
  
  `setFill` and `setStroke` write None as a record with no `paint` rather than `null`, so a stroke keeps its width and dash; a `paint: null` passed when the gesture starts used to be read as no paint given and painted the default color. The selection panel shows a fill or stroke paint as a paint, None or Mixed, never unset; `nestedPaintValue` is that reading. Booleans, Outline Stroke and the character bar read a fill with no paint as unfilled. Core re-exports `resolveFill`, `resolveStroke`, `INHERIT` and their types.
- 92b8df8: A node with no `data.fill` now paints no fill. It used to paint gray (`#888`) in the built-in
  painters and in `svgLeafFromKit`'s export, so a container from Cmd+G drew a gray box behind its
  members, and a shape inserted without a fill showed up gray. This changes what existing scenes look
  like: a node that relied on the gray default needs an explicit `fill`. `DEFAULT_SHAPE_FILL` is
  removed, since nothing falls back to it any more, and `resolveNodeFill` takes no fallback argument.
  
  The rect fallback painter no longer matches containers. A container without `clipFromPose` used to
  take that painter's box as its silhouette and clip its members to it, which cut off the outer half of
  their strokes, since a group's derived pose leaves stroke width out. A container now paints
  nothing, even a `data.fill` it declares, and clips nothing; one that should clip says so with
  `clipFromPose`, and a background behind a group's members is a leaf among them.
- Updated dependencies [dbd6711]
- Updated dependencies [0996ce6]
- Updated dependencies [3716e73]
- Updated dependencies [b571ad6]
- Updated dependencies [13e597d]
- Updated dependencies [1cc3d07]
- Updated dependencies [78f29de]
- Updated dependencies [92a0f2d]
- Updated dependencies [c697535]
- Updated dependencies [c2fb65c]
- Updated dependencies [94ebd35]
- Updated dependencies [24f2495]
- Updated dependencies [d9fd036]
- Updated dependencies [f461572]
- Updated dependencies [3bf5edb]
- Updated dependencies [92b8df8]
- Updated dependencies [91a1d84]
- Updated dependencies [eec50d7]
  - @weasel-js/geom@1.12.0
  - @weasel-js/core@1.12.0

## 1.11.1

### Patch Changes

- 455a34f: `@weasel-js/diagram-formats` reads and writes draw-style XML as `DRAW_XML`, listed in
  `DIAGRAM_FORMATS`. It is the format that keeps a chart laid out: one `<diagram>` per page, each a
  graph model of cells with a style string and a geometry. Reading takes pages written out or
  compressed (base64 of raw deflate of the URI-encoded model), and a bare graph model as one page.
  It keeps places and sizes, outlines (rhombus, ellipse, hexagon, parallelogram, trapezoid, and a
  rounded rect of arc size 50 or more as a stadium), fill, stroke, and font colors, font size,
  family, and bold, HTML text with its tags stripped and its breaks kept, containers, swimlane pools
  of lanes, groups, routers, waypoints, exit and entry points as the nearest compass port, edge
  labels and where along the edge they sit, and arrowheads. A shape it does not know becomes a rect,
  with a warning, as do edges with a loose end and merged layers. Writing spells out every color
  under the document's theme, lays out a page whose nodes have no place, writes an avoiding
  connector as orthogonal along its route, and leaves out edges between pages, with a warning.
  
  `@weasel-js/diagram` exports `NODE_STROKE_WIDTH`, `LANE_STROKE_WIDTH`, and `EDGE_STROKE_WIDTH`,
  the outline widths it draws with when a style gives none. `@weasel-js/svg` exports `escapeAttr`
  and `escapeText`, the escaping it writes XML with.
- af18142: The opening doc comments of `@weasel-js/devtools`'s entry and of `@weasel-js/svg`'s `serializePathD` module are marked `@packageDocumentation`, so the API reference reads them as the module's description instead of handing them to every name the file exports. No code changed.
- 3db0ab0: SVG import reads a `dx` list on a `<text>` that holds only text, as it already read one on a `<tspan>`: each shift becomes letter spacing on the glyph before it, and a leading shift moves the text. A `dx` on a `<text>` holding a `<tspan>` still warns and is not read.
- 71d4416: Synthetic-bold text reaches the outline tier. Past the outline threshold, a glyph faked bold from a
  lighter face used to stay on the distance field; it is now drawn as geometry, its outline grown by
  the distance the field's threshold shift moves the edge, so it is as heavy on either side of the
  threshold. A stroked synthetic-bold run, which stayed on the atlas unstroked, is now stroked. A
  grown glyph's `LaidOutOutlineGlyph.d` holds the grown outline, and its `key` names the growth.
  
  `@weasel-js/geom` gains `pathToD`, the inverse of `pathFromD`, also exported from `@weasel-js/core`.
  `@weasel-js/svg`'s `serializePathD` is now that function.
- Updated dependencies [70b12d1]
- Updated dependencies [3b5750f]
- Updated dependencies [768be71]
- Updated dependencies [9390be4]
- Updated dependencies [1dd65f5]
- Updated dependencies [411b629]
- Updated dependencies [267d5e4]
- Updated dependencies [922cddf]
- Updated dependencies [d5a4102]
- Updated dependencies [9cd12f7]
- Updated dependencies [e5ba382]
- Updated dependencies [8e317f5]
- Updated dependencies [abf41a7]
- Updated dependencies [312eb35]
- Updated dependencies [7ffc196]
- Updated dependencies [25a112b]
- Updated dependencies [4d99526]
- Updated dependencies [853ce69]
- Updated dependencies [8c1861a]
- Updated dependencies [6440997]
- Updated dependencies [44cf2c5]
- Updated dependencies [8ff750f]
- Updated dependencies [161c9c4]
- Updated dependencies [33fa471]
- Updated dependencies [2eb0370]
- Updated dependencies [c726003]
- Updated dependencies [e30f4df]
- Updated dependencies [8c2a9a9]
- Updated dependencies [1156d63]
- Updated dependencies [13fc67f]
- Updated dependencies [adadf5e]
- Updated dependencies [b3aa7cb]
- Updated dependencies [50da815]
- Updated dependencies [ee2f0fc]
- Updated dependencies [ee4cf85]
- Updated dependencies [d892435]
- Updated dependencies [1a1bb83]
- Updated dependencies [0e24110]
- Updated dependencies [0f455dc]
- Updated dependencies [4bf5dec]
- Updated dependencies [15efc86]
- Updated dependencies [fe2a8c5]
- Updated dependencies [b7e6edc]
- Updated dependencies [87cded1]
- Updated dependencies [07b686c]
- Updated dependencies [24267d3]
- Updated dependencies [041bc38]
- Updated dependencies [683dea0]
- Updated dependencies [61e7b0c]
- Updated dependencies [5053f5b]
- Updated dependencies [2b267d5]
- Updated dependencies [8f2c044]
- Updated dependencies [ac892f8]
- Updated dependencies [71d4416]
- Updated dependencies [cee04b9]
- Updated dependencies [e1eeb08]
- Updated dependencies [1bb4752]
- Updated dependencies [e9404d0]
- Updated dependencies [433540d]
  - @weasel-js/core@1.11.1
  - @weasel-js/geom@1.11.1

## 1.11.0

### Patch Changes

- 7162a7a: Corner shape: any corner anchor of a path takes a CSS `corner-shape`, and its radius can be changed later. Additive: `PolygonPath` gains `corners`, an optional `CornerSpec` (`{ shape, radius }`) per flat anchor index, where `shape` is one of the six `corner-shape` keywords (`square`, `squircle`, `round`, `bevel`, `scoop`, `notch`) or a finite `superellipse()` parameter, and `radius` is how far along each edge the cut starts. Following CSS Borders 4, every keyword is a point on one parameter, k: `square` is ∞, `squircle` 2, `round` 1, `bevel` 0, `scoop` -1, `notch` -∞. `cornerShapePieces(k, frame)` draws a corner for any k as the quarter superellipse `|u|^n + |v|^n = 1`, `n = 2^|k|`, spanned from the corner's center for k > 0 and from the outer corner for k < 0, fitted with cubics within `CORNER_FIT_TOLERANCE` of the setback and exact at k = 0, ±1, and ±∞. The command stream keeps the bare anchors, and `resolveCorners` expands the specs into plain geometry, each cut clamped so that the two cuts on a segment never overlap; `resolveCornersWithSources` also answers which source anchor each expanded anchor came from, and `remapPerAnchor` carries a per-anchor array across, so the renderer draws `vertexColors` on a cornered path with every point of a cut in its corner's color. Every reader of a path's geometry calls it first: tessellation, `extractPolylines`, the hit tests, `boundsOfPath`, `pathDistanceToPoint`, the booleans, `offsetPath`, the renderer's path draw, and `serializePathD`, which `@weasel-js/svg` now exports. A spec rides on its anchor through `pathToAnchors` / `anchorsToPath` (`PenAnchor.corner`), so anchor inserts and deletes keep it in place, and `transformPath` scales radii with the geometry. Also new: `cornerFrames` and `cornerFrameAt` (where each corner anchor can be cut, and how far), `withCorner`, `cornerAt`, `cornerSpecAt`, `cornerShapeK`, `cornerKeywordOf`, `isCornerShape`, `nextCornerShape`, and `CORNER_KEYWORDS`.
  
  `@weasel-js/path-tools` adds `cornerShapePreset` (and `createCornerShapePreset(style)`), which edits corners in path edit. Each corner anchor shows a widget just inside it, a small tile cut in the corner's shape, drawn and pressed as `corner:N` (matched by routing's new `isCornerWidget`) while chrome-caps shows `path-edit.corners`, which is on by default. A drag on one (`editCornerAction`) sets the corner's radius live and commits one undo step; pressing the widget of a selected anchor sets every selected corner. `cycleCornerShapeAction`, in the `anchors` group, steps the selected corners through the keywords, and `setCornersAction` sets their shape or radius from its `shape` and `radius` params, typed for `<SceneCanvas tune>`. `CORNER_CONTROLS`, `cornerControlsState`, `cornerControlsParams`, and the `useCornerControls` hook are a prefs-form panel over the selected corners: the keywords, a curvature slider from -4 to 4, and the radius, mixed where the corners differ.
  
  A path-edit extension's part (`PathEditPart`) can carry its own `hitRadiusPx` and a `standoff`, a screen-pixel push along a world-space normal, so it keeps its distance from the path at any zoom.
  
  A `PathEditHost` can own the anchor selection too, through optional `selectedAnchors` and `setSelectedAnchors`, so an app seeds which anchors start selected and shows what is selected. Giving a sharp corner a shape, through `setCorners` or `cycleCornerShape`, also gives it a radius: the call's own, or a quarter of the room the corner has.
- 679138c: A scene node can be hidden or locked on its own, not only through its layer. `SceneNode.hidden` keeps a node and its whole subtree from being drawn; `SceneNode.locked` keeps a node and its subtree drawn but out of reach, the way a locked layer's nodes are. Both are set through `scene.setHidden(id, hidden)` and `scene.setLocked(id, locked)`, each one undo step that neither lock blocks, or through the new `createSetHiddenOp` / `createSetLockedOp` against an adapter's `setHidden` / `setLocked`. Both go on `AddNodeSpec`, ride a snapshot, and come back with an undone removal. Additive.
  
  `scene.isHidden(id)` is new, and `scene.isLocked(id)` now folds in the node flags. Both answer from `nodeGates`, now exported with `isNodeHidden`, `isNodeLocked` and `hidesSubtree`, which every reader asks: painting, point picking, the marquee and lasso, select-all, path snapping, measurement picking and snapping, sibling spacing guides, the slice and Girth tools, and text editing all pass over a hidden node, and the pickers over a locked one. The selection now drops a hidden node as it drops a locked one, so hiding a layer or a node deselects what it hides.
  
  `@weasel-js/svg`: `svgNodesFromKit` writes a node carrying `hidden` with `display="none"`, which `parseSvg(…, { keepHidden: true })` reads back as hidden, and `unpackSvgFiles` now keeps a dropped file's hidden content, inserting it hidden rather than leaving it out.
- 3eb2abc: A text node can cut its text at its box: `data.overflow: 'clip'` draws the glyphs in a group clipped to the pose box, picks only the lines inside it, cuts the editing overlay to the same box (`TextEditScreenPose.clip`, read through `useSceneTextEdit`'s new `getOverflow`), and exports as an SVG group clipped to the box. Properties offers it as a Clip switch. A node can also carry a minimum size, `data.minSize` (`MinSize`, `minSizeOf`): a resize stops at it whatever the resize policy's constraints, a multi-selection stops where its first member reaches its own, and a scale replayed through transform-again holds to it. An insert or place binding's `minSize` param grows a smaller drag or click to it and is kept on the node. Sticky notes now clip their text and keep a 48 × 48 minimum, both set through `toolOptions.sticky` (`overflow`, `minSize`). An SVG import reads a clipped note back as a clipped group around its text, not as a text node that clips.
- e554ae5: New: a sticky-note tool. `useStickyTool` is a built-in tool id, so `<SceneCanvas defaultTools={['sticky']}>` mounts it (key S), and `BUILTIN_TOOL_IDS` lists it after `text`. A drag draws a note through `insertAction`; a click places one of `size` through the new `placeAction` (id `place`), which commits a node of its binding's `kind` and `size` centered on the click through the same `insert` dep. Either drops into the new note's caret. The note's look (`background`, `fill`, `padding`, `style`, `verticalAlign`, `size`) is the tool's options and `toolOptions.sticky`; `STICKY_DEFAULTS` holds the rest. `stickyData` builds a note's data and `stickyNodeFactory` is the same as an `InsertNodeFactory`.
  
  A note is a plain text node: `kit:text` nodes gain `data.background`, a fill painted over the whole box under the glyphs (and which makes the whole box pickable), and `data.padding`, the inset the text lays out in. `textBoxOf` is that box. `useSceneTextEdit` opens its overlay over the inset box, takes a double-click anywhere in the node's box, and returns `drawOne`, `defaultDrawOne` less the glyphs of the node being edited, for a canvas whose text nodes have a background that should stay painted while the overlay is up. The text properties gain Background and Padding. `svgLeafFromKit` writes a text node with a background as a group of its box and its inset text.
  
  `ShapeKindDescriptor` gains `text`, which says a kind's node is text: an insert of it opens its caret, and its properties carry the text groups.
- f231e4b: `svgNodesToKitDrafts` takes a `keepEmpty` option: an empty group it returns true for is drafted as a container — at its clip's box, or a zero box at the origin — instead of being dropped, and so is any group holding one. Without the option nothing changes.
- e8f60df: `serializeSvg` takes `textLayout`, a function returning the lines a text node lays out into — core's `layoutTextPose`. With it, each laid-out line is written as a `<tspan x y>` at the layout's own position, sitting on its baseline, so another reader draws wrapped text wrapped; each word of a line the layout justified gets its own `x`; and a line holding a larger run is pitched where the renderer puts it rather than at the node's font size times its line height. `parseSvg` reads such a `<text>` back as the same paragraphs, with its wrap, justification, and line height. `svgNeeds` and `warmSvg` take the same option and then list and load every face the text is set in. Without the option the output is unchanged.
- d705830: A stroke can be drawn with a broad nib. `Stroke.nib` is `{ angle, ratio }`: the nib's edge in radians counterclockwise on screen, and its thinnest width as a fraction of its widest. The stroke is its full width moving across the nib and `ratio` of that moving along it, an elliptical pen's width in between, and it multiplies `vertexWidths` where both are set. Each side of a corner keeps its own width, so a square drawn with a level nib has thin level sides and full upright ones right up to the joins; a round join's arc runs between the two. `strokeToPath`, the renderer's ribbon cache, and SVG export follow it, and since a nib only ever narrows a stroke, bounds and culling are unchanged. `@weasel-js/stroke` adds `nibWidthScale`, the nib as a `WidthScale`, and `widestStrokeWidth`, which culling, picking, and flattening now share; picking used to ignore `vertexWidths`. Draw's stroke properties gain a Nib switch with its angle and thinnest ratio.
  
  A `vertexWidths` entry is a `VertexWidth`: a number, the full width centered on the path as before, or a `{ left, right }` pair giving each edge its own distance from the path, `right` being the side the normal `(−dy, dx)` points to, below a path running in +x on screen. Every reader resolves an entry through `vertexHalfWidths(entry, fallback)` in `@weasel-js/paint`: the tessellator, which carries the difference between the sides as the new `Polyline.offsets` through trimming, dashing, and the nib, and centers caps between the two edges; `strokeToPath`; the inner and outer ribbon; bounds, culling, and picking, through `widestHalfWidth`; and SVG, which writes a pair as `left/right` in `wzl:vertex-widths`. `vertexWidthFromSides` writes equal sides back as a number, and `scaleVertexWidth` scales either form. An entry of zero is now a zero width; it used to take the stroke's `width`.
  
  `useGirthTool` (Shift+W), in `@weasel-js/path-tools`, edits `vertexWidths` by dragging the stroke's edges. Hovering near either edge marks the grab point on it and the width point a press there moves: the anchor at that spot, or one inserted between two with `insertAnchorOnSegment`, so the path keeps its shape. The grabbed edge follows the pointer along the path's normal and the other mirrors it, writing a number; dragging inward pinches the stroke, down to zero. Alt-drag moves the grabbed edge alone and writes a pair. The drag moves the edge as drawn, so under a nib the stored width changes by more. Every drag is previewed live and committed as one undo entry. Alt-click on a width point clears it, so it takes the stroke's `width` again. The stroke last touched shows its anchors, with a line across the stroke at each that has a width. `strokeEdgeNear` in `@weasel-js/stroke` is the hit test behind it: the edge of a stroke nearest a point, measured along the path's normal, with each side's distance as drawn.
  
  A dashed stroke now keeps its per-vertex widths, which it used to drop. The anchor-parameter rule that trimming and dashing share is `anchorParamsBetween` in `@weasel-js/geom/tessellate`.
  
  SVG has no variable width. `serializeSvg` writes a stroke with `vertexWidths` or a `nib` as its outline: the path keeps its stroke attributes at `stroke-width="0"`, which draws nothing, with the real width, the per-vertex widths, the nib, and its markers in the `wzl` namespace, and the outline follows as a filled path in the stroke's paint that draws the marker heads. A node with an opacity wraps both in one group carrying it, so they composite as one layer. Other viewers draw the outline; `parseSvg` drops it and reads the stroke back off the path, and a transform it bakes in scales the per-vertex widths with the width.
- Updated dependencies [304f53a]
- Updated dependencies [3ffe020]
- Updated dependencies [b882b2e]
- Updated dependencies [60d8e39]
- Updated dependencies [ed0e096]
- Updated dependencies [6f839dd]
- Updated dependencies [327fb63]
- Updated dependencies [5338358]
- Updated dependencies [7116c36]
- Updated dependencies [1c76897]
- Updated dependencies [4447e67]
- Updated dependencies [84dd318]
- Updated dependencies [e0608bf]
- Updated dependencies [b0f392c]
- Updated dependencies [cf7b009]
- Updated dependencies [6072e93]
- Updated dependencies [53ba41a]
- Updated dependencies [1322a03]
- Updated dependencies [7162a7a]
- Updated dependencies [765cd31]
- Updated dependencies [89271a6]
- Updated dependencies [72a0ea2]
- Updated dependencies [14b7551]
- Updated dependencies [eec8a5b]
- Updated dependencies [1774dc4]
- Updated dependencies [8ff3b4b]
- Updated dependencies [02cbe1d]
- Updated dependencies [d2749ce]
- Updated dependencies
- Updated dependencies [8374354]
- Updated dependencies [5b20cca]
- Updated dependencies [516914b]
- Updated dependencies [6525caa]
- Updated dependencies [f4dd2ff]
- Updated dependencies [5adbb76]
- Updated dependencies [0382007]
- Updated dependencies [d0daf94]
- Updated dependencies [63b310c]
- Updated dependencies [ebb8804]
- Updated dependencies [c6a0a52]
- Updated dependencies [6812344]
- Updated dependencies [fb75358]
- Updated dependencies [ef6b6ae]
- Updated dependencies [e4642bb]
- Updated dependencies [e901a2b]
- Updated dependencies [57725cc]
- Updated dependencies [3f89d6b]
- Updated dependencies [86725ed]
- Updated dependencies [f34b290]
- Updated dependencies [679138c]
- Updated dependencies [7cbedd8]
- Updated dependencies [c17c978]
- Updated dependencies [a2dcbfb]
- Updated dependencies [a4c99c1]
- Updated dependencies [c53b0ae]
- Updated dependencies [8775065]
- Updated dependencies [d4d28ad]
- Updated dependencies [ad8f48a]
- Updated dependencies [5274f79]
- Updated dependencies [c4840ed]
- Updated dependencies [616a4b2]
- Updated dependencies [0677769]
- Updated dependencies [974682d]
- Updated dependencies [66e3696]
- Updated dependencies [5973184]
- Updated dependencies [7afe8cd]
- Updated dependencies [3378ade]
- Updated dependencies [71c079d]
- Updated dependencies [c0d59c6]
- Updated dependencies [f426089]
- Updated dependencies [dcca70c]
- Updated dependencies [420e4b2]
- Updated dependencies [bfb566c]
- Updated dependencies [d019f44]
- Updated dependencies [79b65f5]
- Updated dependencies [cc54285]
- Updated dependencies [e021579]
- Updated dependencies [5f12888]
- Updated dependencies [d18df3e]
- Updated dependencies [46c731d]
- Updated dependencies [36eca7a]
- Updated dependencies [cc11671]
- Updated dependencies [c1680fd]
- Updated dependencies [0430dcc]
- Updated dependencies [39f86d1]
- Updated dependencies [f3398d4]
- Updated dependencies [86a5ec7]
- Updated dependencies [c2048de]
- Updated dependencies [9073669]
- Updated dependencies [798e9b0]
- Updated dependencies [f082c83]
- Updated dependencies [db8c16e]
- Updated dependencies [e287da2]
- Updated dependencies [4df0749]
- Updated dependencies
- Updated dependencies [365ab72]
- Updated dependencies [3eb2abc]
- Updated dependencies [e554ae5]
- Updated dependencies [70fe7cc]
- Updated dependencies [c4e499e]
- Updated dependencies [ecdf4d0]
- Updated dependencies [7a31f9d]
- Updated dependencies [4cec295]
- Updated dependencies [1efa251]
- Updated dependencies [1faab2d]
- Updated dependencies [15fbffb]
- Updated dependencies [d705830]
- Updated dependencies [398d71e]
- Updated dependencies [ebc9858]
- Updated dependencies [329aa39]
- Updated dependencies [06d23a3]
- Updated dependencies [d8160be]
  - @weasel-js/core@1.11.0
  - @weasel-js/geom@1.11.0

## 1.10.1

### Patch Changes

- cbd5b4d: `@weasel-js/geom`'s six-number affine type is `Affine`, no longer `Mat3`. It sat one capital letter from `mat3`, the namespace over the nine-element column-major `GlMat3` a GL uniform takes, and the two are different matrices. `mat3.toAffine` and `mat3.fromAffine` already named the conversion this way.
  
  Breaking: `import type { Mat3 } from '@weasel-js/geom'` becomes `import type { Affine }`. The values are unchanged, and so are the free functions beside the type (`identity`, `multiply`, `invert`, and the rest).
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- a9cbaa7: `serializeSvg` writes a hard line break in a text node as a line of its own. Each line after the first is a `<tspan>` sent back to the anchor point by `x` and down by `dy`, at the node's font size times its line height, so a reader other than weasel draws the lines where it used to draw one line with a space at each break. A blank line is folded into the next line's `dy`, which carries `data-weasel-lines` so `parseSvg` reads the blank lines back.
  
  Breaking: what `parseSvg` returns for text weasel wrote changes in three ways. A multi-line node comes back with `style.lineHeight` set when it is not the default 1.2, where it used to come back without one. A line that opens in the style the previous line closed in continues that run, so `<tspan>` lines of one style read back as one run holding the breaks rather than a run per line. A break that ended a run is read back at the start of the next run, and an empty run is no longer written.
- 0b5ff3b: `serializeSvg` writes a marked stroke so SVG draws the markers the renderer draws. A path with several subpaths and a start, mid, or end marker is written one subpath to a `<path>`: SVG draws one start and one end marker per `<path>` and a mid marker on every vertex between them, subpath joins included, where the renderer caps each open subpath and marks no join. A fill over such a path is written once, under the strokes, so an even-odd hole stays a hole. A closed subpath, and a `rect` path, is written with no start or end marker, which SVG would draw at its first vertex and the renderer does not. Breaking for a reader of the output that expected one `<path>` per node: these nodes are now a `<g>` of paths, as a path split for `openFill: 'none'` already was.
- a3c34b4: `parseSvg` reads a `<tspan dx>` list. Each glyph takes the shift of the glyph after it as letter spacing, on top of the spacing already in force, so text kerned by hand with `dx` (as Inkscape writes it) keeps its spacing, and the tspan comes back as one run per stretch of glyphs spaced alike. A leading shift lands on the glyph before the tspan, or moves the text's `x` when the tspan opens it. It used to warn and leave the glyphs at their own advance. Still unread, each with a warning: a `dx` on `<text>` itself, a leading shift that opens a later line, and a list on a tspan whose white space SVG would collapse.
- e962494: New package, `@weasel-js/symmetry`: live symmetry groups. A group's copies (a mirror at any angle, both axes, a point, radial, kaleidoscope, or a repeat with an optional glide) are drawn from its real children. Every edit to a child therefore reaches every copy, a click on a copy selects the child it copies, and `bakeSymmetry` turns the copies into real nodes. `createSymmetry(scene).contribution` draws the guide with draggable center, axis, and step handles, sends every tool's shapes into the active group, and keeps a path that is its own image under its group symmetric while its anchors are dragged or nudged.
  
  Core gains what the package is built on, and each piece is usable on its own:
  
  - `ContainerNode.copiesFromPose`: a container draws its subtree again under each affine it returns. Hit tests reach into the copies, and the clip travels with each one. Additive.
  - The `insertInto` dep: the container the `insert` dep puts new nodes into.
  - The `pathSymmetry` dep: transforms that anchor drags and nudges keep a path symmetric under.
  
  `@weasel-js/geom` adds `anchorSymmetry`, `anchorSymmetries`, `translateAnchorsSymmetric`, and `moveHandleSymmetric`. `@weasel-js/svg` writes a container's copies as transformed groups.
- Updated dependencies [113c088]
- Updated dependencies [cbd5b4d]
- Updated dependencies [d3b73b9]
- Updated dependencies [aaa2b4f]
- Updated dependencies [c7b7ed5]
- Updated dependencies [faf8ff3]
- Updated dependencies [8bee821]
- Updated dependencies [67a7de8]
- Updated dependencies [f6e3e90]
- Updated dependencies [74ba77e]
- Updated dependencies [a8e8048]
- Updated dependencies [755b7ff]
- Updated dependencies [1d3ca5c]
- Updated dependencies [566f15e]
- Updated dependencies [ee59ccd]
- Updated dependencies [f22f5ce]
- Updated dependencies [92e6291]
- Updated dependencies [2216d1b]
- Updated dependencies [a7144f4]
- Updated dependencies [35c4879]
- Updated dependencies [9eefcc7]
- Updated dependencies [886380f]
- Updated dependencies [f8faa63]
- Updated dependencies [3bc85c9]
- Updated dependencies [d8b51a4]
- Updated dependencies [d0c3896]
- Updated dependencies [3448831]
- Updated dependencies [27fe0fb]
- Updated dependencies [8bbf878]
- Updated dependencies [b5267f9]
- Updated dependencies [62e766c]
- Updated dependencies [5485d35]
- Updated dependencies [690ea72]
- Updated dependencies [ab9ea7a]
- Updated dependencies [e962494]
- Updated dependencies [bad37cf]
- Updated dependencies [9e84e5d]
- Updated dependencies [ef29364]
- Updated dependencies [2f48645]
- Updated dependencies [92c2e8e]
- Updated dependencies [711ae46]
- Updated dependencies [365eae0]
- Updated dependencies [781a15e]
- Updated dependencies [a092978]
  - @weasel-js/core@1.10.1
  - @weasel-js/geom@1.10.1

## 1.10.0

### Patch Changes

- de319ce: Types a public signature names are exported now, so a consumer can write them down and the API reference links to them. All additions; nothing is renamed or removed.
  
  - core: `ViewLike`, `TargetTransform`, `WeightEnv`.
  - diagram: `DiagramRouter`, `DiagramTextStyle`, `DiagramDerivePose`, `Forest`.
  - font: `DynamicFace`.
  - forge: `ArgCondition`, `ComponentHistory`, `StoryGlobals`, `StoryLayout`, `StoryViewport`, `TimelineSpan`; from `/frame`, `Channel`, `ToFrame`, `FromFrame`, `ConfigAnswers`, `FaultPhase`; from `/shell`, `StoryRegistryOptions`, `StoryChanges`, `IndexEntry`, `CssVarReport`, `TrialFrameCalls`, `Libraries`, `SchemaDescription`, `DescribedShape`, `DescribedEntry`, `SectionDescription`.
  - guides: `SnapToGuidesInsertArgs`, `SnapToGuidesMoveArgs`, and `SnapToGuidesResizeArgs`, each from its own subpath.
  - hud: `AttachHudOptions`, `SourceRect`, `LoupeBaseOptions`.
  - labkit: `MarkPose`, `AnnotationStorage`, `PaintedMark`, `ControlPanelProps`, `ControlPack`, `LoupeBindings`; from `/state`, `InstrumentHooks`; from `/config`, `Branching`, `Fields`, `FieldValues`, `Variants`, `VariantValues`.
  - paint: `InCommandUnits`, `WithPatternHandle`.
  - quantity: `FractionOptions`.
  - renderer: `ShaderStage`, `UniformArray`.
  - routing: `ToolScopes`.
  - svg: `SvgDraftPose`.
  - text-dom: `OverlayRunBase`.
  - theme: `DtcgDocument`; from `/engine`, `SemanticCommon`, `DtcgGroup`, `DtcgAxesExtension`, `DtcgLayer`.
  - ui: `ButtonBase`, `ButtonRegular`, `ButtonIconOnly`, `ToggleBarCommonProps`, `ToastFn`, `Fold`, `DistributiveOmit`, `WalkCtx`, `OverlayPoint`, `DocumentCodec`, `OpenedDocument`, `SchemaRoot`, `AnyNode`, `CurveSamplePoint`.
  
  The names for types that had none of their own to export under (`StoryGlobals`, `TimelineSpan`, `CurveSamplePoint`, the `Diagram*` three, `ShaderStage`, `DtcgGroup`, `ToggleBarCommonProps`) were chosen by an agent.
- 3a92afc: Breaking: the paint model's serialized shape changed in three ways, and its type names in two. Nothing reads the old shapes.
  
  **A fill is a record holding a paint, as a stroke is.** Every `fill` slot now takes a `Fill`, `{ paint?: Paint }`, where it took a bare paint: node data, draw commands (`CommandFill`), text styles and runs, and the affordance and overlay paint options. `fill: { color: '#abc' }` becomes `fill: { paint: { color: '#abc' } }`, beside `stroke: { paint: { color: '#000' }, width: 2 }`. `fill: null` still means no fill, and a fill with no `paint` paints nothing. `commandFill(fill, box)` resolves a node's fill for a draw command the way `commandStroke` resolves its stroke; resolving a bare paint is `commandPaint`.
  
  **A paint names its variant under `kind`, not `fill`.** `{ fill: 'linear-gradient', … }` becomes `{ kind: 'linear-gradient', … }`, the word the paint-kind registry already used. A solid still omits it. `asPaint` takes `{ kind: string }`.
  
  **Each built-in tile is its own paint kind.** `{ fill: 'pattern', pattern: { tile: 'hatch', color, lineWidth }, units }` becomes `{ kind: 'hatch', color, lineWidth, units }`, and likewise `crosshatch`, `dots`, and `chunks`. A tile a consumer rasterized itself is `{ kind: 'texture', texture: handle }`. `TilePatternSpec` is now a union keyed on `kind`, so a tile's own fields are checked instead of being optional on every tile. An SVG exported before this change carries its tiles in the old shape and loses them on import, with a warning.
  
  Follows from the fill record: `DEFAULT_SHAPE_FILL` is a `Fill`, `createPathLayer`'s `getFill` returns a `CommandFill`, `setFill` and `setFillOpacity` write the record, and the default node properties describe `data.fill` as an object with one `paint` field, as `data.stroke` is. A node whose `fill` is a string or a bare paint now paints no fill. `SelectionPanel` built from those default properties no longer offers "None" for a fill, since it offers none for a paint nested in a record; clearing one goes through the `setFill` action.
  
  A tile paint has a `color`, so `'color' in paint` no longer means solid. `isSolidPaint(paint)` answers that.
  
  Renames: `FillStyle` is `Paint`, and `GradientUnits` is `PaintUnits`. The paint types named as fills are named as paints: `GradientPaint`, `MeshGradientPaint`, `CommandPaint`, `PosedPaint`, and `SolidPaint`, with `isGradientPaint` and `isMeshGradientPaint`. `isPatternSpec` is gone; `isTilePaint` and `isPatternPaint` replace it.
  
  Adds API: `Fill`, `CommandFill`, `commandFill`, `PatternPaint`, `TilePaint`, `TexturePaint`, `TileKind`, `PatternPlacement`, `TILE_KINDS`, `isTileKind`, `isTilePaint`, `isPatternPaint`, `isSolidPaint`, `tileSpecOf`, `patternPlacementOf`, and `seedTile`. A paint kind can name a `family` (`PaintKindFamily`); kinds sharing one are a single segment in `PaintInput`'s kind bar, and the built-in tiles and `texture` share `patternFamily`.
- 54174b6: Fixes: SVG import and export, the booleans, and the renderer's mesh cache disagreed with a path whose open subpaths no fill closes (`openFill: 'none'`, or `setDefaultOpenFill('none')`).
  
  - `parseSvg` stamps `openFill: 'close'` on a `<polyline>` or `<path>` with an open subpath, since SVG always closes one to fill it. Such a path now carries a field it did not, and keeps painting under a `'none'` default.
  - `serializeSvg` writes open subpaths no fill closes with `fill="none"`. A path mixing closed and open subpaths is written as a `<g>` of two `<path>`s, the group carrying the node's opacity, rotation, and metadata, so it reads back as a group of two.
  - `pathUnion`, `pathIntersect`, `pathSubtract`, `pathExclude`, `pathDivide`, and the slice cuts leave such an open subpath out of the region. This changes their result for a path that says `'none'`.
  - A mesh the renderer cached under one default rule is rebuilt after `setDefaultOpenFill` changes it, so the default no longer has to be set before the first paint.
  
  Adds API: `splitByClosure(path)` and `hasOpenSubpath(path)` in `@weasel-js/geom`, re-exported from `@weasel-js/core`.
- ce033b4: Fixes: a `<g clip-path>` unpacked into the scene unclipped. A scene container clips to what its painter draws, so `svgNodesToKitDrafts` now gives a clipped group's container the clip as an unpainted path, `data: { path, fill: null }`, and the clip's box as its pose where an unclipped one takes its children's. `unpackSvgFiles` inserts the container with that data, and `svgNodesFromKit` writes a container holding a path back as a group with that `clip`.
  
  Breaking: a container `SvgSceneDraft` now has a `data` field, `{}` when the group is not clipped. A caller building scene nodes from drafts adds each container with `draft.data` where it wrote `{}`.
  
  Carrying the clip as the container's own path, and boxing a clipped container by its clip, were an agent's judgment.
- 655cd75: Adds: `parseSvg` applies the rules inside `@container`, which it skipped whole. A size query is answered against the root `<svg>`, sized by the same viewport `@media` sees, and holds for the root's descendants when the root declares `container-type: size` or `inline-size`, or the `container` shorthand; a named query needs the root to declare that name. `width`, `height`, `inline-size`, `block-size`, `aspect-ratio`, and `orientation` are read in either syntax, an `inline-size` container answers the inline axis alone, and a style query never holds. A document whose root is not a container parses as before.
  
  Making the root the one container, where a caller might have supplied boxes for others, was an agent's judgment.
- 0190e91: Adds API: `parseSvg(svg, { keepHidden: true })` keeps the content SVG does not render, `display="none"` elements and leaves under `visibility="hidden"`, and marks each kept node `hidden`. `serializeSvg` writes a `hidden` node with `display="none"` and leaves it out of the `viewBox` it computes, and `svgNodesToKitDrafts` carries the flag onto the draft, for a caller to map onto whatever it hides a node with. Without the option a parse leaves hidden content out, as before, and `unpackSvgFiles` does not ask for it: a scene node has no hidden state of its own.
  
  The option, the flag's name, and writing a `visibility`-hidden leaf back as `display="none"` were an agent's judgment.
- 076d8e2: Fixes: `svgLeafFromKit` wrote a path leaf whose pose carries a `transform` as though it had none, so a skewed or stretched path exported unskewed. The whole frame, the rotation included, is now baked into the path's geometry and its gradient, and the node carries no `rotation`. Its stroke width takes the uniform part of the stretch, the way `parseSvg` reads a stroke under a skewed element.
- 706f602: Fixes: `serializeSvg`'s `pretty` option did nothing. It now puts each element on its own line, indented two spaces per level. A `<text>` element, and any element holding character data, stays on one line, since whitespace added inside it would be read back as content. This changes the output of every caller that already passed `pretty: true`; without the option the output is unchanged.
- b0d5a6c: `serializeSvg` writes the start and end markers of a path under `openFill: 'none'` where the renderer draws them: one pair on each open subpath. A stroke with either marker is written one open subpath to a `<path>`, and the `<path>` holding the closed subpaths carries neither. Before, a path mixing closed and open subpaths got a pair on its closed half too, and several open subpaths shared one pair. A stroke with no start or end marker is written as before.
- 0d7e206: Fixes: `parseSvg` gave text written as one `<tspan>` per line the default 1.2 line height whatever pitch the lines stated. The pitch, from each line's `dy` or the step between its `y` and the last, is now read as the node's `style.lineHeight`, a multiple of its font size, and sizes the box. Lines at the default pitch leave it unset, as before. Lines pitched unevenly take their mean, which keeps the block's height, with a warning; taking the mean was an agent's judgment.
- Updated dependencies [dfc0dda]
- Updated dependencies [cd8cbbd]
- Updated dependencies [1f7548d]
- Updated dependencies [a86d79f]
- Updated dependencies [ad15c29]
- Updated dependencies [90eae1c]
- Updated dependencies [96a63de]
- Updated dependencies [7140b5a]
- Updated dependencies [8e00180]
- Updated dependencies [fc267f3]
- Updated dependencies [9f5cdb2]
- Updated dependencies [b9fb732]
- Updated dependencies [67f4d79]
- Updated dependencies [d137eaf]
- Updated dependencies [1837952]
- Updated dependencies [99553f7]
- Updated dependencies [5149cce]
- Updated dependencies [2c6246d]
- Updated dependencies [de60e10]
- Updated dependencies [2892438]
- Updated dependencies [b310df0]
- Updated dependencies [2a5d8ef]
- Updated dependencies [3994be7]
- Updated dependencies [e80de55]
- Updated dependencies [b3ba3d9]
- Updated dependencies [126116b]
- Updated dependencies [9296fb4]
- Updated dependencies [0e46e02]
- Updated dependencies [dee0a3b]
- Updated dependencies [b1f7521]
- Updated dependencies [e77f185]
- Updated dependencies [d635e84]
- Updated dependencies [dc1f09c]
- Updated dependencies [2ed751e]
- Updated dependencies [b3f1e4a]
- Updated dependencies [329f658]
- Updated dependencies [0449330]
- Updated dependencies [4878967]
- Updated dependencies [2a141ac]
- Updated dependencies [7063584]
- Updated dependencies [da0335e]
- Updated dependencies [fb715f4]
- Updated dependencies [3777548]
- Updated dependencies [de319ce]
- Updated dependencies [3a92afc]
- Updated dependencies [87dd1ad]
- Updated dependencies [3bacb3e]
- Updated dependencies [6b03b7e]
- Updated dependencies [b260415]
- Updated dependencies [66d5455]
- Updated dependencies [eb7f534]
- Updated dependencies [7548e82]
- Updated dependencies [eb3114f]
- Updated dependencies [0a37db1]
- Updated dependencies [a275f78]
- Updated dependencies [605ace8]
- Updated dependencies [0db7e81]
- Updated dependencies [6bb8035]
- Updated dependencies [5d82ef9]
- Updated dependencies [bc15034]
- Updated dependencies [1ce19c9]
- Updated dependencies [7d94bbb]
- Updated dependencies [1c9bc4e]
- Updated dependencies [525800f]
- Updated dependencies [dcf0554]
- Updated dependencies [5c7d50f]
- Updated dependencies [bb3e633]
- Updated dependencies [be611ae]
- Updated dependencies [ca09ae2]
- Updated dependencies [33c90ed]
- Updated dependencies [8d0498c]
- Updated dependencies [b3d4383]
- Updated dependencies [a6dff38]
- Updated dependencies [27c1c86]
- Updated dependencies [54b013c]
- Updated dependencies [a8ef308]
- Updated dependencies [5996856]
- Updated dependencies [0d1c052]
- Updated dependencies [71512af]
- Updated dependencies [54174b6]
- Updated dependencies [4edad85]
- Updated dependencies [bb53d86]
- Updated dependencies [18920a4]
- Updated dependencies [9b8bd89]
- Updated dependencies [efc1205]
- Updated dependencies [b4227bc]
- Updated dependencies [6139898]
- Updated dependencies [335f192]
- Updated dependencies [f3b977a]
- Updated dependencies [df159bc]
- Updated dependencies [7b9de2d]
- Updated dependencies [485bb80]
- Updated dependencies [21b6db7]
- Updated dependencies [970f489]
- Updated dependencies [af48ee3]
- Updated dependencies [1c8c3fc]
- Updated dependencies [4d4d81c]
- Updated dependencies [ea54a64]
- Updated dependencies [8524e05]
- Updated dependencies [8ac6236]
- Updated dependencies [eafd001]
- Updated dependencies [1956417]
- Updated dependencies [955defa]
- Updated dependencies [27b827e]
- Updated dependencies [74f364f]
- Updated dependencies [01d6e4e]
- Updated dependencies [32b3cc9]
- Updated dependencies [70413dd]
- Updated dependencies [fcf44fa]
- Updated dependencies [a91e5cd]
- Updated dependencies [91a479a]
- Updated dependencies [7afbc13]
- Updated dependencies [8f38287]
- Updated dependencies [936679d]
- Updated dependencies [813aea2]
- Updated dependencies [42f24c8]
- Updated dependencies [499af9b]
- Updated dependencies [8cc746f]
- Updated dependencies [a21947b]
- Updated dependencies [de07db0]
- Updated dependencies [4d3ff3f]
- Updated dependencies [85cb886]
- Updated dependencies [aed6320]
- Updated dependencies [9d11828]
- Updated dependencies [37463b5]
- Updated dependencies [3558fbb]
- Updated dependencies [bffba0a]
- Updated dependencies [efc5cea]
- Updated dependencies [32e243f]
- Updated dependencies [233f856]
- Updated dependencies [c9b9598]
- Updated dependencies [2705878]
- Updated dependencies [f59e769]
- Updated dependencies [e69e97f]
- Updated dependencies [9c19d5e]
- Updated dependencies [0e1f269]
- Updated dependencies [5b1a788]
- Updated dependencies [d3b9057]
- Updated dependencies [4fe6756]
- Updated dependencies [9fa373d]
- Updated dependencies [b76089a]
- Updated dependencies [54242f0]
- Updated dependencies [ad10f82]
- Updated dependencies [4042637]
- Updated dependencies [46fcc7e]
- Updated dependencies [90f8ec4]
- Updated dependencies [a297730]
- Updated dependencies [38fd203]
- Updated dependencies [9ad34e0]
- Updated dependencies [1d34f51]
- Updated dependencies [80b29f6]
- Updated dependencies [6941e0c]
- Updated dependencies [98ec291]
- Updated dependencies [0d1c052]
  - @weasel-js/core@1.10.0
  - @weasel-js/geom@1.10.0

## 1.9.4

### Patch Changes

- a845b8c: `parseSvg` reads a cropped image whose group transform mirrors it and whose inner `<image>` is flipped on the same axis as not flipped; it used to keep the flip.
- c289df7: Every public export now carries a JSDoc block: the ones that had none are documented, among them audio's effect and envelope types, diagram's `DiagramData` family, and `SelectContext`. No behavior changes.
- 188604d: A box pose's `transform` (a `PoseLinear`: a skew or per-axis scale applied about the box center, inside the rotation) is now drawn and picked. The per-node render wrap, paint culling, painter silhouettes, `axisAlignedBounds`, `unionAABB`, `visualBoundsViaDescriptor`, `poseContainsRotated`, and region picking all read the pose through `poseFrameOf`, and `pathThroughPoseFrame` is the path form of it. `svgNodesToKitDrafts` carries a text or image node's `transform` onto the pose and `svgLeafFromKit` carries it back, so `<text transform="scale(4 1)">` imports as editable text drawn four times as wide. Selection chrome and the resize, rotate, and flip actions still work the unstretched box.
- 0a83dfb: Right-to-left text lays out in visual order everywhere once a bidi engine is registered: `registerBidi(bidi)` (from `@weasel-js/text` or `@weasel-js/core`, with `bidi` from `@weasel-js/bidi`) gives `layoutRuns` an engine to fall back on when its options carry none, so painting, picking, the caret, `measureTextBounds`, and `textToPath` all reorder.
  
  An omitted `direction` now means `'auto'` for alignment as well as for reordering: each paragraph's first strong character decides which edge `start` and `end` are. `TextStyle.direction` and `LayoutRunsOpts.direction` accept `'auto'`, `ResolvedTextStyle.direction` defaults to it, and a text command carries `direction` and the unresolved `align`. `paragraphDirection(text, direction)` answers which way a text reads.
  
  Breaking for a custom engine: `BidiResolver` gains `baseLevel(analysis)`, which `@weasel-js/bidi`'s `bidi` implements. `TextDrawCommand.align` and `TextPoseLayoutInput.opts.align` may now be `start`, `end`, or `justify`.
  
  The edit overlay states the same direction in CSS, and `@weasel-js/svg` writes the direction a text actually reads in and keeps a stated `ltr` through a round trip.
- e98e95b: A run can carry no fill: `StyledRun.fill` accepts `null`, which `resolveRuns` keeps as unfilled where it used to read it as "inherit the node's". The range algebra reads and writes it (`styleAtRange` reports `null`, a `{ fill: null }` patch unfills the range, `undefined` still clears back to inheriting), the edit overlay carries it through an edit, and `@weasel-js/svg` writes it as `<tspan fill="none">` and reads that back.
- 47d868f: `scene.mintId()` gives the id `scene.add` would give a spec with none, from the scene's `generateId` or the kit default. Group, duplicate, clone, paste, slice, the built-in shape tools, the pen tool, an insert factory that returns no id, and an SVG drop now take their ids from it, so a scene with `generateId` holds one id scheme. Ids no longer carry the `paste-`, `pn-`, or `kit-<kind>-` prefixes those paths used to write. `Scene` gains a required member, so a hand-built `Scene` object needs `mintId`.
- 89ecc69: `parseSvg` converts absolute CSS units (`mm`, `cm`, `in`, `pt`, `pc`, `Q`) at 96 per inch wherever it reads a length: geometry attributes, `stroke-width`, `stroke-dasharray`, `font-size`, `letter-spacing`, and the root `width` / `height`. `<circle r="5mm">` now imports with a radius of 18.9 instead of 5, and `ParseResult.width` for `width="210mm"` is 793.7. Font-relative units (`em`, `ex`) still read as their bare number and warn.
- 4604414: `parseSvg` baked an ancestor `transform` into coordinates but left the lengths beside them at source size: under `<g transform="scale(10)">` a 0.5 stroke stayed 0.5 wide, text kept its font size, and a `userSpaceOnUse` gradient stayed where it was while its shape moved. Stroke widths and dashes, font sizes, letter spacing, and user-space gradient geometry now go through the same transform, and text and images under a rotated group turn with it. A stroke under a non-uniform scale takes the uniform part and warns.
- 35231a1: `parseSvg` honored `clip-path` only as an attribute on `<g>`. It is now read through the cascade, so `style="clip-path:url(#c)"` and a stylesheet rule clip a group too, and a `clip-path` on a shape, `<image>`, or `<text>`, which the node model cannot hold, warns instead of being dropped silently.
- aac08d1: `unpackSvgFiles` shrinks an oversized SVG to fit the viewport, and scaled poses and font sizes but not strokes: a 4000-unit drawing with 4-unit strokes landed at 18% size with strokes still 4 wide. Stroke widths, dash patterns, and letter spacing now take the same scale. A non-scaling (`{ px }`) stroke keeps its screen width.
- 2dcd6fb: SVG import converts `em` and `ex` by the element's computed font size wherever a length is read: geometry attributes, `stroke-width`, `stroke-dasharray`, `letter-spacing`, and the root `width` and `height`. `<circle r="2em">` now imports with r = 32, or 20 under `<g font-size="10">`, where it used to import with r = 2 and a warning. A `font-size` in `em`, `ex`, or a percentage resolves against the parent's size, so a percentage on `<text>` no longer falls back to 16px with a warning. `ex` is taken as half an em.
- 4448634: `serializeSvg` wrote characters XML cannot hold, so a text node containing a vertical tab (the soft line break a word processor puts on the clipboard) or another control character saved a file that reopened empty. Those characters are now left out, with a vertical tab or form feed written as a newline. A tab or line break inside an attribute value (a font family, an `href`, namespaced metadata) is written as a character reference instead of coming back as a space, and a color, marker key, or font weight holding `"`, `<`, or `&` is escaped.
- 70315c1: SVG import reads the `font-size` keywords. `xx-small` through `xxx-large` take CSS's sizes for a 16px `medium`, and `larger` and `smaller` scale the parent's size by 1.2. They were read as the 16px default for `em` lengths and dropped from a text node's style.
- 99120b4: `parseSvg` read three gradient details loosely. A percentage on a `userSpaceOnUse` gradient (`x2="100%"`, or the default when the attribute is omitted) was taken as a fraction of one user unit instead of the viewport. A stop with both a translucent `stop-color` and a `stop-opacity` kept only the opacity instead of their product. A radial gradient's `fx` / `fy` / `fr` and a `spreadMethod` of `reflect` or `repeat` were ignored silently; they are still not modeled, and now warn.
- 4c72db6: `parseSvg` ignored `display` and `visibility`, so a layer saved hidden (`<g display="none">`, `style="display:none"`, `visibility="hidden"`) imported as ordinary visible content. An element with `display: none` is now left out with everything under it, and a shape, text, or image whose inherited `visibility` is `hidden` or `collapse` is left out unless it sets `visible` itself.
- 3e3af12: The SVG parser's text, image, marker, clip-path, paint, and shape readers each move out of `parse.ts` into a module of their own. Nothing it reads or returns changes.
- 288e237: `parseSvg` read a geometry attribute like `width="100%"` or `r="5mm"` as its bare number with no warning, so the usual full-page background `<rect width="100%" height="100%">` imported 100 units square. A percentage on a shape, `<image>`, or `<text>` position now resolves against the nearest `<svg>`'s `viewBox` (or its `width` and `height`), and any other unit is still read as its number but reported, the way `stroke-width` already is.
- a02b807: `parseSvg` dropped a `<text>` or `<image>` element's own `transform` unless it was a rotation about the box center, so `<text transform="translate(100 50)">` imported at x = 0 with no warning. The box now moves, scales, and rotates with the transform; a uniform scale reaches the text's font size, letter spacing, and stroke, an image stretches and flips, and a skew or a non-uniform scale on text keeps what the node can hold and warns.
- a1ea9ff: `parseSvg` keeps the skew or per-axis scale of a `<text>` or `<image>` instead of warning and dropping it, and `serializeSvg` writes it back. `SvgTextNode` and `SvgImageNode` gain a `transform` field for it, a `PoseLinear`: the part of the element's transform its box, rotation, and flips cannot hold, applied about the box center inside the rotation. An image that is rotated and scaled by axis, or rotated and mirrored, now imports exactly as a box, a rotation, and a flip. Core gains `PoseLinear`, `RectPose.transform`, and `poseFrameOf` / `poseFrameInverseOf` / `poseLinearOf`, the one composition of a box pose's rotation and `transform` into a matrix; nothing in core paints or picks through it yet.
- 501ee43: Wrapped text written the way Figma, Inkscape, and Illustrator write it, one `<tspan>` per line with its own `x` and a `dy` or a new `y`, imported through `parseSvg` as a single run-together line (`Line oneLine two`), one line tall. Each such `<tspan>` now starts a new line. A list-valued `x` or `y` on `<text>` (per-glyph positions) is still read as its first value, and now warns.
- 8953d33: `transformPath` keeps a rect a rect when the matrix's rotation and shear terms are within 1e-9 of zero, so a rect under a half turn or any composed map that is axis-aligned to rounding is no longer promoted to a polygon. `@weasel-js/svg` now transforms and measures paths with geom's `transformPath` and `boundsOfPath` in place of its own copies.
- b3b209e: `TextStyle.tabSize` sets the distance between tab stops for a text node, in spaces (default 8). It reaches the painter, `layoutTextPose`, `measureTextBounds`, and the edit overlay's CSS `tab-size`, and `@weasel-js/svg` keeps it in `data-weasel-tab-size`. `measureText` and `layoutMarkdown` leave a hanging tab out of a wrapped line the way they leave out a hanging space.
  
  `@weasel-js/svg` reads a `<text>` another writer left without a `direction` as `ltr`, which is what SVG means by it; text weasel wrote keeps an omitted direction as the text's own.
- c90cff1: SVG import warns about glyph positioning it does not read: a list-valued `x` or `y` on a `<tspan>` (as it already did on `<text>`), and a nonzero `dx` or `rotate` on either.
- Updated dependencies [6e2447b]
- Updated dependencies [9dfd8a5]
- Updated dependencies [4c4aa40]
- Updated dependencies [f17d213]
- Updated dependencies [7420a37]
- Updated dependencies [41a4b4e]
- Updated dependencies [50b294e]
- Updated dependencies [f7872a9]
- Updated dependencies [9d54d0a]
- Updated dependencies [0a2eba9]
- Updated dependencies [3df6f75]
- Updated dependencies [719b2eb]
- Updated dependencies [095c055]
- Updated dependencies [4b0688a]
- Updated dependencies [103f988]
- Updated dependencies [c567961]
- Updated dependencies [6ba9cad]
- Updated dependencies [3f18dbe]
- Updated dependencies [8d25bd4]
- Updated dependencies [bb078c0]
- Updated dependencies [663248a]
- Updated dependencies [c2a2a5d]
- Updated dependencies [92c8af4]
- Updated dependencies [9b4fc5c]
- Updated dependencies [e023a51]
- Updated dependencies [184be75]
- Updated dependencies [9ad839d]
- Updated dependencies [fb505bb]
- Updated dependencies [0aaeebc]
- Updated dependencies [e589003]
- Updated dependencies [ec79c3f]
- Updated dependencies [1c401e3]
- Updated dependencies [158e471]
- Updated dependencies [001aaae]
- Updated dependencies [a843f5a]
- Updated dependencies [2fda51b]
- Updated dependencies [557c01d]
- Updated dependencies [b370885]
- Updated dependencies [8a21a87]
- Updated dependencies [86fd792]
- Updated dependencies [8f23c57]
- Updated dependencies [eb123ad]
- Updated dependencies [f06caab]
- Updated dependencies [2b3b637]
- Updated dependencies [55fd8a6]
- Updated dependencies [fc8068c]
- Updated dependencies [efcb538]
- Updated dependencies [1268f79]
- Updated dependencies [452fffc]
- Updated dependencies [01f9a06]
- Updated dependencies [41bddcc]
- Updated dependencies [94abaef]
- Updated dependencies [20c2d26]
- Updated dependencies [f5d50b0]
- Updated dependencies [b39b0f3]
- Updated dependencies [eefcc9a]
- Updated dependencies [f66ec41]
- Updated dependencies [1896646]
- Updated dependencies [ccf595e]
- Updated dependencies [546fd8a]
- Updated dependencies [310c9db]
- Updated dependencies [ad0b554]
- Updated dependencies [7da269f]
- Updated dependencies [f21325d]
- Updated dependencies [bb5c5dc]
- Updated dependencies [04caa20]
- Updated dependencies [f12ac6a]
- Updated dependencies [8fca412]
- Updated dependencies [a2e0462]
- Updated dependencies [234f718]
- Updated dependencies [5e1cbe4]
- Updated dependencies [8fa3cbc]
- Updated dependencies [fb297fb]
- Updated dependencies [657872c]
- Updated dependencies [110142d]
- Updated dependencies [39b26f9]
- Updated dependencies [3a4fa8e]
- Updated dependencies [71f5742]
- Updated dependencies [e39b73c]
- Updated dependencies [cf3d535]
- Updated dependencies [7c2e054]
- Updated dependencies [243984f]
- Updated dependencies [c527f50]
- Updated dependencies [b8a988c]
- Updated dependencies [9e51015]
- Updated dependencies [ab164dd]
- Updated dependencies [68dcc32]
- Updated dependencies [20617cc]
- Updated dependencies [71f5742]
- Updated dependencies [07d7cfe]
- Updated dependencies [d490ebc]
- Updated dependencies [fc4676d]
- Updated dependencies [9d9eb3b]
- Updated dependencies [cc57bc6]
- Updated dependencies [420ba9c]
- Updated dependencies [abe11f9]
- Updated dependencies [316ecd0]
- Updated dependencies [fae67cb]
- Updated dependencies [b4f06f1]
- Updated dependencies [427ea6c]
- Updated dependencies [dcc041e]
- Updated dependencies [0a17152]
- Updated dependencies [f356bd0]
- Updated dependencies [9472e9a]
- Updated dependencies [928cafc]
- Updated dependencies [95e64cd]
- Updated dependencies [d01459d]
- Updated dependencies [1eee4df]
- Updated dependencies [cca79cf]
- Updated dependencies [5cd52f3]
- Updated dependencies [cad8bd9]
- Updated dependencies [190622a]
- Updated dependencies [36c6ca0]
- Updated dependencies [6983df3]
- Updated dependencies [399033f]
- Updated dependencies [2d1c6af]
- Updated dependencies [e31a360]
- Updated dependencies [33e0710]
- Updated dependencies [a8e964e]
- Updated dependencies [b444e46]
- Updated dependencies [e4d444f]
- Updated dependencies [bdf0a97]
- Updated dependencies [0641010]
- Updated dependencies [667ca34]
- Updated dependencies [e06409e]
- Updated dependencies [1268f79]
- Updated dependencies [4d559ca]
- Updated dependencies [60ac0a5]
- Updated dependencies [93780f6]
- Updated dependencies [188604d]
- Updated dependencies [036d768]
- Updated dependencies [9f70b3c]
- Updated dependencies [812118e]
- Updated dependencies [4bbffa2]
- Updated dependencies [e640378]
- Updated dependencies [ec5e31d]
- Updated dependencies [2db1963]
- Updated dependencies [20cb4c6]
- Updated dependencies [0a83dfb]
- Updated dependencies [b413e19]
- Updated dependencies [d8b791e]
- Updated dependencies [dc856b3]
- Updated dependencies [0b93821]
- Updated dependencies [8b405d0]
- Updated dependencies [6fd724f]
- Updated dependencies [a145539]
- Updated dependencies [279d88f]
- Updated dependencies [60edb93]
- Updated dependencies [66f7465]
- Updated dependencies [9c10943]
- Updated dependencies [e98e95b]
- Updated dependencies [8261c9c]
- Updated dependencies [4787e75]
- Updated dependencies [c2ec0c3]
- Updated dependencies [16559ef]
- Updated dependencies [ba7cc48]
- Updated dependencies [569a013]
- Updated dependencies [ac8491b]
- Updated dependencies [5601761]
- Updated dependencies [7123087]
- Updated dependencies [1ca2395]
- Updated dependencies [47d868f]
- Updated dependencies [77fe781]
- Updated dependencies [d18b041]
- Updated dependencies [97bcbef]
- Updated dependencies [a53f3da]
- Updated dependencies [cd5ff3e]
- Updated dependencies [ec3c147]
- Updated dependencies [24bdb50]
- Updated dependencies [5d1ffd6]
- Updated dependencies [6b42996]
- Updated dependencies [6122f67]
- Updated dependencies [50cb70e]
- Updated dependencies [e9a28a0]
- Updated dependencies [ea6842f]
- Updated dependencies [54faddb]
- Updated dependencies [0cf2bf4]
- Updated dependencies [c5389a8]
- Updated dependencies [a1ea9ff]
- Updated dependencies [8953d33]
- Updated dependencies [8d56051]
- Updated dependencies [d16306d]
- Updated dependencies [b931128]
- Updated dependencies [a200c36]
- Updated dependencies [2bbcc5a]
- Updated dependencies [d3635ee]
- Updated dependencies [2098025]
- Updated dependencies [6a4a8ad]
- Updated dependencies [5b8578a]
- Updated dependencies [d8e003d]
- Updated dependencies [b3b209e]
- Updated dependencies [72002f8]
- Updated dependencies [26c11b8]
- Updated dependencies [44e1258]
- Updated dependencies [40533db]
- Updated dependencies [d71fc46]
- Updated dependencies [4334f6d]
- Updated dependencies [bb28e63]
- Updated dependencies [3dff419]
- Updated dependencies [ba4684e]
- Updated dependencies [0d82f92]
- Updated dependencies [6befeae]
- Updated dependencies [7c45605]
  - @weasel-js/core@1.9.4
  - @weasel-js/geom@1.9.4

## 1.9.3

### Patch Changes

- Updated dependencies [6a1afa1]
- Updated dependencies [c28a3cb]
- Updated dependencies [7cb27b7]
- Updated dependencies [e05c820]
  - @weasel-js/core@1.9.3
  - @weasel-js/geom@1.9.3

## 1.9.2

### Patch Changes

- Updated dependencies [3ba97df]
- Updated dependencies [1b7af8d]
  - @weasel-js/core@1.9.2
  - @weasel-js/geom@1.9.2

## 1.9.1

### Patch Changes

- Updated dependencies [c63f934]
  - @weasel-js/core@1.9.1
  - @weasel-js/geom@1.9.1

## 1.9.0

### Patch Changes

- Updated dependencies [c06cc26]
- Updated dependencies [dc5bcfc]
- Updated dependencies [0b8d6f8]
- Updated dependencies [0004749]
- Updated dependencies [1b22863]
- Updated dependencies [ad0da6c]
- Updated dependencies [2b03077]
- Updated dependencies [718769e]
- Updated dependencies [3088756]
- Updated dependencies [63d0bf8]
- Updated dependencies [4146713]
- Updated dependencies [24b2eaf]
  - @weasel-js/core@1.9.0
  - @weasel-js/geom@1.9.0

## 1.8.1

### Patch Changes

- Updated dependencies [e07c4ca]
- Updated dependencies [934f195]
- Updated dependencies [7e72192]
- Updated dependencies [bf522cf]
- Updated dependencies [c49c9e0]
- Updated dependencies [2123049]
  - @weasel-js/core@1.8.1
  - @weasel-js/geom@1.8.1

## 1.8.0

### Patch Changes

- Updated dependencies [d24f51f]
- Updated dependencies [4db0f2e]
- Updated dependencies [c1aa1f6]
- Updated dependencies [2432ce3]
- Updated dependencies [9b1ff50]
  - @weasel-js/core@1.8.0
  - @weasel-js/geom@1.8.0

## 1.7.3

### Patch Changes

- @weasel-js/core@1.7.3
  - @weasel-js/geom@1.7.3

## 1.7.2

### Patch Changes

- Updated dependencies [06ee1e6]
- Updated dependencies [88e298e]
- Updated dependencies [0756a82]
- Updated dependencies [b18ef4a]
  - @weasel-js/core@1.7.2
  - @weasel-js/geom@1.7.2

## 1.7.1

### Patch Changes

- a7f2103: Underline, strikethrough and super/subscript now follow the font's own metrics
  instead of fixed constants. `gen-font` bakes `post.underlinePosition` /
  `underlineThickness`, `OS/2.yStrikeoutPosition` / `yStrikeoutSize` and the
  `OS/2` super/subscript size and offset into a new optional `faceMetrics` block
  in the atlas JSON, and the outline parser reads the same values onto
  `OutlineFace.faceMetrics`, through one shared function, so an atlas and a TTF
  of one font place rules and scripts identically. The overline keeps its
  default offset and takes the underline's weight. A face with no metrics
  (older atlases, the canvas tier, custom parsers) keeps the previous constants.
  
  This changes rendering for the bundled Inter: its underline sits lower
  (0.170 em, was 0.10) and heavier (0.068 em, was 0.05), and `script: 'sub'`
  drops by 0.075 em instead of 0.333 em, with scripts at 60.0% size. The
  committed atlases are rebaked; the PNG is byte-identical.
  
  Additive API: `faceMetricsFromTables`, `faceMetricsOf`, `faceMetricsFor` and
  the `FaceMetrics` types in `@weasel-js/font`; `scriptMetrics`,
  `scriptMetricsFor`, `decorationMetrics` and `DEFAULT_DECORATION_METRICS` in
  `@weasel-js/text` (re-exported from core); an optional `faceOf` argument to
  `layoutMarkdown` and an optional `face` on `PositionedRun`. `SCRIPT_METRICS`
  remains, now documented as the fallback rather than what every run gets.
  
  Fix: `resolveFontVariant` called from inside the glyph-ready notification of
  an atlas that just landed returned a pending miss, because the load was still
  marked in flight. A subscriber that re-resolves synchronously, as
  `useSyncExternalStore` does, now sees the face.
- 9bfdda9: **Breaking:** the mesh-gradient exports moved off `@weasel-js/core` onto a new
  subpath, `@weasel-js/core/mesh`: `MESH_GRADIENT_KIND`, `MESH_BAKE_SIZE`,
  `bakeMesh`, `cornerWeights`, `evalPatch`, `isMeshGradientFill`,
  `isTensorPatch`, `isValidPatch`, `meshBounds`, `meshFromStops`,
  `meshGradientXml`, `meshStops`, `patchBounds`, `patchCorner`, `seedMeshPatch`,
  and the types `BakedMesh`, `MeshBox`, `MeshGradientFill`, `MeshPatch` and
  `MeshPoint`. Change the import path; nothing else about them changed. Any
  import from the subpath registers the kind, as importing them from the root
  did.
  
  With esbuild and code splitting on, importing one symbol from
  `@weasel-js/core` no longer ships the mesh paint: `import { asNodeId }`
  bundled to 19,814 B and now bundles to 133 B. The lazily loaded mesh kind now
  ships as one self-contained file that shares no module with the root barrel,
  which is what esbuild needed.
  
  New: a `PaintKindEntry` can declare its shader programs as `programs`, keyed
  by program id; registering the kind registers them, and re-registering the
  same source is not a duplicate. New root type export: `ProgramSource`.
- 33b7ac2: The `mesh-gradient` paint kind now loads on demand instead of shipping with
  every import of `@weasel-js/core` (about 19 kB minified). A mesh fill that
  arrives as data — a loaded document, an SVG import — draws nothing on the
  first frame that meets it, starts the load, and `<SceneCanvas>` repaints it
  when it lands. Importing anything from `@weasel-js/core/mesh` (`seedMeshPatch`,
  `isMeshGradientFill`, `MeshEditor` in `@weasel-js/ui`, …) still registers it
  at once.
  
  New: `warmPaintKinds(kinds?)` loads kinds ahead of their first use and
  resolves once they are registered; with no list it loads every kind that has
  a loader. Await it before `renderSceneToPixels` or `serializeSvg` on a
  document that may hold a mesh paint — both are synchronous and cannot wait for
  a load. `registerPaintKindLoader(id, load)` declares a kind of your own the
  same way: `load` resolves with its `PaintKindEntry`, and it runs the first
  time the kind is looked up. New type: `PaintKindLoader`.
  
  `<SceneCanvas>` now repaints whenever a paint kind registers, so a kind
  registered after the canvas mounts draws without other help.
  `serializeSvg` warns that an unregistered kind may only need loading, rather
  than that it has no vector form.
- 365c762: A pattern paint takes a `transform`: the tile's rotation, scale and skew about
  its `origin`, as a `PatternTransform` `[a, b, c, d]` in SVG `matrix()` order.
  `composePatternTransform({ rotation, scaleX, scaleY, skewX })` builds one and
  `decomposePatternTransform` reads one back into those parts; both are exported
  from `@weasel-js/paint` and `@weasel-js/core`. The GL renderer samples the tile
  through it, and a transform with no inverse draws nothing.
  
  `@weasel-js/svg` writes the transform as `patternTransform="matrix(…)"`, with
  the origin as its translation, and reads any `patternTransform` list back into
  `origin` and `transform`.
  
  `PatternPicker` (and so `PaintInput`'s pattern mode) has a Rotation field that
  edits the rotation and leaves scale and skew alone; picking another tile keeps
  the rotation.
  
  Additive: a paint without `transform` paints and serializes as before.
- 16a0476: Text runs carry a numeric weight. `StyledRun.fontWeight` (100–900) overrides the node's weight and the `bold` flag, which is now a preset over it: writing either one to a range drops the other. `numericWeight` and `isBoldWeight` (600 and up) are exported as the one reading of a weight.
  
  Taking bold off part of a bold node now writes `fontWeight: 400` over that part and leaves the node alone, instead of lowering the node and re-bolding the rest — so it works at any node weight, including 900, where it used to be refused. `SetFlagResult.applied` is gone, since the edit can no longer be declined. `effectiveRangeStyle` reports the `fontWeight` that renders and reads `bold` off it; `patchRangeStyle` lays an armed style over a range the way a write would.
  
  `listFontWeights(family)` in `@weasel-js/font` reports the weights a family has on the atlas and outline tiers. A new `font-weight` pref kind draws `FontWeightSelect`, which lists those weights (the nine CSS weights for a family with none on file) and reads the family from the `fontFamily` leaf beside it. The text tool's character options and the node panel's Weight field both use it. The overlay and SVG round-trip a run's weight; a tspan `font-weight` other than 700 now reads as the run's weight rather than being dropped.
- 4cb55b7: Text can be set in small caps. `StyledRun` and `TextStyle` take
  `fontVariantCaps: 'normal' | 'small-caps'`. A run overrides the node, and
  `'normal'` on a run turns off small caps it would inherit. Lowercase letters
  are drawn as capitals at a smaller size. The run's `text` is not rewritten, so
  carets, selections and hit tests address what was typed. The small-caps
  reading is applied after `textTransform`, as CSS does it.
  
  This is a synthesis, not the font's `smcp` feature. The small size is the
  face's x-height over its cap height (`smallCapsScaleFor`). A face that states
  neither height gets `SMALL_CAPS_SCALE`, 0.7, which is the factor Chromium and
  WebKit use. `FaceMetrics` gains `xHeight` and `capHeight`, read from `OS/2`
  on both tiers. The bundled Inter atlas carries them now.
  
  `ResolvedRun` gains an optional `sizeMap`, which holds the size each unit of
  its text is drawn at. `fontSize` still sets the line height and the rules, so
  a small-caps word keeps its line and gets one underline. The layout cache keys
  on the size map. The outline-tier size gate reads the run's size, so one word
  is never split across tiers.
  
  The edit overlay sets the lowercase letters of a small-caps run in
  `<span data-small-caps>` pieces. It sizes them at the canvas scale, because a
  browser's own synthesis uses a fixed factor. It re-splits the pieces as you
  type. A plain-text edit now commits the overlay's DOM text instead of
  `innerText`. `innerText` applies `text-transform`, so a node shown in capitals
  committed the capitals as its text. `@weasel-js/svg` writes
  `font-variant="small-caps"`, and `normal` on a tspan, and reads either back.
  
  All of this is additive.
- 2399cd2: `<style>` rules inside `@media` and `@supports` now apply when their condition
  holds, nested to any depth, where before every at-rule was skipped. A parse is
  evaluated as one static render: by default a `screen` whose viewport is the
  root's `width`/`height` (else its `viewBox`, else 300 × 150), with a light color
  scheme and no hover or pointer. The new `ParseOptions.media` overrides any part
  of that. Media queries follow Media Queries 4, including the range syntax
  (`(400px < width <= 800px)`); an unknown feature never matches. `@supports`
  holds only for declarations this parser honors. `<style media>` goes through
  the same evaluator, so `media="screen and (min-width: 500px)"` works now too.
  `@import` is still not fetched, and each one now adds an entry to `warnings`.
  
  This is additive. One behavior change: an SVG whose stylesheet has a matching
  `@media`/`@supports` block now renders those rules. New exports:
  `evaluateMediaQuery`, `DEFAULT_MEDIA_ENVIRONMENT`, `SvgMediaEnvironment`,
  `evaluateSupports`, `SupportsOptions`.
- 513c5a7: `<style>` rules inside `@layer` now apply, ranked as CSS Cascade 5 says,
  where before the whole block was skipped. Named, anonymous and nested layers
  work, as do dotted names (`@layer base.shapes`), the `@layer a, b;` statement
  for fixing their order, and reopening a layer, which keeps its first position.
  Layered rules rank below unlayered ones and a later layer beats an earlier one;
  for `!important` the order reverses. Layer order is shared across every
  `<style>` in the document, and a layer declared inside an `@media` or
  `@supports` block that does not hold is not declared at all. `@container` is
  still skipped, since a static parse has no containers.
  
  This is additive. One behavior change: an SVG whose styles sit in a layer now
  renders them.
- 8e5bcae: Every presentation property the SVG parser reads now goes through one reader,
  and `@supports` asks that same reader, so a declaration `@supports` calls
  honored is exactly one the parser applies without a warning. No public API
  changes. Values the parser used to misread quietly are now read correctly or
  reported in `warnings`:
  
  - `opacity`, `fill-opacity` and `stroke-opacity` accept percentages
    (`50%` was read as fully opaque).
  - `stroke-width`, `stroke-dasharray` and a `<text>`'s `font-size` no longer
    take the number out of an unconverted unit silently: `stroke-width: 2em` is
    still read as 2 but warns, a dash list with such a unit is dropped with a
    warning, and `font-size: 150%` on `<text>` becomes 24 against the 16px
    default instead of 150, with a warning.
  - `font-style: oblique` is read as italic on `<text>` as well as `<tspan>`,
    with a warning; `font-weight: lighter` on `<text>` is dropped instead of
    kept as a string.
  - `text-decoration` reports a token it does not model (`wavy`, a color);
    `blink` is still dropped silently.
  - `fill`/`stroke: context-fill | context-stroke` on a shape outside a marker paints
    nothing, as SVG says, instead of black with a warning.
  - `color: currentColor` inherits, and `stop-color: currentColor`, still black,
    now warns.
- fe9a91e: Add `warmSvg(nodes)` and `svgNeeds(nodes)` to `@weasel-js/svg`. `serializeSvg` is synchronous, and its missing-def warning used to point at `warmPaintKinds()`, which loads every lazily registered kind and fails when any unrelated one does. `svgNeeds` reads the serializer's own paint pre-pass, so it lists exactly the paint kinds the export writes as paint servers — fills and strokes, text and run paints, through nested groups — plus the faces whose font metrics size a sub- or superscript run with its own `baselineShift`. `warmSvg` loads only those. Core now exports `isPaintKindKnown`, and `@weasel-js/text` (re-exported by core) adds `resolveRunFace(run, style)`, the family, weight and style a run is set in, read without touching the font registry. Additive.
- 3a68365: Add justified text. `TextAlign` gains `'justify'`: every line that wraps is
  spread across the box by widening its word gaps equally, and a paragraph's last
  line, or a line with no gap, sits at the start edge. `resolveAlign` maps
  `justify` to that start edge. `LayoutRunsOpts.justify` and
  `TextDrawCommand.justify` carry justification apart from the edge, so
  `justify: true` with `align: 'center'` centers the last lines instead (CSS
  `text-align-last`). The edit overlay sets `text-align: justify` and pins
  `text-align-last` to the same edge, and the property panel's Align bar gets a
  Justify segment with a new `textAlignJustify` icon. SVG export writes a
  justified node at its start edge and records `data-weasel-align="justify"`,
  which the reader turns back into `align: 'justify'`.
  
  This is additive. Code that switches over `TextAlign` exhaustively has a new
  value to handle.
- Updated dependencies [6f59206]
- Updated dependencies [716ea36]
- Updated dependencies [2d7003a]
- Updated dependencies [e17fe2c]
- Updated dependencies [f457e7c]
- Updated dependencies [8635031]
- Updated dependencies [276bad1]
- Updated dependencies [efc5727]
- Updated dependencies [108551d]
- Updated dependencies [a5bc201]
- Updated dependencies [4e18c9f]
- Updated dependencies [112c781]
- Updated dependencies [ac2e76e]
- Updated dependencies [9c164e2]
- Updated dependencies [85d62a7]
- Updated dependencies [dfd926f]
- Updated dependencies [3d80c9f]
- Updated dependencies [a1ecaac]
- Updated dependencies [886fefd]
- Updated dependencies [04b0b96]
- Updated dependencies [27bcf57]
- Updated dependencies [a7f2103]
- Updated dependencies [b2fd89a]
- Updated dependencies [4212d2d]
- Updated dependencies [12263bc]
- Updated dependencies [b5cc59f]
- Updated dependencies [e2f1968]
- Updated dependencies [1524403]
- Updated dependencies [bfc4b21]
- Updated dependencies [f046160]
- Updated dependencies [9f83b33]
- Updated dependencies [3c1def2]
- Updated dependencies [ae6e8ac]
- Updated dependencies [4b570e5]
- Updated dependencies [251fb64]
- Updated dependencies [9bfdda9]
- Updated dependencies [b554ee0]
- Updated dependencies [702829d]
- Updated dependencies [9cad63b]
- Updated dependencies [b228015]
- Updated dependencies [53cdd41]
- Updated dependencies [33b7ac2]
- Updated dependencies [fa67cbf]
- Updated dependencies [8f68fa8]
- Updated dependencies [25448ee]
- Updated dependencies [88c1ae3]
- Updated dependencies [dcc9834]
- Updated dependencies [365c762]
- Updated dependencies [941e941]
- Updated dependencies [b20df31]
- Updated dependencies [55ef61f]
- Updated dependencies [712de19]
- Updated dependencies [67d95c8]
- Updated dependencies [8a68b6c]
- Updated dependencies [16a0476]
- Updated dependencies [6f03bf7]
- Updated dependencies [72379f6]
- Updated dependencies [7f7d153]
- Updated dependencies [d9cdff1]
- Updated dependencies [63d0ece]
- Updated dependencies [f8bde12]
- Updated dependencies [685a086]
- Updated dependencies [90a4686]
- Updated dependencies [7e08265]
- Updated dependencies [d60a422]
- Updated dependencies [dde2315]
- Updated dependencies [4cb55b7]
- Updated dependencies [fb21799]
- Updated dependencies [fe9a91e]
- Updated dependencies [3a68365]
- Updated dependencies [43ad590]
- Updated dependencies [4cef954]
- Updated dependencies [c4cc60f]
- Updated dependencies [6df279e]
- Updated dependencies [09ff2c1]
- Updated dependencies [637945e]
- Updated dependencies [5308126]
  - @weasel-js/core@1.7.1
  - @weasel-js/geom@1.7.1

## 1.7.0

### Patch Changes

- b4227b8: `GradientEditor` offers every registered gradient kind, mesh included, instead of a fixed linear / radial / conic list. A kind counts as a gradient when its registry entry carries the two new optional `PaintKindEntry` slots, `stopsOf` (the stop list a paint reads as) and `fromStops` (a paint built from one); `listGradientKinds()` returns those kinds, and `switchGradientKind(paint, kind)` converts between any two of them. Between linear, radial and conic it is `withGradientKind` and keeps the geometry; to a mesh, a stop list becomes one full-height patch per gap between stops, so a horizontal ramp survives unchanged, and a mesh reads back as the ramp across its patches' top edges. `meshFromStops` and `meshStops` are exported. A mesh value shows `MeshEditor`'s corner colors; a registered kind's own `Editor` wins, as it does in `PaintInput`. `PaintInput` now converts through `switchGradientKind` too, so switching a gradient to a mesh carries its colors instead of seeding a new mesh from one color.
  
  `GradientEditor`'s `value`, `onInput` and `onChange` are now typed `FillStyle` rather than `GradientFill`, since a mesh is not a `GradientFill`; a handler typed to take `GradientFill` needs widening.
  
  `GradientEditor` also takes `svg`, off by default, which limits the choices to what an SVG file carries natively: the linear and radial gradients, blended in sRGB. A value already outside that set keeps its own kind and space on offer. `@weasel-js/svg` exports the rule as `nativeSvgKind(kind)` and `nativeSvgSpace(space)`, the same predicates its serializer uses to decide when a paint needs a fallback color or a `wzl:interpolate` attribute.
- b8f2007: A `MarkerEntry` can declare `reads`, the stroke fields its `path` reads besides `size`. The renderer then reuses a head across stroke objects whose listed fields are equal, so a painter that builds a new stroke every frame no longer rebuilds its heads every frame; a new paint recolors the cached geometry. Every built-in, and every marker `@weasel-js/svg` imports, declares `reads: []`.
  
  A marker's reach — what culling and a path node's grab band reserve for its head — is now measured per value of those fields, or per stroke object for an entry that does not declare them. Before, it was measured once per entry, so a custom head whose shape grows with a stroke field could be culled while still on screen.
- 793987a: `TextStyle.script: 'super' | 'sub'` sets a whole text node as a superscript or subscript. It is the default every run inherits, the way `StyledRun.script` is for one run, and a run naming its own script replaces it.
  
  A run shrunk by a relative size (`script` or `fontScale`) now holds its line open at the size it inherited: `ResolvedRun.strutSize` carries that size, and layout measures the line's height and baseline from it. A superscript alone on a line used to collapse the line to the superscript's own size, which contradicted the rule that a shifted run rides its line rather than reflowing it.
  
  The edit overlay shows a node-level script, and now shows a node-level overline, which it had been dropping. The SVG writer puts a node-level script on `<text>` as `baseline-shift`, which the reader already carries onto every run.
- 7950ba1: `svgNodesToKitDrafts` takes an `options.leaf` hook and hands `nextId` the node each id is for, so an app whose leaf data is shaped differently, or that keeps ids or metadata the document carries, can reuse the walk instead of copying it. `leaf(id, { pose, data }, source)` receives the kit data the default would have written — opacity folded in, gradients rebased — and returns the app's own, or `null` to leave the leaf out; a group left with nothing is dropped like an empty one. `SvgSceneDraft` is generic over the leaf data, and `SvgLeafNode` and `SvgNodesToKitDraftsOptions` are exported. A container's pose no longer inherits its only child's rotation.
- 38ca7d4: Add `svgNodesFromKit`, the inverse of `svgNodesToKitDrafts`: it walks a scene (or any tree with `roots`, `childrenOf` and `get`) back to `SvgNode`s for `serializeSvg`, writing each leaf the way the kit's path, text or image painter draws it. `svgLeafFromKit`, `svgPaintFromKit` and `svgStrokeFromKit` are exported for single leaves, beside the existing `svgImageFromKit`, and `fillDataFromSvg` joins `strokeDataFromSvg` on the import side.
  
  `svgNodesToKitDrafts` now keeps `fill-opacity`, multiplies element and group `opacity` into the paints of the leaves under them, and, when handed a whole `ParseResult`, registers the document's markers as `unpackSvgFiles` does. `fill-opacity` on a gradient-filled shape now survives both parse and serialize.
- 1490e8f: SVG export now writes a marker's inset as `wzl:inset` on its `<marker>` def, and `parseSvg` reads it back, so a re-imported marker that is not registered in the importing session still stops the line short of a filled head instead of running it underneath.
- 440a9ef: A marker reference's `size` survives SVG export and import. `SvgStroke.markerStart` / `markerMid` / `markerEnd` are now the kit's `MarkerRef` rather than a bare key, and `svgStrokeFromKit` keeps the size. The serializer writes a sized reference to a `<marker>` def of its own, drawn in user space at that size so any viewer shows it right, and stamps it with `wzl:key` / `wzl:size`, which `parseSvg` reads back as `{ key, size }` when the key is registered. A marker whose entry writes its own def through `toSvg` still goes out at its own size, with a warning.
- 760017b: `svgNodesToKitDrafts` bounds a `<g>` container by its rotated leaves' axis-aligned boxes rather than their unrotated ones, and `unpackSvgFiles` does the same for its multi-root wrapper and fit-clamp. A container around a rotated shape used to be too small, so its selection box and resize handles missed the shape.
- 58a3a58: `parseSvg` keeps a sized marker reference (`{ key, size }`) whose key the importing session has not registered. The document's `<marker>` def comes back in `ParseResult.markers` under that key, in marker units, so registering it (as `unpackSvgFiles` does) draws the same head. It used to import as an anonymous document marker, losing the key and the size.
- Updated dependencies [b1142a7]
- Updated dependencies [96adc78]
- Updated dependencies [240138b]
- Updated dependencies [21ee45b]
- Updated dependencies [32bb3be]
- Updated dependencies [2e34d59]
- Updated dependencies [32c5fb4]
- Updated dependencies [0047d33]
- Updated dependencies [ad0378f]
- Updated dependencies [da20f95]
- Updated dependencies [b4227b8]
- Updated dependencies [0cecdcf]
- Updated dependencies [7c3cc5d]
- Updated dependencies [722b267]
- Updated dependencies [52078c5]
- Updated dependencies [197fdf7]
- Updated dependencies [5acf166]
- Updated dependencies [7f7b04f]
- Updated dependencies [fc3de06]
- Updated dependencies [b8f2007]
- Updated dependencies [fd178be]
- Updated dependencies [5201b8e]
- Updated dependencies [bc2a7ef]
- Updated dependencies [6819653]
- Updated dependencies [793987a]
- Updated dependencies [ca2f45f]
- Updated dependencies [082c63f]
- Updated dependencies [242e9f7]
- Updated dependencies [f8f0160]
- Updated dependencies [455e4bc]
- Updated dependencies [a028cc3]
- Updated dependencies
- Updated dependencies [667f14f]
- Updated dependencies [e442bcb]
- Updated dependencies [aad77d3]
- Updated dependencies [8999210]
- Updated dependencies [94cf4cd]
- Updated dependencies [d647c9b]
- Updated dependencies [d7aaeb1]
- Updated dependencies [38f524c]
- Updated dependencies [2336d9c]
- Updated dependencies [71d54e4]
- Updated dependencies [03e9385]
- Updated dependencies [8c1cd8d]
- Updated dependencies [d5a9fbf]
- Updated dependencies [3a20620]
  - @weasel-js/core@1.7.0
  - @weasel-js/geom@1.7.0

## 1.6.1

### Patch Changes

- Updated dependencies [b209a8e]
- Updated dependencies [7683659]
  - @weasel-js/core@1.6.1
  - @weasel-js/geom@1.6.1

## 1.6.0

### Patch Changes

- 5345efb: A `kit:image` node can crop and mirror its bitmap. `data.image` takes an
  optional `source` — the part of the bitmap to draw into the pose rect, as
  fractions of the bitmap's width and height — and optional `flipX` / `flipY`,
  which mirror the drawn region within the rect without moving it. The painter
  hands both to the renderer's existing `ImageDrawCommand` fields, so hit-testing
  and the silhouette are unchanged. Existing image data draws as before.
  
  `svgNodesToKitDrafts` now carries an `SvgImageNode`'s source rect and flips onto
  `data.image` instead of dropping them, and the new `svgImageFromKit(image, pose)`
  writes a `kit:image` leaf back as an `SvgImageNode`, so a cropped or flipped
  image survives SVG → scene → SVG.
- 3225eb8: `parseSvg` now reads `<style>` elements. Rules match by class, id, type, attribute, descendant and child combinators, and comma lists, and resolve by CSS precedence: presentation attributes lowest, then stylesheet rules by specificity and source order, then `style=""`, with `!important` inverting per CSS Cascade 4. Illustrator-style exports (`<style>.cls-1{fill:#f00}</style>` with `class` attributes) now import with their paint. `style=""` goes through the same declaration parser, so `!important` works there too, and gradient stops honor `stop-color` / `stop-opacity` from `style=""` and stylesheet rules. At-rules (`@media`, `@supports`, `@import`, `@font-face`, …) are skipped, and a `<style>` is no longer reported as an unsupported element.
- d975afa: `text-transform` for styled runs and text nodes
  
  `StyledRun` and `TextStyle` gain `textTransform: 'none' | 'uppercase' |
  'lowercase' | 'capitalize'`, with CSS semantics. A run's value overrides the
  node's, and `'none'` on a run turns an inherited transform off. Only what is
  drawn changes: a run's `text` stays as authored, so carets, selections and
  edits still address the source.
  
  - Case mapping uses JavaScript's locale-independent full mappings, so `ß`
    uppercases to `SS` and a word-final `Σ` lowercases to `ς`. `capitalize`
    titlecases the first letter of each word (`ǆ` → `ǅ`, `ß` → `Ss`) and leaves
    the rest alone; word starts come from `Intl.Segmenter`, the same boundaries
    browsers use, and are found across run boundaries.
  - `resolveRuns` applies the transform, so `ResolvedRun.text` is the drawn
    text. When a transform changes a length, the run carries `srcMap`: where
    each drawn UTF-16 unit came from in the source. Layout reads each cell's
    `srcIndex` / `srcEnd` off it, so both cells of an uppercased `ß` map to the
    one source character, and `caretIndexAt` treats them as one stop.
  - `transformRunTexts` is exported for callers laying text out themselves;
    `layoutMarkdown` uses it.
  - The range helpers (`applyStyleToRange`, `styleAtRange`,
    `effectiveRangeStyle`) carry the new key, the text tool and the node's
    Character properties offer it as "Case", and the edit overlay shows it with
    CSS `text-transform` on the overlay and on each run span.
  - `@weasel-js/svg` writes it as `style="text-transform:…"` on `<text>` and
    `<tspan>` — it is a CSS property, not an SVG 1.1 presentation attribute — and
    reads it back from either spelling or an ancestor.
- Updated dependencies [16c0da2]
- Updated dependencies [b8ebef6]
- Updated dependencies [c373af4]
- Updated dependencies [bfe6a4f]
- Updated dependencies [6857b4d]
- Updated dependencies [bbaefca]
- Updated dependencies [0cf6a0d]
- Updated dependencies [811abcd]
- Updated dependencies [7c53d1a]
- Updated dependencies [5345efb]
- Updated dependencies [87fd8a8]
- Updated dependencies [6f14f6f]
- Updated dependencies [c1f82e2]
- Updated dependencies
- Updated dependencies [97561f1]
- Updated dependencies [89926b5]
- Updated dependencies [9f86dec]
- Updated dependencies [4074270]
- Updated dependencies [debfd5d]
- Updated dependencies [d975afa]
- Updated dependencies [62d8d7c]
  - @weasel-js/core@1.6.0
  - @weasel-js/geom@1.6.0

## 1.5.2

### Patch Changes

- 24a2dae: Close the places where two tiers spelled one concept differently.
  
  **A fixed pan bug.** `viewport.dragPan` fell back from `drag.screenDelta` to
  the world `drag.delta` and then divided by the zoom anyway, panning at
  1/scale² for any event source that supplies no `clientX`/`clientY` — which is
  every synthesized `InputEvent`, since those fields are optional. It now
  reconstructs the client delta exactly, by undoing each end of the world delta
  against the view that produced it.
  
  **Breaking, renames.** `ClickEvent`, `DoubleClickEvent` and `ContextMenuEvent`
  carry their world point as `x`/`y`, matching every other kind in `InputEvent`;
  `worldX`/`worldY` are gone, and a consumer who set `x`/`y` no longer silently
  lands at the origin. All three now also carry `clientX`/`clientY`, so a
  context-menu action can finally read `ctx.screen` — the case that surface was
  added for. The renderer's `Mat3` is `GlMat3`, freeing `Mat3` to mean geom's
  affine in a file that imports from both. `translatePolygonInPlace` is
  gone: it was the one sanctioned writer into a committed path's coord buffer,
  documented as overlay-only, and nothing called it. `@weasel-js/font` exports `FontStyle`
  in place of `OutlineFontStyle`. `@weasel-js/labkit` no longer exports
  `useOrbit`, `OrbitView`, `Vec3` or their helpers: `@weasel-js/kernel3d` owns
  the orbit camera and `@weasel-js/geom/3d` owns `Vec3`. `ToolCtx.screenPoint`
  was declared and never written by anything; it is gone.
  
  **Breaking, types narrowed.** geom's `Mat3` and `Box` are readonly tuples,
  matching the reason `geom/3d` already gives for its own. `History.entries()`
  returns `readonly` arrays, which is what its docstring always asked callers to
  assume.
  
  **One type where there were two.** `@weasel-js/svg`'s `Matrix` is geom's
  `Mat3`, and its duplicate `multiply` is geom's; `SvgStroke.width` is
  `ScreenLength` rather than that union written out again. `kernel3d`'s
  `ViewportRect` is `ScreenBox` — one rectangle spelling instead of `w`/`h`
  beside `width`/`height` eight lines apart. The renderer's `View` is routing's.
  Core's `Vec2` is routing's `Point2`, and `Pt` is gone from the barrel.
  
  **Additions.** `oklchDegToHex` / `hexToOklchDeg` / `OklchDeg` in
  `@weasel-js/paint` — the degrees-and-hex form `@weasel-js/ui` and
  `@weasel-js/theme` had each built for themselves. `srgbFloatToOklab`, for
  callers holding 0..1 floats; feeding those to `srgbU8ToOklab` truncated where
  paint's own internal conversion rounds. `mat3.toAffine` / `mat3.fromAffine`
  name the repack between the GL layout and geom's.
  
  **Corrections.** `RECT_POSE_DESCRIPTOR` implements `getRotation`, so a pose it
  rotated no longer reports itself unrotated to `useResize` and to diagram's port
  placement. `ToolDef.capabilities` is documented as reaching
  `Tool.eligibility.capabilities`, which is where it actually goes — following
  the old text gave `undefined`, and `eligibleForMode` turns that into a tool
  that vanishes from every mode. `MultitouchEvent.centroid` is documented as
  canvas-local, which is what the dispatcher hands over. `drag.points` is a
  snapshot on `onEnd` rather than the dispatcher's live accumulator.
  
  `tsconfig.json` now typechecks `packages/routing`, `cursor`, `bidi` and
  `loupe`, which it had never included.
- Updated dependencies [1c695cb]
- Updated dependencies [24a2dae]
- Updated dependencies [564deb4]
- Updated dependencies [8ffd746]
- Updated dependencies [37e8105]
- Updated dependencies [6d79849]
- Updated dependencies [ad6c351]
  - @weasel-js/core@1.5.2
  - @weasel-js/geom@1.5.2

## 1.5.1

### Patch Changes

- 894a52c: A conic gradient now survives an SVG round-trip. SVG has no element for one, so it serializes as a `<wzl:conicGradient>` def in `urn:weasel-js:svg` — declared on the root only when a document holds a paint that needs it — and parses back to the same fill. Previously the fill was omitted from `<defs>` with a warning and the `url(#id)` reference dangled, so the shape vanished in every viewer, weasel's own included.
  
  Every reference to a paint SVG cannot express now carries SVG's paint fallback after it (`fill="url(#grad0) #ff0000"`), taken from the paint kind's `colorOf`, or `none` when it has none. A registered kind writing its own `toSvg` gets that envelope without doing anything. On import, a fallback beside a reference this package cannot resolve — Inkscape's mesh gradients, say — is read as a flat fill instead of being dropped with a warning.
- 626bace: A gradient now names the space its stops blend through. `interpolate` on any of
  the three gradient kinds takes `'rgb'` (the default, and what every other vector
  format means by a gradient), `'oklab'`, or `'oklch'` — which travels around the
  hue wheel, so red to blue stays saturated instead of passing through a muddy
  purple. Alpha is linear in every space.
  
  The blend is paid for once, in the 256-texel ramp the shader samples, so a
  perceptual gradient costs a batched frame nothing over an sRGB one. The space is
  part of the ramp atlas key: the same stops under two spaces take two rows.
  
  `sampleGradientStops` and `sampleResolvedStops` take the space as a third
  argument, `bindRamp` as an optional third, and `GradientEditor` grows an
  sRGB / OKLab / OKLCh switch (`spaceSwitch={false}` hides it). `@weasel-js/svg`
  writes `wzl:interpolate` on the gradient's own element and reads it back; a
  renderer that ignores it still paints the gradient, in sRGB.
- 86be3eb: A sixth paint kind: `mesh-gradient`, PDF's shading types 6 and 7. A mesh is a
  set of curved quadrilateral patches, each carrying a color at every corner, so
  its color field bends where the three gradients can only run straight. Twelve
  control points make a Coons patch and sixteen a tensor patch, which is the only
  difference between them.
  
  It is registered through `registerPaintKind` rather than built into the
  renderer, so every slot it uses is one a consumer's own kind can use. The paint
  is rasterized once into a 256-texel bake the shader samples — forward, the way
  every renderer that draws these works, because a paint has to answer "what color
  is this fragment" and inverting a bicubic per fragment does not. Corner colors
  blend through `interpolate`, as a gradient's stops do.
  
  `@weasel-js/svg` writes it as `<wzl:meshGradient>` with every patch's points in
  full — not SVG's abandoned `<meshgradient>`, whose implicit edge sharing gives a
  reader a way to be quietly wrong — and reads it back. A renderer that skips the
  def paints the fallback color beside the reference.
  
  `MeshEditor` in `@weasel-js/ui` edits the corner colors and the blend space, and
  `PaintInput` renders it: before this, a mesh in that control fell through to the
  color field, which wrote a solid back over it.
- b981856: Accept `{ px }` screen-pixel sizes for `fontSize` and `letterSpacing`
  
  `TextStyle.fontSize`, `TextStyle.letterSpacing` and their `StyledRun`
  counterparts now take `number | { px: number }`, the spelling `Stroke.width`
  and `MarkerRef.size` already had. A `{ px }` size holds its on-screen size as
  the view zooms, so a label no longer divides by the view scale at the call
  site.
  
  The unit is one type and one resolver now: `ScreenLength` and
  `resolveScreenLength` live in `@weasel-js/paint`, which both core and text
  already depend on, and `resolveStrokeWidth` delegates to it.
  
  Resolution happens at the entry to layout, not at draw time. A screen-pixel
  size changes the glyph advances and so the wrap points and the measured
  bounds, so `resolveTextStyle`, `resolveRuns`, `textPoseLayoutInput`,
  `layoutTextPose`, `measureTextBounds` and the three command builders
  (`textCommand`, `textCommandFromRuns`, `textCommandFromPose`) each take the
  view scale, defaulting to 1. `ResolvedTextStyle` and `ResolvedRun` keep plain
  world numbers, so everything downstream is unchanged.
  
  `createTextLayer` passes the mean of `view.scale.x` and `view.scale.y`, so
  non-scene text gets this with no consumer change. The `kit:text` node painter
  deliberately does not: it memoizes on `(data, pose)` to keep the renderer's
  layout cache hitting across frames, and keying that on the live camera would
  miss on every zoom frame.
  
  SVG serialization writes a `{ px }` size as that many user units — SVG user
  space has no camera — and the fit clamp on import leaves one alone, since a
  screen-pinned size is not the file's to scale.
- d2b8390: `serializeSvg` now reports through `onWarn` what the document cannot carry the way weasel draws it, where it used to drop it silently: a stroke aligned `inner` or `outer` (SVG has no stroke alignment, so it is written centered), text that wraps at its box width (SVG text does not wrap), and text aligned to the center or bottom of its box (SVG text has no box). Weasel reads the last two back from their `data-weasel-*` attributes; other viewers draw them unwrapped and top-aligned. Each message is reported once per call. `SvgStroke` gains `align` so a bridge from a kit `Stroke` can pass it through and have the loss reported. Additive.
  
  labkit's annotation export passes a mark's stroke alignment through, so it is reported too.
- 0923159: `SvgGroupNode` carries a `clip` outline. `serializeSvg` writes it as a
  `<clipPath>` def plus `clip-path="url(#…)"` on the `<g>`, and `parseSvg` reads
  one back, baking it into the same space the group's children land in — SVG
  applies a group's `transform` to its clip as well, and parse collapses that
  transform onto descendants.
  
  A `<clipPath>` is no longer an unsupported element. One holding several shapes
  still is: SVG unions them and a `Path` is a single outline, so it warns and
  clips nothing rather than clipping wrongly. So does `clipPathUnits="objectBoundingBox"`.
- 20bd67b: An `<image>`'s source rect and flip now survive SVG. `SvgImageNode` gains `source` (the part of the bitmap to draw, as fractions of its width and height) and `flipX` / `flipY`. With any of them set, the serializer writes a `<g data-weasel-image>` around a nested `<svg>` viewport at the box, whose `viewBox` is the source window over a unit-square `<image>`, with the flip as a mirror about that window's center. That is plain SVG 1.1, so every viewer crops and mirrors it the way weasel draws it, and `parseSvg` reads the group back as one image node. An image with neither still writes a plain `<image>`. Additive.
- 5fbec37: `parseSvg` now reads a document's own `<marker>` when a stroke references one the marker registry has no entry for, instead of warning and dropping it. The new `ParseResult.markers` holds a `MarkerEntry` for each: its geometry and paint, `refX` / `refY` as the anchor, the viewBox, `markerWidth` / `markerHeight` and `markerUnits` folded into the size, and `orient` as the orientation (`context-stroke` reads as the line's own paint). Keys are the marker's id plus a hash of what it draws, so two files with the same id never collide, and the strokes in `nodes` name those keys. Nothing draws them until they are registered; `unpackSvgFiles` registers them itself. A reference the document does not define still warns and is dropped.
  
  A marker def written on export now keeps its entry's solid fill and outline colors and a fixed `orient`, where it used to write every marker as `context-stroke` pointing `auto`. It writes `orient="auto-start-reverse"` rather than `auto`, because weasel turns every start marker around, and a start arrowhead in another viewer used to point back into its line.
- cba02cc: A text node's vertical alignment now survives an SVG round-trip. `SvgTextNode` gains `verticalAlign`, written as `data-weasel-vertical-align` beside `data-weasel-width` / `data-weasel-height` and read back by `parseSvg`; `svgNodesToKitDrafts` carries it onto the `kit:text` leaf's `data.verticalAlign`. Previously an export dropped it and a re-import came back top-aligned. Other SVG readers still draw the text at the top of its box, since SVG text has no box to align within. Additive.
- Updated dependencies [5769e02]
- Updated dependencies [f644eac]
- Updated dependencies [9becb93]
- Updated dependencies [b984947]
- Updated dependencies [7e9a230]
- Updated dependencies [72fde09]
- Updated dependencies [e9051ac]
- Updated dependencies [626bace]
- Updated dependencies [f4049be]
- Updated dependencies [432b143]
- Updated dependencies [4f9fd3b]
- Updated dependencies [91973a7]
- Updated dependencies [86be3eb]
- Updated dependencies [51372f1]
- Updated dependencies [2a63f31]
- Updated dependencies [66e0e10]
- Updated dependencies [8b79c20]
- Updated dependencies [b6a5eed]
- Updated dependencies [98ad39c]
- Updated dependencies [67f3867]
- Updated dependencies [f663199]
- Updated dependencies [a80e8db]
- Updated dependencies [a7519a1]
- Updated dependencies [187593e]
- Updated dependencies [08a3aec]
- Updated dependencies [d963d14]
- Updated dependencies [edb825a]
- Updated dependencies [229a16a]
- Updated dependencies [f9feecc]
- Updated dependencies [b981856]
- Updated dependencies [0662a2d]
- Updated dependencies [c0fa540]
- Updated dependencies [21ce23e]
- Updated dependencies [ff17dd7]
- Updated dependencies [f2b8d57]
- Updated dependencies [29f6ed0]
- Updated dependencies [fb6d8e5]
- Updated dependencies [ca7c737]
  - @weasel-js/core@1.5.1
  - @weasel-js/geom@1.5.1

## 1.5.0

### Patch Changes

- 90f0bd8: Every 2D affine inversion now uses `@weasel-js/geom`'s `invert` and its singularity rule, which judges the determinant against the matrix's own scale.
  
  - SVG import now keeps a transform under a uniformly tiny parent scale, such as `scale(0.0000001)`. It used to call that parent singular and bake the child's rotation into the wrong space. A parent that really is singular now drops the child's transform with a warning, and so does a large parent whose determinant is only rounding. `@weasel-js/svg` now depends on `@weasel-js/geom`.
  - A gradient or pattern measured in `units: 'local'` or `'world'` now draws nothing when that space has no inverse, for example under a group that scales an axis to zero. It used to draw as if untransformed. `mat3.invert` returns `null` for such a matrix instead of the identity, and `PaintBindContext.spaceInverse` now returns `Mat3 | null`, so a registered paint kind should return `null` from `bind` when it gets `null`. Both are type-level breaking changes.
  - In the custom-shader vertex prelude, `v_world` now reads the world origin when the view has no inverse, instead of a scaled mapping that looked plausible and was wrong.
  - `useNodeOverlayFrame`'s `toLocal` now keeps the last mapping that had an inverse while a live view flattens an axis. It used to hand the overlay point back unchanged.
- 2adc840: `<text>` `x` now means what the SVG spec says it means: the `text-anchor`
  point. The serializer used to write the box's left edge beside
  `text-anchor="middle"` or `"end"`, so every other SVG reader drew centered text
  centered on that edge and right-aligned text ending at it. It now writes the
  box's center for `middle` and its right edge for `end` (the left edge for
  `start`), resolving `direction="rtl"` the same way the anchor itself does, and
  the parser converts the anchor point back to the box's left edge.
  
  **SVGs written by earlier versions import shifted.** Centered text in one of
  those files now lands half its box width to the left of where it was saved, and
  right-aligned text a whole box width to the left. Left-aligned text is
  unaffected. There is no detection of older files.
  
  **External SVG text now imports with a measured width.** A `<text>` with no
  `data-weasel-width` used to get a 99999-wide box; now that `kit:text` aligns
  within its box, centered or right-aligned imported text landed about 50000 or
  100000 units right of where the file drew it. The width now comes from the
  kit's text layout with the registered fonts, falling back to an estimate from
  the font size when no registered font can measure the text, and the box is
  placed so the text's anchor lands where the file put it.
  
  **`UNBOUNDED_TEXT_WIDTH` is removed** from the package's exports. The parser no
  longer produces it, so nothing has a sentinel left to check for.
- deb9e79: Text wraps only where its style says so, and everything that lays a text node
  out now agrees. `TextStyle.wrap` (default `false`) breaks lines between words
  at the pose width; without it a line runs as long as its text and the width
  only resolves `align`.
  
  Before this, `kit:text` never wrapped while `createTextLayer`, `textLineBoxes`,
  `caretIndexAt`, `fitTextPose` and the edit overlay all wrapped at the pose
  width. Opening an edit on a `kit:text` line longer than its box reflowed it,
  and a double-click could put the caret on a line the canvas never drew.
  
  **Breaking:**
  
  - `createTextLayer` and `fitTextPose` (`axis: 'height'`) no longer wrap unless
    the style sets `wrap: true`. Add it to text that should keep wrapping.
  - `TextLineBoxesOpts.maxWidth` and `caretIndexAt`'s `opts` argument are gone,
    along with the `CaretIndexAtOpts` type. Both read `style.wrap`.
  - The edit overlay is `white-space: pre` for unwrapped text, sized to its
    content, and never breaks inside a word in either mode.
  
  New: `layoutTextPose` and `textPoseLayoutInput` in `@weasel-js/text`, and
  `textCommandFromPose` in `@weasel-js/core`, which `kit:text` and
  `createTextLayer` both emit. `textLineBoxes` and `caretIndexAt` now resolve
  `align: 'start' | 'end'` against `direction` as the painters do, and
  `useSceneTextEdit` maps a double-click through the node's `verticalAlign`
  (`getVerticalAlign` for custom data), which it used to ignore. SVG export
  writes `data-weasel-wrap="true"` and import reads it back.
- Updated dependencies [9190fc9]
- Updated dependencies [a2feeb0]
- Updated dependencies [3ecc1be]
- Updated dependencies [dd48085]
- Updated dependencies [efaf707]
- Updated dependencies [7586835]
- Updated dependencies [6385c68]
- Updated dependencies [2f1ddd0]
- Updated dependencies [ea285a2]
- Updated dependencies [c758b4d]
- Updated dependencies [a41a83a]
- Updated dependencies [794b4ff]
- Updated dependencies [b65f4df]
- Updated dependencies [aa45d32]
- Updated dependencies [90f0bd8]
- Updated dependencies [b5b8b69]
- Updated dependencies [b2f2d45]
- Updated dependencies [6f5ff46]
- Updated dependencies [edd5b39]
- Updated dependencies [2e2041b]
- Updated dependencies [65806bc]
- Updated dependencies [a614be4]
- Updated dependencies [ef60ff6]
- Updated dependencies [269d432]
- Updated dependencies [486f631]
- Updated dependencies [0f374d8]
- Updated dependencies [d25a09d]
- Updated dependencies [deb9e79]
- Updated dependencies [830cf7e]
- Updated dependencies [50d2881]
- Updated dependencies [a5f738a]
- Updated dependencies [ab90aa7]
  - @weasel-js/core@1.5.0
  - @weasel-js/geom@1.5.0

## 1.4.4

### Patch Changes

- acaa71d: A `{ px }` stroke width survives SVG export as `vector-effect="non-scaling-stroke"`.
  
  `{ px }` means "this thickness once rendered, whatever the view is doing".
  Serializing wrote its number as a plain `stroke-width`, which is a world-unit
  length — so a hairline exported from a zoomed-out view came back a slab, and a
  document had no way to say what the kit's own type says. SVG has the attribute
  for exactly this, and it needs no accumulated transform scale to resolve
  against.
  
  `SvgStroke.width` is now `number | { px: number }`, matching `Stroke.width`.
  Parsing reads `vector-effect="non-scaling-stroke"` off the element rather than
  the cascade, because SVG does not inherit it — a `<g>` carrying it does not
  hand it to its children.
- 4d48493: An unpacked `<text>` keeps its color.
  
  `svgNodesToKitDrafts` built a text leaf as `{ text, style }` and left `fill`,
  `stroke` and `runs` on the floor, so importing an SVG as native scene nodes
  dropped every glyph to the painter's default black and flattened per-`<tspan>`
  styling the parser had already read. All three now reach the leaf.
  
  A `userSpaceOnUse` gradient on a text node — or on one of its runs — is rebased
  onto the leaf's own box, the way a path's already was, so it survives the
  fit-clamp and the drop-point placement. A run carrying an absolute `fontSize`
  takes the fit-clamp scale alongside the node's.
- Updated dependencies [9ce6f00]
- Updated dependencies [6f876a7]
- Updated dependencies [ed400a3]
- Updated dependencies [fc00dae]
- Updated dependencies [730da55]
- Updated dependencies [60ba9d9]
- Updated dependencies [5732951]
- Updated dependencies [2ff4824]
- Updated dependencies [3d89141]
- Updated dependencies [4a128c4]
- Updated dependencies [aee9d92]
- Updated dependencies [c067221]
- Updated dependencies [26d40bf]
- Updated dependencies [b8d2940]
- Updated dependencies [b5e2cd9]
- Updated dependencies [89276ee]
- Updated dependencies [36950d8]
- Updated dependencies [4f8c6b2]
- Updated dependencies [1240956]
  - @weasel-js/core@1.4.4

## 1.4.3

### Patch Changes

- fc16cac: `Stroke.paint` is optional, and a stroke without one paints nothing everywhere
  rather than throwing.
  
  Such a stroke is real: a property panel that writes one field onto a node with
  no stroke — a width, a cap — materializes a whole stroke around it, and
  documents written before that was fixed still hold them. The painters already
  read one as no stroke. Every other reader dereferenced `paint` unguarded, so a
  document holding one threw on SVG export, on copy, and out of any consumer
  painter or overlay whose command reached the renderer directly.
  
  The type says so now, which is what stops the next reader from assuming
  otherwise. What each one does with an unpainted stroke:
  
  - The renderer skips the stroke pass and paints the fill.
  - The SVG serializer emits no `stroke` attributes at all, the way it already
    does for an absent or zero-width stroke.
  - Text layout keys it as no stroke, so an unpainted run groups with unstroked
    ones instead of splitting a draw call, and does not get pulled onto the
    outline tier to stroke nothing.
  - `setStrokeOpacity` seeds the default stroke color to have something to set an
    opacity on, keeping the width and joins already there.
- 995fde2: A text node's `data.fill: null` is now an explicit no-fill, so stroked-but-
  unfilled text — outline-only display type — renders as such.
  
  Every other node kind already read `null` that way. Text resolved it back to the
  default black, because a `ResolvedRun` had to name a concrete `FillStyle` and
  nothing downstream could skip the fill pass. `ResolvedRun.fill`,
  `ResolvedTextStyle.fill` and `LaidOutGroup.fill` are now `FillStyle | null`, and
  `TextPaint.fill: null` carries through to all three. Absent still means the
  default black.
  
  An unfilled run paints through its stroke alone, which only the outline tier can
  lay down, so layout emits no atlas quads for one and the renderer skips the
  glyph-fill mesh — an unfilled, unstroked run emits nothing at all, not even its
  outline geometry. Underline, strikethrough and overline follow the fill: a rule
  is a solid rect with no stroked counterpart, so an unfilled run draws none.
  Nothing changes for text that has a fill.
  
  Picking deliberately does not follow. `kit:text` still reports `filled: true`
  for `fill: null`, because a text node's silhouette is its line boxes rather than
  its glyph ink — reporting it unfilled would leave a word grabbable within a
  stroke width of a box edge and nowhere near the letters.
  
  `@weasel-js/svg` reads and writes SVG's own spelling of this: `<text
  fill="none">` parses to `fill: null` instead of being dropped as absent, and a
  text node with `fill: null` serializes as `fill="none"` rather than as SVG's
  default black. `SvgTextNode.fill` widens to `FillStyle | null`.
  
  The "Text outlines" demo has a Fill checkbox alongside its Stroke one; the two
  off together is a node with no glyph paint at all.
- Updated dependencies [2de5a37]
- Updated dependencies [10e1ab6]
- Updated dependencies [eb0d6ce]
- Updated dependencies [75969f6]
- Updated dependencies [0d40f94]
- Updated dependencies [713f98a]
- Updated dependencies [85f4a21]
- Updated dependencies [4bb0341]
- Updated dependencies [e0d5580]
- Updated dependencies [edf99d5]
- Updated dependencies [2723cc7]
- Updated dependencies [0ca0aca]
- Updated dependencies [3583ca3]
- Updated dependencies [fc16cac]
- Updated dependencies [6d4bbeb]
- Updated dependencies [995fde2]
- Updated dependencies [6e4fb4d]
- Updated dependencies [b0fba6a]
  - @weasel-js/core@1.4.3

## 1.4.2

### Patch Changes

- Updated dependencies [bfb0595]
- Updated dependencies [3b07b13]
- Updated dependencies [8e9eb1d]
  - @weasel-js/core@1.4.2

## 1.4.1

### Patch Changes

- Updated dependencies [dcef92c]
- Updated dependencies [73039aa]
- Updated dependencies [b91a8dd]
- Updated dependencies [caad52f]
- Updated dependencies [0b0f13f]
- Updated dependencies [00af9ac]
- Updated dependencies [9b9224c]
  - @weasel-js/core@1.4.1

## 1.4.0

### Patch Changes

- 1b9575f: Keep a `baseline-shift` named on `<text>` itself.
  
  SVG allows `baseline-shift` on a `<text>` element and inherits it to the
  content, but weasel only read it off `<tspan>` children — so
  `<text baseline-shift="super">hi</text>` imported with the shift silently
  dropped. Bare text now carries the shift its `<text>` names, and a `<tspan>`
  naming its own still wins.
  
  It is the only run-level key with no node-level counterpart to be read into,
  which is why it alone went missing.
- Updated dependencies [eb16573]
- Updated dependencies [6650d67]
- Updated dependencies [04ea2e8]
- Updated dependencies [b656ebf]
- Updated dependencies [1214ff5]
- Updated dependencies [5295c34]
- Updated dependencies [2fbf611]
- Updated dependencies [36b6ee7]
- Updated dependencies [7a0c568]
- Updated dependencies [a7fa697]
- Updated dependencies [2272682]
- Updated dependencies [503b56d]
- Updated dependencies [ac2deea]
- Updated dependencies [23ffb2f]
- Updated dependencies [016851c]
- Updated dependencies [c9dd37f]
- Updated dependencies [9a000ea]
- Updated dependencies [016851c]
- Updated dependencies [8ddec11]
- Updated dependencies [28894b9]
- Updated dependencies [c4ccd0a]
  - @weasel-js/core@1.4.0

## 1.3.0

### Patch Changes

- 52c7b2a: Depend on `font` and `core` as exact peers
  
  `@weasel-js/font` and `@weasel-js/core` keep registries that consumer code
  writes into — registered faces and glyph-ready subscribers in one, content
  handlers and paint kinds and shape painters in the other. Two physical copies
  in a tree are two registries, so a face registered into one while layout
  resolves against the other lays out nothing and the canvas is blank.
  
  Exact sibling pins are what produced the duplicate: a consumer mixing two
  weasel releases left npm no choice but to nest a second copy, silently. As
  peers, the same mix is an `ERESOLVE` at install time. `font` is now a peer of
  `core`, `hud` and `text`; `core` is now a peer of `svg`, joining `d3`, `hud`
  and `ui`, whose `>=` ranges tighten to exact so no version mix resolves by
  accident.
  
  **This can break an install that currently succeeds.** Anyone resolving a
  mixed set of weasel versions by luck now gets an install error instead of a
  blank canvas. That is the point, but it is a break.
  
  `labkit` deliberately keeps `core` as an ordinary dependency: its build aliases
  every core entry point to core's built files and inlines them, so it never
  resolves core at the consumer and has nothing to peer. The flip side is that
  labkit ships its own copy of core's registries, so a consumer using both still
  has two — this change does not address that.
- 2ea772f: The canvas and the gradient editor now sample one gradient
  
  `buildGradientRamp` carried its own interpolation beside
  `sampleGradientStops`, and the two disagreed three ways: the ramp had no guard
  at either end and extrapolated past the first and last stop, the two picked
  opposite sides of a coincident pair, and they parsed color differently — a stop
  written as a CSS named color rendered on the canvas and threw in the editor.
  
  `sampleGradientStops` keeps its semantics and is now the only implementation.
  `resolveGradientStops` sorts and parses the list once; `sampleResolvedStops`
  returns the color at `t`. The ramp cache builds its texels through those, so
  there is no interpolation math left in the renderer.
  
  Two behavior changes worth naming. `resolveColor` is the surviving parser, so
  gradient stops accept named and functional colors everywhere — but no longer
  hex without a leading `#`, which only the editor path had tolerated and the
  canvas never accepted. And `sampleGradientStops` returns normalized hex at the
  endpoints instead of echoing the raw stop string, so `'red'` comes back as
  `'#ff0000'`.
  
  **SVG export:** a conic gradient left the exporter as a dangling `url(#…)` —
  the element already carried the reference, the built-in serializer returned
  nothing, and the registry's `toSvg` slot has no in-repo implementation, so the
  shape disappeared in a browser with no warning at all. Serialization now falls
  through to the same warning the pattern path already emits when nothing can
  produce a paint server. A consumer that registers a `toSvg` for
  `conic-gradient` still serializes and gets no warning.
- 50bc909: `FillStyle` is open: register a sixth paint kind and it renders, converts
  frames and serializes.
  
  `registerPaintKind(entry)` returns a disposer and `_resetPaintKindsForTests`
  re-seeds the five built-ins, matching the kit's other module-global
  registries. An entry carries the editor's slots (`label`, `seed`, `colorOf`,
  `Editor`), a render slot, both frame-conversion directions, and an SVG
  `<defs>` slot. `listPaintKinds()` enumerates them, and `asPaint` types a
  consumer's own paint as a `FillStyle` — the union itself stays closed, because
  opening its discriminant would widen every built-in member.
  
  Three defects fall out of the same change, each of which a sixth kind hit
  immediately. The renderer's fill dispatch fell off the end of its switch into
  an unguarded cast to the gradient union, so an unknown kind read `stops` off a
  paint with none and threw mid-frame. `fillInPoseFrame` and its inverse returned
  an unknown kind untouched, leaving it painting in screen space on a node that
  moves. `<defs>` emitted nothing for a kind `gradientXml` did not know while
  still writing the `url(#id)` that referenced it.
  
  Registering a kind now bumps the node memo generation, so a node painted
  before the registration repaints rather than holding the frame it resolved
  when the kind was unknown.
- 6a06f6d: Node paint is an object: `data.fill` is a `FillStyle`, `data.stroke` a `Stroke`
  
  Each concept now has exactly one shape. `data.fill` holds a `FillStyle`,
  `data.stroke` a whole `Stroke`, and `null` on either is an explicit "no paint"
  where `undefined` takes the painter's fallback. Two new authoring helpers keep
  hand-written node data short:
  
  ```ts
  data: { path, fill: solid('#7fb069'), stroke: strokeOf('#1c1c1c', 2) }
  ```
  
  **Breaking, with no compatibility path.** A document written against the old
  shapes renders wrong rather than failing, which is accepted:
  
  - `NodeFill = string | FillStyle` and `NodeStroke = string | Stroke` are gone,
    and so are the string branches of `resolveNodeFill` / `resolveNodeStroke`.
    A node holding `fill: '#f00'` now paints the default grey.
  - `data.strokeWidth` is deleted. A stroke's width is `Stroke.width`.
  - `data.color` — the legacy alias `kit:path` and the rect fallback read — is
    deleted. The fallback painter reads `data.fill` like everything else.
  - `fill: 'none'` is now `fill: null`; `stroke: 'none'` is `stroke: null`.
  - `NodeInkResult` is gone: a painter's `ink` returns `NodeInk` and nothing
    else. A painter returning `{ filled, strokeWidth }` no longer type-checks
    and its reach is read as zero.
  - `@weasel-js/ui` drops `isStrokeObject`, which existed only to discriminate
    the union; `strokeColorOf` and `strokeWithColor` lose their string branches.
  - `@weasel-js/svg`'s `strokeDataFromSvg` returns `Stroke | undefined` instead
    of a `{ stroke, strokeWidth }` pair, and stops flattening a plain solid
    stroke into a color. SVG's `fill="none"` imports as `fill: null`.
  
  **A paint's alpha lives in `opacity`, one slot for every paint kind.** That is
  the only slot a gradient or a pattern has, so it is the slot all of them use,
  and the renderer multiplies a hex alpha by it — the two would fight if both
  carried the value. `solid()` therefore moves an alpha channel out of the hex:
  `solid('#ff000080')` is `{ color: '#ff0000', opacity: 0.502 }`.
  
  The four setter actions follow: `setFillOpacity` / `setStrokeOpacity` write
  `opacity` rather than splicing hex, so they now work on a gradient fill, which
  they used to leave untouched. `setFill` / `setStroke` given a `color` recolor
  the node's existing paint through the new `paintWithColor`, keeping its opacity
  unless the picked color states an alpha of its own — and `setStroke` keeps the
  stroke's width, cap, join and dash instead of replacing the whole value.
  
  New exports: `solid`, `strokeOf`, `paintAlpha`, `paintWithAlpha`,
  `paintWithColor`, `DEFAULT_SHAPE_FILL`.
  
  `defaultNodeProperties` moves `data.fill` from a `color` leaf to a `paint` one
  — a color control pointed at a `FillStyle` reads `undefined` off a gradient and
  writes a bare string over it — and the `data.stroke` object leaf drops its
  `fromScalar`, which had nothing left to lift.
- 94f2446: Add stroke markers — arrowheads and other line terminators as stroke style.
  
  `markerStart` / `markerMid` / `markerEnd` on `Stroke` take a key resolved
  through a new registry (`registerMarker`), shipping eight built-in shapes.
  Unlike SVG, the stroke stops short of a filled head rather than running under
  it to the tip; the distance is declared per marker, so an open V still reaches
  the vertex. Round-trips through `@weasel-js/svg` as `marker-*` attributes plus
  `<marker>` defs.
- 2b2d971: Keep a stroke's dash, cap, join and gradient paint through SVG import
  
  `unpack` lowered every stroke to a color string plus a width, because that was
  all `data.stroke` could hold — a gradient stroke became `#888888` with a
  warning, and dashes, caps, joins and miter limits were dropped silently. Now
  that `data.stroke` is `NodeStroke = string | Stroke`, the whole `SvgStroke`
  comes through.
  
  A plain solid stroke still arrives as the color-string pair every consumer
  already reads. Anything the pair cannot express — a gradient paint, a dash, a
  cap, a join, a miter limit, a `stroke-opacity` — arrives as the object form,
  with the paint normalized to the leaf's own box exactly as a gradient fill is,
  so a `userSpaceOnUse` gradient survives the fit-clamp and the drop placement.
  
  `strokeDataFromSvg` is exported, so a second importer lowering SVG onto kit
  nodes doesn't have to re-derive which form to write.
- 00c5203: Round-trip overline, superscript and relative run sizes
  
  `<tspan>` now carries the four run fields added alongside superscript support,
  in SVG's own vocabulary rather than a weasel-specific one: `text-decoration`
  gains the `overline` token it previously parsed and dropped, `script` becomes
  `baseline-shift="super"` / `"sub"`, a raw `baselineShift` becomes a
  `baseline-shift` percentage, and `fontScale` becomes a percentage `font-size`.
  Both percentages resolve against the parent in SVG, which is the unit the run
  fields are already in.
  
  One case normalizes rather than round-tripping exactly. `baseline-shift="super"`
  carries the preset's *size* as well as its rise, so a run that overrode only
  the rise has no keyword left to say the size with; it serializes as the two
  primitives the preset stood for and parses back that way. Same rendering,
  different fields — without it the superscript came back full-size at a raised
  baseline.
- c1b8511: **Breaking:** paint leaves `TextStyle`. A text node's color and outline are
  `data.fill` and `data.stroke` — the same two leaves every other node kind
  paints from — and `TextStyle` holds typography only. `TextStyle.fill` and
  `TextStyle.stroke` are gone, with no compatibility read: a document that put
  its color in `style.fill` now renders in the default black rather than
  erroring, so check documents that predate this.
  
  This fixes a real asymmetry rather than only moving fields. `data.stroke`
  already reached text through a fold in the painter, but `data.fill` did not:
  picking a fill color with a text node selected wrote a field nothing read, so
  the canvas did not change. `setFill`, `setFillOpacity`, the opacity scrub and
  the Appearance leaf now all mean the same thing on text as on a rect. The
  duplicate `data.style.fill` control is gone from the text schema with them.
  
  `resolveTextStyle(style, paint)` takes the node's paint as a second argument
  and is what derives the caret and selection colors, so the edit overlay
  matches the glyphs it sits on; `useTextEdit` gained a `getPaint` option for
  the same reason, defaulted by `useSceneTextEdit` from `data.fill` /
  `data.stroke`. `TextPose` gained `fill` / `stroke`, so text drawn through
  `createTextLayer` is painted rather than black. `SvgTextNode` gained the same
  two, and SVG import and export carry text paint there instead of inside the
  style. `StyledRun.fill` and `.stroke` are unchanged and still override the
  node's per range — which is also where a caller with no node at all, a HUD
  widget or a debug overlay, now states its color.
  
  `textCommandFromRuns` is exported from the package root.
- c2ffa49: Alignment can resolve against reading direction
  
  `align` gains `start` and `end` alongside `left` / `center` / `right`, and
  `TextStyle` gains `direction: 'ltr' | 'rtl'`. The split is CSS `text-align`'s:
  the relative pair resolves against the direction, the absolute pair ignores it.
  `resolveAlign(align, direction)` collapses one to the other and is exported for
  consumers that need an edge rather than an intent.
  
  Direction is an input, not something this package discovers. `@weasel-js/text`
  has no DOM, so a consumer that reads `getComputedStyle(box).direction` passes
  what it found; nothing here sniffs an environment.
  
  Defaults are unchanged — `align: 'left'`, `direction: 'ltr'` — so no existing
  layout moves. Making `start` the default alignment is a separate call.
  
  `@weasel-js/svg` carries the direction through: `direction` joins the
  inheritable presentation properties, and `text-anchor` is now written and read
  against it. Two things were wrong before and are worth naming, because both
  rendered plausible output:
  
  - `align: 'start'` serialized to `text-anchor="end"` — the opposite edge — via
    a mapping that assumed three values and read the fourth as its `else`.
  - SVG's initial `text-anchor` is `start`, which under `direction="rtl"` is the
    right edge, while this model's default `align` is `left`. They agree under
    `ltr` and only there, so an RTL document with no explicit anchor imported as
    left-aligned.
  
  This is alignment and round-tripping only. Layout still walks code points in
  logical order with the pen always increasing: there is no bidi reordering and
  no shaping, so a Hebrew or Arabic string aligns to the correct edge and still
  renders in logical order, and Arabic still renders unjoined.
- Updated dependencies [52c7b2a]
- Updated dependencies [3386d64]
- Updated dependencies [ffafb7d]
- Updated dependencies [ba8b139]
- Updated dependencies [3fb3a46]
- Updated dependencies [67bcb05]
- Updated dependencies [47cbb08]
- Updated dependencies [f43e9c2]
- Updated dependencies [bb27e83]
- Updated dependencies [6a33c3f]
- Updated dependencies [c24e7de]
- Updated dependencies [ce82f4a]
- Updated dependencies [be697dc]
- Updated dependencies [e909a3b]
- Updated dependencies [26bbdcf]
- Updated dependencies [546f67d]
- Updated dependencies [3fb3a46]
- Updated dependencies [ccd51cc]
- Updated dependencies [3fb3a46]
- Updated dependencies [d9f110e]
- Updated dependencies [0dd35a1]
- Updated dependencies [1a0bea3]
- Updated dependencies [9d95836]
- Updated dependencies [62a3c46]
- Updated dependencies [5f6c28e]
- Updated dependencies [3cd1ee8]
- Updated dependencies [2ea772f]
- Updated dependencies [f77bd95]
- Updated dependencies [2ea772f]
- Updated dependencies [aba8d91]
- Updated dependencies [2ea772f]
- Updated dependencies [3386d64]
- Updated dependencies [68d2651]
- Updated dependencies [3386d64]
- Updated dependencies [c6c499d]
- Updated dependencies [4f1ef0b]
- Updated dependencies [0114abf]
- Updated dependencies [50bc909]
- Updated dependencies [6a06f6d]
- Updated dependencies [a37ee0b]
- Updated dependencies [611b30e]
- Updated dependencies [9ad8cb2]
- Updated dependencies [c1b8511]
- Updated dependencies [d793d3c]
- Updated dependencies [3386d64]
- Updated dependencies [ce2b5c7]
- Updated dependencies [2ea772f]
- Updated dependencies [3fb3a46]
- Updated dependencies [84db1f6]
- Updated dependencies [3386d64]
- Updated dependencies [7a746df]
- Updated dependencies [4f19274]
- Updated dependencies [94f2446]
- Updated dependencies [07fd2de]
- Updated dependencies [81213fc]
- Updated dependencies [2f225d7]
- Updated dependencies [68069dc]
- Updated dependencies [5d0ff9c]
- Updated dependencies [c1b8511]
- Updated dependencies [546f67d]
- Updated dependencies [c2ffa49]
- Updated dependencies [4c097ef]
- Updated dependencies [2b86e00]
- Updated dependencies [d933a89]
- Updated dependencies [bca99e3]
- Updated dependencies [5923c8b]
- Updated dependencies [2ea772f]
- Updated dependencies [2ea772f]
- Updated dependencies [3fb3a46]
  - @weasel-js/core@1.3.0

## 1.2.0

### Patch Changes

- Updated dependencies [53016f7]
- Updated dependencies [e25e77b]
- Updated dependencies [8e00c13]
- Updated dependencies [c91e186]
- Updated dependencies [cada4da]
- Updated dependencies [889b1d0]
- Updated dependencies [9e6927a]
- Updated dependencies [eafe4be]
- Updated dependencies [ae84ca1]
- Updated dependencies [0514a37]
- Updated dependencies [daa5ce6]
- Updated dependencies [144e70a]
- Updated dependencies [2627cde]
- Updated dependencies [8b583b4]
- Updated dependencies [e61d3e3]
- Updated dependencies [f0cc29c]
- Updated dependencies [438970b]
- Updated dependencies [f2ba2ab]
- Updated dependencies [4ac9273]
- Updated dependencies [8570a23]
- Updated dependencies [7c202d2]
- Updated dependencies [c7b4705]
- Updated dependencies [6a5c047]
- Updated dependencies [49e450c]
- Updated dependencies [6031085]
- Updated dependencies [ccaaecd]
- Updated dependencies [ec0eb08]
- Updated dependencies [726f85e]
- Updated dependencies [601aa6b]
- Updated dependencies [9607185]
- Updated dependencies [58f43e7]
- Updated dependencies [2e22d99]
  - @weasel-js/core@1.2.0

## 1.1.0

### Patch Changes

- Updated dependencies [27dd91b]
- Updated dependencies [0763205]
- Updated dependencies [b65aadd]
- Updated dependencies [0c13967]
- Updated dependencies [83ba8b0]
  - @weasel-js/core@1.1.0

## 1.0.4

### Patch Changes

- d36953e: SVG import and export lose less on the way through, and installed fonts pick
  one face per variant slot.

  Paint servers are now found wherever they are declared, not just as direct
  children of `<defs>`, and a gradient that inherits another's stops or geometry
  through `href` / `xlink:href` resolves instead of coming back empty.
  Percentages are read as ratios, so `x2="100%"` no longer means 100 bounds
  units, and `gradientTransform` warns rather than silently painting elsewhere.

  Three fidelity bugs in the round trip itself. A leaf's own `transform` was
  decomposed against bounds that had already been through the inherited matrix,
  so a rotation inside a translated `<g>` lost its rotation and moved. Any
  stroke carrying `stroke-opacity` re-serialized with the attribute written
  twice, which is not well-formed XML. And the computed `viewBox` was taken from
  unrotated, untransformed geometry, cropping rotated content out of the export.

  `<text>` now follows SVG's whitespace rules, so importing a pretty-printed
  file no longer drags the source indentation into the document text; weasel's
  own `<text>` carries `xml:space="preserve"` to keep real line breaks. A nested
  `<svg x= y=>` places its children at that origin.

  In the shared `d=` grammar, exponent coordinates (`M1e2 1e2`) no longer read
  the `e` as a command, and arc flags written without separators
  (`A5 5 0 0110 0`) no longer drop the arc.

  `enableLocalFontOutlines` picks the least-qualified face when several installed
  faces reduce to one (weight, style) slot, so "Helvetica Neue Condensed Bold"
  stops displacing "Helvetica Neue Bold" depending on query order.

  **Exported SVG bytes change**: `<text>` gains `xml:space="preserve"`, a stroke
  writes `stroke-opacity` once, and a document containing rotated or
  group-transformed content gets a larger computed `viewBox`.

- Updated dependencies [da7c150]
- Updated dependencies [f7df982]
- Updated dependencies [85be764]
- Updated dependencies [a3db906]
- Updated dependencies [12303bc]
- Updated dependencies [d36953e]
  - @weasel-js/core@1.0.4

## 1.0.3

### Patch Changes

- 514c34a: Document every public export at its definition site

  A JSDoc string now sits on each symbol reachable through a package's published
  entry points, in every package except `@weasel-js/ui`. Documentation only — no
  export was added, removed, renamed or reordered, and no behavior changed.

  `npm run audit:jsdoc` enumerates the public exports and reports which lack a
  docstring, so the claim can be re-derived rather than trusted.

- Updated dependencies [5d25a40]
- Updated dependencies [f7077f6]
- Updated dependencies [514c34a]
  - @weasel-js/core@1.0.3

## 1.0.2

### Patch Changes

- 75ba7b1: Three fixes found by re-checking backlog entries against the code.

  SVG gradients survive a round trip. The parser now reads `gradientUnits`
  (`objectBoundingBox` → `units: 'bounds'`, `userSpaceOnUse` → `'world'`) and the
  serializer writes back whichever the paint declares, instead of hardcoding
  `userSpaceOnUse` on the way out — which had been reading a box-relative
  gradient's `0..1` geometry as page coordinates, i.e. a gradient the size of a
  pixel.

  `unpackSvgFiles` keeps gradient fills instead of flattening them to a solid.
  The reason recorded for the flattening — that the `kit:path` painter has no
  gradient slot — had not been true for some time; `NodeFill` is
  `string | FillStyle`, now exported. A `userSpaceOnUse` gradient is normalized
  against the leaf's own box on the way in, so it survives the fit-clamp and
  drop-point placement that move the geometry out from under it. Gradient
  _strokes_ still flatten: `data.stroke` genuinely is a color string.

  `extractUniformNames` skips precision and interpolation qualifiers. `uniform
highp float u_t;` — the common spelling in hand-written GLSL — matched nothing
  at all, so the uniform got no location and every write to it was dropped in
  silence. Comma-separated declarator lists (`uniform float a, b;`) read too.

  Also adds `tests/visual/text-decoration.spec.ts`, a baseline-free assertion
  that underline and strikethrough sit `0.40 em` apart and span only their own
  runs. It measures the gap between two gap-free horizontal ink runs, which is
  something `text.spec.ts`'s 5% diff tolerance cannot see move.

- 7decec1: Four more backlog fixes.

  `@weasel-js/svg` reads and writes `<image>`. A new `SvgImageNode` holds the
  `href` verbatim — an external URL or a `data:` URI, with `xlink:href` accepted
  on the way in — plus a box that inherited transforms collapse onto and an
  element-local rotation. `unpackSvgFiles` maps it onto the `kit:image` painter's
  `data.image.src`, so a dropped SVG carrying raster content now keeps it instead
  of dropping the element on parse. `preserveAspectRatio` is not modeled: the box
  is taken literally and written back as `none`, and a non-`none` source warns.

  `pickTopMostHit` resolves sibling z-order. An adapter can supply `getZIndex(id)`
  or `compareZ(a, b)`; both compose with the existing parent/child collapse rather
  than replacing it, so a child still beats its own ancestor whatever z the two
  report. Without either, the hit list's own order decides, as before.

  `useSceneTextEdit` supplies `setStyle`. Clearing a style flag that the _node_
  sets is the one edit the additive run algebra can't express, and `useTextEdit`
  declines it without a writer — so every scene-wired consumer silently refused
  that toggle. Override the projection with `setStyle(data, style)` for a
  non-default data shape.

  The slops debug overlay draws handle halos at the real hit radius. Affordance
  regions moved to screen-pixel radii, but this layer still scaled its circles by
  the view, so at 4x zoom it drew a 32px halo over an 8px target — the one thing
  a hit-test overlay must not do. Anchor slops now read the anchor radius rather
  than the handle radius.

- 24daa08: Five unrelated backlog fixes.

  The specificity tuple's `phase` dimension is graded rather than binary: an
  atom scores 2 when both its channel and its lifecycle state are concrete, 1
  when one axis is wildcarded, and 0 for `*:*`, which matches everything an
  undeclared phase would have matched. An atom list takes the minimum, since
  `matchPhase` is a union. No existing binding reorders — the four ambient
  actions hold at 1, and the polygon and star tools' `phase: 'engaged'` wheel
  bindings rise to 2, widening a gap they already won.

  The loupe's pixel mode no longer drops the end of a fast drag: a readback
  requested while `createImageBitmap` is in flight is remembered and re-run when
  that one settles, instead of being discarded.

  SVG unpack applies the fit-clamp to text on both axes. `fontSize` now scales
  with the file, and a text node's box width is estimated from its longest line
  instead of inheriting the parser's unbounded-width wrap sentinel — which,
  folded into the union AABB, had been clamping any external SVG containing
  text down to a speck. That sentinel is now the exported `UNBOUNDED_TEXT_WIDTH`
  rather than a bare `99999`, so a consumer reading `SvgTextNode.width` can tell
  a measurement from a placeholder.

  The debug overlay takes per-feature line widths and dashes through
  `DebugConfig.strokes`, alongside the colors `DebugConfig.theme` already
  carried. Defaults are unchanged.

  A `.dfont` face declines the outline tier by name. Datafork TrueType holds its
  sfnt tables inside a Macintosh resource map, which is still not unpacked, but
  it is now recognized before parsing and reported as itself rather than dying
  on an unrecognized-signature message that never says which format it saw.

- Updated dependencies [28710f2]
- Updated dependencies [2e3fea2]
- Updated dependencies [75ba7b1]
- Updated dependencies [e4a6ec4]
- Updated dependencies [d2a9049]
- Updated dependencies [5f05431]
- Updated dependencies [5fea43d]
- Updated dependencies [443d74e]
- Updated dependencies [7decec1]
- Updated dependencies [24daa08]
- Updated dependencies [f79e4b2]
  - @weasel-js/core@1.0.2

## 1.0.1

### Patch Changes

- Updated dependencies [d6c2eff]
- Updated dependencies [d62dc17]
- Updated dependencies [2604ce2]
- Updated dependencies [24ae9f4]
- Updated dependencies [c2ebfdf]
- Updated dependencies [dce3306]
- Updated dependencies [69395b0]
- Updated dependencies [3d93f2e]
- Updated dependencies [e367165]
- Updated dependencies [52e9c57]
- Updated dependencies [d68e734]
- Updated dependencies [ca9673a]
- Updated dependencies [fa1ed05]
- Updated dependencies [0a40c29]
  - @weasel-js/core@1.0.1

## 1.0.0

### Minor Changes

- 22eafe6: Pattern fills tile, persist, and round-trip through SVG.

  The `pattern` variant of `FillStyle` never tiled. `drawPathFillPattern`
  borrowed the `imageFill` program while binding the path fill mesh VAO, which
  enables `a_position` only — `a_uv` was never bound, so `v_uv` was the constant
  `(0, 0)` and every fragment sampled texel (0, 0) of the tile. Textures also
  uploaded with `CLAMP_TO_EDGE`, so correct UVs alone would have smeared rather
  than repeated. The variant had no visual consumer, which is why it went
  unnoticed.

  `patternFill` is now its own program, taking `gradFill`'s vertex stage:
  paint-space coordinates come from the screen position through `u_worldInv`
  rather than a UV attribute, so the path mesh keeps its position-only layout.
  `GLTextureCache.upload` takes a wrap argument and pattern textures bind
  `REPEAT`.

  Patterns pick up `units` alongside gradients. For a pattern it names the space
  the tile's **origin and scale** live in — not geometry, which a pattern hasn't
  got. `'bounds'` anchors the tile to the painted node's box, so dragging the
  node carries the pattern and resizing reveals more tiles instead of stretching
  them; `fillInPoseFrame` rebases it by translation only.

  `TilePatternSpec` is the serializable payload — plain data naming a built-in
  tile (`hatch`, `crosshatch`, `dots`, `chunks`) plus its parameters:

  ```ts
  { fill: 'pattern', pattern: { tile: 'hatch', color: '#0fb5a8', size: 8 }, units: 'bounds' }
  ```

  `resolvePatternSpec` turns one into a `TextureHandle` at paint time, memoized
  on the spec's values so identical specs share a texture. The built-in painters
  resolve it alongside `fillInPoseFrame`; a consumer emitting its own draw
  commands resolves it at the same place it calls that one. A `TextureHandle`
  payload still works untouched, but cannot be persisted or exported — prefer
  the spec.

  `@weasel-js/svg` serializes a tile spec as a `<pattern patternUnits=
"userSpaceOnUse">` whose children come from the same tile description that
  rasterizes the texture, so the vector and raster forms cannot drift. The spec
  rides along on `data-weasel-tile` for lossless re-import; a hand-authored
  `<pattern>` without it is dropped with a warning rather than guessed at.
  `SerializeOptions.onWarn` is new, and reports paint that SVG cannot express —
  a conic gradient, or a pattern carrying a `TextureHandle`.

  `tilePreviewSvg` / `tilePreviewCssUrl` render a single tile as a standalone
  `<svg>`, for pickers that need to show a tile outside a document.

### Patch Changes

- Updated dependencies [ffd9713]
- Updated dependencies [8853e73]
- Updated dependencies [43482ce]
- Updated dependencies [9ed1139]
- Updated dependencies [6aaa469]
- Updated dependencies [40dd97d]
- Updated dependencies [531150f]
- Updated dependencies [596253e]
- Updated dependencies [22eafe6]
- Updated dependencies [cd23624]
  - @weasel-js/core@1.0.0

## 0.8.0

### Minor Changes

- e264d62: Stroked text.

  `TextStyle.stroke` and `StyledRun.stroke` carry a real `Stroke`, and the
  outline tier paints it as a second batched draw call over the group's merged
  geometry — so a glyph above `textOutlineMinScreenSize` gets real joins, caps
  and miters in any paint, because by then it is an ordinary `PolygonPath`.
  Width stays a world measure: it crosses into the cached em-space tessellation
  by dividing by the glyph's scale, so it does not grow with `fontSize`. Below
  the threshold a glyph is a sampled distance field with no geometry to stroke,
  and renders unstroked rather than approximated.

  `kit:text` also reads the kit-native `data.stroke` / `data.strokeWidth` leaf
  fields that `kit:shape` already honors, so one pair of stroke controls means
  the same thing on a text node as on a rect.

  `@weasel-js/svg` round-trips all of it — node-level and per-`<tspan>` — where
  it previously parsed a text stroke into a warning and dropped it.

  Two older bugs fell out of building it, both invisible to fills and both
  fixed: `extractPolylines` kept a closed contour's duplicate final point
  (zero-length closing segment, dropped wrap-around join), and glyph path data
  whose contours carried no `Z` stroked as open polylines — a missing closing
  edge with a cap at each loose end. A fill closes a contour implicitly; only a
  stroke reads the difference.

### Patch Changes

- Updated dependencies [bdcdfe5]
- Updated dependencies [e0ab60e]
- Updated dependencies [3d693c7]
- Updated dependencies [e264d62]
  - @weasel-js/core@0.8.0

## 0.7.2

### Patch Changes

- 8bc719a: Every package now declares `engines.node: ">=22"`, up from `">=20"`. Node 20
  reached end of life on 2026-04-30, so the old floor advertised support for a
  runtime that no longer receives security patches — a claim in each published
  tarball that had quietly stopped being true. `@weasel-js/labkit` had no `engines`
  field at all and now matches its siblings.

  Nothing in the kit required a Node 20 feature, so this changes what is promised
  rather than what runs. CI tests both ends of the range: the 22 floor and the 24
  Active LTS the release and docs workflows build on.

- Updated dependencies [8bc719a]
- Updated dependencies [a19124d]
  - @weasel-js/core@0.7.2

## 0.7.1

### Patch Changes

- Updated dependencies [a3af158]
- Updated dependencies [a3af158]
- Updated dependencies [6af4806]
- Updated dependencies [a3af158]
- Updated dependencies [2003597]
  - @weasel-js/core@0.7.1

## 0.7.0

### Minor Changes

- e7d71c9: Text properties: node-level typography through the schema-driven panel, and
  caret-range styling through a new tool options bar.

  `TextStyle` and `StyledRun` gain `letterSpacing`, `underline`, and
  `strikethrough`, with GL rendering, DOM-overlay, and SVG round-trips for all
  three. `styleAtRange` / `applyStyleToRange` expose the run algebra publicly,
  and `useTextEdit` gains `selection`, `rangeStyle`, and
  `applyStyleToSelection`. Text nodes get Character and Paragraph schema
  groups. New `ToolOptionsBar` component; `ToggleBar` renders indeterminate
  segments via `mixedValues`.

  Behavior changes worth knowing about:

  - **`SelectionPanel` reads and writes node paths of any depth** (two or more
    segments). It previously split at the first dot and read exactly one level,
    so `data.style.fontSize` resolved to `data['style.fontSize']`.
  - **The default `kit:text` painter paints a node's `runs`** when it has them,
    instead of re-flattening `data.text`. Run styling was previously invisible
    to anything drawn by the default scene layer.
  - **`useTextEdit` no longer commits when focus moves into editing chrome**
    (`isEditorChrome`), and commits on a pointerdown outside both the overlay
    and that chrome. Its published `selection` survives focus leaving the
    overlay — it clears on `startEdit` and when the edit ends. Without this a
    character bar could not exist: clicking its controls ended the edit they
    were there to change.
  - **The edit overlay can scale with the view** (`TextEditScreenPose.zoom`),
    keeping every metric on it — including run-level `fontSize` and
    `letterSpacing` — in world units. Omitting `zoom` keeps the old
    screen-pixel contract.
  - **The canvas-2D measurement path counts tracking**, as the GL path already
    did, so wrap points, `caretIndexAt`, and `fitTextPose` agree on tracked
    text. This moves wrap points on any text with a non-zero `letterSpacing`.
  - **The text tool enters edit on the box it inserts.**

  Breaking-ish, in packages that have not been published with these paths:

  - `splitNodePath` is removed from `@weasel-js/ui`'s public API — it was dead
    and encoded the superseded one-level path model. `nodeValueAt` and
    `setAtPath` are exported in its place.
  - A text node's color leaf is now `data.style.fill` of the new `paint` kind
    rather than `data.style.fill.color` of the `color` kind. `TextStyle.fill`
    is a tagged union, so the old leaf read `undefined` off a gradient and
    wrote a hybrid the renderer painted flat solid.

### Patch Changes

- Updated dependencies [d3e5597]
- Updated dependencies [a925117]
- Updated dependencies [eeae450]
- Updated dependencies [e7d71c9]
  - @weasel-js/core@0.7.0

## 0.6.0

### Patch Changes

- @weasel-js/core@0.6.0

## 0.5.1

### Patch Changes

- @weasel-js/core@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [7e1982f]
  - @weasel-js/core@0.5.0
