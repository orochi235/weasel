---
'@weasel-js/labkit': major
---

`<ClockFrames>` and `<HeldClock>` play a mix on a clock that is not seekable once, and `useTrialMix` inside them is read-only.

Each held time reads the one run back, rather than playing it from 0 again. The mix there has `now`, `probe`, `assess`, and `project`; code that called `cue`, `pull`, or another `Mix` member on it no longer can.

<!-- entry: breaking perf -->
