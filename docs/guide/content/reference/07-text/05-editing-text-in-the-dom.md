---
packages: [text-dom]
---

# 7.5 Editing text in the DOM

text-dom edits text in place with a `contenteditable` **overlay**: an element mounted over a box on screen, set in
the face, size, alignment, and transform the canvas draws the text in, that reads and writes the styled runs of
[§7.1](01-runs-and-styles.md). The hook takes a screen pose and a `TextStyle` per id and knows nothing of a scene
graph or a renderer: the host hides the text it is editing, follows the overlay's drafts, and writes the commit.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/text-dom` | `useTextEdit`, `TEXT_EDIT_FONT_HOLD`, and the types `UseTextEditOptions`, `UseTextEditReturn`, `StartEditOptions`, `TextEditScreenPose`, `TextEditClipRect`, `TextEditCommit`, `TextEditDraft`, `TextEditSelection`, and `StyleToggle`; `replaceRunRange` and `runStyleAt`; `runsToDom`, `domToRuns`, `charOffsetToDomPosition`, `domPositionToCharOffset`, and `OverlayRunBase`. | React (`>=18`) as a required peer. Depends on `@weasel-js/text`, `font`, `paint`, `gestures`, `ui-input`, `registry`, and `react`. |

There is no other entry and no exported test seam; the harness under `src/testing/` is the package's own. Only
`useTextEdit` needs React; the run and DOM functions are plain DOM code.

The scene-bound editor, `useSceneTextEdit`, how an edit starts from a click, the drafts a scene shows, and the
overlay's key table are [§6.10](../06-editing/10-text-on-a-canvas.md). Layout and paint, which the overlay matches,
are [§7.2](02-layout-and-paint.md); faces and `cssFontFamily`, [§7.3](03-fonts.md); direction,
[§7.4](04-shaping-and-direction.md). Editing sessions are [§3.17](../03-the-scene/17-editing-sessions.md), the
scene's undo [§3.13](../03-the-scene/13-history-on-a-scene.md), keys in general
[§5.9](../05-input/09-keys.md), and paste and drop onto a canvas [§5.20](../05-input/20-content-arriving.md).

## `useTextEdit` { .react }

`useTextEdit(opts: UseTextEditOptions): UseTextEditReturn`. One hook edits one id at a time. Every option is read
through the latest render, so the callbacks need not be stable.

| Option | Default | Meaning |
|---|---|---|
| `container` | required | The element the overlay is appended to: `HTMLElement | null`. It must be positioned (`relative` or `absolute`). |
| `getText(id)` | required | The text, read when an edit opens. |
| `getStyle(id)` | required | The node's `TextStyle`, or `undefined`. |
| `getScreenPose(id)` | required | Where the text is, as a `TextEditScreenPose`, or `null` while it is off screen. Called every frame while editing. |
| `getRuns(id)` | none | The node's runs. A non-empty array seeds the overlay as run spans; otherwise it is seeded from `getText`. |
| `getPaint(id)` | none | The node's `TextPaint`. The overlay's text and caret take the fill; without it every edit draws in black. |
| `getClipRect(id)` | none | The box, in CSS pixels relative to `container`, the overlay is visible within, and a CSS `clipPath` to cut it to as well where the region is not a box. Re-read every frame; `null` clips nothing. |
| `setText(id, text)` | none | Writes the plain text. Required unless `onChange` is given. |
| `setRuns(id, runs)` | none | Writes the runs, called after `setText`, and only when runs are in play. |
| `setStyle(id, style)` | none | Writes the node style an edit rewrote, called before `setText`. |
| `onChange(id, edit)` | none | Takes the whole `TextEditCommit` in one call, for one write and one undo step. When given, none of the three setters is called. |
| `onInput(id, draft)` | none | Each edit and restyle of the overlay, as the `TextEditDraft` a commit would write now. Not called when the draft equals the last one sent. |
| `onContent(id, read)` | none | Called when an edit's overlay is shown and after each change to what it holds, a styling or an undo in it included. `read()` answers the whole of it as a `TextEditContent`, `{ runs, selection, style, holder? }`; not calling it costs nothing. |
| `isPlain(id)` | none | Whether the node's text is a plain string: its edit declines styling, pastes text alone, and commits `text` with no runs. |
| `isEditorChrome(el)` | none | Whether `el` is the editor's own controls; focus or a press there does not end the edit. |
| `escape` | `'cancel'` | What Escape does: `'cancel'` drops the edit, `'commit'` keeps it. |
| `onStart(id)` | none | Called from the call that opens an edit. |
| `onEnd(id, how)` | none | Called as an edit closes, however it closes, with `how` a `TextEditEnd`, `'commit'` or `'cancel'`; a commit is written first. Not called when the hook unmounts with an edit open. |
| `fontHold` | `TEXT_EDIT_FONT_HOLD`, 100 ms | How long an opening edit stays invisible waiting for its faces. `0` never waits. |

