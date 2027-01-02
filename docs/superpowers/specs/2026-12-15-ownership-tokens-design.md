# Ownership: whose registration, whose slot, whose element

For whoever builds the ownership primitives, and for anyone writing a registration, a shared slot or a
widget that can hold another of its kind.
Answers: which "wrong instance" defects share a cause, what registry, react and gestures gain to remove
it, and which of these defects are already handled or are better left to review.

Status: approved, its questions ruled (Mike, 2026-12-15), and built. What each stage measured and
found is under Migration.

## Verdict

The starting hypothesis was one rule, "registering returns your own release token, and release compares
the token", carried by a few primitives and a check. The rule is right, and it covers 24 of the 120
defects that belong here. The other 96 are six different problems. Two of those already have a primitive
and a check in the tree. So this is not one mechanism. It is:

1. one bug in `createEmitter`, which breaks the rule for every store built on it;
2. two small registry primitives: a counted hold, and a stack of owners' values;
3. one DOM query, "this element is mine, not a nested instance's", now written about eight times;
4. one attribute claim, moved from `prefs` to `react`;
5. two lint rules, and one helper that ends a press by its own pointer.

## The problem

The evidence file holds 312 review defects. I read each record's claim and cause (83 carry no cause)
and gave it one class. Where a record fits two classes it went to the one whose fix would have prevented
it. The counts are one reader's judgment, not a measurement; expect a few either way on each line.

| Class | Count | What goes wrong |
|---|---|---|
| Registration and release | 24 | One owner's cleanup removes or blocks another's, matched by value, id or callback |
| Nested instances | 25 | A widget, dispatcher or stylesheet answers for an instance inside it |
| State missing its owner | 17 | Module state, or an id used as a key without its scene, canvas or store |
| Ambient document | 14 | Code reads the global `document` or `window` where the element has its own |
| Late results and replaced targets | 14 | An answer, drag or draft lands after its owner was replaced |
| One slot, several owners | 13 | The last to publish holds a slot, and leaving clears it for everyone |
| Pointer identity | 13 | A second pointer's release or press ends or overwrites the first's gesture |
| **In this cluster** | **120** | |
| Keys | 90 | Two things share a React key, id, label or joined path, or a cache key leaves something out |
| Aliasing | 6 | A caller is handed a shared mutable default and writes to it |
| Other | 96 | Geometry, parsing, layout, inheritance: the word "shared" or "other" matched |

Keys and aliasing are real defects but not ownership ones: no token would have helped.

Ten examples:

| Id | Class | One line |
|---|---|---|
| d-45609e81bc | release | Disposing one `registerDiagramShape()` stopped outline updates for the other: both subscribed one function |
| d-00106e7e61 | release | Stopping one dispatcher watch silenced another using the same callback |
| d-f036ac3a7e | release | `registerLayer` kept a `Set` by layer, so one owner's dispose removed a layer another still held |
| d-ea8d072851 | release | Releasing one key unobserved an element another key still watched |
| d-c4d1edde49 | slot | The newest canvas unmounting published an empty selection while another still had one |
| d-c29be700d4 | slot | Republishing a changed `ToolsApi` moved an older canvas to newest |
| d-3b38a44e8f | owner | Two reflow transitions on one animator built tween keys from the node id alone |
| d-d5f19439d6 | nested | `ToolbarDock`'s queries picked up the bars of a dock in its workspace |
| d-904f7c1a95 | pointer | Two tool carries at once shared one ghost |
| d-eee0d84443 | late | An older unmount evicted a cache a newer unmount was still flushing |

Nearly all are fixed. They are evidence of what keeps being written, not a list of open bugs. Reading the
tree did turn up instances no record in the file names; they are listed with the stage that fixes each.

## How it works today

**Registration.** `createReflectable` (`packages/registry/src/extensions/reflectable.ts`) already follows the rule:
`push` makes a frozen registrant and its release removes that registrant only. `createExtensionRegistry`
follows it with a counted `Holding` per id, so equal values registered twice need two releases.

