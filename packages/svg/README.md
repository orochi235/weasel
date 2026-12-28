# @weasel-js/svg

SVG import/export for @weasel-js/core: parse SVG strings into weasel-native shapes and serialize them back.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/svg).

## Install

```sh
npm install @weasel-js/svg
```

## Usage

```ts
import { addSvgDrafts, exportDocumentSvg, parseSvg, svgNodesToKitDrafts } from '@weasel-js/svg';

// Out: the whole document, every page, as a file weasel reopens as the scene it was.
const svg = await exportDocumentSvg(scene, { title: 'Poster' });

// In: its nodes added to a scene, each root onto the page it was saved on.
const drafts = svgNodesToKitDrafts(parseSvg(svg), () => scene.mintId());
scene.batch('Open', () => addSvgDrafts(scene, drafts, { layer: 'main', pages: true }));
```

The lower layers are public too: `svgNodesFromKit` walks a scene into nodes, `warmSvg` loads what they
need, and `serializeSvg` writes them.

`svgNodesFromKit` writes what core's built-in painters draw: text, paths, shapes and images. A node a
painter of your own draws (`registerNodeShape`) is written as the path and group commands that painter
returns, inside a `<g>` carrying the pose's rotation and `transform`; its text, image and shader commands
are left out, with a warning to `onWarn` (or the console) once per kind. To write such a node another way,
return it from `leaf`, and `undefined` for every other node to keep the default:

```ts
const nodes = svgNodesFromKit(scene, {
  leaf: (_id, node) => isHeart(node.data)
    ? { kind: 'path', path: heartIn(node.pose), fill: { kind: 'solid', color: node.data.heart.color } }
    : undefined,
});
```

For files dropped or pasted on a canvas, `<SceneCanvas ingestion={{ svg: { unpack: unpackSvgFiles } }}>` does the
import, fitting each file to the view.

## Text fidelity

**The format is exactly as expressive as the runs model.** A run can turn
`underline` on but not off, so `<g text-decoration="underline"><text
text-decoration="none">` has no representation on the way in — and neither
does "this word is not underlined inside an underlined node" on the way out.
That is not loss in the serializer; it is the model. An
"un-underline this word" feature needs a model change, not a
serializer change.

**Decoration is treated as inherited.** Real CSS says `text-decoration` is
not inherited and cannot be cancelled by a descendant; a browser shown
`<g text-decoration="underline"><text text-decoration="none">` still
underlines. This parser reads it as not-underlined. A deliberate difference:
for a document editor, honoring the child's stated intent is the friendlier
answer, and the alternative is unrepresentable anyway (see above). It only
shows up on foreign SVG that sets decoration on a group and cancels it on a
child.

**SVG text does not wrap.** By default a `<text>` is written one line per
hard break, pitched at the node's font size times its line height, and a
wrapping or justified node keeps that only in `data-weasel-*` attributes for
weasel's own reader. Pass `serializeSvg(nodes, { textLayout: layoutTextPose })`
to write the lines the renderer draws instead: each line is a `<tspan>` at the
layout's `x` and baseline `y`, each word of a line the layout justified gets
its own `x`, and a line holding a larger run sits where the renderer puts it.
The layout measures with the registered fonts, so `await warmSvg(nodes, {
textLayout })` first; a node no face could measure is written the default way.

**A `<text>` is set in whatever face the reader has.** `serializeSvg(nodes, {
text: 'outline' })` writes each text node as its glyph outlines instead, one
filled path per paint, placed exactly as the canvas places them. `text:
'embed'` keeps the text live and writes an `@font-face` rule for each face it
is set in, carrying the font file as a data URL; text set in a face whose
license forbids embedding, or that has no font file behind it, is written as
outlines, and `onWarn` names the face. Both read the faces' outlines, so
`await warmSvg(nodes, { text })` first. `svgTextOutlines(node)` is the
lowering on its own, for a `svgNodesFromKit` `leaf` that wants it.

## Paints SVG cannot express

