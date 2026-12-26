# 26. Text

A label in Stoat has been one string, drawn centered by a painter and changed by nothing. This chapter makes the
labels text: styled runs laid out in the label's box, painted with glyphs from a font registry, and edited in place
through a DOM overlay. The text model is `@weasel-js/text`, fonts are `@weasel-js/font`, and the text node and its
editor are `@weasel-js/text-tools`.

```weasel-embed
chapter: 26
width: 832
height: 630
```

Double-click Start and its label opens with a caret where you clicked. Type, select a word and press Cmd+B on a
Mac or Ctrl+B elsewhere, then press Enter: the history gains one entry, "Edit text". Escape drops the edit
instead. Work and Done are in a group, so the first double-click on either enters the group, as in Chapter 22, and
the next one opens the label.

## Runs

A text is a string and, when part of it is styled, its **runs**. A `StyledRun` is a stretch of the text with the
styling it sets for itself. Whatever a run leaves out it inherits from the node's `TextStyle`, the typography of
the whole text. Glyph paint is in neither by default: a text node keeps it in `data.fill` and `data.stroke`, the
slots every node paints from, and a run may carry a `fill` or `stroke` of its own over them.

| Set on | Fields |
|---|---|
| The style alone | `align`, `direction`, `lineHeight`, `tabSize`, `wrap`, and the editor's caret and selection colors |
| The style, or a run over it | `fontFamily`, `fontSize`, `fontWeight`, italic, `letterSpacing`, `underline`, `strikethrough`, `overline`, `textTransform`, `fontVariantCaps`, `script`, `lang` |
| A run alone | `bold`, `fontScale`, `baselineShift`, `rotate`, and its own `fill` and `stroke` |

`resolveRuns` folds the two into resolved runs with every field filled, which is what layout takes. When a node
carries both `text` and `runs`, the runs' texts joined must equal `text`.

**What a run cannot express** follows from inheriting by absence. It cannot turn a flag off: `bold`, `underline`,
`strikethrough`, and `overline` on a run add to the node's, so a run under an underlined node cannot be plain.
Only `italic: false` is stored, and it means upright. A run also says nothing about the paragraph: alignment,
direction, line height, and wrapping belong to the whole text.

Code that styles part of a text works on runs by character offset. `styleAtRange(runs, start, end)` answers what
the range shares, with `MIXED` for a field its runs disagree on. `applyStyleToRange(runs, start, end, patch)`
answers new runs with the patch written, split at the range's ends and merged where neighbors now match.
`setFlagOverRange` turns a flag off inside a node that sets it, by clearing it on the node and raising it on every
run outside the range. [Runs and styles](reference/07-text/01-runs-and-styles.md) tables every field and function.

## Layout

`layoutRuns(runs, opts)` places glyphs. It draws nothing and knows no view: it reads advances from the font
registry and answers lines whose coordinates are relative to the text's own top-left corner, so a text that moves
is not laid out again. Each line has its box, its baseline, a cell per character, and its placed glyphs.

