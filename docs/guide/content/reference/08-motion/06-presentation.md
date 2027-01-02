---
packages: [core]
---

# 8.6 Presentation

A **presentation** steps a canvas's view through a document's pages as slides: each step fits one page whole in
the viewport and glides the view there. It is a [contribution](../05-input/13-contributions.md) of two actions and
the keys that step them, built on the page functions of [§3.10](../03-the-scene/10-pages.md) and the camera's
animation of [§8.5](05-animating-a-scene.md#the-camera). The functions beneath it also step a camera with no
contribution at all, for a host whose own input drives the show.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/core` | `createPresentationContribution`, `PresentationOptions`, `PRESENTATION_ID`, `PRESENT_STEP_ACTION_ID`, `PRESENT_GO_ACTION_ID`, `stepPresentation`, `requestedPage`, `pageShown`, `viewCamera`, `createCanvasCamera`, `PageRequest`, `PresentationCamera`, `PresentationCanvas`, `PresentationStepOptions` | React as a peer, as all of core. Nothing here calls React itself. |
| `@weasel-js/core/groups` | `presentation`, the actions' group name (`'presentation'`) | |

None of it is on another core subpath. The view and `View` are [§4.7](../04-drawing/07-the-view.md); the page run,
`PlacedPage`, `adjacentPage`, `pageInView`, and `fitViewToPage` are [§3.10](../03-the-scene/10-pages.md#working-with-placed-pages);
keys as bindings are [§5.9](../05-input/09-keys.md); actions, their variants, and their gates are
[§5.3](../05-input/03-actions.md); clocks are [§8.1](01-clocks.md) and timelines [§8.4](04-timelines-and-clips.md).

labkit's presentation mode (`usePresentation`, `?present`) is a different thing: it shows one trial of a lab
without the lab's chrome, and steps no pages
([§13.2](../13-app-frames/02-labs.md)).

## The contribution

```ts
function createPresentationContribution(opts?: PresentationOptions): Contribution
```

A host turns it on by passing it to a canvas as an ambient entry:

```tsx
<SceneCanvas scene={scene} ambient={[createPresentationContribution({ wrap: true })]} />
```

The entry's id is `PRESENTATION_ID` (`'weasel-presentation'`) and its eligibility is `{ always: true }`, so its
bindings are live at the ambient tier under any tool. It declares two actions, and, unless `keys` is `false`, the
key bindings below. It declares no overlay, deps, or menus.

| `PresentationOptions` | Shape | Default | Meaning |
|---|---|---|---|
| `pages` | `(deps: ActionDeps) => readonly PlacedPage[]` | the `scene` dep's page run, `placedPagesOf(deps.scene)`; none without a `scene` dep | The pages, in order, where they sit in world space. Read on every ask, so a page added or moved is stepped to at once. |
| `keys` | `boolean` | `true` | Bind the keys. `false` registers the two actions alone. |
| `onPage` | `(page: PlacedPage) => void` | none | Told the page each step arrives at, after the view is moved. Not called when nothing moves. |
| `wrap` | `boolean` | `false` | Step past the last page to the first, and back. |
| `animate` | `boolean | ViewAnimationOptions` | `true` | Glide between pages: `true` with the kit's timing, an object to tune it, `false` to cut. |
| `fit` | `FitViewToBoundsOptions` | `fitViewToBounds`' own | How a page fills the viewport ("Fitting a page", below). |

`wrap`, `animate`, and `fit` are `PresentationStepOptions`, which `PresentationOptions` extends.

## The actions

| Action id | Label | Params | Variants |
|---|---|---|---|
| `PRESENT_STEP_ACTION_ID`, `'present.step'` | `'Step Pages'` | `{ by }` or `{ end }` | `next` ("Next Page", `{ by: 1 }`), `previous` ("Previous Page", `{ by: -1 }`), `first` ("First Page", `{ end: 'first' }`), `last` ("Last Page", `{ end: 'last' }`) |
| `PRESENT_GO_ACTION_ID`, `'present.go'` | `'Go to Page'` | `{ to }` or `{ end }` | none |

Both are immediate, sit in group `'presentation'`, and require the `view` and `scene` deps. Their params are read
in this order, the first that applies deciding:

| Param | `present.step` | `present.go` |
|---|---|---|
| `end: 'first' | 'last'` | That end. | That end. |
| `to: string | number` | Only `'first'` or `'last'`, read as `end`. Any other `to` names nothing. | That page ("Requests", below). |
| `by: number` | Places along the page order; must be finite. | Names nothing. |

**Disabled where nothing would move.** `enabled` answers `true` only when the `view` dep accepts writes, the params name a
request, and that request names a page from the one shown with a viewport that can be measured. Otherwise it
answers `ActionDisabledReason.NotApplicable`, so a key past either end, on a canvas with no pages, or before the
canvas is laid out falls through to the next binding on that key ([§5.6](../05-input/06-the-dispatcher.md)). A
request naming the page already shown is enabled, and fits that page again.

## The keys

| Binding id | Keys | Steps |
|---|---|---|
| `weasel-presentation.next` | `ArrowRight`, `ArrowDown`, `PageDown` | `{ by: 1 }` |
| `weasel-presentation.previous` | `ArrowLeft`, `ArrowUp`, `PageUp` | `{ by: -1 }` |
| `weasel-presentation.first` | `Home` | `{ end: 'first' }` |
| `weasel-presentation.last` | `End` | `{ end: 'last' }` |

Each is a `{ kind: 'key' }` binding to `present.step` with the variant's params as `opts.params`.

- **The arrow keys are `nudge`'s.** A canvas that presents leaves the `nudge` preset off, and `edit`, which
  includes it ([§5.14](../05-input/14-presets.md)).
- **`keys: false` is for a host with input of its own**, such as a presentation runtime with its own keymap. It
  can invoke the actions, or step a canvas handle directly with `stepPresentation(createCanvasCamera(api), …)`.

## Requests

```ts
type PageRequest =
  | { readonly by: number }
  | { readonly end: 'first' | 'last' }
  | { readonly to: string | number };

function requestedPage(pages: readonly PlacedPage[], current: PlacedPage | null,
  request: PageRequest, wrap?: boolean): PlacedPage | null
```

`requestedPage` answers the page a request names, or `null` when it names none or `pages` is empty. `wrap`
defaults to `false`.

| Request | Names |
|---|---|
| `{ by }` | `adjacentPage(pages, current?.id ?? null, by, { wrap })`: `by` places along the order from `current` (`1` is the next slide). Past either end, `null` unless `wrap`. With no `current`, a step forward starts at the first page and a step back at the last. |
| `{ end }` | The first or the last page. |
| `{ to }`, a number | `pages[to]`, by index; an index with no page there names none. |
| `{ to }`, a string | The page with that id. Where none has it, `'first'` and `'last'` name the ends and any other id names none. |

So on a deck whose page ids are `'first'` and `'last'`, `{ to: 'first' }` goes to the page with that id and
`{ end: 'first' }` to the first page. The `Home` and `End` keys send `end`, so they reach the ends on such a deck.

## Stepping a camera

```ts
function stepPresentation(camera: PresentationCamera, pages: readonly PlacedPage[],
  request: PageRequest, options?: PresentationStepOptions): PlacedPage | null
function pageShown(pages: readonly PlacedPage[], camera: PresentationCamera,
  fit?: FitViewToBoundsOptions): PlacedPage | null
```

`stepPresentation` moves `camera` to the page `request` names, fitted whole, and returns that page. It returns
`null` and moves nothing when the viewport cannot be measured, when no page is named, or when the page has no
extent. Both actions run it with the `view` dep as the camera.

- **The page a step starts from** is `pageShown`, read from where a glide in flight is heading when the camera
  has `target` and one is, and from the live view otherwise: the page whose fit under `options.fit` is that view
  already, so a step goes on from the page the last one fitted even where a small page shows less of itself than
  of its neighbors, else the page the camera shows most of (`pageInView`). A pan or a zoom between steps is
  stepped on from where it left the view, and a second press during a glide steps on from the first press's
  page, even when another caller started that glide. `pageShown` is `null` before the viewport can be measured
  or when no page shows. A page `options.fit` cannot fit, one with no extent, is never a step's target, so the
  actions stay disabled for it and the key falls through.
- **What it writes** is `fitViewToPage(page, dims, camera.target?.() ?? camera.get(), options.fit)`, handed to `camera.show`. `animate`
  `true` passes `{}` (the kit's timing), an object passes itself, and `false` passes `null`, a cut.

| `PresentationCamera` member | Meaning |
|---|---|
| `get(): View` | The live view. |
| `dims(): ViewportDims | null` | The viewport in CSS px; `null` before it can be measured. |
| `show(to: View, animate: ViewAnimationOptions | null): void` | Show `to`, gliding there when `animate` is given and the camera can glide. |
| `target?(): View | null` | Where a glide in flight is heading, or `null`. |

Two builders make one:

| Builder | Reads | `dims` | `show` | `target` |
|---|---|---|---|---|
| `viewCamera(view: ViewApi)` | the `view` dep | `view.hostSize()`; `null` without it | `view.animate(to, animate)` when `animate` is given and the dep has `animate`, else `view.set(to)` | `view.animationTarget()`, `null` without it |
| `createCanvasCamera(canvas: PresentationCanvas)` | a canvas handle, for a host stepping pages from outside the canvas | `canvas.getSurfaceRect()` | `canvas.animateView(to, animate)`, or `canvas.setView(to)` for a cut | `canvas.viewAnimationTarget()` |

Either reads a size with no area as `null`: an unmounted or unlaid-out canvas measures zero.
`PresentationCanvas` is `getView`, `getSurfaceRect`, `setView`, `animateView`, and `viewAnimationTarget`;
`SceneCanvasApi` has every member.

## The glide

On `<SceneCanvas>` the `view` dep wires `animate` and `animationTarget` to the canvas's camera, so a step is the
same glide as `animateView`: it runs on the camera's own animator, any other view write cancels it, and a new step
replaces one in flight ([§8.5](05-animating-a-scene.md#the-camera)). A `view` dep published by a consumer without
`animate` cuts to each page.

| `ViewAnimationOptions` | Default |
|---|---|
| `ms` | the `view.animationMs` kit setting, else `DEFAULT_VIEW_ANIMATION_MS` (250); `0` under `prefers-reduced-motion` |
| `easing` | `easeOutCubic` |
| `interpolator` | the kit's log-scale, fixed-anchor curve |
| `onDone` | none; not called on cancel |

## Fitting a page

`fit` is `fitViewToBounds`' options, applied to the page's rect ([§4.7](../04-drawing/07-the-view.md#changing-a-view)):

| `FitViewToBoundsOptions` | Default | Meaning |
|---|---|---|
| `padding` | `16` | Inset in CSS px around the page. |
| `mode` | `'contain'` | `'contain'` shows the page whole; `'fill'` covers the viewport and overflows one axis; `'stretch'` scales each axis to match. |
| `minScale`, `maxScale` | `DEFAULT_MIN_ZOOM`, `DEFAULT_MAX_ZOOM` | The scale clamp. |
| `anchor` | `'center'` | Where an overflowing axis sits: its middle, or with `'start'` its left or top edge inset by `padding`. |
| `zoom` | `'fit'` | `'fit'` takes the scale `mode` gives; `'keep'` keeps the current view's; `'out'` keeps it unless the page needs less. |

## Read from

In `packages/core/src/domains/presentation/`: `index.ts`, `presentationContribution.ts`, `presentationStep.ts`,
and their two test files. In `packages/core/src/`: `core/pages/pages.ts` (`PlacedPage`, `adjacentPage`),
`core/pages/pageNodes.ts` (`placedPagesOf`), `core/pages/fitViewToPage.ts`, `core/viewport/fitViewToBounds.ts`
(`FitViewToBoundsOptions`, `ViewportDims`), the declarations in `core/viewport/useViewAnimation.ts`,
`interactions/actions/depTypes/engineDeps.ts` (`ViewApi`), `canvas/deps/view.ts`, `interactions/actions/params/actionGroups.ts`,
`import-shims/groups.ts`, `barrel/viewport.ts`, `tools/overlayBinding.ts`, `canvas/extension/canvasExtension.ts`
(`SceneCanvasApi`), and `canvas/SceneCanvas/props.ts` (`ambient`, `features`). In
`packages/labkit/src/lab/presentation.tsx`, the head of the file (2026-12-13).