SVG has `<linearGradient>`, `<radialGradient>` and `<pattern>` and nothing
else, so a conic gradient — or any paint kind a consumer registers — has no
element to serialize into. Both go out as a def in weasel's own namespace,
declared on the root as `xmlns:wzl="urn:weasel-js:svg"` only when a document
holds such a paint:

```xml
<defs><wzl:conicGradient id="grad0" gradientUnits="objectBoundingBox"
  cx="0.5" cy="0.5" angle="0.25"><stop offset="0" stop-color="#ff0000"/>
  <stop offset="1" stop-color="#0000ff"/></wzl:conicGradient></defs>
<path fill="url(#grad0) #ff0000" d="…"/>
```

The color after the reference is SVG's own paint fallback: this package reads
the def back and reproduces the paint exactly, every other renderer skips the
def it does not know and paints that flat color instead. A registered kind's
`toSvg` gets the same treatment, with the fallback taken from its `colorOf` —
or `none` when the kind has no single color, so an unresolvable reference
paints nothing rather than something arbitrary.

That cuts both ways on import: a `fill="url(#mesh1) #c04a3f"` from Inkscape,
whose mesh gradients this package does not model, imports as flat `#c04a3f`
rather than as a dropped fill.

`serializeSvg` is synchronous, so a kind loaded on demand (`mesh-gradient`, or
one declared with `registerPaintKindLoader`) that has not landed yet has no
`toSvg` to call, and its def is left out with a warning. `await warmSvg(nodes)`
first loads the kinds those nodes paint with, and the faces a sub- or
superscript run with its own `baselineShift` takes its size from — nothing
else, so an unrelated kind that fails to load cannot fail the export.
`svgNeeds(nodes)` lists the same things without loading them.

### A gradient's blend

SVG blends a gradient's stops evenly in sRGB, or in linear RGB where its
`color-interpolation` is `linearRGB`, so a paint's `interpolate` other than those
two, its `hue: 'longer'`, and a stop's `ease` have no SVG spelling either. They go
out as `wzl:interpolate`, `wzl:hue`, and, as JSON, `wzl:ease`, on elements that
stay native. An `interpolate` of `'srgb-linear'` is written as
`color-interpolation="linearRGB"` too, and a gradient that states that and no
`wzl:interpolate` is read as `'srgb-linear'`:

```xml
<linearGradient id="grad0" gradientUnits="objectBoundingBox"
  x1="0" y1="0" x2="1" y2="0" wzl:interpolate="oklch" wzl:hue="longer">
  <stop offset="0" stop-color="#ff0000"/>
  <stop offset="1" stop-color="#0000ff" wzl:ease="{&quot;steps&quot;:4}"/>
</linearGradient>
```

No fallback color rides along, because a foreign renderer still paints the
gradient — it just blends the stops in sRGB, which moves the midpoint rather
than losing the paint. A space there is none of is dropped on import rather than
carried through, and so, with a warning, is a `wzl:ease` that cannot be read.

SVG blends a stop's color and its opacity apart, where the kit weighs each color by
its alpha. So between two stops that differ in both, in sRGB or linear RGB, the
writer adds the stops SVG needs to draw the same ramp, marked `wzl:added`, and gives
a transparent stop its neighbor's color, keeping its own as `wzl:color`. Such a
gradient states its `wzl:interpolate` even for `rgb`, and reads back with the stops it
had. A gradient that states no `wzl:interpolate` is read as SVG blends it, with
stops added where the kit needs them.

A stop past 0 or 1 has no place in SVG, so the ramp is cut there, and the span cut is
written as sampled stops in its own space where two do not draw what is left of it.
Where the hue of a span cut goes the longer way around, every span is sampled. There are
as many stops as keep the ramp within about two 8-bit levels of the one the kit draws, though an `ease` that turns many
times or overshoots far can stray further.

## Scene nodes, both ways

