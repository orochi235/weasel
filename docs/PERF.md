# weasel performance TODO

Open work whose subject is a cost: the kit's time, frames, allocations and memory at runtime, and how
fast the test suite and dev servers run. Everything else open is in `docs/TODO.md`, whose priority and
owner tags these entries use. How to time a frame, and the specs that measure these: `tests/perf/README.md`.

When work merges, retire its entry here in the same change.

---

## Renderer and the batch

- **(P2) [agent] The effect target pool has no byte limit within a frame (scour renderer.effects D21).**
  `EffectTargets.acquire` reuses only an exact size, and `reclaim` frees at the next frame's start, so one frame of
  many differently sized isolated or effected groups holds every size at once, each with a stencil. When a miss would
  take the pool past an internal cap, free the least recently used released targets first, never a borrowed one. Set
  the cap by measuring frame time and peak bytes on one fleet node for a scene under it and one over it, and check
  when `host.retire` really frees a target deleted mid-frame on WebGPU. Closes when a frame of many differently sized
  isolated groups stays within the cap plus what is borrowed, and the scene under the cap is no slower.

- **(P3) A still frame of the grown selection outline costs more GPU than a moving one.** With 50
  selected 200-cubic paths at 1280x800 dpr 2 on teitou (M5 Max), timer-query medians over 120 samples
  were 6.6 ms for a frame drawing the same ink again and 4.8 ms for one drawing it somewhere new;
  the traced outline it replaced costs 2.5 ms (`tests/perf/selection-highlight.spec.ts`, raw runs in
  `tests/perf/selection-highlight.runs.jsonl`). Measured, not explained: the two draw the same
  commands but for the moved paths, so something keyed on path identity (the stroke cache, a
  retained group surface) is the first suspect. Closes when a still frame costs no more than a
  moving one, or the gap is explained here and argued.

---

- **(P3) [agent] The first `lerpPaint` between two gradients that blend differently costs about 1 ms, so many starting in one
  frame stall it.** When two gradients' `interpolate`, `hue`, or an `ease` differ, `lerpRamps`
  (`packages/paint/src/lerpRamps.ts`) samples both to place the stops they share, then keeps them for later frames. For
  two-stop rgb and oklch pairs on 2026-12-25, a first pass over 33 took 34 ms and later ones 0.44; over 1,000, about 1.3 s
  and 14 ms. Before 2026-12-24 a first pass cost about 0.03 ms a pair and drew up to 91 levels of 255 off mid-way. Closes
  when a first pass over 100 such pairs fits in 16 ms on the same machine with `lerpPaint.test.ts` unchanged.

## Geometry

- **(P3) [agent] Every pointer measurement reads each ancestor's computed style, about 0.65 µs an ancestor.**
  `layoutBoxOf` (`packages/routing/src/viewport/clientToCanvas.ts`) reads `transform`, `scale`, and `rotate` up to
  `<html>` so a mirrored ancestor's axis runs the right way (2026-12-26). On teitou, Chromium: `layoutBoxOf` 3.25 →
  13.75 µs at depth 15 (22.75 at 30), `clientToCanvas` 4.75 → 16.5 µs (`tests/perf/bench/layout-box.bench.browser.ts`,
  raw runs in `tests/perf/recorded/layout-box-reflection-2026-12-26/`). Kept as correctness over ~12 µs a move: caching
  per frame misses because moves arrive once a frame, and across frames nothing signals a style change. Closes when the
  walk is skipped for a subtree known to hold no transform (an invalidation signal, such as a `MutationObserver` on
  style and class plus a resize/animation hook, measured to cost less than the reads it saves), or when depth 15 measures
  under 6 µs.

- **(P3) [agent] `strokeToPath` of a very fine dash whose dashes stay apart takes time that grows with their count
  squared.** `crossingsOf` and `windingsAtStart` (`packages/geom/src/booleans`) test each edge against every other in its
  sweep range. Square and round dashes whose caps meet are one ring since 2026-12-24, which leaves butt caps, tapers, and
  dashes on a tight curve. Measured on the fleet, a straight line under a 50-wide butt stroke: 0.1 s for 2,501 dashes and
  21–42 s for 45,001, near `MAX_DASH_RUNS`. A round-capped taper took 0.3 s for 1,001, so by the square about 11 min for
  45,000 (estimated). A butt dash that crosses itself on a curve also returns every crossing: 16.8 million commands for
  9,122 dashes. Closes when each of the three finishes in under 5 s at `MAX_DASH_RUNS`, or the cap on runs is ruled lower.

---

## Diagrams

- **(P3) [agent] A `lanes` effect layout builds the chart's scene again to place its labels, in every round.** Since
  2026-12-25 `draw` in `packages/diagram/src/effect/lanes.ts` routes the wires and then calls `placeLaneLabels`, which
  builds the drawn scene's specs (`worldSpecs`) to place each label on it, up to five times while the corridors settle.
  By reading, not measured, that is about twice the scene builds of before. Closes when a benchmark at 20 and 200 stages
  says what a layout costs before and after, and the second build is shared with the routing's or the cost is argued here.

## Theme editor

- **(P2) [agent] The semantic drawer opens in 7 to 57 ms on weasel's theme, where it opened in under 0.4 ms before it
  asked derive.** Since 06fcbefd01 (2026-12-26) `ruleSearch` (`apps/theme-editor/src/theme/ruleSearch.ts`) judges each
  rule it could start on, and each step a Step field lists, by deriving the draft with that rule written in at every
  selection where the edited rule applies: a flat step rule's open is about 100 derives, 60 of them the ten gray steps at
  six selections. The ramp memo (b24a319d67) brought a derive from 6.9 to 0.52 ms and these from 82–606 ms to 7–57 ms
  (measured on keiei, `tests/perf/recorded/theme-editor-drawer-2026-12-26/`). Since 2026-12-27 the search also judges what
  the rule's Ramp and From fields offer, which the bench now opens too (not yet measured): a derive per step tried on each
  other ramp, and for From two derives per selection however many names it lists. The static prediction main used cost
  0.2–0.4 ms and was wrong in the ten ways the fix's defects name, so it is not coming back. What is left is a derive per
  candidate: a candidate changes only one semantic, yet each derive merges the chain and settles every ramp and scale
  again, which a derive that holds those per selection and reruns only the semantics stage would skip (unmeasured: how
  much of the 0.52 ms that is). A Step list built when its menu opens would take the 40 ms of gray's steps off the open,
  and needs an enum field whose options load on open, which `PropertyField` lacks. Closes when every case of
  `tests/perf/theme-editor-drawer.ts` opens in under 16 ms on keiei.

---

## Quantity

- **(P3) [agent] The first read of a localized date in a non-Gregorian calendar can take a second or more.** `calendarOf`
  (`packages/quantity/src/kinds/instantCalendar.ts`) formats 262 sample days to learn the calendar's eras and years, twice each: once
  through its own numeric formatter and once through the display's reader. Later reads by the same display reuse the samples. A rough
  local timing put the first read at 1 to 2 s for Korean and it was not measured on the fleet. Closes when the first
  read in every calendar Intl supports takes under 50 ms on a fleet node.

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

## Test suite

- **(P3) [agent] `packages/pdf/src/rollback.test.ts` has almost no room under its time limit.** It took 4.9 s alone on
  studio against vitest's 5 s, and timed out twice in a full run (2026-12-27). The `PdfObjects.rollback` case writes
  300,000 streams, which is the likely cost: time it, then use the fewest that still catch the bug it guards.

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
