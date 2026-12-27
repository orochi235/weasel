---
packages: [svg, lottie]
---

# 8.11 Motion from files

An animated SVG or a Lottie file reads in as two things: SVG nodes, which become a scene's nodes as any SVG import
does, and a **clip** ([§8.4](04-timelines-and-clips.md)) whose tracks name what they move by the id of the node that
moves, `<id>.<property>`. A binder over the scene turns those names into targets, and `bindClip` makes the clip a
live timeline for `animator.timeline`. Going out, a clip and the SVG nodes it moves are written as an SVG animated
by CSS or by SMIL, or as a Lottie animation.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/svg` | `parseSvg`, whose `ParseResult` holds the read clip, `animatedShapes`, and `animatedTransforms`; `svgClipBinder`; the types `SvgClipBinderOptions`, `SvgClipScene`, `SvgTrimTargets`, `AnimatedShape`, `AnimatedTransform`, `SvgAnimatedFrom`, and `SvgAnimatedPaint`. | Peers `@weasel-js/animator`, `@weasel-js/core`, `@weasel-js/export`, and `@weasel-js/text-tools`, none optional. |
| `@weasel-js/svg/animate` | `serializeCssAnimatedSvg`, `serializeSmilAnimatedSvg`, `dashTracksOf`; the types `CssAnimatedOptions` and `TrimEdges`. | As the root. |
| `@weasel-js/lottie` | `readLottie`, `writeLottie`, `lottieShapesOf`; the types `LottieImport`, `ReadLottieOptions`, `WriteLottieOptions`, and the Lottie subset in `types.ts` (`LottieAnimation`, `LottieShapeLayer`, `LottieGroup`, `LottieKeyframe`, `LottieScalar`, and the rest). | Peers `@weasel-js/animator` and `@weasel-js/svg`. |

Nothing on this page needs React. The read side lives in `@weasel-js/svg`'s root, beside the static import; the
`animate` subpath holds the writers only.

Neighbors: the clip format, `bindClip`, `toClip`, and `sceneClipTargets` are [§8.4](04-timelines-and-clips.md);
clocks are [§8.1](01-clocks.md) and the animator [§8.2](02-the-animator.md); pose targets on a scene are
[§8.5](05-animating-a-scene.md). SVG's static import and export are [§9.3](../09-data-in-and-out/03-svg.md) and Lottie's
[§9.7](../09-data-in-and-out/07-lottie.md); saving a scene is [§3.19](../03-the-scene/19-saving-and-loading.md). The
guide teaches file clips in [Chapter 43](../../43-clips-rigs-and-skins.md).

## Track names

Every reader and writer here names a sampled track's `target` by node id and property, and `svgClipBinder` resolves
the same names.

| Name | Moves |
|---|---|
| `<id>.<attribute>` | A presentation attribute or a shape's geometry attribute (`opacity`, `fill`, `stroke-width`, `r`, `points`, `d`, …). |
| `<id>.transform.<type>` | One SMIL `<animateTransform>` of `type` (`translate`, `scale`, `rotate`, `skewX`, `skewY`), its numbers as the type takes them: `rotate` is `[angle, cx, cy]`. |
| `<id>.transform.<type>.<n>` | The element's `n`th `<animateTransform>` of that type, `n` from 2; the first keeps the plain name. |
| `<id>.transform.motion` | An `<animateMotion>`'s point, in the element's parent's space, and where it turns, the angle it turns the element to: `[x, y, angle]`. |
| `<id>.transform.css:…` | A CSS animation of the whole `transform`, its numbers read by the schema after `css:`. |
| `<id>.display` | Shown at 1, hidden at 0; a Lottie layer's window uses it as a nested track's `shown`. |
| `<id>.trim.start`, `<id>.trim.end` | The edges of a stroke's trim, as fractions of its path's length. |

Colors are RGBA in 0..1. An animated `d` names the interpolation `svg-path`, and a CSS animation of a color whose
alpha changes names `svg-color`, which mixes two premultiplied; the binder supplies both. A `fill` or `stroke` value of the
empty list is the element's own paint, where that is no color: `none`, or a gradient. A Lottie id
never holds a dot: the reader writes `_` for one, and `#2`, `#3`, and on for an id already taken.