`createEmitter` (`packages/registry/src/signals/emitter.ts`) does not. `subscribe` finds the token of a listener
already held and returns a release for *that* token. So two owners subscribing one function share one
subscription, and the first to leave ends it for both. The unit test "holds a listener once however often it
subscribes, and drops it on unsubscribe" pins this. A ruling of 2026-11-10 (`docs/unruled.md`) says an
unsubscribe "releases only the subscription it came from"; that was applied to a listener that subscribes
*again after leaving*, not to two owners at once.

Callers have worked around it one at a time, each wrapping the function in a fresh closure:
`onOutlinesChange` (diagram), `dispatcherWatch` (routing), `heldPointers` and the host watcher in
`fixedSeat.ts` (gestures), and the option store's `subscribe` in `toolOptionPrefs.ts` (routing).

**Counted holds.** The "keep it until the last owner leaves" count is written out by hand in at least
twelve places: a `Map<K, number>`, a `?? 0) + 1`, a `released` flag, a delete at zero. Each copy has to
remember the flag, and the defects are the copies that did not exist yet.

**Slots.** "Newest live owner wins, and leaving uncovers the one beneath" is also written by hand:
`ToolsSlot` (`routing/src/tools/toolsScope.tsx`), `usePublishSelection` (`routing/src/ambient/SelectionContext.tsx`),
`pushOwner` (`routing/src/interactions/actions/scopeNode.ts`), `useMountedHistory`
(`labkit/src/trial/trialHistory.ts`), `createLabLoupeSwitch`, `useTrialGuides`' offers, the scope stack and
open order in `useLightboxModal`, `useLabelTarget` (ui), and others. `Reflectable.push` is the same stack, keyed. It lacks one thing these
need: an owner changing its own value *without losing its place*.

**State per owner.** Solved. `createPart` gives each owner one part, held weakly, and
`check:part-caches` fails a module-level `WeakMap` that is read and written by hand. `identityKeyOf` and
`sceneKeyOf` (`core/src/layout/sceneKey.ts`) name an owner inside a string key.

**Late results.** Solved for async answers. `createLatest` and `useLatestOnly` hand out tickets, and an
ESLint selector in `RESTRICTED_EVERYWHERE` rejects a hand-counted one named `mine` or `ticket`.
`Scene.incarnation(id)` tells a node from a later one with the same id.

**Nested surfaces.** The dispatcher half is solved: `dispatchCore.ts` counts every surface, finds the
innermost one an event landed in, and marks taken events; `heldWithin` in `pointerSession.ts` stops two
dispatchers running one press. The widget half is not. Each widget writes its own filter:

| Where | Its version of "mine" |
|---|---|
| `useRovingTabIndex` `itemsOf`, `runSlots.ts` `slotItems`, `SwatchButton.tsx` `swatchesIn` | `el.parentElement?.closest(ROOT) === root` |
| `dockDrop.ts` `ownElements`, `Ruler.tsx` `rulerLabels`, `timelineState.ts` `ownLaneOf` | `el.closest(ROOT) === root` |
| `Prefs/selection.ts` `ownMatches`, `ownPickableAt` | a walk out through nested forms |
| `HistoryList.tsx` `rowAt` | no row above it inside the box |

None crosses a shadow root, though `gestures` has `composedParentOf` for exactly that walk.

**DOM attributes.** `claimAttributes` (`packages/prefs/prefs/src/hostAttributes.ts`) lets several owners set one
attribute and restores what was there first. Only `KitSettingsFromPrefs` can reach it. `inert` is claimed
by two unrelated helpers, both named `inertOutside`: ui's (`ContainedModal.tsx`) counts holds, labkit's
(`lightbox/modal.ts`) does not.

**Pointers.** `openPointerSession` follows one pointer from press to release. Most drags use it. Eight
files still listen for `pointerup` by hand, and each must compare `pointerId` itself.

## The design

### 1. `createEmitter` gives every subscription its own release

`packages/registry`, no signature change.

```ts
/** Add `listener`. One already held is still called once per emit, at its first place, and stays until every
 *  subscription to it has ended. Returns this subscription's unsubscribe. */
subscribe(listener: (...args: TArgs) => void): () => void;
```

Internally the token becomes `{ count }`. A release marks itself done, lowers the count, and removes the
listener at zero if the map still holds that token. Emit is untouched, so there is no cost on the hot path.

