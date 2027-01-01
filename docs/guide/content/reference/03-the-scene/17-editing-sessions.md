---
packages: [core]
---

# 3.17 Editing sessions

An **editing session** is one place a scene is edited from: a selection, the previews a gesture shows, and
how far each container is scrolled. The **document** is everything else: nodes, layers, document values, and
the one undo history. A scene is its document and one session, its own. `createEditingSession` opens another
over the same document, so two canvases can show one document and select, preview, and scroll apart.

`createEditingSession`, `isEditingSession`, and the `EditingSession` type are exported from the root of
`@weasel-js/core` and from `@weasel-js/core/engine`, and need no React. `useEditingSession` is the hook for a
component.

Selection is [§3.16](16-selection.md), previews are overrides
([§3.15](15-overrides.md)), scroll is
[§3.8](08-what-a-container-does-for-its-children.md), and history is
[§3.13](13-history-on-a-scene.md). More than one canvas on a scene is
[§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md). The guide teaches sessions in
[Chapter 38](../../38-documents-and-editing-sessions.md).

## Document and session

| Belongs to the document | Belongs to a session |
|---|---|
| `nodes`, `roots`, `layers`, `doc`, and every read over them | `getSelection`, `setSelection`, `selectable` |
| Every edit: `add`, `remove`, `setPose`, `applyBatch`, `batch`, and the rest | `overrides`: the previews a gesture or a text edit shows |
| `history`, `undo`, `redo`, and the entries | `scroll`: how far each container's content is scrolled |
| `toJSON`, `loadState`, `registry` | `subscribe` and `getVersion`, which hear this session's selection |

- **Session state is never document content.** Changing it is not an edit: nothing is pushed to history, and
  `toJSON` does not write it. A history entry does note the selection of the session that made it
  ([below](#history-across-sessions)).
- **The default session.** A scene that nobody opened a session over still has one: `scene.getSelection()`,
  `scene.overrides`, and `scene.scroll` are the scene's own session.

## Opening another

```ts
function createEditingSession<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options?: { readOnly?: boolean },
): EditingSession<TData, TLayer, TPose>;

interface EditingSession<TData, TLayer extends string, TPose> extends Scene<TData, TLayer, TPose> {
  readonly document: Scene<TData, TLayer, TPose>;
  readonly readOnly: boolean;
  setReadOnly(readOnly: boolean): void;
}
```

- **A session is a `Scene` in every respect.** Anything that takes a scene takes a session: a
  `<SceneCanvas>`, a kernel3d world, an action's `scene` dep. Its document members read and write the scene's;
  its session members are its own.
- **It starts with nothing selected, previewed, or scrolled.**
- **`document` is the scene the session edits.** Given a session, `createEditingSession` opens another over
  that session's scene, never a session over a session.
- **Nothing closes a session.** The scene holds it weakly: once no reference to it remains, it is gone.
- **It throws** for an object that `createScene`, `loadScene`, or `useScene` did not build, and for a
  `documentOf` reading ([§3.15](15-overrides.md)), which holds no session state.
- **`isEditingSession(scene)`** tells a session from the scene it edits.

### The hook { .react }

```ts
function useEditingSession<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options?: { readOnly?: boolean },
): EditingSession<TData, TLayer, TPose>;
```

One session per component and per document. Handed a different document, it opens a new session; handed a
session, it opens one over that session's document. Unlike `useScene`, it does not re-render the component
when the scene changes. The canvas it is handed subscribes itself. A change to `readOnly` turns the same session,
which keeps its selection, previews, and scroll.

## Read-only sessions

`createEditingSession(scene, { readOnly: true })` opens a session that selects, previews, and scrolls, and refuses to
change the document:

| Asked of the session | Answer |
|---|---|
| An edit by name: `add`, `setPose`, `doc.set`, `loadState`, `history.apply`, and the rest | Throws, as an edit to a locked node does. |
| `applyBatch`, which actions commit through | `false`, its answer for a refused batch. |
| `canUndo`, `canRedo`, `undo`, `redo`, `jumpToHistoryIndex` | `false`. The entries can still be listed. |
| `isLocked` | `true` for every node, which is what an action asks before it writes. A layer's own `locked` is unchanged. |
| `addEditPass` | The pass is added, and does not run while the session is read-only. |
| `setArrivalHandler`, `setHistoryAdapter`, `setActiveJournalAccessor` | Install nothing, so the document keeps what its editor installed. |

- **The document still changes under it** when another session edits, and its subscribers hear that.
- **`setReadOnly` turns a session either way** and tells its subscribers. Turned on partway through a drag, it
  refuses the drag's commit. A journal already open is left to finish. A retained history session's
  `discard()` throws while its editing session is read-only. Its `end()` can still close it.
- **A session opened from a read-only session is read-only too,** unless its options say otherwise.
- **It is not a security boundary.** `session.document` is the scene, and code that reaches for it can write.

## Canvases hold sessions

A canvas shows and edits whatever scene it is given, so what two canvases share follows from what each was
given:

| Canvas A is given | Canvas B is given | They share |
|---|---|---|
| `scene` | `scene` | The document, and the scene's own selection, previews, and scroll. |
| `scene` | `createEditingSession(scene)` | The document only. A drag in A shows no preview in B until it commits. |
| A session | Another session | The document only. |

## History across sessions

There is one history, and a session's `history` is the scene's, acting for that session.

- **An edit records the selection of the session that made it** on its history entry.
- **An undo or redo restores the selection into the session that stepped.** A step taken through one session
  leaves the other sessions' selections as they were, apart from the rule below.
- **A journal begun through a session acts for it too,** nested journals included.

## What every session hears

Some document changes reach every session's state:

| Document change | Effect on every session |
|---|---|
| A node is removed, hidden, or locked | It leaves the selection. |
| A node is removed, once the removing edit lands | Its previews and scroll offset are forgotten. An edit that throws or is refused forgets nothing. |
| `loadState` | Previews and scroll are cleared, and each selection is kept to what the new document holds. |

## Subscriptions

| Call | On the scene | On an `EditingSession` |
|---|---|---|
| `subscribe(listener)` | Every document change, and the scene's own selection. | Every document change, and this session's selection. The scene's own selection moving is not heard. |
| `getVersion()` | Moves with both. | The scene's content version plus this session's count of selection changes. |
| `getContentVersion()` | The version less selection-only changes. | The same number as the scene's. |

Previews and scroll have their own subscriptions on `overrides` and `scroll`; neither moves a version.

## Read from

`packages/core/src/core/scene/sessions/editingSession.ts`, `readOnlyGate.ts`, `useEditingSession.ts`, `sessionHost.ts`,
`scrollOffsets.ts` (the `SceneScroll` doc comment), `sceneChanges.ts`, and `scene.ts` (`loadState`); and
`packages/core/src/barrel/scene.ts` and `import-shims/engine.ts` for the exports (2026-12-12).