## Reading animated SVG

`parseSvg` reads the document's SMIL and its CSS animations into `ParseResult.clip`, or leaves `clip` out where
there is none. What the clip cannot carry is a string in `warnings`; nothing is dropped without one. An animated
element with no `id` is given one: `smil-1` and on for SMIL, `css-1` and on for CSS.

| `ParseResult` field | Holds |
|---|---|
| `clip` | The `Clip`. |
| `animatedShapes` | Each shape the clip animates, by id, as written before the parse lowered it: `{ tag, geometry, matrix, evenodd? }`. The binder lowers a sampled geometry value against it. |
| `animatedTransforms` | Each element whose `transform` the clip animates, by id: `{ above, own, unbaked?, stack? }`. `stack` lists its `<animateTransform>`s in the order SMIL ranks them, by begin and then document order; an `additive="sum"` one composes onto what comes before it, and any other replaces it. |

**How the clip loops.** Where every track repeats forever from 0 on one period, the clip loops on that period.
Otherwise a SMIL animation that repeats forever loops in a nested timeline of its own and the clip's `duration` is
`null` (for good), while a CSS animation that repeats forever is read as one period, with a warning.

### SMIL

Read from `<animate>`, `<set>`, `<animateTransform>`, `<animateColor>`, and `<animateMotion>`. The element animated
is the one its `href` (or `xlink:href`) names in this document, else its parent.

| Attribute | Read as |
|---|---|
| `values`, `from`, `to`, `by` | One pass's values. Without `from`, the target's own value starts it; a `by` adds onto it. |
| `calcMode` | `linear` (default), `discrete` (an end step, `{ steps: 1 }`), `spline` (with `keySplines`, a bezier into each key), `paced` (timed by the values' distances; `keyTimes` ignored, as SMIL ignores them). `<animateMotion>` defaults to `paced`; a `<set>` is discrete. |
| `keyTimes` | Each value's place in the pass. Must run from 0 in order, and end at 1 where the values interpolate; otherwise the animation is not read. |
| `begin`, `end` | Lists of offsets, another animation's `begin` or `end` with an offset, and `<id>.repeat(n)`. Each begin opens an interval of its own. |
| `dur`, `repeatCount`, `repeatDur`, `min`, `max`, `restart` | The active interval. `indefinite` is forever. A `min` past the active duration is warned of and left out. |
| `fill` | `freeze` holds the last value until the animation begins again; otherwise the track lets go to the target's own value at its end. Where the target has none to go back to, it holds its last value, warned. |
| `additive`, `accumulate` | `sum` adds onto the value under it, as does a `by`-only animation; ignored for a `<set>` and a `to`-only animation. |
| `path`, `<mpath>` | `<animateMotion>`'s path, keyed at its points with curve handles and paced (`pace: 'stop'`). |
| `keyPoints` | Along a motion path with a `calcMode` other than `paced`, how far along it the element is at each of `keyTimes`: the path is split there, every point of it between two timed by its distance, and a spline's easing cut at those points. Ignored where paced, as SMIL ignores it. |
| `rotate` | `auto` and `auto-reverse` turn the element to face along its path, through the track's `face` (`@weasel-js/animator`); a number turns it to that angle, as the SVG spec says (Chromium leaves it unturned). |

Several animations of one attribute composite: the later begin lies over the earlier, a summing one with
`composite: 'add'` where the value is a number, an opacity, or a list, and `'replace'` otherwise.

| Not carried | Becomes |
|---|---|
| A begin or end on an event, an access key, a wall clock, `indefinite`, or a script | Never begins or ends there. |
| A begin or end timed by an id that is no animation, an animation with no time the import knows, an end that never comes, or a repeat never reached | Never begins or ends there. A begin or end timed by an animation that begins more than once is timed by its first begin. |
| An `href` to another document | Not read. |
| `rotate="auto"` where `keyPoints` run back along the path, or jump under `discrete` | Faces the way it moves, not the path's own direction there. |
| `keyPoints` over `values` rather than a path | Moves through its values by `keyTimes`. |
| A `calcMode` of `discrete` or `spline` along a motion path with no `keyPoints` | Moves at one speed. |
| `accumulate` over a repeat that never ends, on anything but numbers and lists | Each repeat starts from its first value. |
| Adding onto a value the import cannot read, or a kind that cannot be summed | Replaces it. |
| A `to` animation over another animation of the attribute | Starts from the attribute's own value. |
| A `dur` that is 0, negative, or unreadable, or an `end` at its begin | Plays nothing. |

### CSS animations

Each `@keyframes` property an element's `animation` moves becomes a sampled track: `<id>.<property>`, or
`<id>.transform.css:…` for `transform`. Read from the cascade's longhands (`animation-name`, `-duration`,
`-timing-function`, `-delay`, `-iteration-count`, `-direction`, `-fill-mode`, `-composition`), the `animation`
shorthand expanding to them.

