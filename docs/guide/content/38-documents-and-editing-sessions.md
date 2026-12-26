# 38. Documents and editing sessions

Every canvas in this book so far has been handed a scene, and has previewed its drags through the scene's own
overrides. This chapter separates the two things a scene has been all along: a **document**, which holds what is
saved and undone, and an **editing session**, which holds what one editor is doing with it. Separating them gives an
app tabs, each a document with its own history, and panes over one document that select and preview apart. Its
example leaves Stoat for a small app of its own: two tabs, each a copy of Stoat's first document, with the first
tab split into two panes, each editing through a session of its own. Chapter 40 picks Stoat up again where Chapter
36 left it.

```weasel-embed
chapter: 38
width: 832
height: 520
```

Click Start in the right pane: the line under it says "Selected: start", and the left pane's still says nothing.
Drag Work in the left pane: the left pane draws it moving, and the right pane shows it at its new place only once
you let go. Click Start in the right pane, then in the left, and press Delete: Start leaves the document, and both
lines go back to nothing. Open the Second tab, move a box, and come back: First's history list has none of it, and
picking "Earliest retained state" there leaves Second as it was. Reload the page, and each pane opens where it was left,
holding what it had selected, on documents that start afresh.

## Two kinds of state

A scene has carried both kinds since Chapter 2. Chapter 11 sorted what a saved file holds from what it leaves out,
and the line it drew is this chapter's line:

| State | Belongs to | In a saved file | What undo does to it |
|---|---|---|---|
| Nodes, layers, and document values | The document | Yes | Steps it |
| The history | The document | Beside the snapshot (Chapter 11) | Undo moves along it |
| The selection | A session | No | Each entry records it, and an undo puts it back |
| Previews, the overrides a drag draws through (Chapter 14) | A session | No | Nothing |
| Scroll offsets of a container's content (Chapter 23) | A session | No | Nothing |
| The view | The canvas, or the app that controls it | No | Nothing |
| The active tool | The canvas's input scope, or a yoke (Chapter 15) | No | Nothing |

The engine's editing session is the middle three rows. The view and the active tool are what one editor is doing
too, but they belong to the canvas, not to the session: two canvases handed one session still have a view and a
tool each. Changing session state is never an edit. Nothing is pushed to history, and `toJSON` writes none of it.

A scene that nobody has opened a session over still has one. `scene.getSelection()`, `scene.overrides`, and
`scene.scroll` are the scene's **default session**, which is why one canvas over one scene has needed nothing more.

## A session

`createEditingSession(scene)` opens another session over the same document. It needs no React, and answers an
**`EditingSession`**, which is a `Scene` in every respect: anything that takes a scene takes one, a `<SceneCanvas>`
and an action's `scene` dep included. Its document members (nodes, edits, history) read and write the scene's. Its
session members, the selection, `overrides`, and `scroll`, are its own, and start empty. `session.document` is the
scene it edits, and `isEditingSession` tells a session from a scene. Given a session, `createEditingSession` opens
another over that session's document, never a session over a session.

Nothing closes a session. The scene holds it weakly, so once no reference to it is left, it is gone. The example
opens its documents and the right pane's session together:

```ts
--8<-- "stoat/src/steps/38-sessions/documents.ts:open-documents"
```

What a canvas takes from a session is whatever it would take from a scene. It draws the session's selection, its
dispatcher writes the session's, and its drags preview through the session's `overrides`. A pane keeps its
selection on the session it is handed, with Chapter 37's `useSelection({ scene })`:

```tsx
--8<-- "stoat/src/steps/38-sessions/Pane.tsx:pane"
```

`useEditingSession(scene)` is the hook form: one session per component and per document, which does not re-render
the component when the scene changes. The example does not use it. A tab unmounts its panes, and a session opened
in a pane would go with it, so the sessions are opened where the documents are held.

## Several documents

A document is a scene, with its own history, so an app with tabs holds one scene per tab. The example holds both
documents, the session over the first, and each pane's view above the tab strip:

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.tsx:sessions-editor"
```

Switching tabs then switches which canvases are mounted, and nothing else. The kit's `Tabs` mounts only the chosen
panel (Chapter 30), so the panes of the other tab unmount. A canvas keeps an uncontrolled view only while it is
mounted, which is why the views are held here, as Chapter 32 held the main canvas's, and handed back as `view` and
`onViewChange`. The documents, their histories, and the sessions outlive the canvases because the app holds them.

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.tsx:panes"
```

Each tab shows its own document's history with Chapter 7's `HistoryPanel`, imported from step 36. Undo is a step
through one history, so it never crosses into another document: Mod+Z in a pane of First undoes First's last edit,
and the same keys in Second undo Second's.

## Several sessions on one document

Chapter 37 handed both its views the scene and its selection, and asked whether two views should share one. With
sessions, the answer is what each canvas is handed:

| Canvas A is handed | Canvas B is handed | They share |
|---|---|---|
| The scene | The scene | The document, and the scene's own selection, previews, and scroll: Chapter 37's example. |
| The scene | A session over it | The document only. |
| A session | Another session over the same scene | The document only. |

The example's left pane is handed the first scene and its right pane a session over it. Each pane's line under
its canvas reads its own selection, which is why a click in one changes one line. A session's `subscribe` hears
every document change and its own selection, never another session's, and its `getVersion` moves with either.

**Previews.** Chapter 14's `publishPreviews` copies a drag's proposals into the `overrides` of the scene the
canvas was handed. In the left pane that is the scene's own session, and the right pane, which reads its session's
`overrides`, sees nothing of the drag until it commits. In Chapter 37 the second view followed a drag while it
ran, because both were handed the scene. Which way an app wants depends on whether its panes are one editor's or
several.

