# Benchmarks

Every benchmark in the repo lives here. They exist so a change can be shown to
have made something faster or slower, instead of argued about from the shape of
the code. This page is for anyone running one, reading one's output, or adding
one.

| What | Files | Run |
|---|---|---|
| Renderer and demo specs under real GL, in headless Chromium | `*.spec.ts` | `npm run test:perf` (all), `npm run test:perf -- draw-loop` (one) |
| Node scripts that drive headless Chromium themselves | `audio-voice-chain.mjs` | `node tests/perf/audio-voice-chain.mjs [--rounds 5] [--base <ref>] [--out <path>]` |
| Cold dev-server startup of `apps/draw` | `draw-cold-start.mjs` | `node tests/perf/draw-cold-start.mjs [--rounds 3] [--port 4791] [--out <path>]` |
| Microbenchmarks of pure-JS hot paths, under vitest's `bench` mode | `bench/*.bench.ts` | `npm run perf:bench`, or `npm run perf:bench -- tests/perf/bench/tessellate.bench.ts` |

**Nothing here gates CI.** `.github/workflows/perf.yml` runs `test:perf`
nightly on a self-hosted machine with a real GPU and keeps the result files as
an artifact; read those as a trend, never as pass/fail on a change.
`.github/workflows/perf-pr.yml` runs everything on a pull request's merge base and on
its head, on that same machine (hud-vs-dom on the HUD alone, to fit the job's time
limit), and posts the rows that moved most and a line per benchmark as a comment; the
whole comparison below is `compare.txt` in its artifact. It cannot fail the checks. Shared
runners are noisy enough that an honest threshold would have to be loose enough
to miss real regressions. The Playwright specs do assert, but only that a measurement
means something — a variant that paints nothing, a sweep that got cheaper as it
grew — never that it is fast enough.

## Results

Every run writes one JSON file. It goes to `--out <path>` where a script takes
one, else `$WEASEL_PERF_OUT`, else `tests/perf/results/`, which is gitignored.
A path ending in `.json` is the file; anything else is a directory, and the file
is named `<benchmark>-<timestamp>.json`. `npm run test:perf` runs several specs
in one go, so point `WEASEL_PERF_OUT` at a directory there. A run whose own
sanity checks fail writes nothing.

Result files are not committed. When a number goes into a commit message or a
doc, quote the machine it came from. The exceptions are the vitest
microbenchmarks' baseline, below, and `recorded/`, which holds the result files
behind a finding this page quotes, so the quote can be checked against them.

The shape is `weasel-perf-result/1`, and `lib/result.ts` is the only thing that
writes it:

```json
{
  "schema": "weasel-perf-result/1",
  "benchmark": "flush-anatomy",
  "git": { "sha": "5067189…", "dirty": false },
  "timestamp": "2026-09-13T21:04:05.123Z",
  "machine": {
    "glRenderer": "ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)",
    "softwareGl": false,
    "browser": "chromium 141.0.7390.37",
    "cpu": "Apple M2 Max",
    "cores": 12,
    "os": "Darwin 25.6.0 arm64",
    "node": "v26.1.0",
    "loadavg": [2.1, 2.4, 2.6]
  },
  "params": { "flushesPerFrame": 512, "runs": 3, "gcAvailable": true },
  "items": [
    {
      "id": "flush",
      "params": { "drops": "— the full flushSolids sequence" },
      "metrics": {
        "perFlush": { "value": 3.87, "unit": "us", "stat": "median of 3 runs", "samples": [3.9, 3.87, 3.85] }
      }
    }
  ]
}
```

- `machine` is the fingerprint. `glRenderer` is the unmasked renderer string
  (null where no GL is involved), and `softwareGl` is true when it names a
  software backend such as SwiftShader — numbers from one say nothing about a
  GPU. `loadavg` is the 1/5/15-minute load when the run started.
- `items[].id` is unique within a run; comparison joins on it.
- Every metric names its `unit` and the `stat` that produced `value`.
  `samples`, where present, are the per-round values behind it.

Knobs every runner honors: `WEASEL_PERF_OUT` (above), `WEASEL_PERF_ROUNDS` to
override a spec's round count, and `WEASEL_PERF_PORT` for the Playwright dev
server (a free port when unset). An occupied port fails suite startup. Some specs take their own —
`PERF_KINDS` in `frame-budget`, `WEASEL_PERF_N`, `WEASEL_PERF_SIZE` and
`WEASEL_PERF_VARIANTS` in `image-quad`, `WEASEL_PERF_SHEET`, `WEASEL_PERF_CELLS`
and `WEASEL_PERF_VARIANTS` in `atlas-wall`, `WEASEL_PERF_VERTS` in `mesh-batch`,
`WEASEL_PERF_LAYERS` and `WEASEL_PERF_CMDS` in `layer-dispatch`
— and record them in `params`.

The name after `npm run test:perf --` is a regular expression over each spec's
absolute path, not its file name. In a checkout whose directory name contains
it — an onto tree called `weasel-layer-dispatch` — it selects every spec. Pass
`perf/<name>.spec.ts` there.

## apps/draw cold start

`draw-cold-start.mjs` wipes vite's dep cache and starts a fresh server for every
round, so each load pays for dependency optimization the way a first `npm run
dev:draw` does. On an Apple M2 Max, 2026-09-28, with the machine heavily loaded
(1-minute load average 251 on 12 cores), medians of 3 rounds:

| Document | FCP (ms) | Requests | Bytes | Atlas requests |
|---|---:|---:|---:|---:|
| starter | 2,220 | 1,135 | 27,955,232 | 2 |
| empty | 2,264 | 1,133 | 27,743,217 | 0 |

The previous measurement, 2026-08-23, was 6,852 ms FCP over 974 requests and
15,684,571 bytes. Two dev-only Vite plugins dominated it, and both have moved
off first paint since: `callbackSourcePlugin` runs only under
`WEASEL_CALLBACK_SOURCE=1`, and `weasel:trait-schemas` runs its ts-morph
extraction on the first `load()` of its virtual module, which only the lazy
registry inspector imports. The bytes have grown 78% since; nothing has
measured why.

The Inter atlas is registered with `registerFont(…, { lazy: true })`, so a
document with no text never fetches it — the `empty` row's 212,015 fewer bytes.

When a bundle looks too big, divide its bytes by its module count first. A
ratio far above normal points at data compiled in as code rather than at
dependency bloat.

## HUD text against a DOM overlay

`hud-vs-dom.spec.ts` asks whether text over the canvas is cheaper drawn by
`@weasel-js/hud` as canvas commands or laid out by the browser in a transparent
DOM layer above it. Text comes in 10-glyph labels, either static or rewritten
every frame, under three cameras: fixed, a zoom-and-pan that moves every label
("moving"), and a pan with no zoom. The overlay is priced four ways:

| Column | What it is |
|---|---|
| HUD | `attachHud`'s own layer, drawn after the scene |
| DOM | plain spans, each moved by its own `transform` |
| React | the same spans rendered by React's production build, one memoized component per label, committed with `flushSync` inside the frame |
| DOM layer | pan only: spans left in place, the whole overlay moved by one `transform` |

Measured on msb-uai (Apple M3 Max, Metal ANGLE, headless Chromium 153) on
2026-10-05, at `4e90f4a86`. The node was idle: its 1-minute load average ran
from 0.9 to 4.8 on 14 cores. Every cell has 6 samples, from three passes that
run each configuration's approaches forward then backward. Figures are thread
busy time from a Chromium trace in ms per frame, median [min–max]. The
background scene alone costs 0.44 on the main thread and 2.65 on all threads.
The result file is `recorded/hud-vs-dom-2026-10-05T02-23-35Z.json`.

Renderer main thread:

| Text | Camera | Glyphs | HUD | DOM | React | DOM layer |
|---|---|---:|---:|---:|---:|---:|
| static | fixed |   100 |  0.57 [ 0.44– 0.75] |  0.42 [ 0.37– 0.47] |  0.42 [ 0.36– 0.57] | — |
| static | fixed | 1,000 |  0.68 [ 0.60– 0.88] |  0.40 [ 0.20– 0.51] |  0.44 [ 0.33– 0.54] | — |
| static | fixed | 2,500 |  1.13 [ 0.65– 1.32] |  0.29 [ 0.19– 0.40] |  0.31 [ 0.23– 0.41] | — |
| static | fixed | 5,000 |  1.38 [ 0.79– 1.53] |  0.33 [ 0.23– 0.44] |  0.34 [ 0.26– 0.37] | — |
| static | moving |   100 |  0.51 [ 0.39– 0.63] |  0.54 [ 0.45– 0.69] |  0.75 [ 0.57– 0.81] | — |
| static | moving | 1,000 |  0.72 [ 0.59– 0.96] |  1.00 [ 0.93– 1.14] |  1.28 [ 1.12– 1.33] | — |
| static | moving | 2,500 |  1.09 [ 0.55– 1.40] |  1.02 [ 0.64– 1.62] |  1.43 [ 1.19– 1.95] | — |
| static | moving | 5,000 |  1.42 [ 0.88– 1.98] |  1.50 [ 1.05– 1.85] |  2.20 [ 1.75– 2.96] | — |
| static | pan |   100 |  0.53 [ 0.19– 0.71] |  0.58 [ 0.50– 0.73] |  0.77 [ 0.31– 0.85] |  0.63 [ 0.46– 0.71] |
| static | pan | 1,000 |  0.84 [ 0.72– 1.04] |  0.94 [ 0.65– 1.07] |  1.08 [ 0.53– 1.30] |  0.73 [ 0.41– 0.77] |
| static | pan | 2,500 |  1.23 [ 0.94– 1.45] |  1.33 [ 0.69– 1.48] |  1.62 [ 0.99– 2.12] |  0.95 [ 0.62– 1.14] |
| static | pan | 5,000 |  1.58 [ 1.09– 1.76] |  1.63 [ 1.48– 1.94] |  2.10 [ 1.95– 2.33] |  0.81 [ 0.62– 1.09] |
| every-frame | fixed |   100 |  0.66 [ 0.54– 0.87] |  0.62 [ 0.34– 0.77] |  0.74 [ 0.39– 1.00] | — |
| every-frame | fixed | 1,000 |  1.93 [ 1.61– 2.14] |  1.69 [ 1.43– 1.99] |  1.85 [ 1.51– 2.25] | — |
| every-frame | fixed | 2,500 |  3.04 [ 2.81– 3.36] |  3.01 [ 2.66– 3.61] |  3.21 [ 2.07– 3.95] | — |
| every-frame | fixed | 5,000 |  6.48 [ 6.27– 7.00] |  5.98 [ 5.35– 6.38] |  6.38 [ 5.99– 7.99] | — |
| every-frame | moving |   100 |  0.68 [ 0.57– 0.73] |  0.93 [ 0.82– 1.14] |  0.97 [ 0.65– 1.13] | — |
| every-frame | moving | 1,000 |  1.98 [ 1.60– 2.12] |  2.10 [ 1.89– 2.35] |  2.28 [ 1.50– 2.50] | — |
| every-frame | moving | 2,500 |  3.10 [ 2.38– 3.66] |  3.42 [ 2.79– 4.05] |  3.79 [ 3.52– 4.38] | — |
| every-frame | moving | 5,000 |  6.73 [ 6.08– 7.12] |  6.70 [ 5.99– 6.91] |  7.17 [ 6.90– 8.13] | — |
| every-frame | pan |   100 |  0.71 [ 0.65– 0.80] |  0.85 [ 0.69– 1.03] |  0.88 [ 0.79– 1.13] |  0.81 [ 0.70– 0.97] |
| every-frame | pan | 1,000 |  2.06 [ 1.40– 2.30] |  1.95 [ 1.34– 2.49] |  2.03 [ 1.86– 2.72] |  2.08 [ 1.36– 2.19] |
| every-frame | pan | 2,500 |  3.30 [ 3.12– 3.52] |  3.55 [ 3.27– 3.70] |  3.93 [ 3.43– 4.21] |  2.42 [ 1.80– 3.22] |
| every-frame | pan | 5,000 |  6.78 [ 4.61– 7.19] |  7.11 [ 6.64– 8.16] |  7.57 [ 7.20– 8.71] |  4.92 [ 4.67– 5.63] |