| Longhand | Read as |
|---|---|
| duration, delay | ms. A negative delay is cut at 0. A duration of 0 makes no track. |
| iteration-count | Passes laid out as keys; a fractional count is cut where it ends; `infinite` loops. |
| direction | `normal`, `reverse`, `alternate`, `alternate-reverse`; an alternating loop's period is two passes. |
| fill-mode | Before the delay, the first value only for `backwards` or `both`; after the end, the element's own value for `none` or `backwards`. |
| timing-function | `linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`, `cubic-bezier()`, `step-start`, `step-end`, `steps()` with any jump term, and `linear()`, each as a clip key easing. |
| composition | `replace`; `add` and `accumulate` sum onto the element's own value or onto an earlier animation of the property, for numbers and lists. |

Of two animations of one property, the later in the list stands, or adds onto the earlier where it composites.

| Not carried | Becomes |
|---|---|
| A property read as a string, or a value the import cannot read | Not read. |
| An `animation` naming no `@keyframes` | Warned; no track. |
| A transform function the import does not read, or a transform through a matrix with no inverse | Not read. |
| An `accumulate` transform whose functions differ from the element's own | Read as `add`. |
| Compositing onto another animation where the kind cannot be summed | Replaces it. |
| A `transform-origin` the import cannot place | Turns about 0 0. |

## Playing what was read

`svgClipBinder(scene, parsed, drafts, options?)` answers a `ClipBinder` for `parsed.clip` over a scene holding the
nodes `svgNodesToKitDrafts` drafted from the same parse, ids and all. `parsed` is
`Pick<ParseResult, 'clip' | 'animatedShapes' | 'animatedTransforms'>`, so a `LottieImport` serves as well. `scene` is
an `SvgClipScene`; a `Scene` of the drafts' poses satisfies it.

| Name | Target |
|---|---|
| `<id>.opacity` | Fades every leaf the element reaches, a group's included. |
| `<id>.fill-opacity`, `<id>.stroke-opacity` | That shape's paint opacity. |
| `<id>.fill`, `<id>.stroke` | A solid color on the element and every node taking that paint from it (`animatedFrom`). |
| `<id>.stroke-width`, `<id>.stroke-dasharray`, `<id>.stroke-dashoffset` | That stroke length, on each node through its own scale, and a dash or its offset through the `pathLength` its shape states. |
| `<id>.<geometry>` | A shape's geometry (`r`, `cx`, `width`, `points`, `d`, …), against its `animatedShapes` record. |
| `<id>.transform.<type>`, `.<type>.<n>`, `.motion`, `.css:…` | The pose of every leaf the element's transform reaches, a text's and an image's included. |
| `<id>.display` | Shows the element at 1; hides it and every leaf under it at 0. |
| `<id>.trim.start`, `<id>.trim.end` | With `options.trims`, the edges of the element's stroke trim. |

The binder's `interpolate` holds `svg-path` and `svg-color`. Any other name answers `undefined` from the binder's own lookup and
goes to `options.target`.

