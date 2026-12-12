# @weasel-js/react

## 2.1.0

### Minor Changes

- 94cee00: New `attachRef` writes a value into a caller's ref and returns what detaches it, the cleanup a callback ref returned when there is one.
  
  A component's own callback ref returns it, so React 19 detaches the caller's ref through its cleanup:
  
  ```tsx
  const setButton = useCallback((el: HTMLButtonElement | null) => {
    if (!el) return undefined;
    return attachRef(ref, el);
  }, [ref]);
  ```
  
  <!-- entry: api new -->
- 9a44acc: `cssPx(value)` reads a computed CSS length, or a custom property's text, as px, and gives `0` where the value starts with no number (`normal`, `auto`, empty).
  
  It moved here from inside `@weasel-js/ui`, which now imports it.
  
  <!-- entry: api -->
- 9a44acc: `useListenOn(ref, attach, key?)` attaches listeners to the element a ref holds and moves them when that element is replaced, appears late, or `key` changes.
  
  `attach` receives the element and returns its teardown; pass `null` to detach. It moved here from inside `@weasel-js/ui`, which now imports it.
  
  <!-- entry: api -->
- de3542d: `@weasel-js/react` exports `watchDevicePixelRatio`, so code that must not load `@weasel-js/core` can follow a change of display density.
  
  `@weasel-js/core` re-exports the same function from its root and `@weasel-js/core/engine`, so imports from core keep working.
  
  <!-- entry: api -->
- 77da655: `useElapsed` and `useElapsedRaf` count on a blits transport, so `@weasel-js/react` now takes `@msb235/blits` as a peer dependency, as `@weasel-js/core` does; npm installs it for you.
  
  <!-- entry: behavior -->

### Patch Changes

- a30751b: These packages now need `@msb235/blits` 1.7.0 or later, for its landing bound, speed settle and clock remap.
  
  Upgrade blits beside them: `npm install @msb235/blits@^1.7.0`.
  
  <!-- entry: rank=5 behavior -->
- 9ff3a3e: `useCanvasFocus` reports unfocused once the focused element is removed from the document, as when a keyed canvas is replaced, rather than leaving its replacement marked as focused.
  
  <!-- entry: fix -->
- b1929ae: `watchDevicePixelRatio` reports density changes in windows whose media query lists support only `addListener` and `removeListener`.
  
  <!-- entry: fix -->
- 35b6e32: `watchElementMove` reports a box that resizes without leaving its old bounds, such as a centered box shrinking, and keeps reporting the moves that follow.
  
  <!-- entry: fix -->
- dc3859d: A layout effect inside a `KitSettingsProvider` reads the provider's new value from `useKitSettings()` on the commit that changes it, rather than the previous one.
  
  <!-- entry: fix -->
- e83a409: `useCanvasFocus` reports its host as focused only when the host itself has focus, not while a child inside it does.
  
  <!-- entry: fix -->
- ada8e30: `useElapsed` and `useElapsedRaf` no longer jump when their `requestFrame` clock is replaced while running.
  
  <!-- entry: fix -->
- b488045: `watchElementMove` reports a move of a partly clipped element once, not again from an observer it had replaced.
  
  <!-- entry: fix -->
- 675ad6e: `watchElementMove` starts reporting an element that opens from `scale(0)` once the transform gives it an area, instead of never.
  
  <!-- entry: fix -->
- 33cce02: `watchElementMove` sees the moves of a fixed or absolute element clipped by a transformed ancestor.
  
  <!-- entry: fix -->
- 6ba27c8: A `useLatestOnly` ticket stops passing in the commit that removes its component, before any layout effect there.
  
  <!-- entry: fix -->
- 398c296: `useNearViewport` answers `initial` in a server render too, so a tile server-rendered with `initial` false hydrates without a mismatch.
  
  <!-- entry: fix -->
- 4655dce: `useStableByContent` hands back `-0` after `0` when its comparator tells them apart, such as `Object.is`.
  
  <!-- entry: fix -->
- ada8e30: A `useVisibleRaf` frame outstanding when its `requestFrame` clock is replaced moves to the new clock instead of waiting on the old one.
  
  <!-- entry: fix -->
- 6f778ef: A `useVisibleRaf` frame always receives its loop, even when a child requests a frame on mount from a clock that runs it at once.
  
  <!-- entry: fix -->
- c92a311: A `useVisibleRaf` loop runs no frame for a new target outside the viewport before its first intersection report.
  
  <!-- entry: fix perf -->
