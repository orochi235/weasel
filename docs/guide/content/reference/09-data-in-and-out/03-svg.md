---
packages: [svg]
---

# 9.3 SVG

`@weasel-js/svg` reads SVG into a scene and writes a scene as SVG. Both directions pass through one node model,
`SvgNode`: a tree that mirrors SVG's elements but holds weasel's own geometry and paint (`Path`, `Paint`, `Stroke`,
`StyledRun`). Reading is `parseSvg` (text to `SvgNode`s), then `svgNodesToKitDrafts` (`SvgNode`s to scene-node
drafts), then `addSvgDrafts` (drafts into a scene). Writing is `svgNodesFromKit` (a scene to `SvgNode`s), `warmSvg`
(load what writing needs), and `serializeSvg` (`SvgNode`s to text). `exportDocumentSvg` does the whole write for a
document, in a form the read path reopens as the scene it was.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/svg` | Everything on this page except the animated writers. | Its own code uses none; core, a required peer, needs React ([§1.2](../01-orientation/02-packages.md)). |
| `@weasel-js/svg/animate` | `serializeCssAnimatedSvg`, `serializeSmilAnimatedSvg`, `dashTracksOf`, `CssAnimatedOptions`, `TrimEdges` ([§8.11](../08-motion/11-motion-from-files.md#writing-animated-svg)). | As the root. |
| `@weasel-js/svg/internal` | What the animated writers share with `@weasel-js/lottie`. Not public API: it changes without notice. | |

`@weasel-js/core`, `@weasel-js/export`, `@weasel-js/animator`, and `@weasel-js/text-tools` are required peers; none
is optional. Parsing needs a `DOMParser`: the browser's, or jsdom's in tests.

Exporting regions and the format registry are [§9.2](02-export.md); weasel's own document format is
[§3.19](../03-the-scene/19-saving-and-loading.md). Paints and strokes are [§2.2](../02-foundations/02-paint-and-stroke.md),
runs and text layout [§7.1](../07-text/01-runs-and-styles.md) and [§7.2](../07-text/02-layout-and-paint.md), clips
[§8.4](../08-motion/04-timelines-and-clips.md), drop and paste [§5.20](../05-input/20-content-arriving.md), and
painters [§4.6](../04-drawing/06-painters.md). PDF is [§9.4](04-pdf.md), raster files
[§9.5](05-raster.md), and Lottie [§9.7](07-lottie.md).

## The node model

| Type | Element | Holds |
|---|---|---|
| `SvgPathNode` | Any shape element, lowered to a path | `path`, `fill: SvgPaint`, `stroke?: SvgStroke`, `opacity`, `rotation` (radians, about the path's box center), `frame` (the skew or uneven scale its stroke is drawn under) |
| `SvgGroupNode` | `<g>` | `children`, `transform?: Matrix`, `clip?: Path`, `opacity`, `fill` and `stroke` its children inherit |
| `SvgTextNode` | `<text>` | A box (`x` is always its left edge), `text`, `runs`, `style`, `verticalAlign`, `fit`, `fill` and `stroke` as kit `Fill` and `Stroke`, `rotation`, `transform` |
| `SvgImageNode` | `<image>` | `href` verbatim, a box, `source` (fractions of the bitmap), `flipX`, `flipY`, `rotation`, `transform` |

Every node also takes `hidden`, `id`, `animatedFrom`, `inherits` (`SvgInherits`: which paints it takes from its
group rather than setting), and `meta`. `SvgNode` is their union; `SvgLeafNode` is every kind but a group.

- **`SvgPaint`** is `{ kind: 'none' }`, `{ kind: 'solid', color, opacity? }` with the color as `#rrggbb`, or
  `{ kind: 'gradient', paint }` holding any weasel `Paint`.