Calling once per emit, not once per subscription, is deliberate. A redraw function subscribed twice
should redraw once, and `resolveImage.ts` subscribes one listener on every lookup and relies on it.

`createKeyedEmitter.clear` ends subscriptions today through one stored unsubscribe per listener, which is no
longer enough. Both emitters build on one unexported listener table with a `clear`.

The five wrappers above are deleted. `heldPointers` still keeps each reader's unsubscribes, since a reader ends
all of its own at once.

### 2. `createHolds`: something kept while anyone holds it

`packages/registry/src/signals/holds.ts`.

```ts
export interface Holds<K> {
  /** Hold `key`. Returns this hold's release; a second call of it does nothing. */
  hold(key: K): () => void;
  has(key: K): boolean;
  /** Every key held, in the order each was first held. */
  keys(): IterableIterator<K>;
  readonly size: number;
}

/** `begin` runs on a key's first hold, and what it returns runs when the last one is released. A `begin` that
 *  throws leaves the key unheld. */
export function createHolds<K>(begin?: (key: K) => void | (() => void)): Holds<K>;
```

It holds keys strongly: a held key is in use by definition.

| Call site | Becomes |
|---|---|
| `admitIngestMime` (routing `ingestItems.ts`) | `createHolds<string>()` |
| `ActionsRegistry.mute` (`ActionsProvider.tsx`) | `createHolds`, `begin` and its return both calling `changed` |
| `createAnswerBook().hold` (forge `answers.ts`) | `createHolds<string>()` |
| `createKeyClaims` (labkit `keyClaims.ts`) | `createHolds`, `all` reading `keys()` |
| `trialPictures` (labkit) | `createHolds<string>()` |
| `useElementWatch` (labkit) | `begin` observes, its return unobserves |
| `holdGeneration` (core `nodeShapeRegistry.ts`) | `begin` is `addOutsideSource` |
| `createOpenPresses().watch` (hud) | `createHolds<Window>()` for `watchers` |

Not converted, and why: `dispatchCore`'s surface counts are weak on purpose; `bitmapHolds` is taken and
dropped by cache name, with no release to hand out; `themeSheet`, `labStorage` and `indexedDb` count on a
record that also carries the resource; `holdOverlayFrame` acts on every hold, not only the first.

The nine functions that release by value with no count (see Enforcement, A) hold through it too, or make
a token of their own where they keep a value per entry.

### 3. `createClaims` and `useClaim`: one slot, several owners

`packages/registry/src/extensions/claims.ts`, on a small addition to `Reflectable`:

```ts
/** Put `value` where `registrant` stands under `key`, keeping its place, source, rank and fallback mark. Returns the
 *  registrant now there, or undefined when `registrant` was gone. The release `push` gave for the old one does nothing after. */
replace(key: K, registrant: Registrant<V>, value: V): Registrant<V> | undefined;
```

```ts
export interface Claim<T> {
  /** Change this owner's value where it stands. */
  set(value: T): void;
  /** Make this owner the newest. */
  raise(): void;
  /** Leave. Uncovers the owner beneath when this one was the newest. */
  release(): void;
}

export interface Claims<T> {
  claim(value: T): Claim<T>;
  /** The newest owner's value, or undefined with no owner. */
  current(): T | undefined;
  /** Every owner's value, oldest first: the same frozen array until a change. */
  all(): readonly T[];
  subscribe(listener: () => void): () => void;
}

export function createClaims<T>(): Claims<T>;
```

`createClaims` is a wrapper over one key of a `layered` reflectable: `set` is `replace`, and `raise` is a
release and a push inside `batch`, so it notifies once. It adds no second stack to the library.

The React half goes in `packages/react`, because the effect order is what `d-c29be700d4` got wrong:

```ts
/** Holds a claim on `claims` while mounted. A new `value` changes the claim where it stands, or with `raise` makes it
 *  the newest. `null` claims nothing. */
export function useClaim<T>(claims: Claims<T> | null, value: T, options?: { raise?: boolean }): void;
```

It claims in one layout effect keyed on `claims`, and updates in a second keyed on `value`.

