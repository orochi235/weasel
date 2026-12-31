---
packages: [core]
---

# 3.20 Streaming

A streamed scene is larger than memory and loaded around the view. A **source** answers the nodes of one
cell of a grid over the world; the **stream** adds a cell's nodes when its load lands and removes them once
the view has left the cell. Both happen outside undo history, so a pan records nothing.

Everything here is exported from the root of `@weasel-js/core`. `streamScene` needs no React; `useSceneStream`
is the same stream for a component.

The loader underneath is `TileStream` from `@weasel-js/tiles`, the package tiled layers come from, though
they bake through its `TilePyramid` instead ([§4.12](../04-drawing/12-large-scenes.md)). The view a stream follows is [§4.7](../04-drawing/07-the-view.md).
What a recorded edit is, and what `untracked` leaves out of history, are
[§3.12](12-changing-a-scene.md) and [§3.13](13-history-on-a-scene.md). The guide
teaches streaming in [Chapter 36](../../36-large-scenes.md).

## A source

```ts
interface SceneSource<TData, TLayer extends string, TPose> {
  readonly cellSize: number;
  load(cell: SceneCell, signal: AbortSignal): Promise<readonly AddNodeSpec<TData, TLayer, TPose>[]>;
}

interface SceneCell {
  readonly x: number;
  readonly y: number;
  readonly box: readonly [number, number, number, number];
}
```

- `cellSize` is the side of a cell in world units. The grid starts at the world's origin, and a cell's `x`
  and `y` count cells from there.
- `box` is the cell's world box as `[x0, y0, x1, y1]`.
- `load` answers the cell's nodes as the specs `scene.add` takes, as roots or under each other. Each `id` has
  to be unique across every cell.
- `signal` aborts when the view leaves before the load ends. A source that honors it may answer part of a
  cell; the stream discards an aborted answer, so a cell wanted again loads afresh.
- A spec whose `id` the scene already holds is skipped, as is one a recorded edit has adopted (below).

## A stream

```ts
function streamScene<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  source: SceneSource<TData, TLayer, TPose>,
  opts?: StreamSceneOptions,
): SceneStream;
```

| `StreamSceneOptions` | Default | Meaning |
|---|---|---|
| `maxConcurrent` | 4 | Cells loading at once. An aborted load counts until it settles. |
| `maxCells` | 64 | Cells held at once. The stream never holds fewer than the view wants; past the bound it drops the cell that has gone unwanted longest. |
| `maxWantedCells` | 4,096 | Hard cap on wanted and held cells. |
| `margin` | 1 | Cells past the screen's edge to keep loaded. |
| `lead` | 12 | Frames of the view's last motion to look ahead, so the cells where a fling lands are loading before it arrives. |
| `onError(cell, error)` | none | A load that failed. The cell is asked for again on a later `update`. |

| `SceneStream` | Meaning |
|---|---|
| `update(view, dims)` | Follow the view: load what it shows, then its margin, then where it is heading; abort loads it no longer wants; drop cells it left. |
| `stats()` | `{ cells, loading, waiting, nodes, capped }`: cells held, loads in flight, loads queued, nodes the stream has in the scene, and whether the latest view exceeded the cell cap. |
| `subscribe(listener)` | Call `listener` each time `stats()` has changed and settled: after an `update`, after a cell lands, fails or is dropped, after adoption, and on `dispose`. Returns the unsubscribe. |
| `dispose()` | Remove every streamed node and stop loading. An adopted node stays. |

- **Nothing loads until `update` is called.** Call it with the first view and on every view change.
- **Order.** Cells on screen load first, nearest the view's center, then the margin, then the cells the lead
  names. The lead is the distance the view moved between the last two `update` calls, times `lead`.
- **A cell is always one cell.** A view that shows more cells than `maxCells` still asks the source for single
  cells. When the view exceeds `maxWantedCells`, it loads the cells nearest the center first and omits the rest.
- **A readout of `stats()` follows `subscribe`.** The stream reports its settled state, including empty cells
  and changes to the loading queue that do not change the scene.
- **The stream's edits are not the user's.** It adds and removes inside `scene.untracked` and
  `scene.unlocked`: nothing reaches history, and a lock neither keeps a cell's nodes out nor keeps dropped ones
  in. If one `add` of a cell throws, every add of that cell is taken back, and the load counts as failed.

Parents and dependencies may appear later in the source response or in another wanted cell. The stream
waits for those references and adds the nodes once they are available, even if the view stays still.
Cells whose remaining references are unresolved after the wanted loads settle report through `onError` and
can retry on a later update. Dropping a cell discards its pending specs.

## Adoption

A streamed node named by a committed history entry belongs to the document from then on. This includes
entries recorded in an open journal and the parent and dependency references needed by undo and redo.

- An adopted node stays in the scene when its cell drops and is skipped when the cell reloads.
- Its original parent and dependencies are adopted with it so a later undo can restore their relationships.
- Persisting it is up to whoever owns the source. The stream does not write back.

Dropping a cell removes each of its nodes with the node's removal closure (its subtree and its dependents).
Two cases keep a node instead:

| The removal would take | What happens |
|---|---|
| A node the stream does not own: an adopted one, or one the document added itself | The streamed node is adopted. |
| A node of a cell that is still held | The node moves to that cell. Its source cell reclaims it if it reloads first. |

## The hook { .react }

```ts
function useSceneStream<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  source: SceneSource<TData, TLayer, TPose>,
  opts?: StreamSceneOptions,
): SceneStream;
```

One stream for as long as `scene` and `source` stay the same, disposed on unmount. Call the returned `update`
from `<SceneCanvas onViewChange>`, and once with the first view.

- `opts` is read once per stream. Changing an option does nothing until `scene` or `source` changes.
- A new `source` makes a new stream, which replays the last view it was given, so it loads where the view
  already is.
- The stream is made in an effect, not during render. Before the effect runs, `update` only remembers the
  view and `stats()` answers zeros.
- `subscribe` on the returned handle hears whichever stream is live: a listener added once keeps hearing
  through a StrictMode rerun and a new `source`.

## Read from

`packages/core/src/core/stream/streamScene.ts`, `packages/core/src/core/stream/useSceneStream.ts`,
`packages/core/src/barrel/canvas.ts` (the exports), and `packages/tiles/src/stream.ts` and
`packages/tiles/src/scheme.ts` for the load order and the bound (2026-12-24).