`svgNodesToKitDrafts(parseSvg(text), nextId)` lowers a document to scene-node
drafts the kit's built-in path, text and image painters draw. A stroke keeps
the document's own markers in its data. Containers carry no opacity, so an element or group
`opacity` is multiplied into the paints of the leaves under it. `nextId` is
handed the node each id is for, and `options.leaf` maps each leaf's kit data
into data of your own shape, from the source node's metadata too. `options.mark`
says which `<g>`s are marks with children; by default, those marked `wzs:role="mark"`.
What the scene namespace carries is read into the drafts. `addSvgDrafts(scene, drafts, { layer, pages })`
adds them: each root on the page it was saved on with `pages`, locks restored, and a path effect live again
over its sources where the file holds them, else as the paths it shows. For a scene without the file's pages,
draft with `pageGroups: true`, which makes each page a group clipped to it.

`svgNodesFromKit(scene)` goes the other way: containers become groups, and
each leaf is written the way its painter draws it, with the pose baked into
the geometry and box-relative paints resolved into that box. Hand
`serializeSvg` the result. Options pick the roots, skip nodes (a hidden
layer), replace a leaf's lowering, or decorate a group or a mark with children
so the import can tell the two apart. The per-leaf pieces are
public too: `svgLeafFromKit`, `svgPaintFromKit`, `svgStrokeFromKit`,
`svgImageFromKit`.

## Saving a whole document

`exportDocumentSvg(scene, opts)` writes a scene's document as an SVG file that `parseSvg`,
`svgNodesToKitDrafts`, and `addSvgDrafts` reopen as the scene it was. The `viewBox` spans every page; each
page's content is a group clipped to the page, and the root lists the pages. `background` is painted under
each page and read back by `svgDocumentBackground` as a color, not a shape. A document without pages spans
what it draws. With `roots`, it writes those nodes and what is under them, fitted to their ink, with no pages
or background: a selection, as a clipboard carries it. A selection is read when the call is made, so an
edit while a paint kind loads (a Cut's delete) reaches none of it; a whole document writes one revision, as
every export does.

What SVG has no word for rides under the `wzs:` scene namespace (`urn:weasel-js:scene`), which `parseSvg`
always reads:

| On | `wzs:` attributes |
| --- | --- |
| Any node | `label`, `locked="true"`; the node's id is the element's own `id` |
| A path made by a generator | `generator`, its params as JSON |
| A path with editable corners | `corners`, `corner-anchors` |
| A text frame | `edge`, `shadow`, `min-size` |
| A live path effect's group | `effect`, `depends-on` (its sources' ids); a reader sees the paths it shows |
| A page's group | `role="page"`, `page-id`; the root holds one `wzs:page` element per page |
| A mark with children | `role="mark"` on the group it is written as |
| A page's background | `role="background"` |

`namespaces` and `documentMeta` add an app's own vocabulary beside it. `documentSvgNodes(scene, opts)` is
the walk alone.

## Exporting a region

`exportRegionSvg(scene, region, opts)` writes a world-space rectangle of a
scene as an SVG document: its `viewBox` is the region and its `width` and
`height` the region's size. Only nodes whose box meets the region are
written, in paint order, on the scene's visible layers; annotation layers are
left out, and it draws the document, not what an open gesture is showing.

| In the scene | In the SVG |
| --- | --- |
| A node a consumer painter claims | That painter's paths, with their fills and strokes. The painter is the first of `painters` to claim the node, else the one `registerNodeShape` registered. |
| A connector, or any node that derives its path | One path along the route, with its markers. A path made of parts writes one path per part. |
| Anything else | What `svgLeafFromKit` writes for it. |

`background` is painted under the region; by default nothing is. `title`
defaults to the region's `name`. It waits for the paint kinds and faces the
document uses, and writes one revision of the document, as every export does.
A load that fails, and what SVG cannot hold, goes to `onDiagnostic` as `@weasel-js/export`'s
`ExportDiagnostic`s, and `strict: true` writes nothing then, rejecting with
`ExportIncompleteError`. `text` and `pretty` are passed on to `serializeSvg`. `regionSvgNodes(scene, region, { painters })`
is the walk alone, for a caller assembling its own document.

