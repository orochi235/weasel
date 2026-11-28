# Findings: scale

## A seconds-unit time axis never marks the day it crosses into, unlike the minute and hour units
- where: packages/scale/src/time.ts:97 (formatInstant)
- scenario: a timeScale over 23:58:00 to 00:02:00 picks a 30 s or 15 s interval, which has unit `'second'`. Its ticks read `23:59:30`, `00:00:00`, `00:00:30`, so nothing shows that the date changed. A minute- or hour-unit axis over the same midnight writes the date at `00:00` (the `hour`/`minute` case on line 96). Midnight should read as the date on the seconds unit too, or the two cases should be settled one way.
- evidence: read
- severity: low
- fix: packages/scale/src/time.ts
- size: line
- cause: the midnight rule is applied to some units and not others
- confidence: sure

## `formatInstant` leaves years 0–999 unpadded, so their labels are not ISO dates
- where: packages/scale/src/time.ts:89 (formatInstant)
- scenario: `monthStart` goes out of its way to support years 0–99, so a timeScale over the year 50 makes ticks there. Those ticks are labeled `50-03-01` (and `50` for the year unit) instead of `0050-03-01`. These labels can be misread as a two-digit year, and they sort wrongly as text next to four-digit years.
- evidence: read
- severity: low
- fix: packages/scale/src/time.ts
- size: line
- cause: the year is passed through `String` and never padded
- confidence: sure

## The exported `stepTicks` runs without bound for a step that is fine relative to the span
- where: packages/scale/src/linear.ts:83 (stepTicks)
- scenario: `stepTicks(0, 1e6, 1e-9)` gives `last = 1e15`, which passes `countable` because it is at most MAX_SAFE_INTEGER. The loop then tries to push 1e15 values and hangs or runs out of memory. `linearScale(...).ticks(count)` reaches the same loop when `count` is huge, for example `width / spacing` with a near-zero spacing. The guard should refuse a tick count past some bound, not just indices that `i++` can't increment.
- evidence: read
- severity: low
- fix: packages/scale/src/linear.ts
- size: function
- cause: the count is checked for being countable, not for being reasonable
- confidence: likely

## Files read
packages/scale/src/band.ts
packages/scale/src/index.ts
packages/scale/src/linear.ts
packages/scale/src/log.ts
packages/scale/src/ordinal.ts
packages/scale/src/pbt.fixture.ts
packages/scale/src/polar.ts
packages/scale/src/replacedFormat.ts
packages/scale/src/tickFormat.ts
packages/scale/src/time.ts
packages/scale/src/types.ts
packages/scale/src/warp.ts

<!-- done: 3 findings, files read: 12 -->
