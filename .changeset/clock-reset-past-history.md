---
'@weasel-js/clock': patch
---

Resetting a clock whose mix keeps less history than its run starts the run over where it opens.

The mix is made again by `ClockSpec.mix`, so `ClockHandle.mix` can change; `clock.subscribe` hears it. What was cued on the old mix after it opened is gone.

<!-- entry: fix -->
