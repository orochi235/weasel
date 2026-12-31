# 38. Documents and editing sessions

Chapter 37's two views shared everything the scene held: the document, the selection, and the preview of a drag. This
chapter separates the two things a scene has been all along: a **document**, which holds what is saved and undone,
and an **editing session**, which holds what one editor is doing with it. With the two apart, an app can have tabs,
each a document with its own history, and panes over one document that select and preview independently. The example is
again a small app of its own: two tabs, each a copy of Stoat's first document, with the first split into two panes that
each edit through a session of their own. Chapter 40 picks Stoat up again where Chapter 36 left it.

```weasel-embed
chapter: 38
width: 832
height: 520
```

Click Start in the right pane: the line under it says "Selected: start", and the left pane's still says "nothing".
Drag Work in the left pane: the left pane draws it moving, and the right pane shows it at its new place only once
you let go. Click Start in the left pane too and press Delete: Start leaves the document, and both lines go back to
"nothing".

Open the Second tab, move a box, and come back: First's history list has none of it, and picking "Earliest retained
state" there leaves Second as it was. Reload the page, and each pane opens where it was left, holding what it had
selected, on documents that start afresh.

## Two kinds of state

A scene has carried both kinds of state since Chapter 2. Chapter 11 sorted what a saved file holds from what it leaves
out, and this chapter draws its line in the same place:

| State | Belongs to | In a saved file | What undo does to it |
|---|---|---|---|
| Nodes, layers, and document values | The document | Yes | Steps it |
| The history | The document | Beside the snapshot (Chapter 11) | Undo moves along it |
| The selection | A session | No | Each entry records it, and an undo puts it back |
| Previews, the overrides a drag draws through (Chapter 14) | A session | No | Nothing |
| Scroll offsets of a container's content (Chapter 23) | A session | No | Nothing |
| The view | The canvas, or the app that controls it | No | Nothing |
| The active tool | The canvas's input scope, or a yoke (Chapter 15) | No | Nothing |

The engine's editing session is the middle three rows. Changing any of them is never an edit: nothing is pushed to
history, and `toJSON` writes none of it. The view and the active tool are what one editor is doing too, but they
belong to the canvas, so two canvases handed one session still have a view and a tool each. Press R in one of the
example's panes, and the box tool is on in that pane only.

A scene that nobody has opened a session over still has one. `scene.getSelection()`, `scene.overrides`, and
`scene.scroll` are the scene's **default session**, which is why one canvas over one scene has needed nothing more.

## A session

`createEditingSession(scene)` opens another session over the same document. It needs no React, and answers an
**`EditingSession`**, which is a `Scene` in every respect: anything that takes a scene takes one, a `<SceneCanvas>`
and an action's `scene` dep included. Its document members (nodes, edits, history) read and write the scene's. Its
session members, the selection, `overrides`, and `scroll`, are its own, and start empty.

`session.document` is the scene it edits, and `isEditingSession` tells a session from a scene. Given a session,
`createEditingSession` opens another over that session's document, never a session over a session.

Nothing closes a session. The scene holds it weakly, so once no reference to it is left, it is gone. The example
opens its documents and the right pane's session together:

```ts
--8<-- "stoat/src/steps/38-sessions/documents.ts:open-documents"
```