| Call site | Becomes |
|---|---|
| `ToolsSlot`, `usePublishTools` | `createClaims<ToolsApi>` and `useClaim`; the class goes |
| `SelectionContext` | claims with `raise: true`, since the last to *write* wins there. An imperative `publishSelection` is a claim the provider holds, released when an owner next publishes, so it is never an heir |
| `pushOwner`'s `dispatchers` and `overrides` stacks | claims; `pushOwner` and `slotsOf` go. Each id's `tunings` become a layered reflectable keyed by id |
| `useMountedHistory`, `useTrialGuides` offers, `createLabLoupeSwitch` mounts (labkit) | `createClaims` |
| `useLightboxModal`'s `scopesOf` and `openOrderOf` | `createPart(() => createClaims())` |
| `useLabelTarget` (ui), `createSnapSourceRegistry` (core) | `createClaims`, the second reading `all()` |
| `createModeDecorations` (modes) | `createReflectable({ layered: true })`: the existing API is enough |

Not converted: `useExtraLayers` (one layer held by several owners, each with its own place),
`createViewIdClaims` (first wins and later ones wait), `useCameraWheelSlot` (a mount joins at the bottom)
and devtools' `createOverrides` (merges every owner). They are different policies, not copies of this one.

### 4. `instanceRootOf`, `ownMatches`, `ownClosest`: mine, not a nested instance's

`packages/gestures/src/ui/ownElements.ts`, beside `composedParentOf`. It is the lowest package that already
owns DOM containment, and ui, labkit and routing depend on it.

```ts
/** The nearest element strictly above `el`, as laid out, that matches `boundary`: the instance `el` belongs to. */
export function instanceRootOf(el: Element, boundary: string): Element | null;

/** The elements under `root` matching `selector` that belong to `root` and not to an instance nested in it. */
export function ownMatches<E extends Element = HTMLElement>(root: Element, selector: string, boundary: string): E[];

/** `root`'s own element matching `selector` that `target` lies in. A target in a nested instance answers with the
 *  element of `root` holding that instance. Null outside `root`, as for an event bubbling from a React portal. */
export function ownClosest<E extends Element = HTMLElement>(
  root: Element, target: EventTarget | null, selector: string, boundary: string,
): E | null;
```

`boundary` is a selector every instance's root matches, such as `[data-toolbar-dock]`. "Strictly above" is
the rule for an element that is itself a root: a toolbar nested as an item is its parent's item. The walk
uses `composedParentOf`, so it leaves a shadow root by its host. `ownMatches` does not look *into* shadow roots.

The eight helpers in the table above become calls to these. `ownLaneOf` uses `instanceRootOf`, because it
must answer null for a nested lane rather than walk out. `HistoryList` gains a root attribute.

Queries with no scoping at all today, each to be read in this stage and scoped where its content can hold
another instance: `containerUnits` and `useBarReorderKeys` (Bar), `sectionIn` (`useScrollSpy`), `bandSlot`
(BandEditor), `usePanelNamed` (PageTabs), and the key marks in Timeline's `Lane.tsx`. I have not
confirmed that any of them can be reached wrongly.

### 5. `claimAttribute`: one attribute, several owners

`packages/react/src/claimAttribute.ts`, on `createClaims` and `createPart`.

```ts
/** Set `name` on `el` to the newest claim's value. Once the last claim is released, what `el` had before the first comes
 *  back, unless something else has written the attribute since. */
export function claimAttribute(el: Element, name: string, value: string): Claim<string>;
```

`hostAttributes.ts` in prefs becomes a thin loop over it. Both `inertOutside` helpers claim `inert`, so a
dialog and a lightbox over each other count together. Orbit's hand-written save and restore of
`data-lk-touch` goes. It belongs in `react` because `prefs`, `ui` and `labkit` all depend on that
package and it is where shared DOM helpers live. It takes no part in React.

### 6. `onPointerEnd`: the press that began is the one that ends

`packages/gestures/src/ui/pointerEnd.ts`.

```ts
/** Call `end` once, when the pointer of press `down` is released or canceled, heard on the pressed element's own
 *  document in the capture phase. Another pointer's release is not it. Returns the stop. */
export function onPointerEnd(down: PointerEvent, end: (e: PointerEvent) => void): () => void;
```

