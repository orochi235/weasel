---
'@weasel-js/labkit': patch
---

`useTrialClock`, `useClockFrame`, `useTransportControl` and `<TrialTransport>` inside a trial that declares no clock find none, rather than the focused trial's clock or the lab's.

<!-- entry: fix -->
