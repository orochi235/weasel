# Loupe on LensOverlay Implementation Plan

> **Partly built (2026-11-30).** Branch `loupe-on-lens`, worktree `.worktrees/loupe-on-lens`. Tasks 0–11 are built, with Task 12's Step 1; the rest of Task 12 onward is not.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> Every brief says, up front: run only the test files the task names, one at a time with `--maxWorkers=1`; anything
> larger goes to the fleet (`npm run test:fleet` on the branch); launch no browser; commit by path; no `git stash`;
> eslint, not biome, outside `packages/labkit` (biome is labkit's own: `npx biome check <files>` there).

**Goal:** labkit has one magnifier rendering path. `<LensOverlay>` becomes the kit's default loupe in every `<Lab>`.
A separate lite loupe stays for a host that wants one hover lens and nothing else, and it renders through the same
sources.

**Architecture:** The four `TrialLoupe` painters become `LensSource`s (`src/loupe/sources/`). A trial declares what
its region of the lab shows by registering sources in a `LensRegions` registry the lab provides. `<CanvasStack>`
registers itself, and `<LensRegion>` declares the rest. The lab's lens host reads the registry through one routed
source, which falls back to the clone source where nothing is registered. `<LensOverlay>` gains a fallback canvas
for hosts with no lab surface. The lite loupe (`@weasel-js/labkit/loupe/lite`) keeps `useLoupe`, `LoupeGestures` and
`LoupeBubble`, draws its interior through a `LensSource`, and portals its bubble out of the host so `place` can put
it anywhere. `TrialLoupe`, `LoupePainter` and the four painter components are deleted.

**Tech stack:** React 19, `@weasel-js/loupe` (model, `createSampler`, `createCanvasSource`), `@weasel-js/core`
(`SceneViewCanvas`, `layoutBoxOf`), labkit's surface (`useSurfaceCanvas`), and vitest projects `labkit` and `browser`.

## Decisions

- **Ruled 2026-11-29:** the default kit loupe is `<LensOverlay>`. A lite mode stays, and keeping the old shell for it
  is fine.
- **My calls:**
  - The lite loupe is a subpath of its own, so a host mounting it never loads `SceneCanvas`, the lens scene or its
    undo history. That's the composer/player rule in the root `CLAUDE.md`.
  - No compatibility path for `TrialLoupe`. Its consumers in this tree (`apps/site/demos/LabLoupeDemo.tsx`) and
    outside it (agnew `apps/lab/src/ArtLoupe.tsx`, transom `src/lightbox/Loupe.tsx`) move in the same arc. The outside
    two run against this checkout (`WEASEL=<checkout>` or the repo's own link mechanism), pins unchanged.
  - The trial toolbar's Loupe toggle drives the overlay: on, a Glass lens follows the pointer, the same lens `F2`
    (`QUICK_KEY`) opens, latched. Off, it closes. The eyedropper keeps its toggle and its `picked-color` readout.
- **Ruled 2026-11-29:** every `<Lab>` mounts the full loupe by default. `loupe={preset}` overrides it, and lite is one
  of the presets. A preset is a `LoupePreset` object, `{ id, mount: (props) => ReactNode }`, exported as
  `LOUPE_FULL` (from `@weasel-js/labkit/loupe`) and `LOUPE_LITE` (from `@weasel-js/labkit/loupe/lite`), plus
  `loupe={false}` for none. `<Lab>` holds only the lazy reference that today's `labLoupe` contribution holds, so a lab
  passing `LOUPE_LITE` never loads the full loupe's module, and the reverse holds too. A consumer can write its own
  preset with the same shape.

## File structure

| File | Responsibility |
|---|---|
| `packages/labkit/src/loupe/sources/frameCell.ts` | Create. A `<canvas>` in a lens slot, redrawn on each visible frame. Shared by every canvas-backed source |
| `packages/labkit/src/loupe/sources/stackSource.ts` | Create. `createStackSource`: a `<CanvasStack>`'s layers re-run through `lensCamera` (`live`), or its presented pixels (`pixels`) |
| `packages/labkit/src/loupe/sources/sceneSource.ts` | Create. `createSceneSource`: a bare core scene re-rendered through a zoomed `View` |
| `packages/labkit/src/loupe/sources/pixelSource.ts` | Create. `createPixelSource`: any canvas's pixels (`LoupeSource`), with `capture` |
| `packages/labkit/src/loupe/sources/renderSource.tsx` | Create. `createRenderSource` and `<RenderSourcePortals>`: `render(camera)` DOM portaled into each slot, inside the host's React tree |
| `packages/labkit/src/loupe/sources/sampling.ts` | Create. `sampleOf(source)`: the color under a client point, for the eyedropper |
| `packages/labkit/src/loupe/regions/lensRegions.ts` | Create. The registry: regions by element, each with its sources |
| `packages/labkit/src/loupe/regions/routedSource.ts` | Create. `createRoutedSource`: per request, the region under the reticle, else the fallback |
| `packages/labkit/src/loupe/regions/LensRegion.tsx` | Create. `<LensRegion>` and `useLensRegion`, the declaration that replaces `TrialLoupe`'s props |
| `packages/labkit/src/loupe/lens/lensSource.ts` | Modify. Add the optional `sample` to `LensSource` |
| `packages/labkit/src/loupe/lens/LensOverlay.tsx` | Modify. Fallback canvas when `useSurfaceOptional()` is null |
| `packages/labkit/src/loupe/lens/LabLoupe.tsx` | Modify. Routed source over the regions, clone as fallback; toolbar switch drives a latched Glass lens |
| `packages/labkit/src/canvas/CanvasStack.tsx` | Modify. Register a stack region when a `LensRegionsContext` is present |
| `packages/labkit/src/lab/Lab.tsx`, `src/lab/labChromeAll.ts` | Modify. Provide `LensRegionsContext`; mount `labLoupe` unless `loupe={false}` |
| `packages/labkit/src/loupe/lite/LiteLoupe.tsx`, `lite/index.ts` | Create. The lite loupe |
| `packages/labkit/package.json`, `tsup.config.ts` | Modify. `./loupe/lite` entry |
| `TrialLoupe.tsx`, `LoupePainter.tsx`, `CanvasLoupe.tsx`, `DomLoupe.tsx`, `SceneLoupe.tsx`, `SourceLoupe.tsx` | Delete, with their tests moved onto the sources |

Each new file stays well under `check:size`'s 400 lines.

---

### Task 0: Baseline numbers

**Files:** Create `packages/labkit/scripts/loupe-weight.mjs`, and `packages/labkit/scripts/loupe-weight.runs.jsonl`
(appended by the script).

- [x] **Step 1: Write the script.** It builds labkit once (`npm run build -w @weasel-js/labkit`), then for each entry in
  `['dist/loupe/index.js', 'dist/loupe/lite/index.js']` that exists, bundles it alone with esbuild
  (`external: ['react', 'react-dom']`, minify) and gzips it. Each run appends one record to `loupe-weight.runs.jsonl`:
  `{ sha, entry, bytes, gzip, at }`. It prints `1/2 dist/loupe/index.js 123456 B, 34567 B gz` as each entry finishes.

```js
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const ENTRIES = ['dist/loupe/index.js', 'dist/loupe/lite/index.js'];
const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const present = ENTRIES.filter((e) => existsSync(e));
let i = 0;
for (const entry of present) {
  const out = await build({ entryPoints: [entry], bundle: true, minify: true, write: false, format: 'esm',
    external: ['react', 'react-dom', 'react/jsx-runtime'], logLevel: 'silent' });
  const code = out.outputFiles[0].contents;
  const rec = { sha, entry, bytes: code.length, gzip: gzipSync(code).length, at: new Date().toISOString() };
  appendFileSync(new URL('./loupe-weight.runs.jsonl', import.meta.url), `${JSON.stringify(rec)}\n`);
  console.log(`${++i}/${present.length} ${entry} ${rec.bytes} B, ${rec.gzip} B gz`);
}
```

- [x] **Step 2: Run it on the branch's base.** `npm run build -w @weasel-js/labkit && node packages/labkit/scripts/loupe-weight.mjs`
  from `packages/labkit`. Record the `loupe/index` figure: it is the "before" for both the full and the lite loupe.
- [x] **Step 3: Commit** `scripts/loupe-weight.mjs` and its first record.

### Task 1: The frame cell and the stack source

**Files:** Create `sources/frameCell.ts`, `sources/stackSource.ts`, `sources/stackSource.test.ts`.

- [x] **Step 1: Write the failing test.** It uses jsdom with a stubbed 2D context, the way `canvasLens.test.ts` does
  (read that file for the stub). It checks that attaching puts one canvas in the slot, sized to the request times
  its DPR; that a scheduled frame calls `drawCanvasLens` with `aim` in the stack's px (reticle minus the stack
  element's layout box); that `status()` names the reason when the stack has no canvases; and that `detach` removes
  the canvas.

```ts
import { describe, expect, it, vi } from 'vitest';
import * as canvasLens from '../canvasLens';
import { createStackSource } from './stackSource';

const request = { lensId: 'a', reticle: { x: 130, y: 70 }, factor: 4, size: { width: 80, height: 60 }, conditions: null, dpr: 2 };

function surfaceAt(left: number, top: number) {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => ({ left, top, width: 200, height: 100, right: left + 200, bottom: top + 100, x: left, y: top, toJSON() {} });
  Object.defineProperty(element, 'offsetWidth', { value: 200 });
  Object.defineProperty(element, 'offsetHeight', { value: 100 });
  document.body.append(element);
  const canvases = new Map([['ink', document.createElement('canvas')]]);
  return {
    element: { current: element }, size: { width: 200, height: 100, dpr: 2 },
    canvases: { current: canvases }, layers: [{ id: 'ink', visible: true }] as never,
  };
}

describe('createStackSource', () => {
  it('draws the stack through lensCamera with the reticle in the stack’s own px', () => {
    const draw = vi.spyOn(canvasLens, 'drawCanvasLens').mockImplementation(() => {});
    const frames: (() => void)[] = [];
    const surface = surfaceAt(100, 50);
    const source = createStackSource({ onFrame: (r) => frames.push(r), stack: () => ({ surface, view: { zoom: 1, pan: { x: 0, y: 0 } }, frame: undefined as never }), mode: 'vector' });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request);
    const canvas = slot.querySelector('canvas');
    expect(canvas?.width).toBe(160);
    frames.shift()?.();
    expect(draw.mock.calls[0][1]).toMatchObject({ aim: { x: 30, y: 20 }, factor: 4, mode: 'vector', dpr: 2 });
    handle.detach();
    expect(slot.querySelector('canvas')).toBeNull();
  });

  it('says why when there is no stack', () => {
    const source = createStackSource({ onFrame: () => {}, stack: () => null, mode: 'vector' });
    expect(source.status()).toBe('no canvas stack here');
  });
});
```

- [x] **Step 2: Run it.** `npx vitest run --project=labkit packages/labkit/src/loupe/sources/stackSource.test.ts --maxWorkers=1`.
  Expected: FAIL, cannot resolve `./stackSource`.
- [x] **Step 3: Write `frameCell.ts`.**

```ts
import type { LensSourceHandle, LensSourceRequest } from '../lens/lensSource';

/** One lens slot's canvas, redrawn by `paint` on the next visible frame after each request, and on every frame while
 *  `continuous` says so. */
export function attachFrameCell<C>(
  slot: HTMLElement,
  first: LensSourceRequest<C>,
  onFrame: (run: () => void) => void,
  paint: (ctx: CanvasRenderingContext2D, request: LensSourceRequest<C>) => void,
  continuous: () => boolean,
): LensSourceHandle<C> {
  const canvas = slot.ownerDocument.createElement('canvas');
  canvas.className = 'lk-loupe__canvas';
  slot.append(canvas);
  let request = first;
  let live = true;
  const size = () => {
    const w = Math.max(1, Math.round(request.size.width * request.dpr));
    const h = Math.max(1, Math.round(request.size.height * request.dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  };
  const run = () => {
    if (!live) return;
    const ctx = canvas.getContext('2d');
    if (ctx) paint(ctx, request);
    if (continuous()) onFrame(run);
  };
  size();
  onFrame(run);
  return {
    update(next) {
      request = next;
      size();
      onFrame(run);
    },
    detach() {
      live = false;
      canvas.remove();
    },
  };
}
```

- [x] **Step 4: Write `stackSource.ts`.**

```ts
import { layoutBoxOf } from '@weasel-js/core';
import type { CanvasStackContextValue } from '../../canvas/CanvasStackContext';
import { drawCanvasLens } from '../canvasLens';
import type { LensSource } from '../lens/lensSource';
import { attachFrameCell } from './frameCell';

export interface StackSourceOptions {
  onFrame: (run: () => void) => void;
  /** The stack, read live: a stack can mount, resize or re-layer while a lens is up. */
  stack: () => CanvasStackContextValue | null;
  /** `vector` re-runs the layers through `lensCamera`; `pixel` enlarges what the stack presented. */
  mode: 'vector' | 'pixel';
}

const NO_STACK = 'no canvas stack here';

/** A `<CanvasStack>` as a lens source: `live` re-renders its layers sharp at any factor, `pixels` enlarges its pixels. */
export function createStackSource<C>({ onFrame, stack, mode }: StackSourceOptions): LensSource<C> {
  const listeners = new Set<() => void>();
  return {
    kind: mode === 'vector' ? 'live' : 'pixels',
    produces: mode === 'vector' ? 'dom' : 'pixels',
    label: (r) => (mode === 'vector' ? 'Live' : `Pixels ${r.dpr}×`),
    status: () => (stack()?.surface?.canvases.current ? true : NO_STACK),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    attach(slot, request) {
      return attachFrameCell(slot, request, onFrame, (ctx, r) => {
        const s = stack();
        const surface = s?.surface;
        const el = surface?.element.current;
        const canvases = surface?.canvases.current;
        if (!s || !surface || !el || !canvases) return;
        const box = layoutBoxOf(el);
        const aim = { x: (r.reticle.x - box.left) / box.scale.x, y: (r.reticle.y - box.top) / box.scale.y };
        drawCanvasLens(ctx, {
          aim, factor: r.factor, diameter: r.size, dpr: r.dpr, mode,
          outer: s.view, outerFrame: s.frame, worldSpec: surface.worldSpec,
          layers: surface.layers, canvases,
        });
      }, () => true);
    },
  };
}
```

  The `pixels` kind also needs `capture` (Difference and the pixel grid read it). Add it as Task 3's `captureRect`
  helper over `lensSourceRect` once that exists, and give it its own test case there.

- [x] **Step 5: Run the test.** Same command. Expected: PASS.
- [x] **Step 6: Commit** the three files: `git commit -- <paths> -m "add a lens source that re-renders a canvas stack"`.

### Task 2: The scene source

**Files:** Create `sources/sceneSource.ts`, `sources/sceneSource.test.ts`. Move `SceneViewSource` out of
`SceneLoupe.tsx` into `sources/sceneSource.ts` and re-export it from `loupe/index.ts`.

- [x] **Step 1: Failing test.** Attaching mounts a canvas. The `View` it renders with centers the reticle's world
  point (`screenToWorld` through the outer view) at `factor × outer.zoom`, the way `SceneLoupe` computes `inner`.
  Assert on the `View` passed to a stubbed renderer, not on pixels.
- [x] **Step 2: Run it.** `npx vitest run --project=labkit packages/labkit/src/loupe/sources/sceneSource.test.ts --maxWorkers=1`.
  Expected: FAIL.
- [x] **Step 3: Implement.** `SceneViewCanvas` is a React component, so it can't be attached as plain DOM. Build the
  scene source on Task 4's portal mechanism: `createSceneSource(spec)` returns
  `createRenderSource({ render: (camera) => <SceneViewCanvas … view={inner} /> })`, where `inner` comes from
  `loupeInnerView` exactly as `SceneLoupe.tsx` lines 40–43 compute it today. Do Task 4 first if you're working in
  order. The source then runs inside the host's React tree with its contexts intact.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.**

### Task 3: The pixel source, and capture

**Files:** Create `sources/pixelSource.ts`, `sources/pixelSource.test.ts`. Modify `sources/stackSource.ts` to add
`capture` to the `pixels` kind.

- [x] **Step 1: Failing tests.**
  - `createPixelSource({ source, host, onFrame })` attaches a canvas and paints it with `drawSourceLens`.
  - `aim` is the reticle in `host`'s px.
  - It calls `retain()` on the resolved `CanvasSource` while at least one cell is attached, and releases it once the
    last one detaches.
  - `capture(request)` resolves a bitmap of `lensSourceRect(aim, factor, size, dpr)` from `CanvasSource.capture()`,
    or `{ reason }` with no frame.
  - Run `SourceLoupe.browser.test.tsx`'s WebGL case against the source instead, by moving that file to
    `sources/pixelSource.browser.test.tsx`.
- [x] **Step 2: Run** `npx vitest run --project=labkit packages/labkit/src/loupe/sources/pixelSource.test.ts --maxWorkers=1`.
  Expected: FAIL.
- [x] **Step 3: Implement** on `attachFrameCell` with `continuous: () => true`. Retain and release work the way
  `holdIn` in `SourceLoupe.tsx` does them, but counted per cell. `capture` crops with `createImageBitmap(frame, sx,
  sy, sw, sh)` and closes the previous bitmap per lens side, per the `LensCapture` contract in `lens/lensSource.ts`.
- [x] **Step 4: Run.** Expected: PASS. The browser file goes to the fleet with the branch's run, not locally.
- [x] **Step 5: Commit.**

### Task 4: The render source

**Files:** Create `sources/renderSource.tsx`, `sources/renderSource.test.tsx`.

- [x] **Step 1: Failing test.**
  - Render `<RenderSourcePortals source={s} />` inside a context provider, and attach a slot.
  - The slot holds `render(camera)`'s output, and that output reads the provider's value, so contexts carry through.
  - `update` with a new factor re-renders with the camera DOM loupes use today: `lensCamera` over the host's view,
    as `DomLoupe.tsx` computes it.
  - `detach` unmounts the content.
- [x] **Step 2: Run** `npx vitest run --project=labkit packages/labkit/src/loupe/sources/renderSource.test.tsx --maxWorkers=1`.
  Expected: FAIL.
- [x] **Step 3: Implement.**

```tsx
import { type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { LensSource, LensSourceRequest } from '../lens/lensSource';

export interface RenderSource<C> extends LensSource<C> {
  /** The slots attached now, each with its latest request, for `<RenderSourcePortals>`. */
  cells(): ReadonlyMap<HTMLElement, LensSourceRequest<C>>;
}

export function createRenderSource<C>(content: (request: LensSourceRequest<C>) => ReactNode): RenderSource<C> & {
  content: typeof content;
} {
  const cells = new Map<HTMLElement, LensSourceRequest<C>>();
  const listeners = new Set<() => void>();
  let version = 0;
  const bump = () => {
    version++;
    for (const fn of listeners) fn();
  };
  return {
    kind: 'live',
    produces: 'dom',
    label: () => 'Live',
    status: () => true,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    attach(slot, request) {
      cells.set(slot, request);
      bump();
      return {
        update: (next) => {
          cells.set(slot, next);
          bump();
        },
        detach: () => {
          cells.delete(slot);
          bump();
        },
      };
    },
    cells: () => cells,
    content,
    // Read by useSyncExternalStore below.
    get version() {
      return version;
    },
  } as RenderSource<C> & { content: typeof content };
}

/** Mounted once by a lens host, inside the tree whose contexts the content needs: portals each attached slot's content. */
export function RenderSourcePortals<C>({ source }: { source: ReturnType<typeof createRenderSource<C>> }) {
  useSyncExternalStore(source.subscribe, () => (source as unknown as { version: number }).version);
  return <>{[...source.cells()].map(([slot, r]) => createPortal(source.content(r), slot, r.lensId))}</>;
}
```

  Clean up before committing: give the source an explicit `version()` method instead of the getter cast, and add it
  to `RenderSource`.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.**

### Task 5: Sampling through a source

**Files:** Modify `lens/lensSource.ts` (add `sample?(client: LoupePoint): string | null` to `LensSource`). Create
`sources/sampling.ts` and `sources/sampling.test.ts`. Modify `stackSource.ts` and `pixelSource.ts` to implement
`sample`.

- [x] **Step 1: Failing test.** A stack source's `sample({x, y})` answers the same hex as
  `createSampler(() => stackSources(...)).sample` at that point in the stack's px, which is what
  `useLoupeSampling` in `TrialLoupe.tsx` does today. A source with no `sample` answers `null` through `sampleOf`.
- [x] **Step 2: Run** `npx vitest run --project=labkit packages/labkit/src/loupe/sources/sampling.test.ts --maxWorkers=1`.
  Expected: FAIL.
- [x] **Step 3: Implement.** Move `useLoupeSampling`'s sampler construction into each source. `sampleOf(source)`
  returns `(p) => source?.sample?.(p) ?? null`.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.**

### Task 6: Regions and the routed source

**Files:** Create `regions/lensRegions.ts`, `regions/routedSource.ts`, `regions/LensRegion.tsx`, and a test for each.

- [x] **Step 1: Failing tests.**
  - `createLensRegions()`: `register(el, sources)` returns an unregister function, and `subscribe` fires on each
    change.
  - `createRoutedSource(regions, fallback)`:
    - For a request whose reticle lies over a registered element, `attach` hands the slot to that region's source
      of the requested kind.
    - When the reticle moves onto another region, `update` detaches it and re-attaches to the new one.
    - Over no region, it uses `fallback`.
    - Nested regions resolve to the innermost: walk `elementsFromPoint` under `probeUnderLens(slot, 'beneath', …)` as
      `cloneSource`'s `rootAt` does.
  - `label` and `sample` follow the region chosen.
- [x] **Step 2: Run** each with `npx vitest run --project=labkit <file> --maxWorkers=1`. Expected: FAIL.
- [x] **Step 3: Implement.**

```ts
// regions/lensRegions.ts
import type { LensSources } from '../lens/lensSource';

export interface LensRegions<C> {
  register(element: HTMLElement, sources: LensSources<C>): () => void;
  /** The registered element nearest `el`, walking up, and its sources. */
  regionOf(el: Element): { element: HTMLElement; sources: LensSources<C> } | null;
  subscribe(fn: () => void): () => void;
}

export function createLensRegions<C>(): LensRegions<C> {
  const byElement = new Map<HTMLElement, LensSources<C>>();
  const listeners = new Set<() => void>();
  const changed = () => {
    for (const fn of listeners) fn();
  };
  return {
    register(element, sources) {
      byElement.set(element, sources);
      changed();
      return () => {
        if (byElement.get(element) === sources) byElement.delete(element);
        changed();
      };
    },
    regionOf(el) {
      for (let at: Element | null = el; at; at = at.parentElement) {
        const sources = at instanceof HTMLElement ? byElement.get(at) : undefined;
        if (at instanceof HTMLElement && sources) return { element: at, sources };
      }
      return null;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
```

  `routedSource.ts`: one routed source per kind (`createRoutedSource(regions, 'live', fallback)`). Each attached cell
  holds `{ chosen: LensSource, handle }`. On `update` it re-resolves through `regionOf(elementsFromPoint(...))[0]`,
  under `probeUnderLens(slot, 'beneath', …)`. If the chosen source changed, it detaches the old handle and attaches
  the new one. `status()` is `true` when the fallback is available or any region offers this kind.

  `LensRegion.tsx`: `LensRegionsContext`, plus
  `useLensRegion(ref, sources)` (registers while mounted and the context exists). `<LensRegion sceneView? render?
  source? mode?>` wraps its children in a `.lk-lens-region` box. It builds the matching sources from Tasks 2–4,
  mounts `<RenderSourcePortals>` for a render or scene source, and registers them. These props are `TrialLoupe`'s
  painter props, carried over unchanged.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.**

### Task 7: CanvasStack registers itself

**Files:** Modify `src/canvas/CanvasStack.tsx`. Test: add a case to `src/canvas/CanvasStack.test.tsx` (or create
`CanvasStack.region.test.tsx` if that file is near 400 lines).

- [x] **Step 1: Failing test.** Inside a `LensRegionsContext` provider, a mounted `<CanvasStack>` registers its
  element with a `live` stack source and a `pixels` stack source. Outside one, it registers nothing.
- [x] **Step 2: Run.** Expected: FAIL. **Step 3: Implement** with `useLensRegion(element, sources)`. The sources are
  made once per stack, with `stack: () => latest stack context value` and `onFrame` from `useFrameSchedule()`.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.**

### Task 8: The lab mounts the overlay, and the toolbar drives it

**Files:** Modify `src/lab/Lab.tsx`, `src/lab/labChromeAll.ts`, `src/loupe/lens/LabLoupe.tsx`,
`src/trial/loupeSwitch.ts`. Tests: `src/lab/Lab.chrome.test.tsx`, `src/trial/Trial.loupe.test.tsx` (rewrite),
`src/loupe/lens/LabLoupe.test.tsx` (create).

- [x] **Step 1: Failing tests.**
  - A `<Lab>` with no `loupe` prop mounts `LOUPE_FULL`'s `lk-loupe`. `loupe={false}` mounts none.
    `loupe={LOUPE_LITE}` mounts the lite loupe, and no module under `src/loupe/lens/` loads (assert with a
    `vi.mock` factory on `./lens/LabLoupe` that throws).
  - The trial toolbar's Loupe toggle shows whenever the lab loupe is mounted. Turning it on adds one Glass lens that
    follows the pointer; turning it off removes it.
  - A lens over a `<CanvasStack>` gets the stack source: assert the routed source picked it. Over plain DOM it gets
    the clone source.
  - The eyedropper picks through `sampleOf(routed)`.
- [x] **Step 2: Run** each file with `--maxWorkers=1`. Expected: FAIL.
- [x] **Step 3: Implement.**
  - `<Lab>` creates `createLensRegions()` once and provides `LensRegionsContext` around the trials. `labChromeAll`
    turns `loupe` (default `LOUPE_FULL`) into one overlay contribution, or none for `false`. A `labLoupe` the caller
    also passed in `labChrome` is dropped with a dev warning, since that preset is already mounted. Add `LoupePreset`
    and `LOUPE_FULL` in `src/loupe/presets.ts`; `LOUPE_LITE` is Task 10's.
  - `LabLoupe` builds `sources = { live: createRoutedSource(regions, 'live', clone), pixels:
    createRoutedSource(regions, 'pixels', null) }`.
  - `loupeSwitch` stops counting mounted `TrialLoupe`s: `mount` is called by `LabLoupe`. Its `on` flag goes to a new
    lens API call, `api.latchGlass(on)`, written in `lens/lensApi.ts` beside the `openGlass` that `QUICK_KEY` uses
    (`lensActionDefs.ts` line 288). The toggle reuses that open path, so it is one undo step, the same as `F2`.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.** Landed 2026-11-30 (280d199f01). `LOUPE_LITE`'s case moved to
  Task 10; a custom preset stands in for it here.

### Task 9: LensOverlay without a lab surface

**Files:** Modify `src/loupe/lens/LensOverlay.tsx`. Test: `src/loupe/lens/LensOverlay.surfaceless.test.tsx`
(create).

- [x] **Step 1: Failing test.** `<LensOverlay>` rendered with no surface provider, with a `container` prop naming an
  element, portals its layer into that element and paints into a `<canvas>` of its own that fills the container.
- [x] **Step 2: Run.** Expected: FAIL (today it returns null: `if (!container) return null`).
- [x] **Step 3: Implement.** Add the prop `container?: HTMLElement | null`. When `useSurfaceOptional()` is null,
  `useLensTile` measures `container` with `useElementSize`. `useSurfaceCanvas('top')` is replaced, through a small
  `useLensCanvasTarget(container)` hook, by an owned `<canvas class="lk-lens-own-canvas">` in the portal. With a
  surface, behavior is unchanged: `LentTopBuffer.browser.test.tsx` must still pass, on the fleet.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.**

### Task 10: The lite loupe

**Files:** Create `src/loupe/lite/LiteLoupe.tsx`, `src/loupe/lite/index.ts`, `src/loupe/lite/LiteLoupe.test.tsx`, and
`src/loupe/lite/noOverlay.test.ts`. Modify `package.json` exports (`"./loupe/lite"`) and `tsup.config.ts`
(`'loupe/lite/index': 'src/loupe/lite/index.ts'`). Move `useLoupe.ts`, `hostLoupe.ts`, `LoupeGestures.tsx`,
`LoupeBubble.tsx`, `types.ts`, `useLensReport.ts`, `useLensDamage.ts` and `useFollowed.ts` under `lite/`, with their
tests.

- [x] **Step 1: Failing tests.**
  - `<LiteLoupe source={pixelSource} hostRef={ref} enabled />`: hovering the host shows a bubble whose slot holds
    the source's canvas.
  - With `place` returning a center outside the host, the bubble's box lies outside the host. It portals to
    `document.body`, or into the lab body when one is around it, so nothing clips it.
  - Hold-to-peek (`peekKey`) and the eyedropper still work, per the cases in today's `useLoupe.test.tsx` and
    `LoupeGestures.test.tsx`, which move here.
  - `noOverlay.test.ts` walks the import graph of `src/loupe/lite/index.ts` with `scripts/lib/module-links.mjs`, if
    present on main; otherwise a regex walk of relative imports. It fails if any module under `src/loupe/lens/`, or
    `@weasel-js/core`'s `SceneCanvas`, is reached.
- [x] **Step 2: Run** each with `--maxWorkers=1`. Expected: FAIL.
- [x] **Step 3: Implement.**
  - `LiteLoupe` is `TrialLoupe` with `LoupePainter` replaced by one slot element. A `useEffect` attaches the given
    `source` (a `LensSource`, from `createPixelSource`, `createStackSource`, or the region under the pointer when
    `source` is omitted and a `LensRegionsContext` exists), and `update`s it with
    `{ reticle: lens.shows in client px, factor, size: box, dpr }`.
  - `LoupeBubble` renders through `createPortal` into the portal target above, positioned in client px.
  - `LOUPE_LITE` (in `lite/index.ts`) is the lab preset: it mounts one `<LiteLoupe>` over the lab body, reading the
    regions, driven by the trial toolbar's Loupe and Eyedropper toggles. Outside a lab, `<LiteLoupe>` mounts directly.
- [x] **Step 4: Run.** Expected: PASS. **Step 5: Commit.** Landed 2026-11-30 (232542808f moves, e6673bf68d the
  loupe). The core barrel was reached through the lite modules, `HostActions` and `CameraInput`; `CameraContext` and
  `CameraScope` moved to `canvas/cameraScope.tsx` so it is not.

### Task 11: Delete the old painters

**Files:** Delete `TrialLoupe.tsx`, `LoupePainter.tsx`, `CanvasLoupe.tsx`, `DomLoupe.tsx`, `SceneLoupe.tsx` and
`SourceLoupe.tsx`, and their tests once each case lives on a source (`TrialLoupe.browser.test.tsx`,
`TrialLoupe.pointer.browser.test.tsx`, `TrialLoupe.sampling.test.tsx`, `SourceLoupe.browser.test.tsx`,
`SourceLoupe.density.test.tsx`, `LoupePainter.test.tsx`). Modify `src/loupe/index.ts`, `src/trial/index.ts` and
`src/chrome/types.ts`.

- [x] **Step 1:** For each deleted test, list its cases and point each one to the test that now covers it. Port any
  case without a new home before deleting. Put the mapping in the commit body.
  - Carried from Task 8's review (2026-11-30). A `<TrialLoupe>` inside a default `<Lab>` gets two magnifiers from one
    toggle: the lab-wide `on` raises every trial's `TrialLoupe` beside the lab's latched lens, and the camera's
    dropper `loupe.pick` shadows `TrialLoupe`'s own pick. `apps/site/demos/LabLoupeDemo.tsx` hits it. Deleting
    `TrialLoupe` here, with the trial switch's `mount` forwarding in `trial/loupeSwitch.ts`, and Task 12's demo
    rewrite resolve it; check the demo once both land.
  - Port the cases Task 8 dropped from `trial/Trial.loupe.test.tsx` onto the lab loupe. From "a lens the instrument
    mounts": the toggle, the lens over a canvas stack, a DOM instrument re-rendered at the lens's factor, `enabled`
    raising a lens without the toggle, and the toggle putting the lens away. From "the loupe and the trial camera
    share one dispatcher": the camera zooming on the wheel while no lens is up is restored already; the wheel going
    to the lens while one is up is not, since `LensOverlay` passes every wheel over a lens through to what lies
    beneath (`useWheelPassThrough`) and binds none itself. Ruled 2026-11-30 (my call, from that existing design): the
    lab's lens keeps passing the wheel through, so that case is retired, not ported. The changeset says so.
- [x] **Step 2:** Delete the files and fix the exports. `npm run typecheck:packages -- @weasel-js/labkit` and
  `npm run typecheck` must pass.
- [x] **Step 3:** `git grep -n "TrialLoupe\|LoupePainter\|CanvasLoupe\|DomLoupe\|SceneLoupe\|SourceLoupe" -- packages apps ':!**/CHANGELOG.md'`
  prints nothing.
- [x] **Step 4: Commit.** Landed 2026-11-30 (6c8dd3985a), with Task 12's Step 1; the case mapping is in that commit's body.

### Task 12: Consumers

**Files:** Modify `apps/site/demos/LabLoupeDemo.tsx`, and `apps/site/registry.ts` if the blurb names
`TrialLoupe`. Outside the repo: `~/src/agnew/apps/lab/src/ArtLoupe.tsx` and `~/src/transom/src/lightbox/Loupe.tsx`,
each committed in its own repo.

- [x] **Step 1:** Rewrite the demo on the default lab loupe, with a `<LensRegion source={canvas}>` around its canvas.
  Keep it terse.
- [ ] **Step 2:** agnew becomes `<LensRegion source={source}>` around its canvas inside a `<Lab>` if it has one, else
  `<LiteLoupe>`. transom's lightbox becomes `<LiteLoupe source={createPixelSource(...)}>`: it is not a lab. Run each
  against this checkout and typecheck each.
- [ ] **Step 3: Commit** each repo's change by path.

### Task 12b: Stories

labkit has no loupe stories today. Each kit component gets a stories file titled for it (`labkit/<Area>/<Name>`, as
`packages/labkit/src/canvas/CanvasStack.stories.tsx` does), and `npm run check:forge-titles` holds the titles.
Stories show; the checks stay in `*.browser.test.tsx` files, never in a story `play`.

**Files:** Create `packages/labkit/src/loupe/lens/LensOverlay.stories.tsx` (`labkit/Loupe/LensOverlay`),
`packages/labkit/src/loupe/regions/LensRegion.stories.tsx` (`labkit/Loupe/LensRegion`) and
`packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx` (`labkit/Loupe/LiteLoupe`).

- [ ] **Step 1: `LensOverlay` stories.** Each is one small `<Lab>` with one point:
  - the default loupe over a `<CanvasStack>`, sharp at 8×
  - over plain DOM, through the clone source
  - over a WebGL canvas made without `preserveDrawingBuffer`
  - two lenses parked and compared
  - `loupe={false}`
  - a lens host with no lab surface, through `container`
- [ ] **Step 2: `LensRegion` stories.** One per source kind (`sceneView`, `render`, `source`, and `mode: 'pixel'`
  beside the stack's vector), each showing that the lens over that region uses it.
- [ ] **Step 3: `LiteLoupe` stories.**
  - `LOUPE_LITE` as a lab's preset
  - `<LiteLoupe>` outside any lab, on a raw canvas
  - `place` putting the bubble outside its host
  - `hollow` with the host drawing into the box `onLens` reports
  - hold-to-peek, and the eyedropper
- [ ] **Step 4:** Run `npm run check:forge-titles`. Open each story through `emilia up dev:forge` from this
  worktree, in the shared headless Chrome. Post a screenshot of each to the wall (zone `weasel`), and add a "Not seen
  in a browser" line for what only a person's eye can judge.
- [ ] **Step 5: Commit.**

### Task 13: Docs, changesets, numbers, and TODO

**Files:** Modify `packages/labkit/src/loupe/AGENTS.md` (rewrite "Which painter" as "Sources and regions", add a
"Lite" section), `packages/labkit/README.md`, `packages/labkit/docs/guides/2-agents.md`. Create changesets per
`docs/releasing.md` ("Writing a changeset"), one per change:
- (major) `TrialLoupe` and the painter components are removed, with their replacements named.
- (minor) the lens sources and `<LensRegion>`.
- (minor) the lab mounts its loupe by default, with `loupe={false}`.
- (minor) `@weasel-js/labkit/loupe/lite`.
- (minor) `<LensOverlay container>`.

- [ ] **Step 1:** Rerun `node packages/labkit/scripts/loupe-weight.mjs` after building. Put the before and after for
  `loupe/index` and `loupe/lite/index` in the final commit body, marked measured.
- [ ] **Step 2:** `npm run check:changesets`, `npm run check:size`, and eslint (biome inside labkit) on the touched
  files.
- [ ] **Step 3:** Add a "Not seen in a browser" line to `HANDOFF.md`: the default lab loupe over a canvas stack, a
  DOM trial and a WebGL canvas, plus the lite loupe placed outside its host.
- [ ] **Step 4:** Delete this plan. Commit.
- [ ] **Step 5:** `npm run test:fleet` on the branch tip, detached to a branch-named log. Fix every failure locally,
  then report ready for the next batch.