- 1d920bc: A `useVisibleRaf` loop held for an out-of-view target resumes when that target leaves a shadow root.
  
  <!-- entry: fix -->
- ca5c93a: `useWindowEvent` hands an event only to the handler committed for that event type and options.
  
  <!-- entry: fix -->
- 568f98b: `useNotified` re-renders on every change from a source that calls its newest listener first, where the first change could go unrendered.
  
  <!-- entry: fix -->
- 55e4d4e: A component that calls `useNotified` renders on the server, reading the count its source has reached so far.
  
  <!-- entry: fix -->
- 3a64b08: An update-phase `useVisibleRaf` loop that another update's frame cancels and asks for again runs on its own next frame, rather than once more in the frame that canceled it.
  
  <!-- entry: fix -->
- e0b1fcb: A `useVisibleRaf` loop suspended on an offscreen target resumes when a descendant points the target ref at a visible element, as long as a DOM change comes with the swap.
  
  <!-- entry: fix -->
- d892ef9: A `useVisibleRaf` loop held while its `target` is out of view resumes once that element leaves the document, with no host render needed.
  
  <!-- entry: fix -->
- bdd0fd3: A `useVisibleRaf` loop whose target sits in a popout window follows that window's visibility and, with no clock of its own, runs on that window's animation frames, rather than the opener's.
  
  <!-- entry: fix -->
- 1321cd4: `useVisibleRaf` ignores an intersection report that arrives after unmount or a StrictMode remount, so it no longer fires a stray `onSuspend`.
  
  <!-- entry: fix -->
- a588ad5: `watchElementMove` reports a move made while it was still framing the last one.
  
  A labkit annotation's input box now follows every move of its target.
  
  <!-- entry: fix -->
- Updated dependencies [bee2a8d]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [76886ea]
- Updated dependencies [86f1d48]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [1ad64bc]
- Updated dependencies [ddbbc6c]
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- 4d31cf0: `__resetAdoptedCss` moves off the `@weasel-js/react` barrel to `@weasel-js/react/test-seams`, beside the other packages' test-only resets.
  
  ```ts
  // before
  import { __resetAdoptedCss } from '@weasel-js/react';
  // after
  import { __resetAdoptedCss } from '@weasel-js/react/test-seams';
  ```
  
  <!-- entry: breaking api -->