A React caller passes `nativeEvent`. It is for code that needs only the end of a press; a drag still uses
`openPointerSession`. It converts `Prefs/selection.ts`, `ScaleSlider`, `LensZoom` and `useBandDraft`, which
must first be handed the press that began its seam drag. The rest of the eight, `useRangeEdit`,
`alignOverTrigger`, `segmentSweep.tsx` and hud's `openPresses`, listen across more than one press, or from
before it, and keep their listeners with a reason.

### State per owner, and late results: nothing new

The module-state defects are keys that leave out the scene or state that should have been a part, and both
tools exist. The late-result defects are either async answers, where `createLatest` exists, or a draft or
drag that outlives its target. Those last need the code to name its target at the start, which is a
decision in each feature, not a primitive. `createDomFocusScope` and the two focus-return defects are the same.

## Enforcement

**A. `weasel/release-own-hold`, an ESLint rule in `scripts/eslint/`. Worth having.** It reports a function
that puts one of its own parameters in a collection (`c.add(p)` or `c.set(p, …)`) and returns a function that
calls `c.delete(p)`, or reassigns `c` to a `filter` dropping what equals `p`, with no other comparison
in the returned function. The message names `createHolds`, `createClaims` and a token of one's own.

I ran a throwaway AST scan of the `delete` form over package and app source. It reported 14 uses in 13
functions. Four are correct hand-written counts (`keyClaims` twice, `trialPictures`, `dispatchCore`), and one
is a resource released by its last listener (`fixedSeat`). The other nine really do release by value.
One of those, `subscribe` in `deferredStart.ts`, keeps the same subscription bug `createEmitter` has. The
others fail only if one object registers twice, which I did not see any caller do. Grep adds two of the `filter` form: `useTrialGuides`'
`offer` and `trialConfigChange.ts`. After stages 1 to 3, I expect two standing exemptions, `dispatchCore` and
`fixedSeat`. The broader form, which also reports a release that does compare, gave 38 reports, mostly
correct code; it is not worth having.

What it misses: a release that compares the *value* (`if (m.get(id) === send)`), which is how
`d-81ce625c36` was written. Telling a value from a token takes a reader.

**B. Ambient focus and input, a `no-restricted-syntax` entry. Worth having.** In the packages that draw DOM
(`ui`, `ui-canvas`, `labkit`, `core`, `hud`, `text-dom`, `prefs-editor`), it reports
`document.activeElement`, `document.getSelection`, `window.getSelection`, and `addEventListener` on bare
`document` or `window` for pointer, key, focus, selection, scroll and context-menu events. The message says to
use the element's `ownerDocument`, or its root node for focus in a shadow tree. Page-wide events (`hashchange`, `popstate`,
`pagehide`, `storage`, `message`) are not listed. Today's source has 12 focus reads and about 17 such
listeners. A few are right as they are, such as `useContextMenu`'s page-wide key watch, and take a disable
comment with the reason. `getComputedStyle` is left out: it reads an element of any document.

**C. Raw `pointerup` and `pointercancel` listeners, another entry in the same list. Worth having.** Allowed in
`pointerSession.ts`, `heldPointers.ts` and `pointerEnd.ts`. Four standing exemptions: `useRangeEdit`,
`alignOverTrigger`, `openPresses` and `segmentSweep.tsx`.

**D. Unscoped `querySelectorAll`. Not worth having.** Whether a query needs scoping depends on whether the
subtree can hold another instance, which the syntax does not show. Most queries in ui are safe. A
nesting test per container component does this job.

**E. Module-level `Map` keyed by an id. Not worth having.** Of some 90 empty module-level maps and sets,
nearly all are caches keyed by content or by a name that really is global. `check:part-caches` already
covers the half that can be judged by syntax.

## Alternatives considered

**One `Registry` primitive for all of it.** `createReflectable` could grow counting, waiting and merging
modes, and everything would register through it. It loses because the policies conflict: a counted hold
keeps the *first* place, a slot shows the *newest* owner, view ids go to whoever came *first*, and
devtools merges all. One type with four modes makes the reader work out which rule is live.