A canvas uses a session as it would a scene: it draws and writes the session's selection, and its drags preview
through the session's `overrides`. So the example's `Pane` does not care which it is handed. It keeps its selection
there with Chapter 37's `useSelection({ scene })`:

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
panel (Chapter 30), so the panes of the other tab unmount. The documents, their histories, and the sessions outlive
the canvases because the app holds them. A canvas keeps an uncontrolled view only while it is mounted, so the app
holds the views too, as Chapter 32 held the main canvas's, and hands them back as `view` and `onViewChange`. It holds
the width of Chapter 37's seam for the same reason.

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.tsx:panes"
```

Each tab shows its own document's history with Chapter 7's `HistoryPanel`. Undo is a step through one history, so it
never crosses into another document: Mod+Z in a pane of First undoes First's last edit, and the same keys in Second
undo Second's.

## Several sessions on one document

Chapter 37 handed both its views the scene and its selection. With sessions, what two canvases share is decided by
what each is handed:

| Canvas A is handed | Canvas B is handed | They share |
|---|---|---|
| The scene | The scene | The document, and the scene's own selection, previews, and scroll: Chapter 37's example. |
| The scene | A session over it | The document only. |
| A session | Another session over the same scene | The document only. |

The example is the second row: its left pane is handed the first scene, and its right pane a session over it. Each
pane's line reads its own selection, so a click in one pane changes one line. A session's `subscribe` hears every
document change and its own selection, never another session's, and its `getVersion` moves with either.

**Previews.** Chapter 14's `publishPreviews` copies a drag's proposals into the `overrides` of whatever the canvas was
handed. In the left pane that is the scene, and the right pane, which reads its own session's `overrides`, sees
nothing of the drag until it commits. In Chapter 37 the second view followed a drag while it ran, because both were
handed the scene. Which of the two suits an app depends on whether its panes are one editor's or several.

**History across sessions.** There is one history, and a session's `history` is the scene's, acting for that
session. An edit records the selection of the session it was made through. An undo or redo puts that selection into
the session that takes the step, whichever session made the entry, so Mod+Z in the right pane changes what the right
pane has selected. The history list steps through the scene:

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.tsx:document-history"
```

So a row picked there restores into the scene's own session, the left pane's.

**What every session hears.** A node that is removed, hidden, or locked leaves every session's selection, as Start left
the right pane's when you deleted it in the left. A removed node's previews and scroll offset are forgotten in every
session once the removing edit lands. `loadState` clears every session's previews and scroll, and keeps each selection
to the ids the new document holds. [Editing sessions](reference/03-the-scene/17-editing-sessions.md)
has the full rules, and [Selection](reference/03-the-scene/16-selection.md) the store each session keeps.

## Viewers

Some canvases should change nothing at all. A **viewer** shows a document without editing it, and there are two ways to
make one, by whether it takes input:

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
nothing to undo or redo, refuses every edit, and still selects, previews, and scrolls apart from the editor. Leave the
editing presets out all the same, since a drag that cannot commit still shows its preview until it is let go. The
`readOnly` option can change while the canvas is up: the session stays the same one, with its selection kept.

Either kind of viewer takes a session as it takes a scene. Handed an editor's session, a `<SceneViewCanvas>` paints
that editor's drags as they run, since previews are the session's; a viewer with a session of its own shows only what
has landed. The example has no viewer. Chapter 51 builds one, as a player shipped apart from the editor.

## What saving a session means

The word has had another use. What Chapter 32's `useSessionPersistence` calls a session is the document as this browser
last had it, its snapshot under one key and its undo stack under another. That is document state, with no view and no
selection in it. The hook takes an `EditingSession` as well as a scene, and given one, the selections its restored
entries recorded replay into that session.

The state of an editing session is saved apart from the file, and apart from those two entries: what each pane was
looking at, and what it had selected. Previews belong to a gesture in flight and are never worth keeping. The example
keeps its panes under one key of its own:

```ts
--8<-- "stoat/src/steps/38-sessions/saved.ts:read-panes"
```

`readStored` is Chapter 32's: it answers the fallback when nothing was kept, and sets aside an entry `read` throws
on. A selection goes back in through `setSelection`, which keeps only the ids the document holds, so a box deleted
since is left out.

The write is Chapter 32's `useAutosave` with an infinite delay, which saves only when the example unmounts or the page
is hidden or left: session state changes on every click and pan, and only its last value matters. Without a
`revision`, though, `useAutosave` schedules a save only when the component calling it renders. A pan renders the
editor, which holds the views, but a selection lives on its session, where only its `Pane` hears it. So the editor
subscribes to all three selections too, or a click that only selects could be lost:

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.tsx:use-autosave"
```

The example keeps no document between visits, so each reload opens fresh copies under the restored panes. An app
that keeps both keeps the panes' entry beside the document's two, never inside them, so a file saved from it
carries none of where anyone was looking. [Documents in storage](reference/09-data-in-and-out/01-documents-in-storage.md)
covers the document's half.

## Testing the step

```tsx
--8<-- "stoat/src/steps/38-sessions/Sessions.browser.test.tsx"
```

A click in the right pane selects there and not on the left, while a drag in the left pane shows in both once it
lands. Undoing a move in the first document leaves the second document's move drawn. A pane selected in and panned
opens at the same pixels, with the same selection, when the example is mounted again, and a click that changes only a
selection is kept by the next hide of the page.
