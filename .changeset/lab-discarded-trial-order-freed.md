---
'@weasel-js/labkit': patch
---

Discarding a trial the lab could not read also frees its place in the trial order, so a long-running lab no longer holds on to every discarded trial.

<!-- entry: fix -->