| `SvgClipBinderOptions` field | Default | Meaning |
|---|---|---|
| `target` | none | Resolves a name the binder does not. |
| `trims` | none | An `SvgTrimTargets`, `{ target(id, edge) }`, where the trim names go: an animator's `trimOverrides` is one. Without it they go to `target`. |

The sequence, as `packages/lottie/src/play.fixture.ts` runs it:

```ts
const imported = readLottie(json, { onWarn });          // or parseSvg(text)
const drafts = svgNodesToKitDrafts(imported, () => `n${++n}`);
for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition })) scene.add(spec);
const binder = svgClipBinder(scene, imported, drafts, { trims: hosted.animator.trimOverrides });
const timeline = hosted.animator.timeline({ ...bindClip(imported.clip, binder), autoplay: false });
```

## Writing animated SVG

`serializeCssAnimatedSvg(nodes, clip, opts?)` and `serializeSmilAnimatedSvg(nodes, clip, opts?)` write `nodes` as
`serializeSvg` does, with `clip` added as CSS keyframes or SMIL elements, and answer the document as a string. Each
names tracks as the reader does, so a written file reads back to the same names. `opts` are `serializeSvg`'s
`SerializeOptions`; `opts.decorate` is kept and added to, and each warning is said once through `opts.onWarn`.
Keyframe names and `#id` selectors are global to a page, so two documents inlined in one page each take an
`opts.idPrefix` of their own, which begins every id and every keyframe name written.

Both writers plan alike:

- **Event and nested timeline tracks are skipped**, with one warning. Only sampled tracks are written.
- **A pass** is the clip's `duration`, else its last key's time. It plays as often as `loop` says: `true` forever,
  a number that many times, else once.
- **Transform tracks are skipped**: neither writer writes a transform yet.
- **A track is skipped**, warned, when it names no property, names an id no node has, moves a property the format
  cannot animate on that kind of node, or holds a value with no text form. Keys outside the pass are dropped. A
  target's property is the part after its last dot, or `trim.start` / `trim.end`, so an id may hold dots.
- **What moves**: SVG's presentation properties (`opacity`, `fill`, `stroke` and its lengths and opacities,
  `visibility`, `display`, `color`, and the font and spacing properties) on any node, and `d` on a path written as
  one `<path>` of its own geometry: not an outline, not several elements, and not a stroke trim cut into it. On text
  with an inner or outer stroke, only `opacity`, `visibility`, and `display`.
- **Values**: a number, a string, or a list of numbers, to 4 decimals (a dash to 7); a four-number color as `rgba()`.
  Path data whose commands match blends number by number under an easing written as points.
- **A track of one key**, or a pass of 0 ms, holds that value throughout. Keys are held out to 0 and to the pass's
  end.
- **Trims** become dashes. `dashTracksOf(clip, restOf?)` replaces each node's `<id>.trim.start` and `<id>.trim.end`
  with `<id>.stroke-dasharray`, `<id>.stroke-dashoffset`, and, where the trimmed span is ever empty,
  `<id>.visibility`, and answers `{ clip, trimmed }`; `trimmed` names the nodes to draw on `pathLength="1"`. The new
  tracks are keyed where either edge has a key, and sampled through a span where the edges move by different
  easings. An edge with no track rests where `restOf(id)` puts it (a `TrimEdges`, `[start, end]`), else at 0 or 1;
  an edge holding anything but numbers is left as it is. A trim on a node not written as one stroked `<path>`, or
  holding anything but numbers, is skipped; a stroke's own dashes are dropped from a trimmed node.

| | `serializeCssAnimatedSvg` | `serializeSmilAnimatedSvg` |
|---|---|---|
| Writes | One `@keyframes <id>-<prop>` per node and property, run by a `#id` rule: `animation: <name> <pass>ms linear <count> both`. | One `<animate>` per node and attribute inside the node's element, with `dur`, `repeatCount`, and `fill="freeze"`; a still track is a `<set>`. |
| Lengths and paths | `stroke-width`, `font-size`, `letter-spacing`, `word-spacing` in `px`; `d` inside `path()`. | As text. |
| Easing | Each keyframe's `animation-timing-function`: `cubic-bezier()`, `steps()`, `linear()`; any other curve sampled into `linear()`. | `calcMode` `spline` with `keySplines` for a bezier inside 0..1, `discrete` for an end step of 1; any other curve written as inserted values. |
| Bounce easings | Split exactly into bezier keyframes. | Split exactly into spline values. |
| Refuses | None beyond the plan. | A value holding `;`, which a values list cannot. Values that do not lerp under an inserted curve are written linear. |
| Reduced motion | `opts.reducedMotion`: `'animate'` (default) plays for everyone; `'end'` shows each property at its end value under `@media (prefers-reduced-motion: reduce)`. | Plays for everyone; SMIL has no media query. |

