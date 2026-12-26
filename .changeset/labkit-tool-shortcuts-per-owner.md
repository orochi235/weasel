---
'@weasel-js/labkit': minor
---

Closing one of two `TrialSceneCanvas`es in a trial leaves the other's tool keys on the trial's rail.

`RenderContext.trial.setToolShortcuts` takes an optional second argument, `owner`: each owner holds a report of its own, the newest showing, and withdrawing one with `undefined` uncovers the one beneath. Omitted, every report shares one owner, as before.

<!-- entry: fix api -->