**Branded release tokens checked by the compiler.** `register` returns a `Token<'layers'>` and
`release(token)` takes it. It loses because a closure already carries the token and cannot be given the wrong
one. A separate token can be stored, mixed up and passed to the wrong registry.

**Make `createEmitter` call a listener once per subscription.** This is the simplest reading of "its own
subscription". It loses because two owners sharing one redraw function would redraw twice, and because
`resolveImage.ts` would add one call per lookup, forever.

**A React context for nesting instead of a DOM query.** Each widget would know its own depth. It loses for
pointer code, which starts from an element under a point, and for anything an app renders inside.

## What it does not fix

- **Keys (90 defects).** `compositeKey`, `freshId` and `identityKeyOf` exist; choosing what identifies a thing
  is the design decision each time. Left to review.
- **Nested styles (4 of the 25).** An outer Badge or SegmentedBar styling an inner one (`d-1ecf99b04a`,
  `d-5b28f374ac`, `d-dc5e3fba89`, `d-63d1638bc2`) is a selector or an inherited custom property. Left to
  review, with a line in `docs/traps/css-theme.md`.
- **A slot overwritten by re-entry.** `d-8af51b744c` and `d-54e8e006a3` have one owner that calls back into
  itself. A claim does not see that.
- **Which canvas should win.** `createClaims` keeps "newest mounted". Whether the *focused* canvas should
  own the palette is a separate question.
- **Two drags over one draft.** `d-8058d08dca`, `d-c9a721b041` and `d-8daa23cc33` need one edit session that
  refuses a second writer. That is `2026-12-15-edit-session-design.md`, which also removes `useBandDraft`'s hand-written
  release; if it lands first, stage 6 skips that file.
- **Undo matching a reused id.** `d-0111a4b25c` is still in the tree: undoing a `kit:add` in
  `staleReplay.ts` asks only whether the id is live. Its tool is `incarnation`, recorded when the add applies
  and again when redo re-applies it. It is a fix of its own, not part of this arc.
- **Aliasing (6).** Freezing a shared default is the fix, and it is one line each.

3D: nothing here holds a point or a pose, so kernel3d uses all of it unchanged.

## Migration

Each stage merges alone.

| Stage | Size | What changes | What is deleted | Public API |
|---|---|---|---|---|
| 1. Emitter (landed 2026-12-15) | small | Counted subscriptions; one listener table under both emitters | Five wrapper closures; the test pinning the old rule | None added. Behavior: one function subscribed twice needs both releases |
| 2. Holds (landed 2026-12-15) | small | `createHolds`, eight conversions, the nine by-value releases, rule A for the `delete` form | Eight hand counts | Added: `createHolds`, `Holds` |
| 3. Claims (landed 2026-12-16) | medium | `Reflectable.replace`, `createClaims`, `useClaim`, the conversions above; rule A's `filter` form | `ToolsSlot`, `pushOwner`, `slotsOf`, five labkit stacks | Added: `replace`, `createClaims`, `useClaim` and types |
| 4. Own elements (landed 2026-12-16) | medium | The three queries, eight conversions, six unscoped queries read, a nesting test for each | Eight filters | Added in `gestures` |
| 5. Attributes (landed 2026-12-16) | small | `claimAttribute`, both `inertOutside` helpers, Orbit, prefs | The body of `hostAttributes.ts`; ui's `holds` map | Added in `react` |
| 6. Pointers and documents (landed 2026-12-16) | medium | `onPointerEnd`, its conversions, rules B and C with their fixes | Two hand-written endings; edit-session took the other two | Added in `gestures` |

**Stage 1, measured.** Medians of 15 processes each on msb-uai, old and new code interleaved in one job, with the old
code timed twice to show the noise. Raw rows: `scripts/bench-emitter.runs.jsonl`, from `scripts/bench-emitter.mjs`.

