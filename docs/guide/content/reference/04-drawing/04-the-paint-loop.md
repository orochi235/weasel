---
packages: [core, react]
---

# 4.4 The paint loop

The **paint loop** decides when a canvas draws. Each canvas surface in core keeps a dirty flag and paints on an
animation frame of its own: a request marks the surface dirty, and the next frame draws it. A React render is
one way to make that request, not the way pixels change. Most of what changes a canvas, such as a camera move,
a scene write, or an image finishing its decode, paints without rendering any React component.

The loop is behind every canvas in core: `<SceneCanvas>`, `<SceneViewCanvas>`, and `<DrawCanvas>`. Its parts
reach a consumer as props on those components (`syncPaint`, `redrawOn`), as members of the ref handle, as
contribution hooks, and as `RedrawSource`, all from `@weasel-js/core`. The canvases need React; the ref members
and `RedrawSource` are plain functions and objects. The visibility gate under the loop is `useVisibleRaf`, a
React hook from `@weasel-js/react` that `@weasel-js/core` re-exports. None of this is in
`@weasel-js/core/engine`.

The components and the ref handle as a whole are [§4.3](03-canvases.md). What a paint draws, and how, is
[§4.2](02-the-renderer.md); the layers it draws are [§4.5](05-render-layers-and-slots.md). View
state and `subscribeView` are [§4.7](07-the-view.md#a-canvass-view). Rendering with no canvas is
[§4.10](10-rendering-off-screen.md), and frame timings are [§4.13](13-the-debug-overlay.md). Subscribing to
scene changes is [§3.14](../03-the-scene/14-the-change-feed.md). Contributions are
[§5.13](../05-input/13-contributions.md).

## What asks for a paint

Every row below marks the surface dirty and asks for a frame. None of them renders React.

| Source | Applies to |
|---|---|
| `requestRedraw()` on the ref | Every canvas with a handle. |
| A committed render of the canvas | Every canvas. `<SceneCanvas>` marks itself dirty on every commit, so no prop reaches the paint without repainting it. `<SceneViewCanvas>` and `<DrawCanvas>` paint their first commit in place, then mark later commits dirty. |
| A commit that changes the size | Every canvas. Paints in place, in the commit, whatever `syncPaint` says: writing the element's new size clears its buffer. If that paint does not land, a frame retries. |
| A view write | An uncontrolled view: `setView`, and every navigation action. A controlled view repaints through the commit its owner renders ([below](#renders-and-paints)). |
| A `redrawOn` source notifying | `<SceneCanvas>`, `<SceneViewCanvas>`, `<DrawCanvas>`. |
| A layer's `subscribe` notifying | Every layer the canvas composes, including an active tool's overlay and layers added with `registerLayer`. |
| Late content | An image finishes decoding (`subscribeImageReady`), a pattern tile refused at first rasterizes (`subscribeTileReady`), a glyph bake or font load lands (`subscribeGlyphReady`), a paint kind registers, or the node shape set changes. Every canvas listens while mounted. |
| A restored GL context | The renderer gets a lost context back. |
| A change of `devicePixelRatio` | A canvas with no `dpr` prop. One given its own `dpr` ignores the ambient ratio. |
| A shader re-registered with new source | Programs passed in `shaders`; the renderer recompiles on the frame that draws them. |
| The paint itself | A frame that rounded a moving view to whole device pixels asks for one more once the view holds, so the last frame draws exactly. A tile pyramid that still owes tiles asks for another frame. |
| A new contribution hook | A `beforePaint` or `afterPaint` function the canvas has not run yet asks for a frame, so it does not wait for an unrelated redraw. |

### What `<SceneCanvas>` subscribes to

A `<SceneCanvas>` passes `<Canvas>` a `redrawOn` list of its own, the caller's sources first:

| Source | Repaints when |
|---|---|
| your `redrawOn` | It notifies. |
| the scene | A write lands. A scene write renders no component. |
| `scene.overrides` | An override is written. This bumps no scene version. |
| `scene.scroll` | The scene scrolls, where the scene has a scroll. |
| the held modifier keys | A modifier is pressed or released; chrome visibility rules read them. |
| `animator` | It ticks, and on a bare `set` or `clear` of its `colorOverrides` or `trimOverrides`. |
| `modes` | The active mode changes. |
| `pathEdit` | Its host notifies, when the host has a `subscribe`. |
| the departing ghosts | A node `poseTransition` is seeing off moves. |

## Coalescing, failure, and retry

- **Requests coalesce.** Each surface has one dirty flag and at most one frame outstanding. Any number of
  requests before that frame cost one paint, and a frame that finds the surface clean does nothing.
- **A request from inside a paint waits.** A `requestRedraw` made from a layer's `draw`, a `subscribeBeforePaint`
  callback, or a `subscribeFrame` callback schedules the next frame, even under `syncPaint`; painting in place
  there would recurse.
- **A paint that cannot land stays dirty.** With no canvas element yet, a width or height of 0, or no renderer
  (no WebGL 2, or a context lost for now), the paint returns without drawing. The surface stays dirty, no frame
  subscriber is notified, and the next request retries.
- **A paint that throws stays dirty.** The surface is marked dirty, one retry frame is scheduled, and the error
  is rethrown: into the animation frame, or into the caller of `requestRedraw` under `syncPaint`. A paint that
  throws again gets no further retry until something requests one, so a frame that always throws does not spin
  at frame rate.
- **`requestRedraw` outlives the canvas.** Its identity is stable for the component's lifetime, and a call after
  unmount does nothing. Unmounting drops every frame, before-paint, and resume subscriber.

## Inside one frame

A frame that finds the surface dirty runs these steps in order:

1. Clear the dirty flag.
2. Call every `subscribeBeforePaint` subscriber with the frame's `time`. Contributions' `beforePaint` hooks run
   here.
3. Paint: bind the renderer to the canvas, draw the layer stack through the current view, and record the
   painted version ([below](#renders-and-paints)).
4. If pixels landed, call every `subscribeFrame` subscriber with the same `time`. Contributions' `afterPaint`
   hooks run here. A frame that painted nothing notifies nobody.

`time` is on `performance.now()`'s clock and never goes backward: a sync paint reads the clock at the call, a
frame carries its frame's start, and the loop hands subscribers the later of the new time and the last one.

Subscribers in each list run in subscription order. One that subscribes during a pass waits for the next; one
unsubscribed before its turn is not called. One that throws is reported to `console.error` and skipped, and the
paint and the other subscribers still run.

Every visibility-gated loop in one animation frame is ordered by phase (see [`useVisibleRaf`](#usevisibleraf)):
loops in the `'update'` phase run before every `'paint'` loop on the same clock. A canvas's loop is a paint
loop, and the animator, momentum decay, edge pan, and pose runs are update loops, so what they write is painted
in the frame they write it.

## `syncPaint`

`syncPaint` makes `requestRedraw` paint in the caller's own stack, the commit or event that asked, instead of
on the next frame. It is a `<SceneCanvas>` prop, default `false`.

- **It costs one synchronous paint per commit and per redraw request.** What it buys is a commit in which
  React-rendered DOM and canvas pixels agree.
- **Pixels land in the commit's layout effects.** The paint's inputs are published in an insertion effect, ahead
  of every layout effect, so a sync paint asked for from an earlier sibling's layout effect still draws this
  commit's inputs.
- **It is read live.** Toggling it changes mode from the next request on.
- **It does not paint while hidden.** A sync paint requested while the tab is hidden or the canvas is off
  screen is held like any other, and lands when the canvas is visible again. A background tab still commits
  React updates, so this is the one paint browser throttling would not stop.
- **Re-entrant requests still wait** for a frame, as [above](#coalescing-failure-and-retry).

## Renders and paints

**A paint renders no React.** The loop reads its inputs from refs: the view from the view's ref, and props from
the values the last commit published. It never reads the inputs of a render React abandoned, such as a suspended
transition; the canvas keeps painting what was last committed.

**Do not render scene-derived DOM inside `startTransition`.** React defers a transition and nothing forces it
to catch up, so DOM rendered there can drift from the canvas without bound, and nothing warns. Render it outside
the transition, gated on `getPaintedVersion()` where it must match the pixels (`docs/concepts.md`).

**A render costs a paint.** Every committed render of `<SceneCanvas>` marks it dirty, so a parent that
re-renders the canvas pays a paint on the next frame (or in the commit under `syncPaint`).

**What each kind of view costs.** An uncontrolled view lives in a ref: a write updates it, calls the
`subscribeView` listeners, calls `onViewChange`, and asks for a paint, with no React render. A controlled view
(a `view` prop) is not written locally. The value goes out through `onViewChange`, the owner renders the canvas
with the new prop, and that commit repaints it, so every camera move is a React render and a paint. Its
`subscribeView` listeners are called in a layout effect of the commit that changed the prop.

**DOM that follows the camera** subscribes with `subscribeView`. Its listeners run when the view is written,
before the paint that shows that view, and `getView()` returns the value the next paint will use.

**Lockstep with the scene.** `getPaintedVersion()` returns the content version the current pixels came from:
on `<SceneCanvas>`, the scene's version at the moment of the paint. It is 0 until a paint lands, and 1 after one
on a canvas given no `contentVersion`. Chrome that must never show DOM ahead of the pixels compares it with the
version it is about to render and defers a frame while they differ. `syncPaint` is the other way to keep them
together.

## While hidden or off screen

The loop runs only while someone can see the canvas. It stops while the canvas's document is hidden, and while
the `<canvas>` element is wholly outside the viewport, as an `IntersectionObserver` reports it.

- **Requests are held, not dropped.** The dirty flag holds, and the loop re-arms when the canvas is visible
  again. A loop that was never asked for a frame schedules nothing on becoming visible.
- **Resuming notifies first.** `subscribeResume` subscribers run as the loop leaves suspension, before the frame
  that follows. A subscriber that advances by the time between frames rebases its clock there, rather than
  taking the whole suspension as one step.
- **A canvas in another window** is gated on that window's document and runs on that window's
  `requestAnimationFrame`.

## Redraw sources

```ts
interface RedrawSource {
  subscribe(listener: () => void): () => void;
}
```

A `RedrawSource` is something outside React whose changes a paint reads. A notification repaints the canvas;
the listener takes no arguments, and the returned function unsubscribes.

| Where | Use it for |
|---|---|
| `redrawOn` on a canvas | State the paint reads that no layer declares, such as what an `alphaFor` consults. Each source is subscribed while the canvas is mounted. An inline array holding the same sources, in the same order, does not resubscribe. |
| `RenderLayer.subscribe` | State one layer's `draw` reads, outside the scene and the props. The canvas subscribes while the layer is mounted and repaints on every notification. |
| `subscribeToSources(sources)` | Builds one `subscribe` that notifies when any of `sources` does, for a layer that draws several. `sources` may be a thunk, read when the subscription is made. A source that throws on subscribe undoes the ones before it; one that throws on unsubscribe still lets the rest unsubscribe, then its error is rethrown. |

A frame that draws a placeholder for content
not yet ready, such as an image still decoding, gets its repaint from the late-content sources in
[What asks for a paint](#what-asks-for-a-paint), which every canvas subscribes to.

## Frame hooks

### On the ref

These members of `CanvasExtensionApi`, and so of `SceneCanvasApi`, are the loop's. Each `subscribe…` returns
its unsubscribe.

| Member | Does |
|---|---|
| `requestRedraw()` | Marks the surface dirty and asks for a frame; under `syncPaint`, paints in place. |
| `subscribeBeforePaint(fn)` | `fn(time)` on every frame just before it paints. For state a frame's layers read, advanced once per frame. |
| `subscribeFrame(fn)` | `fn(time)` after every paint that landed, on the frame that painted. For chrome that must observe landed pixels, such as a loupe reading the buffer back or a frame counter. |
| `subscribeResume(fn)` | `fn()` when the loop leaves suspension, before the next frame. |
| `getPaintedVersion()` | The content version the current pixels came from. |

A subscriber that wants to keep animating calls `requestRedraw()` each frame it still has work for, and stops
calling it to let the loop go idle. That request waits for the next frame.

### On a contribution

A `SurfaceContribution` may declare `beforePaint` and `afterPaint`, each `(ctx: ContributionFrameCtx) => void`.
The canvas runs them on its own loop, at steps 2 and 4 of [Inside one frame](#inside-one-frame).

- **One subscription per phase** serves every entry, and only while some entry declares that phase. A canvas
  with no hooks subscribes to nothing.
- **Order.** Hooks run in the order the canvas lists its entries: registered tools, then `ambient` in array
  order.
- **A hook that throws** is reported with `console.error` the first time it throws for that contribution and
  phase, then skipped, so the frame goes on without it.
- **A frame that painted nothing** runs no `afterPaint`.

`ContributionFrameCtx`:

| Field | Type | Meaning |
|---|---|---|
| `time` | `number` | The frame's timestamp, on `performance.now()`'s clock. Both phases of one frame see the same value. |
| `view` | `View` | The camera this frame paints with. |
| `requestFrame()` | `() => void` | The canvas's `requestRedraw`. A hook animating something calls it every frame it still has work for. |
| `deps` | `ContributionDepReader` | The surface's deps, as `attach` reads them. |

## `useVisibleRaf` { .react }

```ts
function useVisibleRaf(
  frame: (time: number, loop: VisibleRaf) => void,
  options?: VisibleRafOptions,
): VisibleRaf;
```

The hook every frame loop in weasel runs behind, the canvas's included: a `requestAnimationFrame` loop that runs
only while someone can see it. Nothing runs until `request()`. A continuous loop calls `loop.request()` from
inside `frame`; a one-shot loop does not.

| `VisibleRaf` member | Does |
|---|---|
| `request()` | Asks for a frame. Idempotent while one is outstanding, and held rather than dropped while suspended. Identity is stable for the component's lifetime. |
| `cancel()` | Drops the outstanding request, held or scheduled. |
| `isVisible()` | Whether a frame would run right now. |

| Option | Type | Default | Meaning |
|---|---|---|---|
| `target` | `VisibleRafTarget` | | An element ref, or a function returning the element, read each time the gate is consulted. The loop also stops while that element is outside the viewport. Without it, only document visibility gates. |
| `phase` | `'update' | 'paint'` | `'paint'` | `'update'` for a loop that produces what others paint, such as poses, a camera, or a simulation step. It runs ahead of every paint loop on the same clock in that animation frame, once per animation frame, and a paint loop asked for from inside it runs right after it. |
| `onResume` | `() => void` | | Runs once as the loop leaves suspension, before the frame that follows. Where a loop measuring elapsed time drops the interval it spent suspended; without it, an hour hidden arrives as one hour-long frame. |
| `onSuspend` | `() => void` | | Runs once as the loop goes into suspension. |
| `requestFrame`, `cancelFrame` | frame clock functions | the target's window's `requestAnimationFrame` | An injected clock, read live. Without `cancelFrame`, a canceled frame is left to fire and ignored. |
| `dangerouslyRunWhenHidden` | `boolean` | `false` | Run frames regardless of visibility, for a loop not painting for a viewer, such as an offscreen recording. It is the wrong fix for a loop that stalls after a tab switch: that is a missing `request()`. |

Suspending drops the scheduled frame but keeps the request; resuming calls `onResume`, then schedules the held
frame. A loop whose target is portaled into another window is gated on, and timed by, that window.

## Read from

`packages/core/src/canvas/` (`useFrameLoop.ts`, `useCanvasPaint.ts`, `useCanvasSurface.ts`, `useCanvasRenderer.ts`,
`useRedrawOn.ts`, `useLateContentRedraw.ts`, `useLayerStack.ts`, `useCanvasView.ts`, `viewSnap.ts`, `Canvas.tsx`,
`canvasProps.ts`, `canvasExtension.ts`, `surfaceContribution.ts`, `paintOverrides.ts`, `SceneCanvas.tsx`,
`DrawCanvas.tsx`, `SceneViewCanvas.tsx`, and the tests `Canvas.frameLoop.test.tsx`, `Canvas.redrawOn.test.tsx`, and
`Canvas.lateContent.test.tsx`), `packages/core/src/canvas/SceneCanvas/SceneCanvas/` (`useSceneRedrawSources.ts`,
`contributionFrameHooks.ts`, `useSceneCanvasHandle.ts`, `props.ts`, `canvasPassThrough.ts`),
`packages/core/src/core/layers/redrawSource.ts`, `packages/core/src/core/layers/render.ts`,
`packages/core/src/barrel/canvas.ts`, `packages/core/src/barrel/viewport.ts`,
`packages/core/src/barrel/renderer.ts`, `packages/core/src/import-shims/engine.ts`,
`packages/react/src/useVisibleRaf.ts`, `packages/react/src/scheduledFrame.ts`,
`packages/react/src/visibleRafTarget.ts`, and `packages/registry/src/signals/emitter.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: how the render worker's page and worker canvases
share one paint (`useCanvasWorker`, `subscribeResume` in the worker stack, §4.12), the paint loops of
`<CanvasView>` and the view registry (§4.8), and what `frameStats` times in a paint (§4.13).
