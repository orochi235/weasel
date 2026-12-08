# weasel performance TODO

Open work whose subject is a cost: the kit's time, frames, allocations and memory at runtime, and how
fast the test suite and dev servers run. Everything else open is in `docs/TODO.md`, whose priority and
owner tags these entries use. How to time a frame, and the specs that measure these: `tests/perf/README.md`.

When work merges, retire its entry here in the same change.

---

## Renderer and the batch

- **(P3) [waiting] Whether the batched path costs a co-tenant on the same page.** Reported, not measured
  here. A consumer benchmarking its wall against a canvas2d control found that at one rung the
  *canvas2d* side went from ~8.8 ms to 102-160 ms, and only when the page also held a build with
  the merged batch. Reproducible in both directions.

  Its seven rungs narrow it to an interaction. Five rungs share one byte-identical 12MB atlas, and
  only the densest of them is anomalous — canvas2d costs 160.4 ms at 16px / 2,700 commands against
  5.2 at 24px / 1,419, on the same sheet — so it is not residency. The two rungs with *more*
  commands, 8px at 7,500 and 12px at 4,275, are fine on a smaller sheet, so it is not command
  count. What is unique is the pair: the most commands anyone draws against the large texture.

  Two axes move together across that ladder and want separating. Holding the cell at 16px and
  drawing fewer of them varies command count at a fixed 2:1 minification; drawing 24px cells until
  the count reaches 2,700 varies the sampling ratio at a fixed count. A cell drawn from a sheet
  never samples mipmaps, so a minified draw scatters its taps, and 16px is where a 32px tile is
  minified hardest by anything drawing that many of them.

  **The control has to run in their harness.** Every number in it is canvas2d on a page that also
  holds a WebGL2 context. Nobody has measured that rung with no GL context at all, so "the batch
  costs its co-tenant" and "this rung is expensive whenever GL is resident, and the batch only
  changes the timing" are not yet separated. Nothing in this repo can take that run: no spec under
  `tests/perf/` draws with canvas2d, and `atlas-wall.spec.ts`, which builds walls of this shape,
  draws them only through `WeaselRenderer` (checked 2026-10-17). It is one run on their side, the
  16px / 2,700-command rung with the GL build left off the page, and it could retire the entry.
  Closes when the consumer reports that run, or on 2026-12-01 with none, delete it.

- **(P3) A still frame of the grown selection outline costs more GPU than a moving one.** With 50
  selected 200-cubic paths at 1280x800 dpr 2 on teitou (M5 Max), timer-query medians over 120 samples
  were 6.6 ms for a frame drawing the same ink again and 4.8 ms for one drawing it somewhere new;
  the traced outline it replaced costs 2.5 ms (`tests/perf/selection-highlight.spec.ts`, raw runs in
  `tests/perf/selection-highlight.runs.jsonl`). Measured, not explained: the two draw the same
  commands but for the moved paths, so something keyed on path identity (the stroke cache, a
  retained group surface) is the first suspect. Closes when a still frame costs no more than a
  moving one, or the gap is explained here and argued.

---

## Geometry

- **(P3) [agent] `crossingsAmong` doubled in cost with guided fix 334** (2026-12-07). Its candidates now come from
  recursive subdivision of control-polygon boxes (D7's ruling). The fixer measured one made-up stress set, 200
  random overlapping cubics with about 17k crossings: 555 ms against 252 ms before, finding 17,131 crossings against
  17,073. No `tests/perf/` spec covers it. Closes when a spec measures it and either the cost is cut or judged worth it.

---

## Measuring

- **(P3) [maintainer] The GPU timer query misreads some draws under ANGLE's Metal backend.** On teitou
  (Apple M5 Max, Chromium 158), `EXT_disjoint_timer_query_webgl2` read a text layer's one instanced
  draw of 1.28M glyphs at 187 ms a frame while frames came every 16.8 ms, and a render followed by a
  one-pixel readback took 41 ms (`text-wall.spec.ts`, 2026-11-18). The same draw read 7.9 ms when the
  cell ran right after a plain-text one, with nothing else changed. So a `gpuP50` from the query is
  not evidence on its own, and the specs that read it (`text-wall`, `hud-vs-dom`, `back-to-back`,
  `retain-redraw`) may be quoting a misread. Whether it is the query's emulation over Metal command buffers or
  the GPU clocking down under a light load is not known. `text-wall` now also reports `frameP50` and
  `syncedP50`, which a misread query cannot move.
  Closes when the cause is known and the specs quoting the query say which reading to trust.

---

## Benchmarks in CI

- **(P3) [maintainer] The pull request benchmark job has never run on GitHub.** All 46 `perf-pr.yml` runs from 2026-10-11
  to 2026-10-29 were on changesets' release pull request (`changeset-release/main`, opened by
  `github-actions[bot]`), the only pull requests this repo gets. Each waited for a maintainer's approval
  and none got it: 36 sit at "action required", and 10 failed with no jobs once the approval expired
  ("This workflow run required approval but was not approved before it expired"). So its run time with
  `HVD_APPROACHES=hud` (estimated at 80 minutes against a 120-minute limit, since 2026-10-26) is still
  unmeasured, as is whether the base, measured first, reads differently from the head for that alone.
  Approve one run of the release pull request, or open a pull request from a branch, to get a first
  reading. Checked 2026-10-29.
  Closes when one `perf-pr.yml` run finishes its jobs on GitHub and its run time is recorded, or on
  2026-12-01 with none, delete it.

---

## forge and dev servers

- **(P3) [maintainer] forge serves ui and labkit file by file unless `WEASEL_DEV_BUNDLE_STORIES=1`.** Their
  stories import through package specifiers, so the flag bundles both (`scripts/vite-prebundle.ts`).
  Measured 2026-10-21: a forge load falls from 1,624 requests to 1,270, and at 20 ms of emulated
  latency from 7.1 s to 4.5 s to network idle; a ui component edit goes from a 0.28 s hot update to
  a ~3.6 s re-bundle and reload. Whether to make it the default is the open decision. Under the flag,
  159 of the 1,270 requests are Badge's `shapes/`, `bases/` and `effects/`, which the Badge story and
  its `lab/` import by path because ui does not export them; removing those needs a published
  subpath.
  Closes when the maintainer has ruled on making the flag forge's default and the ruling is in place.

## Builds

- **(P3) [agent] labkit's `.d.ts` bundle takes ~3.6 GB, almost none of it TypeScript's** (2026-11-25). On
  teitou and studio after a full build, `scripts/build-dts.mts` peaked at 3.54 GB RSS on `main` (`e6c2ba926b`) and
  3.68 GB with the animation-import batch, which ran out at the old 3 GB heap cap; the cap is 4 GB now. The
  TypeScript program it builds holds 2,984 files, none of them another package's source, in 380 MB of heap, so
  the rest is rollup-plugin-dts bundling 17 entries. Closes when the peak is under 2 GB, or a measurement shows
  where it goes and that it cannot be.