`TextEditCommit` and `TextEditDraft` are one shape: `{ text, runs?, style? }`. **Runs are in play** when the node
had some or the edit produced styling (`hasStyledRun`); a plain-text edit of a plain-text node carries `text` alone.
`style` is present when the edit rewrote the node's own style (see "Turning off what the node sets", below).
**Both carry only what the writers given save**: everything with `onChange`; without it, `runs` only with `setRuns`
and `style` only with `setStyle`. A word made bold with `setText` alone sends no draft and writes nothing.

| Member | Meaning |
|---|---|
| `editingId` | The id being edited, or `null`. |
| `startEdit(id, opts?)` | Open `id`. `opts.caret` is a character offset (clamped to the text), `'end'`, or `'all'` (the default). |
| `commitEdit()` | End the edit and write it. |
| `cancelEdit()` | End the edit and write nothing. |
| `writeContent(content)` | Make the open edit hold `content`, a `TextEditContent` such as `onContent` read, as one step of the overlay's undo. Answers whether an overlay was there to take it. |
| `isEditing(id)` | `editingId === id`. |
| `selection` | `TextEditSelection`, `{ start, end, backward? }` half-open over the text with `start <= end`, or `null` when nothing is edited. A caret is `{ start: n, end: n }`. |
| `rangeStyle` | `RangeStyle` shared by the selected runs, `MIXED` where they differ; at a caret, the styling the next character takes. `null` exactly when `selection` is. |
| `pendingStyle` | `RunStylePatch` armed at a caret for the next character; `{}` when none. |
| `effectiveStyle` | The node's style and paint, `rangeStyle` over it, `pendingStyle` last (`effectiveRangeStyle`). `null` when nothing is edited. |
| `nodeStyle` | The node style the edit has rewritten and not yet written, or `null`. |
| `applyStyleToSelection(patch)` | Write a `RunStylePatch` over the selection, or arm it at a caret. One step of the overlay's undo. |
| `toggleStyle(toggle)` | Set a `StyleToggle` (a flag key, `'super'`, or `'sub'`) where the range does not carry it throughout, else clear it. |

Rules of the session:

- **`startEdit` on another id commits the open edit first.** On the id already open it moves
  the selection where `opts.caret` says and focuses the overlay, or does nothing without one. `onEnd` for the edit closing runs before `onStart` for the one opening, from the call itself.
  An edit that the commit's callbacks (its write, or `onEnd`) open stays open, and the id asked for does not open.
- **A commit that changes nothing writes nothing**: what the writers given would save, less the caret holder, equals
  what the overlay opened with.
- **A commit whose write throws leaves the edit open**, its draft and held style restored, and rethrows. A write that
  opens another edit leaves that edit open.
- **`selection` survives focus leaving the overlay.** A DOM selection outside the overlay is what clicking a styling
  control makes, so the last range stays published; it clears on `startEdit` and when the edit ends, and a render of
  one edit never reads another's. It follows the
  DOM's `selectionchange`, which browsers fire from a task; the hook's own writes publish at once.
- **Order of the setters** without `onChange`: `setStyle` when the edit holds a style, `setText`, then `setRuns`
  when runs are in play.

### The screen pose

