---
'@weasel-js/labkit': patch
---

A stored `<Lab>`, `<Persistence>`, or `SingletonExperimentProvider` opens its storage once it mounts, so a render React abandons, under Suspense or a transition, leaves no storage open and seeds no trial.

<!-- entry: fix -->