`registerSvgExport()` registers this as `@weasel-js/export`'s `svg` format, so
`exportRegions(scene, [region], 'svg', opts)` answers it as a `Blob`. It
returns the disposer.

## Stroke markers

A marker reference goes out as `marker-start` / `-mid` / `-end="url(#id)"` with
one `<marker>` def per distinct reference. The path keeps its full-length `d`:
baking the kit's inset in would have a re-import trim the line a second time.
The cost is that other renderers draw the line under a hollow head.

| Reference | Def id | What the def carries |
|---|---|---|
| `'arrow'` | `arrow` | `markerUnits="strokeWidth"` |
| `{ key: 'arrow', size: 3 }` | `arrow--s3` | `markerUnits="userSpaceOnUse"`, `wzl:key="arrow"`, `wzl:size="3"` |
| `{ key: 'arrow', size: { px: 6 } }` | `arrow--s6px` | the same, drawn at 6 user units, `wzl:size="6px"` |
| `{ key: 'app-pin', opacity: 0.5 }` | `app-pin--o0.5` | its own paints at half opacity, `wzl:key="app-pin"`, `wzl:opacity="0.5"` |

A head with an inset whose line could not be cut back for it, and one at a mid vertex,
is written with `--tip` after that ID: `arrow--tip`, `arrow--s3--tip`.

Any entry with a nonzero inset adds `wzl:inset` in marker units, and the root
declares the `wzl` namespace whenever one of these attributes appears. `orient`
is `auto-start-reverse`, because the kit turns every start head around, or an
entry's fixed angle in degrees. An entry with its own `toSvg` writes its own
def and gets `wzl:key` when its exported ID differs from its key (a sized reference to one warns). A
reference to a key nothing registered, with no drawing of its own, writes no
attribute. Two markers under one key get a def each, the second under a key
with a hash of what it draws.

An opacity over a marker painted only in the line's paint shows nowhere, and writes the plain def.

On import, `url(#id)` naming a registered key reads back as that key, so an
unsized built-in needs no def. A def with `wzl:key` and `wzl:size` reads back
as that sized reference, and one with `wzl:opacity` as a faded one, carrying the def's geometry if nothing is registered
under the key. Any other `<marker>` is read into the stroke's reference as its
`drawing`, keyed by its id plus a hash of what it draws, so it lasts as long
as the stroke does and registers nothing. A `userSpaceOnUse` one is a sized
reference, which keeps its size whatever the line's width. `ParseResult.markers` lists an entry
for each, for registering to use on other strokes, where a `userSpaceOnUse`
one needs the reference's `size` to draw as the document did; where two defs of one
`wzl:key` draw differently, the second is listed under the key with a hash of
what it draws. It is minted per reference rather than per
def, because an `orient="auto"` start depends on the reference. `wzl:inset` restores the inset; without it the inset is
0. A reference to a marker neither registered nor defined warns and is dropped.

## Stylesheets

Every property an element sets is read, or is named once in `warnings` where
dropping it shows: `filter`, `mask`, `mix-blend-mode`, `paint-order`, and any
property or attribute this package does not know. One at its default, and one of
another program's (`inkscape:label`, `-inkscape-stroke`, `data-*`), is passed
over. A shape's geometry (`width`, `r`, `d`, …) and `transform` are read from CSS
as well as from their attributes.

`<style>` rules cascade with the presentation attributes and `style=""`. A parse
is one static render, so `@media` and `<style media>` are answered once, against
a fixed environment: a `screen` whose viewport is the root's `width`/`height`,
its `style` attribute's over its attributes' (else its `viewBox`, else 300 × 150),
the same viewport its percentages read, `prefers-color-scheme: light`, and no
hover or pointer. Pass `parseSvg(svg, { media: { prefersColorScheme: 'dark',
width: 1200 } })` to render for different media; `evaluateMediaQuery` answers a
query against the same environment.