| `TextEditScreenPose` field | Default | Meaning |
|---|---|---|
| `x`, `y` | required | Top left in CSS pixels relative to `container`. Always screen pixels; a `zoom` scales about this point. |
| `width`, `height` | required | The box, pre-scale: CSS pixels, or world units when `zoom` is set. |
| `fontSize` | required | The style's size as a number, pre-scale. With `zoom`, world units: `resolveScreenLength(style.fontSize, scale)`, `scale` being the view scale `pxScale` names. Without it, CSS pixels: a world size times the view scale, or a `{ px }` size's `px` as it is. |
| `lineHeight` | `style.lineHeight` | The line height multiplier on screen. |
| `verticalAlign` | `'top'` | Where the lines sit in `height`. Any other value sizes the overlay to its content and offsets it by the slack, re-measured as the line count changes. |
| `zoom` | 1 | A CSS scale on the overlay, anchored at its top left. Every other size, and every metric the hook writes, is then pre-scale. |
| `pxScale` | `zoom` | The view scale a run's `{ px }` `fontSize` or `letterSpacing` divides by. |
| `frame` | identity | `[a, b, c, d]`, the linear part of a turned or skewed box (`x' = a·x + c·y`, `y' = b·x + d·y`), applied about the box's center. `x`, `y`, `width`, and `height` stay the unturned box's. |
| `clip` | none | `{ top, right, bottom, left }`, pre-scale. Cuts the text at the box grown by these and scrolls it inside (see "Clipped text scrolls"). |

**Set `zoom` for anything but zoom 1.** Without it the hook infers the world-to-screen factor as
`fontSize / style.fontSize`, a `{ px }` size counting as its pixels, and scales the node's `letterSpacing` by it, but run-level sizes and tracking, which the
overlay writes in world units, stay unscaled. With it, world units pass through and the transform scales them.

## The overlay

`startEdit` builds a `div` with `contenteditable="true"`, `spellcheck` off, and a class `weasel-text-edit-<n>`, inside
two bare boxes appended to `container`: a **clip box** at `getClipRect`'s rect, and in it a **scroll box** used when
the pose has `clip`. Both pass pointer input through, except a scroll box that scrolls. The overlay is seeded,
dressed, placed, focused, and given its opening selection, in that order.

### Matching the canvas

| CSS on the overlay | From |
|---|---|
| `font` | The resolved style, its family through `cssFontFamily`, so the browser draws the canvas's face rather than its own reading of the name. |
| `color`, `caret-color` | The fill when solid (opacity folded into alpha), else `#000`: unfilled text still edits legibly. `caretColor` from the style. |
| `text-rendering` | `geometricPrecision`, except for a canvas font, so advances are not rounded to whole pixels. |
| `direction`, `unicode-bidi` | A stated direction as `direction`; `'auto'` as `unicode-bidi: plaintext`, each paragraph reading as its first strong character does, and one with none reading left to right. |
| `text-align`, `text-align-last` | `align` resolved against the direction; `justify` pins the last line where the canvas puts it. |
| `tab-size` | `tabSize`. |
| `white-space` | `pre-wrap` under `wrap`, else `pre`; `overflow-wrap` and `word-break` `normal`, so lines break only between words. |
| `text-decoration`, `text-transform`, `font-variant` | The node's flags and `textTransform`; small caps as described under "Runs and the DOM". |
| `lang` | The style's `lang`, or `''` so the host page's language does not case the text. |
| `::selection` | `selectionBackground` and `selectionColor`, in a `<style>` scoped to the overlay's class. A value that is not a CSS color is left out with a console warning. |

**The baseline is measured, not predicted.** Canvas and CSS each round a face's metrics and the leading their own
way, so the overlay is moved down by the difference between the canvas layout's first baseline and one measured on
a hidden line set as the overlay is (`baselineDrop`). Measured lines are cached by face and size; the
cache is not read while the document's fonts load, and clears at 64 entries and whenever a load ends.

**A node-level script** draws the overlay's font at the preset size and pins the line height in pixels of the
unscripted size, so the line stays where the plain text's would be.

### Placing

Placement runs on every frame, behind `useVisibleRaf`, so an overlay left open in a hidden tab costs nothing; it also
runs on each input, so an aligned overlay does not jump a frame late as the line count changes.

- **Unclipped text** is positioned and carries the transform itself: `scale(zoom)`, or the frame's matrix about the
  box's center. An unwrapped line wider than its box is anchored at the left edge, center, or right edge the
  alignment names, through a trailing `translateX`. A top-aligned overlay fills its box, so a press anywhere in it
  edits.
