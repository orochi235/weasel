# Testing traps

Things in jsdom, vitest and perf harnesses that pass every test and are still wrong.

**jsdom cannot catch a layout collapse.** Arc 3 of the labkit pass wrapped the workspace in a
row whose `flex: 1` resolved to nothing inside a block container, so the lab rendered as an empty
page — with all 7903 tests green. Screenshot anything that changes a container's box.

**A jsdom API that exists but has no consequence produces a test that cannot fail.**
`setPointerCapture` is a real function there: it records the call and does nothing else, so
`pointerup` is never retargeted and the element the browser would synthesize `click` on does not
change. `FloatingPanel` captured on pointerdown — which in a browser kills the click on every
non-native child — and the obvious test, that the child's `onClick` fired, passed before the fix
and after it. This is what makes watch-it-fail the load-bearing half of TDD rather than a step of
write-it-first: when a test written to fail doesn't, you are asserting the emulation. Assert a
proxy on this side of the boundary instead — here, that nothing called `setPointerCapture` — and
say in the test that it is a proxy. A stand-in that drops *cost* rather than behavior does the
same to an efficiency claim: a fake client makes "refetches only when its inputs changed" green
against a hook that refetches unconditionally.

**The CSS-module proxy in the `weasel-ui` vitest project answers to any key.** `s.thisNeverExisted`
comes back as `_thisNeverExisted_<filehash>`, so asserting a class proves only that the component
asked for that key — never that a rule defines it, and a class whose rule was deleted still reads
as present. The hash is per stylesheet, so an assertion can still tell *which* module a class came
from; to know a rule survives, read the stylesheet or check it in a browser.

**`fsModuleCache` keys a module by its own content alone.** A transform whose output depends on
another file goes stale when only that file changes, on every fleet node, whose cache persists. CSS
is covered: `scripts/vitest-css-cache-key.ts` adds the sheets a CSS file reaches by `@import` and
`composes … from` to its key, and every project that sets its own `plugins` has to list it. A new
transform that reads another real file needs the same, through `configureVitest`'s
`defineCacheKeyGenerator`. A virtual module is keyed by what its `load` returns, so it is safe.

**Every jsdom test file runs in its own realm (`pool: 'vmForks'`).** Its `Object`,
`Set`, `RegExp` and `Uint8Array` are not Node's, and `structuredClone` hands back Node's,
so an `instanceof` or `=== Object.prototype` check fails on a clone and `toEqual(new
Set(…))` reports two identical values as different. Use `isPlainObject` from `@weasel-js/registry`, or
check the tag with `Object.prototype.toString`. Node globals no longer leak in either — a
browser API jsdom lacks goes in `vitest.setup.ts`. A test that starts a real vite server
belongs in `forge-node`, on the threads pool: rolldown's native binding rejects a foreign
`RegExp`.

**A test file that passes alone and fails in a full run is measuring load, not your
change.** Bisecting with the file in isolation at one end and the whole suite at the
other produced a clean, entirely false "both parents green, merge red" — the two ends
were different experiments. Use one probe across the whole range.

**A browser test file that loads no tests, beside `weasel-request … net::ERR_NETWORK_CHANGED`
lines, lost its imports to the node's network and not to the change under test.** Chromium on
macOS drops every request in flight when the network changes, those to vite on localhost included;
headless Chromium has no switch to ignore it, and vitest never runs a file's import again. On studio
on 2026-10-28, 66 ms after configd logged `IPMonitor] network changed`, 376 module requests failed and one
file loaded no tests (measured). `scripts/vitest-overlap.mjs` runs such files once more when the run logged
`ERR_NETWORK_CHANGED` (`scripts/lib/load-reruns.mjs`), and their second run's verdict stands in for the first
where nothing else failed (ruled 2026-11-07).

**`net::ERR_CACHE_WRITE_FAILURE`, or a worker's `error` with an undefined message, is two workers sharing a cache
entry Chromium could not finish.** Two workers starting at once on one cacheable module share its entry, and when the
write fails, one of them never loads. The in-memory cache takes entries up to 6.25 MiB, but memory pressure shrinks it
and a 1 MiB chunk has failed, so it shows on a loaded node and never alone (measured 2026-12-27; CDP's
`Memory.simulatePressureNotification` at `critical` reproduces it). `scripts/vitest-browser-cache.ts` sends a worker's
modules `no-store` in both browser projects; a server a test starts for itself needs the same.

