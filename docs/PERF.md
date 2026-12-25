# weasel performance TODO

Open work whose subject is a cost: the kit's time, frames, allocations and memory at runtime, and how
fast the test suite and dev servers run. Everything else open is in `docs/TODO.md`, whose priority and
owner tags these entries use. How to time a frame, and the specs that measure these: `tests/perf/README.md`.

When work merges, retire its entry here in the same change.

---

## Renderer and the batch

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

- **(P3) [agent] Outlining a very fine dash takes time that grows with the square of its dashes.** `ringsToPath`
  (`packages/geom/src/booleans`) tests each edge against every other in its sweep range, and splits edges that run along
  one another at every corner on them. Measured on the fleet 2026-12-24, a line under a 50-wide stroke, 2,500 dashes:
  8.8 s with square caps and 15.9 s with round ones on a line 0.001 long, and 0.3 s with butt caps; 40 s for 45,001 butt
  dashes on a line 100 long. Dashes whose caps fill the gap between them could be one ring before the union: 1917df7704
  does that in `packages/stroke/src/tessellate`, and took 45,000 square or round ones to under 5 ms. Closes when any dash
  `dashPattern` lets through (`MAX_DASH_RUNS`) outlines in under 5 s, or that cap is ruled lower.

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