- **A pose of `null`** clips the overlay to nothing rather than hiding it, which would take focus and the caret.
- **The faces are waited for.** While a face the node or a run uses is loading (through the font registry, or the
  document's `FontFaceSet` for a CSS `@font-face`), the overlay is transparent for up to `fontHold`; it is placed
  again when the faces land or the time runs out. The host has hidden the canvas text, so the wait shows nothing.

### Clipped text scrolls

With `pose.clip`, the scroll box is the box grown by the inset, turned with `frame`, `overflow: auto`, its scroll bar
hidden and scroll anchoring off. The overlay fills it, padded by the inset, and text past it scrolls.

- **It opens scrolled to where `verticalAlign` puts the text**, so a bottom-aligned note opens on its last line, and
  the user's own scroll is kept as an offset from there as the text grows.
- **The caret comes into view only once the user has touched the text** (a key, a press, a wheel, or input):
  the opening caret and the browser's own scroll on focus do not move it. A caret outside the box comes in as far
  as the inset.
- The scroll ends with the edit.

## Typing, undo, and ending

### Typing

The browser inserts a typed character itself, so input that names its own range (a text replacement, a double-space
period) lands there. The hook writes the runs instead where the browser would pick the wrong run:

- under a style armed at the caret;
- at a caret between two run spans, at the start of a later run's text, or in an empty overlay, where the character
  takes the run before it, as `rangeStyle` reports;
- over a selection, where the text takes the style of the first character it replaces;
- a line break under an armed style, or inside a hard-break stand-in.

An input method's composition is never rewritten mid-composition; where it would have been routed, it is moved into
the right run when it ends. Small-caps letters are split into their pieces again after every input.

**The caret holder.** A browser draws no empty last line after a trailing line break, so when an edit leaves the
caret after one, the overlay keeps a second line feed there, which reading the text back drops. A node seeded with
text that already ends in a break keeps that break as its own.

### The overlay's undo

The overlay keeps its own history: the browser's stack is cleared the moment a script writes the overlay, which
every restyle, paste, and armed character does. A step holds the runs, the selection, and the held node style, and
Undo and Redo put all three back. Mod+Z, Shift+Mod+Z, and Mod+Y step it, and so do `historyUndo` and `historyRedo`
input events.

| Change | Joins the step before it when |
|---|---|
| Typing, deleting | The step was the same kind and the caret has not left where it put it. |
| A composition | Always one step; one that leaves the content as it found it takes its step back and restores the redo steps. |
| A drop | The step before was the drag that took its text out. |
| `applyStyleToSelection`, a toggle, a paste | Never; a styling also seals the step, so typing after it starts a new one. |

It keeps 200 steps, dropping the oldest. **None of it reaches the scene.** The host sees drafts through `onInput` and
one write at the commit; how a scene folds that into one entry is [§6.10](../06-editing/10-text-on-a-canvas.md#drafts-and-the-commit).

### Ending

| Cause | Result |
|---|---|
| Enter | Commit. Shift+Enter inserts a line break. |
| Escape | `escape`: cancel by default. |
| Blur | Commit, unless focus moves into `isEditorChrome`, or the window lost focus (focus returns to the overlay). |
| A pointer press outside the scroll box | Commit, unless it lands in `isEditorChrome`. Listened for in the capture phase, since focus that has moved into chrome blurs nothing. |
| `startEdit` on another id | Commit, then open. |

Keys an input method owns (`imeKey`) are left alone. A blur or press reaching an overlay after another edit opened
ends nothing. The full key table, styling shortcuts included, is
[§6.10](../06-editing/10-text-on-a-canvas.md#keys-in-the-overlay).

### Moving to another container

When `container` changes during an edit, the overlay's content, draft, selection, held style, history, armed
style, and scroll are carried to the overlay the new container opens, and the edit goes on. While `container` is
`null` the carry waits, with `selection`, the styles, and what is armed still published; a commit meanwhile writes from
a detached copy.

## Range styling

`applyStyleToSelection(patch)` acts on the DOM selection when it is in the overlay, else the last published range.
An empty patch, or no edit, does nothing.

- **Over a range**, the runs are restyled (`applyStyleToRange`). `bold: false` with no `fontWeight` unbolds through
  `unboldOverRange`, so a bold node's text can be made regular.
- **At a caret**, the patch is armed in `pendingStyle` for the next character, kept as the change it makes to the
  styling the caret sits in. Any other range drops it.
- **The caret survives**, and focus returns to the overlay, except from a text field in the chrome (the user is
  typing a size) or anything in a dialog (a color picker).
- `toggleStyle` reads the node's style as well as the runs: Mod+B inside a node with `fontWeight: 700` reads as bold
  and clears it. At a caret it reads the armed style too, so a second press disarms.

### Turning off what the node sets

A run cannot say "not underlined" or "no script", so lowering underline, strikethrough, or overline, or taking off a
`script`, that the node's own style sets is a rewrite: the node's value is cleared and raised on every run outside
the range (`setFlagOverRange`, `clearScriptOverRange`, [§7.1](01-runs-and-styles.md#turning-a-flag-off-inside-a-node-that-sets-it)).
The rewritten style is held in `nodeStyle` and written at the commit, so a cancel writes none. It needs `onChange`,
or `setStyle` with `setRuns` (or `setStyle` alone when the range is the whole text); without them that part of the
patch is declined and the rest applies. Bold and italic need no node rewrite, since a run's `fontWeight` says regular
and `italic: false` says upright, but over a range they are saved only through `setRuns` or `onChange`.

### Styling shortcuts

`toggleForKey` maps Mod+B, Mod+I, Mod+U, Mod+Shift+X, Mod+Shift+=, and Mod+Shift+- to bold, italic, underline,
strikethrough, super, and sub. Keys match on the unshifted character (`+` reads as `=`, `_` as `-`), and a
non-Latin layout's letter by the key it sits on. No shortcut holds Alt, and on a Mac Ctrl chords are left to text
editing (`textOwnsChord`). Underline is intercepted rather than left to the browser, whose own command would bypass
the toggle and the armed style.

## Runs and the DOM

| Function | Answers |
|---|---|
| `runsToDom(runs, parent, base = DEFAULT_TEXT_STYLE)` | Replaces `parent`'s children with one `<span data-run>` per run. `base` (`OverlayRunBase`: the node's family, weight, style, transform, caps, and `lang`) decides which runs inherit small caps and which face a run draws in. Returns nothing. |
| `domToRuns(parent)` | `StyledRun[]` read from `parent`'s tree, neighbors of equal style merged. Reads markup it did not write too: the overlay after a browser's own command, or pasted HTML. |
| `charOffsetToDomPosition(parent, offset)` | `{ node, offset }` for a character offset: a text node and an offset into it wherever one holds the position, else an element and a child index. Clamped to the text; `{ node: parent, offset: 0 }` for an empty overlay. Typed as nullable. |
| `domPositionToCharOffset(parent, node, offset)` | The characters before DOM position `(node, offset)`. An element position indexes child nodes, the shape `selectNodeContents` makes. |
| `replaceRunRange(runs, start, end, insert)` | A new array: `[start, end)` replaced by `insert`, ends split, empty runs dropped and identical neighbors merged. `end < start` inserts at `start`. |
| `runStyleAt(runs, at)` | The `RunStylePatch` a character typed at `at` joins: the run to its left, or the first run at offset 0. Empty runs are skipped; `{}` for no runs. |

The two offset functions count characters as `domToRuns` reads them: every text node's characters, plus one
line feed for each `<br>` or `<div>` and `<p>` edge that reads as a line break. A block edge ends a line only when
the line has text, and a `<br>` that ends its line just before a block edge stands for that edge.

### What a run span carries

| Run field | On the span |
|---|---|
| `bold`, `fontWeight` | `font-weight`. An own weight also goes in `data-font-weight`, and `data-bold` keeps the flag beside it. Read back, a bare 700 or 400 is the bold flag on or off. |
| `italic` | `font-style`; `false` writes `normal`. |
| `fontSize`, `letterSpacing` | World units as px, kept whole in `data-font-size` and `data-letter-spacing`. A `{ px }` value is `calc(px / var(--weasel-zoom))`, kept in `data-font-size-px` and `data-letter-spacing-px`. |
| `fontScale` | A multiple of the node's size, `--weasel-node-size`, kept in `data-font-scale`. |
| `fontFamily` | `font-family` through `cssFontFamily`, the family in `data-font-family`. A run whose weight or style draws in another face gets that face, marked `data-face` as presentation only. |
| `fill` | `color` when solid; `data-fill` JSON where the color would not read back the same (an opacity, a gradient, `null`). `null` draws black. |
| `stroke`, `rotate` | `data-stroke` JSON and `data-rotate`, which the overlay does not draw. |
| `underline`, `strikethrough`, `overline` | `text-decoration` on the span, never `<u>` or `<s>`. |
| `script`, `baselineShift` | `data-script` and `data-baseline-shift`; the size and rise as the canvas sets them, against the node's size and rise. |
| `textTransform`, `fontVariantCaps`, `lang` | `text-transform`, `font-variant`, and `lang`. |

- **Reading is additive for the flags.** Decoration propagates rather than inherits, so the flags are OR'd down the
  tree; `<b>` and `<strong>`, the italic tags, `<sup>`, `<sub>`, `<u>`, and `<s>`, `<del>`, and `<strike>` read as their
  emphasis. An undecorated run gets an absent key, never `false`.
- **A `letter-spacing` in a unit other than px** is read as its bare number in world units, with a console warning.
- **Hard breaks.** The browser breaks lines at `\n` alone, so every other UAX #14 hard break is written as a
  `<span data-break>` holding a `\n`, its code in hex, one character for one so offsets stay equal. A CR opening a
  CRLF is held as a zero-width space.
- **Small caps.** A run in small caps whose face has none of its own has its lowercase letters in
  `<span data-small-caps>` pieces, uppercased and sized at the scale the canvas uses (`--weasel-small-caps`), never
  the browser's fixed factor. A grapheme cluster is sized whole.

## Paste and drop as runs

A paste or a drop is never the browser's to insert. On `insertFromPaste` or `insertFromDrop` carrying data, the hook
reads the `DataTransfer` into runs and writes them over the range the event names, else the selection, else the last
published range; the caret lands after the pasted text. An event with no data is left to the browser.

- **Markup first.** `text/html` is parsed apart from the page and read as text: a block (by its `display`, else its
  tag) opens and closes a line, a table row's later cells follow after a tab, a closed `<details>` shows its summary
  alone, and hidden, undisplayed, and non-text elements (`script`, `style`, `template`, and the like) are skipped.
  White space collapses as a browser collapses it unless `white-space` keeps it, and a no-break space reads as a space.
  Chrome's trailing `Apple-interchange-newline` `<br>` is dropped.
- **Plain text** is used when the markup holds no text, with CRLF and lone CR read as LF.
- **Only emphasis is kept**: bold (read off the weight that renders), italic, the three rules, and `script`. Face,
  size, and color come from where the text lands, since a browser writes the source page's computed defaults into
  copied markup.
- **Where it lands.** Each pasted run takes the style of the run it joins (the first character replaced, or the one
  before a caret) and any armed style, with its own emphasis on top.

## Another document

text-dom works in the document its nodes belong to rather than the script's own, so an editor mounts in a
same-origin iframe: the overlay is created by `container.ownerDocument`, selections are that document's, and nodes
are tested by `nodeType` rather than `instanceof`.

## Read from

In `packages/text-dom`: `package.json`, `README.md`, and in `src/`: `index.ts`, `useTextEdit.ts`, `textEditTypes.ts`,
`editSession.ts`, `startEdit.ts`, `editEnd.ts`, `editOverlay.ts`, `overlayOpen.ts`, `overlayPlace.ts`, `overlayFrame.ts`,
`overlayFollow.ts`, `overlayScroll.ts`, `overlayStyle.ts`, `overlayBaseline.ts`, `overlayLines.ts`,
`overlayBreaks.ts`, `overlayDirection.ts`, the head of `overlaySmallCaps.ts`, `overlaySeed.ts`, `overlayDraft.ts`,
`overlayTyping.ts`, `overlayEdits.ts`, `overlayHistory.ts`, `overlaySelection.ts`, `overlayListeners.ts`,
`overlayHolder.ts`, `overlayCarry.ts`, `domRuns.ts`, `domOffsets.ts`, `publishedRange.ts`, `runSplice.ts`,
`runStyle.ts`, `runSizeCss.ts`, `selectionStyling.ts`, `armedStyle.ts`, `heldNodeStyle.ts`, `sessionState.ts`,
`styleShortcuts.ts`, `ownDocument.ts`, `pasteRuns.ts`, `pasteElements.ts`, `pasteWriter.ts`, and the head of `testing/textEditHarness.ts`.
Beside them: `editEnd` and `imeKey` in `packages/ui-input/src/textCommit.ts`; `historyKey` in
`packages/gestures/src/ui/historyKey.ts`; `textOwnsChord` and `isEditableTarget` in
`packages/gestures/src/ui/keyOwner.ts`; and the caret and selection fields of `packages/text/src/textStyle.ts`
(2026-12-13).

Not yet covered here, and still to be read from the source: the body of `normalizeSmallCaps` and `writeSmallCaps` in
`overlaySmallCaps.ts`, and the text package's range algebra the styling calls (`styleAtRange`, `rangeWeight`,
`effectiveRangeStyle`), which belongs to [§7.1](01-runs-and-styles.md).