| ns | Old | Old again | New |
|---|---|---|---|
| `emit`, 1 listener | 8.53 | 8.55 | 8.59 |
| `emit`, 10 | 67.7 | 67.0 | 68.5 |
| `emit`, 1,000 | 21,540 | 21,807 | 22,276 |
| `subscribe` and its release, 1 | 55.5 | 55.6 | 55.8 |
| the same, per listener of 10 | 63.3 | 62.2 | 63.6 |
| the same, per listener of 1,000 | 73.9 | 75.0 | 73.2 |
| keyed `subscribe`, per listener of 1,000 | 132.5 | 133.9 | 100.8 |

`emit` is within noise at every size: its largest gap, 3% over one old column and 2% over the other at 1,000
listeners, sits inside the quartiles of both. A subscription keeps 174 bytes where it kept 188.

**Stage 2, as built.** Rule A counts a comparison only when neither side is a literal or the registered value itself, so
it also reports hand-written counts and two releases by value the scan had skipped, `heldOpen` (labkit `openLab.ts`)
and `registerDropZone` (core `pointerDrag.ts`); both now hold. `registerMarker` keeps an entry of its own per
registration. Tests and fixtures are outside the rule. The two standing exemptions are `dispatchCore` and `fixedSeat`.

**Stage 3, measured.** Medians of 40 processes each on msb-uai, old and new code interleaved in one job, with the old code
timed twice. React's production build on jsdom, from a canvas's new selection to the reader committing it. Raw rows:
`scripts/bench-selection.runs.jsonl`, from `scripts/bench-selection.mjs`; its first 30 are the before, taken alone, and the
next 120 an earlier run of the new code on teitou that gave the same ratios.

| ms | Old | Old again | New |
|---|---|---|---|
| Publish 1 id, two canvases taking turns | 0.0237 | 0.0236 | 0.0092 |
| Publish 100 | 0.0307 | 0.0307 | 0.0106 |
| Publish 10,000 | 0.627 | 0.632 | 0.165 |
| The newer canvas leaves, 10,000 each | 0.474 | 0.471 | 0.169 |

It is faster because a publish no longer re-renders the canvases that only publish, each of which turned its ids into a
string again, and because the slot compares the string its publisher already made. Publishing moved from a passive effect
to a layout effect.

**Stage 3, as built.** `useClaim` takes `null` for `claims`, not for `value`: a slot may hold `null` as a value, as
`useLabelTarget`'s does. `Claim.set` with the value already held notifies no one. Rule A's `filter` form also reads a list
rebuilt with a spread or pushed to, and a React state setter's updater. `useMountedHistory` and `useLabelTarget` now read
their slot through `useSyncExternalStore`.

**Stage 5, as built.** The `inertOutside` bug was real: its test failed first, and so did one for a contained dialog over a
lightbox that closes first. An app's write is also left alone when a claim uncovers the one beneath it, and a claim
written over it gives it back at the end. One equal to the claim's own value cannot be told from it. ui's `heldItem.ts` had
the same hand-written save and restore for its disabled rows, and claims too.

**Stage 4, as built.** `root` need not match `boundary`: the walk from an element stops at `root`, so an instance not yet
marked still finds its own. Of the six unscoped queries, four reached a nested instance, each shown by a test that failed
first: `containerUnits` and `useBarReorderKeys`, `sectionIn`, and `bandSlot`. The nested bar's and editor's key and press
handling had the same fault and is scoped with them. A bar is marked only while it reorders, so one that does not is
still moved with the unit holding it. `usePanelNamed` and the key marks in `Lane.tsx` are left alone: a page tab
draws a string or a text field, and a lane's marks and label take nothing from the consumer. Two converted filters had a
fault of their own. A press on a nested form off its rows was reported to it by the outer row's path, and a history drawn
in another's `empty` scrolled the outer one.