## Reading Lottie

`readLottie(json, opts?): LottieImport` reads a Lottie animation, an object or its JSON text, into what `parseSvg`
gives: a `LottieImport` is a `ParseResult` whose `clip` is always set, plus `fps`. Text that is not JSON throws, as
`JSON.parse` does. `opts.onWarn` hears each thing the import cannot carry, once; the same strings are in `warnings`.

| Field | Value |
|---|---|
| `nodes` | The layers as SVG groups, bottom first, as Lottie draws its first layer on top. |
| `clip` | `loop: true`, `duration` of `op − ip` frames in ms. Keys sit at `frame / fr * 1000` ms; an `ip` other than 0 puts the tracks in a nested timeline starting `ip` frames early, so the clip's 0 is frame `ip`. Tracks naming a node that draws nothing are pruned. |
| `fps` | `fr`; 60, warned, where the file gives none. |
| `animatedShapes`, `animatedTransforms` | The records `svgClipBinder` reads, for drawn nodes only. |
| `viewBox`, `width`, `height`, `title` | `0 0 w h`, `w`, `h`, and `nm`. |

| Lottie | Becomes |
|---|---|
| Shape (`ty` 4), solid (1), and precomposition (0) layers | Drawn; a solid as a filled rect of `sw` × `sh`. A precomposition with `w` and `h` and no mask is clipped to them. |
| Null layer (3) | Not drawn; lends its transform to layers parented to it. |
| Parenting (`parent`) | Each ancestor's transform wraps the layer. |
| `ip`, `op` of a layer | A nested timeline track windowed to them, `<id>.display` as its `shown`. |
| `st`, `sr` of a precomposition | A nested timeline at the start time, at rate `1 / sr`. |
| `tm`, time remap | The nested track's `remap`; with more than two keys, straight runs between them, warned where they ease. |
| Transform `p` (joined or split), `r`, `sk`, `s`, `a` | Nested groups, position outermost, then rotation, skew, scale, and the anchor taken away; each moving part a group with an `<gid>.transform.<type>` track. |
| Layer and group opacity | `<id>.opacity`. A group fading more than one leaf fades each leaf, warned: overlaps show through. |
| `sh`, `rc`, `el`, `sr` (path, rect, ellipse, star) | A path; a moving outline is an `<id>.d` track with `svg-path`. Keys of different vertex counts jump halfway. |
| `fl`, `st` | Solid fill and stroke; color `<id>.fill` / `<id>.stroke`, opacity `<id>.fill-opacity` / `<id>.stroke-opacity`, width `<id>.stroke-width`. |
| `gf`, `gs` | Linear or radial gradient, held at its first value. |
| `tm`, trim | `<id>.trim.start`, `<id>.trim.end`, offset folded in at its first value. |
| Keyframe `o` and `i` | A `{ bezier }` easing; both handles on the diagonal read as linear. |
| Keyframe `h: 1` | An end step, `{ steps: 1 }`. |
| A first key after 0 | Held from 0. |