All threads (renderer main, compositor, raster workers, and GPU process; not
the renderer's worker pool, which "Frame rate" below prices), readout changing
every frame:

| Text | Camera | Glyphs | HUD | DOM | React | DOM layer |
|---|---|---:|---:|---:|---:|---:|
| every-frame | fixed |   100 |  2.63 [ 1.96– 3.58] |  2.74 [ 1.53– 3.69] |  3.01 [ 1.55– 3.91] | — |
| every-frame | fixed | 1,000 |  4.00 [ 3.29– 4.36] |  4.00 [ 3.35– 4.80] |  4.16 [ 3.37– 5.18] | — |
| every-frame | fixed | 2,500 |  4.57 [ 4.19– 5.03] |  5.47 [ 4.78– 6.53] |  5.55 [ 3.64– 6.92] | — |
| every-frame | fixed | 5,000 |  8.59 [ 8.26– 9.43] |  9.45 [ 8.56–10.10] |  9.78 [ 9.17–12.23] | — |
| every-frame | moving |   100 |  2.70 [ 2.32– 3.03] |  3.43 [ 2.92– 4.16] |  3.52 [ 2.37– 3.77] | — |
| every-frame | moving | 1,000 |  4.06 [ 3.12– 4.30] |  4.52 [ 4.08– 5.30] |  4.76 [ 3.21– 5.27] | — |
| every-frame | moving | 2,500 |  4.63 [ 3.48– 5.46] |  5.89 [ 4.82– 6.86] |  6.35 [ 5.84– 7.41] | — |
| every-frame | moving | 5,000 |  9.04 [ 8.16– 9.63] | 10.10 [ 9.13–10.25] | 10.50 [10.16–12.24] | — |
| every-frame | pan |   100 |  2.94 [ 2.53– 3.12] |  3.36 [ 2.89– 3.93] |  3.23 [ 2.92– 3.90] |  3.44 [ 2.90– 3.87] |
| every-frame | pan | 1,000 |  4.22 [ 2.80– 4.81] |  4.23 [ 2.82– 5.58] |  4.18 [ 3.81– 5.78] |  5.11 [ 3.29– 5.41] |
| every-frame | pan | 2,500 |  4.97 [ 4.63– 5.42] |  6.04 [ 5.51– 6.42] |  6.51 [ 5.60– 7.04] |  4.35 [ 3.35– 5.91] |
| every-frame | pan | 5,000 |  9.08 [ 6.17– 9.58] | 10.39 [ 9.78–12.27] | 10.98 [10.44–13.04] |  8.03 [ 7.77– 8.96] |

What the numbers say:

- **At 100 glyphs nothing separates.** Every difference is under 0.3 ms and
  inside the spread.
- **A static label on a fixed camera is free in the DOM, React included.** At
  5,000 glyphs the DOM costs 0.33 against the scene's 0.44, because nothing
  changes and React renders nothing. The HUD costs 1.38, 1.21 of it script:
  the renderer still walks every unchanged text command each frame, about
  0.2 µs per glyph since widget command caching (below).
- **A pure pan wants the DOM layer.** Moving the overlay as one element keeps
  script near 0.2 ms at every size when the text is static, and at 5,000 glyphs it is the
  cheapest approach by a wide margin: 0.81 against 1.58 for the HUD and 1.63
  for per-label DOM with static text, and 4.92 against 6.78 and 7.11 when the
  text changes too. It saves main-thread work only; its compositor time is the
  same as per-label DOM.
- **React costs 0.4–0.7 ms over plain DOM at 5,000 glyphs whenever labels
  change**, and nothing when they don't. Its script roughly doubles (0.49 to
  1.11 with static text on a moving camera). That makes React the costliest
  overlay in every moving cell from 2,500 glyphs up, and puts the HUD ahead of
  it there: 1.42 against 2.20 with static text on a moving camera.
- **A readout that changes every frame ties on the main thread**, HUD against
  plain DOM: from 1,000 glyphs up the ranges overlap under every camera. The
  HUD spends it on script, the DOM on style, layout, and paint.
- **Off the main thread the HUD looked cheaper, by about 1 ms at 2,500 glyphs
  and up**, with the readout changing every frame, until the renderer's worker
  pool was counted (below). The compositor is where the
  ranges separate: from 1,000 glyphs up the HUD's compositor runs 0.20–0.30 ms
  a frame against the DOM's 0.51–0.76, and at 5,000 glyphs the GPU process
  runs 1.85–2.03 against 2.61–2.69. The all-thread totals lean the same way,
  but their ranges overlap except under the pan. The HUD's
  text adds little GPU time: `EXT_disjoint_timer_query_webgl2`
  timed the canvas at 0.35 ms with a 5,000-glyph readout against 0.31 for the
  scene alone.

### Frame rate

Frame intervals come from a separate untraced window of 120 frames, because
tracing stretches frames on its own. Headless Chromium paces frames itself:
the scene alone runs at a median 22 ms, never at 16.7, so read these against
each other, not as a display's frame rate. Every static cell sits between 19
and 29 ms. Every-frame cells, mean rAF interval in ms:

| Text | Camera | Glyphs | HUD | DOM | React | DOM layer |
|---|---|---:|---:|---:|---:|---:|
| every-frame | fixed | 1,000 | 23.0 [21.0–28.4] | 23.5 [22.0–26.5] | 23.8 [19.9–26.5] | — |
| every-frame | fixed | 2,500 | 41.1 [31.2–47.2] | 34.5 [24.2–42.6] | 36.7 [22.7–39.5] | — |
| every-frame | fixed | 5,000 | 71.1 [68.9–71.6] | 43.3 [39.4–49.6] | 58.3 [47.8–62.0] | — |
| every-frame | moving | 1,000 | 21.9 [21.4–27.2] | 23.2 [20.4–27.0] | 31.8 [22.0–35.2] | — |
| every-frame | moving | 2,500 | 37.5 [21.6–44.4] | 36.8 [32.2–43.3] | 39.6 [33.1–44.1] | — |
| every-frame | moving | 5,000 | 71.3 [68.9–76.3] | 61.3 [59.4–70.4] | 65.2 [62.7–69.7] | — |
| every-frame | pan | 1,000 | 23.2 [18.6–26.2] | 26.6 [21.7–29.7] | 33.9 [30.1–38.7] | 22.4 [18.9–24.2] |
| every-frame | pan | 2,500 | 42.0 [36.7–44.7] | 35.3 [33.8–39.5] | 39.6 [26.2–49.9] | 33.1 [20.7–34.7] |
| every-frame | pan | 5,000 | 69.0 [67.9–71.0] | 60.6 [55.9–63.4] | 66.5 [64.0–74.1] | 42.7 [37.7–50.4] |

**At 5,000 glyphs the HUD's readout got the fewest frames**, about 70 ms
apart under every camera with a tight spread, although its traced busy time was
the lowest of the four. Under the pan, the DOM layer got the most.

**That gap does not reproduce.** On 2026-10-17 the 5,000-glyph every-frame rung
on a fixed camera ran at 16.67 ms, HUD and DOM alike, in every window: on teitou
(Apple M5 Max) and on msb-uai at today's tree, on msb-uai at `4e90f4a86` (the
tree above), and on msb-uai after the whole fixed-camera half of the sweep had
run in the same page first. Chromium was 153.0.8010.12 in all of them, as on
2026-10-05. So neither the code nor the cells before it account for the 70 ms;
what was different about msb-uai that night is not known. The result files are
in `recorded/hud-vs-dom-census-2026-10-17/`.

**Counting the renderer's worker pool reverses it.** The thread groups above leave the
pool out; `HVD_CENSUS=1` reports every thread in every process, and the self time of the
pool's events by name. With the readout changing every frame, the HUD keeps the pool 1.9–5.7
ms a frame busy against the DOM's 0.6–1.6, and 78–88% of the HUD's is V8's background garbage
collection (`V8.GC_SCAVENGER_BACKGROUND_SCAVENGE_PARALLEL`, `V8.GC_MC_BACKGROUND_MARKING`);
"What the HUD allocates" below names the garbage. All
threads plus the pool, ms a frame, median [min–max] of 4 samples:

| Node | Camera | Glyphs | HUD | DOM |
|---|---|---:|---:|---:|
| msb-uai | fixed  | 2,500 |  8.16 [ 5.81– 8.60] | 4.81 [4.42–5.10] |
| msb-uai | fixed  | 5,000 | 11.74 [11.54–11.88] | 6.61 [5.34–6.87] |
| msb-uai | moving | 5,000 | 10.52 [ 9.67–11.12] | 6.03 [5.90–6.74] |
| msb-uai | pan    | 5,000 | 10.65 [ 9.28–12.05] | 7.05 [6.17–7.80] |
| keiei   | fixed  | 2,500 |  7.42 [ 7.17– 7.83] | 5.30 [4.98–5.76] |
| keiei   | fixed  | 5,000 | 12.83 [12.48–13.47] | 7.48 [6.92–8.26] |
| keiei   | moving | 5,000 | 12.44 [12.01–13.72] | 8.05 [7.82–8.65] |
| keiei   | pan    | 5,000 | 12.63 [12.18–12.71] | 8.48 [7.97–8.70] |

From 2,500 glyphs up the ranges are apart under every camera on both nodes, React and the
DOM layer sitting with the DOM; at 1,000 they overlap except on msb-uai's fixed camera. So
with the readout changing every frame, the DOM is the cheaper overlay in all-thread time,
and the HUD's lead in the table above comes from what that table leaves out. Measured
on 2026-10-19 at `58e134fe4` plus the census change (the result files name onto's base,
`f01d3e010`, marked dirty), one run of the every-frame half
(1,000 to 5,000 glyphs) on each of msb-uai (Apple M3 Max, 1-minute load 9.5 on 14 cores at
the start) and keiei (Apple M2, load 8.5 on 8 cores), each with no other onto job on the
node; Chromium 153.0.8010.12. Census figures are not comparable with the tables above,
since it traces more categories. The result files are in
`recorded/hud-vs-dom-pool-2026-10-19/`.

### What the HUD allocates

`HVD_ALLOC=1` takes a V8 sampling heap profile of one more window per measurement, short-lived
objects included, prints bytes a frame by function, and keeps each function's bytes per sample
in the result file as `allocSelf <function>`. With a 5,000-glyph readout changing every frame
the HUD allocates 5.3 MB a frame against the DOM's 0.10, nearly all of it under the renderer's
`drawText`, re-laying out every label whose text changed.

A layout keeps its code points in columns (`packages/text/src/layout/caching/layoutColumns.ts`): one
array of numbers and one of references for the whole text, where it used to return a cell and a
placed glyph per code point with every number boxed. A painting keeps each group's quads in one
array of numbers, `LaidOutGroup.quadData`, which the renderer draws from. A line's `cells` and
`glyphs` and a group's `quads` are views built the first time something reads them, and the paint
path never does. Counted from the shapes rather than measured, a 10-glyph label's layout and
painting went from about 17 heap objects a glyph (a cell, a placed glyph, and a quad, and a box for
each of their fractional numbers) to a few arrays for the whole label. Their bytes fell less:

| Function, self KB a frame (median of 4 samples, 5,000 glyphs, fixed camera) | before | after |
|---|---:|---:|
| `placeLine`, which wrote a cell and a placed glyph per code point | 1,040 | 139 |
| `paintRuns`, which wrote a quad object per glyph | 902 | 302 |
| `slice`, the column and quad arrays, 21 numbers a glyph | 0 | 924 |
| `measureRuns`, an entry object per code point, discarded once the layout is placed | 549 | 544 |

**The columns are plain arrays of numbers, not typed arrays.** V8 holds an array that only ever
held fractions as unboxed doubles in one object on its own heap, while a typed array's backing
store is allocated outside it. The typed-array version allocated less on the heap, 4,846 KB a
frame, but every one of its four main-thread samples sat above every sample before it, 4.80–5.05
ms against 3.59–4.46, because a label paid for three such stores a frame. An array starts out
holding integers or nothing and is copied the first time a fraction lands in it, so the columns
are sliced from a template of fractions at their final size (`doubles` in `arrayPool.ts`).

All threads plus the pool, ms a frame, median [min–max] of 4 samples, with the allocation
profile's KB a frame:

| Camera | Glyphs | HUD before | HUD after | HUD before, again | DOM |
|---|---:|---:|---:|---:|---:|
| fixed  | 2,500 |  5.84 [4.98– 7.11], 3,006 | 5.13 [4.49–6.26], 2,666 | 6.19 [4.34– 7.13], 3,015 | 4.47 [4.30–4.51],  74 |
| fixed  | 5,000 |  9.98 [7.33–10.68], 5,981 | 6.61 [6.16–8.19], 5,274 | 7.81 [6.79–10.04], 5,982 | 5.91 [5.45–6.11], 102 |
| moving | 2,500 |  6.20 [5.07– 7.11], 3,055 | 4.87 [3.50–6.16], 2,699 | 5.18 [4.63– 7.18], 3,058 | 4.60 [4.16–4.93], 104 |
| moving | 5,000 |  7.54 [7.32– 8.17], 6,074 | 8.31 [6.32–9.08], 5,355 | 8.77 [6.78–10.08], 6,058 | 7.45 [7.31–7.49], 167 |

Allocation fell 11–12% in every cell. Time did not move by more than the two before runs
disagree with each other, so a gain in time is not shown: the pool's GC at 5,000 glyphs on a
fixed camera was 1.51 ms a frame after against 3.27 and 2.13 before, and on the moving camera
2.23 against 2.28 and 2.64. The DOM is still the cheaper overlay at 5,000 glyphs on a fixed
camera, its range below the HUD's in every run. Measured on msb-uai (Apple M3 Max) on 2026-10-24,
one run of each tree in the order before, after, before again, each with the node to itself
(1-minute load at the start 3.7, 4.1, and 9.2, the last falling from 19 as the job before it
ended); before is `a5a1aff5a`, the after tree is `6b4b28a97`, and the DOM column is the after
run. Those files and the two intermediate runs, with each run's commit and load, are in
`recorded/hud-vs-dom-columns-2026-10-24/`; `recorded/hud-vs-dom-alloc-2026-10-20/` holds the
earlier cuts, which took the HUD from 9.7 MB a frame to 6.0.

A second round of cuts took out every key string the readout built a frame: the layout cache
looks fresh runs up by a hash compared field by field (`cachedLayoutRuns`, 569 KB self before),
the paint cache builds a painting's key only once a second runs array asks for it, `groupFor`
matches a glyph against the groups by field, and drawing a group allocates no texture key, field
scale or color. Lines without a bidi engine share one order per length. KB allocated a frame, and
renderer main thread in ms a frame, median [min–max] of 4 samples:

| Camera | Glyphs | HUD before | HUD after | DOM after |
|---|---:|---:|---:|---:|
| fixed  | 2,500 | 2,287, 2.28 [2.19–2.41] | 1,605, 2.12 [2.02–2.41] |  72, 2.12 [2.08–2.37] |
| fixed  | 5,000 | 4,506, 4.10 [3.62–4.25] | 3,152, 3.76 [3.06–4.05] | 104, 2.80 [2.73–3.28] |
| moving | 2,500 | 2,308, 2.35 [2.11–2.58] | 1,637, 1.82 [1.60–2.23] | 104, 2.25 [1.86–2.30] |
| moving | 5,000 | 4,578, 3.40 [3.39–4.04] | 3,247, 3.20 [3.06–3.58] | 169, 3.24 [3.17–3.85] |

Allocation fell 29–30% in every cell; main-thread time moved inside its spread. Measured on
msb-uai (Apple M3 Max) on 2026-10-27, one run of each tree without the worker-pool census, at
`047ce8005` and `25140ecdb`. **Freezing an array that `placeLine` walks with `for...of` cost an allocation per element**: with
the shared line orders frozen, the profile showed 132 KB a frame under `next`, gone once they were
not. The runs are in `recorded/hud-vs-dom-alloc-2026-10-27/`.

A third round reused what each layout threw away. Line breaking keeps its lines, prefix sums and
entry lists from one layout to the next and zeroes the kerning of the entry opening a line in
place rather than copying it; painting keeps its group slots; an atlas face keeps its ascent and
descent until it is measured again rather than box a number on every read; and resolving a style
or a run spreads no new empty object for each field it leaves out, nor transforms text no run
asked to transform. KB allocated a frame and renderer main thread in ms a frame, median
[min–max] of 4 samples:

| Camera | Glyphs | HUD before | HUD after | DOM after |
|---|---:|---:|---:|---:|
| fixed  | 2,500 | 1,612, 1.90 [1.63–2.30] | 1,286, 2.21 [2.08–2.35] |  73, 2.21 [2.07–2.38] |
| fixed  | 5,000 | 3,166, 3.42 [3.05–3.89] | 2,517, 3.00 [2.97–3.09] | 105, 2.79 [2.65–3.17] |
| moving | 2,500 | 1,642, 2.21 [2.19–2.31] | 1,334, 2.04 [1.63–2.23] | 104, 2.36 [1.89–2.37] |
| moving | 5,000 | 3,234, 3.82 [3.70–4.01] | 2,606, 3.75 [3.58–3.83] | 169, 3.85 [3.84–3.91] |

Allocation fell 19–21% in every cell; main-thread time moved inside its spread. Measured on
msb-uai on 2026-10-27, one run of each tree, at `0f80b7626` and at `c5e74cfb6` with only this
round's commits on it. The runs are in `recorded/hud-vs-dom-alloc-2026-10-27-round3/`.

A fourth round stopped allocating the column and quad arrays. A layout gives its arrays, and its
paintings their quads, to a pool for the next text of the same size once nothing can reach it: no
runs array files it, the structural list has evicted it, and every caller handed it asked to read
rather than keep it (`'read'`, the last argument to `cachedLayoutRuns` and `cachedPaintRuns`). The
renderer reads; a HUD text widget calls `dropRuns` on the runs it replaces. KB allocated a frame
and renderer main thread in ms a frame, median [min–max] of 4 samples:

| Camera | Glyphs | HUD before | HUD after | DOM after |
|---|---:|---:|---:|---:|
| fixed  | 2,500 | 1,358, 2.04 [1.63–2.42] |   991, 1.96 [1.64–2.09] |  73, 2.06 [1.67–2.46] |
| fixed  | 5,000 | 2,684, 3.27 [3.24–4.03] | 1,950, 3.31 [2.84–3.35] | 106, 3.23 [2.72–3.89] |
| moving | 2,500 | 1,406, 2.32 [2.16–2.46] | 1,034, 2.02 [1.87–2.20] | 107, 2.52 [2.28–2.78] |
| moving | 5,000 | 2,776, 3.46 [3.26–3.84] | 2,029, 3.33 [3.08–3.50] | 169, 4.00 [3.73–4.51] |

Allocation fell 26–27% in every cell, and `slice` left the profile. A gain in time is not shown:
three later runs of near-identical trees put the HUD at 5,000 glyphs on the moving camera at 3.23,
4.14 and 4.33 ms. Measured on msb-uai on 2026-10-27, one run of each tree, at `22472a12b` and
`f645651dd`; those and the later runs are in `recorded/hud-vs-dom-recycle-2026-10-27/`.

A fifth round reused the objects around those arrays. A recycled layout gives its line boxes and
`lines` array to the next layout, and its paintings their groups, group lists and result objects to
the next paintings; the layout cache refills the entries and variants `dropRuns` lets go and the
structural entry it evicts. KB allocated a frame and renderer main thread in ms a
frame, median [min–max] of 4 samples:

| Camera | Glyphs | HUD before | HUD after | DOM after |
|---|---:|---:|---:|---:|
| fixed  | 2,500 |   991, 2.04 [2.04–2.12] |   510, 1.78 [1.69–1.83] |  73, 2.21 [2.14–2.37] |
| fixed  | 5,000 | 1,942, 3.36 [2.73–3.43] |   978, 2.36 [2.26–2.95] | 102, 3.13 [3.05–3.60] |
| moving | 2,500 | 1,036, 2.12 [1.55–2.19] |   550, 1.75 [1.72–1.84] | 103, 2.50 [2.21–2.69] |
| moving | 5,000 | 2,028, 2.99 [2.66–3.42] | 1,056, 2.33 [2.30–2.40] | 169, 3.44 [3.07–3.94] |

Allocation fell 47–50% in every cell. Main-thread time fell with the ranges apart at 2,500 glyphs on
the fixed camera and 5,000 on the moving one, and overlapping in the other two; the HUD's range sat
below the DOM's in all four, in renderer main-thread time only. One run of each tree, so neither is
shown as settled. **The 180 KB a frame the profile charged to `dropRuns` was `Array.prototype.fill`**
in `LayoutColumns.recycle`, inlined into it: a run with Chromium's inlining off put it in `recycle`,
and replacing `fill` with a loop removed it (an in-process Node profile of the same call allocates
nothing). Measured on msb-uai on 2026-10-27, at `d67dcb7aa` and `7690dc0d9`, one run of each; the
runs between them, the diagnostic one among them, are in `recorded/hud-vs-dom-objrecycle-2026-10-27/`.

