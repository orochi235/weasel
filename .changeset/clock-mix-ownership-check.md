---
'@weasel-js/clock': major
---

`createClock` throws for a `ClockSpec.mix` that makes its mix on a transport other than the one it is given, including a fresh one standing at 0.

A spec whose `mix` used to be taken while building its mix on another transport is now refused; build the mix on the transport the clock is given.

<!-- entry: breaking fix -->
