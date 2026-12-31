---
packages: [text-tools, text-dom, core, editing]
---

# 6.10 Text on a canvas

A **text node** is a leaf whose `data.text` is a string. text-tools teaches a canvas that kind: the `kit:text`
painter draws it, routing classifies it as `'text'`, the property panel edits it, and the `insert` dep mints it.
It also opens one for editing in place, by mounting text-dom's contenteditable **overlay** over the node in the
node's face, size, and alignment, showing each keystroke to the scene as an override, and writing the result as
one undo entry when the edit ends. On top of that come the text and sticky-note tools, plain-text paste, and a
ready-made whiteboard. A **sticky note** is a text node with a `background`; it has no kind of its own.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/text-tools` | The preset builders (`createTextPreset`, `createTextToolsPreset`) and `textNodeRouting`; the node kind (`TEXT_PAINTER`, `TextNodeData`, `textBoxOf`, `textPoseOf`, `textLayoutScale`, `textFrameOf`, `edgeColor`, `textOutlineOf`, `textEffectItems`, `TEXT_LADDER` and its thresholds, `TEXT_PROPERTIES`, `textNodeFactory`); editing (`useSceneTextEdit`, `textEditJoin`, `drawOneWithoutEditedText`, `withoutText`, `TextEditDep`, `DropEmpty`, `CanvasTextEditorOptions`); `createTextLayer`; the actions; the tools (`createTextTool`, `useTextTool`, `createStickyTool`, `useStickyTool`, `TEXT_TOOLS`, `useTextToolsTools`, `stickyNodeFactory`, `stickyData`, `STICKY_DEFAULTS`); and paste (`createTextHandler`, `textContentHandler`). | A required peer (`>=18`), beside `@weasel-js/core` and `@weasel-js/geom`. The `use…` hooks and the canvas's own editor need it; the `create…` builders, the painter, and the actions do not. |
| `@weasel-js/text-tools/presets` | `text`, `textTools`, and `whiteboard`. | As above. |
| `@weasel-js/text-dom` | `useTextEdit`, the hook under `useSceneTextEdit`, with its option and return types and `TEXT_EDIT_FONT_HOLD`; `replaceRunRange` and `runStyleAt`; and the run and DOM conversions. A dependency of text-tools, installed with it. | A required peer (`>=18`). |

The text itself is Part 7: runs and styles ([§7.1](../07-text/01-runs-and-styles.md)), layout and
paint ([§7.2](../07-text/02-layout-and-paint.md)), fonts ([§7.3](../07-text/03-fonts.md)),
shaping ([§7.4](../07-text/04-shaping-and-direction.md)), and the DOM editor in depth
([§7.5](../07-text/05-editing-text-in-the-dom.md)). Nodes are [§3.2](../03-the-scene/02-nodes.md);
overrides and holds, [§3.15](../03-the-scene/15-overrides.md); editing sessions,
[§3.17](../03-the-scene/17-editing-sessions.md); painters, ladders, and the `TEXT_PAINTER` field table,
[§4.6](../04-drawing/06-painters.md#text); routing traits, [§5.16](../05-input/16-picking.md#routing-traits);
deps, [§5.4](../05-input/04-deps-dependencies.md); tools and tool options, [§5.12](../05-input/12-tools.md);
presets, [§5.14](../05-input/14-presets.md); content arriving, [§5.20](../05-input/20-content-arriving.md). The
`insert` action and `place`, which both tools bind, are [§6.6](06-making-shapes.md); text along a path,
[§6.9](09-path-effects-and-warps.md#text-along-a-path); paints, [§6.4](04-style.md).

## Presets

| Preset (`/presets` name) | `id` | Brings |
|---|---|---|
| `text` | `'text'` | `TEXT_PAINTER` as a shape; `textNodeRouting`; `TEXT_PROPERTIES`; the `text` and `sticky` insert factories (`textNodeFactory`, `stickyNodeFactory`); the actions `enterTextEdit`, `enterTextEditAt`, and `editEffectText`; the canvas's own editor and the `textEdit` dep; and `textContentHandler`. |
| `textTools` | `'tools:text'` | The text and sticky-note tools, mounted. Includes `text` and editing's `insert`. |
| `whiteboard` | `'whiteboard'` | Includes core's `view` and editing's `pick`, `move`, `resize`, and `edit`, and `textTools`. |

| Builder | Options | Default |
|---|---|---|
| `createTextPreset(options?)` | `editor`: `CanvasTextEditorOptions`, which is `useSceneTextEdit`'s options or `false` for no editor of the canvas's own. | `{}` |
| `createTextToolsPreset(options?)` | `behaviors` and `share`, given to both tools; `sticky`, the sticky tool's other options; `text`, the text preset the tools include, for a canvas configuring its editor. | `text` is `textPreset` |

- **`textNodeRouting`** classifies a node as `'text'` when it is not a group and `isTextData(data)` holds (its
  `data.text` is a string). It runs ahead of the canvas's own routing, so an SVG-imported text node that also
  carries a fallback `path` routes as text, not as a path.
- **The whiteboard** pans and zooms, selects, moves, resizes, and edits, with text and sticky notes. It brings no
  rotate, no shape tools, and no `ingest`, so plain-text paste is off (see "Plain-text paste" below). A pencil is
  path-tools' `usePencilTool`, passed in `tools`.

## The text node

| `TextNodeData` field | Shape | Meaning |
|---|---|---|
| `text` | `string` | The content. Required; its presence is what makes the node text. |
| `style` | `TextStyle` | Typography for the whole node ([§7.1](../07-text/01-runs-and-styles.md)). |
| `runs` | `readonly StyledRun[]` | Rich text. When present, its plain text must equal `text`. |
| `fill`, `stroke` | `Fill`, `Stroke`, `INHERIT`, or `null` | The glyphs' paint. `INHERIT` takes the container's ([§4.6](../04-drawing/06-painters.md#inherited-paint)). |
| `verticalAlign` | `TextVerticalAlign` | Where the lines sit in the box's height. |
| `background` | `Fill` or `null` | Paint over the whole pose box, under the glyphs. |
| `padding` | `number` | World units from the pose box to the box the text lays out in, on every side. |
| `overflow` | `'visible'` (default) or `'clip'` | Text past the box is drawn there, or cut at the box's edge. |
| `fit` | `TextFit` | `'shrink'` sets the text at the largest size, at most its own, whose lines fit inside `padding`. Default `'none'`. |
| `edge` | `TextEdge` | `{ width, shade }`: a rule just inside the box, the background's color mixed `shade` (0 to 1) toward black in OKLab. Needs a solid background. |
| `shadow` | `TextShadow` | `{ x, y, blur, alpha }`: black at `alpha`, offset and blurred in world units. Needs a background. |

A sticky note's data also carries `minSize`, the floor a resize stops at, which the painter counts among its
content keys.

| Function | Answers |
|---|---|
| `textBoxOf(d, p)` | The box the lines lay out in: `p` inset by `d.padding` (negative read as 0), never past its center. |
| `textPoseOf(d, p, inherited?)` | The node as the `TextPose` every text consumer reads, in that box. Inherited paint is resolved; a stroke with no paint is dropped rather than thrown on in the renderer. |
| `textLayoutScale(d, scale)` | The view scale `d` lays out at: `scale` when its style or a run sizes `fontSize` or `letterSpacing` in `{ px }`, else 1, so world-sized text keeps its memo through a zoom. |
| `textFrameOf(d, box)` | `{ shadow, edge }` ready to draw, each `null` when there is none, and both `null` with no background. `shadow.opacity` is deprecated: one alpha for every path, where `alphas` has one per path. |
| `edgeColor(background, shade)` | The edge's hex color, or `null` for a background with no single color. |
| `textOutlineOf(d, box, inherited?)` | The glyphs as a `NodeOutline`: `path()`, `parts()` (one per paint), `load()`, and `stroked`. A face whose outlines cannot be had throws `NodeOutlineError`, marked `pending` while the outlines are loading. |
| `textEffectItems(data, pose)` | The first line's grapheme clusters as path-effect items. `[]` while a face's outlines load (the load is started, and the derivation reruns when it lands), and `[]` with a development warning once per family where the text can have no outlines. |

### The painter

`TEXT_PAINTER` (`kit:text`) claims a node with a paintable pose and a `data.text`; its fields are tabled in
[§4.6](../04-drawing/06-painters.md#text). The rules that reach past the painter:

- **The pose is a layout box.** Picking reads the silhouette, the union of the line boxes, so blank space in a
  wide box does not take clicks. A node with a background is its whole box. A node with no non-blank line answers
  no silhouette, and stays pickable by its pose rect.
- **Clipping is the box, not the padding.** `overflow: 'clip'` cuts glyphs, silhouette, and outline at the pose
  box. The outline is cut with a boolean only where a glyph's bounds cross the box.
- **The ladder.** Below 3 device pixels of the largest font size (`TEXT_GREEK_FROM_PX`), after any shrink, the
  node draws only its backdrop (background, edge, shadow). From there to 6 (`TEXT_FULL_FROM_PX`) each line is a
  bar estimated from character counts at half an em per character, never laid out (`paintGreekText`), painted as
  its runs are filled, or stroked where they have no fill. Text sized in `{ px }` always draws in full (`textFontSizeOf` answers `Infinity`).
- **Generation.** The painter's memo and geometry follow the font faces and the registered layout engines, so a
  face that loads late redraws and re-measures every text node.

### Properties

`TEXT_PROPERTIES` is the `'text'` entry for a `SelectionPanel`. It leads with the content and trails with the
typography, around the standard shape sections, and adds `data.background` (default white) to Appearance.

| Field | Control | Shown default |
|---|---|---|
| `data.text` | Text | `''` |
| `data.style`: `fontFamily`, `fontSize`, `fontWeight` | Font, Size (world units, at least 1), Weight | `'sans-serif'`, 16, 400 |
| `data.style`: `fontStyle`, `underline`, `strikethrough`, `overline`, `script` | One row of toggles: Italic (stored as `'italic'`, cleared rather than `'normal'`), the three rules, super and sub | off |
| `data.style`: `letterSpacing`, `textTransform`, `fontVariantCaps`, `lang` | Tracking (world units), Case, Small caps, Language (a BCP 47 tag) | 0, `'none'`, `'normal'`, `''` |
| `data.style`: `lineHeight`, `wrap`, `tabSize`, `direction`, `align` | Leading (at least 0.5), Wrap, Tab size (in spaces), Direction, Align (left, center, right, justify, start, end) | 1.2, off, 8, `'auto'`, `'left'` |
| `data.padding` | Padding, world units | 0 |
| `data.verticalAlign` | Vertical: top, middle, bottom | `'top'` |
| `data.overflow` | Clip, a switch: on writes `'clip'`, off removes the key | off |
| `data.fit` | Shrink to fit, a switch: on writes `'shrink'`, off removes the key | off |

**A write to `data.text` respells `runs`** (the entry's `settle`). The characters between the longest common
head and tail are replaced, styled as the run they start in, or where nothing is replaced as the run to their
left, so the runs never disagree with the text. A surrogate pair is never split.

### Inserts

| Factory | Insert `kind` | Makes |
|---|---|---|
| `textNodeFactory` | `'text'` | `{ text: extras.text ?? '', fill }`. `fill` is the tool's `style.fill` as a fill, `null` for none, or `DEFAULT_TEXT_FILL` when the tool sets none. Style defaults are the painter's. |
| `stickyNodeFactory` | `'sticky'` | `stickyData(extras)`: a text node with a background ("The sticky-note tool", below). |

The factories answer `data`; the box is the insert's ([§6.6](06-making-shapes.md#node-factories)). **A node made
empty is made to be typed into:** its insert batch takes `textEditJoin(id)`, so the first edit joins its undo
entry and one undo takes the node and its text together, and once inserted it opens through the `textEdit` dep
with the caret at 0. A node arriving with text, as a paste does, is its own entry and opens nothing. A canvas
wanting its own node overrides `insertNodeFactories.text` or `.sticky`, not the tool.

## Editing in place

### Ways in

| Action `id` | Label | Binding | Requires | What it does |
|---|---|---|---|---|
| `enterTextEdit` | Enter text edit | None of its own; the tools bind a click on `'selected-body'` | `textEdit`, `operands` | Opens the one selected node. Passes the gesture on (`'pass'`) for a selection of other than one, no `textEdit`, or a node `isTextNode` rejects; with no `isTextNode` it opens any one selected node. |
| `enterTextEditAt` | Edit text here | Double-click on a body (`enterTextEditAt.doubleClick`, `yields`) | `textEdit`, `hitAt` | Opens `textEdit.textAt(world)`, the caret at the glyph under the pointer. Disabled where no text is there, or where the double-click names a group above the text, which is the group's to enter. |
| `editEffectText` | Edit text along the path | Click on a body, no modifiers (`editEffectText.click`) | `textEdit`, `nodeAtPoint`, `scene`, `editAnchors` | In path edit of a path a text-along effect hides, a click on the effect opens its text with the caret at the end. Disabled off the effect, on an anchor, on locked text, on a source `isTextNode` rejects, and over any path but the one open. |

`enterTextEdit` and `enterTextEditAt` are eligible in mode `'normal'`; `editEffectText` under the
`anchors.edit` capability. The last two take `world` as a param.

### The `textEdit` dep

`TextEditDep` is what every way in calls:

| Member | Meaning |
|---|---|
| `startEdit(id, opts?)` | Open node `id`. `opts.caret`: a character offset, `'end'`, or `'all'` (the default, which selects the whole text). |
| `textAt(at)` | The top-most text node the editor would open at world point `at`, and the caret there, or `null`. |
| `isTextNode?(id)` | Optional. Absent, `enterTextEdit` opens any one selected node; present and `false`, it passes. |

Three sources answer it, each over the one before:

| Source | Answers |
|---|---|
| A stub, among `text`'s components | A `startEdit` that does nothing (with a development warning), a `textAt` that finds nothing, and an `isTextNode` of `isTextData`. |
| The canvas's own editor | Its editor, or the editor of a host's `useSceneTextEdit` of the same scene whose container holds the canvas. |
| A `textEdit` source a child of `<SceneCanvas>` registers | Whatever it publishes: the way in for a host editor whose container does not hold the canvas. |

### The canvas's own editor { .react }

`text` mounts an editor per canvas: `useSceneTextEdit`'s machinery, configured by `createTextPreset({ editor })`.

- **It mounts in the canvas's containing block**, its offset parent, else its parent, so that element wants a
  position. It mounts nowhere when the canvas paints into a host's element (`paintInto`), or with `editor: false`.
- **It stands down for a host's editor**: a `useSceneTextEdit` of the same scene whose container holds the canvas.
  The `textEdit` dep then answers with the host's, so a double-click opens one overlay, not two.
- **Its overlay stands in for the glyphs** of the node it has open (core's `registerPaintStandIn`): the canvas
  leaves out that node's text, at every rung of the ladder, and goes on painting the rest, a background among it.

### `useSceneTextEdit` { .react }

`useSceneTextEdit(scene, container, options?)` wires a host's own editor, for character controls that read the
edit's state. `container` holds the overlay and must be positioned. A `<SceneCanvas>` of the same scene inside
`container` answers its `textEdit` dep with this editor and leaves out the glyphs of the node it has open.

| Option | Default | Meaning |
|---|---|---|
| `isText(data)` | `isTextData` | Which nodes a double-click opens; any other passes the click to text under it. |
| `getText`, `getStyle`, `getRuns`, `getVerticalAlign`, `getPadding`, `getOverflow`, `getFit` | `data.text ?? ''`, `data.style`, and so on | Read each field from `data`, for data of another shape. Under `getOverflow` of `'clip'` the overlay clips too and scrolls the text in the box; under `getFit` it sets the text at the size the canvas fits it to. |
| `getPaint(data)` | `data.fill` and `data.stroke`, inherited paint resolved as the canvas shows it | The overlay's paint. |
| `setText`, `setRuns`, `setStyle` | `{ ...data, text }`, `{ ...data, runs }`, `{ ...data, style }` | Fold an edit into `data`. All three go into one `scene.update`. `setStyle` is written only when a toggle clears a flag the node itself sets. |
| `view` | Read live from the first weasel canvas inside `container` | The view the overlay projects through: a `View`, or a thunk re-read on every projection. With no canvas there, world units pass through as screen pixels. |
| `isPlain(data)` | none | Whether the node's document holds its text as a plain string, as a compiled label's does: its edit declines styling and writes `text` alone. |
| `isEditorChrome(el)` | none | Whether `el` is the editor's own controls; focus moving into it does not end the edit. |
| `escape` | `'cancel'` | What Escape does: `'cancel'` drops the edit, `'commit'` keeps it. |
| `fontHold` | `TEXT_EDIT_FONT_HOLD`, 100 ms | How long an opening edit waits for its face before showing the fallback. `0` never waits. |
| `onStart(id)`, `onEnd(id, wrote)` | none | Called as an edit opens, and as it closes, after its commit is written and an empty node dropped. `wrote` says whether the edit changed the scene: `false` for one canceled, left as it was, or refused by a lock. |
| `dropEmpty` | `false` | Remove a node whose edit ends with only whitespace in its text and runs: `true` any, or a test of the node. The removal joins the edit's undo run. |

It answers `useTextEdit`'s return ([§7.5](../07-text/05-editing-text-in-the-dom.md)) with
`startEdit` refusing a locked node, plus:

| Member | Meaning |
|---|---|
| `textAt(at)` | The top-most unlocked, unhidden text node at world `at`, hit as painted, and the caret at the glyph there. Text is hit where a pick hits it: on its lines, past its box too, or across its box when it has a background or no lines, and only inside its containers' clips. A `pickable: false` label is hit too, across its box where no text's lines are under the point. A text-along effect hiding its text answers for it within any glyph's bounds, caret at the end. |
| `isTextNode(id)` | `isText` of the node, `false` for a locked one. |
| `drawOne` | `defaultDrawOne` less the glyphs of the node being edited, for anything else that draws the scene. |

- **The overlay is placed in the node's painted frame**, so text inside a container whose pose is a frame is
  edited where it is drawn. Width and height stay in world units and reach the screen through the overlay's
  CSS zoom, which keeps run-level `fontSize` and `letterSpacing` right at any zoom.
- **The clips of the node's containers cut the overlay** as they cut the glyphs, while typing too.
- **Text that `fit` shrinks** is edited at its own size, under a zoom smaller by the fit and in a box larger by
  it, so it shows at the drawn size and writes its own sizes back.
- **A node locked during the edit**, itself or through a parent or its layer, cancels it, and **one hidden** commits
  it: what was typed is kept. Text a path effect hides goes on being edited while the effect shows. A node removed
  takes no write, and its edit goes on in case the removal is undone. Replacing the `scene`
  cancels any open edit, since a node of the same id in the new scene is another node.
- `drawOneWithoutEditedText(editingId, base = defaultDrawOne)` and `withoutText(cmds)` are the pieces: the
  second drops every text command at any depth, the bars the ladder draws for small text, and any group left
  empty by it.

### Drafts and the commit

| Moment | What is written |
|---|---|
| Each keystroke | The draft is shown through an override hold (`scene.overrides.hold()`, [§3.15](../03-the-scene/15-overrides.md#holds)) that folds it into whatever the node stores. The document holds no draft, and a recorded write made meanwhile shows through it. Readers that see the node elsewhere (a path effect laying the text, a second view) follow each keystroke. |
| Commit | `scene.batch('Edit text', …, textEditJoin(id))`: one `scene.update` of text, runs, and style, then the hold is let go, after the write so no frame shows the old text. An edit that changes nothing writes nothing. |
| Cancel | The hold is let go. No entry, and the redo stack is left as it was. |
| End, either way | `dropEmpty` runs, then `onEnd`, then `scene.history.seal()`, so a later edit of the node is an entry of its own. |

`textEditJoin(id)` is `{ coalesceKey: 'textEdit:<id>' }`. Pass it to a batch that makes a node for an edit to
fill in, `scene.batch('Add label', add, textEditJoin(id))`, and the edit's commit joins that entry.

### Keys in the overlay

| Key | Does |
|---|---|
| Enter | Commits. |
| Shift+Enter | A new line. |
| Escape | Cancels, or commits under `escape: 'commit'`. |
| Mod+Z; Shift+Mod+Z or Mod+Y | Steps the overlay's own history. |
| Mod+B, Mod+I, Mod+U | Bold, italic, underline. |
| Mod+Shift+X | Strikethrough. Shift is required: bare Mod+X is cut. |
| Mod+Shift+=, Mod+Shift+- | Superscript, subscript. The unshifted pair is browser zoom. |

Mod is Cmd on a Mac and Ctrl elsewhere; on a Mac, Ctrl chords are left to text editing, and no style shortcut
holds Alt. Keys an input method owns are left alone. Blur commits, and so does a press outside the overlay,
unless it lands in `isEditorChrome`.

### Range styling

Styling controls act on the overlay's selection through the hook's return:

| Member | Meaning |
|---|---|
| `selection` | `{ start, end, backward? }`, half-open over the text, or `null` when nothing is edited. It survives focus leaving the overlay for a control, and clears on `startEdit` and when the edit ends. |
| `rangeStyle` | What every run in the selection shares, `MIXED` where they differ; at a collapsed caret, the styling the next character inherits. |
| `pendingStyle` | Styling armed at a collapsed caret, applied to the next character typed. Moving the caret drops it. |
| `effectiveStyle` | The node's style and paint, `rangeStyle` over it, `pendingStyle` last: what a control shows. |
| `nodeStyle` | The node-wide style the edit has rewritten and not yet written, or `null`. |
| `applyStyleToSelection(patch)` | Restyle the runs under a range, or arm `pendingStyle` at a collapsed caret. Lowering a flag or a `script` the node sets clears it on the node and raises it on every run outside the range; bold and italic are written over the range instead. |
| `toggleStyle(toggle)` | Set a `StyleToggle` (a flag, `'super'`, or `'sub'`) where the range does not uniformly carry it, else clear it. |

The run algebra under these is [§7.1](../07-text/01-runs-and-styles.md); how the overlay holds runs, and
paste and drop as runs, [§7.5](../07-text/05-editing-text-in-the-dom.md).

## The text and sticky-note tools

| Hook | Builder | Tool `id` | Key | Cursor |
|---|---|---|---|---|
| `useTextTool(options?)` | `createTextTool` | `text` | T | `text` |
| `useStickyTool(options?)` | `createStickyTool` | `sticky` | S | a crosshair marked with a rect |

Both carry the `text.create` capability and sit in palette group `text`. `TEXT_TOOLS` is the `ToolSet` naming
them (`'text'`, `'sticky'`, labeled "Text"), and `useTextToolsTools(options?)` builds both, keyed by id, for
`<SceneCanvas tools>` beside `textTools.text`. Each takes `InsertToolOptions` (`behaviors`, `share`;
[§6.6](06-making-shapes.md)).

| Tool | Gesture | Action | Params |
|---|---|---|---|
| Text | Drag (`INSERT_DRAG_MODS`) | `insert` | `{ kind: 'text' }` |
| Text | Click on the selected body | `enterTextEdit` | |
| Sticky | Drag | `insert` | The look, `kind: 'sticky'` |
| Sticky | Click | `place` | The look and `size` |
| Sticky | Click on the selected body | `enterTextEdit` | |
| Both | `INSERT_REPOSITION_BINDING` | `insert.reposition` | |

A click on a selected node of another kind is passed on, so the sticky tool's `place` takes it.

**`TEXT_TOOL_OPTIONS`** is the text tool's fill, shared under `textFill` rather than the shapes' `fill`, so a white
shape fill does not set white text on a white page. Its default is `DEFAULT_TEXT_FILL`.

### The sticky-note tool

**`STICKY_TOOL_OPTIONS`** are the note's own, shared with no other tool, and read by both `insert` and `place`:
`paper`, what the note is painted on, and `ink`, its text's fill. The `background` and `fill` options set their
defaults; a `Fill` with no `paint` sets the option to none.

| `StickyStyle` field (`STICKY_DEFAULTS`) | Default |
|---|---|
| `background` | `#fff1a6ff`, solid |
| `fill` | `DEFAULT_TEXT_FILL` |
| `padding` | 12 |
| `style` | `{ fontSize: 18, align: 'center', wrap: true }`, laid under the tool's `style` field by field |
| `verticalAlign` | `'center'` |
| `overflow` | `'clip'` |
| `edge` | `{ width: 1, shade: 0.18 }` |
| `shadow` | `{ x: 0, y: 2, blur: 6, alpha: 0.18 }` |
| `minSize` | `{ width: 48, height: 48 }`: neither gesture makes a smaller note, and a resize stops there |
| `size` | `{ width: 160, height: 160 }`: the note a click makes, centered on the click |