A sixth round took out what the caches' own bookkeeping allocated. **`length = 0` drops an
array's backing store, so the next push reallocates it; `pop` keeps it**, and the lists the caches
refill (a runs array's variants, a layout's paintings, a painting's groups and group slots) are
emptied with `truncate` in `arrayPool.ts`. A function holding a closure over its locals allocated
the scope they live in on every call, whether or not the closure was built: `layoutRuns`,
`orderLine`, `paintRunsInto` and `lineBreakOpportunities` keep theirs outside. `resolveRuns`
sizes its result and builds each run's fields in one literal, `textCommandFromRuns` resolves the
style into one reused object (`resolveTextStyleInto`), and a HUD text widget keeps its fill, style
and placed command in locals. KB allocated a frame and renderer main thread in ms a frame, median
[min–max] of 4 samples:

| Camera | Glyphs | HUD before | HUD after | DOM after |
|---|---:|---:|---:|---:|
| fixed  | 2,500 | 414, 1.71 [1.34–1.72] | 224, 1.70 [1.63–1.75] |  73, 2.16 [2.05–2.33] |
| fixed  | 5,000 | 779, 2.41 [2.18–2.71] | 402, 2.42 [2.22–2.61] | 102, 2.86 [2.66–3.53] |
| moving | 2,500 | 462, 1.67 [1.67–1.70] | 273, 1.68 [1.29–1.92] | 104, 2.27 [2.07–2.46] |
| moving | 5,000 | 879, 2.43 [2.08–2.74] | 500, 2.41 [2.16–2.64] | 169, 3.67 [3.52–3.85] |

Allocation fell 41–48% in every cell; main-thread time did not move. The before column is `main`
after 55375c042, whose refilled scratch lists had taken the fixed 5,000-glyph cell from 978 KB to
779 and `breakLines` out of the profile. Measured on msb-uai on 2026-10-29, one run of each tree,
at `4d5f3483e` and `3c3e00b88`; the runs are in `recorded/hud-vs-dom-round6-2026-10-29/`.

A seventh round took out the numbers V8 boxed and the objects a layout still built. **A class
field declared without `declare` starts out `undefined`, so V8 stores every number later written
to it as a new heap number**: a line box's coordinates cost 18 KB a frame under `placeLine` until
they were declared (`LineBox` in `layoutColumns.ts`). A number passed to a call V8 does not inline
is boxed on every call, so the wrap width, line height and align width reach `breakLines`,
`wrapSpans` and `placeLine` in an object, `blankEntry` reads a run's numbers from the run, and the
layout cache's hash is cut to 30 bits, which V8 holds unboxed. The paint cache files a runs array's
own painting on the layout cache's entry for it (`runsEntries.ts`), so a new runs array pays one
`WeakMap` set and delete rather than two. A recycled layout hands its result object and `bounds` on
with its columns; the paint cache, which finds a runs array's own painting by that object, also
compares a stamp the columns take afresh each layout. Self KB a frame at 5,000 glyphs on the fixed
camera:

| Function | before | after |
|---|---:|---:|
| `layoutRuns`, its result, `bounds`, and the numbers it passed on | 56.6 | 0.0 |
| `set` and `delete`, the caches' `WeakMap`s | 48.7 | 23.9 |
| `placeLine`, a line box's coordinates | 18.0 | 0.0 |
| `measureRuns`, the numbers it passed to `blankEntry` and `ink` | 14.2 | 0.0 |
| `runsHash`, a hash wider than 30 bits | 3.0 | 0.0 |
| `resolveLayoutOpts`, charged to `layoutRuns` before | 0.0 | 6.2 |

KB allocated a frame and renderer main thread in ms a frame, median [min–max] of 4 samples:

| Camera | Glyphs | HUD before | HUD after | DOM after |
|---|---:|---:|---:|---:|
| fixed  | 2,500 | 223, 1.70 [1.67–1.76] | 172, 1.57 [1.53–1.69] |  73, 2.15 [1.81–2.43] |
| fixed  | 5,000 | 404, 2.28 [2.17–2.62] | 293, 2.44 [1.92–2.47] | 104, 3.13 [3.07–3.60] |
| moving | 2,500 | 270, 1.65 [1.60–1.75] | 218, 1.58 [1.52–1.77] | 103, 2.39 [2.20–2.67] |
| moving | 5,000 | 500, 2.43 [2.11–2.69] | 395, 2.47 [2.12–2.53] | 169, 3.46 [3.19–4.04] |

Allocation fell 19–28% in every cell; main-thread time moved inside its spread. Measured on msb-uai
on 2026-10-29, one run of each tree, at `870a213b8` and `fded42e17`. The runs, with the
inlining-off run that located `placeLine`'s and `measureRuns`' bytes and the runs on teitou between
the commits, are in `recorded/hud-alloc-2026-10-29/`. **A run with inlining off does not show where
an inlined function allocates**: it boxes every number passed between functions, so it charged
`placeLine` 218 KB a frame against 18 with inlining on. An in-process Node profile of the same
calls showed the line box's boxed coordinates in a few seconds; Node inlines more than Chromium
does, so a Node profile that is clean is not proof.

An eighth round took out what a label cost around its runs and its command. Text resolves its faces
through `cachedFontVariant`, which hands back one frozen result per face for an exact match;
`resolveFontVariant` still returns an object of the caller's own. A solid rect's color is staged
in one reused array, and a text widget refills the one-element array it returns. **`alignWidth ??
maxWidth` was the heap number a layout**: joining a field that holds `undefined` with one that holds
a double boxed the join, in `resolveLayoutOpts` and in the layout cache's variants, until each
branch stored its own value (`storeAlignWidth` in `layoutOpts.ts`). **Four fractions passed to a
call V8 does not inline are four heap numbers**: `DrawBatch.pushRect` took a rect's color as four
arguments, 8 KB a frame for the background's 200 rects, until it took the array. Self KB a frame
at 5,000 glyphs on the fixed camera:

| Function | before | after |
|---|---:|---:|
| `resolveFontVariantInternal`, a result per label | 35.0 | 0.0 |
| `pushRect` and `solidColor`, two color arrays and four numbers a rect | 41.5 | 0.2 |
| `cachedCommands`, the widget's one-element array | 50.8 | 36.0 |
| `resolveLayoutOpts`, `structuralLayout` and `laidOutText`, the align width | 14.3 | 0.0 |

KB allocated a frame and renderer main thread in ms a frame, median [min–max] of 4 samples; the
DOM pays for the background's rects too:

| Camera | Glyphs | HUD before | HUD after | DOM before | DOM after |
|---|---:|---:|---:|---:|---:|
| fixed  | 2,500 | 181, 1.70 [1.54–1.79] | 104, 1.73 [1.66–1.86] |  81, 2.20 [2.08–2.39] |  41, 2.17 [1.97–2.41] |
| fixed  | 5,000 | 301, 2.16 [2.05–2.22] | 194, 2.46 [2.07–2.47] | 115, 3.01 [2.73–3.96] |  73, 3.53 [3.12–3.95] |
| moving | 2,500 | 227, 1.63 [1.19–1.80] | 153, 1.65 [1.52–1.89] | 114, 2.49 [2.08–2.73] |  74, 2.57 [2.37–2.65] |
| moving | 5,000 | 403, 2.48 [2.09–2.58] | 289, 2.13 [2.07–2.38] | 178, 3.87 [3.66–4.54] | 137, 3.55 [3.25–3.75] |

The HUD's allocation fell 28–43% and the DOM's 23–49%; main-thread time moved inside its spread.
Measured on msb-uai on 2026-10-30, one run of each tree, at `6adbd4e5b` and `997a90865`, with
the run between them at `1f1653419`, before the rect's color went over as one array; the runs are in
`recorded/hud-alloc-2026-10-30/`.

A ninth round stopped a label's new text allocating anything of its own. A text widget keeps one
command and one runs array for its life and refills them in place (`textCommandFromRunsInto`,
`resolveRunsInto`); before writing, it calls `clearRuns`, which empties what the layout and paint caches
hold for the array but leaves it filed in their shared `WeakMap`, takes the structural entry it filled out
of matching, and builds the key of any painting that would later have been built from its runs. So what a
text widget's `draw` returned shows its current text, not the text it had then; nothing in the HUD keeps a
command past its widget's next `draw` (decided 2026-10-31). Self KB a frame at 5,000 glyphs on the fixed
camera:

| Function | before | after |
|---|---:|---:|
| `resolveRuns`, a label's resolved run and its array | 43.4 | 0.0 |
| `cachedCommands`, the command, inlined into it | 35.5 | 0.0 |
| `set` and `delete`, the runs entry's `WeakMap` | 24.1 | 0.0 |

KB allocated a frame and renderer main thread in ms a frame, median [min–max] of 4 samples:

| Camera | Glyphs | HUD before | HUD after | DOM after |
|---|---:|---:|---:|---:|
| fixed  | 2,500 | 103, 1.60 [1.54–1.62] |  52, 1.55 [1.45–1.72] |  42, 2.16 [2.08–2.26] |
| fixed  | 5,000 | 194, 2.10 [2.02–2.17] |  91, 2.36 [1.89–2.42] |  73, 3.24 [2.67–3.59] |
| moving | 2,500 | 153, 1.47 [1.09–1.85] |  93, 1.32 [1.05–1.60] |  75, 2.12 [2.09–2.14] |
| moving | 5,000 | 292, 2.17 [2.07–2.45] | 171, 2.23 [2.00–2.47] | 139, 3.61 [3.41–3.69] |

Allocation fell 39–53% in every cell; main-thread time moved inside its spread. What is left at 5,000
glyphs on the fixed camera is the spec's own `step` (72.5 KB a frame: each label's string, the widget's
revision, the frame's command list) and the HUD layer's command list (`draw`, 5.7). Measured on msb-uai
on 2026-10-31, one run of each tree, at `bab3c623e` and `d25ad30b2`; the runs are in
`recorded/hud-alloc-2026-10-31/`.

### A still HUD through `drawLayers`

A HUD whose labels neither change nor move lets a canvas skip it: `attachHud`'s layer declares
`deps` that hold while no widget changed, so `drawLayers` reuses its commands and, past 250 of
them, asks the renderer to keep its pixels. The spec draws a still HUD that way; `HVD_LAYERS=0`
calls the layer's `draw` instead, as it did before. Renderer main thread in ms a frame, median
[min–max] of 4 samples, fixed camera:

| Glyphs | HUD, `draw` called | HUD, through `drawLayers` | DOM, in each run |
|---:|---:|---:|---:|
| 2,500 | 0.50 [0.45–0.52] | 0.21 [0.19–0.31] | 0.21–0.26, 0.17–0.30 |
| 5,000 | 0.69 [0.66–0.76] | 0.23 [0.21–0.26] | 0.21–0.25, 0.19–0.24 |

Through `drawLayers` a still HUD costs the main thread what the DOM does, where calling `draw`
cost two to three times as much. GPU-process time differed between the two runs for the DOM as
well, so only main-thread time compares across them. Same node and date, one run of each, in the
same directory.

### Widget command caching

`attachHud` reuses a widget's commands until something it draws from changes.
Before that, a static label cost the HUD about 1 µs of script per glyph per
frame, because every repaint built fresh runs arrays that missed the renderer's
text layout cache: 5.02 ms against 1.43 after, at 5,000 glyphs on a fixed
camera (studio, 2026-09-29, ABBA across two trees, 8 samples a cell). Those
result files are in `recorded/hud-command-cache/`.

The default sweep is 486 measurements and took 78 minutes on msb-uai.
`HVD_GLYPHS`, `HVD_UPDATES`, `HVD_CAMERAS`, and `HVD_APPROACHES` each narrow it.
`HVD_LAYERS=0` draws a still HUD by calling its layer, as above.
`HVD_CENSUS=1` adds the census of every thread, the renderer worker pool's self time by event, and the frame pipeline's async
stages; it traces more categories, so its busy figures are not comparable with a
run without it. `HVD_ALLOC=1` adds the allocation profile above.

## A wall of static text

`text-wall.spec.ts` fills a 1600x1000 viewport with unchanging text, the font shrinking as the
glyph count grows, and times `render` on a rAF loop. The commands are built once, so a frame is
only the renderer drawing text that has not changed. `line` is one command per 80-glyph line,
`block` is 64 commands of many lines each, and each is drawn either as plain `text` commands or
as one `text-layer` holding them. `moving` zooms and pans the view every frame. It times a frame
the way astv's stage bench does (`packages/bench` there), so the two can be read side by side.

Each cell reports CPU (`performance.now()` around `render`), GPU (the timer query), the interval
between frames, and `synced`: a render followed by a one-pixel readback, which waits for the GPU.
Read `synced` for what a frame costs end to end. Under ANGLE's Metal backend the timer query
misreads a text layer's draw: at 1.28M glyphs it reads 95-180 ms while frames come every 17 ms
and `synced` is 26-33 ms (see `docs/PERF.md`, "The GPU timer query misreads").

On teitou (Apple M5 Max, Metal ANGLE, headless Chromium 158) on 2026-11-18, at `9269d96b`, one
pass, run alone on the node. ms a frame, p50 over 90 frames (`synced` over 30), `block`, camera
moving; `line` and a still camera read within about 30% of these.

| Glyphs | text CPU | layer CPU | text synced | layer synced | text upload | layer upload | text draws | layer draws |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|     3,520 |   0.75 | 0.08 |   2.0 |  0.8 |   0.56 MB | 0 |   1 | 1 |
|    13,360 |   2.06 | 0.09 |   3.8 |  1.1 |   2.14 MB | 0 |   2 | 1 |
|    44,080 |   4.11 | 0.12 |   5.0 |  1.3 |   7.05 MB | 0 |   6 | 1 |
|   114,400 |   8.09 | 0.10 |  11.1 |  3.1 |  18.30 MB | 0 |  14 | 1 |
|   320,000 |  20.10 | 0.08 |  27.6 |  7.6 |  51.20 MB | 0 |  40 | 1 |
| 1,280,000 |  96.19 | 0.02 | 102.8 | 26.0 | 204.80 MB | 0 | 157 | 1 |

- **Plain text costs about 0.07 µs of CPU a glyph a frame**, moving or not. Each frame,
  `placeGlyph` and the vertex writes turn every glyph into four screen-space vertices, about 90%
  of the frame (`recorded/text-wall-profile-2026-11-18/`), and the batch uploads them again,
  160 bytes a glyph.
- **A text layer costs about 0.1 ms whatever the count and however the view moves.** Its glyphs
  are uploaded once, as one instance each, and the vertex stage places them, so a frame is a
  uniform and one draw. End to end it is 3x to 4x faster from 13k glyphs up.
- **Building a layer costs about what one plain frame does** (`firstMs`): 8.4 ms at 114k for
  `block`, 21 ms for `line`, 97-280 ms at 1.28M.

The day before, at `0f939b37` on msb-uai (Apple M3 Max), plain text was set beside astv's stage:
64 cards under an orbiting 3D camera, which keeps glyph instances on the GPU as the layer does.

| Glyphs | weasel text CPU, moving | astv CPU, still | astv CPU, moving | astv GPU, moving |
|---:|---:|---:|---:|---:|
|   3,520 |  0.83 | 0.20 | 1.00 | 1.38 |
|  13,360 |  2.95 | 0.40 | 1.80 | 1.46 |
|  44,080 |  4.41 | 0.40 | 1.90 | 2.54 |
|  82,960 |  8.47 | 0.40 | 2.30 | 2.90 |
| 114,400 | 10.79 | 0.40 | 1.80 | 3.77 |

astv's CPU clock is coarsened to 0.1 ms, most of its moving cost is its own re-plan, and its
planner drew 114k glyphs of a 1.28M request, so its counts are the ones it drew.

Runs: `tests/perf/recorded/text-layer-2026-11-18/` (text against layer),
`text-wall-profile-2026-11-18/` (CPU profiles of plain text), and `text-wall-2026-11-17/` (against
astv, with astv's `bench.jsonl`). `WEASEL_PERF_GLYPHS`, `WEASEL_PERF_LAYOUTS`, `WEASEL_PERF_DRAWS`
and `WEASEL_PERF_MOTIONS` narrow the sweep, which took 2.7 minutes; `WEASEL_PERF_PROFILE=1`
records a CPU profile of each cell.

## Element tweens on the compositor

`compositor-handoff.spec.ts` animates `count` small elements with one weasel animator, either on the
main thread (`compositor: 'off'`) or handed to `Element.animate` (`createElementTarget` with
`compositor: 'require'`), and reads two rates a cell: the
page's own rAF rate, and `DrawFrame`s a second from a trace taken while the page asks for no frames.
`CH_COUNTS`, `CH_SHAPES` (`drift`, `slide`, `wave`), `CH_LOADS` (ms of other main-thread work in
every 16) and `CH_FRAMES` narrow it. On msb-uai on 2026-11-06, drawn fps, median of 4:

| load | shape | count | main thread | compositor |
|---:|---|---:|---:|---:|
| 0 | drift | 4,000 | 60.0 | 59.8 |
| 0 | drift | 6,000 | 54.8 | 36.6 |
| 0 | slide | 6,000 | 59.7 | 44.3 |
| 8 | drift | 4,000 | 54.6 | 60.3 |
| 8 | slide | 6,000 | 45.0 | 44.6 |

The compositor's cost per layer outgrows the main thread's per element past about 4,000, so it wins
on main-thread load, not on count, which is why `compositor` defaults to `'off'` (2026-11-06). A `wave` run of about 120 keyframes saturated the compositor
thread at 2,000. Every run and the conditions behind it are in
`tests/perf/recorded/compositor-handoff-2026-11-06/`.

## Retained layers through a pan

`retain-pan.spec.ts` times a pan frame of retained world layers against submitting them, a
fractional pan, a screen-unit paint that opts out, and a still frame. Its runs are in
`tests/perf/recorded/retain-pan-2026-10-27/`.

`retain-redraw.spec.ts` times only the frame that draws every surface again, by the side of the tile
it is drawn in, one fresh context at a time, with a CPU profile of each (`WEASEL_PERF_TRACE=1` adds a
trace). On teitou on 2026-11-03, 4 margined layers of 1,000 commands at 2560x1600 took 4.8–5.4 ms tiled
at 1024 against 5.0–5.9 untiled, in each of 4 contexts; at 512, 8.0–9.4. Before tiles culled the
commands inside a layer's group, every tile staged every command, and the tiled frame took 16.5–18.3 ms
(`tests/perf/recorded/retain-2026-11-03/`). Its timer-query column exceeds the frame's own time on tiled
frames there, so read GPU time from it for untiled frames only.

## A culled frame of a large scene

`scene/visibility.bench.ts` times what building a culled frame's commands costs on the CPU
(`buildSceneViewCommands` with paint bounds, no GL), what an edit costs and the frame after it, and the
heap the visibility index holds (`docs/concepts.md`, "Visibility index"). It runs as one vitest test under
the scene-bench config, reads only what the merge-base before the index had, and keeps every frame time:

    onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/visibility.bench.ts

`VIS_GROUPS=small,closing,edits,memory,bounds` picks groups; `bounds` times boxing the content, a selection and
a region's SVG at 10k nodes, and `VIS_ONLY`, a pattern, picks cases in it. On msb-uai (Apple M3 Max) on 2026-11-19, medians
of 200 frames (300 for a drag), merge-base `4d40952c` against the branch at `f9760950`:

| case | before (ms) | after (ms) |
|---|---:|---:|
| 100k flat, 1% on screen | 92.136 | 1.698 |
| 100k nested 10×10×1000, 1% on screen | 89.666 | 1.666 |
| 1k alone, all on screen | 1.118 | 1.115 |
| 100k flat, one node dragged | 94.357 | 1.412 |
| 100k flat, frame after a setPose | 81.579 | 1.290 |
| 100k flat, frame after a 1k-op batch | 80.609 | 3.057 |
| 100k flat, frame after an add / a remove / a reparent | 80.2 / 82.8 / 80.0 | 1.319 / 1.302 / 1.292 |
| 10k all on screen, cull on | 11.200 | 11.399 |
| 1k all on screen, cull on | 1.167 | 1.152 |

So a frame of 100k nodes showing 1% costs 1.5× the same thousand alone, and a drag of one node builds
nothing. Scenes small or wholly on screen cost what they did: a second pass of the small cases read
−3% to +7% either way across both sides, which is the noise at these sizes, and a scene under 512 nodes
is walked whole. The index holds about 218 bytes a node. The edits themselves cost what they did, a 1k-op
batch about 0.7 ms either side. `animation-stress.spec.ts`, the one perf spec that drives a `SceneCanvas`,
read a 448.5 ms mean cycle before and 448.4 after on the same node; it does not cull. The runs are in
`tests/perf/recorded/visibility-2026-11-19/`.

## A region render

`scene/region-render.bench.ts` times planning a region (`planPixelRender`) and writing its PDF, for one page and for all
ten of a 50,500-node document and for documents wholly on the page, and canvas frames of text. `ab.mjs` runs a bench
like it, one that writes its records to `$WEASEL_PERF_OUT`, against two versions of some packages' sources by turns in
one job:

    onto do --kind bench --solo --out region-ab -- node tests/perf/ab.mjs --base <sha> --packages core,renderer --out region-ab -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/region-render.bench.ts

Before and after a region render culled to its region, medians of fifteen runs a side on msb-uai (Apple M3 Max),
2026-12-16, the runs in `tests/perf/recorded/region-render-2026-12-16/`:

| case | before (ms) | after (ms) | commands before | after |
|---|---:|---:|---:|---:|
| 50,500 nodes: one page, the document's first render | 74.9 | 67.9 | 50,000 | 5,000 |
| 50,500 nodes: one page, again | 45.1 | 4.0 | 50,000 | 5,000 |
| 50,500 nodes: ten pages, the first render | 482 | 223 | 500,000 | 50,000 |
| 50,500 nodes: the ten-page PDF | 3549 | 539 | 26.1 MB | 2.6 MB |
| 1,000 nodes, all on the page: the PDF | 7.01 | 6.65 | 47.9 KB | 47.9 KB |
| 100 / 1,000 / 10,000 nodes, all on the page | 0.073 / 0.671 / 7.01 | 0.076 / 0.684 / 6.94 | | same |
| a culled canvas frame, 1,000 nodes in view, built and drawn: no text / a fifth text / all text | 1.08 / 1.59 / 3.36 | 1.07 / 1.59 / 3.36 | | same |
| a canvas frame built and drawn, 100 of 10,000 labels in view | 35.4 | 8.0 | 10,000 | 121 |

A node whose pose box stands in the view is kept on that alone, and a text placed in view is kept unmeasured, so where
everything is on the page culling costs under 5%. `cullDrawCommands` itself spends 5 ns a text command in view.
"Drawn" is against a context that records, so it has no GPU time in it.

## A click over text

`scene/text-pick.bench.ts` times clicks, marquees and lassos over 10,000 nodes and over 4,000 paragraphs packed edge to
edge, in a scene never drawn and in one the renderer has drawn once, through `ab.mjs` with
`--packages core,text,text-tools,editing,renderer`. Before and after a pick found the glyphs that overflow a text box,
medians of fifteen runs a side on one fleet node, 2026-12-16, the runs in `tests/perf/recorded/text-pick-2026-12-16/`.
Figures are never drawn, then drawn once, in ms:

| case | before | after |
|---|---:|---:|
| the first pick: rects | 13.7, 12.4 | 7.4, 6.5 |
| the first pick: labels that fit | 14.7, 16.6 | 12.4, 14.3 |
| the first pick: labels that overflow | 15.1, 16.7 | 12.9, 15.3 |
| the first pick: dense paragraphs | 6.97, 7.67 | 6.90, 7.36 |
| the pick that builds the index: rects | 19.1, 12.0 | 16.1, 9.9 |
| the pick that builds the index: labels that fit | 11.8, 15.9 | 12.1, 16.6 |
| the pick that builds the index: labels that overflow | 12.1, 16.3 | 12.6, 17.6 |
| the pick that builds the index: dense paragraphs | 5.41, 6.46 | 5.07, 6.42 |
| a pick somewhere new: labels that fit | 0.050, 0.046 | 0.017, 0.014 |
| a pick somewhere new: dense paragraphs | 0.059, 0.058 | 0.044, 0.044 |
| a marquee over nine: labels that fit | 0.134, 0.132 | 0.100, 0.097 |
| a marquee over nine: dense paragraphs | 0.581, 0.551 | 0.547, 0.527 |

No pick lays out a text it does not reach: where a text can overflow to is the sum of its characters' advances
(`textLineBounds`), read once and kept with its data. Only the build over labels that do overflow, in a drawn scene,
costs more than 5% more, 1.3 ms once for 10,000; each click there finds three labels where it found one. Order matters to
these cases: run alone, the cold ones read differently, so compare whole runs.

## Cubic crossings

`scene/crossings.bench.ts` times `crossingsAmong`, which every boolean on curves finds its crossings with, through
`ab.mjs` as above with `--packages geom`. Before and after a piece of a cubic was split once for every curve it
crosses, medians of five runs a side on one fleet node, 2026-12-16, the runs in `tests/perf/recorded/crossings-2026-12-16/`.
Each case found the same crossings on both sides:

| case | crossings | before (ms) | after (ms) |
|---|---:|---:|---:|
| 200 cubics over one another | 15,505 | 212.9 | 92.4 |
| 20 cubics over one another | 116 | 1.65 | 0.93 |
| 2 cubics | 2 | 0.024 | 0.019 |
| 4,000 short cubics, few crossing | 2,058 | 44.9 | 44.9 |
| 60 arches at shallow angles | 3,540 | 1100 | 143 |
| 400 loops | 400 | 6.5 | 4.9 |

## A clipped ribbon

`scene/trimmed-ribbon.bench.ts` times drawing a stroke too large to batch, trimmed and not, against a context that
records, through `ab.mjs` with `--packages stroke,renderer`. Before and after its lengths were counted along each subpath
(2026-12-16, the runs in `tests/perf/recorded/trimmed-ribbon-2026-12-16/`), every frame of a kept ribbon read within 3%, which
is the spread of its runs, and a first draw, which builds the ribbon, 6 to 11% less. A trim across many subpaths takes up to two draws
more: 4 for 2 on 200 subpaths. No GPU time is measured.

## Ghosts

`scene/ghost.bench.ts` times a frame of the two ghost layers on the CPU: drags of 1, 1k and 10k roots, of a group of 10k,
and of a group with 64 copies, and the same nodes leaving after a delete:

    onto do --kind bench --solo -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/ghost.bench.ts

Its figures on teitou (Apple M5 Max) on 2026-12-16, before and after ghosts called the painter's walk, are in
`docs/superpowers/specs/2026-12-15-drawn-walk-design.md` ("Stage 3's measurement"), the runs in
`tests/perf/recorded/drawn-ghosts-2026-12-16/`.

## Level of detail

`scene/lod.bench.ts` times building a culled frame's commands (`buildSceneViewCommands`, no GL) for
scenes with no ladders, where level of detail can only add cost, and for 101k nodes in 1000 groups of
100, each group about 10 px on screen, collapsed below 24 px (`docs/concepts.md`, "Level of detail"). It
reads only what the merge-base had, where the `lod` argument is ignored and the grouped scene draws in full:

    onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/lod.bench.ts

On msb-uai (Apple M3 Max) on 2026-11-21, medians of 200 frames, merge-base `1eae5ad1` against the branch:

| case | before (ms) | after (ms) |
|---|---:|---:|
| no ladders, 1k all on screen | 1.292 | 1.205 |
| no ladders, 10k all on screen | 13.467 | 11.777 |
| no ladders, 100k nested, 1% on screen | 2.028 | 1.848 |
| 101k in 1000 groups at 10 px, collapsed below 24 px | 160.953 | 0.965 |
| 101k in 1000 groups at 10 px, no collapse | 156.011 | 135.931 |
| 1k rects alone, all on screen | 1.154 | 1.139 |

So 101k nodes collapsed into 1000 boxes cost less than 1000 rects alone, inside the design's 2× bar.
The scenes with no ladders read 7–13% faster after, in one run each side; nothing in the change makes
them faster, so that is the node's noise, and the per-node cost the rung check adds is below it. The runs
are in `tests/perf/recorded/lod-2026-11-21/`.

### Every view, a large diagram and a dense chart

The bench also draws the scenes with no ladders as each kind of view draws them, with a record of its own, then a diagram
of 1000 containers holding ten boxes each and a chart of a bar and a line series. `ab.mjs` ran it on teitou (Apple M5 Max)
on 2026-12-17, before every view kept a record and before diagrams and charts had ladders (`12600662a6`) and after, ten runs a
side by turns, 400 frames a case (60 for the large diagram and charts):

    onto do --kind bench --solo --out lod-ab -- env WEASEL_DEV_SOURCE=1 LOD_FRAMES=400 node tests/perf/ab.mjs --runs 10 --base <sha> --packages core,diagram,plot --out lod-ab -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/lod.bench.ts

Medians are of the runs' medians, means of their means, in ms of building commands, no GL:

| case | median before | after | | mean before | after | |
|---|---:|---:|---:|---:|---:|---:|
| main view, no ladders, 1k | 0.508 | 0.528 | +4.0% | 0.522 | 0.532 | +2.1% |
| main view, no ladders, 10k | 5.366 | 5.412 | +0.9% | 5.573 | 5.581 | +0.1% |
| main view, no ladders, 100k, 1% on screen | 1.117 | 1.092 | −2.2% | 1.153 | 1.132 | −1.9% |
| detached view, no ladders, 1k | 0.450 | 0.454 | +0.8% | 0.469 | 0.463 | −1.4% |
| detached view, no ladders, 10k | 4.751 | 4.727 | −0.5% | 4.940 | 5.007 | +1.4% |
| detached view, no ladders, 100k, 1% on screen | 1.111 | 1.067 | −4.0% | 1.115 | 1.127 | +1.0% |
| worker view, no ladders, 1k | 0.483 | 0.482 | −0.2% | 0.499 | 0.505 | +1.3% |
| worker view, no ladders, 10k | 5.010 | 5.145 | +2.7% | 5.456 | 5.325 | −2.4% |
| worker view, no ladders, 100k, 1% on screen | 1.532 | 1.483 | −3.2% | 1.536 | 1.528 | −0.5% |
| 1000 containers at 8 px, drawn as boxes | 37.240 | 0.820 | −97.8% | 36.675 | 0.831 | −97.7% |
| 1000 containers at 39 px, drawn as headers | 37.366 | 3.561 | −90.5% | 36.620 | 3.698 | −89.9% |
| 20 of those containers at 260 px, in full | 28.542 | 29.832 | +4.5% | 28.765 | 30.013 | +4.3% |
| a chart of 40k values, 0.05 px each | 41.839 | 0.072 | −99.8% | 42.371 | 0.085 | −99.8% |
| a chart of 4k values, 0.5 px each | 3.080 | 0.048 | −98.5% | 3.587 | 0.054 | −98.5% |
| a chart of 200 values, in full | 0.163 | 0.177 | +8.3% | 0.163 | 0.181 | +11.1% |

A kind with a ladder pays for it where it draws in full: each node looks its painter up once more to size it, 0.014 ms on
the small chart here and up to 0.045 in the shorter run below. The chart's figures are for bins already made. A zoom that
crosses a bin size makes them again: with a new size every frame the 40k chart took a median of 2.075 ms against 37.958
(means 2.114 and 37.946), five runs a side, in `recorded/lod-2026-12-17-rebin/`. That case in
`recorded/lod-2026-12-17/`, 74.029 against 109.858, cycled four zooms where the visibility index keeps three, so it times
rebuilding the index on both sides. A fade draws both rungs while it lasts; the bench does not time one, nor memory.

## A tiled backdrop

`tile-zoom.spec.ts` zooms a 1280 × 800 canvas at dpr 2 over 100k rect nodes in one scene layer, from
fit-all to 64× and back over 600 frames, then pans 200, once with the layer drawn live (culled) and
once tiled (`docs/concepts.md`, "Tiled layers"). Each frame is `drawLayers`, the bakes, `render` and a
`gl.finish`; the tiled run also records tiles baked, bake time, stand-ins, live draws and tile bytes:

    onto do --kind bench --gui -- npx playwright test --config tests/perf/playwright.config.ts tile-zoom

On msb-uai (Apple M3 Max, ANGLE Metal) on 2026-11-21, the tiled run's first frame left out, before
and after costly tiles were baked in parts and bakes pruned by a coarser tree (`23f84e7f` plus the
change; the live columns are each run's own):

| frames | live median (ms) | live p95 | tiled median, before | tiled p95, before | tiled median, after | tiled p95, after |
|---|---:|---:|---:|---:|---:|---:|
| near fit-all (first and last 60 of the zoom) | 65.825 | 92.840 | 1.900 | 18.265 | 10.785 | 11.240 |
| deep in (frames 240–360) | 0.125 | 0.390 | 0.110 | 1.075 | 0.100 | 0.690 |
| the pan | 1.865 | 2.230 | 0.160 | 1.750 | 0.155 | 1.390 |
| the whole zoom | 2.185 | 79.910 | 0.285 | 12.555 | 0.880 | 11.085 |

No frame of the tiled run after the first drew the layer live. Before, its slowest frame took
117.665 ms and 13 passed 30: each was a bake at a level new to the zoom whose walk built the
visibility index's tree for that octave over all 100k nodes (the frame's walk took 100–118 ms of it,
measured by the spec's `walkMs`). After, the slowest took 18.190 ms and none passed 30; frames that baked
took 3.555 ms (median) and 11.120 (p95), against 1.345 and 15.180 before. Near fit-all the median rose
to the budget's 10 ms, since the coarse tiles there now take several frames each. The first frame,
198.2 ms, builds the visibility index's first tree, as the live run's first frame (250.5 ms) does. The
tiles peaked at 249.9 MiB of the 256 MiB bound in both. The runs are in
`tests/perf/recorded/tiles-2026-11-21/` (`tile-zoom.json` before, `tile-zoom-split.json` after).

What it costs a canvas that tiles nothing, on the same node: `scene/visibility.bench.ts`'s small and
closing cases before the tiling commits (`93e4539d`, its second pass, the first having run at a load
average of 16) and after (`56938f09`), medians in ms:

| case | before | after |
|---|---:|---:|
| 100 all on screen, cull on | 0.147 | 0.144 |
| 1k all on screen, cull on | 1.168 | 1.146 |
| 10k all on screen, cull on | 12.213 | 11.308 |
| 100k flat, 1% on screen | 1.792 | 1.858 |
| 100k nested, 1% on screen | 1.813 | 1.663 |
| 100k flat, one node dragged | 1.442 | 1.458 |

Within −7% to +4% either way, which is this node's noise: nothing measurable. Those runs are beside it.

### Tiled detached and worker views

`tile-views.spec.ts` takes the same kind of path, 300 frames of zoom to 16× and back and 100 of pan over 100k rects at
1280 × 800, dpr 2, one step a screen refresh, through the main canvas's `drawLayers`, a `<SceneViewCanvas>` and a
worker-painted view, each live (culled) and with `tiles`. The main and detached times end in a `gl.finish`; a worker's
runs from the page sending a frame to hearing it was drawn, so it leaves the GPU out. `ab.mjs` ran it on msb-uai on 2026-12-16,
before detached and worker views could tile (`6899a4e0`, where they ignore `tiles`) and after, five runs a side by
turns. Each figure is the median of the runs' medians, then the middle run's 95th percentile and its frames over
16.7 ms, of 400:

    onto do --kind bench --solo --gui --out tile-views-ab -- env WEASEL_DEV_SOURCE=1 node tests/perf/ab.mjs --base <sha> --packages core,tiles,parallax --out tile-views-ab -- npx playwright test --config tests/perf/playwright.config.ts tile-views

| view | before (ms) | p95 | over 16.7 | after (ms) | p95 | over 16.7 | median |
|---|---:|---:|---:|---:|---:|---:|---:|
| detached, `tiles` asked for | 9.235 | 73.1 | 119 | 4.645 | 11.1 | 5 | −49.7% |
| worker, `tiles` asked for | 11.970 | 74.2 | 126 | 10.455 | 12.4 | 7 | −12.7% |
| detached, live | 9.210 | 72.8 | 120 | 9.290 | 71.4 | 125 | +0.9% |
| worker, live | 11.050 | 75.2 | 131 | 10.860 | 81.0 | 124 | −1.7% |
| main canvas, live | 8.590 | 65.8 | 112 | 8.825 | 66.2 | 113 | +2.7% |
| main canvas, tiled, `fadeMs: 0` | 3.925 | 10.5 | 1 | 3.505 | 10.7 | 1 | −10.7% |
| main canvas, tiled | 4.245 | 10.5 | 0 | 4.310 | 10.9 | 1 | +1.5% |

The gain is in the frames that were slow: averaged over all frames a tiled detached view went from 20.3 ms to 5.9, a worker view
from 23.2 to 9.3. The rows with nothing to gain moved within the spread of their own runs (the tiled main canvas's medians
range over 1.1 to 1.8 ms a side). Averaged over all frames the main canvas's tiled layer rose 6.0% with its fade, 4.60 ms to
4.88, against 1.9% without: a frame in a fade adds two levels' quads in a buffer, and a settled one does not.
Building an untiled view's commands (`visibility.bench.ts`, small and closing cases, same node and commits, five runs a
side) moved −3.0% to +1.8%. The raw runs are in `recorded/tile-views-2026-12-16/`.

A view holds at most its `tileBudget.bytes` of tiles, 256 MiB unless set, beside its own reach tree of the scene; the
bench does not measure either.

## A streamed scene

`scene/stream.bench.ts` pans 400 frames across an endless world of 36-node cells at 1280 × 800, each
frame landing what loaded and building the culled frame (`buildSceneViewCommands`). Against
`streamScene` it applies the same cells the way a consumer on `onViewChange` could before it, each
arrival and departure a recorded edit:

    onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/stream.bench.ts

On msb-uai on 2026-11-21:

| | frame median (ms) | p95 | max | undo entries | heap growth (MiB) |
|---|---:|---:|---:|---:|---:|
| recorded adds and removes (before) | 2.195 | 5.929 | 20.266 | 2378 | 36.3 |
| `streamScene` | 2.535 | 4.740 | 8.962 | 0 | 6.5 |

A frame costs about the same either way; what streaming saves is the history and the memory it holds,
which grows with every cell a recorded pan passes. The stream keeps a margin and where the pan heads,
so it holds 2880 nodes to the other's 2520. The run is in `tests/perf/recorded/stream-2026-11-21/`.

## An image's upload through the 2D canvas

WebGL draws every `ImageBitmap` bound for an image texture into a scratch 2D canvas and uploads the
canvas, since only the canvas knows whether the bitmap holds straight or premultiplied pixels
(`packages/renderer/src/gpu/webgl/premultipliedBitmap.ts`). `image-upload.spec.ts` times a first upload,
through to a one-pixel read of the texture, both ways. On teitou (Apple M5 Max, ANGLE Metal, load 5.9
on 18 cores) on 2026-11-07, medians of 7 runs of a default bitmap:

| side | direct (ms) | canvas (ms) | canvas, straight bitmap (ms) |
|---:|---:|---:|---:|
|  256 |  0.51 |  0.94 |  0.84 |
| 1024 |  1.38 |  1.58 |  1.39 |
| 4096 | 16.10 | 10.17 | 10.02 |

So the pass adds a few tenths of a millisecond, once per image, at small sizes and saves time at
4096. Only Chromium has been measured. The runs are in `tests/perf/recorded/image-upload-2026-11-07/`.

## A canvas's first frame and its shader compiles

`first-frame.spec.ts` times a new renderer's first frame of a treemap-like scene (rects, circles, a gradient,
text labels) in a browser launched for the round, and each built-in program compiled alone. macOS keeps every
Metal library it compiles in a per-user cache that outlives the browser and its profile, so on a machine that
has drawn weasel before, a fresh browser links from it; `WEASEL_PERF_COLD_METAL=1` renames each shader's
`main` per round, which is what a first visit or a browser update pays. On teitou (Apple M5 Max, headless
Chromium 159 on ANGLE Metal) on 2026-11-21, medians of 5 rounds with cold shaders:

| frame | create (ms) | ready (ms) | main-thread block (ms) |
|---|---:|---:|---:|
| before, compiled at once |  90.9 | 191.5 | 193 |
| after, in the background |   2.2 | 130.5 | 133 |
| after, held to `programsReady()` |   2.1 | 149.0 |   0 |
| reload, before |   2.4 |  14.4 |   0 |
| reload, after |   1.8 |  11.1 |   0 |

That frame draws with the batch program and its text build, about 90 ms and 70 ms to link cold. Any program
links in 45 to 75 ms cold there, so the shaders' text is not the cost; when the compile starts is. A renderer
starts its first frame's programs at construction (`FIRST_FRAME_SPECS`) and flushes them, a canvas starts them
again on a context of its own as it first renders, and `warmPrograms()` starts them from app startup; the
browser hands a later context the compile already under way. `pages.sh` over skulkr's demo audits page, cold
shaders, longest task (2026-11-21):

| build | teitou, M5 Max, headless, median of 4 (ms) | orochi, M2 Max, headed, load 27 rising to 140 (ms) |
|---|---:|---:|
| merge-base | 344 | 612, 614 |
| renderer compiling in the background | 260 | 423, 441 |
| and the canvas warming its programs | 185 | 306, 295 |
| and the app calling `warmPrograms()` at startup | 139 | 221, 213 |

Reloads read 66 to 130 ms on every build on both machines: Chrome 159 finds the Metal cache. The runs, and
`probe.mjs`'s earlier loads of the page, are in `tests/perf/recorded/first-frame-2026-11-21/`.

## Timing a frame

Specs that time the renderer draw **one frame per task** and take the median,
through `lib/frameTiming.ts`, on a page `lib/isolate.ts` makes cross-origin
isolated so `performance.now()` resolves microseconds rather than 100 us. A
sample ends in a one-pixel `readPixels`, not `gl.finish()`. In Chromium's
WebGL `finish()` is a flush: its body is `ContextGL()->Flush();  //
Intentionally a flush, not a finish.` (read in
`third_party/blink/renderer/modules/webgl/webgl_rendering_context_base.cc` on
Chromium's main branch, 2026-10-17). It waits for neither the GPU nor the GPU
process: `fill-rate` times its plain shader both ways and on teitou
(2026-10-05) read 0.03 ms through `finish` against 3.6 ms through the read.

### Frames timed through `finish` in one task

A frame timed through `finish` measures how long the page takes to issue its
commands, until the renderer's command buffer is full. From then on every frame
waits for the GPU process to make room, so it costs what the GPU process takes
to run a frame. On 2026-10-04 `flush-noise.spec.ts` saw this as frames of 512
one-rect flushes costing 0.5–0.8 ms for the first eight in a task and 3–9 ms
after; a rerun on teitou on 2026-10-17 saw it from four frames per task on
(`tests/perf/recorded/batch-specs-2026-10-17/`). The cheap
frames were the misreading, not the dear ones.

`back-to-back.spec.ts` shows the mechanism on raw WebGL2, with no weasel in the
page. Each frame is N draws, each a `bufferSubData` of one rect and a
`drawElements`. Measured on teitou (Apple M5 Max, ANGLE Metal, headless
Chromium 153.0.8010.12), 2026-10-17, run solo, medians of 3 rounds (6 for
the first two rows); result
files in `tests/perf/recorded/back-to-back-2026-10-17/`.

| Draws | Frame ends in | Yield | ms, frames 0–7 | ms, frame 24 on | First slow frame |
|---:|---|---|---:|---:|---|
| 512 | `finish` | none | 0.21 | 1.02 | 23–24 |
| 512 | `flush` | none | 0.19 | 0.86 | 24–25 |
| 2048 | `flush` | none | 0.84 | 16.94 | 5–6 |
| 128 | `flush` | none | 0.05 | 0.02 | none in 120 frames, in 2 of 3 rounds |
| 512 | `flush` | `setTimeout` every 4 frames | 0.17 | 0.08 | 24–26 |
| 512 | `flush` | `setTimeout` every frame | 0.23 | 0.15 | none |

Four times the draws, a quarter of the frames: the cliff comes after a fixed
amount of commands, not a fixed number of frames. A trace of the 512-draw case
shows the renderer's main thread waiting 1.7 ms a frame in
`GpuChannel::WaitForGetOffsetInRange`, with
`CommandBufferHelper::WaitForAvailableEntries` beside it, once past the cliff;
the GPU process's `CommandBufferService:PutChanged` is on the CPU for all of its
685 us a frame. A yield after each frame gives the GPU process time to empty
the buffer; one every four frames does not. That weasel's frame hits the cliff
after eight frames, or four, is inferred from its issuing more commands a
frame than this probe does; neither the buffer's size in Chromium nor weasel's
commands per frame was measured.

What this does not explain is the 0.15–3.7 s single-frame stalls of
2026-10-04. They did not recur: the raw probe's slowest frame across every
cell was 43 ms, a 2048-draw frame, and `flush-noise`'s `stall` and `stall-read`
phases, 240 of weasel's frames in one task each, ending in `finish` and in a
one-pixel read, peaked at 9 ms and 31 ms (teitou, 2026-10-17;
`flush-noise-2026-10-18T03-01-59Z.json` in the same directory). If they come
back, `stall-read` is the phase to run.

### Idle time before a frame slows the GPU

Timed through `readPixels`, raw frames do not slow down back to back. Same
machine, date, and result files; 512 draws a frame, synced by a one-pixel
read:

| Between frames | ms, frames 0–7 | ms, frame 24 on | GPU ms, frame 24 on |
|---|---:|---:|---:|
| nothing, one task | 4.41 | 1.91 | 0.72 |
| a `MessageChannel` task | 5.11 | 1.92 | 0.75 |
| `setTimeout(0)`, about 5 ms | 6.84 | 5.00 | 2.58 |
| an 8 ms busy wait, same task | 5.36 | 3.28 | 1.75 |

GPU ms is `EXT_disjoint_timer_query_webgl2`; the first two rows have 8 rounds,
the last two 5. A task boundary costs nothing; idle time costs, and it shows
up in the GPU's own time for the same work, as it does in the first frames
after the 300 ms each cell idles before starting. That the GPU drops its clock
while idle is an inference. SwiftShader (`--use-angle=swiftshader`, and what
`--use-angle=gl` gave headless on teitou) shows none of it: frames
yielding by `setTimeout`, by `MessageChannel`, or not at all cost within 7% of
each other.

`frameTiming` yields by `setTimeout(0)` before every sample, so its samples sit
in the third row's regime: a frame after a few ms of idle, as in a frame loop,
not a frame on a GPU kept busy.

## Comparing two runs

```sh
npm run perf:compare -- tests/perf/results/a.json tests/perf/results/b.json
```

prints each metric of each item side by side, with `delta` (b − a) and `ratio`
(b / a). When the two fingerprints differ it says so in a block of `!!` lines
naming both values, because the deltas then compare machines rather than code.
It also calls out a software GL backend, a changed unit, changed parameters, a
dirty tree, and a start-up load above half the cores. It exits 0 whatever the
numbers say.

Given two directories instead, it matches their result files by benchmark and
prints one report each, taking the latest file where a directory holds a
benchmark more than once, then names any benchmark only one side ran.

## Adding a benchmark

```ts
import { metric, rounds, startRun } from './lib/result';

const RUNS = rounds(3);
const run = startRun('my-spec', { runs: RUNS });          // before measuring
// ... `await isolate(page)` before navigating, measure with lib/frameTiming.ts
// in the page, and print one line per cell
// as it lands: `  7/13  run 2  solid  0.412 ms/frame`
run.machine({ glRenderer, browser: `${browserName} ${browser.version()}` });
run.item('solid n=512', { perFrame: metric(med, 'ms', `median of ${RUNS} runs`, samples) });
run.write();
```

Specs that do not open a GL context of their own get the fingerprint from
`browserFingerprint` in `lib/fingerprint.ts`. Print progress per item with its
position as it completes, and align any printed table's numeric columns
(right-aligned, fixed decimals). Don't pipe a run through `tail`; the result
file is the output to keep.

Before believing a number, check the traps in the repo's `docs/traps/` that
apply to benchmarks: a loop driven by hover events measures vsync, a shader
variant the compiler can fold measures nothing, a variant that paints nothing
measures free, and a single-threaded static server invents load regressions.
A build measured before and after in one tree reads whichever build ran last:
`dist-demo/` and `dist-draw/` are emptied and rewritten by each build, so check
the entry chunk's hash against the build you mean before believing a grep over it.

## The vitest microbenchmarks

`bench/` covers what needs no GL context:

| File | Axes |
|---|---|
| `tessellate.bench.ts` | `tessellate` over curve count and `flattenTolerance`; `getMesh` cache hit vs miss; `tessellateStroke` over curve count |
| `text-layout.bench.ts` | `layoutRuns` over glyph count, wrapped and unwrapped, and over run count at fixed glyph count; `cachedLayoutRuns` hit vs miss vs moving origin |
| `scene-ops.bench.ts` | `add` / `add`+`remove` / `setPose` over container-chain depth; `renderOrder()` over node count, over depth, and over layer count at 10k nodes |
| `hit-test.bench.ts` | `hitTestArea` over node count and query-rect size, for rect poses and for 24-gon silhouettes; `aabbOfPose`; `pointInPath` over vertex count; a point pick under 64 copies |
| `pose-overrides.bench.ts` | a frame of the paint walk (`buildSceneViewCommands`), and of `effectivePose` alone, at 1k and 10k nodes with 0%, 10% and 100% of them carrying a pose override |
| `animator-on-blits.bench.ts` | a frame of N tweens and of N springs, as the animator runs them and as blits would (a voice per animation, and one voice for every node), at 1k and 10k nodes; starting them, at 100, 300 and 1k |
| `derived-path.bench.ts` | a frame of `resolveDerivedPath` over diagram size, as it runs now (memo hit) and with the resolve-and-value-compare pass a pull-invalidation scheme would need |
| `trim-tween.bench.ts` | a frame of a trim tween on a 1,000-anchor stroke through the renderer on a recording GL context, clipped from its cached ribbon with its heads moved, and rebuilt trimmed with its heads built fresh; and on a 40-anchor stroke the batch takes, which rebuilds |
| `gradientRamp.bench.ts` | baking a gradient's atlas row over stop count, in sRGB and OKLCH, and with easings; 512 draws of ramps already baked, over how many ramps and stops, and with easings |
| `meshBake.bench.ts` | baking a one-patch mesh gradient over bake size, in sRGB and OKLCH |

### Gradient ramps

`gradientRamp.bench.ts` and `meshBake.bench.ts` on studio (Apple M1 Max) on 2026-12-24, before the renderer read a gradient
as a `ColorRamp` (`e98cf4b6ee`) and after (`818b5cba30`). Medians of 11 rounds before, 5 for the mesh, and of 5 after. A side's
rounds spread 8% at most, but for the cached draws after, which spread 15%. The runs, `paint-staging.spec.ts`'s among them, are
in `tests/perf/recorded/color-ramp-atlas-2026-12-24/`; that spec's figures did not move beyond their noise.

| case | before (ms) | after (ms) |
|---|---:|---:|
| bake, 2 stops, sRGB | 0.0103 | 0.0102 |
| bake, 32 stops, sRGB | 0.0201 | 0.0146 |
| bake, 2 stops, OKLCH | 0.0670 | 0.0466 |
| bake, 8 stops, OKLCH | 0.0906 | 0.0688 |
| bake, 32 stops, OKLCH | 0.1119 | 0.0924 |
| 512 cached draws of one ramp, 2 stops | 0.190 | 0.102 |
| 512 cached draws of 64 ramps, 2 stops | 0.221 | 0.173 |
| 512 cached draws of 64 ramps, 8 stops | 0.749 | 0.579 |
| 512 cached draws of 64 ramps, 32 stops | 2.54 | 2.10 |
| mesh bake, 256 texels a side, sRGB | 3.05 | 2.81 |
| mesh bake, 256 texels a side, OKLCH | 5.88 | 3.13 |

A gradient had no easings before, so an eased ramp is compared with the same ramp uneased, both after:

| case, 8 stops, OKLCH | uneased (ms) | eased (ms) |
|---|---:|---:|
| bake | 0.0688 | 0.0752 |
| 512 cached draws of 64 ramps | 0.579 | 0.809 |

#### Keeping every stop

Since 2027-01-01 a ramp with no jump is one strip of even texels, as it was, and a ramp with jumps, or stops no even grid
reaches, is stored as spans the shader searches (`packages/renderer/src/cache/rampRow.ts`). `gradient-fill.browser-bench.ts`
through `ab.mjs`, before (`c0cc2401f7`) and after (`6bf025e70b`), on msb-uai (Apple M3 Max): 40 layers of 2560×1600 device pixels
unless the case says otherwise, medians of 5 runs a side, in ms a frame. The runs are in
`tests/perf/recorded/gradient-ramps-2027-01-01/`.

| case | WebGL before | after | WebGPU before | after |
|---|---:|---:|---:|---:|
| solid | 6.000 | 6.075 | 5.000 | 5.000 |
| linear, 2 stops | 5.975 | 6.000 | 4.950 | 4.975 |
| linear, 32 stops | 6.025 | 6.025 | 5.025 | 5.025 |
| linear, 2 stops, OKLCH | 5.975 | 5.975 | 4.975 | 5.025 |
| radial, 2 stops | 5.950 | 6.075 | 5.350 | 5.475 |
| conic, 2 stops | 5.925 | 6.150 | 5.350 | 5.475 |
| linear, 1 hard stop | 6.000 | 8.200 | 4.975 | 7.075 |
| linear, 8 hard stops | 5.975 | 10.400 | 4.975 | 8.675 |
| linear, 8 stops, OKLCH, eased, 2 of them stepped | 5.975 | 10.875 | 5.000 | 9.050 |
| 2,000 small linear gradients, 64 ramps | 2.050 | 2.025 | 1.950 | 2.125 |
| 200 new ramps a frame, sRGB | 10.050 | 10.125 | 18.950 | 19.025 |
| 200 new ramps a frame, OKLCH | 19.100 | 19.600 | 22.100 | 22.450 |

A ramp with jumps costs 37–82% more a fragment, because one filtered read cannot hold a jump: the shader searches for the span, then
reads its color. That is 0.05 to 0.12 ms for each gradient that fills the whole canvas. Radial and conic gradients cost 2–4% more, for
the branch that tells the two rows apart. WebGPU's small gradients read 9% slower, with the two sides' runs overlapping
(1.925–2.175 before, 2.025–2.150 after).

On the CPU, `gradientRamp.bench.ts` on the same machine, medians of 3 runs a side. A ramp is baked once, when it is new:

| case | before (ms) | after (ms) |
|---|---:|---:|
| bake, 2 stops, sRGB | 0.0083 | 0.0046 |
| bake, 8 stops, sRGB | 0.0091 | 0.0083 |
| bake, 32 stops, sRGB | 0.0117 | 0.0228 |
| bake, 2 stops, OKLCH | 0.0399 | 0.0389 |
| bake, 8 stops, OKLCH | 0.0584 | 0.0649 |
| bake, 8 stops, OKLCH, eased | 0.0632 | 0.0798 |
| bake, 32 stops, OKLCH | 0.0771 | 0.210 |
| 512 cached draws of 64 ramps, 8 stops, OKLCH | 0.317 | 0.332 |

32 OKLCH stops cost more because each curved span takes 16 steps or more, about twice the texels in all. The atlas is 2 MB, from 1 MB, by its
size rather than measured: 512 texels a row in place of 256, over 1,024 rows, made with the first gradient drawn.

### The committed baseline

`bench/baseline.json` and `bench/BASELINE.md` are one run of the whole suite on
an Apple M1 Max (10 threads, Node v26.8.1), measured 2026-09-29 on an otherwise
idle fleet node (studio), except the text-layout rows, re-measured there on
2026-10-19; `BASELINE.md`'s header says why they compare only with each other. They are committed so a change can be measured against
something and a reviewer can see numbers in a diff. They are one machine's
numbers, not a threshold, and nothing fails when they are exceeded.
`baseline.json` is vitest's JSON reporter output, not `weasel-perf-result/1`;
`BASELINE.md` is rendered from it by `bench-report.mjs`.

```sh
npm run perf:bench:baseline   # re-measure, overwrite both files
npm run perf:bench -- --raw <json> tests/perf/bench/<file>.bench.ts
node tests/perf/bench-report.mjs --merge <json>   # replace that file's rows only
```

vitest 5 dropped `--compare`. To measure a change, run `npm run perf:bench`
before and after it and put the two result files through `npm run perf:compare`.

Re-record it when a change is *meant* to move the numbers, on an idle machine,
and say what moved in the commit message. `bench-report.mjs` stamps the
header with the date and machine it runs on, so run it only straight after
the measurement it describes. `--merge` leaves the header alone; add a sentence
to it saying which rows were re-measured, where, and why.

They run from their own config, `vitest.bench.config.ts`, not as a project in
the root `vitest.config.ts`, so no `--project` selection and no bare
`vitest run` can pull them into a correctness run. Each group is one `test`
built by `bench/group.ts`, which runs its benchmarks together; vitest prints
one table per group as each finishes; the result file holds each benchmark's
median, min, mean and `rme`.

Node imports the bench code natively rather than through Vite's module runner
(`experimental.viteModuleRunner: false`). The runner turns every imported
binding into a getter, and a sub-microsecond row would time those getters along
with the code: `getMesh hit` read 250 ns under it and 42 ns without it, on the
same tree (2026-10-27). Nothing the benches import goes through a Vite plugin;
`bench/node-hooks.mjs` resolves `@weasel-js/*` and core's bare paths through
`weaselAliases`, compiles TS with esbuild, and loads stylesheets, JSON and
`?url` imports. It is not `tsx`, whose `keepNames` wraps every closure as it is
created and nearly tripled the cost of `scene.setPose`. Vitest prints "accessed module export
getters too many times" if a bench is ever back under the runner.

Setup that has to run before every iteration but is not the thing under test
— resetting a cache, invalidating a walk — goes in the benchmark's
`beforeEach` option, `bench(name, { beforeEach }, fn)`. tinybench runs it
outside the timed window, so the row measures the body alone and nothing
needs recovering by subtraction.

Fixtures are in `bench/fixtures.ts`, all seeded through `mulberry32` — no bare
`Math.random()`, so two runs on the same machine are comparable. Two fixture
details are load-bearing:

- **Curve fixtures must not self-intersect.** Independent random radii around
  a circle fold through themselves once the angular step drops below the
  radial jitter, and earcut goes quadratic on a folded contour. At 512
  segments that measured 2.8 s per tessellation — a benchmark of the fixture.
- **The font fixture is not `FIXTURE_FONT`.** `@weasel-js/font` exports a
  two-glyph atlas (`A` and `B`). Laying out prose against it sends every other
  codepoint down `resolveGlyph`'s dynamic-tier-then-warn miss path, so the
  measurement is of the fallback. `benchFontJson()` builds a printable-ASCII
  atlas with a kerning table instead, and the bench file asserts it registered.

**Compare medians, and check `min` when they disagree.** The allocation-heavy
benchmarks (text layout, scene mutation) take periodic GC pauses that inflate
the *mean* by an order of magnitude with no change to the code. `rme` is the
margin of error on the mean; where it is large, the mean is noise and the
median is the signal.

**Check the machine is idle first.** These lose to anything else on the box. A
run taken against a loaded machine reported every row 3x slower with `rme` near
30% — while `min` moved less than 10%, because the fastest iteration is the one
that got a clean slice of CPU. When median and `min` disagree by a lot, the run
is contaminated, not the code.

Absolute milliseconds are not portable. What survives a change of machine is
the *ratio* between rows and the *shape* of a curve against its axis — that
tessellation is linear in curve count, that a layout cache hit is three orders
of magnitude cheaper than a miss. A regression shows up as a changed ratio, not
a changed number.

## A snap frame

`scene/snap.bench.ts` times one frame of a snap session, gathering and resolving, through `ab.mjs` with
`--packages core,kernel3d,guides,measure,diagram`. Before and after sources culled by reach on screen rather than by a world
radius, medians of five runs a side on msb-uai, 2026-12-16, the runs in `tests/perf/recorded/snap-2026-12-16/`. "Steep" looks
down at 0.6 rad and "low" at 0.1:

| case | before (ms) | after (ms) |
|---|---:|---:|
| 2D point, 5,000 rects | 2.957 | 2.964 |
| 2D point, 2,000 guides, all out of reach | 0.042 | 0.035 |
| 3D move, 50 boxes in a lattice: steep / low | 3.04 / 1.81 | 3.65 / 1.82 |
| 3D move, 10,000 boxes in a lattice: steep / low | 14.9 / 14.7 | 15.4 / 17.3 |
| 3D move, 10,000 boxes scattered: steep / low | 77.1 / 72.6 | 74.9 / 79.2 |
| 3D point, 10,000 boxes scattered: steep / low | 25.9 / 25.2 | 26.2 / 27.4 |

Every other 2D case, a move or a point over 10 to 5,000 rects, read within 5%. A 3D frame that costs more weighs targets deeper in
the view, which the world radius left out.

## Chrome colors read from the theme

`bench/chrome-colors.bench.browser.ts` times the main thread's whole paint of a canvas of 50 boxes with a grid, the
selection outline, and the handles drawn, under the built-in theme, in Chromium. Before and after each chrome color was
resolved from the theme once per paint instead of being a literal, through `ab.mjs`:

    onto do --kind bench --solo --gui --out chrome-colors-ab -- env WEASEL_DEV_SOURCE=1 node tests/perf/ab.mjs --base <sha> --packages core,editing,guides,theme --out chrome-colors-ab -- npx vitest run --config tests/perf/vitest.chrome-colors.config.ts

Medians of five runs a side by turns on msb-uai, 2026-12-18, with the range over the runs; the base is `6791c2b654`:

| selected | before (ms) | after (ms) | change |
|---|---:|---:|---:|
| 0 | 0.555 (0.547–0.565) | 0.563 (0.549–0.571) | +1.4% |
| 1 | 0.645 (0.640–0.648) | 0.650 (0.646–0.655) | +0.8% |
| 50 | 1.570 (1.553–1.576) | 1.565 (1.538–1.578) | −0.3% |

The ranges overlap in every row, so any cost is under what this bench can tell apart. It does not measure memory, or a
page whose styles change every frame. The runs are in `recorded/chrome-colors-2026-12-18/`.

## Measuring a box under its ancestors' transforms

`bench/layout-box.bench.browser.ts` times one `layoutBoxOf` and one `clientToCanvas` (what a pointer move pays through
`contentBoxOf`) on a bordered canvas nested 5, 15, and 30 elements deep, with no ancestor transformed and with the
outermost at `scale(1.5)`, in Chromium. Before and after `layoutBoxOf` read which way each axis runs from the computed
`transform`, `rotate`, and `scale` of the element and every ancestor (`accumulatedTransformOf`), through `ab.mjs`:

    onto do --kind bench --solo --gui --task layout-box-ab --out layout-box-ab -- sh -c "CI=1 node tests/perf/ab.mjs --base <sha> --packages gestures,routing --runs 3 --out layout-box-ab -- npx vitest run --config tests/perf/vitest.layout-box.config.ts"

Measured on teitou, 2026-12-26, three runs a side by turns; the base is `e206f42baf`. A sample is the mean of 400 calls,
since `performance.now` is coarse, so the figures step by 0.25 µs. Medians of the runs' medians, in µs per call:

| case | depth 5 before → after | depth 15 | depth 30 |
|---|---:|---:|---:|
| `layoutBoxOf`, no transforms | 3.25 → 7.75 | 3.25 → 13.75 | 3.50 → 22.75 |
| `clientToCanvas`, no transforms | 4.50 → 10.50 | 4.75 → 16.50 | 4.50 → 25.50 |
| `clientToCanvas` after a style write | 6.50 → 12.25 | 6.50 → 18.50 | 7.00 → 27.25 |
| `layoutBoxOf`, one ancestor scaled | 3.25 → 8.75 | 3.25 → 14.75 | 3.50 → 24.75 |
| `clientToCanvas`, one ancestor scaled | 4.50 → 11.25 | 4.75 → 17.75 | 4.75 → 26.25 |

That is about 0.65 µs for each element from the canvas up to `<html>`. Nearly all of it is Chromium's first
computed-style property read on each element: a probe on the same node (`probe-style-reads.txt`) timed 30 ancestors at
2.0 µs for `getComputedStyle` alone, 12.75 µs with one property read, and 16.5 µs with all three. Caching each element's
declaration saved about 1 µs of that. A cache across frames has nothing cheap to check against: a stylesheet, a `:hover`, or an
animation can mirror an ancestor without touching the DOM. The runs, with p95s, are in `recorded/layout-box-reflection-2026-12-26/`.
