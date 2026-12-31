---
packages: [text]
---

# 7.1 Runs and styles

Text in weasel is a string, or an array of **styled runs**: spans of text that each carry the styling they set
and inherit the rest from the node's **text style**. This page is that model: what a run and a style can say,
how a run resolves against its node, the algebra that styles a range of runs, and the inline grammar that turns
runs into a markdown subset and back.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/text` | Runs, styles, resolution, the range algebra, the inline grammar, and the rest of typography (layout, paint, measurement). | `geom`, `paint`, and `registry` as dependencies; `@weasel-js/font` as a required peer, which resolution reads faces from. |
| `@weasel-js/text/test-seams` | Reset hooks for the layout cache and the once-per-process engine warnings, for tests in other packages. | As above. |

Nothing in the package needs React, a scene, or a renderer.

Laying runs out, wrapping and measuring them, painting them, and the canvas markdown renderer are
[§7.2](02-layout-and-paint.md). Faces and their metrics are
[§7.3](03-fonts.md); shaping and bidi, [§7.4](04-shaping-and-direction.md);
runs to and from the DOM, [§7.5](05-editing-text-in-the-dom.md). The text node that
carries a style and runs, its tools, and editing in place are [§6.10](../06-editing/10-text-on-a-canvas.md).
`Fill`, `Stroke`, and `ScreenLength` are [§2.2](../02-foundations/02-paint-and-stroke.md).

## Styled runs

`StyledRun` is a run as authored: `text` and any styling fields it sets. A field left absent inherits from the
node, which is the whole difference between a `StyledRun` and a `ResolvedRun`.

| Function | Answers |
|---|---|
| `toRuns(input)` | `string` or `StyledRun[]` as runs. `''` is `[]`; any other string is one unstyled run. An array is checked and returned as is, not copied. Throws for a run whose `text` is not a string. |
| `runsToPlainText(runs)` | The runs' texts joined, styling dropped. |
| `isTextData(data)` | Whether `data` is an object with a string `text`: the kit's one test of "is this node text", which routing and the text editor both ask. |

When a node carries both `text` and `runs`, the runs' plain text must equal `text`
([§6.10](../06-editing/10-text-on-a-canvas.md#the-text-node)).

### What a run can set

| `StyledRun` field | Type | Unit | Absent means | Resolves as |
|---|---|---|---|---|
| `text` | `string` | | Required. | As authored; `textTransform` and small caps change only what is drawn. |
| `bold` | `boolean` | | Not bold | Weight 700, unless the run's own `fontWeight` is set. |
| `fontWeight` | `number` | 100 to 900 | The node's, or 700 for `bold` | Overrides the node's weight and `bold`. |
| `italic` | `boolean` | | The node's `fontStyle` | `true` is italic, `false` is upright, under a node of either style. |
| `fontFamily` | `string` | | The node's | Overrides. |
| `fontSize` | `ScreenLength` | World units, or `{ px }` | The node's, times `fontScale` | Absolute; wins over `fontScale` and a script's size. |
| `fontScale` | `number` | Multiple of the inherited size | 1, or the script's size | Relative size. No node counterpart. |
| `letterSpacing` | `ScreenLength` | World units, or `{ px }` | The node's | Overrides; `0` zeroes the node's tracking. |
| `fill` | `Fill` or `null` | | The node's `data.fill` | Overrides. `null` is no fill: the glyphs are painted by `stroke` alone. |
| `stroke` | `Stroke` | | The node's `data.stroke` | Replaces the node's outline, never adds to it. Its `trim` is dropped. |
| `underline` | `boolean` | | Off | Additive: `run || node`. |
| `strikethrough` | `boolean` | | Off | Additive. |
| `overline` | `boolean` | | Off | Additive. |
| `script` | `'super'` or `'sub'` | | The node's `script` | A preset over `baselineShift` and `fontScale` ("Script", below). |
| `baselineShift` | `number` | Ems of the inherited size; positive raises | 0, or the script's shift | No node counterpart. |
| `textTransform` | `TextTransform` | | The node's | Overrides; `'none'` turns an inherited one off. |
| `fontVariantCaps` | `FontVariantCaps` | | The node's | Overrides; `'normal'` turns inherited small caps off. |
| `rotate` | `number` | Degrees, clockwise | Upright | Each glyph turns about its own pen on the baseline; the glyphs keep their places. 0 or a non-finite value is upright. No node counterpart. |
| `lang` | `string` | A BCP 47 tag | The node's | Overrides. The language a shaper picks forms by, and the locale case mapping uses. `''` resolves as no language. |

### What a run cannot express

- **Turning a decoration off.** `bold`, `underline`, `strikethrough`, and `overline` on a run add to the node's
  and never turn off: `resolveRuns` reads them as `run.x || style.x`, and `resolveRunFace` reads `bold: false`
  as "the node's weight". A run under an underlined node cannot be plain. The range algebra gets the effect by
  rewriting the node and the other runs instead ("Turning a flag off inside a node that sets it", below).
- **A weight below a bold node** is not a flag either: the run states its own numeric `fontWeight`, which
  overrides the node's outright. `bold: true` sets 700 even under a heavier node.
- **"No script" under a node that sets one.** A run has no value for it; `clearScriptOverRange` rewrites instead.
- **Anything about the paragraph.** Alignment, direction, line height, tab size, wrapping, and the editor's
  caret and selection colors are the node's alone.
- **A different angle per glyph** takes a run per glyph.

`italic` is the one boolean that is not additive: `false` is stored and means upright.

## Text styles

`TextStyle` is the node's typography, every field optional. Paint is not part of it: a text node keeps its glyph
paint in `data.fill` and `data.stroke`, the slots every node kind uses, and resolution takes that paint as a
separate `TextPaint` argument.

| `TextStyle` field | Type | Default | Unit, meaning | A run can set it |
|---|---|---|---|---|
| `fontSize` | `ScreenLength` | 16 | World units, or `{ px }` resolved against the view scale | Yes |
| `fontFamily` | `string` | `'sans-serif'` | | Yes |
| `fontWeight` | `number` or `string` | 400 | A string reads through `numericWeight` | Yes, as a number, or `bold` |
| `fontStyle` | `'normal'` or `'italic'` | `'normal'` | | Yes, as `italic` |
| `align` | `TextAlign` | `'left'` | `'left'`, `'center'`, `'right'`, `'start'`, `'end'`, `'justify'`, as CSS `text-align` | No |
| `direction` | `TextDirection` or `'auto'` | `'auto'` | The base direction of bidi reordering, and what `start` and `end` resolve against. `'auto'` is each paragraph's first strong character. | No |
| `lineHeight` | `number` | 1.2 | Multiple of `fontSize` | No |
| `tabSize` | `number` | 8 | Spaces between tab stops, as CSS `tab-size` | No |
| `wrap` | `boolean` | `false` | Break at the box width, at Unicode line-break opportunities (UAX #14). Off, a line runs as long as its text. A word longer than the box is never broken. | No |
| `caretColor` | `string` | The node's fill color when it is solid, else `'#000'` | The edit overlay's caret | No |
| `selectionBackground` | `string` | `caretColor` at 25%, by CSS `color-mix` | The overlay's `::selection` background. `'none'` leaves the browser's own. | No |
| `selectionColor` | `string` | The text's color | The overlay's selected text | No |
| `letterSpacing` | `ScreenLength` | 0 | Added after each grapheme cluster, never between a letter and a mark on it | Yes |
| `underline`, `strikethrough`, `overline` | `boolean` | `false` | | Yes, additively |
| `textTransform` | `TextTransform` | `'none'` | Display only | Yes |
| `fontVariantCaps` | `FontVariantCaps` | `'normal'` | Display only | Yes |
| `script` | `'super'` or `'sub'` | Absent | The default every run inherits. The lines keep the height and baseline unscripted text would have. | Yes |
| `lang` | `string` | Absent | BCP 47 tag every run inherits | Yes |

The run-only fields are `bold`, `baselineShift`, `fontScale`, `rotate`, and the per-run `fill` and `stroke`.

### Resolving a style

| Function | Answers |
|---|---|
| `resolveTextStyle(style?, paint?, scale = 1)` | A `ResolvedTextStyle`: every field filled from `DEFAULT_TEXT_STYLE`, `{ px }` lengths resolved against `scale`, and `fill` and `stroke` taken from `paint`. With no style, no fill, and no stroke it returns `DEFAULT_TEXT_STYLE` itself. |
| `resolveTextStyleInto(out, style?, paint?, scale = 1)` | The same, written into `out` and returned. A field this resolution leaves out (`script`, `lang`, `stroke`) is set to `undefined`, so one object takes resolution after resolution. Throws a `TypeError` for a frozen `out`. |
| `resolveAlign(align, direction)` | `'left'`, `'center'`, or `'right'`. `'start'` and `'justify'` are the start edge, `'end'` the end edge; whether to spread a justified line is carried separately, as layout's `justify` option. |
| `fontString(s)` | A CSS `font` shorthand for `ctx.font`: style, the numeric weight, size in `px`, and the family as CSS names it. A relative keyword (`'bolder'`) becomes the number layout uses. |
| `numericWeight(w)` | A weight as a number: `'bold'` and `'bolder'` are 700, `'normal'` is 400, a numeric string is its number, anything else 400. |
| `isBoldWeight(w)` | `numericWeight(w) >= 600`, the line the font registry draws between regular and bold. |

`scale` is the mean-of-the-axes view scale `resolveScreenLength` takes. `{ px }` sizes on the style resolve
here; sizes a run sets resolve in `resolveRuns`, against its own `viewScale`.

| Constant | Value |
|---|---|
| `DEFAULT_TEXT_STYLE` | The defaults above, with `fill: null`, as a frozen `ResolvedTextStyle`. It is shared: resolve into a copy (`{ ...DEFAULT_TEXT_STYLE }`), never into it. |
| `DEFAULT_TEXT_FILL` | `{ paint: { kind: 'solid', color: '#000' } }`. A node read with no fill paints no glyphs, so whatever creates a text node writes this rather than leaving the fill out. |

`ResolvedTextStyle` has every `TextStyle` field filled (`fontSize` and `letterSpacing` as numbers in world
units, `align` still relative until `direction` resolves it), plus `fill: PaintedFill | null` and an optional
`stroke`. `script` and `lang` stay optional, absent for ordinary text and no language.

`TextPaint` is `{ fill?: Fill | null; stroke?: Stroke | null }`: absent and `null` are no fill and no outline.
A stroke's `width` is in world units and does not scale with `fontSize`. Only glyphs drawn from outlines are
stroked; a glyph in a face without outlines is drawn from a distance field and renders unstroked
([§7.2](02-layout-and-paint.md)).

## Resolving runs

`resolveRuns(runs, style, viewScale = 1, shaper?)` resolves each run against a `ResolvedTextStyle`, giving a
`ResolvedRun` with every field set. `style` must already be resolved, with the same view scale: inherited
`{ px }` lengths arrive resolved on it, and `viewScale` resolves only the run's own. `shaper` decides whether
small caps come from the face's own `smcp` or are synthesized, and defaults to the registered one, as
`layoutRuns` does; a caller handing `layoutRuns` its own `opts.shaper` passes the same one here.
`resolveRunsInto(out, runs, style, viewScale = 1, shaper?)` refills `out` in place and returns it, rewriting a run
object already at an index when it has the same optional fields as its replacement. It is for a caller that
owns `out` and hands none of its runs to anyone who keeps them; one whose runs the layout caches have seen calls
`evictRunsForRefill` first ([§7.2](02-layout-and-paint.md)).

`resolveRunFace(run, style)` is the face alone, `{ fontFamily, fontWeight, fontStyle }`, by the same rules. It
reads no font registry, so asking loads nothing.

- **A run boundary never cuts a code point.** A surrogate pair that authored runs split is moved whole into the
  run holding its high half, which styles it.
- **The weight** is the run's `fontWeight`, else 700 for `bold`, else the node's as a number.
- **The size** is the run's `fontSize`, else the node's times `fontScale`, else times the script's size.
  `baselineShift` is in ems of the node's size, not the run's, so a superscript that shrinks does not also climb
  less. A run made smaller by a relative size keeps its line open at the node's size (`strutSize`).
- **Transforms run first, then small caps** over the transformed text, as CSS orders them.
- **`fill`** is the run's wherever the run names one, `null` included; otherwise the node's.

| `ResolvedRun` field | Meaning |
|---|---|
| `text` | The text as drawn, after `textTransform` and small caps. |
| `srcMap?` | Present when `text` differs in length from its source: where each UTF-16 unit of `text` came from. |
| `fontFamily`, `fontWeight` (a number), `fontStyle` | The face. |
| `fontSize` | World units: what the run's line and rules are set at. |
| `sizeMap?` | Present when not every glyph is drawn at `fontSize`: the size of each UTF-16 unit of `text`. Synthesized small caps make one. |
| `fill` | `Fill` or `null`. A run with neither fill nor stroke emits nothing. |
| `stroke?` | The outline, less its `trim`. Painted only on the outline tier. |
| `letterSpacing` | World units. |
| `underline`, `strikethrough`, `overline` | Resolved additively. |
| `baselineShift` | World units off the line's baseline, positive raising; carries the script's shift. |
| `strutSize?` | The size the run holds its line open at, when a relative size shrank it. |
| `rotate?` | Degrees per glyph, clockwise. |
| `fontFeatures?` | OpenType features a shaper turns on: `['smcp']` for small caps the face draws itself. |
| `lang?` | The run's language, else the node's. |

### Script

`script` expands to a size and a shift, as fractions of the inherited size, from the face the run resolves to:
the face's own `OS/2` superscript and subscript metrics where it states them, otherwise `SCRIPT_METRICS`, per
half. Naming `fontScale` or `baselineShift` on the run overrides that half and leaves the other.

| Name | Answers |
|---|---|
| `SCRIPT_METRICS` | `{ super: { size: 0.583, shift: 0.333 }, sub: { size: 0.583, shift: -0.333 } }`, frozen. |
| `ScriptPreset` | `{ size, shift }`, read-only. |
| `scriptMetrics(face?)` | The presets for `FaceMetrics`: its own where it states them, `SCRIPT_METRICS` where it does not. |
| `scriptMetricsFor(family, weight, style)` | The presets for a face looked up in the font registry, as layout looks up the run. |
| `halfLeadingFor(family, weight, style, fontSize, lineHeight)` | How far below the top of a line box the face's ascent starts, CSS's way, in `fontSize`'s units; negative for a face taller than its line. `undefined` when no registered face states its ascent and descent. |

### Case transforms and small caps

`TextTransform` is `'none' | 'uppercase' | 'lowercase' | 'capitalize'`; `FontVariantCaps` is
`'normal' | 'small-caps'`. Both change only what is drawn. Every caret, selection, and hit test addresses the
source text, so a transform that changes a character's length reports a `RunSourceMap` beside the result.

| Name | Answers |
|---|---|
| `transformRunTexts(texts, transforms, langs = [])` | Each `texts[i]` under `transforms[i]`, as `TransformedRunText[]` (`{ text, srcMap? }`). The runs are read as one paragraph, so final sigma and `capitalize`'s word starts see across run boundaries. Mapping is `toLocaleUpperCase` or `toLocaleLowerCase` under `langs[i]` (`i` uppercases to `İ` under `tr`); `ß` uppercases to `SS`. `capitalize` titlecases the first code point of each word, by UAX #29 word boundaries. |
| `RunSourceMap` | `{ length, starts, ends }`: `starts[i]` and `ends[i]` bound the source code point output unit `i` came from, run-relative; `length` is the source run's length. Present only when some code point changed length. |
| `smallCapsText(text, srcMap?, lang?)` | `SmallCapsText`, `{ text, srcMap?, small? }`: lowercase raised to `lang`'s capitals, `small[i]` marking the units drawn at the small size. A grapheme cluster shrinks whole. `srcMap` composes with the transform's. |
| `smallCapsScale(face?)` | The small size as a fraction of the run's: the face's x-height over its cap height, else `SMALL_CAPS_SCALE`. |
| `SMALL_CAPS_SCALE` | 0.7. |
| `smallCapsScaleFor(family, weight, style)` | `smallCapsScale` of the face the registry finds. |
| `hasOwnSmallCaps(family, weight, style, shaper?)` | Whether `shaper`, by default the registered one, finds the face's own `smcp` glyphs. Then the run is drawn with `fontFeatures: ['smcp']` and not synthesized. The canvas and the edit overlay both ask here. |
| `isSmallCapsLetter(ch, lang?)` | Whether `ch` has a capital other than itself under `lang`. |

## Styling a range of runs

The range algebra reads and writes styling over `StyledRun[]` by character offset. It is what the text editor's
range styling runs on ([§6.10](../06-editing/10-text-on-a-canvas.md#range-styling)).

- **Offsets** index the runs' plain text, in UTF-16 code units. A range is half-open, `[start, end)`, clamped
  and never wrapped; `start >= end` is empty. An end inside a surrogate pair widens to take the whole character;
  one between a letter and its combining mark does not.
- **One canonical form per styling.** A flag (`bold`, `underline`, `strikethrough`, `overline`) is stored only
  when true; absent and `false` read alike. `italic: false` is stored. A run keeps at most one of `bold` and
  `fontWeight`, and one of `fontSize` and `fontScale`: writing either of a pair drops the other
  (`supersededKeys`), unless the patch names both.
- **Copies are shallow.** A `fill` object is shared by reference between the input runs, the patch, the runs
  written, and what `styleAtRange` reports. Treat fills as immutable.

| Function | Answers |
|---|---|
| `styleAtRange(runs, start, end, node?)` | A `RangeStyle`: each key's value where every run overlapping the range agrees, `MIXED` where they differ. Keys no run sets are absent, except the flags, which read `false`. An empty range is `{}`. Given `node` (an `InheritedStyle`, `{ style?, paint? }`), runs that differ only in leaving a key to the node or setting the node's own value read as that value, not `MIXED`. |
| `applyStyleToRange(runs, start, end, patch)` | New runs with `patch` written over the range: runs split at its ends, then neighbors styled alike merged and empty runs dropped across the whole array, on every call, an empty range included. A patch value of `undefined` deletes the key, as `false` does for a flag. |
| `patchRangeStyle(range, patch)` | `range` with `patch` laid over it as a write would leave the runs: for showing styling armed at a caret. |
| `hasStyledRun(runs)` | Whether any run carries styling of its own. A flag stored `false` does not count; `italic: false` does. |
| `supersededKeys(patch)` | The keys a patch clears without naming them: `'fontWeight'` for a patch naming `bold` alone, `'bold'` for one naming a `fontWeight` alone, `'fontScale'` for one setting a `fontSize` alone, `'fontSize'` for one setting a `fontScale` alone. |
| `effectiveRangeStyle(range, style, paint?, runs?)` | What renders across a range: `range` (or `null` for the node alone) resolved over the node's `style` and `paint`. A node's `underline`, `strikethrough`, or `overline` makes that flag `true` across the range. `italic` is the range's where it sets one. Bold is read off the weight that renders (`rangeWeight`), since a run's own `fontWeight` can take a bold node's text back to regular. Other keys are the range's, else the node's; the result has a value for every key but the run-only ones, `fill` when the node is filled, and `stroke` when either has one. |
| `rangeWeight(range, style, runs?)` | `{ fontWeight, bold }` as resolution reads them, either possibly `MIXED`. Given the `RangeRuns` (`{ runs, start, end }`) the range came from, differing weights read bold when every one renders bold. |
| `rangeRendersBold(rangeRuns, style)` | Whether every run in the range renders at a bold weight. `false` for an empty range. |

`MIXED` is the registry's symbol for "these disagree" (`Mixed` is its type). `RangeStyle` maps every
`StyleKey` (every `StyledRun` key but `text`) to its value or `MIXED`; `RunStylePatch` is
`Partial<Omit<StyledRun, 'text'>>`.

### Turning a flag off inside a node that sets it

| Function | Answers |
|---|---|
| `setFlagOverRange(runs, style, start, end, key, value)` | `{ runs, style }` (`SetFlagResult`) with `key` (a `FlagKey`) set to `value` over the range. |
| `unboldOverRange(runs, style, start, end)` | Runs with bold taken off the range: a run with a regular weight of its own keeps it and loses the flag; the rest take `unboldPatch(style)`. |
| `unboldPatch(style)` | `{ bold: false }`, plus `fontWeight: 400` when the node itself is bold. |
| `clearScriptOverRange(runs, style, start, end)` | `{ runs, style }` with `script` taken off the range. |
| `styleHasFlag(style, key)` | Whether the node's style carries the flag; for `bold`, whether its `fontWeight` is a bold weight. |

`setFlagOverRange` takes one of three paths:

| Case | Writes |
|---|---|
| Turning a flag on, or off where the node does not set it | The ordinary write over the range; `style` unchanged. |
| `bold` off, or `italic` off in an italic node | Over the range alone: `unboldOverRange`, or `italic: false`. `style` unchanged. |
| `underline`, `strikethrough`, or `overline` off where the node sets it | The node's flag is cleared, and the flag is written on every run outside the range. The text renders the same, with `StyledRun` unchanged. |

`clearScriptOverRange` takes the same rewrite: in a node with a `script` it clears the node's and sets it on
every run outside the range that has none of its own. `runs` comes back normalized on every path.

## The inline grammar

Runs have an inline spelling: a **run grammar** of delimiter markers, each turning flags on between its opening
and closing occurrence. The default is the markdown subset `**bold**`, `*italic*`, and `***both***`. It is what
the kit writes to the clipboard beside plain text, and what the canvas markdown renderer reads
([§7.2](02-layout-and-paint.md)).

| Name | Shape |
|---|---|
| `RunFlag` | `'bold' | 'italic' | 'underline' | 'strikethrough' | 'overline'`. Valued fields (family, size, paint, `script`) have no inline spelling. |
| `RunMarker` | `{ delimiter, repeat, flags }`: one character repeated `repeat` times, turning `flags` on. |
| `RunGrammar` | `{ markers }`. |
| `MARKDOWN_RUN_GRAMMAR` | `*` three times for bold and italic, twice for bold, once for italic. |
| `runsToMarkdown(runs, grammar = MARKDOWN_RUN_GRAMMAR)` | The runs as a string in `grammar`. |
| `markdownToRuns(input, grammar = MARKDOWN_RUN_GRAMMAR)` | The string read as runs, each flag it turns on set `true`. |

- **A grammar is checked when used.** Both functions throw for a `delimiter` that is not one character of one
  UTF-16 unit (spell a doubled marker with `repeat`), for a backslash or a line break (LF, CR, VT, FF, NEL,
  U+2028, or U+2029) as a delimiter, and for a `repeat` that is not a positive integer. A flag a marker lists
  twice is on, as if listed once.
- **Markers on one delimiter match longest first**, which is what lets `***` mean something other than `**`
  then `*`. A backslash escapes any delimiter and itself, in both directions; before any other character it is
  text.
- **Reading toggles.** Each marker flips its flags. Newlines are text inside a run, not boundaries. A marker
  that turns on a flag nothing turns off again is read as text, as in `5 * 3` or `2**10`: of the markers left
  open at the end, the fewest that close them when read as text, the last of each kind.
- **Writing drops what the grammar cannot spell.** Under the default, `underline`, `strikethrough`, and
  `overline` are dropped; the text still round-trips. Markers are written where a flag changes, not around
  every run, and every flag opened is closed at the end. Empty runs are skipped, and a surrogate pair split
  between runs is rejoined first.
- **Writing checks itself by reading back.** Markers written in a row on one delimiter fuse into one delimiter
  run that can read as another marker. Where a change would misread, the whole string is respelled so that no
  run gains a flag it lacks and the flags dropped cover as few characters as possible, an escaped delimiter
  counting as the one character it shows. A flag can open or close inside a run, between two grapheme clusters,
  where that keeps more of it.

A grammar wanting `~~struck~~` adds `{ delimiter: '~', repeat: 2, flags: ['strikethrough'] }`.

## Read from

In `packages/text`: `package.json`, `tsup.config.ts`, and `src/` (`index.ts`, `test-seams.ts`, `runs.ts`,
`textStyle.ts`, `isTextData.ts`), `src/runs/` (`resolveRuns.ts`, `inheritedStyle.ts`, `rangeStyle.ts`,
`effectiveRangeStyle.ts`, `flagRange.ts`, `codePointCuts.ts`, `delimiterRuns.ts`, `markdownReader.ts`,
`smallCaps.ts`, and the doc comments and signatures of `textTransform.ts`), `src/layout/fitting/tabStops.ts`
(`DEFAULT_TAB_SIZE`), and `src/layout/fitting/textFit.ts` (`scaledLength`). The grammar has no part in
`markdownText.ts`, `markdownLines.ts`, or `markdownSequence.ts`, which lay runs out for §7.2 (2026-12-13).

Not yet covered here, and still to be read from the source: the body of `transformRunTexts` past its doc comment
(how a contextual mapping's pieces are cut).
