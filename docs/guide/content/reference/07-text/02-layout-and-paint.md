---
packages: [text]
---

# 7.2 Layout and paint

Resolved runs become text on a screen in two steps. **Layout** (`layoutRuns`) breaks the runs into lines and
places every glyph; it reads no paint. **Paint** (`paintRuns`) sorts the placed glyphs into groups a renderer can
draw in one bind, picks the glyph tier for each, and builds the decoration rules. Measuring, hit-testing, the
2D-canvas text path, and text turned into path geometry all read the same layout, so none of them can disagree
with what is drawn.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/text` | Everything on this page. | `@weasel-js/font` as a required peer, for faces, metrics, kerning, and glyph records; `geom`, `paint`, and `registry` as dependencies. |
| `@weasel-js/text/line-break` | `wrapLines`, `endsHyphenated`, `hangs`, and the types `HyphenWidth`, `LangAt`, and `WrappedLine`. | Nothing from a browser, and no font: the caller measures. |
| `@weasel-js/text/test-seams` | `_resetLayoutCacheForTests` (which also empties the fit cache), `_resetBidiWarningForTests`, and `_resetShapingWarningForTests`. | As above. |

Nothing here needs React, a scene, or a renderer. `measureText`, `measuredWidth`, `createMarkdownRenderer`, and
`renderLabel` take a `CanvasRenderingContext2D`; nothing else touches the DOM.

Runs, styles, and resolution are [§7.1](01-runs-and-styles.md). Faces, the glyph tiers, and fallback are
[§7.3](03-fonts.md); the bidi and shaping engines a layout can be given are
[§7.4](04-shaping-and-direction.md). The text draw command a layout becomes is
[§4.1](../04-drawing/01-draw-commands.md#text), and the text node, its painter, and its outline are
[§6.10](../06-editing/10-text-on-a-canvas.md). `Fill`, `Stroke`, and `paintKey` are
[§2.2](../02-foundations/02-paint-and-stroke.md).

## Layout

`layoutRuns(runs, opts)` lays out `ResolvedRun[]` and returns a `LaidOutRuns`. Every coordinate in the result is
relative to the text's own top-left, in world units; the caller translates, which is what lets a text node move
without laying out again. A surrogate pair two runs split is set as one character, in the style of the run holding
its high half. A run whose face has no metrics lays out nothing, warns, and still takes up its source offsets.

| `LayoutRunsOptions` field | Default | Meaning |
|---|---|---|
| `maxWidth` | Required | Wrap width. `Infinity` never wraps. |
| `alignWidth` | `maxWidth` | The box `center` and `right` resolve within, `x = 0` its left edge. With both infinite, a line anchors on its own width: `x = 0` is its midpoint (`center`) or right edge (`right`). |
| `lineHeight` | Required | Multiple of each run's size. |
| `align` | Required | A `TextAlign`. `left` and `right` are absolute; `start` and `end` resolve against the line's direction; `justify` is the start edge plus `justify: true`. |
| `justify` | `false` | Spread each wrapped line across `alignWidth`. Implied by `align: 'justify'`. |
| `direction` | `'auto'` | Base direction of bidi analysis, and what `start` and `end` resolve against. `'auto'` is each paragraph's first strong character, which only a bidi engine finds; with none it reads left to right. |
| `tabSize` | 8 (`DEFAULT_TAB_SIZE`) | Spaces between tab stops, as CSS `tab-size` counts them. |
| `bidi` | The engine given to `registerBidi` | A `BidiEngine`. With none, lines stay in logical order, and right-to-left text warns once. |
| `shaper` | The engine given to `registerShaper` | A `TextShaper`. With none, each code point is its own glyph and pairs are kerned, which is wrong for joining and reordering scripts, and they warn once. Small caps are settled earlier, by `resolveRuns`: pass it the same shaper ([§7.1](01-runs-and-styles.md#resolving-runs)). |

There is no wrap flag and no kerning switch. A layout wraps when `maxWidth` is finite; a text style's `wrap`
decides that one level up, in `textPoseLayoutInput` below. Kerning is always the face's.

### The rules

- **Wrapping** is greedy, at UAX #14 line-break opportunities with the default rules. A line ends at every hard
  break (a CR before an LF counts once) and before any word whose ink would take it past `maxWidth`. Only ink has
  to fit: trailing spaces and tabs hang past the edge. A word wider than the line is never split. Thai, Lao, Khmer,
  and Burmese, written without spaces, also break at the word boundaries `Intl.Segmenter` finds for each run's
  `lang`, as browsers do.
- **A soft hyphen** (U+00AD) is invisible and untracked unless the wrap ends a line there; then it draws the
  face's U+2010, else its U+002D, as CSS `hyphens: manual` does, and the line ends there only if it fits with the
  hyphen.
- **Line height.** Every run on a line shares one baseline. Each code point's inline box reaches its face's ascent
  plus half the leading `lineSize * lineHeight` leaves around ascent and descent, CSS's way; the line runs from the
  highest of these to the lowest, so a line of one face is `fontSize * lineHeight` tall. A face taller than its
  line gets negative leading and overflows rather than growing the line. A face that states no descent reaches
  its ascent alone. A run a relative size shrank holds its line at its `strutSize`. A blank line takes its height
  from the hard break that closed it.
- **`baselineShift`** moves a run's glyphs and its own decoration rules off the shared baseline, and changes
  neither the baseline nor the line's height.
- **Letter spacing** is world units, added after every grapheme cluster of its run, the last on a line
  included, never between a letter and a mark on it, as CSS `letter-spacing` does. It does not scale with
  `fontSize`, it counts toward wrapping, spaces are tracked, and a newline is not.
- **Kerning** comes from the face's pair table, in the left glyph's face and at its size. It pairs across run
  boundaries and reads through a nonspacing mark to its base. None is taken after a hard break, a tab, a color
  glyph, or a run with no metrics, and the first glyph of a line drops the kerning before it. With a
  bidi engine, none is taken between two characters at different levels, and the wrap measures the line without
  it. Inside a shaped run the shaper's advances already hold it, so `kern=0` in a run's
  `fontFeatures` turns it off.
- **Tabs** run from where they start on their line to the next multiple of `tabSize × (space advance + tracking)`
  of the tab's own run; a stop nearer than half a space is skipped. A face with no space glyph counts a space as
  0.25 em.
- **Alignment** places a line by its ink, so hung white space does not offset it.
- **Justification** widens a wrapped line's word gaps (CSS Text's word-separator characters, not the white space
  that opens or ends the line) by equal shares of the slack. On a line with a tab that text follows, only the gaps
  after its last such tab widen, so the text keeps its tab stops. A line closing its paragraph, or one with no gap or
  no slack, keeps `align`, which acts as CSS `text-align-last` here.

### What a layout returns

| Type | Fields |
|---|---|
| `LaidOutRuns` | `lines: LaidOutLineBox[]`, and `bounds: { width, height }`. `width` is the widest line measured to the farthest its non-space cells reach, so a block wrapped at `maxWidth` never reports wider than it; `height` is the line boxes stacked. Not an ink box: a rule or a shifted run can fall outside it. |
| `LaidOutLineBox` | `x0`, `x1`: the line's own span after alignment, not the wrap box. `y0`, `y1`: the full line box. `baselineY`. `cells`: one per code point in logical order (a newline has none). `glyphs`: the same code points as placed glyphs, left to right. `srcEnd`: the source offset past the last cell, the closing caret stop. `justified`. Emitted for blank lines too (`x0 === x1`). |
| `LaidOutCell` | `srcIndex`, `srcEnd`: the UTF-16 span of the source character it was drawn from. `cp`. `x`: its left edge, after alignment. `advance`: the glyph's advance, plus tracking if it closes a cluster, plus a justified share, plus the kerning before the glyph to its right. `level`: the bidi level, 0 with no engine. `drawsInk`. `clusterEnd`: whether a caret may stop after it. |
| `PlacedGlyph` | `run`, `cell`, `cp`, `fontSize` (its own, which small caps sets below its run's), `resolved` and `metrics` (the tier serving it), `font` and `glyph` (its atlas and record, `null` on the outline tier), `shaped`, `x` (the pen), `baselineY` (with its run's shift), `advance`, `step` (how far the pen moved past it), and `rotate`. |

- **Cell `x` is not monotonic** once a bidi engine reorders a line: cells stay in logical order. Sort on `x` for
  visual order, and never read `cells[i + 1].x` as a cell's right edge.
- **A caret stop** is a cell's `x`, plus the line's `x1` at `srcEnd`. Cells sharing a source span (the two `S`s of
  an uppercased `ß`) have no stop between them.
- **`drawsInk`** is a property of the character and the face, not of one call: false for a space and for a code
  point no tier could serve, true for a zero-advance combining mark.

### Line breaking

| Export | Answers |
|---|---|
| `lineBreakOpportunities(cps)` | A `Uint8Array` of `cps.length + 1`: before each code point, `NO_BREAK` (0), `BREAK_ALLOWED` (1), or `BREAK_MANDATORY` (2). Position 0 never breaks and the end always does. `cps` is code points, not UTF-16 units. Untailored UAX #14, Unicode 16.0.0. |
| `isHardLineBreak(cp)` | Whether a line must end after `cp`: LF, VT, FF, CR, NEL, U+2028, or U+2029. |
| `hangs(cp)` | Whether `cp` is white space that hangs at a line's end: a space or a tab. |

### The layout cache

`cachedLayoutRuns(runs, opts, use = 'keep')` is `layoutRuns` remembered, and the entry point the renderer,
measurement, and hit-testing all use. **Its result is shared: treat it as immutable.**

- **Two keys, tried in order.** The identity of the `runs` array, held weakly, with up to
  `LAYOUT_CACHE_VARIANT_LIMIT` (8) option sets per array, dropped all at once past that. Then the runs' content,
  hashed and compared field by field, in a least-recently-used list of `LAYOUT_CACHE_STRUCTURAL_LIMIT` (64). Each
  entry is one set of resolved options and engines.
- **What a layout key leaves out.** Position, and everything that changes only what is drawn: a run's `fill`,
  `stroke`, `underline`, `strikethrough`, and `overline`. Two runs arrays that differ only there share one layout,
  which is why a recolor never lays text out again.
- **A run must not change once laid out.** The structural list holds the runs it compares later runs with.
- **Fonts.** Every lookup compares `faceGeneration()` and drops everything when it has moved. A deferred glyph bake
  does not move it, since it moves no pen.
- **`CacheUse`.** `'keep'` may hold the result for good. `'read'` is done with it before its next call into the
  text caches, which lets the cache give its arrays to the next layout once nothing else can reach it.

| Function | Does |
|---|---|
| `evictRuns(runs)` | Forget what the layout and paint caches hold for `runs`, which will not be laid out again. Passing them later is only a miss. |
| `evictRunsForRefill(runs)` | The same, for runs about to be rewritten in place, leaving the array filed. Call it before the first write to the array or any run in it. |
| `textEngineGeneration()` | A counter `registerBidi` and `registerShaper` move whenever the registered engine changes, for a cache of its own to compare with `!==`. The layout cache compares the engines themselves. |

### Laying out a text pose

A `TextPose` is a text node as every reader of it sees it: `x`, `y`, `width`, `height`, `text`, and optionally
`runs` (whose plain text must equal `text`), `style`, `fill`, `stroke`, `verticalAlign` (default `'top'`), and
`fit` (default `'none'`). The pose box is a layout box: its width is always what `align` resolves within, and the
wrap width only when the style sets `wrap`.

| Function | Answers |
|---|---|
| `textPoseLayoutInput(pose, scale = 1)` | `TextPoseLayoutInput`: `{ style, runs, opts, fitScale }`, the resolved style and runs and the layout options. `maxWidth` is `pose.width` under `wrap`, else `Infinity`; `alignWidth` is `pose.width`. Empty `runs` fall back to `text`. Under `fit: 'shrink'`, `style` and `runs` come back already scaled by `fitScale`. |
| `layoutTextPose(pose, scale = 1)` | `TextPoseLayout`: `{ laid, x, y }`, the cached layout and its world origin, `pose.y` moved by `verticalAlign`. `laid` is shared. |
| `textFitScale(pose, scale = 1)` | What `fit` scales the pose's text by: 1 unless it shrinks. |
| `verticalAlignOffset(align, boxHeight, textHeight)` | How far down a block sits in its box: 0 for `'top'`, for an undefined `align`, or with no `boxHeight`; half the slack for `'center'`; all of it for `'bottom'`. `TextVerticalAlign` is those three. |

`scale` is the view scale a `{ px }` size or tracking resolves against. Everything after it is world units, so a
caller that measures, hit-tests, and paints one pose passes the same `scale` to each.

### Shrink to fit

`TextFit` is `'none'` or `'shrink'`. Shrinking scales every size, tracking, baseline shift, strut, and stroke in
the text by one factor, never above 1, to the largest at which its lines fit the box's width and height, wrapping
at the box width when the style wraps. The factor is found by binary search to within `TEXT_FIT_TOLERANCE`
(1/1024 of itself), at most 26 layouts, and remembered for 64 inputs until a face lands. A box nothing fits takes
the smallest factor tried rather than drawing no text.

`bakeTextFit(pose, scale = 1)` writes the factor into the pose's own sizes (the style's `fontSize` and
`letterSpacing`, each run's, and every stroke's width, dash, and dash offset) and drops `fit`, for a reader such
as an export that writes sizes out rather than laying text out. It lays out into the same lines.

## Measurement

| Function | Answers |
|---|---|
| `measureTextBounds(text, style?, opts?)` | `{ width, height }` of one unstyled string as the renderer lays it out, in the units of `style.fontSize`. A copy, never the cached object. The face must be registered and loaded; an unregistered family measures as fallback draws it, and warns. |
| `textLineBoxes(pose, opts?)` | One world-space `Rect` per line, in layout order, from `layoutTextPose`. Each spans the line's cells and inked glyphs less the white space it hangs, and its full line box vertically: a line box, not an ink box, so an `x` is as easy to click as an `X`. |
| `fitBoxToText(pose, opts?)` | A new pose sized to its text; `x` and `y` kept. `axis: 'height'` (default) keeps `width`, wraps inside the horizontal padding when the style wraps, and sets `height`. `axis: 'both'` lays out without wrapping and sets both. `fit` is ignored, since the box follows the text. |
| `caretIndexAt(x, y, pose, opts?)` | The source offset (0 to `text.length`) a world point puts the caret at. Above the first line is its first offset, below the last is the end. Within a line the caret takes the side of the character under `x` that its cell's midpoint puts it on, right-to-left cells included; a grapheme cluster, and the cells of one source character, are one stop. Honors `runs` and `verticalAlign`. |
| `textPoseContainsPoint(x, y, pose, opts?)` | Whether the point is inside the pose rect grown by `padding`: the coarse test for click-to-edit. |
| `graphemeEnds(text, into?)` | UTF-16 offsets just past each grapheme cluster, ascending, the last being `text.length`: the unit letter spacing counts. Without `Intl.Segmenter`, every code point is a cluster. |
| `visualGraphemes(graphemes, direction, bidi?)` | One paragraph's graphemes in display order, left to right under `'ltr'` and right to left under `'rtl'`, mirrored in a right-to-left stretch; graphemes holding only bidi controls drop out. With no engine, logical order. |
| `joiningRuns(graphemes)` | The graphemes with each stretch of joining letters (Arabic, Syriac, N'Ko, Mongolian, and the other joining scripts) merged into one string, to be shaped together. A zero-width non-joiner ends a stretch. |

| Option | Of | Default | Meaning |
|---|---|---|---|
| `maxWidth` | `MeasureTextBoundsOptions` | `Infinity` | Wrap width. The style's `wrap` is not read. |
| `alignWidth` | `MeasureTextBoundsOptions` | `maxWidth` | The box alignment and justification run across. |
| `lineHeight` | `MeasureTextBoundsOptions` | The style's | Overrides the multiplier. |
| `fitBox` | `MeasureTextBoundsOptions` | None | `{ width, height }`: measure at the size `fit: 'shrink'` sets in a box this size. |
| `scale` | `MeasureTextBoundsOptions`, `TextLineBoxesOptions`, `CaretIndexAtOptions`, `FitBoxToTextOptions` | 1 | The view scale `{ px }` sizes resolve against. |
| `padding` | `TextLineBoxesOptions` | 0 | World units added on every side of each box. |
| `includeEmpty` | `TextLineBoxesOptions` | `false` | Keep zero-width boxes for blank lines, so indices match the laid-out lines. |
| `axis` | `FitBoxToTextOptions` | `'height'` | `'height'` or `'both'`. |
| `padding` | `FitBoxToTextOptions` | 0 | A number for all four sides, or `{ x?, y? }`. |
| `padding` | `PointInTextPoseOptions` | 0 | World units around the pose rect. |

### On a 2D context

`measureText(ctx, text, maxWidth, style)` wraps one string at the opportunities `layoutRuns` wraps at, measuring
with `ctx`, for a caller that paints with `fillText`. The caller sets `ctx.font` first (`fontString(style)`). It
returns `MeasuredText`: `lines` (the text as drawn, after `textTransform`, without the hung white space or the
hard break), `spans` (each line split at its tabs, `{ text, x }`, which is what to paint, since `fillText` draws
a tab as one space), `lineStarts` (each line's UTF-16 offset in the source), and `height`, which is
`lines × fontSize × lineHeight`. A line wrapped at a soft hyphen ends in U+2010.

`measuredWidth(ctx, text, style)` is the advance of `text` with `style.letterSpacing` added after each grapheme
cluster but a soft hyphen. It holds the context's own `letterSpacing` at 0 while measuring. Every 2D-side width
goes through it, or the 2D and GL paths break lines in different places.

## Paint

`paintRuns(laid, runs, opts?)` derives what to draw for `laid`, the layout of `runs` or of runs differing from them
only in paint and decorations. Nothing it decides moves a glyph. It returns `PaintedRuns`:
`{ groups: LaidOutGroup[], decorations: LaidOutDecoration[] }`, relative to the text's top-left as the layout is.

`PaintRunsOptions.outlineMinSize` is the world-space `fontSize` at or above which a glyph is drawn
from its outline when its face has outlines registered. Absent (the default) is a threshold no size reaches. `NaN` throws a `RangeError`. Three cases ignore the threshold:

- **A face with no atlas** resolved to the outline tier, where outlines are the only rendering.
- **A stroked run** goes to the outline tier at any size, since the distance-field tiers have no geometry to
  stroke. A run the tier cannot serve at all stays on its atlas, unstroked.
- **A shaped cluster** on the canvas tier is baked whole and drawn from that tile; until the tile lands it is drawn
  from its outline.

A run with no fill paints only where it is stroked on the outline tier; elsewhere it emits nothing.

`PaintRunsOptions.inkCells` paints some of the text exactly where the whole of it has them: `[from, to)` spans of cells,
counted from the first line's first across every line's `cells`. The rest draw no glyph, stroke, or rule. Absent paints
every cell. `inkCellsOf(cells)` builds the spans, `inksCell(ink, at)` reads them, and `inkedUnits(runs, ink)` answers
which UTF-16 units of each run they ink.

### Groups

A glyph joins the group of an earlier glyph with the same resolved face (`family`, `weight`, `style`), the same
synthetic bold and italic, the same `source` tier and atlas `page`, and the same paint (its fill, plus its stroke
on the outline tier). Groups come in the order their first glyph appears, line by line in visual order, and paint
in that order.

A glyph that rejoins an earlier group is painted beneath every group opened since. So where its ink overlaps a glyph
in one of those, as negative tracking or tight leading can make it, it opens another group with the same face and
paint: red, blue, and red glyphs that overlap are three groups, and two when they do not. Ink is compared as a box: an
atlas glyph's quad without its blank margin, or an outline's box grown by its stroke. A stroke whose reach depends on
the view (a `{ px }` width) or on a marker, or that carries `vertexWidths`, counts as overlapping everything, so text
stroked that way groups only consecutive glyphs.

| `LaidOutGroup` field | Meaning |
|---|---|
| `family`, `weight`, `style` | The face that served, which fallback may have substituted. A renderer looks the atlas up by these. |
| `synthetic` | `{ bold, italic }`: what the renderer has to fake. An outline group's bold is already grown into its glyphs. |
| `source` | `'atlas'` (a baked MSDF atlas), `'canvas'` (the runtime distance-field atlas), `'outline'` (tessellated outlines), or `'color'` (the runtime atlas's color pages, emoji in their own colors). |
| `page` | Runtime-atlas page for `'canvas'` and `'color'`; 0 otherwise. |
| `fill` | The run's fill. Paints no ink only on an outline group carrying a stroke. A `'color'` group takes its opacity alone. |
| `stroke` | Set only on an `'outline'` group. |
| `quadData` | `QUAD_STRIDE` (11) numbers per atlas glyph: `x0 y0 x1 y1 u0 v0 u1 v1 baselineY penX rotate`. Empty on an outline group. |
| `quads` | The same as `LaidOutQuad` objects, built on first read. |
| `colorGlyphs` | On a `'color'` group, each quad's glyph record, for a renderer drawing it larger than its bake. |
| `glyphs` | `LaidOutOutlineGlyph[]`, on an outline group only. |

- **`LaidOutQuad`**: the corners `x0`, `y0`, `x1`, `y1` and atlas coordinates `u0` to `v1`, the glyph's
  `baselineY` (the synthetic-italic skew leans about it), its `penX`, and `rotate`, degrees clockwise about
  `(penX, baselineY)` after the skew.
- **`LaidOutOutlineGlyph`**: `d`, em-space SVG path data (1 unit is 1 em, y down, origin on the baseline at the
  pen, synthetic bold already grown in); `key`, what its tessellation is cached by; `x` and `baselineY`, where em
  `(0, 0)` lands; `scale`, world units per em; and `rotate`, applied after any synthetic-italic shear.

### Decorations

A `LaidOutDecoration` is `{ kind, x0, y0, x1, y1, fill }`: an axis-aligned solid rectangle that never spans a line
break, wearing the fill of the run it decorates. Rules are built from pen positions, not glyph quads, so a stretch
covers its spaces, tracking, and kerning without holes. One rule runs across adjacent glyphs whose runs agree on
which rules they draw, their size, face, baseline, and fill. The spaces at either end of a line get none, as CSS's
`text-decoration-skip-spaces: start end` default has it. A run with no fill draws no rules. Rules come in line
order, and within a stretch underline, then strikethrough, then overline. A rule is sized by its run's `fontSize`,
not a glyph's, so a small-caps word is one rule.

| Name | Answers |
|---|---|
| `DecorationKind` | `'underline' | 'strikethrough' | 'overline'`. |
| `decorationMetrics(face?)` | Each rule's `{ offset, thickness }` in ems for a face: its own underline and strikeout where it states them, the defaults where not. An overline keeps the default offset and takes the underline's thickness, as browsers draw it. Every text tier places rules through this. |
| `DEFAULT_DECORATION_METRICS` | Frozen: underline offset 0.10, strikethrough −0.30, overline −0.90, each 0.05 thick. `offset` is the rule's top edge, down from the baseline. |

### The paint cache

`cachedPaintRuns(laid, runs, opts?, use = 'keep')` is `paintRuns` remembered against the layout it painted, and
what the renderer calls. Its result is shared. A painting is reused while four things hold: the runs' paints and
decoration flags, `inkCells`, which outline-threshold bucket the runs fall in (how many of their distinct sizes reach
`outlineMinSize`, so a zoom that crosses no run's size keeps it), and `glyphGeneration()`. A runs array that stays
put keeps its own painting with no key built; fresh runs are matched by what they paint, up to 32 paintings per
layout. A recolor therefore lays out nothing and paints once. `use` is as for `cachedLayoutRuns`.

### Synthetic styles and turned glyphs

| Name | Answers |
|---|---|
| `SYNTHETIC_ITALIC_RADIANS` | 0.2094, 12°: the shear every tier fakes an italic with, quads and outlines alike. |
| `syntheticBoldOffset(resolved)` | `{ growth, join }`: how far, in em per side, synthetic bold grows a glyph served as `resolved`, with `'miter'` corners on a baked atlas and `'round'` on the canvas tier. `null` when it is not faked, or not on those tiers. |
| `emboldenGlyphD(d, resolved)` | `{ d, tag }`: outline data grown as the distance field draws it, and a tag for its tessellation key. `null` when drawn unshifted. |
| `glyphTurn(rotate)` | `[cos, sin]` for a turn of `rotate` degrees clockwise with y down; `[1, 0]` for 0 or absent. |

## Text on a 2D canvas

These paint with a `CanvasRenderingContext2D` instead of the renderer, wrapping at the same opportunities.

`createMarkdownRenderer(ctx, text, fontSize, maxWidth = Infinity, fontOpts = {})` lays text out once and returns
`{ renderer, strokeRenderer, width, height }`. `text` is markdown, read by `markdownToRuns`, or `StyledRun[]`.
Both renderers are `TextRenderer`s, `(ctx, text, x, y) => void`, that ignore their `text` argument and paint the
laid-out text. The context's `textAlign` places the block about `x` and each line within it, `textBaseline` places
each run, and `direction` is the base direction a registered bidi engine orders lines by (`'inherit'` reads as
`'auto'`). The fill pass paints each run in `fontOpts.color` where set, else its own fill's color, else white
(70% white for italic that is not bold), and draws the rules, placed by the same metrics as the GL tier. The stroke
pass draws no rules.

| `MarkdownFontOptions` field | Default | Meaning |
|---|---|---|
| `family` | `'sans-serif'` | A CSS family list. |
| `weight` | 400 | A run that names no weight and is not bold. Bold is 700. |
| `letterSpacing` | 0 | Pixels, added after each grapheme cluster, for a run that sets none. |
| `color` | None | One fill for every run. |
| `lineHeight` | 1.3 | Multiple of the font size. |
| `tabSize` | 8 | Spaces between tab stops. |

`layoutCanvasRuns(runs, maxWidth, fontSize, measure, opts?)` is the layout underneath, for a caller with its own
painter. `measure` is a `CanvasMeasureFn`, `(text, font) => number`, glyphs only. `LayoutCanvasRunsOptions` adds
`faceOf` (a `FaceMetricsFn` placing scripts and rules) and `direction` (`'ltr'`, `'rtl'`, or `'auto'`, the
default) to the font options less `color`. It returns `CanvasRunsLayout`, `{ lines, width, height }`, each
`CanvasRunsLine` being `{ runs, width, height }` and each `CanvasPositionedRun` a `StyledRun` with `x` along its
line, `width`, `y` off the baseline (negative for a superscript), the `font` (`MarkdownFont`) it is set in,
`lineSize`, `tracking`, `clusters` (each `RunCluster`, `{ end, tracked }`, a grapheme cluster as the layout found it
across the runs' texts joined), `face`, and `direction`. Sizes resolve as `resolveRuns` resolves them, in pixels.

`renderLabel(ctx, text, x, y, options?)` draws a label on a 75%-opaque black pill, in white by
`defaultLabelTextRenderer` unless `renderText` replaces it. It saves and restores the context.

| `LabelOptions` field | Default |
|---|---|
| `align` | `'center'` (about `x`), or `'left'` |
| `fontSize` | 13, in `sans-serif`, top baseline |
| `width`, `height` | A sized `renderText`'s, else the text's measured width and `fontSize` |
| `padX`, `padY` | 4 and 1 |
| `cornerRadius` | 3 |
| `renderText` | `defaultLabelTextRenderer`; a `TextRenderer`, or a `SizedTextRenderer` (`{ renderer, width, height }`, as `createMarkdownRenderer` returns) that sizes the pill. A bare function drawing anything but the text at `fontSize` needs `width` and `height` |

## Text as paths

Text becomes path geometry from the same layout, with every glyph forced onto the outline tier whatever its size,
so the result lands where the renderer's outline tier draws.

| Function | Answers |
|---|---|
| `textToPath(data, pose, opts?)` | One world-space `PolygonPath`, `'nonzero'`: every glyph and every decoration rule the node draws. Curves are kept and overlapping contours are not merged (`pathUnion` merges them, flattening curves). A synthetically bold glyph is grown, italic sheared, and a run's `rotate` applied. Empty text, or only spaces with no rule, gives an empty path. |
| `textToPathsByPaint(data, pose, opts?)` | The same split by paint: `TextPaintPath[]`, `{ fill, stroke?, path }`, one per distinct resolved fill and stroke, in the order each first appears. A rule wears its run's fill and no stroke. A paint that inks nothing is left out. |
| `loadTextOutlines(data, opts?)` | A promise that settles once the outlines of every face the text is set in, requested and resolved, have loaded or failed. |
| `textClusters(data, opts?)` | The first line's grapheme clusters, in visual order, as `TextCluster`s: `x` and `advance` (the slots tile the line, the kerning between two belonging to the left), `paths` (one `TextPaintPath` per paint, at the slot's origin on the baseline; empty for a space or a color glyph), `middle` (the x-height's middle above the baseline), and `rules` (`TextClusterRule`s cut to the slot). A ligature is one cluster. Remembered per `data` object until a face, a glyph, or an engine changes. |
| `glyphOutlineAt(d, g, dx, dy)` | Outline data `d` for placed glyph `g`, set where the outline tier draws it (wound positive, grown, sheared, turned, at the pen plus `(dx, dy)`), for a caller reading `d` from a source of its own. |

- **`data`** is a `TextOutlineSource`: `text`, and optionally `runs`, `style`, `verticalAlign`, `fit`, `fill`, and
  `stroke`, the fields of a text node that decide its geometry. `pose` is a `PathInWorldPose`: the box, rotation,
  and `transform`. A `TextNodeSource` is `{ data, pose }`. `opts.scale` (`TextToPathOptions`) resolves `{ px }`
  sizes; `TextClustersOptions` adds `width` and `height`, both `Infinity` by default.
- **Nothing partial.** When any run with text cannot supply outlines, these throw `TextOutlinesError` rather than
  return a short path (`textClusters` only for runs before the first line break). Its `reason` is a
  `TextOutlinesFailure`, and it carries the run's requested `family`, `weight`, and `style`.

| `TextOutlinesFailure` | Means |
|---|---|
| `'no-outlines'` | The serving face, or the fallback face drawing some characters, has no outlines registered (`registerFontOutlines`). |
| `'outlines-loading'` | Registered and not yet parsed. The throw has started the load; await `loadTextOutlines`. |
| `'outlines-failed'` | Registered, and the bytes did not load or parse. |
| `'color-glyph'` | The text holds an emoji, which has no outline whatever is registered. |

**How the editing side reaches these.** Booleans, Create Outlines, and Outline Stroke never call them directly.
They read a node's `outline` from its node-shape entry ([§4.6](../04-drawing/06-painters.md#node-shapes)), and
`kit:text` answers with `textOutlineOf` from `@weasel-js/text-tools`, whose `path()` is `textToPath`, `parts()` is
`textToPathsByPaint`, and `load()` is `loadTextOutlines`. It rethrows a `TextOutlinesError` as `NodeOutlineError`,
`pending` while outlines load. A boolean takes `path()` when strokes are ignored and `parts()` otherwise
([§6.7](../06-editing/07-booleans.md)); Create Outlines mints a path node per part, and on a pending error loads and
tries once more ([§6.8](../06-editing/08-paths.md#outlines)). Text effects take `textClusters` through
`textEffectItems` ([§6.10](../06-editing/10-text-on-a-canvas.md)).

## Read from

In `packages/text`: `package.json` and `src/` (`index.ts`, `test-seams.ts`, `pose.ts`, `fitBoxToText.ts`,
`bakeTextFit.ts`, `hitTest.ts`, `textClusters.ts`, `visualGraphemes.ts`, `joiningRuns.ts`, `renderLabel.ts`,
`markdownRenderer.ts`, `markdownText.ts`, the head of `markdownLines.ts`, `textToPath.ts`, `glyphOutlines.ts`,
`glyphTurn.ts`, `syntheticBold.ts`, `syntheticItalic.ts`), `src/layout/` (`layoutRuns.ts`, `layoutOpts.ts`,
`layoutCache.ts`, `runsKey.ts`, `runsEntries.ts`, `paintCache.ts`, `paintRuns.ts`, `paintGroups.ts`,
`placedBoxes.ts`, `inkBox.ts`, `glyphQuads.ts`, `decorationMetrics.ts`, `tabStops.ts`, `textFit.ts`, `textPoseLayout.ts`, `engineGeneration.ts`,
`engineSlot.ts`, and the doc comments and kerning, tab, and line-height code of `layoutEntries.ts`,
`layoutLines.ts`, and `layoutColumns.ts`), `src/layout/lineBreak/` (`lineBreaks.ts`, `wrapLines.ts`, and the head
of `wordBreaks.ts`), and `src/measure/` (`measureTextBounds.ts`, `measureText.ts`, `lineBoxes.ts`,
`verticalAlign.ts`, `graphemes.ts`). Beside them: `packages/text-tools/src/node/textOutline.ts`,
`packages/editing/src/booleans/operands.ts`, `packages/path-tools/src/outlines/createOutlines.ts` and
`createOutlinesAction.tsx`, and the `outlineMinSize` and cache calls in `packages/renderer/src/draw/text.ts`,
`draw/textLayer.ts`, and `textLayout.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: how `placeLine` walks a reordered line and mirrors it
(`bidiLines.ts`, `mirrorEntries.ts`), how shaped runs become entries (`shapedRuns.ts`), and the array pooling
behind a layout's columns (`arrayPool.ts`, the rest of `layoutColumns.ts`).