`@supports` asks whether this parser honors a declaration, not whether a browser
parses it: `(fill: red)` holds, `(display: grid)` and `(clip-path: url(#c))` do
not, because nothing reads them from a stylesheet. `@import` is not fetched, and
each one is reported in `warnings`. Rules inside other at-rules are skipped.

`@container` size queries are answered against the root `<svg>`, the one box a
parse knows the size of: the same viewport `@media` sees. They apply to its
descendants when the root declares `container-type: size` or `inline-size`
(or the `container` shorthand), by name when the query gives one. An `em` in a
query is of the root's font size. A style query never holds.

## Raster images

`<image>` parses to an `SvgImageNode` holding the `href` verbatim — an
external URL or a `data:` URI — plus a box. The package never fetches or
decodes it, so an external URL round-trips as a reference and resolves only
when something downstream loads it. `unpackSvgFiles` maps the node onto the
kit's `kit:image` painter (`data.image.src`), which does load it.

A source rect and flips (`source`, `flipX`, `flipY`) are written as a nested
`<svg viewBox>` viewport and read back as the same node. `unpackSvgFiles`
carries them onto `data.image` under the same names, and `svgImageFromKit`
writes a `kit:image` leaf back as an `SvgImageNode`.

`preserveAspectRatio` is not modeled. The box is taken literally on the way
in (a non-`none` value warns) and written back as `none`, so a source file
that relied on letterboxing imports stretched.

## Writing an animated SVG

`@weasel-js/svg/animate` writes nodes and an animator `Clip` as one SVG that plays with no script:
`serializeCssAnimatedSvg` as CSS keyframes, `serializeSmilAnimatedSvg` as SMIL `<animate>` elements.
Both take `serializeSvg`'s options.

```ts
import { serializeCssAnimatedSvg } from '@weasel-js/svg/animate';

const svg = serializeCssAnimatedSvg(nodes, {
  version: 1,
  loop: true,
  tracks: [{ kind: 'sampled', target: 'line.trim.end', keys: [{ t: 0, value: 0 }, { t: 800, value: 1 }] }],
}, { reducedMotion: 'end', onWarn: console.warn });
```

A track named `<id>.<property>` moves that property of the node with that id, and loops as the clip
does. A presentation property (`opacity`, `fill`, `stroke-width`, `visibility`, …) moves on any
node, and `d` on a path; a track on anything else is skipped with a warning. A path whose stroke is
drawn by elements of its own (a nib, per-vertex widths, an inner or outer stroke) moves whole with its
opacity, visibility, and display, and its fill moves too, but a track on its stroke is skipped with a
warning. A trim,
`<id>.trim.start` and `<id>.trim.end`, is drawn as one dash on `pathLength="1"`, so it needs a
stroked node written as one `<path>` with one subpath to draw, since SVG starts a dash again on each, and
no markers, which a dash does not move; a trim on any other is skipped with a warning. While the trim is
empty the dash lies off the path, and the node's fill and visibility stay as they are. The node's own trim sets where an edge with no track rests, and
its own dash gives way to the trim's. `dashTracksOf(clip)` gives that lowering on its own.

Without a `viewBox`, the document frames everything the clip inks, at rest and at every key: path
data, a stroke's width, joins, and caps, a font size, letter spacing, and a hidden node that a `display`
track shows, out to where an easing overshoots. It is one box for the whole animation, so a drawing
that grows starts smaller in its frame. Anything `decorate` adds is not measured: pass a `viewBox`
that holds it.

`reducedMotion: 'end'` shows a viewer whose system asks for reduced motion each animated property at
its value at the clip's end, with no animation; the default, `'animate'`, plays it for everyone.
SMIL has no media query, so a SMIL file always plays.

## Writing XML by hand

`escapeAttr(s)` and `escapeText(s)`, from `@weasel-js/registry`, are the escaping this package writes XML
with, for a caller writing its own. Both write the characters XML 1.0 cannot
hold, even as references, as U+FFFD, and turn a vertical tab or form feed into
a line break. `escapeAttr` also writes tabs and line breaks as references, since a
parser reads a literal one in an attribute as a space.

## License

MIT