**What a timeout does depends on what runs vitest.** Under `scripts/vitest-overlap.mjs` (`npm run test:fleet`,
`npm test`, `npm run test:browser`), which sets `WEASEL_RERUNS=1`, it is contained and its file is run again, as the next three
entries say. In a vitest called directly (CI, skulkr's verifies, `npx vitest run`, the other `test:*` scripts) nothing
would run the file again, so the test is retried once in its worker, nothing is contained, a pass is reported as
`passed on retry`, and more than ten timeouts fail the run at its end with 1. `onTimeout` in
`scripts/vitest-timeout-retries.ts` decides, and `vitest.config.ts` asks it once.

**A timeout fails more than its own test, so its file runs again whole.** The tests behind the stuck
one fail by containment (below). `scripts/vitest-overlap.mjs` reruns each file where a test or a hook timed out,
with one worker, and takes that verdict where nothing outside those files failed. The run's count of tests waits for it,
since onto fails a job that counted a failure even when it exits 0. Each file that passes alone prints
`weasel: load-failure <file> > <test name>` for each test that failed for itself the first time, not by containment, or
`weasel: load-failure <file>` where none did, as when a `beforeAll` timed out. It does so even where the run stays red
for something else. `npm run test:fleet` records these lines, and
`npm run load-failures` lists the tests that keep printing them (`docs/fleet.md`).

**A timed-out test fails the rest of its file at once, and its leftover body stops at its next wait.**
`scripts/vitest-timeout-contain.setup.ts`, in every project's `setupFiles` under the launcher, fails each later test in a file where a
test, or a `describe`'s `beforeAll` or `afterAll`, timed out, before its own hooks run, with one error:
`weasel: contained: an earlier test in this file timed out (<its full name>)`. It wraps Testing Library's
`asyncWrapper` and `eventWrapper` to throw the same error, so the body vitest left running stops at its next
`findBy*`, `waitFor`, `fireEvent`, or user-event call instead of acting in a test it was never part of. A timed-out
file then shows one timeout and its contained tests, rather than a dozen failures each reading like a bug of its
own, and the rerun above decides it. No project retries a timeout in its worker there (`retry: 0`): a retry runs beside
its own attempt's leftover body. A test given a `retry` of its own is contained by its first timeout too, so its retry
fails at once. A contained test carries no timeout error, so it counts toward neither the run's
timeout budget (`scripts/vitest-timeout-retries.ts`) nor a rerun of its own. A test marked `fails` that times out
contains nothing, and a test already running beside the one that timed out (`it.concurrent`, as the gate's checks are)
is not contained. A leftover body that drives the page through `vitest/browser` rather than Testing Library is not
stopped, though the tests after it are still contained. Containment ends with its file, and `forge-stories` runs its
files in one page (`isolate: false`), so a leftover body there can go on into the next file, where nothing stops it.

**More than ten tests timing out stops the run at once, as too loaded to trust.** The eleventh cancels its vitest
process, which prints `weasel: too-loaded: …` and exits 75 (`scripts/vitest-timeout-retries.ts`).
`scripts/vitest-overlap.mjs` then stops the process beside it and reruns nothing, and `npm run test:fleet` places the
whole run again, once (`docs/fleet.md`).

**Run vitest with `--reporter=default` to see a passing test's console output.** The
reporter vitest picks on its own when an agent runs it drops stderr from passing tests, so
React's "not wrapped in act(...)" warnings looked like they only happened in CI. They
reproduce locally once the reporter prints them.

**A windease store notifies its subscribers on a microtask, so a sync `act` ends before
they re-render.** That covers every lab: `Workspace` and `Split` register nodes while they
mount, and every `addTrial`, `rerender` or mark added does the same. Mount through
`renderSettled` (`@weasel-js/react/testing/renderSettled`), and make a store-changing
`act` async, so the notify lands inside it.

**An async `act` never returns while a tree re-renders every frame faster than it can render.**
React's async `act` keeps flushing until a turn of the event loop finds no update queued; a playing
clock's transport queues one per frame, and on a loaded node, where a render outlasts a frame, there
is one every turn. labkit's lab tests stalled for their whole 20 s timeout this way on the fleet and
passed in milliseconds alone (2026-10-29). `actSettled` (`@weasel-js/react/testing/renderSettled`),
which `renderSettled` uses, holds animation frames from when its function settles until it returns; use
it for an async `act` that starts or runs during playback. Frames still run while the function does, so it can
await one.

**A canvas learns that its host resized from a `ResizeObserver`, so a fixed wait can press against the old
fit.** The observer reports only at the next frame's rendering step, after that frame's `requestAnimationFrame`
callbacks, and a long first frame holds it back past any timeout. In WeaselChart the host shrinks when the
toolbar's palette fills in, about 170 ms into a mount on a loaded node; `labelDrag.browser.test.tsx` pressed 18 px
off its label until 2026-10-31. Wait for the canvas's box to match its host's (chart's `canvasSettled`), then for
two frames.

**`useScene` builds its scene once into a ref and never rebuilds it.** Editing a demo's
`initial` nodes and saving leaves the previous scene live under HMR, so the canvas paints
the old data with no error and no warning. A hard reload is the only way to trust a
before/after taken in the browser.

**A perf loop driven by hover events measures vsync.** A hover that changes no state does
not dirty the surface, so the loop reports zero uploads as though the caches had absorbed
the work, and a cache that does nothing scores the same as one that works. Count draw
calls alongside whatever else the loop counts.

**A timed-out test keeps running, and a retry gets its aborted `signal`.** vitest 5.0.2 moves on at
the timeout without stopping the test body, so whatever it still posts reaches the next test's
mounts: in `Lab.messages.test.tsx` that read as a play rate of 0 and one state report too many
(2026-10-27). A test given a `retry` of its own is handed the attempt's already-aborted `context.signal`, so guarding
on it fails every retry at once; guard on a per-test fixture that ends with the attempt instead: labkit's
`live` (`packages/labkit/src/testing/liveTest.ts`), which also logs the stack of each step a failed
test was still waiting on.

**A timed-out body inside an async `act` breaks React for the rest of its file.** Two async `act` calls that end
out of order leave React's act depth one too high ("You seem to have overlapping act() calls"); from then on no
`act` is outermost, nothing flushes its queue, and every render stays an empty `<div />`. Interleaved `waitFor`s
likewise leave `IS_REACT_ACT_ENVIRONMENT` false, which RTL sets only once per file. In `CssVarsPanel.test.tsx` one
timeout failed the 17 tests after it in every full run on 2026-12-26. `scripts/vitest-act-guard.setup.ts`, first in
every jsdom project's `setupFiles`, now rules this out: each test runs under a store its body inherits, and once a
timed-out test's hooks are done its body may not start or resume an `act` or a `waitFor`. The guard waits up to
15 s for the ones in flight, restores `IS_REACT_ACT_ENVIRONMENT`, and checks React's act depth is back at 0. A body
that won't stop, or a depth left above 0, fails that test, and every later `act` in the file throws naming it,
rather than the file failing on empty renders. It patches React's CommonJS `act` before anything imports React,
so it has to stay first.

**Headless Chromium runs with the GPU off unless launched with `--enable-gpu`, and a WebGPU canvas
there takes every tab down.** Playwright's `chromium` is the headless shell. On a fleet Mac it draws
WebGL on SwiftShader (`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device …))`) and hands WebGPU a
`google/swiftshader` adapter, so a pixel read measures SwiftShader's rasterizer, which snaps vertices
to 1/16 px and clips geometry to the viewport for real. Its software compositing also cannot present a
WebGPU canvas, in the document or not, in any format: every frame logs `CopyTextureForBrowser` into
`[Invalid Texture]`, and closing the context fails `kDissociateMailboxForPresent` on stderr. After that
the page has no GPU: `requestAdapter()` and `getContext('webgl2')` return null, and an attached canvas
dies on its first frame with "A valid external Instance reference no longer exists". Every tab shares
one Chromium, so the files running beside it fail too (teitou, 2026-11-06).

`--enable-gpu` puts both APIs on the node: WebGL on `ANGLE Metal Renderer: Apple M5 Max`, WebGPU on
`apple/metal-3`, one rasterizer for both. An attached canvas then presents 60 frames clean, opaque or
premultiplied, rgba8unorm or bgra8unorm, configured once or every frame. `--use-angle=metal` and full
Chromium's headless (`channel: 'chromium'`) do the same, and `--use-webgpu-adapter=swiftshader` beside
`--enable-gpu` presents clean too: the fault is the compositing, not the adapter (teitou, 2026-11-06).
So the whole browser project launches with `--enable-gpu`, as the visual suite does, both taking their
flags from `scripts/chromium-gpu-args.ts` (2026-11-07); `rasterizer.browser.test.ts` fails a launch that
fell back to SwiftShader on a Mac. Every WebGPU browser file runs in the `browser (webgpu)` instance, a
Chromium of its own, so a device lost there takes no other file's tabs; a new one goes in `WEBGPU_TESTS`
in `vitest.config.ts`. On GitHub's GPU-less ubuntu-22.04 runner
neither `--enable-gpu` alone nor `channel: 'chromium'` keeps the device: of ten launches probed, only
`--enable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader --use-vulkan=swiftshader
--use-webgpu-adapter=swiftshader` (beside `--enable-unsafe-webgpu --enable-features=Vulkan`) presented 40
frames with the device alive, and it is what the visual suite's WebGPU job launches (2026-11-07). There a 2D
`drawImage` of a WebGPU canvas already shown comes out transparent, while `toDataURL` holds the shown frame
and a `drawImage` in the task that drew it holds that frame; the visual specs read through `toDataURL`. Print
`WEBGL_debug_renderer_info`'s `UNMASKED_RENDERER_WEBGL` and `adapter.info` before trusting a claim
about what a GPU does.

**`WEASEL_SOFTWARE_GL=1` launches the `browser` project and the visual suite on SwiftShader on any machine**, which
is how to reproduce a pixel failure only GitHub shows. On 2026-12-18 it reproduced two that no fleet GPU had: a
tile left transparent by a repeated multisample resolve, and seams four levels apart.

**A vm worker that lives a whole run can segfault V8.** On teitou, fleet runs died from a worker SIGSEGV (a jump
to address 0 under `PromiseConstructor` during another worker's full GC) until `vmMemoryLimit: '1gb'` made vitest
replace each vm worker about once a run (2026-10-22); vitest's default limit never recycles one, since it reads
`heapUsed` without a GC. Nothing leaks (a worker over 319 files held a flat ~200 MB), so the
limit only made the crash rarer: teitou crashed under it twelve times from 2026-12-23 to 2026-12-30. The cause is a V8 bug
in any process with more than 2^23 (8.4 million) JS dispatch handles, about one per closure site per realm, and
`vmThreads` keeps every worker's in one table. The jsdom projects moved to `vmForks`, a table per worker, on 2026-12-30
(`docs/TODO.md`, "Node crashes in a vm worker"). Under `vmThreads` the process
dies with no summary and no failed test. `scripts/vitest-overlap.mjs` prints `weasel: vitest-crashed: SIGSEGV in <part>` and
exits 70, and `npm run test:fleet` places the run again, once; a second crash is its exit status (`docs/fleet.md`). A
vitest called directly just dies. A `vmForks` worker that dies takes only itself: vitest reports `Worker exited unexpectedly`
and the run is red, not 70.

**jsdom keeps every Document a `DOMParser` makes, though not a tree taken out of it.** A deep run of svg's
exporter properties died on teitou at the 4 GB heap limit ("ineffective mark-compacts", 2026-11-10). Measured
there with a forced GC: 6,000 parses of those documents held 740 MB more than before, about 120 KB each, and the
same parses each followed by `doc.documentElement.remove()` held 30 MB. `parseSvg` removes its tree when it is
done for this reason; a test parsing thousands of documents itself does the same. The cause inside jsdom was not
hunted.

**A test server on `localhost` can refuse its own fetch under load.** `listen(0, 'localhost')` binds one family
(`::1` on macOS), and Node's fetch tries `::1` and then `127.0.0.1`, giving each attempt 250 ms. On a busy fleet node
the first attempt timed out and the second was refused, so forge's `watchRecovery.test.ts` failed with `fetch failed`
(2026-12-15). Listen on `127.0.0.1` and fetch that address.
