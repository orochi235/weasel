---
packages: [font]
---

# 7.3 Fonts

`@weasel-js/font` owns the font registry: which faces exist, which tier draws each glyph, and the metrics
layout reads. A face is one `(family, weight, style)`. Three **glyph tiers** can serve one: a **baked atlas**
(a multi-channel signed distance field, MSDF, made ahead of time by `gen:font`), the **canvas tier** (a
single-channel distance field rasterized at run time from whatever the browser draws for the family), and the
**outline tier** (the glyph's own contours, parsed from the font file and tessellated as a path). Every tier
answers synchronously, so a glyph that is not ready yet is late, never wrong: text lays out as nothing or from
a lower tier, and a redraw signal fires when it lands.

The registry is module state. A second copy of the package in `node_modules` is a second, empty registry, and
text set in a face registered with the other copy lays out as nothing.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/font` | Everything on this page. | `@weasel-js/registry`, and `opentype.js` 2, imported on first use by the outline tier. Faces load through `fetch`, `createImageBitmap`, a canvas, and `document.fonts`. |
| `@weasel-js/font/metrics` | `parseBmFont`, `FIXTURE_FONT`, the face-metric readers, `cssFamilyName`, and their types. | Nothing from a browser: for a server or worker measuring text. |
| `@weasel-js/font/sfnt` | `isFontCollection`, `isDataForkFont`, `sfntFromCollection`, `postScriptNameOf`, `readGlyphs`, and `glyphPathData`. | Nothing from a browser, and no parser. |
| `@weasel-js/font/test-seams` | The reset hooks and rasterizer injection under "Test seams" below. | As the root. |

Nothing here needs React. `@weasel-js/core/renderer` re-exports the registration calls most apps use.

Runs name a face through their `fontFamily`, `fontWeight`, and `fontStyle` ([§7.1](01-runs-and-styles.md)).
How a resolved face lays out and which tier each glyph paints from is [§7.2](02-layout-and-paint.md), and that
page owns `outlineMinSize`. Shaping engines that read a face's file are
[§7.4](04-shaping-and-direction.md); DOM text set in the canvas's face,
[§7.5](05-editing-text-in-the-dom.md). The renderer's text pass and texture cache are
[§4.2](../04-drawing/02-the-renderer.md), texture limits [§4.11](../04-drawing/11-devices.md), and the text node
[§6.10](../06-editing/10-text-on-a-canvas.md). The reflectable store behind `fontRegistry` and
`fontOutlineRegistry` is [§2.3](../02-foundations/03-registries.md).

## The font registry

### Baked atlases

`registerFont(family, variant, metricsUrl, atlasUrl, opts?)` registers one variant of `family` from a BMFont
JSON file and its atlas image, and returns a promise that resolves once the face is usable. `variant` is a
`FontVariant`, `{ weight?, style? }`, defaulting to 400 and `'normal'`. `FontStyle` is `'normal' | 'italic'`.

| `RegisterFontOptions` field | Default | Meaning |
|---|---|---|
| `lazy` | `false` | Fetch nothing until text first resolves this face. The face counts as pending from registration, so a run set in it lays out as nothing, never in a stand-in's metrics, and lays out again when it lands. The promise settles with that load, so it never settles for a face no text uses. |
| `replace` | `false` | Take the place of other URLs this variant holds. Without it, other URLs reject. A variant already landed or fetching is in use, so `replace` fetches now even with `lazy`. |

- **Calling again** with the URLs a variant holds joins its load. A landed variant keeps drawing while a
  replacement fetches; a failed replacement leaves it drawing.
- **A failure** rejects with `weasel registerFont("<family>" <weight>/<style>): <cause>` and is remembered
  until the variant is registered again.
- **The atlas** must be one page: `parseBmFont` throws on a glyph with `page` other than 0. The image is decoded
  with `premultiplyAlpha: 'none'`, since premultiplying would scale the field.
- **Registration order matters**: the first family registered (with an atlas landed or on its way) is the
  default substitute.

| Function | Answers |
|---|---|
| `getAtlasFont(family, weight = 400, style = 'normal')` | The landed `FontEntry`, `{ font: BmFont, bitmap: ImageBitmap }`, for that exact variant, or `null`. Walks no chain. |
| `faceMetricsFor(family, weight?, style?)` | The exact variant's `FaceMetrics`: the atlas's, else a loaded outline face's. Starts an idle outline load. |
| `isFontPending(family, weight = 400, style = 'normal')` | Whether a registration that has not landed could still serve the request: any atlas of the family fetching or declared lazily, or this variant's outline face idle or loading. Tells late from missing. |
| `fontRegistry` | `Reflection<FontFamilyFaces>`: landed faces per family, each a map keyed `<weight>|<style>`, in registration order. |
| `listAtlasFonts()` | `RegisteredFont[]`, `{ family, variants }`, for a font picker: families in registration order, variants (landed, fetching, or declared) by weight, then style. |
| `listFontWeights(family)` | Ascending weights with a real face on the atlas or outline tier, either style. A failed outline face is left out; the canvas tier is not consulted. |
| `atlasUrlsOf(family, variant?)` | `{ metricsUrl, atlasUrl }` the variant holds, or `undefined`: what another registration would conflict with. |
| `ensureFontTexture(family, weight, style, textureCache)` | Uploads the exact variant's atlas into a `GlyphTextureSink` under `textureCacheKey`; `false` when it is not landed. |
| `warmFonts(fonts?)` | Starts loads ahead of first use and resolves once they land. See below. |

`warmFonts` is for a synchronous render, such as `renderSceneToPixels` or an export, that would otherwise draw
nothing for a lazily registered face. With no argument it loads every family `registerFont` saw. A family name
loads every variant registered for it. A `FontRequest`, `{ family, weight?, style? }`, loads what resolving that
one variant would draw with: the chain's pick, the substitute family's, and the outline face for the variant
that draws, which a shaper reads. It rejects when a load fails, for a family name whose variant already failed,
or for a family name `registerFont` never saw; a `FontRequest` for such a family is not an error.

### Variants and fallback within a family

`resolveFontVariant(family, weight, style)` returns the `ResolveResult` for a request, walking these in order:

1. **The exact variant**, if landed. It is served even while a replacement fetches.
2. **The chain** (`chainPick` in `familyFace.ts`) over every variant registered, landed or not. A face on its
   way outranks a landed stand-in: the pick starts its load and the result is a pending miss. Weights of 600
   and up are the bold bucket. The chain tries the requested style at the exact weight, the nearest weight
   in its bucket (ties to the heavier), then 400 (faking bold for a bold request); then the same three upright,
   faking italic for an italic request. A pick that fakes a bold or italic is skipped when the variant has its
   own outline face registered.
3. **An explicit canvas family** (`registerCanvasFont`) is served by the canvas tier.
4. **The variant's own outline face**, if loaded. If it is idle or loading, a pending miss.
5. **The family's nearest face of any weight**, in the requested style and then the other, so a family with a
   face never draws in another family's. An italic face set upright stays italic. One still on its way makes a
   pending miss.
6. **The cross-family fallback policy**, below.

A **pending miss** is `entry: null`, `source: 'atlas'`, the requested values in `resolved`, the face on its
way in `awaiting`, and no warning.

| `ResolveResult` field | Meaning |
|---|---|
| `entry` | The atlas to draw with, or `null` on the canvas and outline tiers and on a miss. |
| `resolved` | `{ family, weight, style }` of the face that serves. With an `entry` it is the atlas identity: key `getAtlasFont` and `textureCacheKey` by it, never by the requested values. On a miss it mirrors the request. |
| `synthetic` | `{ bold, italic }`: what the renderer fakes to close the gap. Always false on the canvas and outline tiers, which draw the real face. |
| `source` | `'atlas'`, `'canvas'`, or `'outline'`. A miss reports `'atlas'`. |
| `dynamicFace` | Set when `source` is `'canvas'`: a `DynamicFace`. |
| `outlineFace` | Set when `source` is `'outline'`: the `OutlineFace`, the run's only metrics. |
| `substituted` | `{ requested, resolved }` when the policy substituted another family. |
| `awaiting` | On a pending miss: the face still loading that will serve, of the family or of its substitute. |

`cachedFontVariant(family, weight, style)` is the same for a caller that only reads: an exact match is one
frozen object per face, so text laid out every frame resolves without allocating.

### Fallback across families

| `FontFallbackPolicy` | A family no tier serves |
|---|---|
| `'substitute'` (default) | Draws in the default family, warns once, and reports `substituted`. Advances differ, so wrapping does too. |
| `'canvas'` | Is enrolled with the canvas tier on its first miss (`enrollment: 'auto'`) and drawn from whatever the browser has for the name. The enrollment lapses while another policy is in force and returns with `'canvas'`. |
| `'none'` | Draws nothing. Per-glyph escalation and emoji also stop, except for an explicit canvas family. |

| Function | Does |
|---|---|
| `setFontFallbackPolicy(policy)` | Sets it process-wide. |
| `getFontFallbackPolicy()` | The policy in force. |
| `setDefaultFontFamily(family)` | The family `'substitute'` draws in. It may be a canvas or outline family. |
| `getDefaultFontFamily()` | That family, or `null`, meaning the first family `registerFont` was called for that has an atlas landed or on its way. |

A change to either setting fires the glyph-ready signal. When substitution produces nothing, a warning names
which family to fix and why: never registered, a failed atlas or outline load, or no variant covering the
request. Warnings are once per family, weight bucket (regular or bold, not the exact weight), style, and cause.

## Glyph tiers

`glyphIn(resolved, cp, into?)` asks the tier a run resolved to for one code point: a `ResolvedGlyph`
(`resolved`, `metrics`, `advance`, `font`, `glyph`) or `null`. `resolveGlyph(resolved, family, weight, style,
cp, warn = true, into?)` adds escalation: when the run's tier has no glyph, `resolveCanvasFallback` asks the
canvas tier under the family the run requested, so an em dash missing from a baked charset still draws. With
neither, it warns once per face and code point and returns `null`; nothing draws a `?` or `.notdef` in its
place. `resolveCanvasFallback` returns `null` under `'none'` (unless the family is an explicit canvas family) and
wherever there is no canvas. Passing `into` writes the answer into it, so a caller allocates nothing per code
point.

`glyphMetricsOf(result)` is the tier's `GlyphMetrics`, one object per face, or `undefined` on a miss:

| `GlyphMetrics` member | Meaning |
|---|---|
| `size` | Units per em of everything else: the bake size on an atlas or the canvas tier, 1 on the outline tier. `fontSize / size` takes them to world units. |
| `base` | Line top to baseline in the glyph frame, which an atlas glyph's `yoffset` is measured from. |
| `ascent`, `descent` | The face's line box above and below the baseline. `descent` is absent for a face stating neither. |
| `advanceOf(cp)` | The advance, or `null` without a glyph. On the canvas tier this measures the glyph and queues its bake. |
| `kernOf(left, right)` | Pair kerning by code point. Always 0 on the canvas tier. |

### The atlas tier

A `BmFont` is the parsed file: `info` (`face`, `size`), `common` (`lineHeight`, `base`, `scaleW`, `scaleH`),
`chars` (`BmFontChar`: `id`, the rect `x`, `y`, `width`, `height`, `xoffset`, `yoffset`, `xadvance`, `page`, and
`color` on an emoji), `kernings` (`BmFontKerning`: `first`, `second`, `amount`, by code point), the lookup maps
`charMap` and `kerningMap`, and optionally `faceMetrics` and `distanceRange` (field texels from 0 to 1, 4 when
absent). `parseBmFont(raw)` validates and builds the maps, throwing with the bad field named; `info.size`,
`scaleW`, and `scaleH` must be positive, and every glyph and kerning field finite. The image must be `scaleW` ×
`scaleH` pixels, or `registerFont` rejects. An atlas covers a fixed
charset; the rest escalates per glyph.

### The canvas tier

`registerCanvasFont(family)` enrolls a family the browser can draw, and returns a release function; the family
leaves when its last holder releases, or at once with `unregisterCanvasFont(family)`. A run takes this tier as its
own only where the chain finds no atlas face of its family, but any run escalates to it per glyph.

- **Baking.** Each glyph is drawn with `fillText` at 48 px, turned into a distance field (radius 8 texels,
  edge at 0.5), and shelf-packed into one-byte pages of `DYNAMIC_PAGE_SIZE` (1024) texels a side, four at most.
  Its advance is valid at once; its rect fills in when the bake lands (`page` −1 and no size until then), so the
  pen moves and no quad draws.
- **Budget.** `DEFAULT_BAKE_BUDGET` (16) glyphs bake synchronously a frame; the rest bake on later ticks, 16 at
  a time, and fire the glyph-ready signal. The renderer calls `resetBakeBudget(n)` at frame start with its
  `bakeBudget` option; the headless path passes `Infinity`.
- **Full pages** are emptied all at once, on a timer, every glyph is forgotten, and text on screen bakes again.
  If what is on screen needs more than the pages hold, the rest warns once and does not draw. A glyph larger than
  a page warns and never draws.
- **Faces** are measured from the canvas at 1000 px and kept, the 256 most recently used. A weight that is not a
  number draws at 400 with a warning; others clamp to 1–1000. A web font that loads later is picked up from
  `document.fonts`; `refreshCanvasFont(family?)` measures again a face the document never announces, or every
  face with no argument.
- **Shaped glyphs** a shaper chose, which `fillText` cannot address, bake from path data through
  `DynamicFace.requestShaped`.

| Function | Answers |
|---|---|
| `isCanvasFont(family)` | Whether the tier serves the family now: true for an explicit family under every policy, for an auto-enrolled one only under `'canvas'`. |
| `listCanvasFonts()` | `CanvasFontEntry[]`, `{ family, enrollment }` with `enrollment` `'explicit'` or `'auto'`, sorted by family, under the same rule. |

### The outline tier

An outline face draws a glyph from its contours, exact at any zoom, and is the only tier that strokes. When a run
resolved to an atlas or the canvas tier, the outline tier changes how a glyph is **painted**, never where it
sits: advances, kerning, line breaks, and baselines stay that tier's, so crossing the threshold never reflows
text. When a family has no atlas, its outline face is the run's tier and supplies the metrics too.

The threshold is set by the renderer, not here: `OUTLINE_MIN_SCREEN_PX` (48 on-screen CSS pixels, the canvas
tier's bake size) by default, overridden by `WeaselRendererOptions.textOutlineMinScreenSize`. `Infinity`
promotes nothing by size, and 0 uses outlines wherever a face has them, which `renderSceneToPixels` does. The
renderer divides it by the view scale into the world size [§7.2](02-layout-and-paint.md#paint) calls
`outlineMinSize`. Below it the distance field wins, because outlines carry no hinting.

`glyphOutline(family, weight, style, cp)` is a glyph's em-space path data, or `null` when the tier cannot serve
it now: nothing registered for that exact variant, bytes loading (the first call starts them), a failed load,
no such glyph, or no contours. It never throws; a parser error on one glyph costs that glyph, with one warning
per face. `outlineFace(family, weight, style)` is the parsed `OutlineFace` on the same terms.

## Faces from files

`registerFontOutlines(family, variant, source, opts?)` registers one face from its font file, and returns a
function that drops the registration unless a later one replaced it. It is synchronous and fetches nothing:
the bytes are read, and opentype.js imported, the first time a frame asks for a glyph or metrics. The variant
must match exactly what a run resolves to; there is no chain here, and a miss falls back to the distance field.
Registering a variant again replaces it.

`OutlineSource` is a URL (fetched), an `ArrayBuffer` or `Blob` (used as is), or a function returning any of
those or a promise of one (called at first use).

| `RegisterFontOutlinesOptions` field | Default | Meaning |
|---|---|---|
| `parser` | opentype.js | An `OutlineParser` takes the bytes and returns an `OutlineFace` or a promise for one. Mutually exclusive with `parsed`. |
| `parsed` | None | An opentype.js `Font` already parsed from these bytes, which then are not parsed again. The source must be that one font, not its collection, and agree with it on units per em and glyph count. Mutually exclusive with `parser` in `RegisterFontOutlinesOptions`. |
| `cssSrc` | `url(…)` of a URL source, else the bytes | The `@font-face` `src` DOM text uses for this face (`local("Helvetica-Bold")` for a collection member). |

**Formats that load:** TrueType, OpenType with `CFF ` or `CFF2` outlines, WOFF 1 (decompressed to its sfnt
first), and the collections `.ttc` and `.dfont`, from which the default parser takes the first member. WOFF2
fails, with a warning saying to register the TTF, OTF, or WOFF instead. A variable font draws its default
instance. A damaged table, a missing units per em or ascent, or an opentype.js older than 2 fails the load.
Kerning comes from the GPOS `kern` feature's pair lookups (extension lookups included), else the legacy `kern`
table. A failed load warns once and leaves the variant to the tiers past it.

| Function | Answers |
|---|---|
| `unregisterFontOutlines(family, variant?)` | Drops the variant. Path data already handed out stays valid. |
| `hasFontOutlines(family, weight = 400, style = 'normal')` | Whether one is registered, loaded or not. |
| `outlineStatus(family, weight?, style?)` | `OutlineStatus`: `'idle'`, `'loading'`, `'ready'`, or `'failed'`; `null` when none is registered. |
| `loadFontOutlines(family, variant?)` | Loads now and resolves the settled status, or `null` when nothing holds the variant once it settles. Follows a replacing registration. Never rejects. |
| `listFontOutlines()` | `OutlineFaceInfo[]`, `{ family, weight, style, status }`, sorted by family, weight, then style. |
| `fontOutlineRegistry` | `Reflection<OutlineFaceInfo>` keyed `family|weight|style`. |
| `fontEmbedding(family, weight, style)` | A promise of the face's `FaceEmbedding`, or `null` when nothing is registered, the load failed, or the parser has no sfnt. |

An `OutlineFace` is `unitsPerEm`; `ascender` (line top to baseline, in ems); optional `faceMetrics`;
`glyphD(cp)`, em-space SVG path data (1 unit per em, y down, origin on the baseline at the pen, coordinates to 5
decimals) or `null` for no glyph or no contours; `advanceOf(cp)` in ems or `null`; `kernOf(left, right)` in ems,
negative pulling together; and optionally `embedding()`.

| `FaceEmbedding` field | Meaning |
|---|---|
| `sfnt`, `postScriptName`, `unitsPerEm` | One face's sfnt, cut out of its collection or WOFF. |
| `outlines` | `'truetype'` with a `glyf` and `loca` pair, else `'cff'`. |
| `embeddable` | False when OS/2 `fsType` allows bitmaps only, or sets Restricted with no looser bit (a version 3 font: always). |
| `subsettable` | False when `fsType` forbids subsetting. |
| `glyphIndexOf(cp)`, `advanceOfGlyph(gid)` | Glyph index (`null` for `.notdef`) and advance in font units. |
| `ascent`, `descent`, `capHeight`, `italicAngle`, `bbox` | Font units; `descent` negative. |

A named instance of a variable font embeds as a static font cut to its coordinates, under its own PostScript name. One
whose outlines are in `CFF2` has no embedding.

### Containers

| Function | Answers |
|---|---|
| `isFontCollection(bytes)` | Whether the bytes are a `ttcf` collection. |
| `isDataForkFont(bytes)` | Whether they are a `.dfont`, recognized by its resource header adding up. |
| `sfntFromCollection(bytes, postScriptName?)` | `{ bytes, matched: true, names }` for the member named (the first when absent), or `{ bytes: null, matched: false, names }`. A single font passes through. Throws on a truncated or empty container. |
| `collectionNamesOf(bytes)` | Each member's PostScript name, `null` where unreadable; empty for a single font. Root only. |
| `postScriptNameOf(bytes)` | A single font's PostScript name, or `null`. `./sfnt` only. |
| `openTypeModuleOf(ns)` | The opentype.js module whichever way it was imported, so `.parse` works under a bundler and in Node. |

## Machine fonts

The canvas tier draws an installed family without its bytes; the outline tier needs the file, and the only web
API that hands one over is Local Font Access, which is Chromium-only and asks permission from a user gesture.

| Name | Answers |
|---|---|
| `MACHINE_FONT_CANDIDATES` | `FontCandidate[]`, `{ family, genre }`, the families macOS or Windows ship, in menu order. `genre` is `'sans'`, `'serif'`, `'mono'`, `'display'`, or `'script'`. |
| `installedFamiliesIn(families)` | Those installed, in the order given, measured on a canvas against three generic families. A family the browser draws exactly as one listed after it is left out as its alias. Empty with no canvas. |
| `registerAvailableFonts(candidates?)` | Enrolls each installed candidate with `registerCanvasFont`. Returns `AvailableFonts`, `{ families, dispose }`; `dispose` releases the holds. |
| `canQueryLocalFonts()` | Whether `queryLocalFonts` exists. |
| `enableLocalFontOutlines(opts?)` | Registers outline sources for installed faces. Must run from a user gesture. Rejects when the API is missing or permission is refused, registering nothing. |
| `enableMachineFontOutlines()` | The same for every explicit canvas family. Resolves the families that gained outlines. |
| `disableMachineFontOutlines()` | Drops the faces those calls registered, except any the app has registered over or `enableLocalFontOutlines` also registered. |
| `parseFontStyle(style)` | A `FontData.style` string ("Bold Italic", "Demi Bold", "W6") as `{ weight, style }`; anything unrecognized is 400 and `'normal'`. |

`LocalFontOutlinesOptions` takes `families` (default: every installed family), matched without regard to case and
registered under the spelling given, and `replace` (default `false`: a face the app registered itself is kept).
`LocalFontOutlinesResult` is `families` (sorted), `faces`, and `kept`. Each face registers a thunk that reads its
file at first use, picks the member of a collection or the named instance of a variable font by PostScript name, and
gives DOM text `local(<PostScript name>)`. A face of another width (Condensed, Expanded) is skipped, and where
several land on one slot the one with the fewest words besides weight and slant wins.

**DOM text in the canvas's face.** `cssFontFamily(family, weight = 400, style = 'normal', doc = document)` is the CSS
`font-family` value that sets DOM text in the face the canvas draws: the name itself for a canvas family, and
otherwise a private face built from the registered font file, with the name as fallback. An atlas with no file
registered gets the name and a warning. The private face goes into `doc`'s font set, so text in an iframe names the
iframe's document. `cssFontFamilyLoading` is the load still in flight, or `null`. Both are
for [§7.5](05-editing-text-in-the-dom.md).

| CSS helper | Answers |
|---|---|
| `cssFamilyName(family)` | `family` for a `font` shorthand: a generic keyword bare, one name quoted, a list (holding a comma or opening with a quote) as written. |
| `isGenericFamily(family)` | Whether it is a CSS generic keyword. |
| `cssString(text)` | A CSS string token reading back as `text`. |
| `cssUnescape(text)` | `text` with CSS escapes resolved. |
| `fontFamilies(list)` | The names in a `font-family` list, unquoted and unescaped; a function such as `var()` comes back as written. |

## Emoji and color glyphs

A grapheme cluster with emoji presentation (an emoji by default, or made one by U+FE0F, and holding no U+FE0E)
is drawn by the platform whatever face its run is set in. `resolveColorCluster(resolved, family, weight, style,
cluster)` asks the canvas tier to rasterize the whole cluster once, in its own colors, onto RGBA pages beside
the field pages that fill and empty with them; its record is marked `color` and is not in `charMap`. It paints
untinted, taking only its fill's opacity ([§7.2](02-layout-and-paint.md#groups)). The answer is `null` for any
other cluster, with no canvas, under `'none'` for a run not already on the canvas tier, and where the platform
draws no color for it; the cluster then lays out code point by code point in the fill color.

A color glyph is a bitmap baked at 48 px. `sharperColorGlyph(char, scale)` asks for a bake at the power of two at
or above `scale` (device pixels per base texel), up to `MAX_SHARP_LEVEL` (3, 384 px), on pages of its own that
empty without taking the base bakes. Until that lands it serves the sharpest level that has, and `null` when the
base bake is the sharpest. A `SharperColorGlyph` is `{ level, glyph }`; `glyph`'s offsets are in base-bake pixels.

## Late glyphs

| Function | Answers |
|---|---|
| `subscribeGlyphReady(cb)` | Calls `cb` after a batch of deferred bakes lands, and when an atlas or outline face loads or fails. Returns the unsubscribe. |
| `glyphGeneration()` | A counter moved by every such event, for a cache that cannot hold a subscription. Compare with `!==`. |
| `faceGeneration()` | Moved by changes to faces themselves (a registration, a load landing or failing, a policy, a canvas face measured again or its pages emptied), and not by a bake landing, which moves no pen. Layout caches compare it. |

`warnNoMetrics(family, weight, style)` is the warning layout gives once for a face with no metrics. It stays
silent while the face is pending, and when the registry has already said why the face draws nothing.
`isDefaultIgnorable(cp)` names the code points a face serves by drawing nothing (joiners, variation selectors,
bidi controls, the soft hyphen).

## Without a browser

`@weasel-js/font/metrics` reads numbers only. `FIXTURE_FONT` is a two-glyph atlas for tests.

| `FaceMetrics` field | Meaning, in ems |
|---|---|
| `ascent`, `descent` | Baseline to the top and bottom of the line box, `descent` positive down. Both or neither. |
| `underline`, `strikethrough` | `FaceRuleMetrics`: `offset` from the baseline down to the rule's top edge, and `thickness`. |
| `superscript`, `subscript` | `FaceScriptMetrics`: `size` scaling the inherited size, and `shift`, positive for a rise. |
| `xHeight`, `capHeight` | From `OS/2`. |

| Function | Answers |
|---|---|
| `faceMetricsFromTables(t)` | `FaceMetrics` from `FaceMetricTables` (`unitsPerEm`, and the `hhea`, `post`, and `OS/2` fields, in font units), or `undefined`. A zero size or thickness is dropped. Every tier derives a face's record through it, so one font gives one set of numbers. |
| `verticalMetricsFromTables(t)` | `{ ascent, descent }` as a browser sets the face: the typo pair when `USE_TYPO_METRICS` is set, else `hhea`, then typo, then win. |
| `faceMetricsOf(result)` | A resolved run's face metrics, including measured ascent and descent for canvas faces. |

## Generating an atlas

`npm run gen:font -- <font.ttf|otf> --name <Family-Weight> --out <dir> [--size 42] [--charset latin1]` writes
`<name>.json` and `<name>.png` for `registerFont`. `--charset` is `ascii` (U+0020 to U+007E) or `latin1` (adds
U+00A0 to U+00FF). The bake is MSDF with a `distanceRange` of 4 and must fit one page. Advances and kerning are
rewritten from the font at full precision, GPOS pairs included, `info.face` becomes its PostScript name, and a
top-level `faceMetrics` block records what BMFont has no slot for.

The apps register Inter through `registerDefaultFont` in `apps/shared/defaultFont.ts`: the atlas as
`sans-serif` 400 with `lazy: true`, and the same face's TTF with `registerFontOutlines`, both cut to U+0020 to
U+00FF so neither can draw what the other cannot. The files are in `assets/fonts/inter/`, which
`apps/draw/vite.config.ts` serves as its `publicDir`. (`npm run check:fonts` is unrelated: it holds stylesheets
to the CSS font-family rules in `docs/conventions.md`.)

## The shader and texture ids

What a renderer pastes in and uploads. The renderer side is [§4.2](../04-drawing/02-the-renderer.md).

| Name | Is |
|---|---|
| `GlyphTextureSink` | What the tier needs from a texture cache: `has`, `upload` (an atlas, kept straight), `uploadR8`, `subImageR8`, `uploadRGBA`, and `subImageRGBA`. Core's cache satisfies it structurally. `TexSource` is what `upload` takes. |
| `textureCacheKey(family, weight, style)` | `font:<family>|<weight>|<style>`. |
| `syncDynamicPageTexture(cache, pageIndex)`, `dynamicPageTextureId(page)` | A field page: a full upload the first time, patches after; `false` for a page not made yet. |
| `syncColorPageTexture`, `colorPageTextureId` | The same for color pages. |
| `syncSharpColorPageTexture`, `sharpColorPageTextureId` | The same for sharper color bakes. |
| `GLYPH_COVERAGE_GLSL`, `GLYPH_POINT_COVERAGE_GLSL` | Coverage from a field sample, with and without four-tap area coverage for small glyphs. `GLYPH_COVERAGE_WGSL` and `GLYPH_POINT_COVERAGE_WGSL` are the same math. |
| `GLYPH_MODE_MSDF` (1), `GLYPH_MODE_R8` (2) | The paint mode: the median of three channels, or `.r` alone. |
| `glyphFieldScale(source, family, weight, style)` | Field units per texture coordinate for an atlas or canvas page; `undefined` for an unregistered atlas. |
| `glyphQuadMargin(source, font)` | Texels of blank border around a glyph's ink in its atlas rectangle: half of `distanceRange` on a baked atlas, 8 on a runtime page. |
| `glyphNeedsArea(fieldPerUv, pxPerUv)` | Whether glyphs drawn through `pxPerUv` (`GlyphPxPerUv`) need the area taps, which start at `GLYPH_AREA_FROM` (0.2) field units a pixel; it answers a tenth below that. |
| `GLYPH_AREA_MARGIN` | 1: device pixels a quad grows on each side where it takes area coverage. |
| `SYNTH_BOLD_AMOUNT`, `syntheticBoldGrowth(source, family, weight, style)` | 0.08 of the field's span: the threshold drop faking bold, and the em it moves each edge. |

## Test seams

`@weasel-js/font/test-seams` resets the module state a test in another package changes: `_resetFontRegistryForTests`,
`_resetFallbackForTests`, `_resetDynamicFontsForTests`, `_resetFontOutlinesForTests`, and `_resetDomFacesForTests`.
`__setGlyphRasterizerForTests(r)` injects a `GlyphRasterizer` (jsdom has no canvas metrics), `null` restoring the
default, and `_getPagesForTests` reads the field pages (`DynamicPage[]`).

## Read from

In `packages/font`: `package.json`, `README.md`, `scripts/gen-font.ts`, and `src/` (`index.ts`, `metrics.entry.ts`,
`sfnt.entry.ts`, `test-seams.ts`, `registerFont.ts`, `atlasState.ts`, `atlasResult.ts`, `fetchAtlasFace.ts`,
`heldFontUrls.ts`, `fontCatalog.ts`, `familyFace.ts`, `resolveFontVariant.ts`, `resolveResult.ts`, `variantKey.ts`,
`fontStyle.ts`, `cssFamily.ts`, `warmFonts.ts`, `fallback.ts`, `canvasFallback.ts`, `resolveGlyph.ts`,
`emojiCluster.ts`, `defaultIgnorable.ts`, `glyphWarnings.ts`, the head of `registerFontWarnings.ts`,
`glyphReady.ts`, `glyphMetrics.ts`, `faceMetrics.ts`, `FontAtlas.ts`, `machineFonts.ts`, `domFace.ts`,
`textureSink.ts`, `textureCacheKey.ts`, and the exported parts of `textSdf.ts` and `textSdfWgsl.ts`), `src/dynamic/`
(`dynamicAtlas.ts`, `dynamicPages.ts`, `bakeQueue.ts`, `glyphRasterizer.ts`, `sharpColor.ts`, `fontLoads.ts`, and
the head of `distanceTransform.ts`), and `src/outline/` (`outlineRegistry.ts`, `OutlineFace.ts`,
`opentypeParser.ts`, `readOutlineSource.ts`, `localFonts.ts`, `fontEmbedding.ts`, and the heads and exports of
`sfnt.ts`, `woff.ts`, `gposKerning.ts`, and `dataFork.ts`). Beside them: `OUTLINE_MIN_SCREEN_PX` and
`textOutlineMinScreenSize` in `packages/renderer/src/draw/text.ts` and `rendererTypes.ts`, the font re-exports in
`packages/core/src/barrel/renderer.ts`, the renderer options in `packages/core/src/canvas/headless/renderSceneToPixels.ts`,
`apps/shared/defaultFont.ts`, the font lines of `apps/draw/vite.config.ts`, and the head of
`scripts/check-fonts.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: the shelf packer (`shelfPack.ts`), the distance
transform's algorithm, the font file checks (`cffCheck.ts`, `cmapCheck.ts`, `closeContours.ts`), the GPOS reader's
lookup selection, and the shader math inside `textSdf.ts` and `textSdfWgsl.ts`.