| Rule | How it works |
|---|---|
| Wrapping | On when `maxWidth` is finite, which a style's `wrap` decides for a node. Lines break at Unicode's line-break opportunities (UAX #14), taking as many words as fit. Trailing spaces hang past the edge, and a word wider than the box is never split. |
| Alignment | `left`, `center`, and `right` are absolute, and `start` and `end` follow the line's direction. A line is placed by its ink inside `alignWidth`. `justify` spreads every wrapped line but a paragraph's last. |
| Line height | A multiple of the font size, 1.2 by default. Every run on a line shares one baseline. |

`cachedLayoutRuns` is the same call remembered, and what the renderer, measuring, and hit-testing all share.
Measuring is layout read back, from a string and a style or from a **text pose**: a box, the text, and its runs,
style, and paint. [Layout](reference/07-text/02-layout-and-paint.md#layout) has every rule, tabs and kerning
included.

| Function | Answers |
|---|---|
| `measureTextBounds(text, style?)` | The size of one unstyled string. |
| `fitBoxToText(pose)` | The pose resized to hold its text: taller at the same width, or both ways. |
| `caretIndexAt(x, y, pose)` | The character offset a point puts the caret at. Below the last line is the end of the text. |

## Paint

`paintRuns(laid, runs)` turns a layout into what to draw: groups of glyphs that share a face, a glyph tier, and a
paint, and the underline, strikethrough, and overline rules as rectangles. Nothing it decides moves a glyph.
**A recolor never lays text out again:** a layout's key holds no fill, stroke, or rule, so two texts that differ
only there share one layout, and the painting is redone alone. App code seldom calls either function: a painter
returns a `'text'` draw command, as Chapter 4's `textCommand` builds, and the renderer lays out and paints it when
it draws the frame. [Paint](reference/07-text/02-layout-and-paint.md#paint) describes the groups.

## Fonts

A **face** is one family at one weight and style. The **font registry** holds the faces a page can draw. It is
module state shared by every canvas, and `@weasel-js/core/renderer` re-exports the calls that fill it. What
serves a face is a **glyph tier**:

| Tier | Registered with | Draws a glyph from | Gives |
|---|---|---|---|
| Baked atlas | `registerFont(family, variant, metricsUrl, atlasUrl)` | A distance-field image made ahead of time | A fixed set of characters, ready as soon as its two files load. |
| Canvas | `registerCanvasFont(family)` | A distance field made at run time from what the browser draws for the family | Any font the browser has, with no file to ship. |
| Outline | `registerFontOutlines(family, variant, source)` | The glyph's own contours, read from a TTF, OTF, or WOFF file | Exact edges at any zoom. The only tier that can stroke a glyph or hand it over as a path. |

**Which tier paints a glyph** is settled for the run, then for the glyph. A run resolves to a face: the exact
atlas variant, else the nearest atlas variant of its family, faking bold or italic if it must, else the canvas
tier, else an outline face. Then each glyph can move. A character the atlas lacks is drawn by the canvas tier. A
glyph at 48 on-screen pixels or more is painted from its outline where its face has one, and so is every glyph of
a stroked run. Advances stay those of the tier the run resolved to, so crossing the size moves no line break.

**Fallback** is what happens to a family no tier serves, set by `setFontFallbackPolicy`. `'substitute'`, the
default, draws in the default family and warns once. `'canvas'` enrolls the family with the canvas tier, and
`'none'` draws nothing. With nothing to substitute, the console says `no metrics for "sans-serif"`.

**Glyphs can arrive late.** Every tier answers at once, so a glyph that is not ready is left out, never guessed.
The canvas tier makes 16 glyphs a frame and the rest on later ticks, and an outline face's file loads when text
first asks for it. `subscribeGlyphReady(cb)` fires when either lands, and a canvas listens and repaints.

Until now Stoat drew in the face its app shell registers, a baked atlas of one regular weight. Rich text wants a
real bold, so Stoat registers a family of its own:

```ts
--8<-- "stoat/src/steps/26-text/fonts.ts"
```

The canvas tier paints the labels. It fetches nothing, bold and italic are the browser's own faces where an atlas
of one weight would fake them, and the edit overlay later in this chapter is DOM text the browser sets in the same
family. The cost is that the family has no outlines, so a label cannot be stroked or turned into a path. The
lane's title, still a text command from its painter, names the family in its style.
[Fonts](reference/07-text/03-fonts.md) covers each tier, the fallback chain, and the files that load.

## Scripts

Shaping and bidi change where glyphs go, and the text package depends on neither. **Shaping** picks the glyphs
a face draws for characters in context: Arabic joining forms, Indic conjuncts, ligatures. **Bidi** decides which
way each stretch of a line reads. Each is a package an app registers once at startup, before text is laid out.

| Engine | Package | Registered with | Needs |
|---|---|---|---|
| Bidi | `@weasel-js/bidi`, whose `bidi` is the engine | `registerBidi(bidi)` | Nothing else. |
| Shaper | `@weasel-js/text-shaping`, whose `loadShaper()` fetches HarfBuzz, about 450 kB | `registerShaper(await loadShaper())` | The font file of each face it shapes, registered with `registerFontOutlines`. |

Latin, Greek, Cyrillic, and CJK text is correct with neither. Hebrew needs bidi. Arabic, the Indic scripts, Thai,
and Khmer need both. Text that needs a missing engine still draws, unjoined or in typing order, and warns once.
Stoat registers neither.
[What each engine needs](reference/07-text/04-shaping-and-direction.md#what-each-engine-needs) has the full grid.

## Text as a node

A **text node** is a leaf whose `data.text` is a string. Nothing else marks it. The `text` preset from
`@weasel-js/text-tools/presets` teaches a canvas to treat such a node as text.

| The preset brings | Which does |
|---|---|
| `TEXT_PAINTER`, id `kit:text` | Paints any node with a `data.text`, laying it out in the node's pose box. |
| `textNodeRouting` | Routes the node as the kind `'text'`. |
| `TEXT_PROPERTIES` | Edits the kind in an inspector: the content, the typography, and the box. |
| The canvas's own editor and the `textEdit` dep | Open a text node in place. |
| `enterTextEditAt` | Binds a double-click on text to that editor. |
| A plain-text content handler | Makes a text node from pasted text (Chapter 27). |

A label's data becomes `TextNodeData` with Stoat's role beside it:

```ts
--8<-- "stoat/src/steps/26-text/label.ts"
```

The pose is the layout box, so `wrap` breaks a long label at its box's width less the `padding`, and
`verticalAlign` centers the lines in its height. The painter draws less as text gets small: under 6 device pixels
of font size each line is a bar, and under 3 nothing is drawn. Stoat's preset includes the kit's and drops the
label painter it had:

```ts
--8<-- "stoat/src/steps/26-text/preset.ts:stoat-preset"
```

The label stays an unpickable child of its box, so a press still selects the box and the inspector never shows
`TEXT_PROPERTIES` for it. [The text node](reference/06-editing/10-text-on-a-canvas.md#the-text-node) lists
every data field, among them `background`, `overflow`, and `fit`.

## Editing in place

Text is edited in a DOM element laid over the node, so the caret, selection, input methods, and the clipboard are
the browser's. `useTextEdit` from `@weasel-js/text-dom` builds that **overlay**: a `contenteditable` element in
the node's face, size, color, alignment, and wrapping, scaled by the view's zoom, and moved until its first
baseline sits on the canvas's. The canvas leaves the node's glyphs out while the overlay stands in for them.

| Layer | From | For |
|---|---|---|
| `useTextEdit` | text-dom | Text that is not in a scene: it knows a pose and callbacks. |
| `useSceneTextEdit(scene, container, options)` | text-tools | An app's own editor over a scene, for controls that read the edit: a bold button, a size field. |
| The canvas's own editor | The `text` preset | Everything else. It mounts its overlay in the canvas's offset parent, which needs a `position`. |

| Moment in an edit session | What is written to the document |
|---|---|
| A keystroke | Nothing. The draft is shown through a hold in `scene.overrides` (Chapter 14), so every canvas paints it and no reader of the document sees it. |
| Commit | One `scene.batch('Edit text', …)` holding one update of the text and its runs. An edit that changes nothing writes nothing. |
| Cancel | Nothing. The hold is released. |
| The end, either way | `scene.history.seal()`, so the next edit of the node is an entry of its own (Chapter 7). |

Enter commits, and so does a press outside the overlay or focus leaving it. Shift+Enter is a new line, and Escape
cancels. Mod+Z steps the overlay's own history, which never reaches the scene. While the overlay is open it is a
text field, so Chapter 15's rule holds: B types a letter, and Delete removes a character, not the box.

**Styling a range** runs on the range functions from "Runs". Mod+B, Mod+I, Mod+U, and Mod+Shift+X toggle bold,
italic, underline, and strikethrough. With characters selected, the shortcut rewrites the runs under them. At a
bare caret it arms the style for the next character typed. The runs reach the node with the text, in one write.
[Editing in place](reference/06-editing/10-text-on-a-canvas.md#editing-in-place) and
[Editing text in the DOM](reference/07-text/05-editing-text-in-the-dom.md) have the rest.

## Tools

The `textTools` preset adds tools that make text, whose palette glyphs are core's. With the **text tool** (T), a
drag makes an empty text node and opens it, and the node and its first edit are one undo entry. The **sticky-note
tool** (S) makes a **sticky note**, a text node with a `background`, padding, an edge, and a shadow: a click places
one at a set size, and a drag sizes it. Under either tool a click on a selected text node opens it. `whiteboard` is
a preset of presets: pan and zoom, select, move, resize, and edit, with both tools. Stoat adds none of these, since
its only text is a box's label.
[The tools](reference/06-editing/10-text-on-a-canvas.md#the-text-and-sticky-note-tools) lists their options.

## Text and paths

**Text to outlines.** `textToPath(data, pose)` answers one path holding every glyph and rule a text node draws,
and `textToPathsByPaint` one path per paint. Both need an outline face for every glyph and throw a
`TextOutlinesError` where one is missing, which is what a Stoat label in its canvas family would get. Path-tools'
"Create Outlines" action replaces a selected text node with path nodes through the same outline.

**Text along a path** is one of Chapter 25's path effects. `textAlong` lays a text node's characters end to end
along a path and turns each to it. Only the first line follows the path, and a click on the result in path edit
opens the text. [Text as paths](reference/07-text/02-layout-and-paint.md#text-as-paths) and
[Text along a path](reference/06-editing/09-path-effects-and-warps.md#text-along-a-path) are the contracts.

## The example

Stoat binds nothing for the double-click. The `text` preset brings `enterTextEditAt`, bound to a double-click on
a body, and Chapter 22's `group.enter` is bound to the same input. Ranking does not settle it. Each action's
`enabled()` declines where the other applies, and Chapter 13's walk passes a declined action and asks the next:

| Double-click on | `group.enter` | `enterTextEditAt` | Result |
|---|---|---|---|
| Start, Later, or a box in the lane | Declines: a press there selects a box, which cannot be entered. | Enabled: text is under the point, and the double-click names no group. | The label opens. |
| Work or Done, the group not entered | Enabled. | Declines: the double-click names the group above the text. | The group is entered. |
| Work or Done, the group entered | Declines: a press there now selects the box. | Enabled. | The label opens. |

The caret lands at the glyph under the pointer, found by `caretIndexAt`. The editor reaches a label although it is
unpickable, because it looks for text at the point itself, where a press looks for what it selects. Such a label
opens from anywhere in its box, unless another text's lines are under the pointer; a pickable text opens from its
lines, or from its whole box when it has a background.

`label.ts` and `fonts.ts` are new. Every place that made a label calls `labelData`: `document.ts`, `edits.ts`,
and `BoxInsert.tsx`. `drawBox.ts` loses the label painter. The "Boxes" list still reads `data.text`. Runs are
plain data and save as they are, but a file from an earlier chapter holds labels with only a role and a text, whose
look was its painter's. So `file.ts` hands the decoded snapshot to `withTextLabels`, from `label.ts`, before loading
it: a label with neither a style nor a fill gets what `labelData` makes, and every other node is left alone. The
app migrates its own data once the scene is decoded, as the serialization guide says. An upgraded scene no longer
matches the history saved with it, so the status line reports that history mismatched. A file whose labeled boxes
were all deleted before it was saved upgrades nothing, yet its history's undo would bring an earlier label back, so
`restoreSavedHistory` (`saved.ts`) reports that history mismatched too and leaves it out. `Stoat.tsx` gives the overview's wrapper a class, and `Stoat.css`
positions it, because each canvas mounts an editor of its own. One side effect comes with the preset:
`presets.draw` includes `ingest`, so pasting plain text now makes a text node on the page.

## Testing the step

```tsx
--8<-- "stoat/src/steps/26-text/Stoat.browser.test.tsx"
```

The first test pins the edit session: a double-click opens the overlay holding the label's text, typing changes
the overlay while the list and the history stay as they were, Enter adds one "Edit text" entry, and Undo takes it
back. The second pins Escape. The third pins who takes the double-click on a grouped box, before and after the
group is entered. The fourth arms bold at the caret, then checks the saved file holds two runs that spell the new
text, and that opening the file brings them back. None of these reads a glyph's pixels: they read the overlay's
text, the list, the history, and the file. They run in a real browser because the overlay takes real key events.
The last two pin what the rest of the app does around the text: hiding a page takes its paper and its caption with
it, and a long label is cut short in the Boxes list so the page it is on stays in view.