- af132bc: `useCanvasFocus`'s return type is `UseCanvasFocusReturn`, as every other hook's `*Return` type is named; it was `CanvasFocusReturn`.
  
  ```ts
  // before
  import type { CanvasFocusReturn } from '@weasel-js/react';
  // after
  import type { UseCanvasFocusReturn } from '@weasel-js/react';
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 2d57c94: `useElapsedRaf` and `useElapsed()` give a frame loop the milliseconds it has run, leaving out time spent hidden or out of view.
  
  ```ts
  const loop = useElapsedRaf((elapsedMs, self) => { self.request(); draw(elapsedMs); }, { target: canvasRef });
  const seconds = useElapsed() / 1000;
  ```
  
  A loop no longer needs its own `onResume` rebase to keep a background tab's hour from arriving as one frame; one passed in still runs.
  
  <!-- entry: api -->
- f004638: `useLatestOnly` gives a component a `createLatest` that is dropped when it unmounts.
  
  A late async answer then neither overwrites a newer one nor lands on a component that is gone.
  
  <!-- entry: api -->
- 3c27e36: `useMediaQuery(query)` answers whether a CSS media query matches, and re-renders when that changes.
  
  `matchesMedia` and `watchMedia` do the same for code outside React.
  
  ```ts
  const wide = useMediaQuery('(min-width: 600px)');
  const coarse = useMediaQuery('(pointer: coarse)', { fallback: false, follow: true });
  ```
  
  `fallback` is the answer with no `matchMedia` (a server render, jsdom); `follow: false` subscribes to nothing. `usePrefersReducedMotion` and `useSystemColorScheme` are built on it.
  
  <!-- entry: api -->
- 3c27e36: `useWindowEvent(type, handler, options)` listens for an event on the window while a component is mounted.
  
  It always calls the handler from the last render.
  
  ```ts
  useWindowEvent('hashchange', () => setRoute(readRoute()));
  useWindowEvent('pointerdown', away, { capture: true, enabled: open });
  ```
  
  A new handler each render does not re-subscribe; changing `type`, `capture`, `passive` or `enabled` does.
  
  <!-- entry: api -->
- ce5d609: `watchResize(targets, onResize, options?)` calls `onResize` whenever one of the elements given resizes.
  
  It hands on the observer's entries and returns the function that stops watching.
  
  `targets` is one element or an iterable of them; a null among them is skipped. Where `ResizeObserver` is absent (jsdom, older embedders) it watches nothing and returns a no-op, so take a first reading yourself when you need one.
  
  <!-- entry: rank=0 api -->

### Patch Changes

- b6863aa: `watchElementMove` reports moves of an element in an iframe, framing it against the iframe's viewport, not the top-level page's.
  
  <!-- entry: fix -->
- 85f85ba: `useNearViewport` observes an element that mounts after the hook, or replaces the one it watched, from the commit that puts it there.
  
  <!-- entry: fix -->
- 5dd240d: A `useVisibleRaf` loop given its own `requestFrame` and no `cancelFrame` no longer cancels an unrelated window animation frame.
  
  <!-- entry: fix -->
- 8b01b26: A `useVisibleRaf` loop whose `requestFrame` runs its callback before returning keeps running frames after the first.
  
  <!-- entry: fix -->
- 2c0f2fe: A `useVisibleRaf` loop keeps running when its `target` leaves the document, and resumes once a commit points `target` on screen.
  
  <!-- entry: fix -->
- 6803209: `watchElementMove` waits for a box with no area to gain one through `watchResize`.
  
  <!-- entry: internal -->
- f857c86: `watchElementMove` reports a clipped element moving along with its clipping ancestor, or sliding under it. A labkit annotation box now follows its clipped target either way.
  
  <!-- entry: fix -->
- Updated dependencies [84028cb]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [e6871f1]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [5202a9f]
  - @weasel-js/registry@2.0.0

## 1.19.1

### Minor Changes

- 87bf0a8: `copyText(text)` writes text to the system clipboard and resolves whether it took it. It resolves false rather than throwing where the page has no clipboard or the browser refuses.
  
  <!-- entry: api -->
- 1da0762: `pageLocalStorage()` answers the page's `localStorage`, or undefined where the browser refuses it. With site data blocked, reading `localStorage` itself throws.
  
  <!-- entry: api -->
- 9f44d6d: New `useNotified(source)`: re-renders on each change a `{ subscribe }` source reports, including one made between a render and its effects.
  
  <!-- entry: api -->
- d11f1df: `useVisibleRaf` takes `phase: 'update'` for a loop whose output others paint, so they paint it the same frame.
  
  A paint loop on the same clock runs a due update loop's frame ahead of its own, and a paint loop asked for from inside an update's frame runs right after it. Default `'paint'`.
  
  <!-- entry: api -->

### Patch Changes

- 8725f6c: `watchElementMove` stays stopped: a report already on its way, or a stop made from inside `onMove`, no longer starts it watching again.
  
  <!-- entry: fix -->
- d5593b2: `useNearViewport` leaves no scroll listener behind when its element unmounts while off screen.
  
  <!-- entry: fix -->
- 2c3416d: `watchElementMove` reports a move that slides a clipped box into view. A labkit surface tile beside a sidebar that settles narrower is then drawn where its pane now is.
  
  <!-- entry: fix -->
- Updated dependencies [8562ebe]
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- 0e5661d: Fixes to the canvas's Shift-click range, how selections hold their ids, per-anchor stroke data through the path commands, and `useNearViewport` in a second window.
  
  - A Shift-click range on `<SceneCanvas>` leaves out what a click there could not select: a node on a locked or hidden layer, and one `isPointerInteractive` rejects. The `selectRange` dep ranges the same way. Before, the range walked the adapter and took them all.
  - The scene's selection and `createSelectionStore` hold an id they are given twice once, so a selection of one node never counts as two. A write that leaves the selection as it was tells no subscriber and keeps the array readers hold, so `useSelection` no longer re-renders on it.
  - `useNearViewport` observes the viewport of the document its element is in, listening for that document's scrolls and its window's resizes, so an element in a popout window is measured against that window rather than the main one.
  - Cut at Crossings cuts a stroke's per-anchor widths and colors to each piece, blending them where a cut falls between two anchors, so a piece of a tapered stroke keeps its own part of the taper. Offset Path, Simplify and a warp drop per-anchor widths and colors (the stroke's and the fill's) whose length no longer matches the path's anchors, where they used to keep the whole path's arrays.
  - Join carries both paths' per-anchor stroke widths and colors (and fill colors) onto the joined path: a path joined by its far end has its run reversed and each width's sides traded, a merged end keeps the anchor that stays, and a path without an array fills its anchors with its own width or solid paint. `JoinPlan` gains `anchorData`, the patch laid over the kept node's data.
  - A press on the lens labkit's loupe already has selected reports it again through `onFocusLens`, taking the focus back from a chrome toggle, now that writing an unchanged selection tells no one.
- Updated dependencies [b188aea]
  - @weasel-js/registry@1.18.2

## 1.18.1

### Patch Changes

- @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- b4163e6: Fix visibility gating, a leaked browser context and screen-space tiling.
  
  - `useVisibleRaf` reads the newest of the reports an `IntersectionObserver` delivers together for its target, so an element that entered and left the viewport between two callbacks no longer reads as visible, and a report still queued for a replaced target no longer gates the new one.
  - `useVisibleRaf` runs a request it held while suspended as soon as `dangerouslyRunWhenHidden` is set, instead of waiting for the document to show again.
  - A node raster host given a `browser` closes the context it opened there when the page script fails to start.
  - `createTiledLayer` draws its `space: 'screen'` sources in screen space, rather than scaled by the zoom and moved by the pan.
- e3ce292: Follow a lab tile that moves with nothing resizing
  
  - A lab's surface re-measures a tile that moves while neither it nor the surface changes size, such as when a sibling beside it settles. An annotation's input box and marks used to stay where the tile was first measured.
  - `watchElementMove(element, onMove)` is exported from `@weasel-js/react`. It calls `onMove` when an element's box moves in the viewport for a reason no event reports. It moved there from core, which exported it only for tests.
- Updated dependencies [b93c1dd]
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- df46c46: A `useVisibleRaf` loop whose `dangerouslyRunWhenHidden` is turned off while the document is hidden
  now suspends on its next frame and resumes when the document shows again. It used to drop that frame
  without recording a suspension, so the return re-armed nothing and a continuous loop stopped for good.
- ffacbd8: `useVisibleRaf` now runs `onResume` when a loop suspended because its element left the viewport is
  requested again after its `target` names a different element. It used to start the new element's
  frames with the loop still marked suspended, so `onResume` never ran, a loop that measures elapsed
  time took the whole suspension as one frame, and the next hide did not run `onSuspend`.
- @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- f7dc7c8: A run handed to the compositor came back from a hidden page wrong. Its clock dropped all the time since it was last read rather than only the time hidden, then stood still until the browser animation finished, so `read()` and `live()` reported a frozen value while the element moved; the browser animation was not placed back on the animator's clock; and a read while the page was hidden counted the hidden time. `useVisibleRaf` takes an `onSuspend` beside `onResume`, and `hostAnimator`'s handle a `suspended()`, which the animator uses to stop counting.
- @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [25a1ff7]
  - @weasel-js/registry@1.16.1

## 1.16.0

### Patch Changes

- @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- f1906a8: The rest of the kit's stores notify through registry's `createEmitter`: the entered group, the snap
  outcome, devtools roots and transports, kit settings, the menu host and menu controller, tool
  options, `RunSlots`, the seam preview, the HUD list, the effect runners, the symmetry controller,
  the devtools client, and forge's loupe and CSS-variable stores. A listener that throws is logged
  and no longer stops the others, and a listener unsubscribed mid-notify is no longer called; the
  menu host, `RunSlots` and the HUD list used to walk their live set. diagram, diagram-formats, menu,
  symmetry and devtools now depend on `@weasel-js/registry`.
  
  Structural comparisons that went through `JSON.stringify` use `deepEqual` instead, so key order no
  longer makes two equal values differ (theme baking, diagram export's style diffs, trial marks, path
  constraints, unit rows, toolbar dock drops). PrefSchemaEditor's three-way merge keeps
  `JSON.stringify`, because there a reordered key is an edit.
  
  New: `sameList(a, b, same?)` in `@weasel-js/registry`, whether two lists hold equal elements in
  order. `@weasel-js/react`'s `sameList` is now this function, and ui's `samePath` is an alias of it.
- e804540: **Behavior change:** `matchesKeyBinding` and `historyKey` now read `mod` the way `@weasel-js/gestures`
  does: Command on an Apple platform, Ctrl elsewhere, and the other key forbidden. Before, either key
  fired a `mod` binding on every platform, so Ctrl+Z undid on a Mac and Cmd+Z undid on Windows; now
  neither does, and neither does Cmd+Ctrl+Z. Both take an optional `isMac` argument, defaulting to
  `isApplePlatform()`. Everything built on them follows: labkit's trial chrome and `useUndoKeys`, and
  the undo keys in `AssetEditor`, `LayeredCurveEditor` and forge's CSS-vars panel. A trial's snapshot
  chord is Mod+S alone; Shift+Mod+S no longer takes a snapshot.
  
  `rowKey` takes a sixth argument, `apple`, and selects all on Mod+A as above; Ctrl+A on a Mac no
  longer selects all in a `Tree` or any list on `useRowNavigation`, which passes `isApplePlatform()`.
  `rowKey` called without it reads `mod` as Ctrl.
  
  `@weasel-js/react` reads the system color scheme: `systemColorScheme()`, `watchColorScheme(fn)` and
  `useSystemColorScheme(follow?)`, with `DEFAULT_COLOR_SCHEME`, dark, wherever `matchMedia` is missing or
  the system states no preference. Dark is the mode the theme's tokens paint at `:root`. theme's
  `useResolvedColorMode`, core's `watchThemeOf` and forge's loupe conditions use it. **Behavior change:**
  forge's loupe read a missing `matchMedia` as light; it now reads it as dark, as the theme always has.
  
  `scene.mintId()`, and the id `add` gives a spec with none, now pass over any id the scene already
  holds. A document reopened in a new session keeps the ids the last one minted, and a `generateId` that
  starts over with the session could mint them again; a generator that gives 1000 taken ids in a row
  throws.
- Updated dependencies [f1906a8]
  - @weasel-js/registry@1.15.2

## 1.15.1

### Patch Changes

- @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [4bba14d]
  - @weasel-js/registry@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- 34a364e: Removes public API: `useFrameClock` and its `FrameClock` and `FrameClockOptions` types are gone from `@weasel-js/react`, and from their re-export in `@weasel-js/core`. Use a `@weasel-js/clock` clock in their place: `createClock({ rate: 1 })` for a clock that runs, `createClockRegistry` and `useClockLoop` from `@weasel-js/clock/react` to drive it, `handle.onFrame` as a render layer's `subscribe`, and `handle.clock.elapsed / 1000` for seconds. Rate 0 pauses it. The loop leaves out time with the tab hidden, as `useFrameClock` did, and skips a clock registered with a target while that element is out of the viewport; unlike `useFrameClock`, a running clock is synced whether or not anything subscribes to its frames.
- 4f68c3a: `@weasel-js/react` exports `useNearViewport(ref, margin, initial?)`, which says whether an element lies within a CSS margin of the viewport, and keeps following it as it scrolls away and back. It goes by where the element is, so content an `overflow` ancestor clips away still counts as near. forge's story frames use it from here; forge now depends on `@weasel-js/react`.
- @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- 91a1d84: `useVisibleRaf`, `defaultStorage` and the deprecated `cornerPoint` now carry a description, which
  editors show on hover and the package pages show beside the name.
- @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- e30f4df: `DiagramView` can hold DOM against its nodes, groups and edges, report what the pointer is over, and let a group's members be dragged into a new order. All three are additive.
  
  - `overlays` places each `DiagramOverlay` against its target after every paint: centered on it, or beside it through geom's `placeRect`, flipping inside the view. An edge's place is the midpoint along its route. The view now renders a box around its canvas to hold them, and `className` goes on that box rather than on the canvas.
  - `onHover` reports the node, group or edge under the pointer; `pickEdges` lets a click or a hover land on an edge whatever editing callbacks are set. `rectOf(id)` and `subscribeFrame` on the ref give a target's client rect and when to read it again.
  - A `DataGroup` with `reorder: 'x' | 'y'` lets `onReorder` drag any member along that axis, carrying everything inside a member that is a group, or step the picked one with Alt and an arrow key. It reports `{ group, order }` and moves nothing. `layered` keeps such a group's members in the order given across every rank instead of sorting them by crossings. `createReorderAction`, `createStepReorderAction`, `reorderBindings` and `reorderContribution` are exported for use outside `DiagramView`.
  
  `SceneCanvas` takes `onHover`, called when the topmost pickable node under the pointer changes. `@weasel-js/react` exports `adoptCss`, `adoptCssOnce` and `styleRootOf`, the stylesheet adoption core's canvas and `KitSettingsFromPrefs` now share.
- @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- 63b310c: Icons are named, not drawn, by the code that uses them. This is breaking.
  
  `@weasel-js/icons` is new. An icon is a qualified name, `namespace:name` (`core:undo`, `ui:close`, `path-tools:reversePath`), held as an `IconRef`. Each package's `icon()` makes one and qualifies its own bare names: in core, `icon('undo')` is `core:undo`. A registry supplies the glyphs: mount `<IconRegistryProvider icons variants>` from `@weasel-js/core` at the app root, or give `<WeaselProvider>` its new `icons` and `iconVariants` props. Core, ui and path-tools each publish their table at `./icons` (`import { icons } from '@weasel-js/ui/icons'`). A name no registered table holds draws a placeholder and warns in development, and draws nothing in production.
  
  `@weasel-js/icons-plugin` is new too. Its build plugin, `weaselIcons`, ships only the glyphs a build names. In an app's vite, rollup or rolldown build, `weaselIcons.vite({ mode: 'app' })` serves `virtual:weasel-icons`, holding the glyphs named by the app and by the weasel packages it imports, and fails the build on a name no table holds. `virtual:weasel-icons/all`, `/<namespace>` and custom variants each load as their own chunk, asked for with `useIconVariant(name)`. Types for the virtual modules are at `@weasel-js/icons-plugin/virtual`. The plugin is its own package so that installing `@weasel-js/icons` does not install a native parser. Core's and ui's `dist` is no longer minified, so the `@icon` annotations the plugin reads survive; a consumer's bundler minifies.
  
  What breaks:
  
  - routing: `Action.icon`, `ActionVariant.icon`, `ActionItem.icon` and `ToolPresentation.icon` take an `IconRef` from `icon()`, not a React node. So does `useCommand`'s `icon` option, which no longer takes a function read each time the command shows.
  - prefs: `PrefBase.icon` and an enum option's `icon` take an `IconRef`, not a free string. A schema saved with bare names, such as `"icon": "close"`, now draws nothing for them and warns in development; write `"ui:close"`.
  - core, ui and path-tools: the `…Icon` components are removed; draw `<Icon name={icon('core:rect')} />` instead. `NudgeAnchorsIcon` and its `dir` prop become four glyphs, `core:nudgeAnchors` (pointing right), `core:nudgeAnchorsUp`, `core:nudgeAnchorsDown` and `core:nudgeAnchorsLeft`. Core's `PaintKindEntry.icon` and `PaintKindFamily.icon` take an `IconRef`. Core's `ACTION_GLYPHS`, `IconProps` and `ActionGlyphProps` are gone, and so are ui's `ICON_PATHS`, `ICON_FILLS`, `ICON_GROUPS`, `MARK_ICONS`, `IconName`, `MarkIconName`, `FillableIconName` and `ActionIconSource`.
  - ui: `<Icon name>` and `mark`, `actionIcon` and `ActionBar`'s `icons` take `IconRef`s, and `isFillable` takes a glyph. `resolveIcon` draws a ref, or a qualified string read from data. `iconFromData(value)` reads a name from data as a ref, warning once in development about a bare one.
  - labkit: `CommandItem`, `ToolItem`, `ViewportControl` and `TrialTool` take an `IconRef` as `icon`, and so does `ConfigOption.icon`. `IconComponent`, the nine ui icon components labkit re-exported, and its `ICON_PATHS` and `IconName` are gone.
  - forge: `GlobalDeclaration.icon` takes an `IconRef`. `FrameSetup.icons` registers an app's own tables in every frame. A story's `control.icons` argTypes option takes qualified names (`'ui:statusSuccess'`); a bare `'statusSuccess'` now draws nothing.
  
  `@weasel-js/registry` exports `isDev()`, which `@weasel-js/react` re-exports. It reads `process.env.NODE_ENV`, which a production bundle folds to `false`, and the development diagnostics in core, routing, ui, labkit, renderer and animator all read it.
- c6a0a52: Kit settings for gestures, targets, the camera, orbit and the loupe. Under a `<KitSettingsProvider>` a consumer can now set `gestures.doubleClickMs`, `doubleClickPx`, `longPressMs`, `tapPx` and `dragPx` (read by the dispatcher, the move action and `useDragHandle`; an explicit `longPress` prop or `dragThresholdPx` param still wins); core's `targets` leaves `handlePx`, `anchorHitPx` and `rotationDistancePx` (the base that device scaling multiplies, under an explicit `handleHitRadius`), `segmentHitPx`, `anchorClickPx`, `pickTolerancePx` (under `geometry.pickTolerancePx`), and the pen, bone, weight and slice overlay dot radii; `view.animationMs` (under a move's own `ms`); `orbit3d.orbitRate` and `dollyRate` in kernel3d; and `loupe.wheelRate` in labkit. `coreKitSettingsSchema`, `kernel3dKitSettingsSchema` and `labkitKitSettingsSchema` describe these as prefs groups whose paths are the settings' paths, each default being the existing constant. Underneath: `createPointerRecognizer` takes `doubleClickMs`, `doubleClickPx`, `tapPx` and `dragPx` thunks; `<SceneCanvas>` publishes the provider's store as the `kitSettings` dep; `targetSizesPx` and `mergeLayersWithDefaults` take optional base sizes; `createPenPreviewLayer`, `createBoneOverlay` and `createWeightOverlay` take optional size readers; `@weasel-js/react` declares `KitTargetSettings`, the shared `targets` area. Additive.
- ad0b069: Add kit settings: a `KitSettings` interface each package augments with its own area, a
  `<KitSettingsProvider>` that sets values for a subtree (nested providers merge), `useKitSetting(path)`
  for components, which re-renders only when that path changes, and `useKitSettings()` for code outside
  React to read at the moment it needs a value.
- d32cb70: `@weasel-js/ui`'s components read their timings and target sizes from `<KitSettingsProvider>`, each falling back to its existing default where no provider sets it. A consumer can now set `numberField.repeatDelayMs` / `repeatEveryMs` (a held stepper), `tree.typeaheadMs` / `hoverExpandMs` / `tipRestMs`, `help.focusDelayMs` (a row's help on keyboard focus), `toast.ttlMs` (a toast that sets no `ttlMs` of its own, read by the `ToastRegion` showing it), `history.coalesceMs` (the schema editor's undo window, read when the editor mounts), and `params.form` / `params.panel` / `params.lab`, each with `textWaitMs` and `settles.{number,slider,string,color}` — which controls in a `PrefsForm`, a `SelectionPanel` or `Bar` write only the value an edit settles on. `targets` gains `curveKeyHitPx`, `curveHandleHitPx`, `curveHitPx`, `curveAnchorSnapPx`, `functionCurveHitPx`, `sliderStopSnapPx` and `snapRadiusPx`, read by the curve editor's layers, `Slider`, `BandEditor` and `Timeline`; a keyframe layer's own `snapRadiusPx` still wins.
  
  `uiKitSettingsSchema` describes all of these as a prefs group whose paths are their `KitSettings` paths, with units, ranges and the components' defaults. `useParamsPolicy(surface)` answers a surface's resolved `textWaitMs` and `settles`; `prefFieldProps`, `withCommitPolicy` and `withDrafts` take an optional `settles` in place of the surface's defaults. A curve layer's `LayerCtx` carries the editor's `kitSettings` store. `@weasel-js/react` adds `KitTargetSettings`, the interface packages augment to add keys to the shared `targets` area. Additive.
- 398d71e: A camera animation that names no duration of its own now takes 0ms while the reader's `prefers-reduced-motion` is `reduce`, in place of the `view.animationMs` kit setting or its default, and follows the preference as it changes. `@weasel-js/react` exports `prefersReducedMotion()` and a `usePrefersReducedMotion()` hook that re-renders when the preference changes; the long-press ring and `@weasel-js/ui`'s components now read the preference through it.
- Updated dependencies [304f53a]
- Updated dependencies [63b310c]
- Updated dependencies [1be2ea9]
  - @weasel-js/registry@1.11.0

## 1.10.1

### Patch Changes

- b8bfb2d: History and its journals, `createSelectionStore`, a record cache's `subscribe` and `onOverruled`, `createPaintedCursorState`, and `useFrameClock` notify through `createEmitter()` from `@weasel-js/registry`, as every other store in the kit does. Each of these packages now depends on `@weasel-js/registry`.
  
  What changes for a consumer: a listener that throws no longer throws into whatever caused the notify, such as `applyOps`, `setSelection`, `set`, or a frame of the clock. The error goes to `console.error`, and the listeners after it still run. A notify also walks the listeners held when it began, so one added during a pass waits for the next.
- 35c4879: One answer to "is a pointer held on this canvas". `heldPointers(element)` is new in `@weasel-js/gestures` (additive): it counts the pointers pressed on an element with any button and not yet released, and every reader of one element shares its listeners. The dispatcher's `hover` gesture and hover cursor, a layer's `onUncapturedMove`, and the `pointer` dep's published position all read it, where each used to track a press its own way.
  
  What changes: a move with a secondary or middle button held is no longer a `hover`; `onUncapturedMove` stays off until the last of several pointers is released, and through a `pointerleave` mid-press; and the `pointer` dep no longer reports a position for a drag that began outside the canvas and passed over the page.
  
  `giveKeys` (`@weasel-js/react/testing/giveKeys`) releases the middle-button press it makes.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- 10c5d41: `useVisibleRaf` passes the loop's own handle to the frame callback as a second argument, so a continuous loop re-requests through it: `useVisibleRaf((time, loop) => { …; loop.request(); })`. Reaching for the returned handle from inside its own callback still works. The change is additive.
- Updated dependencies [886380f]
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 3bacb3e: Adds API: `useFrameClock(options?)` in `@weasel-js/react`, re-exported from `@weasel-js/core`. It returns a stable `{ seconds(), subscribe }` driven by `useVisibleRaf`: each frame notifies the subscribers and sets no React state, so a shader uniform or a procedural layer animates without its owner re-rendering. It has `subscribe`, so a `RenderLayer` names it as its redraw source (`subscribe: clock.subscribe`) and reads `clock.seconds()` in `draw`. The clock runs only while it has a subscriber, and leaves out time spent hidden or `paused`; `start` sets what it reads before the first frame. Added on an agent's judgment, to take the hand-written elapsed-time loop out of the custom shader demo.
- 1d34f51: react: `useCanvasFocus` lives here now, with `UseCanvasFocusOptions` and `CanvasFocusReturn`. `@weasel-js/core` still exports all three.
- 80b29f6: react: `useVisibleRaf` lives here now, with its `VisibleRaf`, `VisibleRafOptions`, and `VisibleRafTarget` types, so a package below core can run a frame loop behind the visibility gate. `@weasel-js/core` still exports all four.

## 1.9.4

### Patch Changes

- c527f50: A key or a paste that reaches the page now goes to the canvas the user last pressed or scrolled in, across every provider on the page, and to no canvas before the first such interaction. A lone canvas used to take every key from the moment it mounted, so a read-only canvas in a side panel took Space from the page around it. This changes behavior for every canvas: its shortcuts do nothing until it is pressed or scrolled in. An app whose canvas is the page passes the new `<SceneCanvas claimKeys>` (`claimKeys` on `useGestureDispatcher`) to take the keys on mount. A press gives a canvas the keys with any button and whichever channels are on; a dispatcher with no canvas element still follows the active input scope. `ActionsRegistry` gains `holdsKeys()` and `dropKeys()`, which a hand-built registry must now supply. For tests, `@weasel-js/react/testing/giveKeys` exports `giveKeys(canvas)` and `renderWithKeys`.

## 1.9.3

No changes in this release.

## 1.9.2

No changes in this release.

## 1.9.1

No changes in this release.

## 1.9.0

### Patch Changes

- dc5bcfc: `@weasel-js/react` exports `assignRef(ref, value)`, which writes a value into a ref prop whether it is a callback ref or an object ref. `<DrawCanvas>`, `<SceneViewCanvas>`, `<MinimapCanvas>`, `<SceneCanvas>` and `ItemList` forward their refs through it.
  
  A callback ref passed as `<SceneViewCanvas canvasRef>` or `<MinimapCanvas canvasRef>` is now called only when the canvas attaches or detaches, or when the ref itself changes. It used to be called with `null` and then the element again on every render.

## 1.8.1

No changes in this release.

## 1.8.0

No changes in this release.

## 1.7.3

No changes in this release.

## 1.7.2

No changes in this release.

## 1.7.1

### Patch Changes

- d175c0c: New package `@weasel-js/react`: generic React hooks with no weasel domain in
  them, at the bottom of the package stack so every React-using package can reach
  them. It holds `useLatest` and `useStableByContent` (with its `sameList`
  comparator), which keeps one identity for a value rebuilt equal every render,
  compared only against what last committed.
  
  `@weasel-js/routing/react` no longer exports `useLatest`; import it from
  `@weasel-js/react`, or from `@weasel-js/core` as before. No released version of
  routing carried it, so nothing published breaks. `react` is an optional peer
  of `@weasel-js/react`, as it is of routing and theme, so installing routing for
  its React-free main entry still brings no React.
- 4cef954: New `useLatest(value)` (`@weasel-js/react`, re-exported by
  `@weasel-js/core`): a ref holding the value of the last committed render, for
  event handlers and frame loops that must not re-subscribe when it changes.
  Unlike writing `ref.current = value` in the render body, a render React throws
  away never lands, and the value is in place before any layout effect of the
  commit runs. List the returned ref in dependency arrays; `exhaustive-deps` only
  treats `useRef` as stable.