**History across sessions.** There is one history, and a session's `history` is the scene's, acting for that
session. An edit records the selection of the session it was made through, and an undo or redo puts the selection
back into the session that steps it, whichever session made the entry. Mod+Z in the right pane puts the right
pane's selection back. The history list steps through the scene:

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.tsx:document-history"
```

so an undo picked there restores into the scene's own session, the left pane's.

**What every session hears.** A node that is removed, hidden, or locked leaves every session's selection, which is
what Delete in the left pane did to the right pane's. A removed node's previews and scroll offset are forgotten in
every session once the removing edit lands, and `loadState` clears every session's previews and scroll and keeps
each selection to the ids the new document holds. [Editing sessions](reference/03-the-scene/17-editing-sessions.md)
has the full rules, and [Selection](reference/03-the-scene/16-selection.md) the store each session keeps.

## Viewers

A viewer is a canvas that shows a document and changes nothing. There are two, by whether it takes input:

| | `<SceneViewCanvas>` (Chapter 37) | `<SceneCanvas>` over a read-only session |
|---|---|---|
| Input | None: no listeners, dispatcher, or keys | Whatever its presets bind: `presets.view` for pan, zoom, and the hand tool |
| Selection | None | The session's own, when a preset builds one |
| Can it write? | No | No: the session refuses |

A read-only session is opened by asking for one:

```tsx
const session = useEditingSession(scene, { readOnly: true });
<SceneCanvas scene={session} features={[presets.view]} />
```

Leaving out the editing presets is not enough by itself. Every `<SceneCanvas>` registers undo and redo, with Mod+Z and
Shift+Mod+Z, whatever its presets, so a viewer handed the scene would undo the editor's work. A read-only session has
nothing to undo or redo, refuses every edit, and still selects, previews, and scrolls apart from the editor. Its
`readOnly` option can change while the canvas is up: the session is the same one, with its selection kept. Leave the
editing presets out all the same, since a drag that cannot commit still shows its preview until it is let go.

Either kind takes a session as it takes a scene. Handed an editor's session, a `<SceneViewCanvas>` paints that editor's
drags as they run, since previews are the session's; a viewer with a session of its own shows only what has landed. The
example has no viewer. Chapter 51 builds one, as a player shipped apart from the editor.

## What saving a session means

Chapter 32's `useSessionPersistence` keeps what it calls a session: the document as this browser last had it, its
snapshot under one key and its undo stack under another. That is document state, kept between visits: no view and
no selection are in it. The hook takes an `EditingSession` as well as a scene, and given one, the selection changes
its restored entries recorded replay into that session.

A save that knows about editing sessions keeps their state apart from the file, and apart from the document's
entries: what each pane was looking at, and what it had selected. Previews belong to a gesture in flight and are
never worth keeping. The example keeps its panes under one key of its own:

```ts
--8<-- "stoat/src/steps/38-sessions/saved.ts:read-panes"
```

`readStored` is Chapter 32's: it answers the fallback when nothing was kept, and sets aside an entry `read` throws
on. A selection goes back in through `setSelection`, which keeps only the ids the document holds, so a box deleted
since is left out. The write is Chapter 32's `useAutosave` with an infinite delay, which saves only when the example
unmounts or the page is hidden or left: session state changes on every click and pan, and only its last value
matters. Without a `revision`, `useAutosave` schedules its save each time the component calling it renders, and a
save on leaving clears the one pending. The views are held here, so a pan renders the editor, but the selections live
on the sessions, where only each `Pane` hears them. So the editor subscribes to all three selections as `useSelection`
does, and a click that selects and leaves the view alone still leaves a save pending for the next hide:

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.tsx:use-autosave"
```

The example keeps no document between visits, so each reload opens fresh copies under the restored panes. An app
that keeps both keeps the panes' entry beside the document's two, never inside them, so a file saved from it
carries none of where anyone was looking. [Documents in storage](reference/09-data-in-and-out/01-documents-in-storage.md)
covers the document's half.

## The example

| File | Holds |
|---|---|
| `Sessions.tsx` | The theme and the kit's providers, the documents and sessions, the panes' views, the tab strip, the seam, each document's history, and the save of the panes. |
| `Pane.tsx` | One canvas over one session, its header, and a line saying what that session has selected. |
| `documents.ts` | The two documents, the session over the first, and where each pane's view opens. |
| `saved.ts` | What a visit keeps of each pane: reading it back, restoring the selections, and building it from the panes. |
| `Sessions.css` | The layout, in the theme's tokens. The left pane's width is the seam's, carried in a custom property. |

From step 36 it imports, unchanged, `createFirstScene` from `document.ts`, Stoat's preset with its painters, box
tool, and labels from `preset.ts`, `HistoryPanel` from `HistoryPanel.tsx`, the glyphs from `icons.ts`, and the
theme from `theme.ts`. From step 37 it imports `useSplit`, which keeps both panes in the row however narrow the
frame is. Each pane has its own active tool: press R in one and the box tool is on in that pane only.

## Testing the step

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.browser.test.tsx"
```

The first test clicks Start in the right pane and finds it selected there and nothing selected on the left, then
drags Work in the left pane and waits for the right pane to paint it where it landed, with the right pane's
selection unchanged. The second moves Work in the second document, makes and undoes a move in the first, and finds
the second document's move still drawn. The third selects and pans in the right pane, unmounts the example, and
mounts it again, which must open the right pane at the same pixels with Start selected. The fourth sends the seam
to each end in a narrow frame and finds both panes inside it. They run in a real browser because the canvases need
WebGL and the dispatcher measures real pointer events against each canvas's rect.
