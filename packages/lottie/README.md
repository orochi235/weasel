# @weasel-js/lottie

Reads a [Lottie](https://lottiefiles.github.io/lottie-docs/) animation into `@weasel-js/svg` nodes
and a `@weasel-js/animator` clip, and writes a clip, with the nodes it moves, as a Lottie animation:
the JSON a Lottie player such as lottie-web plays.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/lottie).

```sh
npm install @weasel-js/lottie
```

## Reading an animation

`readLottie` gives what `parseSvg` gives for an animated SVG, so the SVG import's drafting and
binding put it in a scene and play it:

```ts
import { bindClip } from '@weasel-js/animator';
import { svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts } from '@weasel-js/svg';
import { readLottie } from '@weasel-js/lottie';

const imported = readLottie(json, { onWarn: console.warn });
const drafts = svgNodesToKitDrafts(imported, nextId);
for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition })) scene.add(spec);
const binder = svgClipBinder(scene, imported, drafts, { trims: animator.trimOverrides });
animator.timeline(bindClip(imported.clip, binder));
```

The clip loops over the animation's frames, each key at `frame / fr * 1000` ms, eased by the
tangents of the key before it (a hold is an end step). Tracks are named as the SVG import names
them, each node's id taken from the layer, group or item's name:

| Lottie | Read as |
|---|---|
| shape layers, groups, paths, rectangles, ellipses, stars and polygons | groups and path nodes; a moving outline is a `<id>.d` track |
| fills, strokes, linear and radial gradients, dashes | the paths' paints; `<id>.fill`, `<id>.fill-opacity`, `<id>.stroke`, `<id>.stroke-opacity`, `<id>.stroke-width` |
| trims | the stroke's trim; `<id>.trim.start`, `<id>.trim.end` |
| layer and group transforms | a group per moving part; `<id>.transform.translate`, `.rotate`, `.scale`, `.skewX` |
| layer and group opacity | `<id>.opacity` |
| solid and null layers, parenting | a filled rectangle; a parent's transform lent to each child |
| in and out points | a nested timeline track's `window`, hiding the layer through `<id>.display` |
| markers | the clip's `ranges`, by name |
| precompositions, start time, stretch, time remap | a group of their layers on a nested clock: its `at`, `rate` (below 0 for a reversed one), or `remap` |

What it cannot carry is said through `onWarn`, once each, and skipped: expressions (their own value
is read), masks, mattes, effects, blend modes, image, text and other layer types, modifiers such as repeaters and
merges, auto-orient over a position whose x and y move apart, and a group's opacity
over overlapping paths, which fades each path on its own. Fields it does not know are named in one
warning.

## Writing a clip

```ts
import { parseSvg } from '@weasel-js/svg';
import { writeLottie } from '@weasel-js/lottie';

const nodes = parseSvg('<svg><path id="line" d="M0 0 L100 0" stroke="#000"/></svg>');
const json = writeLottie(nodes, {
  version: 1,
  loop: true,
  tracks: [{ kind: 'sampled', target: 'line.trim.end', keys: [{ t: 0, value: 0 }, { t: 800, value: 1 }] }],
}, { fps: 60, onWarn: console.warn });
```

Tracks are named `<id>.<property>`, as the SVG writers in `@weasel-js/svg/animate` name them.

| Track | Lottie |
|---|---|
| `<id>.opacity` | the layer's opacity, in percent |
| `<id>.trim.start`, `<id>.trim.end` | a trim of the stroke, fractions of the path's length written in percent, its subpaths laid end to end and trimmed as one; an edge with no track rests at the stroke's own trim |

Each drawn path is one shape layer holding its subpaths, its solid stroke with its dashes, and its
solid fill; the
last path drawn is the first layer, since Lottie draws its first layer on top. Group transforms and
rotations are baked into the geometry, a stroke's width scaled with them, except a transform that
scales unevenly or skews, which the path's group carries so its stroke and trim follow it as SVG's
do; the canvas is the
drawing's bounds unless `viewBox` gives another. Keys become frames
at `t / 1000 * fps`. A bezier easing becomes the keyframe's tangents, a single end step a hold,
and any other easing the keyframes that trace it. The clip's `ranges` become markers.

Lottie has no field for how often an animation plays, and players loop, so a clip that does not loop
warns. So does anything else the animation cannot carry: a gradient, an arrowhead or other stroke marker, a
text node, a group's clip path,
a group's opacity over overlapping paths, a stroke kept the same width on screen, a track on
another property or on an id no path has. Each warning is said once, through `onWarn`.

`lottieShapesOf(path)` gives a path's subpaths as Lottie beziers on their own.