**Stage 6, as built.** `onPointerEnd` ends the presses of `Prefs/selection.ts` and `LensZoom`. `useBandDraft` is gone, its
seams driven by `useEditDrag`, and `ScaleSlider` listens for nothing now that its `Slider` runs the edit, so neither was
converted and neither's bug was left to fix. The one in `Prefs/selection.ts` was real: its test failed first. Rule B
reported 12 focus reads and 13 listeners, rule C 11 listeners. Both are lists of selectors, in `ambient-input.mjs` and
`raw-pointer-end.mjs`. Eight of rule B's listeners were fixed. Rule B also lists mouse, touch, wheel and click events and a
window's `blur`. Its exemptions are `watchMenuKeys`, one watch for the page, and the two listeners in
`escapePassesThrough.ts`, which stand around React Aria's own on the global document. Rule C's are `alignOverTrigger`,
`openPresses`, `useGridCellHover` (a hover that a cancel ends) and, in the config, `segmentSweep.tsx`. `useRangeEdit`
needs none: it adds its listeners in a loop, and neither rule reads a type that is not written in the call. Focus is read
through ui's `activeNear`, from the root node, and "nothing has focus" through `focusIsNowhere`, from the document, since
a shadow root also answers null while focus is outside it. Tests drawn in a frame or a shadow root failed first for a
removed row, a roving tab stop, a tree drag's Alt, a held stepper, a context menu's focus return, a lab's chords, the
published pointer, the HUDs, a gesture's reason and an anchored panel. One more fault turned up there: a context menu in a
popout with no theme of its own was drawn in the opener.

Stage 1 comes first because 2 and 3 notify through the emitter. Stage 5 needs 3. Stages 4 and 6 stand alone.

Defects found by reading the tree, not by running it, each fixed in its stage with a failing test first:

- Stage 2: `subscribe` in `deferredStart.ts` loses a subscription when one callback subscribes twice.
- Stage 5: labkit's `inertOutside` skips what is already inert and records nothing. If a lightbox closes before
  one opened over it, its undo makes the page live behind the one still open.
- Stage 6: the press in `Prefs/selection.ts`, and the seam-drag end in `useBandDraft`, end on any pointer's
  release. `ScaleSlider` listens on the global window, so one in a popout never hears its release.

### Order with the other specs

Stage 6's conversions of `useBandDraft`, `LensZoom` and `ScaleSlider` are fixes for now:
`2026-12-15-edit-session-design.md` later moves them onto one edit and removes the call. If that lands first, skip them
here. Stages 1 to 3 here and stage 1 of `2026-12-15-format-coverage-design.md` all add to `packages/registry`, in
separate files.

## How it is proven

- **Emitter.** `emitter.pbt.test.ts` changes its model to a count per listener. The invariant: *a listener is
  called in a pass exactly when some subscription to it, live when the pass began, has not been released since,
  and then once.* Plus: no release ends a subscription other than its own, in any order, repeated or not.
- **Holds.** A property test over random holds and releases: `begin` and its return alternate strictly per key,
  `has` is true exactly between them, and a repeated release changes nothing.
- **Claims.** A property test against a list model: `current()` is the last element, `set` never reorders,
  `raise` moves only its own, and each call notifies at most once. For `useClaim`: two owners under
  StrictMode, the older one changing its value, and the newer still shown.
- **Own elements.** For each converted component, the same component is rendered inside itself with equal ids and
  indexes, and the outer one's keys, drags and focus touch only its own parts. One test in a shadow root.
- **Attributes.** For any order of claims and releases, the attribute ends as it began. A dialog over a
  lightbox, closed in both orders.
- **Pointers.** Two pointers down, the second released: the first's press is still live.
- **Rules.** Each has a test file in `scripts/eslint/` with a case for every shape above, including the
  exempt ones.

Benchmarks: stage 1 touches every store's notify. `emit` should be unchanged and `subscribe` gains a closure flag
and a counter. Measure both before and after on one fleet node with 1, 10 and 1,000 listeners, with raw runs
kept. An `emit` slower by more than the run's noise stops the stage. Stage 3 puts the ambient selection
on a reflectable, so it is measured publishing 10,000 ids from two canvases; more than 5% slower stops that
one conversion, not the stage. The others run at mount or at a press, and need no benchmark.

## Rulings

Mike answered yes to every question here on 2026-12-15, so each recommendation below is the decision.

None block the work. One changes something a user could notice:

1. **When an app writes an attribute while the kit holds it, should release leave the app's value?** Today the prefs
   bridge puts back the value from before its first claim, whatever happened since. I recommend leaving the
   later write alone: the kit should undo only what it did.

The emitter change is stricter for a consumer who subscribed one function twice and kept only the last
unsubscribe. I treat it as a fix, with its own changeset saying so, not as a question.