`stickyData(look)` is the note's `data`: `look.paper` over `background` and `look.ink` over `fill` (`null` for
none), each other field the look's or the default, and `minSize` kept on the node. `StickyLook` is the insert's
extras: a `StickyStyle` plus `paper` and `ink`. Keep object options stable across renders: a new one rebuilds the
tool.

## Plain-text paste

`textContentHandler` turns a pasted or dropped `text/plain` string into a text node. `createTextHandler(opts?)`
builds one with `opts.measure(text)`, the layout box's size in world units (default `measureTextBounds`, which
reads the registered font).

| Field | Value |
|---|---|
| `id` | `'text-tools:text'` |
| `types` | `['text/plain']` |
| `priority` | −110, below every kit handler, so SVG markup and copied nodes arriving as plain text go to the handlers that read them |

- **Strings beside a file are passed over.** When any item of the arrival is a file, the strings describe it
  (its name, a URL), and the file is what was meant.
- **Each string** has `\r\n` and `\r` turned to `\n` and trailing newlines dropped; a blank one is skipped. The
  rest commit through `ctx.insert` as `{ kind: 'text', text }`, the box the string's own laid-out size at the
  default style, placed as the image handler places: centered on the point, or on the viewport, each further
  string of one arrival stepped 24 CSS px down and right ([§5.20](../05-input/20-content-arriving.md)).