| Not carried | Becomes |
|---|---|
| Image (2), text (5), audio (6), camera (13), and data (15) layers | Skipped. |
| A matte layer (`td`), masks, a track matte (`tt`), effects | The matte is not drawn; the rest are drawn without. |
| 3D layers, blend modes, auto-orient | Drawn flat, normally, unturned. |
| Expressions | Not run; the value under them is read. |
| Modifiers: merge, round corners, repeater, pucker and bloat, twist, zig-zag, offset | Skipped. |
| A position or anchor moving along a curve (`ti`, `to`) | Moves in a straight line. |
| Dimensions eased apart | A position or scale splits into a part per axis; anything else takes the first dimension's easing. |
| Moving gradients, dashes, skew axis, trim offset | Hold their first values. |
| A radial gradient's highlight | Centered. |
| Several trims, trims per shape, a trim past the path's end | The innermost cuts; shapes are trimmed as one path; cut off at the end. |
| A trimmed fill | Filled whole. |
| Precompositions nested deeper than 32, or a missing one | Skipped. |

## Writing Lottie

`writeLottie(nodes, clip, opts?): LottieAnimation` writes the SVG nodes a clip moves as a Lottie object, version
`5.12.0`, for `JSON.stringify`. Each drawn path is one shape layer, the last drawn first; group transforms and
rotations are baked into its geometry, written by `lottieShapesOf(path)` as one cubic bezier per subpath, except a
transform that scales unevenly or skews, which the path's group carries so its stroke and trim follow it as SVG's do.

| `WriteLottieOptions` field | Default | Meaning |
|---|---|---|
| `fps` | `60` | Frames a second; keys go to `t / 1000 * fps`. |
| `viewBox` | `svgBoundsOf(nodes)` | The canvas, in the nodes' coordinates. |
| `onWarn` | none | Hears each thing it cannot write, once. |

- **What moves**: `<id>.opacity`, keyed on the layer's opacity, and `<id>.trim.start` and `<id>.trim.end` (fractions
  of the path's length), keyed on a trim of its stroke. An edge with no track rests where the stroke's own trim puts
  it. Every other track, and any value that is not a number, is skipped and warned.
- **Easing**: a bezier as `o` and `i` tangents; an end step of 1 as a hold (`h: 1`); bounces split exactly; any
  other curve as inserted keys.
- **Looping**: Lottie players loop and the format has no play count, so a clip that does not loop is warned.
- **Not written**: text and image nodes, a group's clip (its content is written unclipped), gradient fills and
  strokes, colors it cannot read, and a stroke width kept on screen (written as one that scales). A group's opacity
  goes on each path, so overlaps show through; an uneven scale gives the stroke its mean.
- **Trims that cross**: where a trim's start passes its end, Lottie draws the span between them and SVG draws nothing;
  this is warned.

## Read from

In `packages/svg`: `package.json`, `tsup.config.ts`, and in `src/` and its topic folders: `index.ts`, `types.ts` (`ParseOptions`,
`ParseResult`), `animations.ts`, `animationTypes.ts`, `smil.ts`, `smilElement.ts`, `smilTime.ts` (its attribute reads
and warnings), `smilValues.ts` (`smilKind`, `NEUTRAL`), `smilMotion.ts` (its warnings), `cssAnimation.ts`,
`cssAnimationList.ts`, `cssTiming.ts`, `smilBinder.ts`, `smilGeometry.ts` (`SvgClipScene`), the `SvgSceneDraft` doc
in `unpack.ts`, `svgDraftSpecs` in `draftSpecs.ts`, and all of `animate/`: `index.ts`, `plan.ts`, `css.ts`, `smil.ts`,
`easing.ts`, and `trim.ts`. In `packages/lottie`: `package.json`, and in `src/`: `index.ts`, `read.ts`, `types.ts`,
`keyframes.ts`, `shape.ts`, `write.ts`, `play.fixture.ts`, and `read/`: `context.ts`, `layers.ts`, `keys.ts`,
`transform.ts`, `styles.ts`, `shapes.ts`, and `geometry.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: how the SMIL reader lays repeats, freezes, and stacked
intervals onto keys (`packages/svg/src/smil/smilLayout.ts`) and how CSS passes are laid out (`cssKeys.ts`); how each
binder target lowers a sampled value (`smilFades.ts`, `smilPaints.ts`, `smilTransforms.ts`, `smilGeometry.ts`,
`smilDisplay.ts`, `smilReach.ts`); and the Lottie reader's JSON shapes (`packages/lottie/src/read/json.ts`).