- **`SvgStroke`** is a paint, a `width` (world units, or `{ px }` for SVG's `vector-effect="non-scaling-stroke"`),
  and the line's `cap`, `join`, `dash`, `dashOffset`, `miterLimit` (default 4), `align`, markers, `vertexWidths`,
  `nib`, `varyingWidthJoinThreshold`, and `trim`.
- **`Matrix`** is geom's `Affine`, in SVG's `matrix(a b c d e f)` order. `IDENTITY_MATRIX` is the identity.
- **`NamespaceMeta`** is the pass-through bag for XML in a declared namespace, keyed by prefix: `attrs`, `elements`
  (`NamespacedElement`s by local name), and `content`, their document order where it differs. The package does not
  interpret it, and it round-trips through a parse and a serialize.

## In

### `parseSvg`

```ts
function parseSvg(svg: string, opts?: ParseOptions): ParseResult
```

Never throws for bad input. Malformed XML or a root that is not `<svg>` returns empty `nodes` with `error` set,
and the same text as the only warning. Everything else that cannot be read becomes a line in `warnings`.

| `ParseOptions` | Default | Meaning |
|---|---|---|
| `namespaces` | none | Prefix to URI. Attributes and elements in these namespaces are collected into `meta` or `documentMeta`; an undeclared namespace is dropped. The scene vocabulary (`wzs`) is always read. |
| `media` | below | Fields that replace the environment `@media` is answered against. |
| `keepHidden` | `false` | Keep `display="none"` and `visibility="hidden"` content, each node marked `hidden`. |

| `ParseResult` | Meaning |
|---|---|
| `nodes` | The tree. |
| `warnings` | Notices: unsupported elements, values read only approximately. |
| `error` | Set only when the text is no SVG document at all. |
| `documentMeta` | The root's attributes and children in declared namespaces. |
| `viewBox`, `width`, `height` | The root's, `width` and `height` in user units (absolute CSS units at 96 per inch). |
| `title` | The text of the root's first `<title>`. |
| `markers` | A `MarkerEntry` for each document `<marker>` under a key the registry does not know, for registering to use elsewhere. The strokes that reference it carry it themselves. |
| `clip`, `animatedShapes`, `animatedTransforms` | The document's animation ([Animation](#animation)). |

How elements are read:

- **Transforms are baked.** Each element's `transform` is multiplied down and applied to leaf geometry, so a parsed
  group never carries one. A leaf's own transform that is a pure rotation about its box center is kept as
  `rotation`; any other is baked into the geometry, with a warning when a rotation is lost in it. A stroked shape
  under a skew or an uneven scale also keeps the whole transform as its `frame`, since SVG strokes the shape before
  the transform stretches it. Its `path` and `fill` stay in the document's coordinates and its `stroke` is the
  frame's own carried through it at the frame's mean scale, so a reader that ignores `frame` draws an even stroke of
  that width; `framedContentOf(node)` gives the path, fill, and stroke in the frame, where SVG strokes them.
- **Shapes** (`rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path`) become `SvgPathNode`s. A `<line>`
  with no fill set gets `fill: none`. `fill-rule="evenodd"` is kept on polygon paths.
- **Containers.** `<g>`, `<a>`, and `<switch>` become groups; a nested `<svg>` is a transparent group offset by its
  `x` and `y`, its `viewBox` not modeled. `<use>` draws its target, `<symbol>` included, up to 100,000 elements;
  a reference cycle is not drawn. `<switch>` honors `systemLanguage` against the host's languages and fails any
  `requiredExtensions`.
- **Clips.** `clip-path` on a `<g>` or a leaf becomes the group's `clip`. Only a single-shape `<clipPath>` clips: one
  of several shapes clips nothing, and `clipPathUnits` is not modeled.
- **Nesting** past 512 levels is not drawn, with a warning.
- **Ignored**: `defs`, the paint-server and marker definitions (read where referenced), `title`, `desc`,
  `metadata`, `style`, and `symbol` outside a `<use>`. Any other unknown element warns as unsupported.

### Stylesheets

`<style>` rules cascade with presentation attributes and `style=""`, in CSS Cascade 5 order: presentation
attributes lowest, then normal rules, normal inline, `!important` rules, and `!important` inline. `@layer` orders
rules within each importance, reversed for `!important`; `revert` and `revert-layer` are honored. A selector matches
as the platform's `Element.matches` matches it, and a rule list the platform rejects is dropped whole. A `<style>`
whose `type` is not `text/css` is skipped.

A parse is one static render. `@media` and `<style media>` are answered once against `DEFAULT_MEDIA_ENVIRONMENT`:
a `screen` whose size is the root's `width` and `height` (else its `viewBox`, else 300 × 150), a light color scheme,
and no hover or pointer. `@container` size queries are answered against the root alone, when it declares
`container-type`. `@supports` asks whether this parser honors the declaration, not whether a browser parses it.
`@import` is never fetched and warns.

The properties read: `fill`, `fill-opacity`, `fill-rule`, `stroke` and its `-width`, `-opacity`, `-linecap`,
`-linejoin`, `-dasharray`, `-dashoffset`, and `-miterlimit`, `marker-start`, `-mid`, and `-end`, `color`, the
`font-` properties `size`, `family`, `weight`, `style`, and `variant`, `text-anchor`, `dominant-baseline`,
`letter-spacing`, `text-decoration`, `direction`, `text-transform`, `opacity`, `stop-color`, `stop-opacity`,
`baseline-shift`, `vector-effect`, `clip-path`, `clip-rule`, `display`, and `visibility`. A value CSS rejects is
dropped with a warning, so the declaration below it stands.

| Helper | What it answers |
|---|---|
| `evaluateMediaQuery(list, env)` | Whether a media query list matches an `SvgMediaEnvironment`. An empty list matches; an unknown feature never does. |
| `evaluateSupports(condition, opts?)` | Whether a `@supports` condition holds. `selector()` defers to `opts.selector`; without it, false. A malformed condition is false. |
| `specificity(selector)`, `compareSpecificity(a, b)` | CSS Selectors 4 specificity as `[ids, classes, types]`, and their order. |
| `splitTopLevel(s, sep, dropBlocks?)` | `s` split on `sep` outside strings and brackets. |
| `CascadeLayers` | Cascade layers in declaration order: `declare(parent, name)` and `declareAnonymous(parent)` as each `@layer` appears, then `ranks()`, higher winning for normal declarations, unlayered (`''`) above every layer. |
| `writtenBlock(rule)`, `readLinkedSources(sheets)` | In a browser, a live rule's declarations as its stylesheet's source writes them, for a `var()` shorthand the CSSOM gives no text for. A `<style>` is read at once, a linked or imported sheet after `readLinkedSources` has fetched it. Null without a source, or where a script has rewritten the rule. |

### Images and markers

**`<image>`** becomes an `SvgImageNode` with `href` exactly as written, a URL or a `data:` URI; the package never
fetches or decodes it. `preserveAspectRatio` is not modeled: the box is taken literally, and any value but `none`
warns. A `<g data-weasel-image>` holding a nested `<svg viewBox>` reads back as one image with its `source` and flips.

**Markers.** `url(#id)` naming a registered marker key reads as that key. A `<marker>` written with `wzl:key` and
`wzl:size` reads back as that sized reference, and `wzl:inset` restores its inset. Any other `<marker>` is read
into the stroke's reference as its `drawing`, keyed by its id and a hash of what it draws, minted per reference. A
reference to a marker neither registered nor defined warns and is dropped.

### `svgNodesToKitDrafts`

```ts
function svgNodesToKitDrafts<TData = Record<string, unknown>>(
  input: ParseResult | readonly SvgNode[], nextId: (source: SvgNode) => string,
  options?: SvgNodesToKitDraftsOptions<TData>,
): SvgSceneDraft<TData>[]
```

Lowers the tree to a flat list of drafts, parent before child: each `<g>` a `group` draft, each leaf a `mark` draft
whose data the kit's built-in path, text, and image painters draw (`SvgKitLeafData`). A stroke keeps the
document's own markers in its data, and none is registered.

- **Poses are world boxes** (`SvgDraftPose`: a `Rect` with optional `rotation` and `transform`). A group's is the
  union of its children's, or its clip's box when it has one, in the turn or skew the file states for the group.
- **Containers carry no opacity or transform.** A group's `opacity` is multiplied into the paints of every leaf
  under it, and its transform is baked into what it holds. A path with a `frame`, or a stroked one under a skew or
  an uneven scale, is the exception: it keeps the frame in its pose (`rotation` and `transform`), its geometry and
  stroke as they were before it, so its width, its ends, its dashes, and where a trim cuts it stretch with the path,
  as SVG and lottie-web draw them.
- **Empty groups are dropped**, and so is a group holding only those.
- **A clipped `<g>`** declares `clip: 'outline'` and holds the clip as an unpainted path in its data.
- **Read back as one node**: a boolean group `svgNodesFromKit` wrote (a mark with `boolean`, its operands under it),
  and a text frame (a text leaf with `background`, `padding`, and `overflow: 'clip'` where it clips).
- **The scene vocabulary** lands in the drafts: a leaf's corners, generator, frame edge, shadow, minimum size, and
  `label` in its data; `locked`, `page`, and `effect` on the draft. A page's group is no draft unless `pageGroups`
  asks for one, and a page's background is left out.

| `SvgNodesToKitDraftsOptions` | Default | Meaning |
|---|---|---|
| `leaf(id, draft, source)` | the kit data | Return a leaf's data in your own shape, from the default data and the source node; `null` leaves it out. |
| `keepEmpty(source)` | none kept | Keep a group that draws nothing, drafted with its clip's box or a zero box at the origin. |
| `mark(source)` | a `<g>` marked `wzs:role="mark"` | Whether a `<g>` is a mark with children: its first element is the mark, the rest its children. One whose first element alone is hidden is a group. |
| `pageGroups` | `false` | Draft a page's `<g>` as a group clipped to the page, for a scene without the file's pages. |

`fillDataFromSvg(paint, box)` and `strokeDataFromSvg(stroke, box)` are the paint lowering alone: `none` becomes
`null`, and a `userSpaceOnUse` gradient is rebased onto the leaf's box.

### `addSvgDrafts` and `svgDraftSpecs`

```ts
function addSvgDrafts<TData, TLayer extends string>(
  scene: Scene<TData | SvgKitLeafData, TLayer, SvgDraftPose>, drafts: readonly SvgSceneDraft<TData>[],
  opts: AddSvgDraftsOptions<TLayer>,
): NodeId[]
```

Adds the drafts to `scene` and returns the ids added, in order. Call it inside your own batch; the drafts' ids are
the nodes' ids, so mint them with `scene.mintId()`. Each root goes on its page through `addOnPages`, each path effect
opens live through the scene's `registeredPathEffects`, and each node the file wrote locked is locked once
everything under it is in.

| `AddSvgDraftsOptions` | Default | Meaning |
|---|---|---|
| `layer` | required | The layer every node goes on. |
| `pages` | `false` | Put each root on the page the file wrote it in, where the scene has that page. Otherwise each root goes on the page holding it; draft with `pageGroups` then, or what a page cut off shows. |

`svgDraftSpecs(drafts, { layer, composition, pathEffects? })` is the step before: the drafts as `SvgDraftSpec`s for
`scene.add` or `ops.insert`, each pose made local to its frame (`composition`), a boolean draft given core's
`booleanGroupFields()` with its path dropped. An effect group opens live when `pathEffects` can derive it and each
source opened before it; otherwise it opens as a group of the paths it was written as, or as nothing when it holds
none.

## Out

### `svgNodesFromKit`

```ts
function svgNodesFromKit<TId extends string>(tree: SvgKitTree<TId>, options?: SvgNodesFromKitOptions<TId>): SvgNode[]
```

Walks a scene into `SvgNode`s for `serializeSvg`. A kit `Scene` is an `SvgKitTree` as it stands. A group becomes a
`<g>` of its children in z-order, behind them the box its `background` and `border` paint, if it has either; a mark is written by `svgLeafFromKit`, or by its
painter when that is one of the app's own ([Custom painters](#custom-painters)); a mark with children is a `<g>`
holding that element and then its children. A hidden node is written `display="none"`, its subtree as it is. A
node's `clip: 'outline'` and `clipFromPose` clip its children; `copiesFromPose` writes each copy as a transformed
group; `consumesChildren` writes the derived path, then a hidden `<g>` of the operands.

| `SvgNodesFromKitOptions` | Default | Meaning |
|---|---|---|
| `roots` | the tree's roots | Walk these ids, in this order. |
| `include(id)` | everything | `false` leaves a node out with its subtree. `'children'` leaves out only its own drawing: what is under it is written in its place, inside its clip and in each copy it draws, with no `<g>` of its own. |
| `leaf(id, node, inherited)` | see below | Write a leaf yourself. `null` leaves it out; `undefined` keeps the default. |
| `group(id, group)` | none | Decorate the `<g>` of a scene group, with `meta` for instance. |
| `stamp(id, written)` | none | Decorate what a mark's own drawing was written as. |
| `mark(id, group)` | none | Decorate the `<g>` of a mark with children, so `svgNodesToKitDrafts`'s `mark` can read it back. |
| `onWarn(message)` | `console.warn` | Hears what an app's painter drew that SVG cannot hold, once per kind per call. |
| `shapes` | `nodeShapesOf(tree)` | The painters an app's node is drawn with. |

The per-leaf pieces are public:

| Function | Writes |
|---|---|
| `svgLeafFromKit(data, pose)` | One leaf as its built-in painter draws it: the pose baked into the geometry, box-relative paints resolved into the box. A stroked path under a pose `transform` that skews or scales unevenly keeps the pose's frame as its `frame`. A text node with a `background`, or one that clips, is a group marked `textFrame`. `null` for data no built-in painter draws. An `'inherit'` paint is none here. |
| `svgImageFromKit(image, pose)` | A `kit:image` leaf as an `SvgImageNode`. |
| `svgPaintFromKit(fill, box)` | A kit paint as an `SvgPaint`; `null` is `none`. |
| `svgStrokeFromKit(stroke, box)` | A kit stroke as an `SvgStroke`, or `undefined` for one with no width. One with no paint is written only where it carries a marker. |

`SvgKitPose` is the box (`x`, `y`, `width`, `height`, `rotation`, `transform`), and `SvgKitInherited` is what a
leaf's `'inherit'` fill and stroke resolve to.

### `warmSvg` and `svgNeeds`

```ts
function warmSvg(nodes: readonly SvgNode[], opts?: Pick<SerializeOptions, 'textLayout' | 'text'>, report?: RenderDiagnosticSink): Promise<void>
function svgNeeds(nodes: readonly SvgNode[], opts?: Pick<SerializeOptions, 'textLayout' | 'text'>): RenderNeeds
```

`serializeSvg` is synchronous, so what it reads that loads on demand has to be loaded first. `svgNeeds` lists it:
the paint kind of every paint server written, each text node's own face (unless it is a generic family), every face
text is set in when `textLayout` is given, the mode is not `'live'`, or the node shrinks to fit, and the face a
script-sized run takes its size from. `warmSvg` loads exactly those, so a kind the nodes do not use never fails an
export. A kind nothing registered is passed over, and the write warns instead. Without `report` it rejects on a
failed load; with one, each failure is reported as a `font` or `paint-kind` diagnostic and the rest still load.

### `serializeSvg`

```ts
function serializeSvg(nodes: SvgNode[], opts?: SerializeOptions): string
```

| `SerializeOptions` | Default | Meaning |
|---|---|---|
| `text` | `'live'` | How text is written, `SvgTextMode`: `'live'` `<text>`, `'outline'` glyph paths, or `'embed'` live text with `@font-face` rules. See [Text](#text). |
| `viewBox` | the drawn bounds | The root `viewBox`. By default `svgBoundsOf(nodes)`: everything drawn, strokes, marker heads, rotation, a path's frame, and clips included, hidden nodes left out. |
| `onWarn` | silent | Hears what SVG cannot carry as weasel draws it, each message once per call. |
| `width`, `height` | none | Written on the root. |
| `title` | none | A `<title>` as the root's first child; an empty string is skipped. |
| `namespaces` | none | Prefix to URI, declared on the root. Only `meta` under a declared prefix is written. |
| `documentMeta` | none | Namespaced `attrs` on the root, and `elements` placed before the geometry. |
| `pretty` | `false` | One element per line, indented two spaces. Text and character data stay on one line. |
| `textLayout` | none | Pass `layoutTextPose` (`@weasel-js/text`): each laid-out line is written as a `<tspan>` where the renderer puts it, justified words at their own `x`. Fonts must be warm. |
| `idPrefix` | none | Begins every id written: the nodes' and those minted for paint servers, clip paths, markers, and cuts. Give each document inlined in one page its own, so their ids (and a CSS-animated one's keyframe names and selectors) stay apart. It reads back with the prefixed ids; `decorate` is asked by the node's own. A prefix not of a letter or `_` then letters, digits, `_`, `-`, `.` throws a `RangeError`. |
| `decorate` | none | For animated output: a root `<style>` body, and per node id extra attributes (`attrsOf`) and children (`childrenOf`). `style` is escaped as text; children are raw markup. |

Characters XML cannot hold are written as U+FFFD, with a warning. `escapeAttr` and `escapeText`, re-exported from
`@weasel-js/registry`, are the escaping it uses. Two paints that are the same object share one `<defs>` entry.

### `exportDocumentSvg`

```ts
function exportDocumentSvg(scene: ExportScene, opts?: ExportDocumentSvgOptions): Promise<string>
```

Writes the scene's document as a file `parseSvg`, `svgNodesToKitDrafts`, and `addSvgDrafts` reopen as the scene it
was. The `viewBox` spans every page, each page's content is a group clipped to it, and the root lists the pages; a
document without pages spans what it draws. Text is written in the lines the canvas lays it out into. It reads one
revision of the document through `captureExport` ([§9.2](02-export.md#one-revision-of-the-document)).

| `ExportDocumentSvgOptions` | Default | Meaning |
|---|---|---|
| `title`, `pretty`, `text`, `namespaces`, `documentMeta` | as `serializeSvg` | Passed on. `namespaces` and `documentMeta` add an app's vocabulary beside the scene's. |
| `background` | none | A color, or a function of the document, painted under each page (under the whole drawing without pages), marked as the page's background. Never written with `roots`. |
| `roots` | the whole document | Write these nodes and what is under them, fitted to their ink, with no pages or background: a selection, as a clipboard carries it. Read when the call is made, so an edit while it loads reaches none of it. |
| `painters` | none | Painters asked before the registered ones. |
| `onDiagnostic`, `strict` | as `@weasel-js/export` | What failed to load and what SVG cannot hold (`unsupported`, subject `svg`); `strict` rejects with `ExportIncompleteError`. |

`documentSvgNodes(scene, { roots?, painters?, onWarn? })` is the walk alone. `svgDocumentPages(parsed)` reads the
pages back, or `undefined` when there are none or one is malformed (no id, a repeated id, or a side that is not
finite and positive), and `svgDocumentPageLayout(parsed)` how they are laid out, as `createPageRun` takes it beside them.
`svgDocumentBackground(parsed)` reads the background color back, folding in its opacity.

### The scene vocabulary

What a scene holds that SVG has no word for rides on its element as attributes under `wzs:`
(`SCENE_META_PREFIX`), namespace `urn:weasel-js:scene` (`SCENE_META_NS`). `parseSvg` always reads it and
`exportDocumentSvg` always writes it; `SCENE_META_NAMESPACES` is the pair as `namespaces` takes it.

| On | `wzs:` attributes |
|---|---|
| Any node | `label`, `locked="true"`, `pickable="false"`, `scroll-with-parent="false"`, `min-size`, and as JSON its `units` and `lod`. The node's id is the element's own `id`. |
| A container | `layout` and, for a pose taken from its children, `derive-pose`: the keys the scene's registry holds each under |
| A group whose box its content does not give | `box`, `box-content`, `box-turn`, `box-linear` |
| A polygon or star | `generator`, its parameters as JSON |
| A path with editable corners | `corners`, `corner-anchors` |
| A text frame | `edge`, `shadow` |
| A live path effect's group | `effect`, `depends-on` (its sources' ids); other readers see the paths it shows |
| A page's group | `role="page"`, `page-id`. The root holds one `<wzs:page page-id name width height meta>` per page, and `page-run`, as JSON, where they are not laid out by default. |
| A mark with children | `role="mark"` |
| A page's background | `role="background"` |

A field at its default writes nothing. What no attribute can hold is said to `onDiagnostic`: a layout the registry does
not have, a function deriving a node from others, copies, a shape's own clip function, which layer each node is on, and
a page's own lock, units, `lod`, or layout. A hidden page is written with all it holds hidden, and reopens shown, which
is said too. A path effect, a boolean group, and a clip on a group reopen as
what they were and say nothing. A region export writes a picture, and neither carries nor mentions any of this.

`sceneMetaOf(node)` reads a node's `wzs:` attributes (`SceneMetaAttrs`), `withSceneMeta(node, attrs)` returns a copy
with them added, and `generatorAttrs(generator)` is the `generator` attribute for a shape generator.

Paints, markers, and strokes SVG cannot express use a second namespace, `wzl:` (`urn:weasel-js:svg`), declared on
the root only when the document uses it. `data-weasel-*` attributes carry what a text node's box, wrap, and
alignment are, and mark image, boolean, text-frame, and group-box groups.

## Fidelity

### Paints

SVG has `<linearGradient>`, `<radialGradient>`, and `<pattern>`. Any other paint is written as a def SVG does not
know, referenced with SVG's own paint fallback after the `url()`:

- **A radial or conic gradient's `transform`** is its `gradientTransform`. Any `gradientTransform` is read back: into a
  linear gradient's ends, and into a radius or angle where it is even and a `transform` where it is not.
- **A conic gradient** is a `<wzl:conicGradient>`; a registered paint kind is written by its `toSvg`. The fallback
  is the kind's `colorOf`, without packed alpha, or `none` when the kind has no single color. Read back, weasel
  reproduces the paint; every other renderer paints the fallback.
- **On import**, a reference this package does not model takes its fallback: `fill="url(#mesh1) #c04a3f"` imports as
  flat `#c04a3f`. A reference to an unknown gradient with no fallback paints none, with a warning.
- **A kind not loaded yet** has no `toSvg`, so its def is left out with a warning: `warmSvg` first.
- **`'screen'` paint units** have no SVG form and are written in user space.

**A gradient's blend.** SVG blends stops in sRGB, evenly, so anything else is an attribute in the `wzl:` namespace
on an element that stays native:

- **`interpolate`** is `wzl:interpolate` on the gradient, and **`hue: 'longer'`** is `wzl:hue` beside it.
- **A stop's `ease`** is `wzl:ease` on its `<stop>`, as JSON. One that cannot be read is dropped on import, with a warning.
- **No fallback rides along**, since another renderer still paints the gradient, blended in sRGB. A space there is none of
  is dropped on import.
- **Stops past 0 or 1** are cut there, as SVG has no place for them. Where the span cut has an `ease`, or its hue goes the
  longer way around, the whole gradient is written as sampled stops in its own space, as many as keep it within about two
  8-bit levels of the ramp the kit draws, though an `ease` that turns many times or overshoots far can stray further.

### Strokes

| Kit stroke | Written as |
|---|---|
| `align` inside or outside | The outlined stroke, the alignment kept in `wzl:` for the reader. A group's is written centered, with a warning. |
| `vertexWidths` or `nib` | The outline as a filled shape after the path, the widths kept in `wzl:`. |
| `trim` | Only the span drawn is stroked; a run starting mid-dash carries its own phase. |
| A marker reference | `marker-start`, `-mid`, `-end` with one `<marker>` def per distinct reference. The path keeps its full length, so other renderers draw the line under a hollow head. A sized reference adds `wzl:key` and `wzl:size`. |
| A `{ px }` width | `vector-effect="non-scaling-stroke"`. |

A path's `frame` is written as the element's `transform`, its `d` and paints in the frame, or as a `<g>` carrying it
where the path is written as more than one element. Read in, `stroke-linejoin` `arcs` and `miter-clip` become
`miter` with a warning.

### Text

**SVG text is exactly as expressive as the runs model.** A run can turn `underline` on but not off, so
`<g text-decoration="underline"><text text-decoration="none">` has no representation either way. The parser reads
decoration as inherited and lets a child turn it off, unlike CSS.

| Mode (`text`) | What is written | Needs |
|---|---|---|
| `'live'` | `<text>` naming its `font-family`, set in whatever face the reader has. `x` is the anchor point and `dominant-baseline="text-before-edge"` puts `y` at the box top; the box goes in `data-weasel-width` and `-height`. | The base face, for its ascent. |
| `'outline'` | Each text node as its glyph outlines, one filled path per paint, placed as the canvas places them (`svgTextOutlines`). | The outlines of every face, from `warmSvg(nodes, { text })`. A node whose outlines are missing is written live, with a warning. |
| `'embed'` | Live text plus an `@font-face` rule per face, carrying the font file as a data URL. A face whose license forbids embedding, or with no file behind it, is written as outlines with a warning. | As `'outline'`. |

- **Text does not wrap in SVG.** Without `textLayout`, a node is one line per hard break; wrap and vertical
  alignment ride in `data-weasel-*` for weasel's reader, and other readers draw unwrapped, top-aligned text, with a
  warning. With `textLayout`, the laid-out lines are written.
- **What a `<tspan>` carries**: weight, italic, small caps, family, `xml:lang`, size (`fontScale` as a percentage),
  `baseline-shift` (a script preset, or `baselineShift` as a percentage), letter spacing, decoration, fill and
  stroke, `text-transform`, and one `rotate` value.
- **`fit: 'shrink'`** is written at the size it resolves to, which is what reads back.
- **Read in**, per-glyph `x`, `dx`, and `rotate` lists are read to their first value, with a warning, and a
  `<tspan>` nested in a `<tspan>` is read as its text. Text with no `data-weasel-width` takes the width the kit's
  layout measures.

`svgTextOutlines(node)` returns the outlined group on its own, for a `leaf` that wants it; it throws
`TextOutlinesError` when a face has no outlines loaded.

### Other losses

- **A clip of more than one shape** parses as no clip.
- **Images**: `preserveAspectRatio` is written as `none`, so a file that relied on letterboxing imports stretched.
- **A hidden node** survives only with `keepHidden`; `display="none"` is how it is written.

## Custom painters

A node an app's own painter draws (`registerNodeShape`, any painter whose id does not start with `kit:`) is written
as the draw commands that painter returns, inside a `<g>` carrying the pose's rotation and `transform`:

| Command | Written |
|---|---|
| `path` | A path, with its fill and stroke. Per-anchor vertex colors are dropped, with a warning. |
| `group` | A `<g>` with its transform, clip, and alpha (as `opacity` where the group isolates). Effects, color matrix, and a composite operator other than `source-over` are dropped, with a warning. |
| `text`, `text-layer` | A text node per text, written as `<text>` in the command's box (with none, the box its lines take up). Its runs are the command's resolved ones stated in full, so they lay out again into the lines the canvas draws. |
| `image`, `sprites` | An `<image>` per quad, its bitmap written as a PNG data URL; a sprite's negative source extent is a flip. |
| `shader`, `tile`, anything else | Left out, with a warning once per kind. |

To write such a node another way, return it from `leaf`, and `undefined` for every other node:

```ts
svgNodesFromKit(scene, {
  leaf: (_id, node) => isHeart(node.data)
    ? { kind: 'path', path: heartIn(node.pose), fill: { kind: 'solid', color: node.data.heart.color } }
    : undefined,
});
```

The exports take `painters`: entries asked ahead of every registered painter for the length of the export, the first
to claim a node drawing it, so a kind the scene draws with a painter it never registered still exports.

## Animation

`parseSvg` reads a document's SMIL and CSS animations into `ParseResult.clip`, with the shapes and transforms they
move in `animatedShapes` and `animatedTransforms`; `svgClipBinder` plays the clip on the drafts. The
`@weasel-js/svg/animate` subpath writes nodes and a clip as one SVG that plays with no script. Both are documented in
full in [§8.11](../08-motion/11-motion-from-files.md#reading-animated-svg).

## Dropped and pasted SVG

```ts
function unpackSvgFiles(files: File[], ctx: IngestCtx): Promise<void>
```

The ingest side, passed as `<SceneCanvas ingestion={{ svg: { unpack: unpackSvgFiles } }}>`
([§5.20](../05-input/20-content-arriving.md)). Each file is parsed with `keepHidden`, so hidden content arrives
hidden, then inserted on the scene's first layer as one undo step labeled "Insert SVG":

- **Fit and place.** It is scaled to fit 90% of the visible viewport, never up, and centered on the drop point (or
  the viewport center), later files cascading. The scale reaches stroke widths, dashes, borders, font sizes, letter
  spacing, padding, and text frames, which live in data rather than the pose.
- **One unit.** A file with several roots is wrapped in one group.
- **Locks** the file wrote are restored. Path effects open as the paths they were written as.
- **Failures skip the file** with a `console.warn`: one that does not parse, parses to nothing, or cannot be
  inserted. Parse warnings go to the `ingest` debug channel.

## The `svg` export format

`registerSvgExport()` registers `SVG_EXPORT` with `@weasel-js/export`'s registry as a fallback, and returns the
disposer; [§9.2](02-export.md#the-format-registry) has the registry and the shared options. It writes one region
through `exportRegionSvg(scene, region, opts)`: the `viewBox` is the region, its size the region's, the background
first, and only nodes on visible content layers whose drawn box meets the region. `title` defaults to the region's
`name`. `SvgExportOptions` reads `title`, `pretty`, `text`, and `painters`. `regionSvgNodes(scene, region,
{ painters?, onWarn? })` is the walk alone: a node an app's painter claims is written by that painter, a connector or
any node that derives its path along that path, and anything else by `svgLeafFromKit`. It writes a node whose drawn box,
with every copy of it or of anything under it, meets the region.

An export writes a visible child of a container on a hidden or annotation layer, as the canvas draws it, without the
container.

## Who calls it

`apps/draw/src/openSvg.ts` opens a file with `parseSvg(text, { namespaces, keepHidden: true })`, then
`svgNodesToKitDrafts(parsed, () => scene.mintId())`, then, inside one `Open` batch, replaces the pages with
`svgDocumentPages(parsed)`, adds the drafts with `addSvgDrafts(scene, drafts, { layer: 'default', pages: true })`,
and sets the background from `svgDocumentBackground(parsed)`. `apps/draw/src/saveSvg.ts` saves with
`exportDocumentSvg(scene, { title, background, namespaces, documentMeta, onDiagnostic })`, and
`apps/draw/src/clipboardSvg.ts` copies a selection with `exportDocumentSvg(scene, { roots })`.

## Read from

`packages/svg/src/index.ts`, `internal.ts`, `animate/index.ts`, `package.json`, `tsup.config.ts`, and `README.md`;
in `src/` and its topic folders, `types.ts`, `namespaceMeta.ts`, `parse.ts`, `nestingLimit.ts`, `lowerLeaf.ts`, `hiddenElement.ts`, `conditional.ts`,
`use.ts`, `cascade.ts`, `stylesheet.ts`, `properties.ts`, `media.ts`, `supports.ts`, `specificity.ts`, `cssScan.ts`,
`readImage.ts`, `readMarkers.ts`, `unpack.ts`, `draftWalk.ts`, `draftPose.ts`, `draftPaint.ts`, `draftSpecs.ts`,
`fromKit.ts`, `kitLeaf.ts`, `kitPaint.ts`, `kitInherits.ts`, `painterLeaf.ts`, `commandLeaves.ts`, `givenPainters.ts`, `warm.ts`,
`serialize.ts`, `serializeOptions.ts`, `serializeBounds.ts`, `serializeText.ts`, `textModes.ts`, `textOutlines.ts`,
`paintServers.ts`, `gradients.ts`, `svgTag.ts`, `documentSvg.ts`, `documentSvgNodes.ts`, `sceneMeta.ts`,
`sceneMetaNode.ts`, `sceneMetaPages.ts`, `sceneMetaCorners.ts`, `sceneMetaEffect.ts`, `regionSvg.ts`,
`regionSvgNodes.ts`, and `unpackFiles.ts`, with the warnings raised across the parse; `packages/paint-kinds/src/svgNative.ts`;
and, for the callers, `apps/draw/src/openSvg.ts`, `saveSvg.ts`, and `clipboardSvg.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: how `<pattern>` paints are written and read
(`patterns.ts`), how group paint inheritance is written (`groupPaint.ts`, `kitInherits.ts`), and the dash and trim
resolution the writer applies (`resolvedDashes.ts`, `trimmedStroke.ts`).