- **It needs `ingest`.** `text` registers the handler, but only editing's `ingest` action runs content handlers;
  a canvas with `edit` and without `ingest` pastes only the kit's copied-node payload. Its id has no `kit:`
  prefix, so `ingestion.kitHandlers` does not turn it off.

## Text outside a scene

`createTextLayer(opts)` is a render layer for text that is not in a scene, one `textCommandFromPose` command per
item: the command `kit:text` emits, so an item lays out and wraps as a node would.

| Option | Default | Meaning |
|---|---|---|
| `getTexts()` | required | The items. |
| `getPose(item)` | required | Each item's `TextPose`. |
| `isHidden(item)` | none | Skip an item, as while it is edited. |
| `clipToBounds` | `false` | Cut each item at its pose box. |
| `id`, `label` | `'text'`, `'Text'` | The layer's. |

A pose whose `runs` spell other than its `text` throws. `{ px }` sizes resolve against the live view's mean
scale.

## Read from

In text-tools: `index.ts`, `presets.ts`, `featurePresets.ts`, `toolSets.ts`, `actionParamSchema.ts`, and
`package.json`; `node/` (`textPainter.ts`, `insert.ts`, `properties.ts`, `textFrame.ts`, `textItems.ts`,
`greekLines.ts`, `textLadder.ts`, `textOutline.ts`); `editor/` (`README.md`, `useSceneTextEdit.ts`,
`canvasEditor.tsx`, `textEditDep.ts`, `textEditStub.ts`, `sceneTextDrafts.ts`, `hostTextEditors.ts`,
`textHitAt.ts`, `dropEmpty.ts`, `textLayer.ts`, `editingDrawOne.ts`, `textEditScreenPose.ts`); `actions/`
(`enterTextEdit.ts`, `enterTextEditAt.ts`, `editEffectText.ts`); `tools/text/useTextTool.ts`;
`tools/sticky/` (`useStickyTool.ts`, `stickyNode.ts`); and `ingest/textHandler.ts`. In text-dom: `index.ts`,
`package.json`, `useTextEdit.ts`, `textEditTypes.ts`, `editSession.ts`, the head of `selectionStyling.ts`,
`styleShortcuts.ts`, the head of `runStyle.ts`, and the key handler of `overlayListeners.ts`. Elsewhere:
`text/src/isTextData.ts`; ui-input's `textCommit.ts` (`editEnd`); gestures' `ui/historyKey.ts`; core's
`canvas/deps/insertFactories.ts` (`InsertedNode`) and `domains/ingestion/useCanvasIngestion.ts`
(`kitHandlers`); and editing's `presets/composites.ts`, `presets/select.ts`, `presets/edit.ts`,
`presets/ingest.ts`, and `actions/edit/ingest.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: how the overlay opens, places, follows, and scrolls
(text-dom's `overlay*.ts`, `editOverlay.ts`, `editEnd.ts`), which belongs to
[§7.5](../07-text/05-editing-text-in-the-dom.md); the carry that keeps an edit across a remount
(`overlayCarry.ts`); and core's `registerPaintStandIn` (`canvas/nodeDraw/paintStandIns.ts`) past its signature.
